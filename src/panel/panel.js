import { ask, downloadModel, engineState, translate } from '../lib/ai.js';
import { calendarUrl, findEvent, toIcs, validDate, validTime } from '../lib/events.js';
import { scanPhishing } from '../lib/phishing.js';
import { buildPrompt } from '../lib/prompts.js';
import { DEVICE_LANGUAGES, getSettings, LANGUAGES, saveSettings } from '../lib/settings.js';
import { scanInjection, stripInvisible } from '../lib/shield.js';
import { addTask, isQuoted, sortTasks, toTasks } from '../lib/tasks.js';

const $ = (id) => document.getElementById(id);
const KINDS = { i_promised: 'I promised', they_promised: 'They promised', todo: 'To do' };

let thread = null;
let tabId = null;
let settings = null;
let ready = false;
let running = null;

// Email and AI text only ever reaches the page as textContent.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function status(text = '', isError = false) {
  $('status').textContent = text;
  $('status').classList.toggle('error', isError);
}

function updateButtons() {
  const busy = Boolean(running);
  document.querySelectorAll('[data-ai]').forEach((b) => (b.disabled = busy || !thread || !ready));
  document.querySelectorAll('[data-thread]').forEach((b) => (b.disabled = busy || !thread));
}

// Runs one job at a time and drops its result if the user opens another email.
async function run(label, job) {
  if (running) return;
  const controller = new AbortController();
  running = controller;
  updateButtons();
  status(label);
  try {
    const note = await job(controller.signal);
    if (!controller.signal.aborted) status(note || '');
  } catch (error) {
    if (!controller.signal.aborted) status(error.message || 'Something went wrong. Try again.', true);
  } finally {
    if (running === controller) running = null;
    updateButtons();
  }
}

async function askAi(kind, signal, options = {}) {
  const onDevice = settings.engine === 'device';
  const code = onDevice && !DEVICE_LANGUAGES.includes(settings.language) ? 'en' : settings.language;
  const result = await ask(buildPrompt(kind, thread, { language: LANGUAGES[code], ...options }), settings, signal);
  signal.throwIfAborted();
  return { ...result, note: result.truncated ? 'This thread is long, so the oldest text was left out.' : '' };
}

/* ---------- Loading the open email ---------- */

function clearResults() {
  for (const id of ['summary', 'translation', 'draft-box', 'answer']) $(id).hidden = true;
  $('found-tasks').replaceChildren();
  $('event-form').reset();
  $('points').value = '';
  $('question').value = '';
}

function showThread(message) {
  $('subject').textContent = thread ? thread.subject || '(no subject)' : 'MailMind';
  if (thread) {
    const n = thread.messages.length;
    message = `Read ${n} ${n === 1 ? 'message' : 'messages'}.`;
    if (thread.collapsed) message += ' Some are collapsed. Expand them in Gmail, then press Re-read.';
  }
  $('meta').textContent = message;
  showSafety();
  updateButtons();
}

async function load({ force = false } = {}) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let next = null;
  let message = 'Open an email in Gmail to begin.';
  if (tab?.url?.startsWith('https://mail.google.com/')) {
    try {
      const result = await chrome.tabs.sendMessage(tab.id, { type: 'read-thread' }, { frameId: 0 });
      if (result.status === 'ok') next = result;
      if (result.status === 'unreadable') message = 'An email is open, but it could not be read. Expand a message and press Re-read. If that fails, Gmail may have changed its layout.';
    } catch {
      message = 'Reload the Gmail tab once so MailMind can read it.';
    }
  }
  const changed = next?.url !== thread?.url || next?.subject !== thread?.subject || tab?.id !== tabId;
  if (changed || force) {
    running?.abort();
    running = null;
    clearResults();
    status();
  }
  thread = next;
  tabId = tab?.id;
  showThread(message);
}

let loadTimer;
// Gmail can still show the previous email just after the address changes, so read twice.
function loadSoon() {
  clearTimeout(loadTimer);
  loadTimer = setTimeout(async () => {
    await load();
    loadTimer = setTimeout(load, 1500);
  }, 500);
}

function showSafety() {
  const box = $('safety');
  if (!thread) return box.replaceChildren(el('p', { className: 'muted', textContent: 'No email open.' }));
  const order = { high: 0, medium: 1, low: 2 };
  const findings = thread.messages
    .filter((m) => !thread.me || m.from.email !== thread.me)
    .flatMap((m) => [...scanInjection(m), ...scanPhishing(m)].map((f) => ({ ...f, from: m.from.email })))
    .sort((a, b) => order[a.severity] - order[b.severity]);
  if (!findings.length) return box.replaceChildren(el('p', { textContent: 'No known warning signs found. This is not a guarantee that the email is safe.' }));
  box.replaceChildren(
    ...findings.map((f) =>
      el('div', { className: `finding ${f.severity}` },
        el('strong', { textContent: `${f.title} (${f.severity})` }),
        el('span', { textContent: f.detail }),
        ...(f.text ? [el('blockquote', { textContent: f.text })] : []),
        el('div', { className: 'muted', textContent: `From ${f.from}` }))),
  );
}

async function showEngine() {
  settings = await getSettings();
  let state;
  try {
    state = await engineState(settings);
  } catch {
    state = 'unavailable';
  }
  ready = state === 'ready';
  const cloud = settings.engine === 'gemini';
  $('engine').textContent = cloud ? 'Gemini: text goes to Google' : 'On-device AI';
  $('engine').classList.toggle('cloud', cloud);
  const text = {
    'needs-key': 'Add your Gemini API key in Settings to use AI.',
    downloadable: 'Download the free AI model once to use AI features. It is several GB, so use an unmetered connection.',
    downloading: 'Your browser is downloading the AI model.',
    unavailable: 'This browser or device has no on-device AI model. The safety check, Quick find and Translate do not need it. For the other tools, add your own Gemini key in Settings.',
  }[state];
  $('notice').hidden = ready;
  $('notice-text').textContent = text || '';
  $('download').hidden = !['downloadable', 'downloading'].includes(state);
  $('translate-to').value = settings.translateTo;
  $('tone').value = settings.tone;
  updateButtons();
}

$('download').addEventListener('click', async () => {
  $('download').disabled = true;
  try {
    await downloadModel(settings, (done) => ($('notice-text').textContent = `Downloading AI model: ${Math.round(done * 100)}%`));
  } catch (error) {
    status(`Download failed: ${error.message}`, true);
  }
  $('download').disabled = false;
  showEngine();
});

/* ---------- Overview ---------- */

$('summarize').addEventListener('click', () => run('Summarizing...', async (signal) => {
  const { data, note } = await askAi('summary', signal);
  const points = Array.isArray(data.points) ? data.points : [];
  $('summary').replaceChildren(el('p', { textContent: data.summary }), el('ul', {}, ...points.map((p) => el('li', { textContent: p }))));
  $('summary').hidden = false;
  return note;
}));

$('translate-to').append(...Object.entries(LANGUAGES).map(([value, textContent]) => el('option', { value, textContent })));
$('translate-to').addEventListener('change', () => saveSettings({ translateTo: $('translate-to').value }));
$('translate').addEventListener('click', () => run('Translating...', async (signal) => {
  const text = stripInvisible(thread.messages.at(-1).text);
  if (!text) throw new Error('This email has no text to translate.');
  const result = await translate(text, $('translate-to').value, settings, signal, (done) => {
    if (!signal.aborted) status(`Downloading language pack: ${Math.round(done * 100)}%`);
  });
  signal.throwIfAborted();
  $('translation').textContent = result;
  $('translation').hidden = false;
}));

/* ---------- Reply ---------- */

$('tone').addEventListener('change', () => saveSettings({ tone: $('tone').value }));
$('draft').addEventListener('click', () => run('Writing draft...', async (signal) => {
  const { data, note } = await askAi('reply', signal, { tone: $('tone').value, points: $('points').value.trim() });
  $('draft-text').value = data.reply;
  $('draft-box').hidden = false;
  return note;
}));
$('insert').addEventListener('click', () => run('Inserting...', async () => {
  const result = await chrome.tabs.sendMessage(tabId, { type: 'insert-draft', text: $('draft-text').value, key: thread.key }, { frameId: 0 });
  if (!result.ok) throw new Error(result.error);
  return 'Draft inserted. Check it before you send.';
}));

/* ---------- Event ---------- */

function fillEvent(event) {
  $('event-title').value = event.title || thread.subject;
  $('event-date').value = validDate(event.date) ? event.date : '';
  $('event-time').value = validTime(event.time) ? event.time : '';
  $('event-minutes').value = event.minutes >= 5 && event.minutes <= 1440 ? event.minutes : 60;
  $('event-location').value = event.location || '';
  return $('event-date').value ? 'Check the details before you save.' : 'No clear date found. Fill it in yourself.';
}
const formEvent = () => ({
  title: $('event-title').value.trim(),
  date: $('event-date').value,
  time: $('event-time').value,
  minutes: Number($('event-minutes').value) || 60,
  location: $('event-location').value.trim(),
});

$('find-event').addEventListener('click', () => run('Looking for an event...', async (signal) => {
  const { data } = await askAi('event', signal);
  if (!data.found) return 'No event found in this thread.';
  return fillEvent(data);
}));
$('find-event-quick').addEventListener('click', () => run('Looking for an event...', async () => {
  const newest = thread.messages.at(-1);
  // Gmail's date text depends on the user's language, so it may not parse.
  const sent = new Date(newest.date.replace(/\u202f/g, ' ').replace(' at ', ' '));
  return fillEvent(findEvent(newest.text, thread.subject, Number.isNaN(sent.getTime()) ? new Date() : sent, settings.dayFirst));
}));
$('event-form').addEventListener('submit', (e) => {
  e.preventDefault();
  try {
    chrome.tabs.create({ url: calendarUrl(formEvent()) });
  } catch (error) {
    status(error.message, true);
  }
});
$('ics').addEventListener('click', () => {
  if (!$('event-form').reportValidity()) return;
  try {
    const href = URL.createObjectURL(new Blob([toIcs(formEvent())], { type: 'text/calendar' }));
    el('a', { href, download: 'event.ics' }).click();
    setTimeout(() => URL.revokeObjectURL(href), 10000);
  } catch (error) {
    status(error.message, true);
  }
});

/* ---------- Promises and to-dos ---------- */

const getTasks = async () => (await chrome.storage.local.get('tasks')).tasks || [];
const setTasks = (tasks) => chrome.storage.local.set({ tasks });

function taskCard(task, ...actions) {
  return el('li', { className: task.done ? 'done' : '' },
    el('div', { className: 'muted', textContent: KINDS[task.kind] + (task.due ? `, due ${task.due}` : '') }),
    el('div', { className: 'text', textContent: task.text }),
    ...(task.quote ? [el('blockquote', { textContent: task.verified ? task.quote : 'The AI\'s quote was not found in the email. Check this one yourself.' })] : []),
    el('div', { className: 'row' }, ...actions));
}

$('find-tasks').addEventListener('click', () => run('Looking for promises...', async (signal) => {
  const { data, note } = await askAi('tasks', signal);
  const found = toTasks(data.items, thread);
  $('found-tasks').replaceChildren(...found.map((task) => {
    const due = el('input', { type: 'date', value: task.due });
    const save = el('button', { type: 'button', textContent: 'Save' });
    save.addEventListener('click', async () => {
      save.disabled = true;
      await setTasks(addTask(await getTasks(), { ...task, due: due.value }));
      save.textContent = 'Saved';
    });
    return taskCard(task, el('label', { className: 'grow', textContent: 'Remind on ' }, due), save);
  }));
  return found.length ? note : 'No open promises or to-dos found.';
}));

async function showTasks() {
  const tasks = sortTasks(await getTasks());
  $('no-tasks').hidden = tasks.length > 0;
  $('saved-tasks').replaceChildren(...tasks.map((task) => {
    const done = el('button', { type: 'button', textContent: task.done ? 'Reopen' : 'Done' });
    done.addEventListener('click', async () => setTasks((await getTasks()).map((t) => (t.id === task.id ? { ...t, done: !t.done } : t))));
    const open = el('button', { type: 'button', textContent: 'Open email' });
    open.addEventListener('click', () => {
      if (task.url.startsWith('https://mail.google.com/')) chrome.tabs.create({ url: task.url });
    });
    const remove = el('button', { type: 'button', textContent: 'Delete' });
    remove.addEventListener('click', async () => setTasks((await getTasks()).filter((t) => t.id !== task.id)));
    return taskCard(task, done, open, remove);
  }));
}

/* ---------- Ask ---------- */

$('ask-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!ready || !thread) return;
  run('Reading the thread...', async (signal) => {
    const { data, note } = await askAi('ask', signal, { question: $('question').value.trim() });
    const verified = isQuoted(data.quote, thread);
    $('answer').replaceChildren(
      el('p', { textContent: data.answer }),
      verified ? el('blockquote', { textContent: data.quote }) : el('p', { className: 'muted', textContent: 'No matching quote in the email supports this answer. Check it yourself.' }),
    );
    $('answer').hidden = false;
    return note;
  });
});

/* ---------- Tabs and startup ---------- */

const tabs = [...document.querySelectorAll('[role="tab"]')];
function selectTab(tab) {
  for (const t of tabs) {
    const active = t === tab;
    t.setAttribute('aria-selected', active);
    t.tabIndex = active ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = !active;
  }
  tab.focus();
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (e) => {
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1 + tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    selectTab(tabs[next % tabs.length]);
  });
});

$('refresh').addEventListener('click', () => load({ force: true }));
$('settings').addEventListener('click', () => chrome.runtime.openOptionsPage());
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type === 'thread-changed' && sender.tab?.id === tabId) loadSoon();
});
chrome.tabs.onActivated.addListener(loadSoon);
chrome.tabs.onUpdated.addListener((id, change, tab) => {
  if (tab.active && change.status === 'complete') loadSoon();
});
chrome.permissions.onAdded.addListener(showEngine);
chrome.permissions.onRemoved.addListener(showEngine);
chrome.storage.onChanged.addListener((changes) => {
  if (changes.tasks) showTasks();
  if (changes.settings) showEngine();
});

await Promise.all([showEngine(), showTasks()]);
await load();
