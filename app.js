import { db, STORES, requestPersistentStorage } from './storage.js';
import { JournalVault } from './vault.js';
import {
  id, localDateKey, dateFromKey, addLocalDays, periodBounds, isWithin, dueOnDate,
  habitStreak, focusTotals, formatDuration, calculateInsights, clamp, safeText,
  makeDailyPerspective, isValidPin
} from './domain.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const dateLabel = (date = new Date(), opts = { weekday: 'long', month: 'long', day: 'numeric' }) => new Intl.DateTimeFormat(undefined, opts).format(date);
const dateTimeLabel = value => value ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value)) : 'No date';
const shortDate = value => value ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(value)) : 'No date';
const money = amount => new Intl.NumberFormat(undefined, { style: 'currency', currency: state.currency || 'INR', maximumFractionDigits: 0 }).format(Number(amount) || 0);
const percent = value => `${Math.round(Number(value) || 0)}%`;
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const iconPaths = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  growth: '<path d="M4 19V5m0 14h16M7 15l4-4 3 2 5-7"/><path d="M15 6h4v4"/>',
  focus: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  journal: '<path d="M5 3h14v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M7 7h10M7 11h10M7 15h6"/>',
  insights: '<path d="M4 19V5m0 14h17"/><path d="m7 15 4-5 3 3 5-7"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
  settings: '<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m19.4 13.5 1.1.9-1.4 2.4-1.4-.5a7.9 7.9 0 0 1-1.6.9l-.3 1.5h-2.8l-.3-1.5a7.9 7.9 0 0 1-1.6-.9l-1.4.5-1.4-2.4 1.1-.9a8 8 0 0 1 0-1.8l-1.1-.9 1.4-2.4 1.4.5a7.9 7.9 0 0 1 1.6-.9l.3-1.5h2.8l.3 1.5a7.9 7.9 0 0 1 1.6.9l1.4-.5 1.4 2.4-1.1.9a8 8 0 0 1 0 1.8Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 6h8"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5"/><path d="M4 17v4h16v-4"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="m8 5 11 7-11 7z"/>',
  bookOpen: '<path d="M3 4.5c3.5-1.5 6.5-.8 9 1.5 2.5-2.3 5.5-3 9-1.5V19c-3.5-1.5-6.5-.8-9 1.5-2.5-2.3-5.5-3-9-1.5z"/><path d="M12 6v14"/>',
  moon: '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  chart: '<path d="M4 19V5m0 14h17"/><rect x="7" y="11" width="2.5" height="5" rx=".5"/><rect x="12" y="8" width="2.5" height="8" rx=".5"/><rect x="17" y="5" width="2.5" height="11" rx=".5"/>',
  shield: '<path d="M12 3 20 6v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="m8.5 12 2.3 2.3 4.7-4.8"/>',
  heart: '<path d="M20.8 8.8c0 5-8.8 11-8.8 11s-8.8-6-8.8-11A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 8.8 2.8Z"/>',
  dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  trash: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
  edit: '<path d="m4 16.5-.8 4.3 4.3-.8L20 7.5 16.5 4z"/><path d="m14.5 6 3.5 3.5"/>',
};
const icon = (name, size = 20) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.dots}</svg>`;

const PERSPECTIVES = [
  { id: 'p1', text: 'Make room for the life you are living, not only the one you are planning.' },
  { id: 'p2', text: 'A small action you can repeat is more useful than a perfect plan you avoid.' },
  { id: 'p3', text: 'You do not need to solve the whole day. Find the next honest step.' },
  { id: 'p4', text: 'Rest is part of a sustainable rhythm, not a reward you must earn.' },
  { id: 'p5', text: 'Curiosity is a better companion to learning than fear of being wrong.' },
  { id: 'p6', text: 'Progress becomes visible when you keep a record of the ordinary days.' },
  { id: 'p7', text: 'A plan should serve your life. Your life does not exist to serve a plan.' },
  { id: 'p8', text: 'Begin with what is possible, then let the next step become clearer.' },
];
const STRATEGIES = [
  { id: 'pomodoro', title: 'Pomodoro', type: 'Time structure', summary: 'Work in a short, defined block, then take a deliberate break.', steps: ['Choose one specific task.', 'Work for 25 minutes without switching tasks.', 'Take a 5-minute break.', 'After four cycles, take a longer break.'], useful: 'Good for getting started, routine practice and tasks that feel hard to begin.', limits: 'A timer is a guide, not a rule. Extend or shorten a block when the work requires it.' },
  { id: 'deepwork', title: 'Deep work block', type: 'Attention structure', summary: 'Protect a longer period for one cognitively demanding task.', steps: ['Define the output before starting.', 'Remove avoidable notifications and open tabs.', 'Work on one task for 45–90 minutes.', 'Record the next step before leaving.'], useful: 'Useful for writing, complex problem solving and project work.', limits: 'Long blocks are not suitable for every task or every day. Start smaller when needed.' },
  { id: 'active-recall', title: 'Active recall', type: 'Learning method', summary: 'Try to retrieve an idea from memory before looking at the answer.', steps: ['Read a small section.', 'Close the source.', 'Explain or write what you remember.', 'Check gaps and correct your notes.', 'Repeat later.'], useful: 'Useful for concepts, definitions, formulas and exam preparation.', limits: 'Retrieval attempts should be followed by feedback so errors do not become fixed.' },
  { id: 'spaced', title: 'Spaced practice', type: 'Learning method', summary: 'Revisit material across separate sessions instead of cramming it once.', steps: ['Study a topic.', 'Schedule a short retrieval review later.', 'Increase the gap when recall is comfortable.', 'Bring difficult items back sooner.'], useful: 'Useful for long-term retention of facts, concepts and procedures.', limits: 'The best interval depends on difficulty and how long you need to retain the material.' },
  { id: 'chunk', title: 'Task chunking', type: 'Planning method', summary: 'Turn a vague task into a first action that takes a few minutes.', steps: ['Write the outcome.', 'Break it into visible actions.', 'Choose the smallest useful first action.', 'Stop and re-plan when the next action is unclear.'], useful: 'Useful when a project feels too large or starting feels difficult.', limits: 'Do not over-plan. The plan is successful when it helps you begin.' },
  { id: 'if-then', title: 'If–then plan', type: 'Planning method', summary: 'Connect a predictable situation to a specific action.', steps: ['Choose a cue: “When I sit at my desk…”', 'Choose a small action: “…I open the first problem.”', 'Make the action concrete and realistic.', 'Review whether the cue actually occurs.'], useful: 'Useful for routines and reducing repeated decision-making.', limits: 'A plan cannot remove every barrier. Adjust the environment when the cue is unreliable.' },
];
const MIND_LIBRARY = [
  { title: 'Attention is selective', text: 'Attention prioritises some information while other information receives less processing. Clear task cues, fewer competing prompts and a defined next action can make it easier to direct attention.', label: 'Educational note' },
  { title: 'Memory benefits from retrieval', text: 'Trying to recall an idea, then checking the answer, can strengthen learning more effectively than only rereading. Short, low-pressure retrieval attempts are useful.', label: 'Learning science' },
  { title: 'Sleep supports learning', text: 'Sleep is involved in memory and attention. A study routine is more sustainable when it leaves room for regular rest rather than relying on repeated all-nighters.', label: 'Wellbeing note' },
  { title: 'Make distractions harder to reach', text: 'Changing the environment can reduce the number of decisions required: keep only the material needed for the current task visible and place unrelated devices or tabs out of immediate reach.', label: 'Practical strategy' },
];
const DEFAULT_WIDGETS = ['perspective', 'quickcapture', 'overview', 'todaytasks', 'habits', 'balance', 'expenses'];

const state = {
  tab: 'home', records: {}, settings: { theme: 'dark', accent: 'teal', widgets: DEFAULT_WIDGETS, hiddenWidgets: [] },
  modal: null, journalVault: null, journalUnlocked: false, journalEntries: [], journalRecovery: null,
  growthCategory: 'all', growthPane: 'tracks', goalPane: 'tasks', taskFilter: 'open', insightPeriod: 'week',
  activeFocus: null, timerInterval: null, lastActivity: Date.now(), lockInterval: null, searchQuery: '',
  currency: 'INR', toastTimeout: null,
};
state.journalVault = new JournalVault(db);

const recordStores = {
  tasks: 'tasks', goals: 'goals', habits: 'habits', habitLogs: 'habitLogs', projects: 'projects',
  milestones: 'milestones', focusSessions: 'focusSessions', learningItems: 'learningItems',
  learningLogs: 'learningLogs', flashcards: 'flashcards', flashcardReviews: 'flashcardReviews',
  checkins: 'checkins', expenses: 'expenses', calendarEvents: 'calendarEvents'
};
const readMeta = async (key, fallback = null) => (await db.meta(key))?.value ?? fallback;
const writeMeta = (key, value) => db.meta(key, value);

async function loadRecords() {
  for (const name of Object.keys(recordStores)) state.records[name] = await db.all(name);
  state.activeFocus = await readMeta('activeFocus', null);
  state.settings = { ...state.settings, ...(await readMeta('settings', {})) };
  state.settings.widgets = Array.isArray(state.settings.widgets) ? state.settings.widgets : DEFAULT_WIDGETS;
  state.settings.hiddenWidgets = Array.isArray(state.settings.hiddenWidgets) ? state.settings.hiddenWidgets : [];
  state.currency = state.settings.currency || 'INR';
  applyTheme();
}

function applyTheme() {
  document.documentElement.dataset.theme = state.settings.theme || 'dark';
  document.documentElement.dataset.accent = state.settings.accent || 'teal';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', state.settings.theme === 'light' ? '#e7edf3' : '#071426');
}

async function refreshRecords() {
  for (const name of Object.keys(recordStores)) state.records[name] = await db.all(name);
  state.activeFocus = await readMeta('activeFocus', null);
}

function toast(message, type = 'success') {
  let node = $('#toast');
  if (!node) { node = document.createElement('div'); node.id = 'toast'; node.className = 'toast'; document.body.append(node); }
  node.className = `toast toast-${type} show`;
  node.textContent = message;
  clearTimeout(state.toastTimeout);
  state.toastTimeout = setTimeout(() => node.classList.remove('show'), 3000);
}

function button(label, action, extra = '') { return `<button class="btn ${extra}" type="button" data-action="${action}">${label}</button>`; }
function chip(label, active = false, action = '', value = '') { return `<button class="chip ${active ? 'active' : ''}" type="button" ${action ? `data-action="${action}" data-value="${escapeHTML(value)}"` : ''}>${escapeHTML(label)}</button>`; }
function emptyState(title, description, actionLabel = '', action = '') {
  return `<div class="empty-state"><div class="empty-icon">${icon('bookOpen', 25)}</div><h3>${escapeHTML(title)}</h3><p>${escapeHTML(description)}</p>${actionLabel ? `<button class="btn btn-primary" data-action="${action}">${escapeHTML(actionLabel)}</button>` : ''}</div>`;
}
function card(title, content, tools = '') { return `<section class="panel"><div class="panel-head"><h2>${title}</h2>${tools}</div>${content}</section>`; }
function stat(value, label, detail = '') { return `<div class="stat"><strong>${value}</strong><span>${escapeHTML(label)}</span>${detail ? `<small>${escapeHTML(detail)}</small>` : ''}</div>`; }
function widgetOrder(idValue, html) { return state.settings.hiddenWidgets.includes(idValue) ? '' : `<div class="dashboard-widget" data-widget="${idValue}">${html}</div>`; }
function modalOpen(title, body, size = '') {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-backdrop" data-action="modal-backdrop"><section class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div class="modal-head"><h2 id="modal-title">${title}</h2><button class="icon-btn" data-action="modal-close" aria-label="Close">${icon('close')}</button></div><div class="modal-body">${body}</div></section></div>`;
  state.modal = title;
  $('.modal-backdrop', root)?.addEventListener('click', e => { if (e.target.classList.contains('modal-backdrop')) closeModal(); });
  $('.modal input, .modal textarea, .modal select', root)?.focus();
}
function closeModal() { $('#modal-root').innerHTML = ''; state.modal = null; }
function modalForm(name, contents, submit = 'Save') { return `<form data-form="${name}" class="form-stack">${contents}<div class="form-actions"><button class="btn btn-quiet" type="button" data-action="modal-close">Cancel</button><button class="btn btn-primary" type="submit">${submit}</button></div></form>`; }
function field(label, name, type = 'text', value = '', placeholder = '', opts = '') {
  const safeValue = type === 'password' ? '' : `value="${escapeHTML(value)}"`;
  if (type === 'textarea') return `<label class="field"><span>${label}</span><textarea name="${name}" placeholder="${escapeHTML(placeholder)}" ${opts}>${escapeHTML(value)}</textarea></label>`;
  return `<label class="field"><span>${label}</span><input type="${type}" name="${name}" ${safeValue} placeholder="${escapeHTML(placeholder)}" ${opts}></label>`;
}
function selectField(label, name, choices, selected = '') {
  return `<label class="field"><span>${label}</span><select name="${name}">${choices.map(([v, l]) => `<option value="${escapeHTML(v)}" ${v === selected ? 'selected' : ''}>${escapeHTML(l)}</option>`).join('')}</select></label>`;
}
function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
function taskLabel(task, showDelete = false) {
  const due = task.dueAt ? `Due ${shortDate(task.dueAt)}` : 'No due date';
  const priority = task.priority === 'urgent' ? 'Urgent' : task.priority === 'high' ? 'High priority' : task.priority === 'low' ? 'Low priority' : 'Normal priority';
  return `<div class="task-row ${task.status === 'completed' ? 'is-done' : ''}"><button class="check-control ${task.status === 'completed' ? 'checked' : ''}" data-action="task-toggle" data-id="${task.id}" aria-label="Mark ${escapeHTML(task.title)} ${task.status === 'completed' ? 'open' : 'complete'}">${task.status === 'completed' ? icon('check', 16) : ''}</button><div class="task-main"><strong>${escapeHTML(task.title)}</strong><small>${due} · ${priority}</small></div><button class="icon-btn subtle" data-action="task-edit" data-id="${task.id}" aria-label="Edit task">${icon('edit', 17)}</button>${showDelete ? `<button class="icon-btn subtle" data-action="task-delete" data-id="${task.id}" aria-label="Delete task">${icon('trash', 16)}</button>` : ''}</div>`;
}

function renderShell() {
  const current = state.tab;
  const tabs = [ ['home', 'Home'], ['growth', 'Growth'], ['focus', 'Focus'], ['goals', 'Goals'], ['journal', 'Journal'], ['insights', 'Insights'] ];
  const content = renderPage();
  $('#app').innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <button class="brand" data-action="navigate" data-value="home" aria-label="LIFE OS home">
          <span class="brand-mark"><svg viewBox="0 0 48 28" aria-hidden="true"><path d="M2 14C9 2 17 2 24 14s15 12 22 0C39 2 31 2 24 14S9 26 2 14Z" fill="none" stroke="url(#brandGradient)" stroke-width="3.2" stroke-linecap="round"/><defs><linearGradient id="brandGradient"><stop stop-color="#286da5"/><stop offset="1" stop-color="#16a394"/></linearGradient></defs></svg></span>
          <span><b>LIFE OS</b><small>Your Life. Your World.</small></span>
        </button>
        <div class="topbar-actions"><button class="icon-btn" data-action="search-open" aria-label="Search">${icon('search')}</button><button class="icon-btn" data-action="settings-open" aria-label="Settings">${icon('settings')}</button></div>
      </header>
      <main class="main-content" id="main-content">${content}</main>
      <nav class="bottom-nav" aria-label="Main navigation">${tabs.map(([key, label]) => `<button class="nav-item ${current === key ? 'active' : ''}" data-action="navigate" data-value="${key}" aria-current="${current === key ? 'page' : 'false'}">${icon(key === 'journal' ? 'journal' : key, 21)}<span>${label}</span></button>`).join('')}</nav>
    </div>`;
  document.title = state.tab === 'home' ? 'LIFE OS — Your Life. Your World.' : `${state.tab[0].toUpperCase() + state.tab.slice(1)} · LIFE OS`;
}

function renderPage() {
  switch (state.tab) {
    case 'growth': return renderGrowth();
    case 'focus': return renderFocus();
    case 'goals': return renderGoals();
    case 'journal': return renderJournal();
    case 'insights': return renderInsights();
    case 'settings': return renderSettings();
    case 'search': return renderSearch();
    default: return renderHome();
  }
}

function renderHome() {
  const r = state.records;
  const today = localDateKey();
  const tasks = r.tasks.filter(t => t.status !== 'completed' && (!t.dueAt || String(t.dueAt).slice(0, 10) <= today)).sort((a, b) => ({ high: 0, medium: 1, low: 2 }[a.priority] - ({ high: 0, medium: 1, low: 2 }[b.priority]))).slice(0, 5);
  const completedToday = r.tasks.filter(t => t.completedAt && localDateKey(new Date(t.completedAt)) === today).length;
  const habits = r.habits.filter(h => dueOnDate(h, today));
  const logs = new Map(r.habitLogs.filter(x => x.localDate === today).map(x => [x.habitId, x]));
  const habitsDone = habits.filter(h => ['completed', 'partial'].includes(logs.get(h.id)?.status)).length;
  const focusToday = r.focusSessions.filter(s => s.startedAt && localDateKey(new Date(s.startedAt)) === today).reduce((n, s) => n + (s.actualWorkSeconds || 0), 0);
  const activeGoals = r.goals.filter(g => g.status !== 'completed').length;
  const activeTasks = r.tasks.filter(t => t.status !== 'completed').length;
  const expensesToday = r.expenses.filter(e => localDateKey(new Date(e.occurredAt)) === today).reduce((n, e) => n + Number(e.amount || 0), 0);
  const perspective = state.currentPerspective || PERSPECTIVES[0];
  const sections = {
    perspective: card(`<span class="eyebrow">DAILY PERSPECTIVE</span>`, `<div class="perspective-copy"><p>“${escapeHTML(perspective.text)}”</p><small>— LIFE OS</small></div>`, `<span class="soft-pill">A thought for today</span>`),
    quickcapture: card('Quick capture', `<form class="quick-capture" data-form="quick-task"><input name="title" aria-label="Capture a task" placeholder="Get it out of your head…" maxlength="160" required><button class="round-add" type="submit" aria-label="Add task">${icon('plus')}</button></form><div class="quick-links"><button data-action="task-add">${icon('plus', 15)} New task</button><button data-action="goal-add">${icon('goals', 15)} New goal</button><button data-action="checkin-open">${icon('heart', 15)} Daily check-in</button></div>`),
    overview: card('Today at a glance', `<div class="stats-grid">${stat(formatDuration(focusToday), 'Focus time')}${stat(`${completedToday}`, 'Tasks completed')}${stat(`${habitsDone}/${habits.length}`, 'Habits logged')}${stat(`${activeGoals}`, 'Active goals')}</div>`),
    todaytasks: card('Your next actions', `<div class="section-intro">A short, realistic list is easier to act on.</div>${tasks.length ? `<div class="task-list">${tasks.map(taskLabel).join('')}</div>` : emptyState('Clear space, then choose one thing', 'You have no open tasks due today.', 'Add a task', 'task-add')}`, `<button class="text-btn" data-action="navigate" data-value="goals">Open planner ${icon('arrow', 14)}</button>`),
    habits: card('Habits for today', `${habits.length ? `<div class="habit-list">${habits.map(h => { const log = logs.get(h.id); const done = ['completed', 'partial'].includes(log?.status); return `<div class="habit-row"><button class="check-control ${done ? 'checked' : ''}" data-action="habit-toggle" data-id="${h.id}">${done ? icon('check', 16) : ''}</button><div class="habit-main"><strong>${escapeHTML(h.name)}</strong><small>${habitStreak(h.id, r.habitLogs, today)} recorded day streak</small></div><span class="tag ${done ? 'tag-success' : ''}">${done ? 'Logged' : 'Open'}</span></div>`; }).join('')}</div>` : emptyState('Start with one repeatable habit', 'Create a small routine and track it without pressure.', 'Add a habit', 'habit-add')}`),
    balance: card('A quick life check-in', `<div class="balance-inline"><div><strong>Pause and notice.</strong><p>How has today felt across the parts of life that matter?</p></div>${button('Check in', 'checkin-open', 'btn-secondary')}</div><div class="micro-note">No scores, streak pressure or diagnosis — just your own reflection.</div>`),
    expenses: card('Life admin', `<div class="expense-inline"><div><span class="eyebrow">RECORDED TODAY</span><strong>${money(expensesToday)}</strong><small>Manual expense log</small></div>${button('Add expense', 'expense-add', 'btn-secondary')}</div>`)
  };
  const ordered = [...state.settings.widgets, ...DEFAULT_WIDGETS].filter((x, i, a) => a.indexOf(x) === i);
  const widgetHtml = ordered.map(key => widgetOrder(key, sections[key] || '')).join('');
  const lastBackup = state.lastBackupDate;
  const needsBackup = !lastBackup || (Date.now() - new Date(lastBackup).getTime()) > 30 * 86_400_000;
  return `<section class="page-heading"><div><span class="eyebrow">${dateLabel()}</span><h1>${greeting()}.</h1><p>Make today workable, one step at a time.</p></div><div class="heading-actions">${button('Focus now', 'navigate', 'btn-primary') .replace('data-action="navigate"', 'data-action="navigate" data-value="focus"')}</div></section>
    ${needsBackup ? `<div class="notice notice-soft"><span>${icon('shield', 18)}</span><div><strong>Keep a copy of your LIFE OS data.</strong><p>${lastBackup ? `Last backup: ${shortDate(lastBackup)}.` : 'You have not exported a backup yet.'} Your data is stored on this device; browser data can be cleared.</p></div><button class="text-btn" data-action="backup">Back up ${icon('arrow', 14)}</button></div>` : ''}
    <div class="dashboard-grid">${widgetHtml}</div>`;
}

function renderGrowth() {
  const categories = [['all', 'All'], ['school', 'School'], ['undergrad', 'Undergrad'], ['postgrad', 'Postgrad'], ['exams', 'Exams'], ['skills', 'Skills'], ['knowledge', 'Knowledge'], ['mind', 'Mind & Brain']];
  const paneButtons = [['tracks', 'Learning tracks'], ['cards', 'Flashcards'], ['library', 'Library']];
  const tracks = state.records.learningItems.filter(x => state.growthCategory === 'all' || x.category === state.growthCategory);
  const dueCards = state.records.flashcards.filter(x => !x.archivedAt && (!x.dueAt || new Date(x.dueAt) <= new Date()));
  let main = '';
  if (state.growthPane === 'tracks') {
    main = tracks.length ? `<div class="learning-grid">${tracks.map(item => {
      const progress = item.targetMinutes ? clamp(item.minutesCompleted / item.targetMinutes * 100) : 0;
      return `<article class="learning-card"><div class="card-topline"><span class="tag">${escapeHTML(item.categoryLabel || item.category)}</span><span class="muted small">${item.minutesCompleted || 0} min logged</span></div><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.description || item.subject || 'A learning track you are building.')}</p>${item.board ? `<div class="micro-note">${escapeHTML(item.board)} · ${escapeHTML(item.syllabusYear || '')}</div>` : ''}<div class="progress-track"><span style="width:${progress}%"></span></div><div class="progress-caption"><span>${percent(progress)}${item.targetMinutes ? ' of target' : ' complete'}</span><button class="text-btn" data-action="learning-log" data-id="${item.id}">Log study ${icon('arrow', 13)}</button></div></article>`;
    }).join('')}</div>` : emptyState('Build your own learning map', 'Add a subject, course, skill or topic. LIFE OS tracks the progress you actually record.', 'Add a learning track', 'learning-add');
  } else if (state.growthPane === 'cards') {
    main = `${dueCards.length ? `<div class="flashcard-summary"><div><strong>${dueCards.length}</strong><span>cards due for review</span></div>${button('Start review', 'flashcards-review', 'btn-primary')}</div>` : emptyState('No cards due right now', 'Create a few question-and-answer cards, then review them over time.', 'Create flashcard', 'flashcard-add')}<div class="list-heading"><h3>Your flashcards</h3>${button('Add card', 'flashcard-add', 'btn-quiet')}</div>${state.records.flashcards.length ? `<div class="simple-list">${state.records.flashcards.map(c => `<div class="list-row"><div><strong>${escapeHTML(c.front)}</strong><small>Due ${shortDate(c.dueAt)} · ${c.reviewCount || 0} reviews</small></div><button class="icon-btn" data-action="flashcard-delete" data-id="${c.id}" aria-label="Delete flashcard">${icon('trash', 16)}</button></div>`).join('')}</div>` : ''}`;
  } else {
    main = `<div class="library-grid">${STRATEGIES.map(s => `<article class="library-card"><span class="tag">${escapeHTML(s.type)}</span><h3>${escapeHTML(s.title)}</h3><p>${escapeHTML(s.summary)}</p><button class="text-btn" data-action="strategy-open" data-id="${s.id}">Explore method ${icon('arrow', 14)}</button></article>`).join('')}${MIND_LIBRARY.map((s, i) => `<article class="library-card"><span class="tag">${escapeHTML(s.label)}</span><h3>${escapeHTML(s.title)}</h3><p>${escapeHTML(s.text)}</p><small>Supplementary educational note · Not a diagnosis</small></article>`).join('')}</div>`;
  }
  return `<section class="page-heading"><div><span class="eyebrow">LEARN. IMPROVE. EVOLVE.</span><h1>Growth</h1><p>Build knowledge and skills through deliberate practice.</p></div>${button(`${icon('plus', 16)} Add learning`, 'learning-add', 'btn-primary')}</section>
    <div class="chip-row">${paneButtons.map(([v, l]) => chip(l, state.growthPane === v, 'growth-pane', v)).join('')}</div>
    ${state.growthPane === 'tracks' ? `<div class="chip-row wrap">${categories.map(([v, l]) => chip(l, state.growthCategory === v, 'growth-category', v)).join('')}</div>` : ''}
    ${main}`;
}

function renderFocus() {
  const session = state.activeFocus;
  const totals = focusTotals(session);
  const currentPhase = session?.phase || 'work';
  let remaining = 0;
  if (session && session.status === 'running') {
    const elapsed = (session.phaseElapsed || 0) + (session.phaseStartedAt ? (Date.now() - session.phaseStartedAt) / 1000 : 0);
    remaining = Math.max(0, session.phaseSeconds - elapsed);
  } else if (session) remaining = Math.max(0, session.phaseSeconds - (session.phaseElapsed || 0));
  const statusText = !session ? 'Ready when you are' : session.status === 'paused' ? 'Paused' : currentPhase === 'break' ? 'Break in progress' : `Cycle ${session.cycle} of ${session.cycles}`;
  const history = [...state.records.focusSessions].sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt)).slice(0, 6);
  const presets = [['pomodoro', 'Pomodoro · 25/5'], ['deep', 'Deep work · 50/10'], ['short', 'Short sprint · 15/3']];
  return `<section class="page-heading"><div><span class="eyebrow">MAKE SPACE FOR ONE THING</span><h1>Focus</h1><p>Choose a task, protect a block and take breaks deliberately.</p></div></section>
    <section class="focus-layout"><div class="panel focus-panel"><div class="focus-status"><span class="status-dot ${session?.status === 'running' ? 'live' : ''}"></span>${escapeHTML(statusText)}</div>
      <div class="timer-ring ${currentPhase === 'break' ? 'break-ring' : ''}"><div class="timer-inner"><strong id="timer-display">${formatClock(remaining || (session ? session.phaseSeconds : 25 * 60))}</strong><span id="timer-phase">${session ? (currentPhase === 'break' ? 'BREAK' : 'FOCUS SESSION') : 'READY TO FOCUS'}</span></div></div>
      <div class="focus-substats"><span>${formatDuration(totals.work)} active</span><span>${formatDuration(totals.breaks)} break</span></div>
      <div class="timer-actions">${session?.status === 'running' ? button(`${icon('pause')} Pause`, 'focus-pause', 'btn-secondary') : session?.status === 'paused' ? button(`${icon('play')} Resume`, 'focus-resume', 'btn-primary') : button(`${icon('play')} Start focus`, 'focus-start', 'btn-primary')}${session ? button('End session', 'focus-stop', 'btn-quiet') : ''}</div>
      ${!session ? `<div class="preset-row">${presets.map(([v, l]) => chip(l, false, 'focus-preset', v)).join('')}</div><form class="focus-config" data-form="focus-config">${field('Work minutes', 'workMinutes', 'number', '25', '', 'min="1" max="180"')}${field('Break minutes', 'breakMinutes', 'number', '5', '', 'min="0" max="60"')}${field('Cycles', 'cycles', 'number', '4', '', 'min="1" max="8"')}${selectField('Activity', 'activity', [['academics','Academics'],['project','Project'],['reading','Reading'],['personal','Personal'],['custom','Custom']])}</form><div class="focus-footnote">Timer records active work separately from breaks and pauses. If the browser is suspended, elapsed wall-clock time may be approximate.</div>` : `<div class="focus-footnote">You can pause, resume or end this session. Leaving the app does not block other Android apps.</div>`}
      <div class="shield-note"><span>${icon('shield', 19)}</span><div><strong>In-app Focus Mode</strong><small>Reduces LIFE OS distractions while you work. App-wide Android blocking is not available in a PWA.</small></div><button class="switch ${state.focusQuietMode ? 'on' : ''}" data-action="focus-quiet" role="switch" aria-checked="${Boolean(state.focusQuietMode)}"><i></i></button></div>
    </div><div class="focus-side">${card('Strategies', `<div class="strategy-list">${STRATEGIES.slice(0, 4).map(s => `<button class="strategy-row" data-action="strategy-open" data-id="${s.id}"><span><strong>${escapeHTML(s.title)}</strong><small>${escapeHTML(s.type)}</small></span>${icon('arrow', 16)}</button>`).join('')}</div>`, button('All strategies', 'view-strategies', 'btn-quiet'))}${card('Recent sessions', history.length ? `<div class="history-list">${history.map(s => `<div class="history-row"><div><strong>${escapeHTML(s.category || 'Focus')}</strong><small>${dateTimeLabel(s.startedAt)}</small></div><span>${formatDuration(s.actualWorkSeconds || 0)}</span></div>`).join('')}</div>` : emptyState('Your focus history starts here', 'Completed sessions appear here with actual active time.'))}</div></section>`;
}

function renderGoals() {
  const tabs = [['tasks', 'Tasks'], ['goals', 'Goals'], ['habits', 'Habits'], ['projects', 'Projects'], ['milestones', 'Milestones']];
  let content = '';
  if (state.goalPane === 'tasks') {
    const allTasks = [...state.records.tasks].sort((a,b) => {
      const priority = { urgent: 0, high: 1, medium: 2, low: 3 };
      const p = (priority[a.priority] ?? 2) - (priority[b.priority] ?? 2);
      if (p) return p;
      if (!a.dueAt) return 1;
      if (!b.dueAt) return -1;
      return new Date(a.dueAt) - new Date(b.dueAt);
    });
    const tasks = allTasks.filter(t => state.taskFilter === 'all' || (state.taskFilter === 'completed' ? t.status === 'completed' : t.status !== 'completed'));
    content = `<div class="chip-row">${[['open','Open'],['all','All tasks'],['completed','Completed']].map(([v,l]) => chip(l, state.taskFilter === v, 'task-filter', v)).join('')}</div>${tasks.length ? `<div class="task-list task-list-full">${tasks.map(t => taskLabel(t, true)).join('')}</div>` : emptyState(state.taskFilter === 'completed' ? 'No completed tasks yet' : 'Your task list is clear', state.taskFilter === 'completed' ? 'Completed tasks will stay here as a record.' : 'Capture a task when it comes to mind. You can organise it later.', 'Add a task', 'task-add')}`;
  } else if (state.goalPane === 'goals') {
    const goals = state.records.goals.filter(x => x.status !== 'archived');
    content = goals.length ? `<div class="goal-grid">${goals.map(g => `<article class="goal-card"><div class="card-topline"><span class="tag">${escapeHTML(g.area || 'Personal')}</span><span class="muted small">${g.targetAt ? `Target ${shortDate(g.targetAt)}` : 'No deadline'}</span></div><h3>${escapeHTML(g.title)}</h3><p>${escapeHTML(g.description || 'A direction you are working towards.')}</p><div class="progress-track"><span style="width:${clamp(g.progress)}%"></span></div><div class="progress-caption"><strong>${percent(g.progress)}</strong><div class="inline-actions"><button class="text-btn" data-action="goal-progress" data-id="${g.id}" data-delta="-10">−10</button><button class="text-btn" data-action="goal-progress" data-id="${g.id}" data-delta="10">+10</button><button class="icon-btn" data-action="goal-edit" data-id="${g.id}">${icon('edit', 15)}</button></div></div></article>`).join('')}</div>` : emptyState('Give a direction to your effort', 'Create a goal, define what progress means and adjust the plan as life changes.', 'Create a goal', 'goal-add');
  } else if (state.goalPane === 'habits') {
    const today = localDateKey();
    const habits = state.records.habits.filter(h => !h.archivedAt);
    content = habits.length ? `<div class="habit-manager">${habits.map(h => { const log = state.records.habitLogs.find(x => x.habitId === h.id && x.localDate === today); const done = ['completed','partial'].includes(log?.status); return `<article class="habit-card"><div class="habit-main"><h3>${escapeHTML(h.name)}</h3><p>${escapeHTML(h.description || (h.schedule?.type === 'weekly' ? 'Selected weekdays' : 'Daily routine'))}</p><small>${habitStreak(h.id, state.records.habitLogs, today)} recorded days · ${escapeHTML(h.trackingType || 'check')}</small></div><button class="habit-complete ${done ? 'done' : ''}" data-action="habit-toggle" data-id="${h.id}">${done ? icon('check', 18) : 'Log today'}</button><button class="icon-btn" data-action="habit-edit" data-id="${h.id}">${icon('edit', 16)}</button></article>`; }).join('')}</div>` : emptyState('Build a routine that fits real life', 'Habits support a rhythm; a missing entry is simply unknown, not a failure.', 'Add a habit', 'habit-add');
  } else if (state.goalPane === 'projects') {
    const projects = state.records.projects.filter(p => p.status !== 'archived');
    content = projects.length ? `<div class="project-grid">${projects.map(p => `<article class="project-card"><span class="tag">${escapeHTML(p.status || 'active')}</span><h3>${escapeHTML(p.title)}</h3><p>${escapeHTML(p.description || '')}</p><div class="project-meta"><span>${p.targetAt ? `Target ${shortDate(p.targetAt)}` : 'Open-ended'}</span><button class="text-btn" data-action="project-edit" data-id="${p.id}">Manage ${icon('arrow', 13)}</button></div></article>`).join('')}</div>` : emptyState('Turn a big idea into a project', 'Projects keep related tasks and milestones in one place.', 'Create a project', 'project-add');
  } else {
    const milestones = [...state.records.milestones].sort((a, b) => new Date(a.targetAt || '9999-12-31') - new Date(b.targetAt || '9999-12-31'));
    content = milestones.length ? `<div class="simple-list">${milestones.map(m => `<div class="list-row"><div><strong>${escapeHTML(m.title)}</strong><small>${m.targetAt ? `Target ${shortDate(m.targetAt)}` : 'No date'} · ${escapeHTML(m.status || 'not_started')}</small></div><button class="btn btn-small ${m.status === 'completed' ? 'btn-quiet' : 'btn-secondary'}" data-action="milestone-toggle" data-id="${m.id}">${m.status === 'completed' ? 'Reopen' : 'Complete'}</button></div>`).join('')}</div>` : emptyState('Mark the meaningful steps', 'Milestones make longer goals easier to see and celebrate.', 'Add milestone', 'milestone-add');
  }
  const addAction = ({tasks:'task-add',goals:'goal-add',habits:'habit-add',projects:'project-add',milestones:'milestone-add'})[state.goalPane];
  return `<section class="page-heading"><div><span class="eyebrow">DREAM. PLAN. ACHIEVE.</span><h1>Goals</h1><p>Keep commitments visible without turning life into a scoreboard.</p></div>${button(`${icon('plus', 16)} Add ${state.goalPane === 'tasks' ? 'task' : state.goalPane === 'milestones' ? 'milestone' : state.goalPane.slice(0, -1)}`, addAction, 'btn-primary')}</section>
    <div class="chip-row">${tabs.map(([v, l]) => chip(l, state.goalPane === v, 'goal-pane', v)).join('')}</div>${content}`;
}

function renderJournal() {
  if (!state.journalExists) {
    return `<section class="page-heading"><div><span class="eyebrow">PRIVATE BY DESIGN</span><h1>Journal</h1><p>Your thoughts stay on this device and are encrypted before saving.</p></div></section>
      <section class="vault-gate panel"><div class="vault-symbol">${icon('lock', 28)}</div><h2>Create your private journal</h2><p>Choose a six-digit PIN. LIFE OS creates a random encryption key and a separate recovery code. Save the recovery code somewhere safe before writing entries.</p>
      ${modalForm('journal-setup', `${field('Six-digit PIN', 'pin', 'password', '', '••••••', 'inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="new-password" required')}${field('Confirm PIN', 'confirmPin', 'password', '', 'Repeat your PIN', 'inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="new-password" required')}<div class="security-warning"><strong>Security note</strong><p>A six-digit PIN has limited entropy. This protects against casual access, not a determined attacker with a copy of browser data. Use a strong device lock and keep your recovery code private.</p></div>`, 'Create encrypted journal')}</section>`;
  }
  if (!state.journalUnlocked) {
    return `<section class="page-heading"><div><span class="eyebrow">PRIVATE BY DESIGN</span><h1>Journal</h1><p>Your encrypted entries are locked.</p></div></section><section class="vault-gate panel"><div class="vault-symbol">${icon('lock', 28)}</div><h2>Unlock your journal</h2><p>Enter your six-digit PIN to decrypt entries on this device.</p>
      ${modalForm('journal-unlock', `${field('Six-digit PIN', 'pin', 'password', '', '••••••', 'inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="current-password" required')}<div class="security-warning compact">After repeated failed attempts, LIFE OS applies a temporary delay. This does not prevent offline guessing if someone copies the database.</div><button class="text-btn" type="button" data-action="journal-recovery-open">Use recovery code instead</button>`, 'Unlock')}</section>`;
  }
  const types = [['all','All entries'],['diary','Daily diary'],['reflection','Reflections'],['memory','Memories'],['decision','Decision journal'],['gratitude','Gratitude'],['idea','Ideas'],['growth','Personal growth'],['free','Free writing']];
  const query = (state.journalSearch || '').toLowerCase();
  const corruptedCount = state.journalEntries.filter(e => e.corrupted).length;
  const entries = state.journalEntries.filter(e => !e.corrupted && (state.journalType === 'all' || e.type === state.journalType) && (!query || `${e.title} ${e.body} ${(e.tags || []).join(' ')}`.toLowerCase().includes(query)));
  return `<section class="page-heading"><div><span class="eyebrow">A SPACE TO THINK</span><h1>Journal</h1><p>Write honestly. Keep it private. Return when you are ready.</p></div><div class="heading-actions">${button('Lock', 'journal-lock', 'btn-quiet')}${button(`${icon('plus', 16)} New entry`, 'journal-entry-add', 'btn-primary')}</div></section>
    ${corruptedCount ? `<div class="notice notice-soft"><span>${icon('shield',18)}</span><div><strong>${corruptedCount} encrypted entr${corruptedCount===1?'y':'ies'} could not be opened.</strong><p>No plaintext fallback was used. The data may be damaged or belong to a different vault.</p></div></div>` : ''}<div class="journal-tools"><input id="journal-search" placeholder="Search your unlocked entries…" value="${escapeHTML(state.journalSearch || '')}" aria-label="Search journal entries"><span class="privacy-pill">${icon('lock', 14)} Encrypted locally</span></div>
    <div class="chip-row wrap">${types.map(([v,l]) => chip(l, (state.journalType || 'all') === v, 'journal-type', v)).join('')}</div>
    ${entries.length ? `<div class="journal-grid">${entries.map(e => `<article class="journal-card"><div class="journal-date"><strong>${new Date(e.createdAt).getDate()}</strong><span>${new Intl.DateTimeFormat(undefined,{month:'short'}).format(new Date(e.createdAt))}</span></div><div class="journal-copy"><div class="card-topline"><span class="tag">${escapeHTML(e.typeLabel || e.type || 'Entry')}</span><button class="icon-btn" data-action="journal-favorite" data-id="${e.id}" aria-label="Toggle favourite">${e.favorite ? '♥' : '♡'}</button></div><h3>${escapeHTML(e.title || 'Untitled entry')}</h3><p>${escapeHTML((e.body || '').slice(0, 180))}${(e.body || '').length > 180 ? '…' : ''}</p><div class="tag-row">${(e.tags || []).slice(0, 4).map(t => `<span class="tag tag-muted">${escapeHTML(t)}</span>`).join('')}</div><button class="text-btn" data-action="journal-entry-edit" data-id="${e.id}">Open entry ${icon('arrow', 14)}</button></div></article>`).join('')}</div>` : emptyState('A blank page is a useful beginning', 'Write a thought, a memory, a decision or anything you want to remember.', 'Write an entry', 'journal-entry-add')}
    <div class="journal-footer">Your journal contents are not sent to AI or a server. Lock the journal when you finish.</div>`;
}

function renderInsights() {
  const periods = [['day','Day'],['week','Week'],['month','Month'],['quarter','Quarter'],['half','Half-year'],['year','Year']];
  const data = calculateInsights(state.records, state.insightPeriod, new Date());
  data.activeGoals = state.records.goals.filter(g => g.status !== 'completed' && g.status !== 'archived').length;
  const start = dateLabel(data.start, { month: 'short', day: 'numeric', year: 'numeric' });
  const end = dateLabel(new Date(data.end.getTime() - 1), { month: 'short', day: 'numeric', year: 'numeric' });
  const focusHours = (data.focusSeconds / 3600).toFixed(1);
  const previousFocusHours = (data.previousFocusSeconds / 3600).toFixed(1);
  const focusDiff = data.focusSeconds - data.previousFocusSeconds;
  const barCount = ({ day: 12, week: 7, month: 12, quarter: 12, half: 6, year: 12 })[state.insightPeriod] || 7;
  const interval = (data.end.getTime() - data.start.getTime()) / barCount;
  const buckets = Array.from({ length: barCount }, (_, i) => {
    const s = new Date(data.start.getTime() + interval * i);
    const e = new Date(data.start.getTime() + interval * (i + 1));
    const seconds = state.records.focusSessions.filter(x => x.startedAt && isWithin(x.startedAt, s, e)).reduce((sum, x) => sum + (x.actualWorkSeconds || 0), 0);
    return { label: state.insightPeriod === 'day' ? `${String(s.getHours()).padStart(2,'0')}:00` : state.insightPeriod === 'year' || state.insightPeriod === 'half' || state.insightPeriod === 'quarter' ? new Intl.DateTimeFormat(undefined,{month:'short'}).format(s) : state.insightPeriod === 'month' ? String(s.getDate()) : new Intl.DateTimeFormat(undefined,{weekday:'short'}).format(s), seconds };
  });
  const max = Math.max(1, ...buckets.map(x => x.seconds));
  const balanceRows = [['energy','Energy'],['rest','Rest'],['learning','Learning'],['connection','Connection'],['personalTime','Personal time']];
  const hasActivity = data.tasksCompleted || data.focusSeconds || data.habitDueCount || data.learningMinutes || data.checkinCount;
  const suggestions = [];
  if (!hasActivity) suggestions.push('Start with one small record — a task, a focus session or a check-in. Insights become useful as data accumulates.');
  else {
    if (data.focusSeconds > 0 && data.focusSeconds < 3600) suggestions.push('You have some focus data. Try protecting one repeatable block and compare the next period.');
    if (data.habitDueCount > 0 && data.habitCompletionRate < 60) suggestions.push('Your habit log is partial. Consider making the routine smaller or reducing the number of scheduled days.');
    if (data.learningMinutes > 0) suggestions.push(`You recorded ${data.learningMinutes} minutes of learning. Review difficult topics again rather than only adding new ones.`);
    if (!suggestions.length) suggestions.push('Your records show activity across this period. Keep the system flexible and review what actually helped.');
  }
  return `<section class="page-heading"><div><span class="eyebrow">NOTICE. REFLECT. ADJUST.</span><h1>Insights</h1><p>Understand the patterns in your recorded activity.</p></div>${button(`${icon('download', 16)} Export report`, 'insights-export', 'btn-secondary')}</section>
    <div class="chip-row wrap">${periods.map(([v,l]) => chip(l, state.insightPeriod === v, 'insight-period', v)).join('')}</div>
    <div class="report-window">Reporting window: <strong>${start} – ${end}</strong> <span>Week starts Sunday · compared with the previous equivalent period</span></div>
    <div class="stats-grid insight-stats">${stat(`${focusHours}h`, 'Active focus', `${focusDiff >= 0 ? '+' : '−'}${Math.abs(focusDiff / 3600).toFixed(1)}h vs previous`)}${stat(data.tasksCompleted, 'Tasks completed', `${data.tasksCreated} created in this period`)}${stat(data.habitCompletionRate === null ? '—' : `${data.habitCompletionRate}%`, 'Habit logs', `${data.habitCompletedCount}/${data.habitDueCount} recorded`)}${stat(`${data.learningMinutes}m`, 'Learning time', `${data.activeGoals} active goals`)}</div>
    ${card('Focus rhythm', `<div class="bar-chart">${buckets.map(b => `<div class="bar-column"><div class="bar-track"><span style="height:${Math.max(2, b.seconds / max * 100)}%"></span></div><small>${escapeHTML(b.label)}</small></div>`).join('')}</div><div class="chart-caption">Recorded active work only. Breaks and paused time are excluded.</div>`)}
    <div class="insight-columns">${card('Life balance check-ins', data.checkinCount ? `<div class="balance-metrics">${balanceRows.map(([k,l]) => { const v = data.balanceAverages[k]; return `<div class="balance-metric"><span>${l}</span><div class="mini-track"><i style="width:${v === null ? 0 : v / 5 * 100}%"></i></div><strong>${v === null ? '—' : v.toFixed(1)}/5</strong></div>`; }).join('')}</div><small class="micro-note">Self-reported reflections, not health measurements.</small>` : '<p class="muted">Add a daily check-in to see your own reflections here.</p>')}${card('Personal intelligence', `<ul class="insight-suggestions">${suggestions.map(s => `<li>${escapeHTML(s)}</li>`).join('')}</ul><small class="micro-note">Suggestions use only records stored in this app. They are not diagnoses or predictions.</small>`)}</div>
    ${card('Recorded expenses', `<div class="expense-inline"><div><span class="eyebrow">THIS PERIOD</span><strong>${money(data.expenseTotal)}</strong><small>${money(data.previousExpenseTotal)} in the previous period</small></div>${button('Add expense', 'expense-add', 'btn-secondary')}</div>`)}`;
}

function renderSettings() {
  const widgetLabels = { perspective: 'Daily Perspective', quickcapture: 'Quick capture', overview: 'Today at a glance', todaytasks: 'Next actions', habits: 'Habits', balance: 'Life check-in', expenses: 'Life admin' };
  return `<section class="page-heading"><div><span class="eyebrow">MAKE IT YOURS</span><h1>Settings</h1><p>Appearance, privacy, dashboard and your data.</p></div></section>
    <div class="settings-grid">
      ${card('Appearance', `${selectField('Theme', 'theme', [['dark','Dark'],['light','Light']], state.settings.theme)}${selectField('Accent', 'accent', [['teal','Ocean teal'],['blue','Atlantic blue'],['jade','Deep jade']], state.settings.accent)}<div class="settings-footnote">Display settings are stored locally on this device.</div>`, `<span class="tag">Personal</span>`)}
      ${card('Home dashboard', `<p class="section-intro">Choose which panels appear on Home. Changes save automatically.</p><div class="settings-list">${DEFAULT_WIDGETS.map(w => `<label class="setting-row"><span>${escapeHTML(widgetLabels[w])}</span><input type="checkbox" name="widget" value="${w}" ${state.settings.hiddenWidgets.includes(w) ? '' : 'checked'}></label>`).join('')}</div><div class="settings-footnote">Panel order can be adjusted with the move controls below.</div><div class="widget-order-list">${state.settings.widgets.map((w,i) => `<div class="widget-order-row"><span>${escapeHTML(widgetLabels[w] || w)}</span><div><button class="icon-btn" data-action="widget-move" data-index="${i}" data-delta="-1" ${i===0?'disabled':''}>↑</button><button class="icon-btn" data-action="widget-move" data-index="${i}" data-delta="1" ${i===state.settings.widgets.length-1?'disabled':''}>↓</button></div></div>`).join('')}</div>`)}
      ${card('Backup & restore', `<div class="backup-state"><div class="backup-icon">${icon('shield', 22)}</div><div><strong>${state.lastBackupDate ? `Last backup ${shortDate(state.lastBackupDate)}` : 'No backup recorded'}</strong><small>Export a copy regularly. Browser storage is not permanent.</small></div></div><div class="button-stack">${button(`${icon('download', 16)} Export full backup`, 'backup', 'btn-primary')}${button('Restore from backup file', 'restore-open', 'btn-secondary')}</div><div class="security-warning compact">Journal entries remain encrypted inside the backup. Store the backup file and journal recovery code separately. Do not share either one.</div>`)}
      ${card('Privacy & local storage', `<div class="settings-list"><div class="setting-row"><span>Local database</span><strong>IndexedDB</strong></div><div class="setting-row"><span>Cloud account or sync</span><strong>Not used</strong></div><div class="setting-row"><span>Storage estimate</span><strong id="storage-estimate">Checking…</strong></div><div class="setting-row"><span>App version</span><strong>1.0.0</strong></div></div><p class="micro-note">The app stores your records in this browser profile. Clearing site data, uninstalling the browser or losing the device can remove them. Use a backup you control.</p>`)}
      ${card('Journal security', `<p>Your journal uses AES-GCM encryption with a randomly generated data key wrapped by your six-digit PIN and a separate recovery code.</p><p class="security-warning compact">A six-digit PIN is low entropy. Client-side rate limits cannot stop an offline attack on a copied database. This design is not independently audited and should not be treated as a high-security vault.</p>${button('Change journal PIN', 'journal-change-pin', 'btn-secondary')}${button('Lock journal now', 'journal-lock', 'btn-quiet')}`)}
      ${card('Device capabilities', `<div class="settings-list"><div class="setting-row"><span>Offline app shell</span><strong id="offline-status">Checking…</strong></div><div class="setting-row"><span>Installable PWA</span><strong id="install-status">Browser dependent</strong></div></div><p class="micro-note">Cross-app Focus Shield, guaranteed background reminders and multi-device sync need separate platform services. They are not represented as working in this PWA.</p>`)}
      ${card('Data reset', `<p class="security-warning">This permanently removes all LIFE OS records from this browser, including encrypted journal entries. Export a backup first.</p>${button(`${icon('trash', 15)} Erase all local data`, 'data-reset', 'btn-danger')}`)}
    </div>`;
}

function renderSearch() {
  const q = (state.searchQuery || '').toLowerCase().trim();
  const groups = [
    ['Tasks', state.records.tasks.filter(x => `${x.title} ${x.description || ''}`.toLowerCase().includes(q)), 'goals'],
    ['Goals', state.records.goals.filter(x => `${x.title} ${x.description || ''}`.toLowerCase().includes(q)), 'goals'],
    ['Projects', state.records.projects.filter(x => `${x.title} ${x.description || ''}`.toLowerCase().includes(q)), 'goals'],
    ['Learning', state.records.learningItems.filter(x => `${x.title} ${x.description || ''} ${x.subject || ''}`.toLowerCase().includes(q)), 'growth'],
    ...(state.journalUnlocked ? [['Journal', state.journalEntries.filter(x => `${x.title} ${x.body} ${(x.tags || []).join(' ')}`.toLowerCase().includes(q)), 'journal']] : [])
  ];
  return `<section class="page-heading"><div><span class="eyebrow">FIND WHAT YOU SAVED</span><h1>Search</h1><p>Search your LIFE OS records stored on this device.</p></div></section><div class="search-page"><input id="global-search" value="${escapeHTML(state.searchQuery || '')}" placeholder="Search tasks, goals, projects, learning…" autofocus><div id="search-results">${!q ? '<p class="muted">Start typing to search.</p>' : groups.map(([label, items, tab]) => items.length ? `<div class="search-group"><h3>${label}</h3>${items.slice(0, 10).map(x => `<button class="search-result" data-action="search-result" data-tab="${tab}"><strong>${escapeHTML(x.title || x.name || x.front || 'Untitled')}</strong><small>${escapeHTML((x.description || x.body || x.subject || '').slice(0, 90))}</small>${icon('arrow', 15)}</button>`).join('')}</div>` : '').join('') || '<p class="muted">No matching records.</p>'}</div></div>`;
}

function renderToastContainer() { if (!$('#modal-root')) { const root = document.createElement('div'); root.id = 'modal-root'; document.body.append(root); } }

async function render() {
  renderShell();
  if (state.tab === 'home') {
    const last = await readMeta('lastBackupDate', null);
    state.lastBackupDate = last;
    const perspectiveRecord = await readMeta('currentPerspective', null);
    state.currentPerspective = perspectiveRecord?.item || PERSPECTIVES[0];
    // refresh the home screen with the loaded display record only when required
    if (!$('#main-content .perspective-copy')) renderShell();
  }
  if (state.tab === 'settings') {
    setTimeout(loadStorageInfo, 0);
  }
  if (state.tab === 'search') {
    $('#global-search')?.addEventListener('input', e => { state.searchQuery = e.target.value; renderSearchResults(); });
  }
  if (state.tab === 'journal' && state.journalUnlocked) {
    $('#journal-search')?.addEventListener('input', e => { state.journalSearch = e.target.value; const cursor = e.target.selectionStart; const view = renderJournal(); $('#main-content').innerHTML = view; const next = $('#journal-search'); next?.focus(); next?.setSelectionRange(cursor, cursor); });
  }
}

function renderSearchResults() {
  const root = $('#search-results'); if (!root) return;
  const q = (state.searchQuery || '').toLowerCase().trim();
  if (!q) { root.innerHTML = '<p class="muted">Start typing to search.</p>'; return; }
  const groups = [
    ['Tasks', state.records.tasks.filter(x => `${x.title} ${x.description || ''}`.toLowerCase().includes(q)), 'goals'],
    ['Goals', state.records.goals.filter(x => `${x.title} ${x.description || ''}`.toLowerCase().includes(q)), 'goals'],
    ['Projects', state.records.projects.filter(x => `${x.title} ${x.description || ''}`.toLowerCase().includes(q)), 'goals'],
    ['Learning', state.records.learningItems.filter(x => `${x.title} ${x.description || ''} ${x.subject || ''}`.toLowerCase().includes(q)), 'growth'],
    ...(state.journalUnlocked ? [['Journal', state.journalEntries.filter(x => `${x.title} ${x.body} ${(x.tags || []).join(' ')}`.toLowerCase().includes(q)), 'journal']] : [])
  ];
  const html = groups.map(([label, items, tab]) => items.length ? `<div class="search-group"><h3>${label}</h3>${items.slice(0,10).map(x=>`<button class="search-result" data-action="search-result" data-tab="${tab}"><strong>${escapeHTML(x.title || x.name || 'Untitled')}</strong><small>${escapeHTML((x.description || x.body || x.subject || '').slice(0,90))}</small>${icon('arrow',15)}</button>`).join('')}</div>` : '').join('');
  root.innerHTML = html || '<p class="muted">No matching records.</p>';
}

async function loadStorageInfo() {
  try {
    const estimate = await navigator.storage?.estimate?.();
    const node = $('#storage-estimate');
    if (node) node.textContent = estimate?.usage ? `${(estimate.usage / 1024 / 1024).toFixed(1)} MB used` : 'Not available';
    if (navigator.onLine === false && $('#offline-status')) $('#offline-status').textContent = 'Offline';
    else if ($('#offline-status')) $('#offline-status').textContent = 'Available';
    if ('serviceWorker' in navigator && $('#install-status')) $('#install-status').textContent = 'Service worker supported';
  } catch { /* optional browser capability */ }
}

async function saveSettings() { await writeMeta('settings', state.settings); applyTheme(); }
async function addTask(data) {
  const title = safeText(data.title, 160);
  if (!title) throw new Error('Give the task a short title.');
  const task = { id: id('task'), title, description: safeText(data.description, 1000), status: 'open', priority: data.priority || 'medium', dueAt: data.dueAt ? new Date(`${data.dueAt}T12:00:00`).toISOString() : null, category: data.category || 'personal', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), completedAt: null };
  await db.put('tasks', task); await refreshRecords(); return task;
}
async function toggleTask(taskId) {
  const task = state.records.tasks.find(x => x.id === taskId); if (!task) return;
  const done = task.status !== 'completed'; task.status = done ? 'completed' : 'open'; task.completedAt = done ? new Date().toISOString() : null; task.updatedAt = new Date().toISOString();
  await db.put('tasks', task); await refreshRecords();
}
async function saveGoal(data, existingId = null) {
  const current = state.records.goals.find(x => x.id === existingId);
  const record = { ...(current || {}), id: existingId || id('goal'), title: safeText(data.title, 160), description: safeText(data.description, 1000), area: data.area || 'Personal', progress: clamp(data.progress), targetAt: data.targetAt ? new Date(`${data.targetAt}T12:00:00`).toISOString() : null, status: data.status || 'active', updatedAt: new Date().toISOString(), createdAt: current?.createdAt || new Date().toISOString() };
  if (!record.title) throw new Error('Give the goal a title.');
  if (record.progress >= 100) record.status = 'completed';
  await db.put('goals', record); await refreshRecords();
}
async function saveHabit(data, existingId = null) {
  const current = state.records.habits.find(x => x.id === existingId);
  const days = (data.days || []).map(Number).filter(Number.isInteger);
  const schedule = data.schedule === 'weekly' ? { type: 'weekly', days: days.length ? days : [1,2,3,4,5] } : data.schedule === 'interval' ? { type: 'interval', everyDays: Math.max(1, Math.min(30, Number(data.everyDays) || 2)) } : { type: 'daily' };
  const record = { ...(current || {}), id: existingId || id('habit'), name: safeText(data.name, 120), description: safeText(data.description, 400), schedule, trackingType: 'boolean', activeFrom: current?.activeFrom || localDateKey(), archivedAt: null, updatedAt: new Date().toISOString(), createdAt: current?.createdAt || new Date().toISOString() };
  if (!record.name) throw new Error('Give the habit a name.');
  await db.put('habits', record); await refreshRecords();
}
async function toggleHabit(habitId) {
  const today = localDateKey(); const existing = state.records.habitLogs.find(x => x.habitId === habitId && x.localDate === today);
  const status = ['completed','partial'].includes(existing?.status) ? 'not_recorded' : 'completed';
  await db.put('habitLogs', { id: `${habitId}:${today}`, habitId, localDate: today, status, recordedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  await refreshRecords();
}
async function saveProject(data, existingId = null) {
  const current = state.records.projects.find(x => x.id === existingId);
  const record = { ...(current || {}), id: existingId || id('project'), title: safeText(data.title, 160), description: safeText(data.description, 1000), status: data.status || 'active', targetAt: data.targetAt ? new Date(`${data.targetAt}T12:00:00`).toISOString() : null, createdAt: current?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
  if (!record.title) throw new Error('Give the project a title.');
  await db.put('projects', record); await refreshRecords();
}
async function saveMilestone(data) {
  const title = safeText(data.title, 160); if (!title) throw new Error('Give the milestone a title.');
  await db.put('milestones', { id: id('milestone'), title, goalId: data.goalId || null, projectId: data.projectId || null, status: 'not_started', targetAt: data.targetAt ? new Date(`${data.targetAt}T12:00:00`).toISOString() : null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }); await refreshRecords();
}
async function logLearning(idValue, minutes) {
  const item = state.records.learningItems.find(x => x.id === idValue); if (!item) return;
  const value = Math.max(1, Math.min(600, Number(minutes) || 25));
  item.minutesCompleted = (item.minutesCompleted || 0) + value; item.lastStudiedAt = new Date().toISOString(); item.updatedAt = new Date().toISOString();
  await db.put('learningItems', item);
  await db.put('learningLogs', { id: id('learnlog'), learningItemId: idValue, minutes: value, createdAt: new Date().toISOString() });
  await refreshRecords();
}

function focusPhaseElapsed(session, now = Date.now()) {
  return Math.max(0, Number(session.phaseElapsed) || 0) + (session.status === 'running' && session.phaseStartedAt ? Math.max(0, now - session.phaseStartedAt) / 1000 : 0);
}
async function advanceFocus(session, now = Date.now()) {
  let changed = false;
  let guard = 0;
  while (session && session.status === 'running' && guard++ < 20) {
    const elapsed = focusPhaseElapsed(session, now);
    if (elapsed < session.phaseSeconds) break;
    const overflow = elapsed - session.phaseSeconds;
    const boundary = now - overflow * 1000;
    if (session.phase === 'work') session.actualWorkSeconds += session.phaseSeconds;
    else session.actualBreakSeconds += session.phaseSeconds;
    if (session.phase === 'work' && session.breakSecondsPerCycle > 0) {
      session.phase = 'break'; session.phaseSeconds = session.breakSecondsPerCycle;
      session.phaseElapsed = 0; session.phaseStartedAt = boundary; changed = true;
    } else if (session.cycle < session.cycles) {
      session.cycle += 1; session.phase = 'work'; session.phaseSeconds = session.workSeconds;
      session.phaseElapsed = 0; session.phaseStartedAt = boundary; changed = true;
    } else {
      session.status = 'completed'; session.endedAt = new Date(boundary).toISOString(); session.phaseElapsed = session.phaseSeconds; session.phaseStartedAt = null; changed = true; break;
    }
  }
  return changed;
}
async function persistActiveFocus() { await writeMeta('activeFocus', state.activeFocus); }
async function startFocus(values = {}) {
  if (state.activeFocus) throw new Error('End or resume your current focus session first.');
  const work = Math.max(1, Math.min(180, Number(values.workMinutes) || 25)) * 60;
  const breaks = Math.max(0, Math.min(60, Number(values.breakMinutes) || 0)) * 60;
  const cycles = Math.max(1, Math.min(8, Number(values.cycles) || 1));
  state.activeFocus = { id: id('focus'), startedAt: new Date().toISOString(), endedAt: null, status: 'running', phase: 'work', phaseStartedAt: Date.now(), phaseElapsed: 0, phaseSeconds: work, workSeconds: work, breakSecondsPerCycle: breaks, cycles, cycle: 1, actualWorkSeconds: 0, actualBreakSeconds: 0, category: values.activity || 'academics', taskId: values.taskId || null, events: [{ type: 'work_started', at: new Date().toISOString() }] };
  await persistActiveFocus(); await refreshRecords();
}
async function pauseFocus() {
  const session = state.activeFocus; if (!session) return;
  await advanceFocus(session);
  if (session.status !== 'running') { await finishFocus(session.status); return; }
  session.phaseElapsed = focusPhaseElapsed(session); session.phaseStartedAt = null; session.status = 'paused'; session.events.push({ type: 'paused', at: new Date().toISOString() });
  await persistActiveFocus();
}
async function resumeFocus() {
  const session = state.activeFocus; if (!session || session.status !== 'paused') return;
  session.status = 'running'; session.phaseStartedAt = Date.now(); session.events.push({ type: 'resumed', at: new Date().toISOString() }); await persistActiveFocus();
}
async function finishFocus(reason = 'interrupted') {
  const session = state.activeFocus; if (!session) return;
  await advanceFocus(session);
  if (session.status === 'running' || session.status === 'paused') {
    const elapsed = session.status === 'running' ? focusPhaseElapsed(session) : Math.max(0, Number(session.phaseElapsed) || 0);
    if (session.phase === 'work') session.actualWorkSeconds += elapsed;
    else session.actualBreakSeconds += elapsed;
    session.phaseStartedAt = null; session.phaseElapsed = elapsed;
  }
  if (session.status !== 'completed') session.status = reason === 'completed' ? 'completed' : 'interrupted';
  session.endedAt = session.endedAt || new Date().toISOString();
  session.events.push({ type: 'ended', reason, at: new Date().toISOString() });
  session.actualWorkSeconds = Math.max(0, Math.round(session.actualWorkSeconds));
  session.actualBreakSeconds = Math.max(0, Math.round(session.actualBreakSeconds));
  await db.put('focusSessions', session); state.activeFocus = null; await writeMeta('activeFocus', null); await refreshRecords();
}
async function timerTick() {
  const session = state.activeFocus; if (!session) return;
  const changed = await advanceFocus(session);
  if (changed) {
    if (session.status === 'completed') { await finishFocus('completed'); toast('Focus session completed.'); await render(); return; }
    await persistActiveFocus();
  }
  const display = $('#timer-display'); const phase = $('#timer-phase');
  if (display) display.textContent = formatClock(Math.max(0, session.phaseSeconds - focusPhaseElapsed(session)));
  if (phase) phase.textContent = session.phase === 'break' ? 'BREAK' : 'FOCUS SESSION';
}

function journalLockoutState() { return state.journalLockout || { failures: 0, lockedUntil: 0 }; }
async function checkJournalLockout() {
  const lockout = await readMeta('journalLockout', { failures: 0, lockedUntil: 0 });
  if (lockout.lockedUntil > Date.now()) throw new Error(`Try again in ${Math.ceil((lockout.lockedUntil - Date.now()) / 1000)} seconds.`);
}
async function journalFailure() {
  const lock = await readMeta('journalLockout', { failures: 0, lockedUntil: 0 }); lock.failures = (lock.failures || 0) + 1;
  const delay = lock.failures >= 8 ? 120_000 : lock.failures >= 5 ? 30_000 : lock.failures >= 3 ? 5_000 : 0;
  lock.lockedUntil = Date.now() + delay; state.journalLockout = lock; await writeMeta('journalLockout', lock);
}
async function journalSuccess() { state.journalLockout = { failures: 0, lockedUntil: 0 }; await writeMeta('journalLockout', state.journalLockout); }
async function unlockJournal(pin) {
  await checkJournalLockout();
  try { await state.journalVault.unlock(pin); await journalSuccess(); state.journalUnlocked = true; state.journalEntries = await state.journalVault.list(); }
  catch (error) { await journalFailure(); throw error; }
}
async function lockJournal() {
  state.journalVault.lock(); state.journalUnlocked = false; state.journalEntries = []; state.journalSearch = ''; state.journalType = 'all';
  if (state.tab === 'journal') await render();
}
async function saveJournalEntry(data, existingId = null) {
  if (!state.journalUnlocked) throw new Error('Unlock the journal first.');
  const title = safeText(data.title, 120) || 'Untitled entry';
  const body = safeText(data.body, 12000);
  if (!body) throw new Error('Write at least one line before saving.');
  const old = state.journalEntries.find(x => x.id === existingId);
  const entry = { id: existingId || id('entry'), title, body, type: data.type || 'diary', typeLabel: ({diary:'Daily diary',reflection:'Reflection',memory:'Memory',decision:'Decision',gratitude:'Gratitude',idea:'Idea',free:'Free writing'})[data.type] || 'Entry', tags: safeText(data.tags, 300).split(',').map(t => safeText(t, 30)).filter(Boolean).slice(0, 10), favorite: data.favorite === 'on' ? true : Boolean(old?.favorite), createdAt: old?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
  await state.journalVault.save(entry); state.journalEntries = await state.journalVault.list();
}

function openTaskForm(existing = null, quick = false) {
  modalOpen(existing ? 'Edit task' : quick ? 'Quick capture' : 'New task', modalForm('task-save', `${field('Task', 'title', 'text', existing?.title || '', 'What needs to happen?', 'maxlength="160" required')}${field('Details', 'description', 'textarea', existing?.description || '', 'Optional context')}${field('Due date', 'dueAt', 'date', existing?.dueAt ? localDateKey(new Date(existing.dueAt)) : '')}${selectField('Priority', 'priority', [['low','Low'],['medium','Normal'],['high','High']], existing?.priority || 'medium')}${selectField('Area', 'category', [['academics','Academics'],['personal','Personal'],['project','Project'],['admin','Life admin']], existing?.category || 'personal')}<input type="hidden" name="existingId" value="${existing?.id || ''}">`, 'Save task'));
}
function openGoalForm(existing = null) {
  modalOpen(existing ? 'Edit goal' : 'New goal', modalForm('goal-save', `${field('Goal', 'title', 'text', existing?.title || '', 'What do you want to move towards?', 'maxlength="160" required')}${field('Why it matters / next context', 'description', 'textarea', existing?.description || '', 'Keep it meaningful and specific')}${selectField('Area', 'area', [['academics','Academics'],['health','Wellbeing'],['relationships','Relationships'],['career','Career'],['personal','Personal'],['creative','Creative']], existing?.area || 'personal')}${field('Target date', 'targetAt', 'date', existing?.targetAt ? localDateKey(new Date(existing.targetAt)) : '')}${field('Progress', 'progress', 'number', existing?.progress ?? 0, '0 to 100', 'min="0" max="100"') }<input type="hidden" name="existingId" value="${existing?.id || ''}">`));
}
function openHabitForm(existing = null) {
  const selected = existing?.schedule?.days || [1,2,3,4,5];
  modalOpen(existing ? 'Edit habit' : 'New habit', modalForm('habit-save', `${field('Habit', 'name', 'text', existing?.name || '', 'A small repeatable action', 'maxlength="120" required')}${field('Description', 'description', 'textarea', existing?.description || '', 'Optional reminder of what this means')}${selectField('Schedule', 'schedule', [['daily','Daily'],['weekly','Selected weekdays'],['interval','Every few days']], existing?.schedule?.type || 'daily')}<div class="field"><span>Weekdays (used for selected weekdays)</span><div class="weekday-row">${[['0','Sun'],['1','Mon'],['2','Tue'],['3','Wed'],['4','Thu'],['5','Fri'],['6','Sat']].map(([v,l]) => `<label><input type="checkbox" name="days" value="${v}" ${selected.includes(Number(v)) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>${field('Repeat every N days', 'everyDays', 'number', existing?.schedule?.everyDays || 2, '', 'min="1" max="30"')}<input type="hidden" name="existingId" value="${existing?.id || ''}">`));
}
function openProjectForm(existing = null) {
  modalOpen(existing ? 'Edit project' : 'New project', modalForm('project-save', `${field('Project', 'title', 'text', existing?.title || '', 'What are you building or organising?', 'maxlength="160" required')}${field('Description', 'description', 'textarea', existing?.description || '', 'Context and desired outcome')}${field('Target date', 'targetAt', 'date', existing?.targetAt ? localDateKey(new Date(existing.targetAt)) : '')}${selectField('Status', 'status', [['active','Active'],['on_hold','On hold'],['completed','Completed']], existing?.status || 'active')}<input type="hidden" name="existingId" value="${existing?.id || ''}">`));
}
function openMilestoneForm() {
  const goalChoices = [['', 'No linked goal'], ...state.records.goals.map(g => [g.id, g.title])];
  const projectChoices = [['', 'No linked project'], ...state.records.projects.map(p => [p.id, p.title])];
  modalOpen('New milestone', modalForm('milestone-save', `${field('Milestone', 'title', 'text', '', 'A meaningful checkpoint', 'maxlength="160" required')}${selectField('Link to goal', 'goalId', goalChoices)}${selectField('Link to project', 'projectId', projectChoices)}${field('Target date', 'targetAt', 'date', '')}`));
}
function openLearningForm() {
  modalOpen('New learning track', modalForm('learning-save', `${field('Title', 'title', 'text', '', 'e.g. Physics — Mechanics', 'maxlength="140" required')}${field('Description / subject', 'description', 'textarea', '', 'What will you learn?')}${selectField('Category', 'category', [['school','School'],['undergrad','Undergraduate'],['postgrad','Postgraduate'],['exams','Examinations'],['skills','Skills Academy'],['knowledge','Knowledge Library'],['mind','Mind & Brain']], 'school')}${field('Board / institution (optional)', 'board', 'text', '', 'e.g. CBSE')}${field('Syllabus / target year (optional)', 'syllabusYear', 'text', '', 'e.g. 2027')}${field('Learning target (minutes)', 'targetMinutes', 'number', '600', '', 'min="0" max="100000"')}`));
}
function openFlashcardForm() {
  modalOpen('New flashcard', modalForm('flashcard-save', `${field('Question / front', 'front', 'textarea', '', 'Ask one clear question', 'required')}${field('Answer / back', 'back', 'textarea', '', 'A concise answer with conditions if needed', 'required')}${selectField('Learning track', 'learningItemId', [['','General'], ...state.records.learningItems.map(i => [i.id, i.title])])}`));
}
function openJournalEntryForm(existing = null) {
  modalOpen(existing ? 'Edit journal entry' : 'New journal entry', modalForm('journal-entry-save', `${selectField('Entry type', 'type', [['diary','Daily diary'],['reflection','Reflection'],['memory','Memory'],['decision','Decision journal'],['gratitude','Gratitude'],['idea','Idea'],['free','Free writing']], existing?.type || 'diary')}${field('Title', 'title', 'text', existing?.title || '', 'Give this entry a name', 'maxlength="120"')}${field('Write', 'body', 'textarea', existing?.body || '', 'Start anywhere. It does not need to be polished.', 'rows="9" maxlength="12000" required')}${field('Tags', 'tags', 'text', (existing?.tags || []).join(', '), 'Comma-separated, optional') }<input type="hidden" name="existingId" value="${existing?.id || ''}">`, 'Encrypt & save'));
}
function openExpenseForm() {
  modalOpen('Add expense', modalForm('expense-save', `${field('Amount', 'amount', 'number', '', '0.00', 'min="0.01" step="0.01" required')}${field('What was it for?', 'title', 'text', '', 'Short description', 'maxlength="100" required')}${selectField('Category', 'category', [['food','Food'],['travel','Travel'],['learning','Learning'],['personal','Personal'],['home','Home'],['other','Other']], 'other')}${field('Date', 'occurredAt', 'date', localDateKey())}`));
}
function openCheckinForm() {
  const today = localDateKey(); const current = state.records.checkins.find(x => x.localDate === today) || {};
  const ranges = [['energy','Energy'],['rest','Rest'],['learning','Learning'],['connection','Connection'],['personalTime','Personal time']];
  modalOpen('Daily check-in', modalForm('checkin-save', `<p class="section-intro">A quick self-reflection. Choose the number that best matches your own experience today.</p>${ranges.map(([key,label]) => `<label class="range-field"><span>${label}</span><input type="range" name="${key}" min="1" max="5" value="${current[key] || 3}" data-range-label="${key}-value"><strong id="${key}-value">${current[key] || 3}/5</strong></label>`).join('')}${field('One thing worth remembering', 'note', 'textarea', current.note || '', 'Optional note')}`));
  $$('input[type="range"]', $('#modal-root')).forEach(input => input.addEventListener('input', () => { const node = $(`#${input.dataset.rangeLabel}`); if (node) node.textContent = `${input.value}/5`; }));
}
function openRecoveryModal() {
  modalOpen('Recover journal access', modalForm('journal-recovery', `${field('Recovery code', 'recoveryCode', 'text', '', 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX', 'autocomplete="off" required')}${field('New six-digit PIN', 'newPin', 'password', '', '••••••', 'inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" required')}<div class="security-warning compact">The recovery code is the only alternative if the PIN is forgotten. Do not enter it on a shared device.</div>`, 'Recover & set new PIN'));
}
function openStrategyModal(strategyId) {
  const s = STRATEGIES.find(x => x.id === strategyId); if (!s) return;
  modalOpen(escapeHTML(s.title), `<span class="tag">${escapeHTML(s.type)}</span><p>${escapeHTML(s.summary)}</p><h3>Try it this way</h3><ol class="strategy-steps">${s.steps.map(x => `<li>${escapeHTML(x)}</li>`).join('')}</ol><h3>When it may help</h3><p>${escapeHTML(s.useful)}</p><h3>Limits</h3><p>${escapeHTML(s.limits)}</p><small class="micro-note">Supplementary LIFE OS guide. Adapt it to the task and your circumstances.</small><div class="form-actions"><button class="btn btn-quiet" data-action="modal-close">Close</button><button class="btn btn-primary" data-action="strategy-to-focus">Try in Focus</button></div>`);
}
function openFlashcardReview() {
  const due = state.records.flashcards.filter(x => !x.archivedAt && (!x.dueAt || new Date(x.dueAt) <= new Date()));
  if (!due.length) { toast('No cards are due for review.'); return; }
  state.reviewQueue = due.map(x => x.id); state.reviewIndex = 0; state.reviewRevealed = false; renderFlashcardReview();
}
function renderFlashcardReview() {
  const cardRecord = state.records.flashcards.find(x => x.id === state.reviewQueue?.[state.reviewIndex]);
  if (!cardRecord) { closeModal(); toast('Review complete.'); return; }
  modalOpen(`Review ${state.reviewIndex + 1} of ${state.reviewQueue.length}`, `<div class="review-card"><span class="eyebrow">${state.reviewRevealed ? 'ANSWER' : 'QUESTION'}</span><p>${escapeHTML(state.reviewRevealed ? cardRecord.back : cardRecord.front)}</p>${!state.reviewRevealed ? button('Reveal answer', 'flashcard-reveal', 'btn-primary') : `<div class="review-grade"><button class="btn btn-quiet" data-action="flashcard-grade" data-grade="again">Again</button><button class="btn btn-secondary" data-action="flashcard-grade" data-grade="hard">Hard</button><button class="btn btn-secondary" data-action="flashcard-grade" data-grade="good">Good</button><button class="btn btn-primary" data-action="flashcard-grade" data-grade="easy">Easy</button></div>`}</div>`);
}

async function backupNow() {
  const snapshot = await db.snapshot();
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a');
  a.href = url; a.download = `life-os-backup-${localDateKey()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  const now = new Date().toISOString(); await writeMeta('lastBackupDate', now); state.lastBackupDate = now;
  toast('Backup file prepared. Save it somewhere safe.');
}
async function restoreBackup(file) {
  const text = await file.text(); const backup = JSON.parse(text);
  const result = await db.mergeBackup(backup); await refreshRecords(); state.journalExists = await state.journalVault.exists();
  toast(result.journalImported ? 'Backup records merged, including encrypted journal entries.' : 'Records merged. Journal backup skipped because a different vault already exists.', result.journalImported ? 'success' : 'warning');
  state.tab = 'home'; await render();
}
function downloadText(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function handleForm(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  if (form.dataset.form === 'task-save') {
    if (data.existingId) {
      const old = state.records.tasks.find(x => x.id === data.existingId);
      if (!old) throw new Error('That task could not be found.');
      const updated = { ...old, title: safeText(data.title, 160), description: safeText(data.description, 1000), dueAt: data.dueAt ? new Date(`${data.dueAt}T12:00:00`).toISOString() : null, priority: data.priority || 'medium', category: data.category || 'personal', updatedAt: new Date().toISOString() };
      if (!updated.title) throw new Error('Give the task a title.');
      await db.put('tasks', updated); await refreshRecords();
    } else await addTask(data);
    closeModal(); await render(); toast('Task saved.');
  }
  else if (form.dataset.form === 'quick-task') { await addTask(data); await render(); toast('Captured. It is out of your head and on your list.'); }
  else if (form.dataset.form === 'goal-save') { await saveGoal(data, data.existingId || null); closeModal(); await render(); toast('Goal saved.'); }
  else if (form.dataset.form === 'habit-save') { data.days = $$('input[name="days"]:checked', form).map(x=>x.value); await saveHabit(data, data.existingId || null); closeModal(); await render(); toast('Habit saved.'); }
  else if (form.dataset.form === 'project-save') { await saveProject(data, data.existingId || null); closeModal(); await render(); toast('Project saved.'); }
  else if (form.dataset.form === 'milestone-save') { await saveMilestone(data); closeModal(); await render(); toast('Milestone saved.'); }
  else if (form.dataset.form === 'learning-save') {
    const title = safeText(data.title, 140); if (!title) throw new Error('Give this learning track a title.');
    await db.put('learningItems', { id: id('learning'), title, description: safeText(data.description, 1000), category: data.category, categoryLabel: ({school:'School',undergrad:'Undergraduate',postgrad:'Postgraduate',exams:'Examinations',skills:'Skills Academy',knowledge:'Knowledge Library',mind:'Mind & Brain'})[data.category], board: safeText(data.board,100), syllabusYear: safeText(data.syllabusYear,30), targetMinutes: Math.max(0,Number(data.targetMinutes)||0), minutesCompleted: 0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() });
    await refreshRecords(); closeModal(); state.growthPane='tracks'; await render(); toast('Learning track created.');
  }
  else if (form.dataset.form === 'flashcard-save') { await db.put('flashcards',{id:id('card'),front:safeText(data.front,3000),back:safeText(data.back,5000),learningItemId:data.learningItemId||null,reviewCount:0,intervalDays:0,dueAt:new Date().toISOString(),createdAt:new Date().toISOString()}); await refreshRecords(); closeModal(); await render(); toast('Flashcard created.'); }
  else if (form.dataset.form === 'journal-setup') {
    if (!isValidPin(data.pin) || data.pin !== data.confirmPin) throw new Error('Use matching six-digit PINs.');
    const result = await state.journalVault.create(data.pin); state.journalExists = true; state.journalUnlocked = true; state.journalEntries = [];
    state.journalRecovery = result.recoveryCode;
    modalOpen('Save your recovery code', `<div class="recovery-code">${escapeHTML(result.recoveryCode)}</div><p>This code can restore access and set a new PIN. It will not be shown again. Save it privately and separately from your device.</p><div class="form-actions"><button class="btn btn-secondary" data-action="recovery-download">${icon('download',15)} Save recovery file</button><button class="btn btn-primary" data-action="recovery-confirm">I have saved it</button></div><div class="security-warning compact">Without the PIN or this recovery code, encrypted entries cannot be recovered. Do not store the code in the journal itself.</div>`);
  }
  else if (form.dataset.form === 'journal-unlock') { await unlockJournal(data.pin); closeModal(); await render(); toast('Journal unlocked.'); }
  else if (form.dataset.form === 'journal-recovery') { await state.journalVault.unlockWithRecovery(data.recoveryCode, data.newPin); await journalSuccess(); state.journalUnlocked = true; state.journalEntries = await state.journalVault.list(); closeModal(); await render(); toast('Access restored. New PIN saved.'); }
  else if (form.dataset.form === 'journal-entry-save') { await saveJournalEntry(data, data.existingId || null); closeModal(); await render(); toast('Entry encrypted and saved.'); }
  else if (form.dataset.form === 'expense-save') { const amount=Number(data.amount); if (!(amount>0)) throw new Error('Enter an amount greater than zero.'); await db.put('expenses',{id:id('expense'),amount,title:safeText(data.title,100),category:data.category,occurredAt:new Date(`${data.occurredAt}T12:00:00`).toISOString(),createdAt:new Date().toISOString()}); await refreshRecords(); closeModal(); await render(); toast('Expense recorded.'); }
  else if (form.dataset.form === 'checkin-save') { await db.put('checkins',{id:localDateKey(),localDate:localDateKey(),energy:Number(data.energy),rest:Number(data.rest),learning:Number(data.learning),connection:Number(data.connection),personalTime:Number(data.personalTime),note:safeText(data.note,1000),updatedAt:new Date().toISOString()}); await refreshRecords(); closeModal(); await render(); toast('Check-in saved.'); }
  else if (form.dataset.form === 'journal-change-pin') { if (!isValidPin(data.newPin)) throw new Error('Choose exactly six digits.'); await state.journalVault.rewrapWithNewPin(data.currentPin,data.newPin); closeModal(); toast('Journal PIN changed.'); }
}

async function handleAction(action, target) {
  const idValue = target.dataset.id;
  const value = target.dataset.value;
  switch (action) {
    case 'navigate': state.tab = target.dataset.value || 'home'; await render(); break;
    case 'settings-open': state.tab = 'settings'; await render(); break;
    case 'search-open': state.tab = 'search'; state.searchQuery = ''; await render(); $('#global-search')?.focus(); break;
    case 'modal-close': closeModal(); break;
    case 'modal-backdrop': if (target.classList.contains('modal-backdrop')) closeModal(); break;
    case 'task-add': openTaskForm(); break;
    case 'task-edit': openTaskForm(state.records.tasks.find(x=>x.id===idValue)); break;
    case 'task-toggle': await toggleTask(idValue); await render(); break;
    case 'task-filter': state.taskFilter=value; await render(); break;
    case 'task-delete': if(confirm('Delete this task?')){await db.remove('tasks',idValue);await refreshRecords();await render();toast('Task deleted.');} break;
    case 'goal-add': openGoalForm(); break;
    case 'goal-edit': openGoalForm(state.records.goals.find(x=>x.id===idValue)); break;
    case 'goal-progress': { const g=state.records.goals.find(x=>x.id===idValue); if (g) { g.progress=clamp(g.progress+Number(target.dataset.delta)); g.status=g.progress>=100?'completed':'active'; g.updatedAt=new Date().toISOString(); await db.put('goals',g); await refreshRecords(); await render(); } break; }
    case 'habit-add': openHabitForm(); break;
    case 'habit-edit': openHabitForm(state.records.habits.find(x=>x.id===idValue)); break;
    case 'habit-toggle': await toggleHabit(idValue); await render(); break;
    case 'project-add': openProjectForm(); break;
    case 'project-edit': openProjectForm(state.records.projects.find(x=>x.id===idValue)); break;
    case 'milestone-add': openMilestoneForm(); break;
    case 'milestone-toggle': { const m=state.records.milestones.find(x=>x.id===idValue); if(m){m.status=m.status==='completed'?'not_started':'completed';m.updatedAt=new Date().toISOString();await db.put('milestones',m);await refreshRecords();await render();} break; }
    case 'growth-pane': state.growthPane=value; if(state.tab!=='growth'&&state.tab!=='focus')state.tab='growth'; await render(); break;
    case 'view-strategies': state.tab='growth'; state.growthPane='library'; await render(); break;
    case 'growth-category': state.growthCategory=value; await render(); break;
    case 'learning-add': openLearningForm(); break;
    case 'learning-log': { const item=state.records.learningItems.find(x=>x.id===idValue); modalOpen('Log learning time',modalForm('learning-log',`${field('Minutes studied','minutes','number','25','e.g. 25','min="1" max="600" required')}<p class="micro-note">${escapeHTML(item?.title || '')}</p><input type="hidden" name="learningItemId" value="${idValue}">`)); break; }
    case 'flashcard-add': openFlashcardForm(); break;
    case 'flashcards-review': openFlashcardReview(); break;
    case 'flashcard-reveal': state.reviewRevealed=true; renderFlashcardReview(); break;
    case 'flashcard-grade': { const cardRecord=state.records.flashcards.find(x=>x.id===state.reviewQueue?.[state.reviewIndex]); if(cardRecord){ const gap={again:1,hard:2,good:5,easy:10}[target.dataset.grade]||3; cardRecord.reviewCount=(cardRecord.reviewCount||0)+1; cardRecord.intervalDays=target.dataset.grade==='again'?1:Math.max(1,(cardRecord.intervalDays||0)+gap); cardRecord.dueAt=addLocalDays(new Date(),cardRecord.intervalDays).toISOString(); await db.put('flashcards',cardRecord); await db.put('flashcardReviews',{id:id('review'),flashcardId:cardRecord.id,grade:target.dataset.grade,reviewedAt:new Date().toISOString(),intervalDays:cardRecord.intervalDays}); await refreshRecords(); state.reviewIndex++;state.reviewRevealed=false; renderFlashcardReview();} break; }
    case 'flashcard-delete': if(confirm('Delete this flashcard?')){await db.remove('flashcards',idValue);await refreshRecords();await render();} break;
    case 'strategy-open': openStrategyModal(idValue); break;
    case 'strategy-to-focus': closeModal(); state.tab='focus'; await render(); break;
    case 'focus-start': { const form=$('.focus-config'); const values=form?Object.fromEntries(new FormData(form).entries()):{workMinutes:25,breakMinutes:5,cycles:4,activity:'academics'}; await startFocus(values); await render(); toast('Focus session started.'); break; }
    case 'focus-pause': await pauseFocus(); await render(); break;
    case 'focus-resume': await resumeFocus(); await render(); break;
    case 'focus-stop': if(confirm('End this focus session and save the recorded time?')){await finishFocus('interrupted');await render();toast('Session saved.');} break;
    case 'focus-preset': { const presets={pomodoro:[25,5,4],deep:[50,10,3],short:[15,3,4]}[value]; if(presets){const root=$('.focus-config');if(root){root.elements.workMinutes.value=presets[0];root.elements.breakMinutes.value=presets[1];root.elements.cycles.value=presets[2];}} break; }
    case 'focus-quiet': state.focusQuietMode=!state.focusQuietMode; document.body.classList.toggle('quiet-mode',state.focusQuietMode); toast(state.focusQuietMode?'In-app Focus Mode on':'In-app Focus Mode off'); target.classList.toggle('on',state.focusQuietMode); target.setAttribute('aria-checked',String(state.focusQuietMode)); break;
    case 'goal-pane': state.goalPane=value; await render(); break;
    case 'journal-entry-add': if(state.journalUnlocked)openJournalEntryForm(); break;
    case 'journal-entry-edit': openJournalEntryForm(state.journalEntries.find(x=>x.id===idValue)); break;
    case 'journal-favorite': {const entry=state.journalEntries.find(x=>x.id===idValue);if(entry){entry.favorite=!entry.favorite;await state.journalVault.save({...entry,updatedAt:new Date().toISOString()});state.journalEntries=await state.journalVault.list();await render();}break;}
    case 'journal-lock': await lockJournal(); toast('Journal locked.'); break;
    case 'journal-recovery-open': openRecoveryModal(); break;
    case 'journal-type': state.journalType=value; await render(); break;
    case 'recovery-download': if(state.journalRecovery){downloadText('life-os-journal-recovery.txt',`LIFE OS Journal Recovery Code\n\n${state.journalRecovery}\n\nKeep this code private and separate from your device.`); toast('Recovery file prepared.');} break;
    case 'recovery-confirm': state.journalRecovery=null; closeModal(); state.tab='journal'; await render(); toast('Journal vault ready.'); break;
    case 'insight-period': state.insightPeriod=value; await render(); break;
    case 'insights-export': exportInsights(); break;
    case 'checkin-open': openCheckinForm(); break;
    case 'expense-add': openExpenseForm(); break;
    case 'backup': await backupNow(); await render(); break;
    case 'restore-open': modalOpen('Restore from backup', `<p>This merges new records into the current database. Existing items are not overwritten. An encrypted journal is restored only when the vault matches or no vault exists.</p><label class="field"><span>Choose LIFE OS backup (.json)</span><input id="backup-file" type="file" accept="application/json,.json"></label><div class="form-actions"><button class="btn btn-quiet" data-action="modal-close">Cancel</button></div>`); $('#backup-file')?.addEventListener('change',async e=>{const file=e.target.files?.[0];if(file){try{await restoreBackup(file);closeModal();}catch(error){toast(error.message,'error');}}}); break;
    case 'theme-change': state.settings.theme=value; await saveSettings(); await render(); break;
    case 'accent-change': state.settings.accent=value; await saveSettings(); await render(); break;
    case 'widget-move': { const i=Number(target.dataset.index), j=i+Number(target.dataset.delta); if(j>=0&&j<state.settings.widgets.length){const copy=[...state.settings.widgets];[copy[i],copy[j]]=[copy[j],copy[i]];state.settings.widgets=copy;await saveSettings();await render();} break; }
    case 'journal-change-pin': modalOpen('Change journal PIN',modalForm('journal-change-pin',`${field('Current PIN','currentPin','password','','••••••','inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" required')}${field('New PIN','newPin','password','','••••••','inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" required')}`,'Change PIN')); break;
    case 'data-reset': if(confirm('Permanently erase ALL LIFE OS data from this browser? Export a backup first.')){if(confirm('Final confirmation: this cannot be undone. Erase now?')){await db.eraseAll();state.journalVault.lock();state.journalUnlocked=false;state.journalEntries=[];state.journalExists=false;await loadRecords();await render();toast('Local LIFE OS data erased.');}} break;
    case 'search-result': state.tab=target.dataset.tab || 'home'; await render(); break;
  }
}

function exportInsights() {
  const periods = state.insightPeriod;
  const data=calculateInsights(state.records,periods,new Date());
  const rows=[['Metric','Value'],['Period',periods],['Start',data.start.toISOString()],['End',data.end.toISOString()],['Focus active seconds',data.focusSeconds],['Focus sessions',data.focusSessions],['Tasks completed',data.tasksCompleted],['Tasks created',data.tasksCreated],['Habit completions',data.habitCompletedCount],['Habit opportunities logged',data.habitDueCount],['Learning minutes',data.learningMinutes],['Expenses',data.expenseTotal],['Check-ins',data.checkinCount]];
  const csv=rows.map(r=>r.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\n');
  downloadText(`life-os-insights-${periods}-${localDateKey()}.csv`,csv);toast('Report exported.');
}

// Global user interactions

document.addEventListener('submit', async event => {
  const form=event.target.closest('form[data-form]'); if(!form)return;
  event.preventDefault();
  try {
    if(form.dataset.form==='learning-log') { const data=Object.fromEntries(new FormData(form)); await logLearning(data.learningItemId,data.minutes); closeModal(); await render(); toast('Learning time logged.'); return; }
    await handleForm(form);
  } catch(error) { toast(error?.message || 'Something went wrong. Your changes were not confirmed.', 'error'); }
});

document.addEventListener('click', async event => {
  const target=event.target.closest('[data-action]'); if(!target)return;
  if(target.dataset.action==='restore-open' || target.dataset.action==='journal-recovery-open') { /* regular handler */ }
  try { await handleAction(target.dataset.action,target); }
  catch(error) { toast(error?.message || 'Action could not be completed.', 'error'); }
});

document.addEventListener('change', async event => {
  const target=event.target;
  if(target.matches('input[name="widget"]')) {
    const key=target.value;
    state.settings.hiddenWidgets=target.checked?state.settings.hiddenWidgets.filter(x=>x!==key):[...state.settings.hiddenWidgets,key];
    await saveSettings();
  }
  if(target.matches('select[name="theme"]')) {state.settings.theme=target.value;await saveSettings();await render();}
  if(target.matches('select[name="accent"]')) {state.settings.accent=target.value;await saveSettings();await render();}
});

document.addEventListener('input', event => {
  if(event.target.id==='global-search'){state.searchQuery=event.target.value;renderSearchResults();}
});

let hideSince = null;
document.addEventListener('visibilitychange', () => {
  if(document.hidden) hideSince=Date.now();
  else if(state.journalUnlocked && hideSince && Date.now()-hideSince>5*60*1000) lockJournal();
});
['pointerdown','keydown','touchstart'].forEach(name=>document.addEventListener(name,()=>{state.lastActivity=Date.now();},{passive:true}));

async function startApp() {
  renderToastContainer();
  $('#app').innerHTML='<div class="startup"><div class="brand-mark large"><svg viewBox="0 0 48 28"><path d="M2 14C9 2 17 2 24 14s15 12 22 0C39 2 31 2 24 14S9 26 2 14Z" fill="none" stroke="#16a394" stroke-width="3.2" stroke-linecap="round"/></svg></div><strong>LIFE OS</strong><span>Your Life. Your World.</span><div class="startup-line"></div></div>';
  await db.open();
  await loadRecords();
  state.lastBackupDate=await readMeta('lastBackupDate',null);
  const prior=await readMeta('currentPerspective',null);
  state.currentPerspective=makeDailyPerspective(PERSPECTIVES,prior?.item?.id||'');
  await writeMeta('currentPerspective',{item:state.currentPerspective,shownAt:new Date().toISOString()});
  const vaultMeta=await state.journalVault.exists(); state.journalExists=vaultMeta;
  await requestPersistentStorage();
  await render();
  if('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(()=>{});
  state.timerInterval=setInterval(timerTick,1000);
  state.lockInterval=setInterval(()=>{if(state.journalUnlocked && Date.now()-state.lastActivity>5*60*1000){lockJournal();toast('Journal locked after inactivity.');}},15000);
  // Persist browser capability information, without relying on it for data safety.
  window.addEventListener('online',()=>toast('You are online.'));
  window.addEventListener('offline',()=>toast('Offline mode: local features remain available.','warning'));
}

startApp().catch(error=>{
  const root=$('#app'); if(root)root.innerHTML=`<div class="startup startup-error"><strong>LIFE OS could not open its local database.</strong><p>${escapeHTML(error.message || 'Unknown storage error')}</p><p>Your existing browser data has not been intentionally erased. Try closing other LIFE OS tabs and reopening.</p></div>`;
});
