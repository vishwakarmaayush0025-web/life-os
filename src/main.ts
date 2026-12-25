import './styles.css';
import { deleteRecord, listRecords, newRecord, saveRecord, type StoredRecord } from './lib/db';

type Tab = 'Home' | 'Growth' | 'Focus' | 'Goals' | 'Journal' | 'Insights';
type Task = StoredRecord & { type: 'task'; title: string; done: boolean };
type Goal = StoredRecord & { type: 'goal'; title: string; detail: string };

const tabs: { name: Tab; icon: string }[] = [
  { name: 'Home', icon: '⌂' }, { name: 'Growth', icon: '✧' },
  { name: 'Focus', icon: '◷' }, { name: 'Goals', icon: '◎' },
  { name: 'Journal', icon: '▤' }, { name: 'Insights', icon: '⌁' }
];

const perspectives = [
  'You do not need to solve your whole life today. Just take the next honest step.',
  'Consistency is built by returning, not by never missing a day.',
  'Make room for deep work, but do not forget to experience the life around it.',
  'A useful plan makes action easier. It does not need to predict everything.',
  'Progress is easier to sustain when your goals leave room for being human.',
  'Pay attention to what you repeatedly give your time to. It shapes your days.',
  'Start smaller than your ambition. Then give the small start your full attention.'
];

let activeTab: Tab = 'Home';
let theme: 'dark' | 'light' = (localStorage.getItem('life-os-theme') as 'dark' | 'light') || 'dark';

const app = document.querySelector<HTMLDivElement>('#app')!;
document.documentElement.dataset.theme = theme;

function escapeHTML(value: string): string {
  return value.replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]!);
}

function todayLabel(): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(new Date());
}

function greeting(): string {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

function dailyPerspective(): string {
  const day = Math.floor(Date.now() / 86_400_000);
  return perspectives[((day % perspectives.length) + perspectives.length) % perspectives.length];
}

function shell(content: string): void {
  app.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <a class="brand" href="#" aria-label="LIFE OS home">
          <span class="brand-mark" aria-hidden="true">∞</span>
          <span><strong>LIFE OS</strong><small>Your Life. Your World.</small></span>
        </a>
        <button class="icon-button" id="theme-toggle" aria-label="Toggle theme">${theme === 'dark' ? '☼' : '☾'}</button>
      </header>
      <main class="main-content">${content}</main>
      <nav class="bottom-nav" aria-label="Main navigation">
        ${tabs.map(tab => `<button class="nav-item ${activeTab === tab.name ? 'active' : ''}" data-tab="${tab.name}" ${activeTab === tab.name ? 'aria-current="page"' : ''}><span class="nav-icon">${tab.icon}</span><span>${tab.name}</span></button>`).join('')}
      </nav>
      <div class="toast" id="toast" role="status" aria-live="polite"></div>
    </div>`;

  app.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(button => {
    button.addEventListener('click', () => { activeTab = button.dataset.tab as Tab; void render(); });
  });
  app.querySelector('#theme-toggle')?.addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('life-os-theme', theme);
    document.documentElement.dataset.theme = theme;
    void render();
  });
  app.querySelector('.brand')?.addEventListener('click', event => {
    event.preventDefault();
    activeTab = 'Home';
    void render();
  });
}

function toast(message: string): void {
  const node = document.querySelector<HTMLDivElement>('#toast');
  if (!node) return;
  node.textContent = message;
  node.classList.add('show');
  window.setTimeout(() => node.classList.remove('show'), 2200);
}

async function homeView(): Promise<string> {
  const [tasks, goals] = await Promise.all([
    listRecords<Task>('task'),
    listRecords<Goal>('goal')
  ]);
  const openTasks = tasks.filter(task => !task.done);
  const completedTasks = tasks.filter(task => task.done);
  const completion = tasks.length ? Math.round(completedTasks.length / tasks.length * 100) : 0;

  return `
    <section class="welcome">
      <p class="eyebrow">${escapeHTML(todayLabel()).toUpperCase()}</p>
      <h1>${greeting()}.<br />Make today <span>count.</span></h1>
      <p class="muted">A little direction can change the shape of a day.</p>
    </section>
    <section class="quote-card" aria-label="Daily perspective">
      <span class="eyebrow">TODAY'S PERSPECTIVE</span>
      <p class="quote">“${escapeHTML(dailyPerspective())}”</p>
      <span class="quote-author">LIFE OS</span>
    </section>
    <section class="stats-grid" aria-label="Your overview">
      <article class="stat-card"><span class="muted">Open tasks</span><strong>${openTasks.length}</strong><small>Ready for your attention</small></article>
      <article class="stat-card"><span class="muted">Goals saved</span><strong>${goals.length}</strong><small>Your bigger picture</small></article>
      <article class="stat-card"><span class="muted">Completed</span><strong>${completedTasks.length}</strong><small>Tasks you've finished</small></article>
      <article class="stat-card"><span class="muted">Task progress</span><strong>${completion}%</strong><small>${tasks.length ? `${completedTasks.length} of ${tasks.length} completed` : 'Your progress starts here'}</small></article>
    </section>
    <section class="panel">
      <div class="section-heading"><div><p class="eyebrow">QUICK CAPTURE</p><h2>Clear your head.</h2></div></div>
      <form id="quick-task" class="inline-form">
        <input name="title" maxlength="120" placeholder="What's one thing to move forward?" required aria-label="New task" />
        <button class="primary-button" type="submit">Add task</button>
      </form>
    </section>
    <section class="panel">
      <div class="section-heading"><div><p class="eyebrow">NEXT ACTIONS</p><h2>What matters today</h2></div><button class="text-button" data-go="Goals" type="button">All tasks</button></div>
      ${openTasks.length ? `<ul class="task-list">${openTasks.slice(0, 5).map(task => `<li><button class="check-button" data-complete="${escapeHTML(task.id)}" aria-label="Complete ${escapeHTML(task.title)}">○</button><span>${escapeHTML(task.title)}</span></li>`).join('')}</ul>${openTasks.length > 5 ? `<p class="muted empty-note">${openTasks.length - 5} more task(s) in your list.</p>` : ''}` : `<p class="muted empty-note">Nothing waiting here. Add a task when something deserves your attention.</p>`}
    </section>
    <section class="panel">
      <div class="section-heading"><div><p class="eyebrow">RECENT WINS</p><h2>What you've completed</h2></div></div>
      ${completedTasks.length ? `<ul class="task-list">${completedTasks.slice(-4).reverse().map(task => `<li class="completed"><span class="check-button" aria-hidden="true">✓</span><span>${escapeHTML(task.title)}</span></li>`).join('')}</ul>` : `<p class="muted empty-note">Finished tasks will show up here. Every completed step counts.</p>`}
    </section>`;
}

async function tasksView(): Promise<string> {
  const tasks = await listRecords<Task>('task');
  const openTasks = tasks.filter(task => !task.done);
  const completedTasks = tasks.filter(task => task.done);
  return `
    <section class="page-heading"><p class="eyebrow">MAKE PROGRESS VISIBLE</p><h1>Goals & tasks</h1><p class="muted">Small actions, connected to bigger intentions.</p></section>
    <section class="panel"><h2>Add a task</h2><form id="task-form" class="stack-form"><input name="title" maxlength="120" placeholder="What needs doing?" required/><button class="primary-button" type="submit">Save task</button></form></section>
    <section class="panel"><h2>To do · ${openTasks.length}</h2>
      ${openTasks.length ? `<ul class="task-list">${openTasks.map(task => `<li><button class="check-button" data-complete="${escapeHTML(task.id)}" aria-label="Complete ${escapeHTML(task.title)}">○</button><span>${escapeHTML(task.title)}</span><button class="delete-button" data-delete="${escapeHTML(task.id)}" aria-label="Delete task">×</button></li>`).join('')}</ul>` : `<p class="muted empty-note">No open tasks. Add one when you're ready.</p>`}
    </section>
    <section class="panel"><h2>Completed · ${completedTasks.length}</h2>
      ${completedTasks.length ? `<ul class="task-list">${completedTasks.map(task => `<li class="completed"><button class="check-button" data-complete="${escapeHTML(task.id)}" aria-label="Reopen ${escapeHTML(task.title)}">✓</button><span>${escapeHTML(task.title)}</span><button class="delete-button" data-delete="${escapeHTML(task.id)}" aria-label="Delete task">×</button></li>`).join('')}</ul>` : `<p class="muted empty-note">Completed tasks will be collected here.</p>`}
    </section>`;
}

function genericView(title: string, eyebrow: string, description: string, cards: string[]): string {
  return `<section class="page-heading"><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p class="muted">${description}</p></section>
    <section class="feature-grid">${cards.map((card, index) => `<article class="feature-card"><span class="feature-number">0${index + 1}</span><h2>${card}</h2><p class="muted">${featureDescription(card)}</p></article>`).join('')}</section>`;
}

function featureDescription(name: string): string {
  const descriptions: Record<string, string> = {
    'Education catalogue': 'A category-first home for school, university and examination learning.',
    'Skills Academy': 'Build practical skills through structured learning paths.',
    'Knowledge Library': 'Keep useful concepts, notes and ideas connected.',
    'Mind & Brain': 'Explore evidence-informed knowledge about learning and the mind.',
    'Focus strategies': 'Compare work cycles and choose a method that suits the task.',
    'Focus timer': 'A simple session timer. Session history and analytics are coming next.',
    'Focus Shield': 'The PWA can guide focus inside this app. Cross-app controls need a native Android companion.',
    'Projects': 'Organise multi-step work without losing the small next action.',
    'Habits': 'Flexible schedules with a history that avoids guilt-based streaks.',
    'Milestones': 'Break larger goals into meaningful checkpoints.',
    'Journal security': 'Private journal encryption is not enabled in this starter. Do not enter sensitive or private writing yet.',
    'Daily reflection': 'A future space for optional prompts and thoughtful review.',
    'Productivity reports': 'Reports will use recorded activity only, with transparent calculations.',
    'Learning analytics': 'Track learning progress and review history as those modules are implemented.',
    'Personal intelligence': 'Local observations with explanations, limitations and no diagnosis.'
  };
  return descriptions[name] || 'This area is part of the LIFE OS roadmap.';
}

async function render(): Promise<void> {
  let content = '';
  if (activeTab === 'Home') content = await homeView();
  if (activeTab === 'Growth') content = genericView('Grow with intention', 'LEARN · EXPLORE · UNDERSTAND', 'A place for knowledge, skills and better questions.', ['Education catalogue', 'Skills Academy', 'Knowledge Library', 'Mind & Brain']);
  if (activeTab === 'Focus') content = genericView('Protect your attention', 'FOCUS · PRACTICE · REVIEW', 'Choose a method that fits the work, not the other way around.', ['Focus strategies', 'Focus timer', 'Focus Shield']);
  if (activeTab === 'Goals') content = await tasksView();
  if (activeTab === 'Journal') content = genericView('A space to reflect', 'PRIVATE · PERSONAL · YOURS', 'Journal features are being built with privacy as a requirement.', ['Journal security', 'Daily reflection']);
  if (activeTab === 'Insights') content = genericView('See your patterns', 'OBSERVE · UNDERSTAND · ADJUST', 'Insights will be grounded in what you actually record.', ['Productivity reports', 'Learning analytics', 'Personal intelligence']);

  shell(content);

  app.querySelectorAll<HTMLFormElement>('form').forEach(form => {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const title = String(new FormData(form).get('title') || '').trim();
      if (!title) return;
      await saveRecord(newRecord({ type: 'task', title, done: false }) as Task);
      await render();
      toast('Task saved on this device.');
    });
  });

  app.querySelectorAll<HTMLButtonElement>('[data-complete]').forEach(button => {
    button.addEventListener('click', async () => {
      const id = button.dataset.complete!;
      const tasks = await listRecords<Task>('task');
      const task = tasks.find(item => item.id === id);
      if (!task) return;
      await saveRecord({ ...task, done: !task.done, updatedAt: new Date().toISOString() });
      await render();
      toast(task.done ? 'Task moved back to your list.' : 'Task completed.');
    });
  });

  app.querySelectorAll<HTMLButtonElement>('[data-delete]').forEach(button => {
    button.addEventListener('click', async () => {
      await deleteRecord(button.dataset.delete!);
      await render();
      toast('Task deleted.');
    });
  });

  app.querySelectorAll<HTMLButtonElement>('[data-go]').forEach(button => {
    button.addEventListener('click', () => {
      activeTab = button.dataset.go as Tab;
      void render();
    });
  });
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {
    console.warn('Service worker registration failed; app remains usable online.');
  }));
}

void render().catch(error => {
  console.error(error);
  app.innerHTML = '<main class="fatal"><h1>LIFE OS could not start</h1><p>Try refreshing. Your locally saved data has not intentionally been cleared.</p></main>';
});
