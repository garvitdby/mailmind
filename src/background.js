import { reminderTime } from './lib/tasks.js';

const PREFIX = 'task:';

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
// Keeps the API key and tasks out of reach of the script that runs inside Gmail.
chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });

// One alarm per open, dated task that hasn't been announced for its current due date.
async function syncAlarms() {
  const { tasks = [], notified = {} } = await chrome.storage.local.get(['tasks', 'notified']);
  const wanted = new Map();
  for (const task of tasks) {
    const when = notified[task.id] === task.due ? null : reminderTime(task);
    if (when) wanted.set(PREFIX + task.id, when);
  }
  for (const alarm of await chrome.alarms.getAll()) if (!wanted.has(alarm.name)) await chrome.alarms.clear(alarm.name);
  for (const [name, when] of wanted) await chrome.alarms.create(name, { when });
}

chrome.runtime.onInstalled.addListener(syncAlarms);
chrome.runtime.onStartup.addListener(syncAlarms);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.tasks) syncAlarms();
});

chrome.alarms.onAlarm.addListener(async ({ name }) => {
  const { tasks = [], notified = {} } = await chrome.storage.local.get(['tasks', 'notified']);
  const task = tasks.find((t) => PREFIX + t.id === name);
  if (!task || task.done || notified[task.id] === task.due) return;
  const live = Object.fromEntries(tasks.filter((t) => notified[t.id]).map((t) => [t.id, notified[t.id]]));
  await chrome.storage.local.set({ notified: { ...live, [task.id]: task.due } });
  const titles = { i_promised: 'You promised', they_promised: 'Promised to you', todo: 'To do' };
  await chrome.notifications.create(name, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/128.png'),
    title: `${titles[task.kind]}: due ${task.due}`,
    message: task.text,
  });
});

chrome.notifications.onClicked.addListener(async (name) => {
  const { tasks = [] } = await chrome.storage.local.get('tasks');
  const task = tasks.find((t) => PREFIX + t.id === name);
  chrome.notifications.clear(name);
  if (task?.url.startsWith('https://mail.google.com/')) chrome.tabs.create({ url: task.url });
});
