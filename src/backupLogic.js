export function parseBackupPayload(rawText) {
  let parsed;

  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, reason: 'invalid-json' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: 'invalid-data' };
  }

  // Support current exports, older wrapped backups, and legacy raw vault objects.
  const mediaVault = parsed.mediaVault || parsed.vault || parsed;
  if (!mediaVault || typeof mediaVault !== 'object' || Array.isArray(mediaVault)) {
    return { ok: false, reason: 'invalid-data' };
  }

  const hasValidEntries = Object.values(mediaVault).every(entry => (
    entry
    && typeof entry === 'object'
    && !Array.isArray(entry)
    && (
      typeof entry.image === 'string'
      || typeof entry.playerName === 'string'
      || typeof entry.number === 'number'
      || typeof entry.cropX === 'number'
      || typeof entry.cropY === 'number'
      || typeof entry.zoom === 'number'
    )
  ));

  if (!hasValidEntries) {
    return { ok: false, reason: 'invalid-data' };
  }

  return {
    ok: true,
    mediaVault,
    masteredIds: Array.isArray(parsed.masteredIds) ? parsed.masteredIds : null
  };
}
