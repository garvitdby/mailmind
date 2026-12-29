import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const script = readFileSync(new URL('../src/content/gmail.js', import.meta.url), 'utf8');

const message = (body, extra = '') => `<div class="adn"><span class="gD" email="Asha@Example.com" name="Asha Rao">Asha</span>
  <span class="g2" email="me@example.com" name="me">me</span><span class="g3" title="Apr 15, 2027, 10:00 AM">Apr 15</span>
  <div class="a3s">${body}</div>${extra}</div>`;

function gmail(content) {
  const dom = new JSDOM(`<title>Plan - me@example.com - Gmail</title><div role="main"><h2 class="hP">Plan</h2>${content}</div>`,
    { url: 'https://mail.google.com/mail/u/0/#inbox/abc', runScripts: 'outside-only' });
  dom.window.eval(script);
  return { api: dom.window.__inboxLens, document: dom.window.document };
}
const first = (content) => gmail(content).api.readThread().messages[0];

test('reads sender, account, links and attachments', () => {
  const { api } = gmail(message('<p>Hi</p><a href="https://x.example/a">x.example</a><a href="mailto:a@b.c">mail</a>', '<div class="aZo"><span class="aV3">plan.pdf</span></div>'));
  const t = api.readThread();
  assert.equal(t.status, 'ok');
  assert.equal(t.me, 'me@example.com');
  assert.equal(t.messages[0].from.email, 'asha@example.com');
  assert.equal(t.messages[0].links.length, 1);
  assert.deepEqual([...t.messages[0].attachments], ['plan.pdf']);
});

test('reads HTML-only and empty emails', () => {
  assert.equal(first(message('<table><tr><td>One</td></tr><tr><td>Two</td></tr></table>')).text, 'One\n\nTwo');
  assert.equal(first(message('')).text, '');
});

test('separates quoted replies but keeps forwarded mail', () => {
  const reply = first(message('<div>Yes</div><div class="gmail_quote" style="display:none">On Monday X wrote: old</div>'));
  assert.equal(reply.text, 'Yes');
  assert.match(reply.quoted, /old/);
  assert.equal(reply.hidden.length, 0);
  assert.match(first(message('<div class="gmail_quote">---------- Forwarded message ---------<br>News</div>')).text, /News/);
});

for (const style of ['display:none', 'visibility:hidden', 'opacity:0', 'font-size:0px', 'color:#ffffff', 'position:absolute;left:-9999px', 'max-height:0px;overflow:hidden']) {
  test(`keeps text hidden with "${style}" out of the visible text`, () => {
    const m = first(message(`<p>Visible</p><div style="${style}">secret</div>`));
    assert.equal(m.text, 'Visible');
    assert.equal(m.hidden[0].text, 'secret');
  });
}

test('does not hide light text on dark backgrounds', () => {
  assert.equal(first(message('<div style="background-color:#000000"><b style="color:#ffffff">Sale</b></div>')).text, 'Sale');
});

test('reports when no thread or no readable message is open', () => {
  assert.equal(gmail('').api.readThread().status, 'unreadable');
  const dom = new JSDOM('<div role="main"></div>', { url: 'https://mail.google.com/', runScripts: 'outside-only' });
  dom.window.eval(script);
  assert.equal(dom.window.__inboxLens.readThread().status, 'no-thread');
});

test('inserts a draft above existing text, as plain text', async () => {
  const { api, document } = gmail(message('Hi') + '<div contenteditable="true" g_editable="true"><div>signature</div></div>');
  assert.equal((await api.insertDraft('Hello\n\n<img src=x>', '#inbox/abc')).ok, true);
  const box = document.querySelector('[g_editable]');
  assert.equal(box.firstChild.textContent, 'Hello');
  assert.equal(box.lastChild.textContent, 'signature');
  assert.equal(box.querySelector('img'), null);
});

test('refuses to insert into a different thread', async () => {
  const { api } = gmail(message('Hi') + '<div contenteditable="true" g_editable="true"></div>');
  assert.equal((await api.insertDraft('Hello', '#inbox/other')).ok, false);
});
