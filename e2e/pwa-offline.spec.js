import { test, expect } from '@playwright/test';

async function saveIndexedDbValue(page, key, value) {
  await page.evaluate(async ({ storageKey, storageValue }) => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('sea-lions-flashcards', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    try {
      await new Promise((resolve, reject) => {
        const transaction = database.transaction('app-data', 'readwrite');
        transaction.objectStore('app-data').put(storageValue, storageKey);
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      database.close();
    }
  }, { storageKey: key, storageValue: value });
}

test('installed app shell keeps player photos and mastery available offline', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('app-root')).toHaveAttribute('data-storage-ready', 'true');

  // Seed a realistic saved photo and mastery state before disconnecting.
  await saveIndexedDbValue(page, 'mediaVault', {
    30: {
      image: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMjAiIGhlaWdodD0iMTIwIj48cmVjdCB3aWR0aD0iMTIwIiBoZWlnaHQ9IjEyMCIgZmlsbD0iIzE2OGJkMiIvPjxjaXJjbGUgY3g9IjYwIiBjeT0iNjAiIHI9IjM1IiBmaWxsPSIjZjk3MzE2Ii8+PC9zdmc+',
      playerName: 'Corinne Schroeder',
      number: 30
    }
  });
  await page.evaluate(() => localStorage.setItem('sealion_mastered_v1', '[30]'));

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  await page.context().setOffline(true);
  await page.reload();

  await expect(page.getByRole('heading', { name: 'PWHL San Jose Sea Lions' })).toBeVisible();
  await expect(page.getByText(/Mastered: 1 \/ \d+/)).toBeVisible();

  await page.getByTestId('nav-edit').click();
  await expect(page.getByText('Custom photo saved')).toBeVisible();
  await expect(page.getByText('#30 Corinne Schroeder')).toBeVisible();

  await page.context().setOffline(false);
});
