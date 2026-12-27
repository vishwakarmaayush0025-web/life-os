/* LIFE OS domain rules. No DOM, network, or storage dependencies. */
export const DAY_MS = 86_400_000;

export function id(prefix = 'r') {
  const uuid = globalThis.crypto?.randomUUID?.();
  return `${prefix}_${uuid || `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`}`;
}

export function localDateKey(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dateFromKey(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addLocalDays(value, amount) {
  const d = value instanceof Date ? new Date(value) : dateFromKey(value);
  d.setDate(d.getDate() + amount);
  return d;
}

export function startOfLocalDay(value = new Date()) {
  const d = value instanceof Date ? new Date(value) : new Date(value);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function periodBounds(period, now = new Date()) {
  const current = new Date(now);
  let start;
  let end;
  if (period === 'day') {
    start = startOfLocalDay(current);
    end = new Date(start); end.setDate(end.getDate() + 1);
  } else if (period === 'week') {
    start = startOfLocalDay(current);
    start.setDate(start.getDate() - start.getDay());
    end = new Date(start); end.setDate(end.getDate() + 7);
  } else if (period === 'month') {
    start = new Date(current.getFullYear(), current.getMonth(), 1);
    end = new Date(current.getFullYear(), current.getMonth() + 1, 1);
  } else if (period === 'quarter') {
    const month = Math.floor(current.getMonth() / 3) * 3;
    start = new Date(current.getFullYear(), month, 1);
    end = new Date(current.getFullYear(), month + 3, 1);
  } else if (period === 'half') {
    const month = current.getMonth() < 6 ? 0 : 6;
    start = new Date(current.getFullYear(), month, 1);
    end = new Date(current.getFullYear(), month + 6, 1);
  } else {
    start = new Date(current.getFullYear(), 0, 1);
    end = new Date(current.getFullYear() + 1, 0, 1);
  }
  const duration = end.getTime() - start.getTime();
  return { start, end, previousStart: new Date(start.getTime() - duration), previousEnd: new Date(start) };
}

export function isWithin(value, start, end) {
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(time) && time >= start.getTime() && time < end.getTime();
}

export function dueOnDate(habit, dateKey = localDateKey()) {
  if (!habit || habit.archivedAt) return false;
  if (habit.activeFrom && dateKey < habit.activeFrom) return false;
  if (habit.activeUntil && dateKey > habit.activeUntil) return false;
  const d = dateFromKey(dateKey);
  const schedule = habit.schedule || { type: 'daily' };
  if (schedule.type === 'weekly') return (schedule.days || []).includes(d.getDay());
  if (schedule.type === 'interval') {
    const start = dateFromKey(habit.activeFrom || dateKey);
    const delta = Math.floor((startOfLocalDay(d).getTime() - startOfLocalDay(start).getTime()) / DAY_MS);
    return delta >= 0 && delta % Math.max(1, Number(schedule.everyDays) || 1) === 0;
  }
  return true;
}

export function habitStreak(habitId, habitLogs, today = localDateKey()) {
  const byDate = new Map(habitLogs.filter(x => x.habitId === habitId).map(x => [x.localDate, x.status]));
  let cursor = dateFromKey(today);
  let streak = 0;
  // A missing log is unknown, not a failure. A streak only counts consecutive recorded completions.
  if (!['completed', 'partial'].includes(byDate.get(localDateKey(cursor)))) cursor = addLocalDays(cursor, -1);
  for (let i = 0; i < 500; i += 1) {
    const status = byDate.get(localDateKey(cursor));
    if (status !== 'completed' && status !== 'partial') break;
    streak += 1;
    cursor = addLocalDays(cursor, -1);
  }
  return streak;
}

export function focusTotals(session, now = Date.now()) {
  const work = Math.max(0, Number(session?.actualWorkSeconds) || 0);
  const breaks = Math.max(0, Number(session?.actualBreakSeconds) || 0);
  if (!session || session.status !== 'running') return { work, breaks };
  const since = Math.max(0, (now - Number(session.phaseStartedAt || now)) / 1000);
  return session.phase === 'break'
    ? { work, breaks: breaks + since }
    : { work: work + since, breaks };
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return hours ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${minutes}m ${String(secs).padStart(2, '0')}s`;
}

export function clamp(value, min = 0, max = 100) {
  return Math.min(max, Math.max(min, Number(value) || 0));
}

export function calculateInsights({ tasks = [], focusSessions = [], habits = [], habitLogs = [], learningLogs = [], checkins = [], expenses = [] }, period = 'week', now = new Date()) {
  const { start, end, previousStart, previousEnd } = periodBounds(period, now);
  const inCurrent = value => isWithin(value, start, end);
  const inPrevious = value => isWithin(value, previousStart, previousEnd);
  const taskDone = tasks.filter(t => t.completedAt && inCurrent(t.completedAt)).length;
  const taskCreated = tasks.filter(t => inCurrent(t.createdAt)).length;
  const prevTaskDone = tasks.filter(t => t.completedAt && inPrevious(t.completedAt)).length;
  const focus = focusSessions.filter(s => s.startedAt && inCurrent(s.startedAt));
  const previousFocus = focusSessions.filter(s => s.startedAt && inPrevious(s.startedAt));
  const focusSeconds = list => list.reduce((sum, s) => sum + (Number(s.actualWorkSeconds) || 0), 0);
  const habitDue = habitLogs.filter(h => inCurrent(`${h.localDate}T12:00:00`));
  const habitCompleted = habitDue.filter(h => h.status === 'completed' || h.status === 'partial').length;
  const learningMinutes = learningLogs.filter(l => inCurrent(l.createdAt)).reduce((sum, l) => sum + (Number(l.minutes) || 0), 0);
  const balance = checkins.filter(c => inCurrent(`${c.localDate}T12:00:00`));
  const balanceValues = ['energy', 'rest', 'learning', 'connection', 'personalTime'];
  const balanceAverages = Object.fromEntries(balanceValues.map(key => {
    const values = balance.map(c => Number(c[key])).filter(Number.isFinite);
    return [key, values.length ? values.reduce((a, b) => a + b, 0) / values.length : null];
  }));
  const expenseTotal = expenses.filter(e => inCurrent(e.occurredAt)).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const previousExpenseTotal = expenses.filter(e => inPrevious(e.occurredAt)).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / DAY_MS));
  return {
    start, end, previousStart, previousEnd, days,
    tasksCompleted: taskDone, tasksCreated: taskCreated, previousTasksCompleted: prevTaskDone,
    focusSeconds: focusSeconds(focus), previousFocusSeconds: focusSeconds(previousFocus),
    focusSessions: focus.length, habitDueCount: habitDue.length, habitCompletedCount: habitCompleted,
    habitCompletionRate: habitDue.length ? Math.round(habitCompleted / habitDue.length * 100) : null,
    learningMinutes, checkinCount: balance.length, balanceAverages,
    expenseTotal, previousExpenseTotal,
    activeGoals: tasks.length // Placeholder overwritten by caller when goal count is supplied.
  };
}

export function safeText(value, max = 2000) {
  return String(value ?? '').trim().slice(0, max);
}

export function isValidPin(pin) {
  return /^\d{6}$/.test(String(pin));
}

export function makeDailyPerspective(items, previousId = '') {
  const candidates = items.filter(x => x.id !== previousId);
  const pool = candidates.length ? candidates : items;
  return pool[Math.floor(Math.random() * pool.length)] || null;
}
