import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER_IMAGE_FILES, getPlayerImagePath } from './playerMedia.js';

const player = { id: 30, name: 'Corinne Schroeder', number: 30 };

test('players without a centrally published photo use the placeholder', () => {
  assert.equal(getPlayerImagePath(player, './'), null);
});

test('shared photo paths use the configured public base URL', () => {
  const original = PLAYER_IMAGE_FILES[30];
  PLAYER_IMAGE_FILES[30] = '30-corinne-schroeder.jpg';
  try {
    assert.equal(getPlayerImagePath(player, './'), './players/30-corinne-schroeder.jpg');
    assert.equal(getPlayerImagePath(player, '/sealions-flashcards/'), '/sealions-flashcards/players/30-corinne-schroeder.jpg');
  } finally {
    if (original === undefined) delete PLAYER_IMAGE_FILES[30];
    else PLAYER_IMAGE_FILES[30] = original;
  }
});

test('unknown player IDs do not resolve to another player photo', () => {
  assert.equal(getPlayerImagePath({ ...player, id: 999 }, '/'), null);
});


test('rights-unverified photos are not mapped', () => {
  for (const id of [2, 5]) assert.equal(getPlayerImagePath({ id }, './'), null);
});
