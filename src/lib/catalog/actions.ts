'use server';

import crypto from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { writeAuditLog } from '@/lib/server/audit';
import { fieldErrorsFromZod } from '@/lib/server/validation';
import type { BuybackStatus, TestStatus } from '@/types/domain';
import {
  adjustInventorySchema,
  createProductSchema,
  getComponentPromotionEligibility,
  productCompatibilitySchema,
  promoteRecoveredComponentSchema,
  slugifyProductName,
  toggleProductStatusSchema,
  updateLowStockThresholdSchema,
  updateProductSchema,
  validateProductImageMeta,
} from './validation';

export interface CatalogActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  productId?: string;
  fieldErrors?: Record<string, string>;
}

function revalidateCatalogPaths(productId?: string, slug?: string) {
  revalidateTag('public-homepage');
  revalidatePath('/admin');
  revalidatePath('/admin/products');
  revalidatePath('/admin/inventory');
  revalidatePath('/admin/homepage');
  revalidatePath('/parts');
  revalidatePath('/categories', 'layout');
  revalidatePath('/');
  if (productId) revalidatePath(`/admin/products/${productId}`);
  if (slug) revalidatePath(`/parts/${slug}`);
}

function isMissingColumnErr(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return err.code === '42703' || /column .* does not exist/i.test(err.message ?? '');
}

export async function createProductAction(
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.userId) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const rawName = String(formData.get('name') ?? '');
  const rawSlug = String(formData.get('slug') ?? '').trim();

  const parsed = createProductSchema.safeParse({
    sku: String(formData.get('sku') ?? '').trim().toUpperCase(),
    slug: rawSlug ? slugifyProductName(rawSlug) : slugifyProductName(rawName),
    name: rawName,
    categoryId: formData.get('categoryId'),
    brandId: String(formData.get('brandId') ?? ''),
    priceBdt: Number(formData.get('priceBdt')),
    initialStockQty: Number(formData.get('initialStockQty') ?? 0),
    initialStockReason: String(formData.get('initialStockReason') ?? ''),
    minStockThreshold: Number(formData.get('minStockThreshold') ?? 2),
    conditionGrade: formData.get('conditionGrade'),
    testStatus: formData.get('testStatus'),
    testNotes: String(formData.get('testNotes') ?? ''),
    knownDefects: String(formData.get('knownDefects') ?? ''),
    warrantyDays: Number(formData.get('warrantyDays') ?? 0),
    returnEligible: formData.get('returnEligible') === 'on',
    compatibilityUncertain: formData.get('compatibilityUncertain') === 'on',
    shortDescription: String(formData.get('shortDescription') ?? ''),
    description: String(formData.get('description') ?? ''),
    shippingInfo: String(formData.get('shippingInfo') ?? ''),
    modelName: String(formData.get('modelName') ?? ''),
    productType: String(formData.get('productType') ?? ''),
    features: String(formData.get('features') ?? ''),
    additionalNotes: String(formData.get('additionalNotes') ?? ''),
    status: formData.get('status'),
    isFeatured: formData.get('isFeatured') === 'on',
    isRecentDrop: formData.get('isRecentDrop') === 'on',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted product fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const d = parsed.data;
  if (d.status === 'published' && d.testStatus === 'recycling_only') {
    return {
      status: 'error',
      message: 'Recycling-only items cannot be published to the customer marketplace.',
    };
  }
  const supabase = await createServerSupabaseClient();

  const baseInsert = {
    sku: d.sku,
    slug: d.slug,
    name: d.name,
    category_id: d.categoryId,
    brand_id: d.brandId || null,
    price_bdt: d.priceBdt,
    stock_qty: 0,
    min_stock_threshold: d.minStockThreshold,
    condition_grade: d.conditionGrade,
    test_status: d.testStatus,
    test_notes: d.testNotes || '',
    known_defects: d.knownDefects || '',
    warranty_days: d.warrantyDays,
    return_eligible: d.returnEligible,
    compatibility_uncertain: d.compatibilityUncertain,
    short_description: d.shortDescription,
    description: d.description || '',
    shipping_info:
      d.shippingInfo || 'Standard courier delivery across Bangladesh (2-5 business days).',
    status: d.status,
    is_featured: d.isFeatured,
  };

  // Insert with stock_qty = 0 first; initial units enter strictly via adjust_inventory_atomic()
  let { data: created, error } = await supabase
    .from('products')
    .insert({
      ...baseInsert,
      model_name: d.modelName || '',
      product_type: d.productType || 'spare_part',
      features: d.features || '',
      additional_notes: d.additionalNotes || '',
      is_recent_drop: Boolean(d.isRecentDrop),
      published_at: d.status === 'published' ? new Date().toISOString() : null,
    })
    .select('id, slug')
    .single();

  if (isMissingColumnErr(error)) {
    const retry = await supabase.from('products').insert(baseInsert).select('id, slug').single();
    created = retry.data;
    error = retry.error;
  }

  if (error || !created) {
    const isUnique = error?.code === '23505';
    return {
      status: 'error',
      message: isUnique
        ? 'A product with that SKU or slug already exists. Choose a unique SKU/slug.'
        : error?.message ?? 'Could not create product.',
    };
  }

  // Optional inline multi-image upload during product creation
  const imageEntries = formData.getAll('images').filter((f): f is File => f instanceof File && f.size > 0);
  let uploadedImages = 0;
  let imageWarning: string | null = null;
  for (let i = 0; i < Math.min(imageEntries.length, 6); i += 1) {
    const file = imageEntries[i];
    const meta = validateProductImageMeta({ name: file.name, type: file.type, size: file.size });
    if (!meta.valid) {
      imageWarning = meta.error ?? 'One image failed validation.';
      continue;
    }
    const ext = fileExtensionForMime(file.type);
    const storagePath = `${created.id}/${crypto.randomUUID()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const { error: upErr } = await supabase.storage
      .from('product-images')
      .upload(storagePath, buffer, { contentType: file.type, upsert: false });
    if (upErr) {
      imageWarning = `Image upload warning: ${upErr.message}`;
      continue;
    }
    const { error: imgRowErr } = await supabase.from('product_images').insert({
      product_id: created.id,
      storage_path: storagePath,
      alt_text: d.name,
      is_primary: uploadedImages === 0,
      sort_order: uploadedImages,
    });
    if (imgRowErr) {
      await supabase.storage.from('product-images').remove([storagePath]);
      imageWarning = imgRowErr.message;
      continue;
    }
    uploadedImages += 1;
  }

  if (d.initialStockQty > 0) {
    const { error: stockErr } = await supabase.rpc('adjust_inventory_atomic', {
      p_product_id: created.id,
      p_quantity_delta: d.initialStockQty,
      p_movement_type: 'manual_adjustment',
      p_reason: d.initialStockReason || 'Opening stock on product creation',
    });
    if (stockErr) {
      await writeAuditLog({
        actorId: staff.userId,
        action: 'product_created',
        entityType: 'product',
        entityId: created.id,
        newValues: { sku: d.sku, name: d.name, stock_warning: stockErr.message },
      });
      revalidateCatalogPaths(created.id, created.slug);
      return {
        status: 'error',
        productId: created.id,
        message: `Product created, but opening stock could not be recorded: ${stockErr.message}`,
      };
    }
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'product_created',
    entityType: 'product',
    entityId: created.id,
    newValues: {
      sku: d.sku,
      name: d.name,
      price_bdt: d.priceBdt,
      initial_stock: d.initialStockQty,
      status: d.status,
    },
  });

  revalidateCatalogPaths(created.id, created.slug);
  return {
    status: 'success',
    productId: created.id,
    message: `Product "${d.name}" (${d.sku}) created with ${d.initialStockQty} opening unit(s)${
      uploadedImages > 0 ? ` and ${uploadedImages} image(s)` : ''
    }.${imageWarning ? ` (${imageWarning})` : ''}`,
  };
}

export async function updateProductAction(
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.userId) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const rawSlug = String(formData.get('slug') ?? '').trim();
  const rawName = String(formData.get('name') ?? '');

  const parsed = updateProductSchema.safeParse({
    productId: formData.get('productId'),
    sku: String(formData.get('sku') ?? '').trim().toUpperCase(),
    slug: rawSlug ? slugifyProductName(rawSlug) : slugifyProductName(rawName),
    name: rawName,
    categoryId: formData.get('categoryId'),
    brandId: String(formData.get('brandId') ?? ''),
    priceBdt: Number(formData.get('priceBdt')),
    minStockThreshold: Number(formData.get('minStockThreshold') ?? 0),
    conditionGrade: formData.get('conditionGrade'),
    testStatus: formData.get('testStatus'),
    testNotes: String(formData.get('testNotes') ?? ''),
    knownDefects: String(formData.get('knownDefects') ?? ''),
    warrantyDays: Number(formData.get('warrantyDays') ?? 0),
    returnEligible: formData.get('returnEligible') === 'on',
    compatibilityUncertain: formData.get('compatibilityUncertain') === 'on',
    shortDescription: String(formData.get('shortDescription') ?? ''),
    description: String(formData.get('description') ?? ''),
    shippingInfo: String(formData.get('shippingInfo') ?? ''),
    modelName: String(formData.get('modelName') ?? ''),
    productType: String(formData.get('productType') ?? ''),
    features: String(formData.get('features') ?? ''),
    additionalNotes: String(formData.get('additionalNotes') ?? ''),
    status: formData.get('status'),
    isFeatured: formData.get('isFeatured') === 'on',
    isRecentDrop: formData.get('isRecentDrop') === 'on',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const d = parsed.data;
  if (d.status === 'published' && d.testStatus === 'recycling_only') {
    return {
      status: 'error',
      message: 'Recycling-only items cannot be published to the customer marketplace.',
    };
  }
  const supabase = await createServerSupabaseClient();

  const firstExistingRes = await supabase
    .from('products')
    .select('id, sku, slug, price_bdt, status, test_status, published_at')
    .eq('id', d.productId)
    .maybeSingle();
  let existing = firstExistingRes.data;
  if (isMissingColumnErr(firstExistingRes.error)) {
    const fb = await supabase
      .from('products')
      .select('id, sku, slug, price_bdt, status, test_status')
      .eq('id', d.productId)
      .maybeSingle();
    existing = fb.data ? { ...fb.data, published_at: null } : null;
  }
  if (!existing) {
    return { status: 'error', message: 'Product not found.' };
  }

  // Prevent publishing recycling_only items to live storefront
  if (d.status === 'published' && d.testStatus === 'recycling_only') {
    return {
      status: 'error',
      message: 'Recycling-only items cannot be published to the customer marketplace.',
    };
  }

  const baseUpdate = {
    sku: d.sku,
    slug: d.slug,
    name: d.name,
    category_id: d.categoryId,
    brand_id: d.brandId || null,
    price_bdt: d.priceBdt,
    min_stock_threshold: d.minStockThreshold,
    condition_grade: d.conditionGrade,
    test_status: d.testStatus,
    test_notes: d.testNotes || '',
    known_defects: d.knownDefects || '',
    warranty_days: d.warrantyDays,
    return_eligible: d.returnEligible,
    compatibility_uncertain: d.compatibilityUncertain,
    short_description: d.shortDescription,
    description: d.description || '',
    shipping_info: d.shippingInfo || 'Standard courier delivery across Bangladesh (2-5 business days).',
    status: d.status,
    is_featured: d.isFeatured,
  };

  // Preserve original published_at on subsequent edits; set only on first publish
  const publishedAtPatch =
    d.status === 'published' && !existing.published_at
      ? { published_at: new Date().toISOString() }
      : {};

  let { error } = await supabase
    .from('products')
    .update({
      ...baseUpdate,
      model_name: d.modelName || '',
      product_type: d.productType || 'spare_part',
      features: d.features || '',
      additional_notes: d.additionalNotes || '',
      is_recent_drop: Boolean(d.isRecentDrop),
      ...publishedAtPatch,
    })
    .eq('id', d.productId);

  if (isMissingColumnErr(error)) {
    const retry = await supabase.from('products').update(baseUpdate).eq('id', d.productId);
    error = retry.error;
  }

  if (error) {
    return {
      status: 'error',
      message:
        error.code === '23505'
          ? 'Another product already uses that SKU or slug.'
          : error.message,
    };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'product_updated',
    entityType: 'product',
    entityId: d.productId,
    oldValues: { price_bdt: existing.price_bdt, status: existing.status, sku: existing.sku },
    newValues: { price_bdt: d.priceBdt, status: d.status, sku: d.sku },
  });

  revalidateCatalogPaths(d.productId, d.slug);
  if (existing.slug !== d.slug) revalidatePath(`/parts/${existing.slug}`);
  return { status: 'success', productId: d.productId, message: 'Product updated.' };
}

export async function toggleProductStatusAction(
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.userId) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const parsed = toggleProductStatusSchema.safeParse({
    productId: formData.get('productId'),
    status: formData.get('status'),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid status value.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: existing } = await supabase
    .from('products')
    .select('id, slug, status, test_status')
    .eq('id', parsed.data.productId)
    .maybeSingle();

  if (!existing) return { status: 'error', message: 'Product not found.' };
  if (parsed.data.status === 'published' && existing.test_status === 'recycling_only') {
    return { status: 'error', message: 'Recycling-only items cannot be published.' };
  }

  const { error } = await supabase
    .from('products')
    .update({ status: parsed.data.status })
    .eq('id', existing.id);
  if (error) return { status: 'error', message: error.message };

  await writeAuditLog({
    actorId: staff.userId,
    action: `product_status_${parsed.data.status}`,
    entityType: 'product',
    entityId: existing.id,
    oldValues: { status: existing.status },
    newValues: { status: parsed.data.status },
  });

  revalidateCatalogPaths(existing.id, existing.slug);
  return { status: 'success', message: `Product status set to ${parsed.data.status}.` };
}

function fileExtensionForMime(mime: string): string {
  switch (mime) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    default:
      return 'jpg';
  }
}

export async function uploadProductImageAction(
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.userId) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const productId = String(formData.get('productId') ?? '').trim();
  const altText = String(formData.get('altText') ?? '').trim().slice(0, 180);
  const makePrimary = formData.get('makePrimary') === 'on';
  const replaceImageId = String(formData.get('replaceImageId') ?? '').trim();
  const file = formData.get('image');

  if (!productId || !/^[0-9a-f-]{36}$/i.test(productId)) {
    return { status: 'error', message: 'Invalid product ID.' };
  }
  if (!(file instanceof File) || file.size === 0) {
    return { status: 'error', message: 'Please choose a JPEG, PNG, or WebP image file.' };
  }

  const meta = validateProductImageMeta({ name: file.name, type: file.type, size: file.size });
  if (!meta.valid) {
    return { status: 'error', message: meta.error ?? 'Invalid image file.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: prod } = await supabase
    .from('products')
    .select('id, slug, name')
    .eq('id', productId)
    .maybeSingle();
  if (!prod) return { status: 'error', message: 'Product not found.' };

  const { count: existingCount } = await supabase
    .from('product_images')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', productId);

  const ext = fileExtensionForMime(file.type);
  const storagePath = `${productId}/${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage
    .from('product-images')
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return { status: 'error', message: `Upload failed: ${uploadErr.message}` };
  }

  // Replacing an existing image keeps its primary flag & cleans up old object
  if (replaceImageId) {
    const { data: oldImg } = await supabase
      .from('product_images')
      .select('id, storage_path, is_primary')
      .eq('id', replaceImageId)
      .eq('product_id', productId)
      .maybeSingle();

    if (oldImg) {
      const { error: updErr } = await supabase
        .from('product_images')
        .update({
          storage_path: storagePath,
          alt_text: altText || prod.name,
        })
        .eq('id', oldImg.id);

      if (updErr) {
        await supabase.storage.from('product-images').remove([storagePath]);
        return { status: 'error', message: updErr.message };
      }

      await supabase.storage.from('product-images').remove([oldImg.storage_path]);
      revalidateCatalogPaths(productId, prod.slug);
      return { status: 'success', message: 'Product image replaced.' };
    }
  }

  const shouldBePrimary = makePrimary || (existingCount ?? 0) === 0;
  if (shouldBePrimary) {
    await supabase
      .from('product_images')
      .update({ is_primary: false })
      .eq('product_id', productId)
      .eq('is_primary', true);
  }

  const { error: dbErr } = await supabase.from('product_images').insert({
    product_id: productId,
    storage_path: storagePath,
    alt_text: altText || prod.name,
    is_primary: shouldBePrimary,
    sort_order: existingCount ?? 0,
  });

  if (dbErr) {
    await supabase.storage.from('product-images').remove([storagePath]);
    return { status: 'error', message: dbErr.message };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'product_image_uploaded',
    entityType: 'product',
    entityId: productId,
    newValues: { storage_path: storagePath, is_primary: shouldBePrimary },
  });

  revalidateCatalogPaths(productId, prod.slug);
  return { status: 'success', message: 'Product image uploaded to Supabase Storage.' };
}

export async function setPrimaryProductImageAction(
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.userId) {
    return { status: 'error', message: 'Unauthorized.' };
  }

  const productId = String(formData.get('productId') ?? '');
  const imageId = String(formData.get('imageId') ?? '');
  const supabase = await createServerSupabaseClient();

  const { data: prod } = await supabase
    .from('products')
    .select('id, slug')
    .eq('id', productId)
    .maybeSingle();
  if (!prod) return { status: 'error', message: 'Product not found.' };

  await supabase
    .from('product_images')
    .update({ is_primary: false })
    .eq('product_id', productId)
    .eq('is_primary', true);

  const { error } = await supabase
    .from('product_images')
    .update({ is_primary: true })
    .eq('id', imageId)
    .eq('product_id', productId);

  if (error) return { status: 'error', message: error.message };

  revalidateCatalogPaths(productId, prod.slug);
  return { status: 'success', message: 'Primary product image updated.' };
}

export async function deleteProductImageAction(
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.userId) {
    return { status: 'error', message: 'Unauthorized.' };
  }

  const productId = String(formData.get('productId') ?? '');
  const imageId = String(formData.get('imageId') ?? '');
  const supabase = await createServerSupabaseClient();

  const [{ data: prod }, { data: img }] = await Promise.all([
    supabase.from('products').select('id, slug').eq('id', productId).maybeSingle(),
    supabase
      .from('product_images')
      .select('id, storage_path, is_primary')
      .eq('id', imageId)
      .eq('product_id', productId)
      .maybeSingle(),
  ]);

  if (!prod || !img) return { status: 'error', message: 'Image not found.' };

  const { error } = await supabase.from('product_images').delete().eq('id', img.id);
  if (error) return { status: 'error', message: error.message };

  await supabase.storage.from('product-images').remove([img.storage_path]);

  // Promote next remaining image to primary if we deleted the primary one
  if (img.is_primary) {
    const { data: nextImg } = await supabase
      .from('product_images')
      .select('id')
      .eq('product_id', productId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (nextImg) {
      await supabase.from('product_images').update({ is_primary: true }).eq('id', nextImg.id);
    }
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'product_image_deleted',
    entityType: 'product',
    entityId: productId,
    oldValues: { storage_path: img.storage_path },
  });

  revalidateCatalogPaths(productId, prod.slug);
  return { status: 'success', message: 'Product image removed.' };
}

export async function addProductCompatibilityAction(
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) return { status: 'error', message: 'Unauthorized.' };

  const parsed = productCompatibilitySchema.safeParse({
    productId: formData.get('productId'),
    brandName: formData.get('brandName'),
    modelName: formData.get('modelName'),
    notes: String(formData.get('notes') ?? ''),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Provide both brand and model name.' };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('product_compatibility').insert({
    product_id: parsed.data.productId,
    brand_name: parsed.data.brandName,
    model_name: parsed.data.modelName,
    notes: parsed.data.notes || '',
  });
  if (error) return { status: 'error', message: error.message };

  const { data: prod } = await supabase
    .from('products')
    .select('slug')
    .eq('id', parsed.data.productId)
    .maybeSingle();
  revalidateCatalogPaths(parsed.data.productId, prod?.slug);
  return { status: 'success', message: 'Compatible model added.' };
}

export async function removeProductCompatibilityAction(
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff) return { status: 'error', message: 'Unauthorized.' };

  const productId = String(formData.get('productId') ?? '');
  const compatId = String(formData.get('compatId') ?? '');
  const supabase = await createServerSupabaseClient();

  const { error } = await supabase
    .from('product_compatibility')
    .delete()
    .eq('id', compatId)
    .eq('product_id', productId);
  if (error) return { status: 'error', message: error.message };

  const { data: prod } = await supabase
    .from('products')
    .select('slug')
    .eq('id', productId)
    .maybeSingle();
  revalidateCatalogPaths(productId, prod?.slug);
  return { status: 'success', message: 'Compatible model removed.' };
}

export async function adjustInventoryAction(
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.userId) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const rawCost = String(formData.get('unitCostBdt') ?? '').trim();
  const parsed = adjustInventorySchema.safeParse({
    productId: formData.get('productId'),
    direction: formData.get('direction'),
    quantity: Number(formData.get('quantity')),
    movementType: formData.get('movementType'),
    reason: String(formData.get('reason') ?? ''),
    unitCostBdt: rawCost === '' ? null : Number(rawCost),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please provide a valid quantity and adjustment reason.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const d = parsed.data;
  const delta = d.direction === 'increase' ? d.quantity : -d.quantity;
  const supabase = await createServerSupabaseClient();

  const { data: newBalance, error } = await supabase.rpc('adjust_inventory_atomic', {
    p_product_id: d.productId,
    p_quantity_delta: delta,
    p_movement_type: d.movementType,
    p_reason: d.reason,
    p_unit_cost_bdt: d.unitCostBdt ?? null,
  });

  if (error) {
    return { status: 'error', message: error.message };
  }

  const { data: prod } = await supabase
    .from('products')
    .select('slug, sku')
    .eq('id', d.productId)
    .maybeSingle();

  await writeAuditLog({
    actorId: staff.userId,
    action: 'inventory_adjusted',
    entityType: 'product',
    entityId: d.productId,
    newValues: {
      sku: prod?.sku ?? null,
      delta,
      balance_after: newBalance,
      movement_type: d.movementType,
      reason: d.reason,
    },
  });

  revalidateCatalogPaths(d.productId, prod?.slug);
  return {
    status: 'success',
    message: `Stock updated (${delta > 0 ? `+${delta}` : delta}). New balance: ${newBalance}.`,
  };
}

export async function promoteRecoveredComponentAction(
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.userId) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const mode = String(formData.get('mode') ?? '');
  const rawPayload =
    mode === 'existing_product'
      ? {
          mode: 'existing_product' as const,
          componentId: formData.get('componentId'),
          targetProductId: formData.get('targetProductId'),
          reason: String(formData.get('reason') ?? ''),
        }
      : {
          mode: 'new_product' as const,
          componentId: formData.get('componentId'),
          sku: String(formData.get('sku') ?? '').trim().toUpperCase(),
          name: String(formData.get('name') ?? ''),
          categoryId: formData.get('categoryId'),
          brandId: String(formData.get('brandId') ?? ''),
          priceBdt: Number(formData.get('priceBdt')),
          minStockThreshold: Number(formData.get('minStockThreshold') ?? 1),
          warrantyDays: Number(formData.get('warrantyDays') ?? 0),
          status: (String(formData.get('status') ?? 'draft') === 'published'
            ? 'published'
            : 'draft') as 'draft' | 'published',
          shortDescription: String(formData.get('shortDescription') ?? ''),
          reason: String(formData.get('reason') ?? ''),
        };

  const parsed = promoteRecoveredComponentSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please check all required promotion fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data: comp } = await supabase
    .from('recovered_components')
    .select(
      'id, component_name, test_status, added_to_inventory, recovery_records!inner(purchase_verified, buyback_requests!inner(status, reference_code))'
    )
    .eq('id', parsed.data.componentId)
    .maybeSingle();

  if (!comp) {
    return { status: 'error', message: 'Recovered component not found.' };
  }

  const rec = (
    Array.isArray(comp.recovery_records) ? comp.recovery_records[0] : comp.recovery_records
  ) as {
    purchase_verified: boolean;
    buyback_requests: { status: string; reference_code: string } | { status: string; reference_code: string }[];
  };
  const bb = Array.isArray(rec.buyback_requests) ? rec.buyback_requests[0] : rec.buyback_requests;

  const eligibility = getComponentPromotionEligibility({
    addedToInventory: Boolean(comp.added_to_inventory),
    purchaseVerified: Boolean(rec.purchase_verified),
    buybackStatus: bb.status as BuybackStatus,
    testStatus: comp.test_status as TestStatus,
  });

  if (!eligibility.canPromoteToDraft) {
    return { status: 'error', message: eligibility.reason };
  }

  if (parsed.data.mode === 'new_product') {
    if (parsed.data.status === 'published' && !eligibility.canPublishDirectly) {
      return {
        status: 'error',
        message: 'Untested or failed-donor components can only be staged as Draft, never published directly.',
      };
    }
    const slug = `${slugifyProductName(parsed.data.name)}-${slugifyProductName(parsed.data.sku)}`;
    const { data: productId, error } = await supabase.rpc(
      'promote_recovered_component_to_inventory',
      {
        p_component_id: parsed.data.componentId,
        p_mode: 'new_product',
        p_product_id: null,
        p_new_product: {
          sku: parsed.data.sku,
          slug,
          name: parsed.data.name,
          category_id: parsed.data.categoryId,
          brand_id: parsed.data.brandId || '',
          price_bdt: parsed.data.priceBdt,
          min_stock_threshold: parsed.data.minStockThreshold,
          warranty_days: parsed.data.warrantyDays,
          status: parsed.data.status,
          short_description:
            parsed.data.shortDescription ||
            `Recovered from verified buyback ${bb.reference_code}: ${comp.component_name}`,
        },
        p_reason: parsed.data.reason || null,
      }
    );

    if (error) {
      const missingRpc = /function.*promote_recovered_component_to_inventory/i.test(error.message);
      return {
        status: 'error',
        message: missingRpc
          ? 'Apply supabase/migrations/0006_products_inventory_hardening.sql in Supabase SQL Editor first to enable atomic promotion.'
          : error.message,
      };
    }

    await writeAuditLog({
      actorId: staff.userId,
      action: 'recovered_component_promoted',
      entityType: 'product',
      entityId: String(productId),
      newValues: { component_id: comp.id, mode: 'new_product', sku: parsed.data.sku, status: parsed.data.status },
    });

    revalidateCatalogPaths(String(productId), slug);
    return {
      status: 'success',
      productId: String(productId),
      message: `Created ${parsed.data.status} product ${parsed.data.sku} from recovered component.`,
    };
  }

  // existing_product mode
  const { data: target } = await supabase
    .from('products')
    .select('id, sku, slug, status')
    .eq('id', parsed.data.targetProductId)
    .maybeSingle();
  if (!target) {
    return { status: 'error', message: 'Target product not found.' };
  }
  if (target.status === 'published' && !eligibility.canPublishDirectly) {
    return {
      status: 'error',
      message: 'Cannot add an untested or failed-donor component directly into published sellable stock.',
    };
  }

  const { data: promotedId, error } = await supabase.rpc(
    'promote_recovered_component_to_inventory',
    {
      p_component_id: parsed.data.componentId,
      p_mode: 'existing_product',
      p_product_id: parsed.data.targetProductId,
      p_new_product: null,
      p_reason: parsed.data.reason || null,
    }
  );

  if (error) {
    const missingRpc = /function.*promote_recovered_component_to_inventory/i.test(error.message);
    return {
      status: 'error',
      message: missingRpc
        ? 'Apply supabase/migrations/0006_products_inventory_hardening.sql in Supabase SQL Editor first to enable atomic promotion.'
        : error.message,
    };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'recovered_component_promoted',
    entityType: 'product',
    entityId: String(promotedId),
    newValues: { component_id: comp.id, mode: 'existing_product', target_sku: target.sku },
  });

  revalidateCatalogPaths(target.id, target.slug);
  return {
    status: 'success',
    productId: String(promotedId),
    message: `Added recovered component units into ${target.sku} and recorded recovery_in movement.`,
  };
}

export async function updateLowStockThresholdAction(
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.userId) {
    return { status: 'error', message: 'Unauthorized: staff privileges required.' };
  }

  const parsed = updateLowStockThresholdSchema.safeParse({
    productId: formData.get('productId'),
    minStockThreshold: Number(formData.get('minStockThreshold')),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? 'Invalid low-stock threshold.',
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data: existing } = await supabase
    .from('products')
    .select('id, sku, slug, min_stock_threshold')
    .eq('id', parsed.data.productId)
    .maybeSingle();

  if (!existing) {
    return { status: 'error', message: 'Product not found.' };
  }

  const { error } = await supabase
    .from('products')
    .update({ min_stock_threshold: parsed.data.minStockThreshold })
    .eq('id', existing.id);
  if (error) {
    return { status: 'error', message: error.message };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'product_low_stock_threshold_updated',
    entityType: 'product',
    entityId: existing.id,
    oldValues: { min_stock_threshold: existing.min_stock_threshold },
    newValues: { min_stock_threshold: parsed.data.minStockThreshold, sku: existing.sku },
  });

  revalidateCatalogPaths(existing.id, existing.slug);
  return {
    status: 'success',
    message: `Low-stock threshold for ${existing.sku} set to ${parsed.data.minStockThreshold}.`,
  };
}
