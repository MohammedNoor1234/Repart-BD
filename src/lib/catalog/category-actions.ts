'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { getVerifiedStaffContext } from '@/lib/auth/staff';
import { createAdminRealmSupabaseClient } from '@/lib/supabase/server';
import { writeAuditLog } from '@/lib/server/audit';
import { fieldErrorsFromZod } from '@/lib/server/validation';
import { slugifyProductName } from './validation';

export interface CategoryActionState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  fieldErrors?: Record<string, string>;
}

const categorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required.').max(80),
  slug: z
    .string()
    .trim()
    .min(2, 'Slug is required.')
    .max(90)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens.'),
  description: z.string().trim().max(300).optional().or(z.literal('')),
  sortOrder: z.number().int().min(0).max(999).default(10),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

function revalidateCategoryRoutes() {
  revalidateTag('public-homepage');
  revalidatePath('/');
  revalidatePath('/parts');
  revalidatePath('/categories');
  revalidatePath('/admin/categories');
  revalidatePath('/admin/products');
  revalidatePath('/admin/products/new');
  revalidatePath('/admin/homepage');
}

export async function createCategoryAction(
  _prev: CategoryActionState,
  formData: FormData
): Promise<CategoryActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin) {
    return { status: 'error', message: 'Administrator access required.' };
  }

  const rawName = String(formData.get('name') ?? '');
  const rawSlug = String(formData.get('slug') ?? '').trim();

  const parsed = categorySchema.safeParse({
    name: rawName,
    slug: rawSlug ? slugifyProductName(rawSlug) : slugifyProductName(rawName),
    description: String(formData.get('description') ?? ''),
    sortOrder: Number(formData.get('sortOrder') ?? 10),
    isFeatured: formData.get('isFeatured') === 'on',
    isActive: formData.get('isActive') !== 'off',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const d = parsed.data;
  const supabase = await createAdminRealmSupabaseClient();
  const { data: created, error } = await supabase
    .from('product_categories')
    .insert({
      name: d.name,
      slug: d.slug,
      description: d.description ?? '',
      sort_order: d.sortOrder,
      is_featured: d.isFeatured,
      is_active: d.isActive,
    })
    .select('id, name, slug')
    .single();

  if (error) {
    return {
      status: 'error',
      message:
        error.code === '23505'
          ? 'A category with that name or slug already exists.'
          : error.message || 'Could not create category.',
    };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'category_created',
    entityType: 'product_category',
    entityId: created.id,
    newValues: { name: d.name, slug: d.slug },
  });

  revalidateCategoryRoutes();
  return { status: 'success', message: `Category "${d.name}" created.` };
}

export async function updateCategoryAction(
  _prev: CategoryActionState,
  formData: FormData
): Promise<CategoryActionState> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin) {
    return { status: 'error', message: 'Administrator access required.' };
  }

  const categoryId = String(formData.get('categoryId') ?? '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(categoryId)) {
    return { status: 'error', message: 'Invalid category ID.' };
  }

  const rawName = String(formData.get('name') ?? '');
  const rawSlug = String(formData.get('slug') ?? '').trim();

  const parsed = categorySchema.safeParse({
    name: rawName,
    slug: rawSlug ? slugifyProductName(rawSlug) : slugifyProductName(rawName),
    description: String(formData.get('description') ?? ''),
    sortOrder: Number(formData.get('sortOrder') ?? 10),
    isFeatured: formData.get('isFeatured') === 'on',
    isActive: formData.get('isActive') === 'on',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      fieldErrors: fieldErrorsFromZod(parsed.error.issues),
    };
  }

  const d = parsed.data;
  const supabase = await createAdminRealmSupabaseClient();
  const { error } = await supabase
    .from('product_categories')
    .update({
      name: d.name,
      slug: d.slug,
      description: d.description ?? '',
      sort_order: d.sortOrder,
      is_featured: d.isFeatured,
      is_active: d.isActive,
    })
    .eq('id', categoryId);

  if (error) {
    return {
      status: 'error',
      message:
        error.code === '23505'
          ? 'Another category already uses that name or slug.'
          : error.message || 'Could not update category.',
    };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'category_updated',
    entityType: 'product_category',
    entityId: categoryId,
    newValues: { name: d.name, slug: d.slug, is_active: d.isActive },
  });

  revalidateCategoryRoutes();
  return { status: 'success', message: `Category "${d.name}" updated.` };
}

export async function deleteCategoryAction(
  categoryId: string
): Promise<{ status: 'success' | 'error'; message: string }> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isAdmin) {
    return { status: 'error', message: 'Administrator access required.' };
  }

  if (!/^[0-9a-f-]{36}$/i.test(categoryId)) {
    return { status: 'error', message: 'Invalid category ID.' };
  }

  const supabase = await createAdminRealmSupabaseClient();
  const { count } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', categoryId);

  if ((count ?? 0) > 0) {
    return {
      status: 'error',
      message: `Cannot delete: ${count} product(s) still belong to this category. Reassign or deactivate instead.`,
    };
  }

  const { error } = await supabase
    .from('product_categories')
    .delete()
    .eq('id', categoryId);

  if (error) {
    return { status: 'error', message: error.message || 'Could not delete category.' };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'category_deleted',
    entityType: 'product_category',
    entityId: categoryId,
  });

  revalidateCategoryRoutes();
  return { status: 'success', message: 'Unused category deleted.' };
}

export async function toggleProductHomepagePlacementAction(input: {
  productId: string;
  field: 'is_featured' | 'is_recent_drop';
  value: boolean;
}): Promise<{ status: 'success' | 'error'; message: string; migrationPending?: boolean }> {
  const staff = await getVerifiedStaffContext();
  if (!staff || !staff.isStaff) {
    return { status: 'error', message: 'Staff access required.' };
  }
  if (!/^[0-9a-f-]{36}$/i.test(input.productId)) {
    return { status: 'error', message: 'Invalid product ID.' };
  }

  const supabase = await createAdminRealmSupabaseClient();
  const { error } = await supabase
    .from('products')
    .update({ [input.field]: input.value })
    .eq('id', input.productId);

  if (error) {
    if (error.message?.includes('is_recent_drop') || error.code === '42703') {
      return {
        status: 'error',
        migrationPending: true,
        message: 'Apply migration 0016 to enable independent Recent Drops controls.',
      };
    }
    return { status: 'error', message: error.message || 'Failed to update homepage placement.' };
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: 'product_homepage_placement_updated',
    entityType: 'product',
    entityId: input.productId,
    newValues: { [input.field]: input.value },
  });

  revalidateTag('public-homepage');
  revalidatePath('/');
  revalidatePath('/parts');
  revalidatePath('/admin/homepage');
  revalidatePath('/admin/products');
  return { status: 'success', message: 'Homepage placement updated.' };
}
