// Action items and promises. Pure functions; storage lives in the panel.
import { validDate } from './events.js';

const squash = (s) => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim();

// AI can invent quotes, so check that each one really is in the thread.
export function isQuoted(quote, thread) {
  const q = squash(quote || '').replace(/^["'.\u2026]+|["'.\u2026]+$/g, '');
  return q.length >= 4 && thread.messages.some((m) => squash(m.text).includes(q));
}

export function toTasks(raw, thread, now = Date.now()) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r) => typeof r?.text === 'string' && r.text.trim())
    .slice(0, 20)
    .map((r) => ({
      id: crypto.randomUUID(),
      text: r.text.trim().slice(0, 300),
      kind: ['i_promised', 'they_promised'].includes(r.kind) ? r.kind : 'todo',
      due: validDate(r.due) ? r.due : '',
      quote: String(r.quote || '').slice(0, 300),
      verified: isQuoted(r.quote, thread),
      subject: thread.subject,
      url: thread.url,
      done: false,
      createdAt: now,
    }));
}

export function addTask(list, task) {
  const same = (t) => t.url === task.url && squash(t.text) === squash(task.text);
  return list.some(same) ? list : [...list, task];
}

// Open tasks first, then by due date; undated last.
export const sortTasks = (list) => [...list].sort((a, b) => a.done - b.done || (a.due || '9999').localeCompare(b.due || '9999') || a.createdAt - b.createdAt);

// 9 AM local on the due date. A reminder already missed fires now.
export function reminderTime(task, now = Date.now()) {
  if (task.done || !validDate(task.due)) return null;
  return Math.max(new Date(`${task.due}T09:00:00`).getTime(), now);
}
