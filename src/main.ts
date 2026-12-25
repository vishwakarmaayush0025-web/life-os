import './styles.css';
import { allRecords, deleteRecord, listRecords, newRecord, saveRecord, type StoredRecord } from './lib/db';

type Tab = 'Home' | 'Growth' | 'Focus' | 'Goals' | 'Journal' | 'Insights';
type Task = StoredRecord & { type: 'task'; title: string; done: boolean };
type Goal = StoredRecord & { type: 'goal'; title: string; detail: string; targetDate?: string; done: boolean };
type Learning = StoredRecord & { type: 'learning'; title: string; category: string; note: string; progress: number };
type FocusSession = StoredRecord & { type: 'focus'; label: string; minutes: number; completedAt: string; mode: string };
type JournalEntry = StoredRecord & { type: 'journal-entry'; iv: string; cipher: string; title: string; date: string };
type JournalMeta = StoredRecord & { type: 'journal-meta'; salt: string; checkIv: string; checkCipher: string };

const tabs: { name: Tab; icon: string }[] = [
  { name: 'Home', icon: '⌂' }, { name: 'Growth', icon: '✧' }, { name: 'Focus', icon: '◷' },
  { name: 'Goals', icon: '◎' }, { name: 'Journal', icon: '▤' }, { name: 'Insights', icon: '⌁' }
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
const app = document.querySelector<HTMLDivElement>('#app')!;
let activeTab: Tab = 'Home';
let theme: 'dark' | 'light' = (localStorage.getItem('life-os-theme') as 'dark' | 'light') || 'dark';
let focusDuration = 25;
let focusRemaining = 25 * 60;
let focusRunning = false;
let focusStartedAt = 0;
let focusEndAt = 0;
let focusTimer: number | undefined;
let focusMode = 'Pomodoro';
let journalKey: CryptoKey | null = null;
let journalUnlocked = false;
let journalEntriesCache: JournalEntry[] = [];

const $ = <T extends Element>(selector: string, root: ParentNode = app) => root.querySelector<T>(selector);
const $$ = <T extends Element>(selector: string, root: ParentNode = app) => [...root.querySelectorAll<T>(selector)];
function esc(value: unknown): string { return String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]!)); }
function dateLabel(date = new Date()): string { return new Intl.DateTimeFormat(undefined, { weekday:'long', day:'numeric', month:'long', year:'numeric' }).format(date); }
function greeting(): string { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function todayKey(): string { return new Date().toISOString().slice(0,10); }
function todayCount<T extends StoredRecord>(records: T[]): T[] { return records.filter(r => r.createdAt.slice(0,10) === todayKey()); }
function toast(message: string): void { const node = $('#toast'); if (!node) return; node.textContent = message; node.classList.add('show'); window.setTimeout(() => node.classList.remove('show'), 2300); }
function shell(content: string): void {
  app.innerHTML = `<div class="app-shell"><header class="topbar"><a class="brand" href="#" aria-label="LIFE OS home"><span class="brand-mark">∞</span><span><strong>LIFE OS</strong><small>Your Life. Your World.</small></span></a><button class="icon-button" id="theme-toggle" aria-label="Toggle theme">${theme === 'dark' ? '☼' : '☾'}</button></header><main class="main-content">${content}</main><nav class="bottom-nav" aria-label="Main navigation">${tabs.map(t => `<button class="nav-item ${activeTab === t.name ? 'active' : ''}" data-tab="${t.name}" ${activeTab === t.name ? 'aria-current="page"' : ''}><span class="nav-icon">${t.icon}</span><span>${t.name}</span></button>`).join('')}</nav><div class="toast" id="toast" role="status" aria-live="polite"></div></div>`;
  $$<HTMLButtonElement>('[data-tab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.tab as Tab; void render(); }));
  $('#theme-toggle')?.addEventListener('click', () => { theme = theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('life-os-theme', theme); document.documentElement.dataset.theme = theme; void render(); });
  $('.brand')?.addEventListener('click', e => { e.preventDefault(); activeTab = 'Home'; void render(); });
}
function pageHead(eyebrow: string, title: string, desc: string): string { return `<section class="page-heading"><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p class="muted">${desc}</p></section>`; }
function empty(text: string): string { return `<p class="muted empty-note">${text}</p>`; }

async function homeView(): Promise<string> {
  const [tasks, goals, sessions, learning] = await Promise.all([listRecords<Task>('task'), listRecords<Goal>('goal'), listRecords<FocusSession>('focus'), listRecords<Learning>('learning')]);
  const open = tasks.filter(t => !t.done), done = tasks.filter(t => t.done), mins = sessions.filter(s => s.completedAt.slice(0,10) === todayKey()).reduce((n,s) => n+s.minutes,0);
  const pct = tasks.length ? Math.round(done.length / tasks.length * 100) : 0;
  return `<section class="welcome"><p class="eyebrow">${dateLabel().toUpperCase()}</p><h1>${greeting()}.<br>Make today <span>count.</span></h1><p class="muted">A little direction can change the shape of a day.</p></section>
  <section class="quote-card"><span class="eyebrow">TODAY'S PERSPECTIVE</span><p class="quote">“${perspectives[Math.floor(Date.now()/86400000)%perspectives.length]}”</p><span class="quote-author">LIFE OS</span></section>
  <section class="stats-grid"><article class="stat-card"><span class="muted">Open tasks</span><strong>${open.length}</strong><small>Ready for your attention</small></article><article class="stat-card"><span class="muted">Active goals</span><strong>${goals.filter(g=>!g.done).length}</strong><small>Your bigger picture</small></article><article class="stat-card"><span class="muted">Focus today</span><strong>${mins}m</strong><small>Completed focus sessions</small></article><article class="stat-card"><span class="muted">Task progress</span><strong>${pct}%</strong><small>${done.length} of ${tasks.length} completed</small></article></section>
  <section class="panel"><div class="section-heading"><div><p class="eyebrow">QUICK CAPTURE</p><h2>Clear your head.</h2></div></div><form id="quick-task" class="inline-form"><input name="title" maxlength="120" placeholder="What's one thing to move forward?" required><button class="primary-button">Add task</button></form></section>
  <section class="panel"><div class="section-heading"><div><p class="eyebrow">NEXT ACTIONS</p><h2>What matters today</h2></div><button class="text-button" data-go="Goals">All tasks</button></div>${open.length ? `<ul class="task-list">${open.slice(0,5).map(t=>`<li><button class="check-button" data-task="${esc(t.id)}">○</button><span>${esc(t.title)}</span></li>`).join('')}</ul>` : empty('Nothing waiting here. Add a task when something deserves your attention.')}</section>
  <section class="panel"><div class="section-heading"><div><p class="eyebrow">LEARNING</p><h2>Keep growing</h2></div><button class="text-button" data-go="Growth">Open Growth</button></div>${learning.length ? `<p class="muted">${learning.length} learning track(s) · ${Math.round(learning.reduce((a,x)=>a+x.progress,0)/learning.length)}% average progress</p>` : empty('Add a learning track in Growth to begin.')}</section>`;
}
async function goalsView(): Promise<string> {
  const [tasks, goals] = await Promise.all([listRecords<Task>('task'), listRecords<Goal>('goal')]); const open=tasks.filter(t=>!t.done), done=tasks.filter(t=>t.done);
  return `${pageHead('PLAN · ACT · COMPLETE','Goals & tasks','Turn bigger intentions into manageable next actions.')}
  <section class="panel"><h2>Create a goal</h2><form id="goal-form" class="stack-form"><input name="title" maxlength="100" placeholder="What are you working towards?" required><input name="detail" maxlength="220" placeholder="Why does it matter? (optional)"><input name="targetDate" type="date" aria-label="Target date"><button class="primary-button">Save goal</button></form></section>
  <section class="panel"><h2>Active goals · ${goals.filter(g=>!g.done).length}</h2>${goals.filter(g=>!g.done).length?`<ul class="record-list">${goals.filter(g=>!g.done).map(g=>`<li><div class="record-main"><strong>${esc(g.title)}</strong><small>${esc(g.detail||'No description')}${g.targetDate?` · Target ${esc(g.targetDate)}`:''}</small></div><button class="small-button" data-goal-done="${esc(g.id)}">Complete</button><button class="delete-button" data-delete="${esc(g.id)}">×</button></li>`).join('')}</ul>`:empty('Your next meaningful goal can start here.')}</section>
  <section class="panel"><h2>Add a task</h2><form id="task-form" class="inline-form"><input name="title" maxlength="120" placeholder="What needs doing?" required><button class="primary-button">Add task</button></form></section>
  <section class="panel"><h2>To do · ${open.length}</h2>${open.length?`<ul class="task-list">${open.map(t=>`<li><button class="check-button" data-task="${esc(t.id)}">○</button><span>${esc(t.title)}</span><button class="delete-button" data-delete="${esc(t.id)}">×</button></li>`).join('')}</ul>`:empty('No open tasks.')}</section>
  <section class="panel"><h2>Completed · ${done.length}</h2>${done.length?`<ul class="task-list">${done.map(t=>`<li class="completed"><button class="check-button" data-task="${esc(t.id)}">✓</button><span>${esc(t.title)}</span><button class="delete-button" data-delete="${esc(t.id)}">×</button></li>`).join('')}</ul>`:empty('Completed tasks will appear here.')}</section>`;
}
const categories = ['School','Undergrad','Postgrad','Exams','Skills Academy','Knowledge Library','Mind & Brain'];
async function growthView(): Promise<string> {
  const items=await listRecords<Learning>('learning');
  return `${pageHead('LEARN · EXPLORE · UNDERSTAND','Grow with intention','Build a personal learning map across education, skills and ideas.')}
  <section class="panel"><h2>Add a learning track</h2><form id="learning-form" class="stack-form"><input name="title" maxlength="100" placeholder="e.g. Calculus, Python, Cognitive Psychology" required><select name="category">${categories.map(c=>`<option>${c}</option>`).join('')}</select><input name="note" maxlength="220" placeholder="What do you want to learn? (optional)"><button class="primary-button">Add to Growth</button></form></section>
  <section class="panel"><div class="section-heading"><h2>Your learning tracks</h2><span class="muted">${items.length} saved</span></div>${items.length?`<div class="learning-list">${items.map(x=>`<article class="learning-card"><div class="section-heading"><div><span class="eyebrow">${esc(x.category)}</span><h3>${esc(x.title)}</h3></div><strong>${x.progress}%</strong></div><div class="progress-track"><span style="width:${Math.max(0,Math.min(100,x.progress))}%"></span></div><p class="muted">${esc(x.note||'Keep moving forward one session at a time.')}</p><div class="row-actions"><button class="small-button" data-progress="${esc(x.id)}" data-value="${Math.min(100,x.progress+10)}">+10%</button><button class="small-button secondary" data-progress="${esc(x.id)}" data-value="0">Reset</button><button class="delete-button" data-delete="${esc(x.id)}">×</button></div></article>`).join('')}</div>`:empty('Your learning library is empty. Add your first subject or skill above.')}</section>
  <section class="feature-grid">${categories.map((c,i)=>`<article class="feature-card"><span class="feature-number">0${i+1}</span><h2>${c}</h2><p class="muted">Organise learning and track progress in this area.</p></article>`).join('')}</section>`;
}
function timeText(seconds: number): string { const s=Math.max(0,seconds); return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`; }
async function focusView(): Promise<string> {
  const sessions=await listRecords<FocusSession>('focus'); const today=sessions.filter(s=>s.completedAt.slice(0,10)===todayKey()); const total=today.reduce((a,s)=>a+s.minutes,0);
  return `${pageHead('FOCUS · PRACTICE · REVIEW','Protect your attention','A practical timer, a deliberate session and a record of the work you finish.')}
  <section class="panel focus-panel"><p class="eyebrow">${esc(focusMode.toUpperCase())} SESSION</p><div class="timer" id="timer-display">${timeText(focusRemaining)}</div><p class="muted" id="timer-status">${focusRunning?'In progress':'Ready when you are.'}</p><div class="timer-controls"><button class="primary-button" id="timer-start">${focusRunning?'Pause':focusRemaining===focusDuration*60?'Start':'Resume'}</button><button class="small-button secondary" id="timer-reset">Reset</button></div></section>
  <section class="panel"><h2>Choose a session</h2><div class="preset-row"><button class="preset ${focusMode==='Pomodoro'?'selected':''}" data-preset="25" data-mode="Pomodoro">Pomodoro <small>25 min</small></button><button class="preset ${focusMode==='Short focus'?'selected':''}" data-preset="45" data-mode="Short focus">Deep work <small>45 min</small></button><button class="preset ${focusMode==='Long focus'?'selected':''}" data-preset="60" data-mode="Long focus">Long focus <small>60 min</small></button></div><form id="custom-focus" class="inline-form custom-form"><input name="minutes" type="number" min="1" max="180" placeholder="Custom minutes" required><button class="primary-button">Set timer</button></form><p class="muted">Break reminder: after a session, step away from the screen and take a short break.</p></section>
  <section class="stats-grid"><article class="stat-card"><span class="muted">Today</span><strong>${total}m</strong><small>Completed focus time</small></article><article class="stat-card"><span class="muted">Sessions</span><strong>${today.length}</strong><small>Finished today</small></article></section>
  <section class="panel"><h2>Recent sessions</h2>${sessions.length?`<ul class="record-list">${sessions.slice(0,10).map(s=>`<li><div class="record-main"><strong>${esc(s.label)}</strong><small>${esc(s.mode)} · ${new Date(s.completedAt).toLocaleString()}</small></div><strong>${s.minutes} min</strong></li>`).join('')}</ul>`:empty('Completed sessions will be saved here on this device.')}</section>
  <section class="panel"><h2>Focus Shield</h2><p class="muted">The web app can run a timer and help you structure sessions. It cannot block other Android apps or notifications. That requires a separate native Android companion.</p></section>`;
}
function stopFocus(): void { focusRunning=false; if(focusTimer) window.clearInterval(focusTimer); focusTimer=undefined; }
function startFocus(): void {
  if(focusRunning){ focusRemaining=Math.max(0,Math.ceil((focusEndAt-Date.now())/1000)); stopFocus(); void render(); return; }
  focusRunning=true; focusStartedAt=Date.now(); focusEndAt=Date.now()+focusRemaining*1000;
  focusTimer=window.setInterval(async()=>{
    focusRemaining=Math.max(0,Math.ceil((focusEndAt-Date.now())/1000));
    const display=$('#timer-display'); if(display) display.textContent=timeText(focusRemaining);
    const status=$('#timer-status'); if(status) status.textContent='In progress — keep your attention on one thing.';
    if(focusRemaining<=0){ stopFocus(); const rec=newRecord({type:'focus',label:`${focusMode} session`,minutes:focusDuration,completedAt:new Date().toISOString(),mode:focusMode}) as FocusSession; await saveRecord(rec); focusRemaining=focusDuration*60; toast('Session completed and saved. Take a short break.'); await render(); }
  },250);
  const btn=$('#timer-start'); if(btn) btn.textContent='Pause'; const status=$('#timer-status'); if(status) status.textContent='In progress — keep your attention on one thing.';
}
function b64(bytes: Uint8Array): string { let s=''; bytes.forEach(b=>s+=String.fromCharCode(b)); return btoa(s); }
function unb64(value: string): Uint8Array { return Uint8Array.from(atob(value),c=>c.charCodeAt(0)); }
async function deriveJournalKey(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function encryptText(text: string, key: CryptoKey): Promise<{iv:string,cipher:string}> {
  const iv=crypto.getRandomValues(new Uint8Array(12)); const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(text));
  return {iv:b64(iv),cipher:b64(new Uint8Array(data))};
}
async function decryptText(iv: string,cipher: string,key: CryptoKey): Promise<string> {
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv),tagLength:128},key,unb64(cipher)); return new TextDecoder().decode(data);
}
async function journalView(): Promise<string> {
  const meta=(await listRecords<JournalMeta>('journal-meta'))[0];
  if(!journalUnlocked || !journalKey){
    return `${pageHead('PRIVATE · PERSONAL · YOURS','A space to reflect','Journal entries are encrypted locally in this browser.')}
    <section class="panel"><h2>${meta?'Unlock your journal':'Create your journal PIN'}</h2><form id="journal-unlock" class="stack-form"><input name="pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" minlength="6" placeholder="Six-digit PIN" autocomplete="off" required><button class="primary-button">${meta?'Unlock':'Create encrypted journal'}</button></form><p class="muted security-note">Important: A six-digit PIN has a limited number of combinations. Encryption here protects stored entries from casual access, but it is not a substitute for a strong passphrase or a professionally audited vault. If you forget the PIN, entries cannot be recovered. Clearing browser data can permanently erase them.</p></section>`;
  }
  const entries=journalEntriesCache;
  return `${pageHead('PRIVATE · PERSONAL · YOURS','Your journal','Write privately. Entries are encrypted before being saved to this device.')}
  <section class="panel"><div class="section-heading"><h2>New entry</h2><button class="text-button" id="journal-lock">Lock journal</button></div><form id="journal-form" class="stack-form"><input name="title" maxlength="100" placeholder="Entry title" required><textarea name="body" rows="6" maxlength="12000" placeholder="Write what is on your mind..." required></textarea><button class="primary-button">Encrypt & save entry</button></form></section>
  <section class="panel"><h2>Past entries · ${entries.length}</h2>${entries.length?`<div class="journal-list">${entries.map(e=>`<article class="journal-card"><div class="section-heading"><div><strong>${esc(e.title)}</strong><small>${new Date(e.date).toLocaleString()}</small></div><button class="delete-button" data-journal-delete="${esc(e.id)}">×</button></div><p>${esc((e as any).preview||'Encrypted entry')}</p><button class="text-button" data-journal-open="${esc(e.id)}">Open entry</button></article>`).join('')}</div>`:empty('Your first reflection can start whenever you are ready.')}</section>`;
}
async function loadJournalEntries(): Promise<void> { journalEntriesCache=await listRecords<JournalEntry>('journal-entry'); for(const e of journalEntriesCache){ try { const body=await decryptText(e.iv,e.cipher,journalKey!); (e as any).preview=body.slice(0,150); } catch { (e as any).preview='Unable to decrypt this entry'; } } }
async function insightsView(): Promise<string> {
  const [tasks,goals,sessions,learning,journals]=await Promise.all([listRecords<Task>('task'),listRecords<Goal>('goal'),listRecords<FocusSession>('focus'),listRecords<Learning>('learning'),listRecords<JournalEntry>('journal-entry')]);
  const completed=tasks.filter(t=>t.done).length, mins=sessions.reduce((a,s)=>a+s.minutes,0), today=sessions.filter(s=>s.completedAt.slice(0,10)===todayKey()).reduce((a,s)=>a+s.minutes,0), avg=learning.length?Math.round(learning.reduce((a,x)=>a+x.progress,0)/learning.length):0;
  const pct=tasks.length?Math.round(completed/tasks.length*100):0;
  const bars=[0,1,2,3,4,5,6].map(offset=>{const d=new Date();d.setDate(d.getDate()-6+offset);const k=d.toISOString().slice(0,10);const m=sessions.filter(s=>s.completedAt.slice(0,10)===k).reduce((a,s)=>a+s.minutes,0);return {day:d.toLocaleDateString(undefined,{weekday:'short'}),m};}); const max=Math.max(30,...bars.map(b=>b.m));
  return `${pageHead('OBSERVE · UNDERSTAND · ADJUST','Your insights','A factual view of activity recorded in LIFE OS on this device.')}
  <section class="stats-grid"><article class="stat-card"><span class="muted">Tasks completed</span><strong>${completed}</strong><small>Of ${tasks.length} recorded</small></article><article class="stat-card"><span class="muted">Focus time</span><strong>${mins}m</strong><small>All saved sessions</small></article><article class="stat-card"><span class="muted">Focus today</span><strong>${today}m</strong><small>Completed today</small></article><article class="stat-card"><span class="muted">Learning progress</span><strong>${avg}%</strong><small>Average across tracks</small></article></section>
  <section class="panel"><h2>Focus · last 7 days</h2><div class="bar-chart">${bars.map(b=>`<div class="bar-column"><strong>${b.m?`${b.m}m`:''}</strong><div class="bar-track"><span style="height:${Math.max(b.m?5:0,b.m/max*100)}%"></span></div><small>${b.day}</small></div>`).join('')}</div></section>
  <section class="panel"><h2>Activity summary</h2><ul class="insight-list"><li><span>Task completion</span><strong>${pct}%</strong></li><li><span>Active goals</span><strong>${goals.filter(g=>!g.done).length}</strong></li><li><span>Learning tracks</span><strong>${learning.length}</strong></li><li><span>Journal entries</span><strong>${journals.length}</strong></li></ul><p class="muted">These reports describe recorded app activity. They do not measure your worth, ability or overall productivity.</p></section>
  <section class="panel"><div class="section-heading"><h2>Backup & restore</h2><button class="small-button" id="export-data">Export backup</button></div><p class="muted">Export a local JSON backup regularly. Journal entries remain encrypted in the backup. Keep the file somewhere private and remember your journal PIN.</p><label class="file-label">Restore from backup<input id="import-data" type="file" accept="application/json,.json"></label><p class="muted" id="backup-status">Monthly backup reminder: ${localStorage.getItem('life-os-last-backup')?`last exported ${new Date(localStorage.getItem('life-os-last-backup')!).toLocaleDateString()}`:'no backup recorded yet'}.</p></section>`;
}

async function render(): Promise<void> {
  let content='';
  if(activeTab==='Home') content=await homeView();
  if(activeTab==='Growth') content=await growthView();
  if(activeTab==='Focus') content=await focusView();
  if(activeTab==='Goals') content=await goalsView();
  if(activeTab==='Journal') content=await journalView();
  if(activeTab==='Insights') content=await insightsView();
  shell(content);
  $$<HTMLFormElement>('form').forEach(form=>form.addEventListener('submit',async (e: SubmitEvent)=>{
    e.preventDefault(); const fd=new FormData(form);
    if(form.id==='quick-task'||form.id==='task-form'){const title=String(fd.get('title')||'').trim();if(title){await saveRecord(newRecord({type:'task',title,done:false}) as Task);await render();toast('Task saved on this device.');}}
    if(form.id==='goal-form'){const title=String(fd.get('title')||'').trim();if(title){await saveRecord(newRecord({type:'goal',title,detail:String(fd.get('detail')||''),targetDate:String(fd.get('targetDate')||''),done:false}) as Goal);await render();toast('Goal saved.');}}
    if(form.id==='learning-form'){const title=String(fd.get('title')||'').trim();if(title){await saveRecord(newRecord({type:'learning',title,category:String(fd.get('category')),note:String(fd.get('note')||''),progress:0}) as Learning);await render();toast('Learning track added.');}}
    if(form.id==='custom-focus'){const mins=Math.max(1,Math.min(180,Number(fd.get('minutes'))||25));stopFocus();focusDuration=mins;focusRemaining=mins*60;focusMode='Custom';await render();toast(`Custom ${mins}-minute timer set.`);}
    if(form.id==='journal-unlock'){
      const pin=String(fd.get('pin')||''); if(!/^\d{6}$/.test(pin)){toast('Enter exactly six digits.');return;}
      const lockUntil=Number(localStorage.getItem('life-os-journal-lock')||0);if(Date.now()<lockUntil){toast('Too many attempts. Try again later.');return;}
      const meta=(await listRecords<JournalMeta>('journal-meta'))[0];
      if(!meta){const salt=crypto.getRandomValues(new Uint8Array(16));journalKey=await deriveJournalKey(pin,salt);const check=await encryptText('LIFE OS JOURNAL CHECK',journalKey);await saveRecord(newRecord({type:'journal-meta',salt:b64(salt),checkIv:check.iv,checkCipher:check.cipher}) as JournalMeta);journalUnlocked=true;toast('Encrypted journal created.');}
      else {try{const key=await deriveJournalKey(pin,unb64(meta.salt));const check=await decryptText(meta.checkIv,meta.checkCipher,key);if(check!=='LIFE OS JOURNAL CHECK')throw new Error('wrong pin');journalKey=key;journalUnlocked=true;localStorage.removeItem('life-os-journal-attempts');localStorage.removeItem('life-os-journal-lock');await loadJournalEntries();}catch{const n=Number(localStorage.getItem('life-os-journal-attempts')||0)+1;localStorage.setItem('life-os-journal-attempts',String(n));if(n>=5){localStorage.setItem('life-os-journal-lock',String(Date.now()+5*60*1000));localStorage.setItem('life-os-journal-attempts','0');}toast('Incorrect PIN.');}}
      if(journalUnlocked){await loadJournalEntries();await render();}
    }
    if(form.id==='journal-form'&&journalKey){const title=String(fd.get('title')||'').trim(),body=String(fd.get('body')||'').trim();if(title&&body){const encrypted=await encryptText(body,journalKey);await saveRecord(newRecord({type:'journal-entry',title,date:new Date().toISOString(),...encrypted}) as JournalEntry);await loadJournalEntries();await render();toast('Entry encrypted and saved on this device.');}}
  }));
  $$<HTMLButtonElement>('[data-task]').forEach(b=>b.addEventListener('click',async()=>{const all=await listRecords<Task>('task');const t=all.find(x=>x.id===b.dataset.task);if(t){await saveRecord({...t,done:!t.done,updatedAt:new Date().toISOString()});await render();}}));
  $$<HTMLButtonElement>('[data-delete]').forEach(b=>b.addEventListener('click',async()=>{await deleteRecord(b.dataset.delete!);await render();toast('Item deleted.');}));
  $$<HTMLButtonElement>('[data-goal-done]').forEach(b=>b.addEventListener('click',async()=>{const gs=await listRecords<Goal>('goal');const g=gs.find(x=>x.id===b.dataset.goalDone);if(g){await saveRecord({...g,done:true,updatedAt:new Date().toISOString()});await render();toast('Goal completed.');}}));
  $$<HTMLButtonElement>('[data-progress]').forEach(b=>b.addEventListener('click',async()=>{const items=await listRecords<Learning>('learning');const x=items.find(i=>i.id===b.dataset.progress);if(x){await saveRecord({...x,progress:Number(b.dataset.value),updatedAt:new Date().toISOString()});await render();}}));
  $$<HTMLButtonElement>('[data-go]').forEach(b=>b.addEventListener('click',()=>{activeTab=b.dataset.go as Tab;void render();}));
  $$<HTMLButtonElement>('[data-preset]').forEach(b=>b.addEventListener('click',()=>{stopFocus();focusDuration=Number(b.dataset.preset);focusRemaining=focusDuration*60;focusMode=b.dataset.mode||'Focus';void render();}));
  $('#timer-start')?.addEventListener('click',()=>startFocus());
  $('#timer-reset')?.addEventListener('click',()=>{stopFocus();focusRemaining=focusDuration*60;void render();});
  $('#journal-lock')?.addEventListener('click',()=>{journalKey=null;journalUnlocked=false;journalEntriesCache=[];void render();toast('Journal locked.');});
  $$<HTMLButtonElement>('[data-journal-delete]').forEach(b=>b.addEventListener('click',async()=>{await deleteRecord(b.dataset.journalDelete!);await loadJournalEntries();await render();}));
  $$<HTMLButtonElement>('[data-journal-open]').forEach(b=>b.addEventListener('click',async()=>{const e=journalEntriesCache.find(x=>x.id===b.dataset.journalOpen);if(e&&journalKey){try{const body=await decryptText(e.iv,e.cipher,journalKey);const dialog=document.createElement('dialog');dialog.className='entry-dialog';dialog.innerHTML=`<form method="dialog"><button class="dialog-close">Close</button></form><h2>${esc(e.title)}</h2><p class="muted">${new Date(e.date).toLocaleString()}</p><pre>${esc(body)}</pre>`;document.body.append(dialog);dialog.showModal();dialog.addEventListener('close',()=>dialog.remove());}catch{toast('Could not decrypt this entry.');}}}));
  $('#export-data')?.addEventListener('click',async()=>{const data={app:'LIFE OS',version:1,exportedAt:new Date().toISOString(),records:await allRecords()};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`life-os-backup-${todayKey()}.json`;a.click();URL.revokeObjectURL(url);localStorage.setItem('life-os-last-backup',new Date().toISOString());const status=$('#backup-status');if(status)status.textContent=`Backup exported ${new Date().toLocaleString()}. Store it privately.`;toast('Backup exported.');});
  $('#import-data')?.addEventListener('change',async e=>{const file=(e.target as HTMLInputElement).files?.[0];if(!file)return;try{const parsed=JSON.parse(await file.text());if(parsed.app!=='LIFE OS'||!Array.isArray(parsed.records))throw new Error('Invalid backup');for(const r of parsed.records){if(r&&typeof r.id==='string'&&typeof r.type==='string')await saveRecord(r as StoredRecord);}toast('Backup restored.');await render();}catch{toast('That backup file is not valid.');}});
}

if('serviceWorker' in navigator && location.protocol.startsWith('http')) window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>console.warn('Service worker registration failed.')));
void render().catch(error=>{console.error(error);app.innerHTML='<main class="fatal"><h1>LIFE OS could not start</h1><p>Refresh the page. Your locally saved data has not intentionally been cleared.</p></main>';});
