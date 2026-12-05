import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBackupPayload } from './backupLogic.js';

test('parses the current backup format with photos and mastered player IDs', () => {
  const mediaVault = { 12: { image: 'data:image/jpeg;base64,abc' } };
  const masteredIds = [12, 14];
  const result = parseBackupPayload(JSON.stringify({
    version: 1,
    exportedAt: '2026-12-02T12:00:00.000Z',
    mediaVault,
    masteredIds
  }));

  assert.equal(result.ok, true);
  assert.deepEqual(result.mediaVault, mediaVault);
  assert.deepEqual(result.masteredIds, masteredIds);
});

test('supports older backups wrapped in a vault property', () => {
  const vault = { 7: { image: 'legacy-photo' } };
  const result = parseBackupPayload(JSON.stringify({ vault }));

  assert.equal(result.ok, true);
  assert.deepEqual(result.mediaVault, vault);
  assert.equal(result.masteredIds, null);
});

test('supports legacy raw photo-vault objects', () => {
  const vault = { 30: { image: 'legacy-photo', number: 30 } };
  const result = parseBackupPayload(JSON.stringify(vault));

  assert.equal(result.ok, true);
  assert.deepEqual(result.mediaVault, vault);
});

test('rejects malformed JSON with a specific reason', () => {
  assert.deepEqual(parseBackupPayload('{not valid json'), {
    ok: false,
    reason: 'invalid-json'
  });
});

test('rejects null, arrays, and non-object backup roots', () => {
  for (const value of ['null', '[]', '"text"', '42']) {
    assert.deepEqual(parseBackupPayload(value), {
      ok: false,
      reason: 'invalid-data'
    });
  }
});

test('rejects an array where the photo vault should be', () => {
  assert.deepEqual(parseBackupPayload(JSON.stringify({ mediaVault: [] })), {
    ok: false,
    reason: 'invalid-data'
  });
});

test('ignores malformed mastered IDs without rejecting valid photo data', () => {
  const mediaVault = { 9: { image: 'photo' } };
  const result = parseBackupPayload(JSON.stringify({
    mediaVault,
    masteredIds: 'not-an-array'
  }));

  assert.equal(result.ok, true);
  assert.deepEqual(result.mediaVault, mediaVault);
  assert.equal(result.masteredIds, null);
});

test('rejects objects that are not photo-vault entries', () => {
  for (const value of [
    JSON.stringify({ mediaVault: { unexpected: 'value' } }),
    JSON.stringify({ mediaVault: { 30: null } }),
    JSON.stringify({ mediaVault: { 30: [] } })
  ]) {
    assert.deepEqual(parseBackupPayload(value), {
      ok: false,
      reason: 'invalid-data'
    });
  }
});
