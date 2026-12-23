import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDate, formatDateTime, formatDuration, formatRelative, formatTime } from '../src/utils/date.js';

process.env.TZ = 'Asia/Dubai'; // UTC+4 toute l'année

test('les dates SQLite sont lues en UTC, puis affichées en heure locale', () => {
  assert.equal(parseDate('2026-06-01 10:30:00').toISOString(), '2026-06-01T10:30:00.000Z');
  assert.equal(formatTime('2026-06-01 10:30:00'), '14:30');
  assert.match(formatDateTime('2026-06-01 22:30:00'), /^02\/06.*02:30$/);
});

test('une date absente ou invalide affiche --', () => {
  for (const value of [null, undefined, '', 'pas une date']) {
    assert.equal(parseDate(value), null);
    assert.equal(formatTime(value), '--');
    assert.equal(formatRelative(value), '--');
  }
});

test('le temps écoulé change d’unité', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-06-10T12:00:00Z') });
  assert.equal(formatRelative('2026-06-10 11:59:30'), "à l'instant");
  assert.equal(formatRelative('2026-06-10 11:55:00'), 'il y a 5 min');
  assert.equal(formatRelative('2026-06-10 09:59:00'), 'il y a 2 h');
  assert.equal(formatRelative('2026-06-07 12:00:00'), 'il y a 3 j');
});

test('les durées sont lisibles', () => {
  assert.equal(formatDuration(45), '45 s');
  assert.equal(formatDuration(120), '2 min');
  assert.equal(formatDuration(95), '1 min 35 s');
  assert.equal(formatDuration(null), '0 s');
});
