import { test, expect } from '@playwright/test';

test('installed app shell keeps shared images and mastery available offline', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'PWHL San Jose Sea Lions' })).toBeVisible();

  // Load a shared same-origin image while online so the service worker caches it.
  const onlineImage = await page.evaluate(async () => {
    const response = await fetch('./test-fixtures/offline-test.svg');
    return { ok: response.ok, contentType: response.headers.get('content-type') };
  });
  expect(onlineImage.ok).toBe(true);
  expect(onlineImage.contentType).toContain('image/svg+xml');

  await page.evaluate(() => localStorage.setItem('sealion_mastered_v1', '[30]'));
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  await page.context().setOffline(true);
  await page.reload();

  await expect(page.getByRole('heading', { name: 'PWHL San Jose Sea Lions' })).toBeVisible();
  await expect(page.getByText(/Mastered: 1 \/ \d+/)).toBeVisible();

  const offlineImage = await page.evaluate(async () => {
    const response = await fetch('./test-fixtures/offline-test.svg');
    return { ok: response.ok, contentType: response.headers.get('content-type') };
  });
  expect(offlineImage.ok).toBe(true);
  expect(offlineImage.contentType).toContain('image/svg+xml');

  await page.context().setOffline(false);
});
