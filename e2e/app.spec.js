import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Playwright creates an isolated browser context for each test.
  await page.goto('/');
});

test('main navigation opens the quiz and does not expose photo management', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'PWHL San Jose Sea Lions' })).toBeVisible();

  await page.getByTestId('nav-quiz').click();
  await expect(page.getByRole('button', { name: 'Number → Name' })).toBeVisible();
  await expect(page.getByTestId(/^quiz-option-/)).toHaveCount(4);

  await expect(page.getByTestId('nav-edit')).toHaveCount(0);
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


test('mastery star uses consistent unmastered color before and after toggling', async ({ page }) => {
  const star = page.getByTitle('Toggle mastered');
  await expect(star).toHaveClass(/\btext-slate-400\b/);
  await star.click();
  await expect(star).toHaveClass(/\btext-orange-400\b/);
  await star.click();
  await expect(star).toHaveClass(/\btext-slate-400\b/);
  await expect(page.getByText(/Mastered: 0 \/ \d+/)).toBeVisible();
});
