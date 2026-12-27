import test from 'node:test';
import assert from 'node:assert/strict';
import {
  localDateKey, dateFromKey, periodBounds, dueOnDate, habitStreak,
  focusTotals, formatDuration, calculateInsights, isValidPin
} from './domain.js';

test('local date keys use local calendar components', () => {
  assert.equal(localDateKey(new Date(2026, 11, 27, 8, 30)), '2026-12-27');
  assert.equal(dateFromKey('2026-12-27').getDate(), 27);
});

test('weekly reporting starts on Sunday', () => {
  const { start, end } = periodBounds('week', new Date(2026, 11, 27, 15));
  assert.equal(start.getDay(), 0);
  assert.equal(start.getDate(), 27);
  assert.equal(end.getDate(), 3);
});

test('period bounds create correct quarter and half-year windows', () => {
  const quarter = periodBounds('quarter', new Date(2026, 4, 20));
  assert.equal(quarter.start.getMonth(), 3);
  assert.equal(quarter.end.getMonth(), 6);
  const half = periodBounds('half', new Date(2026, 8, 2));
  assert.equal(half.start.getMonth(), 6);
  assert.equal(half.end.getMonth(), 0);
  assert.equal(half.end.getFullYear(), 2027);
});

test('habit schedules support daily, weekdays and intervals', () => {
  const daily = { schedule: { type: 'daily' } };
  assert.equal(dueOnDate(daily, '2026-12-27'), true);
  const weekly = { schedule: { type: 'weekly', days: [1, 3, 5] } };
  assert.equal(dueOnDate(weekly, '2026-12-28'), true);
  assert.equal(dueOnDate(weekly, '2026-12-27'), false);
  const interval = { activeFrom: '2026-12-25', schedule: { type: 'interval', everyDays: 2 } };
  assert.equal(dueOnDate(interval, '2026-12-27'), true);
  assert.equal(dueOnDate(interval, '2026-12-28'), false);
});

test('missing habit logs are not failures and do not extend streaks', () => {
  const logs = [
    { habitId: 'h1', localDate: '2026-12-27', status: 'completed' },
    { habitId: 'h1', localDate: '2026-12-26', status: 'completed' },
    { habitId: 'h1', localDate: '2026-12-24', status: 'completed' }
  ];
  assert.equal(habitStreak('h1', logs, '2026-12-27'), 2);
});

test('focus totals exclude a currently running break from active work', () => {
  const session = { status: 'running', phase: 'break', phaseStartedAt: Date.now() - 10_000, actualWorkSeconds: 120, actualBreakSeconds: 30 };
  const totals = focusTotals(session);
  assert.equal(totals.work, 120);
  assert.ok(totals.breaks >= 39 && totals.breaks <= 41);
});

test('duration and PIN formatting are bounded and predictable', () => {
  assert.equal(formatDuration(3661), '1h 01m');
  assert.equal(isValidPin('123456'), true);
  assert.equal(isValidPin('12345'), false);
  assert.equal(isValidPin('12a456'), false);
});

test('insights use recorded sessions and completed tasks in the selected window', () => {
  const now = new Date(2026, 11, 27, 12);
  const records = {
    tasks: [
      { id: 't1', createdAt: new Date(2026,11,27,8).toISOString(), completedAt: new Date(2026,11,27,9).toISOString() },
      { id: 't2', createdAt: new Date(2026,11,26,8).toISOString(), completedAt: null }
    ],
    focusSessions: [{ startedAt: new Date(2026,11,27,10).toISOString(), actualWorkSeconds: 1800 }],
    habitLogs: [{ localDate: '2026-12-27', status: 'completed' }], habits: [], learningLogs: [], checkins: [], expenses: []
  };
  const report = calculateInsights(records, 'week', now);
  assert.equal(report.tasksCompleted, 1);
  assert.equal(report.focusSeconds, 1800);
  assert.equal(report.habitDueCount, 1);
  assert.equal(report.habitCompletionRate, 100);
});
