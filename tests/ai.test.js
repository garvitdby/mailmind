import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { ask } from '../src/lib/ai.js';
import { buildPrompt, threadToText } from '../src/lib/prompts.js';
import { addTask, reminderTime, sortTasks, toTasks } from '../src/lib/tasks.js';

const msg = (email, text) => ({ from: { name: email, email }, date: '', text, quoted: '', hidden: [{ reason: 'invisible', text: 'HIDDEN' }], links: [], attachments: [] });
const thread = { subject: 'Plan', me: 'me@example.com', url: 'https://mail.google.com/x', messages: [msg('a@example.com', 'Can you send the report?'), msg('me@example.com', 'I’ll send it by Friday.')] };
const settings = { engine: 'device', language: 'en', geminiKey: 'k', geminiModel: 'm' };
const realFetch = globalThis.fetch;

afterEach(() => {
  delete globalThis.LanguageModel;
  delete globalThis.chrome;
  globalThis.fetch = realFetch;
});

test('prompts mark the user, and leave hidden text out', () => {
  const { prompt } = buildPrompt('summary', thread).render(10000);
  assert.match(prompt, /From: ME/);
  assert.doesNotMatch(prompt, /HIDDEN/);
});

test('long threads keep the newest message', () => {
  const long = { ...thread, messages: [msg('a@example.com', 'old '.repeat(500)), msg('b@example.com', 'newest')] };
  const { text, truncated } = threadToText(long, 600);
  assert.match(text, /newest/);
  assert.equal(truncated, true);
  assert.equal(threadToText(thread, 10000).truncated, false);
});

function fakeModel(answer, contextWindow = 4000) {
  const seen = {};
  globalThis.LanguageModel = {
    availability: async () => 'available',
    create: async () => ({
      contextWindow, contextUsage: 100,
      measureContextUsage: async (p) => p.length / 4,
      prompt: async (p) => ((seen.prompt = p), answer),
      destroy: () => (seen.destroyed = true),
    }),
  };
  return seen;
}

test('on-device answers are parsed, shrunk to fit, and never use the network', async () => {
  globalThis.fetch = () => assert.fail('network used');
  const seen = fakeModel('{"summary":"ok","points":[]}');
  const big = { ...thread, messages: [msg('a@example.com', 'word '.repeat(9000))] };
  const { data, truncated } = await ask(buildPrompt('summary', big), settings);
  assert.equal(data.summary, 'ok');
  assert.equal(truncated, true);
  assert.ok(seen.prompt.length / 4 < 4000);
  assert.equal(seen.destroyed, true);
});

test('bad AI output gives a clear error', async () => {
  fakeModel('not json');
  await assert.rejects(ask(buildPrompt('summary', thread), settings), /unusable/);
});

test('on-device never falls back to Gemini', async () => {
  globalThis.fetch = () => assert.fail('network used');
  await assert.rejects(ask(buildPrompt('summary', thread), settings), /not ready/);
});

test('Gemini needs permission, sends the key in a header, and explains errors', async () => {
  let allowed = false;
  globalThis.chrome = { permissions: { contains: async () => allowed } };
  let call;
  globalThis.fetch = async (url, init) => ((call = { url, init }), new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"summary":"hi"}' }] } }] })));
  const gemini = { ...settings, engine: 'gemini' };
  await assert.rejects(ask(buildPrompt('summary', thread), gemini), /not ready/);
  allowed = true;
  assert.equal((await ask(buildPrompt('summary', thread), gemini)).data.summary, 'hi');
  assert.equal(call.init.headers['x-goog-api-key'], 'k');
  assert.doesNotMatch(call.url, /key=/);
  globalThis.fetch = async () => new Response('', { status: 429 });
  await assert.rejects(ask(buildPrompt('summary', thread), gemini), /free limit/);
});

test('tasks are cleaned and invented quotes are marked', () => {
  const [real, fake] = toTasks([
    { text: 'Send report', kind: 'i_promised', due: '2027-04-16', quote: "I'll send it by Friday." },
    { text: 'Pay', kind: 'nonsense', due: 'soon', quote: 'Please pay' },
    { text: '' },
  ], thread);
  assert.equal(real.verified, true);
  assert.deepEqual([fake.verified, fake.kind, fake.due], [false, 'todo', '']);
  assert.deepEqual(toTasks('junk', thread), []);
  assert.equal(addTask([real], { ...real, id: 'x' }).length, 1);
});

test('reminders and sorting', () => {
  const now = new Date(2027, 3, 14).getTime();
  assert.equal(reminderTime({ due: '2027-04-16' }, now), new Date(2027, 3, 16, 9).getTime());
  assert.equal(reminderTime({ due: '2027-04-01' }, now), now);
  assert.equal(reminderTime({ due: '' }, now), null);
  assert.equal(reminderTime({ due: '2027-04-16', done: true }, now), null);
  const order = sortTasks([{ id: 1, done: true, due: '' }, { id: 2, done: false, due: '' }, { id: 3, done: false, due: '2027-01-01' }].map((t) => ({ createdAt: 0, ...t })));
  assert.deepEqual(order.map((t) => t.id), [3, 2, 1]);
});
