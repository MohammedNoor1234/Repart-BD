import { expect, test } from '@playwright/test';

test.describe('Public critical flows & health', () => {
  test('GET /api/health returns minimal safe status without secrets', async ({ request }) => {
    const res = await request.get('/api/health');
    expect([200, 503]).toContain(res.status());
    const body = await res.json();
    expect(body).toHaveProperty('status');
    expect(body).toHaveProperty('service', 'repart-bd');
    expect(body).toHaveProperty('checks.database');
    expect(body).toHaveProperty('timestamp');
    const serialized = JSON.stringify(body);
    expect(serialized).not.toMatch(/supabase\.co|service_role|eyJ|secret|password/i);
  });

  test('homepage, catalog, contact, and request-part render without overflow', async ({ page }) => {
    for (const path of ['/', '/parts', '/contact', '/request-part', '/support']) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow, `Horizontal overflow detected on ${path}`).toBe(false);
    }

    await page.goto('/parts');
    await expect(page.getByText('Coming Soon')).toHaveCount(0);

    await page.goto('/contact');
    await expect(page.getByRole('button', { name: /send message/i })).toBeVisible();

    await page.goto('/request-part');
    await expect(page.getByRole('button', { name: /submit part request/i })).toBeVisible();
  });

  test('floating support assistant opens cleanly on public pages and hides on /auth/login', async ({
    page,
  }) => {
    await page.goto('/');
    const launcher = page.getByRole('button', { name: /open support assistant/i });
    await expect(launcher).toBeVisible();
    await launcher.click();
    const dialog = page.getByRole('dialog', { name: /repart bd support assistant/i });
    await expect(dialog).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow, 'Horizontal overflow while floating support dialog is open').toBe(false);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    await page.goto('/auth/login');
    await expect(page.getByRole('button', { name: /open support assistant/i })).toHaveCount(0);
  });

  test('protected customer routes redirect to /auth/login and admin routes redirect to isolated /admin/login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/auth\/login\?next=/);

    for (const route of ['/admin', '/admin/dashboard', '/admin/cms', '/admin/inspections']) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/admin\/login\?next=/);
    }

    // Standalone /admin/login must not render customer header/footer/support widget
    await page.goto('/admin/login');
    await expect(page.getByRole('navigation', { name: /main navigation/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /open support assistant/i })).toHaveCount(0);
  });
});

// Optional authenticated E2E tests (run locally/in CI with dedicated ephemeral test credentials).
test.describe('Authenticated role-separated workflows', () => {
  const custEmail = process.env.E2E_CUSTOMER_EMAIL;
  const custPass = process.env.E2E_CUSTOMER_PASSWORD;
  const techEmail = process.env.E2E_TECH_EMAIL;
  const techPass = process.env.E2E_TECH_PASSWORD;
  const admEmail = process.env.E2E_ADMIN_EMAIL;
  const admPass = process.env.E2E_ADMIN_PASSWORD;

  test('customer accesses /dashboard tabs and is blocked from /admin', async ({ page }) => {
    test.skip(!custEmail || !custPass, 'E2E_CUSTOMER_* credentials not set');
    await page.goto('/auth/login');
    await page.getByLabel(/email/i).fill(custEmail!);
    await page.getByRole('textbox', { name: /^password$/i }).fill(custPass!);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL(/\/dashboard/);

    await expect(page.getByText('Customer Portal')).toBeVisible();
    await page.getByRole('tab', { name: /part requests/i }).click();
    await expect(page).toHaveURL(/\?tab=requests/);

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/auth\/unauthorized/);
  });

  test('technician accesses operational /admin queues with vertical sidebar and is blocked from /admin/cms', async ({
    page,
  }) => {
    test.skip(!techEmail || !techPass, 'E2E_TECH_* credentials not set');
    await page.goto('/admin/login');
    await page.getByLabel(/username or staff email/i).fill(techEmail!);
    await page.getByRole('textbox', { name: /^password$/i }).fill(techPass!);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL(/\/admin\/dashboard/);

    await expect(page.getByRole('navigation', { name: /admin console navigation/i })).toBeVisible();
    await expect(page.locator('aside').first()).toBeVisible();
    await expect(page.getByRole('navigation', { name: /main navigation/i })).toHaveCount(0);

    await page.goto('/admin/cms');
    await expect(page.getByText('Administrator Privileges Required')).toBeVisible();
  });

  test('admin logs into isolated /admin/dashboard with independent sidebar and logs out to /admin/login', async ({
    page,
  }) => {
    test.skip(!admEmail || !admPass, 'E2E_ADMIN_* credentials not set');
    await page.goto('/admin/login');
    await page.getByLabel(/username or staff email/i).fill(admEmail!);
    await page.getByRole('textbox', { name: /^password$/i }).fill(admPass!);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL(/\/admin\/dashboard/);

    await expect(page.locator('aside').first()).toBeVisible();
    await expect(page.getByRole('navigation', { name: /admin console navigation/i })).toBeVisible();
    await expect(page.getByRole('navigation', { name: /main navigation/i })).toHaveCount(0);

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto('/admin/cms');
    await expect(page.getByRole('tab', { name: /faqs/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /audit logs/i })).toBeVisible();
  });
});
