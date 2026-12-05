import { test, expect } from '@playwright/test';

test('PWA install metadata points to a valid Android-ready app icon', async ({ page }) => {
  await page.goto('/');

  const installAssets = await page.evaluate(async () => {
    const manifestResponse = await fetch('./manifest.webmanifest');
    if (!manifestResponse.ok) throw new Error('Manifest could not be loaded');
    const manifest = await manifestResponse.json();
    const icon = manifest.icons.find(item =>
      item.src.endsWith('sea-lions-icon.svg') && item.purpose.includes('maskable')
    );
    if (!icon) throw new Error('Maskable SVG app icon is missing from the manifest');

    const iconResponse = await fetch(new URL(icon.src, document.baseURI));
    if (!iconResponse.ok) throw new Error('Manifest app icon could not be loaded');
    const iconBlob = await iconResponse.blob();
    const objectUrl = URL.createObjectURL(iconBlob);
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    URL.revokeObjectURL(objectUrl);

    return {
      display: manifest.display,
      startUrl: manifest.start_url,
      scope: manifest.scope,
      iconType: icon.type,
      iconPurpose: icon.purpose,
      iconContentType: iconResponse.headers.get('content-type'),
      iconWidth: image.naturalWidth,
      iconHeight: image.naturalHeight
    };
  });

  expect(installAssets.display).toBe('standalone');
  expect(installAssets.startUrl).toBe('./');
  expect(installAssets.scope).toBe('./');
  expect(installAssets.iconType).toBe('image/svg+xml');
  expect(installAssets.iconPurpose).toContain('maskable');
  expect(installAssets.iconContentType).toContain('image/svg+xml');
  expect(installAssets.iconWidth).toBe(512);
  expect(installAssets.iconHeight).toBe(512);
});
