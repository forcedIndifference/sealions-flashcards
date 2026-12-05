import { test, expect } from '@playwright/test';

async function readIndexedDbValue(page, key) {
  return page.evaluate(async (storageKey) => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('sea-lions-flashcards', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const request = database.transaction('app-data', 'readonly')
          .objectStore('app-data')
          .get(storageKey);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally {
      database.close();
    }
  }, key);
}


async function writeIndexedDbValue(page, key, value) {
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

test.beforeEach(async ({ page }) => {
  // Playwright creates an isolated browser context for each test.
  await page.goto('/');
  await expect(page.getByTestId('app-root')).toHaveAttribute('data-storage-ready', 'true');
});

test('main navigation opens the quiz and photo management screens', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'PWHL San Jose Sea Lions' })).toBeVisible();

  await page.getByTestId('nav-quiz').click();
  await expect(page.getByRole('button', { name: 'Number → Name' })).toBeVisible();
  await expect(page.getByTestId(/^quiz-option-/)).toHaveCount(4);

  await page.getByTestId('nav-edit').click();
  await expect(page.getByRole('heading', { name: 'Photo Vault & Backup Tools' })).toBeVisible();
});

test('quiz accepts an answer and displays feedback', async ({ page }) => {
  await page.getByTestId('nav-quiz').click();
  await page.getByRole('button', { name: 'Name → Number' }).click();

  await expect(page.getByText("What is this player's jersey number?")).toBeVisible();
  await page.getByTestId(/^quiz-option-/).first().click();
  await expect(page.getByTestId('quiz-feedback')).toContainText(/Correct!|Not quite/);
});

test('mastery selection survives a browser reload', async ({ page }) => {
  const masteryCount = page.getByText(/Mastered: \d+ \/ \d+/);
  await expect(masteryCount).toContainText('Mastered: 0 /');

  await page.getByTitle('Toggle mastered').click();
  await expect(masteryCount).toContainText('Mastered: 1 /');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('sealion_mastered_v1'))).toBe('[30]');

  await page.reload();
  await expect(page.getByText(/Mastered: 1 \/ \d+/)).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('sealion_mastered_v1') || '[]'))).toEqual([30]);
});

test('backup import, photo persistence, and automatic snapshot recovery work', async ({ page }) => {
  await page.getByTestId('nav-edit').click();
  const backup = {
    mediaVault: {
      30: {
        image: 'data:image/png;base64,aGVsbG8=',
        playerName: 'Corinne Schroeder',
        number: 30
      }
    },
    masteredIds: [30]
  };

  await page.getByTestId('backup-json-text').fill(JSON.stringify(backup));
  await page.getByTestId('apply-backup-json').click();
  await expect(page.getByText('Restored 1 player photo entries.')).toBeVisible();
  await expect.poll(async () => {
    const vault = await readIndexedDbValue(page, 'mediaVault');
    return Boolean(vault?.['30']?.image);
  }).toBe(true);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('sealion_mastered_v1'))).toBe('[30]');

  // Clearing a photo should leave the previous saved vault available for one-step recovery.
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByText('Default badge').first()).toBeVisible();
  const savedSnapshot = await readIndexedDbValue(page, 'backupSnapshot');
  expect(savedSnapshot?.vault?.['30']?.image).toBeTruthy();

  // Simulate an extra photo entry added after the snapshot was saved.
  await writeIndexedDbValue(page, 'mediaVault', {
    ...(await readIndexedDbValue(page, 'mediaVault')),
    999: { image: 'data:image/png;base64,ZXh0cmE=', playerName: 'Extra Test Entry', number: 999 }
  });

  await page.getByRole('button', { name: 'Restore Auto-Snapshot' }).click();
  await expect(page.getByText('Restored automatic backup snapshot.')).toBeVisible();
  await expect(page.getByText('Custom photo saved')).toBeVisible();
  await expect.poll(() => readIndexedDbValue(page, 'mediaVault')).toEqual(savedSnapshot.vault);

  await page.reload();
  await page.getByTestId('nav-edit').click();
  await expect(page.getByText('#30 Corinne Schroeder')).toBeVisible();
  await expect(page.getByText('Custom photo saved')).toBeVisible();
});

test('invalid backup JSON is rejected without replacing saved data', async ({ page }) => {
  await page.getByTestId('nav-edit').click();
  await page.getByTestId('backup-json-text').fill('{broken json');
  await page.getByTestId('apply-backup-json').click();

  await expect(page.getByText('Invalid JSON format. Check your pasted text and try again.')).toBeVisible();
  await expect.poll(() => readIndexedDbValue(page, 'mediaVault')).toEqual({});

  await page.getByTestId('backup-json-text').fill(JSON.stringify({
    mediaVault: { unexpected: 'not a player photo entry' }
  }));
  await page.getByTestId('apply-backup-json').click();
  await expect(page.getByText('Could not find valid player photo data in that JSON.')).toBeVisible();
  await expect.poll(() => readIndexedDbValue(page, 'mediaVault')).toEqual({});
});

test('player photo upload, crop, and persistence work in the browser', async ({ page }) => {
  await page.getByTestId('nav-edit').click();
  await page.getByRole('button', { name: 'Upload / Crop' }).first().click();
  await expect(page.getByRole('heading', { name: 'Crop Photo — #30 Corinne Schroeder' })).toBeVisible();

  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#168bd2"/><circle cx="60" cy="60" r="35" fill="#f97316"/></svg>';
  await page.getByTestId('player-photo-file').setInputFiles({
    name: 'test-player-photo.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(svg)
  });

  await expect(page.getByAltText('Crop preview')).toBeVisible();
  await page.getByTestId('save-cropped-photo').click();
  await expect(page.getByText('Saved cropped photo for #30 Corinne Schroeder.')).toBeVisible();
  await expect(page.getByText('Custom photo saved')).toBeVisible();
  await expect.poll(async () => {
    const vault = await readIndexedDbValue(page, 'mediaVault');
    return Boolean(vault?.['30']?.image);
  }).toBe(true);

  await page.reload();
  await page.getByTestId('nav-edit').click();
  await expect(page.getByText('Custom photo saved')).toBeVisible();
});

test('changing quiz type cancels the previous question timer', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.getByTestId('nav-quiz').click();
  await page.getByTestId(/^quiz-option-/).first().click();
  await expect(page.getByTestId('quiz-feedback')).toBeVisible();

  await page.clock.runFor(500);
  await page.getByTestId('quiz-type-name').click();
  await expect(page.getByTestId('quiz-prompt')).toContainText("What is this player's jersey number?");

  // The old timer would fire now and incorrectly switch back to its captured question type.
  await page.clock.runFor(1100);
  await expect(page.getByTestId('quiz-prompt')).toContainText("What is this player's jersey number?");
  await expect(page.getByTestId(/^quiz-option-/)).toHaveCount(4);
});

test('flashcard position filters and previous/next navigation wrap correctly', async ({ page }) => {
  await page.getByRole('button', { name: 'Goalie (4)' }).click();
  await expect(page.getByText('Card 1 of 4')).toBeVisible();

  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(page.getByText('Card 4 of 4')).toBeVisible();

  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Card 1 of 4')).toBeVisible();

  await page.getByRole('button', { name: 'Forward (13)' }).click();
  await expect(page.getByText('Card 1 of 13')).toBeVisible();
});

test('flashcard flips to player details and back', async ({ page }) => {
  await expect(page.getByText('Click card to flip for bio')).toBeVisible();
  await page.getByTestId('flashcard').click();
  await expect(page.getByText('Player Details')).toBeVisible();
  await expect(page.getByText('Catches')).toBeVisible();

  await page.getByTestId('flashcard').click();
  await expect(page.getByText('Click card to flip for bio')).toBeVisible();
});

test('legacy localStorage photos migrate into IndexedDB', async ({ page }) => {
  // Leave the app document first so it cannot hold an IndexedDB connection during cleanup.
  await page.goto('/manifest.webmanifest');

  const legacyVault = {
    30: {
      image: 'data:image/png;base64,aGVsbG8=',
      playerName: 'Corinne Schroeder',
      number: 30
    }
  };

  await page.evaluate(async (vault) => {
    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase('sea-lions-flashcards');
      request.onsuccess = resolve;
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Could not clear test database'));
    });
    localStorage.setItem('sealion_media_vault_v1', JSON.stringify(vault));
    localStorage.setItem('sealion_backup_snapshot_v1', JSON.stringify({
      savedAt: '2026-01-01T00:00:00.000Z',
      vault
    }));
  }, legacyVault);

  await page.goto('/');
  await expect(page.getByTestId('app-root')).toHaveAttribute('data-storage-ready', 'true');
  await expect.poll(() => readIndexedDbValue(page, 'mediaVault')).toEqual(legacyVault);
  await expect.poll(() => readIndexedDbValue(page, 'backupSnapshot')).toMatchObject({ vault: legacyVault });
  await expect.poll(() => page.evaluate(() => ({
    vault: localStorage.getItem('sealion_media_vault_v1'),
    backup: localStorage.getItem('sealion_backup_snapshot_v1')
  }))).toEqual({ vault: null, backup: null });

  await page.getByTestId('nav-edit').click();
  await expect(page.getByText('Custom photo saved')).toBeVisible();
});

test('PWA manifest and offline app shell work in production preview', async ({ page }) => {
  const manifest = await page.evaluate(async () => {
    const response = await fetch('./manifest.webmanifest');
    return response.json();
  });
  expect(manifest.display).toBe('standalone');
  expect(manifest.short_name).toBe('Sea Lions');
  expect(manifest.icons.some(icon => icon.src.endsWith('sea-lions-icon.svg') && icon.purpose === 'any')).toBe(true);
  expect(manifest.icons.some(icon => icon.src.endsWith('sea-lions-icon.svg') && icon.purpose === 'maskable')).toBe(true);
  const iconResponse = await page.request.get('./icons/sea-lions-icon.svg');
  expect(iconResponse.ok()).toBe(true);
  expect(iconResponse.headers()['content-type']).toContain('image/svg+xml');

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  await page.context().setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'PWHL San Jose Sea Lions' })).toBeVisible();
  await page.context().setOffline(false);
});
