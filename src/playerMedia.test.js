import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MEDIA_ENTRY, getMediaForPlayer } from './playerMedia.js';

const player = { id: 12, name: 'Évelyne Blais-Savoie', number: 6 };

test('uses a photo entry keyed by the current player ID first', () => {
  const vault = {
    12: { image: 'current-photo' },
    old: { playerName: player.name, image: 'older-photo' }
  };

  assert.deepEqual(getMediaForPlayer(vault, player), {
    ...DEFAULT_MEDIA_ENTRY,
    image: 'current-photo'
  });
});

test('finds older photo entries by normalized player name', () => {
  const vault = {
    old: { playerName: 'Evelyne Blais Savoie', image: 'legacy-photo' }
  };

  assert.deepEqual(getMediaForPlayer(vault, player), {
    ...DEFAULT_MEDIA_ENTRY,
    ...vault.old
  });
});

test('falls back to jersey number when no player name matches', () => {
  const vault = {
    old: { number: '6', image: 'number-match-photo' }
  };

  assert.deepEqual(getMediaForPlayer(vault, player), {
    ...DEFAULT_MEDIA_ENTRY,
    ...vault.old
  });
});

test('returns default photo settings when no entry matches', () => {
  assert.deepEqual(getMediaForPlayer({}, player), DEFAULT_MEDIA_ENTRY);
});

test('returns independent defaults without mutating the shared default entry', () => {
  const first = getMediaForPlayer({}, player);
  first.cropX = 10;

  const second = getMediaForPlayer({}, player);
  assert.equal(second.cropX, DEFAULT_MEDIA_ENTRY.cropX);
});
