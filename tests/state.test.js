import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, completeTask, castAt, droneRaid, secureCage, restoreGame, MAX_ENERGY, MONSTERS } from '../src/state.js';

test('chores replenish magic, respect a cooldown, and never exceed the cap', () => {
  const state = newGame(); state.energy = 0;
  assert.equal(completeTask(state, 'food', 100000).ok, true);
  assert.equal(state.energy, 3);
  assert.equal(completeTask(state, 'food', 105000).reason, 'cooldown');
  assert.equal(state.energy, 3);
  assert.equal(completeTask(state, 'food', 120000).ok, true);
  completeTask(state, 'water', 120000);
  assert.equal(state.energy, MAX_ENERGY);
  assert.equal(completeTask(state, 'made-up', 120000).ok, false);
});

test('weird, silly, and scary monsters require one, two, and three spells', () => {
  for (const monster of MONSTERS) {
    const state = newGame(); state.energy = MAX_ENERGY;
    for (let i = 1; i <= monster.danger; i++) {
      assert.equal(castAt(state, monster.id).caught, i === monster.danger);
    }
    assert.deepEqual(state.captured, [monster.id]);
    assert.equal(state.energy, MAX_ENERGY - monster.danger);
    assert.equal(castAt(state, monster.id).ok, false);
    assert.equal(state.energy, MAX_ENERGY - monster.danger);
  }
});

test('empty magic cannot capture a monster or progress its hit count', () => {
  const state = newGame(); state.energy = 0;
  assert.equal(castAt(state, 'luna').reason, 'energy');
  assert.deepEqual(state.hits, {});
  assert.equal(castAt(state, 'nonexistent').reason, 'target');
});

test('the full play loop can be won, raided, and won again', () => {
  const state = newGame(); let time = 100000;
  for (const monster of MONSTERS) {
    completeTask(state, 'food', time += 21000);
    for (let i = 0; i < monster.danger; i++) castAt(state, monster.id);
  }
  assert.equal(state.won, true); assert.equal(state.captured.length, 5);
  secureCage(state);
  assert.equal(droneRaid(state).blocked, true);
  assert.equal(state.captured.length, 5); assert.equal(state.shield, false);
  const { escaped } = droneRaid(state);
  assert.equal(state.captured.length, 4); assert.equal(state.won, false);
  completeTask(state, 'food', time += 21000);
  assert.equal(castAt(state, escaped).won, true);
});

test('save restoration preserves a partially completed game', () => {
  const state = newGame({ name: 'Testhelt', outfit: '#73a899', hair: '#654538', skin: '#bd805a', style: 'long' });
  castAt(state, 'muffin'); castAt(state, 'luna'); completeTask(state, 'water'); secureCage(state);
  assert.deepEqual(restoreGame(JSON.stringify(state)), state);
});

test('malformed saves fail safely and invalid values are sanitized', () => {
  for (const value of [null, '{}', 'broken JSON', '[]', '{"version":2}']) assert.equal(restoreGame(value), null);
  const restored = restoreGame(JSON.stringify({ version: 1, hero: { name: 'x'.repeat(100), outfit: 'bad', style: 'invalid' }, energy: -40, captured: ['muffin', 'muffin', 'invalid'], hits: { luna: 9, mos: 1 }, tasks: { food: 'not a timestamp' } }));
  assert.equal(restored.energy, 0); assert.equal(restored.hero.name.length, 18);
  assert.deepEqual(restored.captured, ['muffin']); assert.deepEqual(restored.hits, { mos: 1 });
  assert.deepEqual(restored.tasks, {});
});
