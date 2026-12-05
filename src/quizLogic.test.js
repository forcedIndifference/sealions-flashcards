import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuizRound, filterPlayers } from './quizLogic.js';

const players = [
  { id: 1, name: 'A', number: 1, position: 'Forward' },
  { id: 2, name: 'B', number: 2, position: 'Defense' },
  { id: 3, name: 'C', number: 3, position: 'Goalie' },
  { id: 4, name: 'D', number: 4, position: 'Forward' },
  { id: 5, name: 'E', number: 5, position: 'Defense' }
];

test('position filters return the expected players', () => {
  assert.equal(filterPlayers(players, 'All').length, 5);
  assert.deepEqual(filterPlayers(players, 'Forward').map(p => p.id), [1, 4]);
  assert.deepEqual(filterPlayers(players, 'Goalie').map(p => p.id), [3]);
});

test('position filters return an empty list for a position with no players', () => {
  assert.deepEqual(filterPlayers(players, 'Center'), []);
});

test('position filtering does not mutate the original roster', () => {
  const originalOrder = players.map(player => player.id);
  filterPlayers(players, 'Forward').reverse();
  assert.deepEqual(players.map(player => player.id), originalOrder);
});

test('quiz round contains one target and three distinct distractors', () => {
  const round = createQuizRound(players, 'number', () => 0.2);
  assert.equal(round.options.length, 4);
  assert.equal(round.options.filter(p => p.id === round.target.id).length, 1);
  assert.equal(new Set(round.options.map(p => p.id)).size, 4);
});

test('quiz round options are original roster entries and do not mutate the roster', () => {
  const originalOrder = players.map(player => player.id);
  const round = createQuizRound(players, 'face', () => 0.2);
  assert.ok(round.options.every(option => players.includes(option)));
  assert.deepEqual(players.map(player => player.id), originalOrder);
});

test('all three explicit quiz types are preserved', () => {
  for (const type of ['face', 'number', 'name']) {
    assert.equal(createQuizRound(players, type, () => 0.2).chosenType, type);
  }
});

test('mixed mode can produce each of the three supported question types', () => {
  const expected = ['face', 'number', 'name'];
  const randomValues = [0, 0.34, 0.99];
  expected.forEach((type, index) => {
    let firstCall = true;
    const random = () => {
      if (firstCall) {
        firstCall = false;
        return randomValues[index];
      }
      return 0.2;
    };
    assert.equal(createQuizRound(players, 'mixed', random).chosenType, type);
  });
});

test('name-to-number rounds do not include another player with the same jersey number', () => {
  const roster = [
    ...players,
    { id: 6, name: 'Duplicate', number: 1, position: 'Forward' }
  ];
  const round = createQuizRound(roster, 'name', () => 0);
  assert.equal(round.target.id, 1);
  assert.ok(round.options.every(player => player.number !== 1 || player.id === 1));
});

test('name-to-number rounds decline when duplicate jersey numbers leave too few distractors', () => {
  const roster = [
    players[0],
    players[1],
    { id: 6, name: 'Duplicate', number: 1, position: 'Forward' },
    players[3]
  ];
  assert.equal(createQuizRound(roster, 'name', () => 0), null);
});

test('quiz round safely declines a roster with fewer than four players', () => {
  assert.equal(createQuizRound(players.slice(0, 3), 'face'), null);
});

test('quiz round safely declines a non-array roster', () => {
  assert.equal(createQuizRound(null, 'face'), null);
});

test('unsupported question types fail loudly instead of creating malformed rounds', () => {
  assert.throws(() => createQuizRound(players, 'unknown'), /Unsupported quiz question type/);
});
