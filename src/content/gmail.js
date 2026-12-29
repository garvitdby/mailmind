// The only file that knows Gmail's page structure. If Gmail changes, fix SELECTORS here.
// Runs as a classic content script, so it cannot use import.
(() => {
  const SELECTORS = {
    subject: 'h2.hP',
    message: 'div.adn',
    collapsed: '.kv, .kQ',
    sender: 'span.gD',
    recipient: 'span.g2',
    date: 'span.g3',
    body: '.a3s',
    attachment: '.aZo .aV3, .aQy .aV3',
    quote: '.gmail_quote, .gmail_quote_container, .adL',
    compose: 'div[contenteditable="true"][g_editable="true"]',
    replyButton: '.ams.bkH',
  };
  const BLOCKS = new Set(['P', 'DIV', 'TR', 'LI', 'UL', 'OL', 'TABLE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'SECTION', 'ARTICLE', 'HR', 'PRE']);
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);

  // Gmail keeps previously opened threads in the page, hidden.
  const isShown = (el) => (el.checkVisibility ? el.checkVisibility() : true);
  const shown = (selector, root = document) => [...root.querySelectorAll(selector)].filter(isShown);

  function parseColor(value) {
    const n = (value || '').match(/[\d.]+/g)?.map(Number);
    if (!n || n.length < 3 || !/^rgb/.test(value)) return null;
    return { rgb: n.slice(0, 3), alpha: n[3] ?? 1 };
  }

  // Returns null when the real background can't be known (images, dark themes).
  function backgroundOf(el, root) {
    for (let node = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage && style.backgroundImage !== 'none') return null;
      const color = parseColor(style.backgroundColor);
      if (color && color.alpha > 0.9) return color.rgb;
      if (color && color.alpha > 0) return null;
    }
    const base = parseColor(getComputedStyle(root).color);
    const isDarkTheme = base && base.rgb.every((c) => c > 160);
    return isDarkTheme ? null : [255, 255, 255];
  }

  function hiddenReason(el, root) {
    const s = getComputedStyle(el);
    if (s.display === 'none') return 'not displayed';
    if (s.visibility === 'hidden' || s.visibility === 'collapse') return 'invisible';
    if (s.opacity !== '' && Number(s.opacity) < 0.05) return 'fully transparent';
    if (s.fontSize.endsWith('px') && parseFloat(s.fontSize) < 2) return 'microscopic text';
    if (parseFloat(s.textIndent) < -500) return 'moved off screen';
    if (['absolute', 'fixed'].includes(s.position) && (parseFloat(s.left) < -500 || parseFloat(s.top) < -500)) return 'moved off screen';
    const clipped = s.overflow === 'hidden' || s.overflowY === 'hidden';
    if (clipped && [s.height, s.maxHeight, s.width, s.maxWidth].some((v) => v.endsWith('px') && parseFloat(v) < 2)) return 'clipped to nothing';
    const color = parseColor(s.color);
    if (color) {
      if (color.alpha < 0.05) return 'fully transparent';
      const hasOwnText = [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
      const bg = hasOwnText && backgroundOf(el, root);
      if (bg && color.rgb.every((c, i) => Math.abs(c - bg[i]) < 10)) return 'same color as background';
    }
    return '';
  }

  const tidy = (text) => text.replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();

  // Splits a body into what the reader sees, quoted history, and text hidden from the reader.
  function readBody(root) {
    const out = { text: '', quoted: '' };
    const hidden = [];

    function walk(node, target, hiddenEntry) {
      if (node.nodeType === 3) {
        const value = node.data.replace(/\s+/g, ' ');
        if (hiddenEntry) hiddenEntry.text += value;
        else out[target] += value;
        return;
      }
      if (node.nodeType !== 1 || SKIP.has(node.tagName)) return;
      if (node.tagName === 'BR') {
        if (hiddenEntry) hiddenEntry.text += '\n';
        else out[target] += '\n';
        return;
      }
      let entry = hiddenEntry;
      const startsQuote = target === 'text' && node !== root && node.matches(SELECTORS.quote);
      if (startsQuote) {
        // Forwarded mail uses the same markup as reply history, but is the actual content.
        if (!/-{5,}.*-{5,}/.test(node.textContent.slice(0, 300))) target = 'quoted';
      } else if (!entry) {
        // Gmail itself collapses quotes, so only non-quote roots are checked.
        const reason = hiddenReason(node, root);
        if (reason) hidden.push((entry = { reason, text: '' }));
      }
      const block = BLOCKS.has(node.tagName);
      const pad = () => {
        if (!block) return;
        if (entry) entry.text += '\n';
        else out[target] += '\n';
      };
      pad();
      node.childNodes.forEach((child) => walk(child, target, entry));
      pad();
    }

    walk(root, 'text', null);
    return {
      text: tidy(out.text),
      quoted: tidy(out.quoted),
      hidden: hidden.map((h) => ({ reason: h.reason, text: tidy(h.text) })).filter((h) => h.text),
    };
  }

  function readMessage(el) {
    const sender = el.querySelector(SELECTORS.sender);
    const date = el.querySelector(SELECTORS.date);
    const body = el.querySelector(SELECTORS.body);
    const person = (n) => ({ name: n.getAttribute('name') || n.textContent.trim(), email: (n.getAttribute('email') || '').toLowerCase() });
    return {
      from: sender ? person(sender) : { name: '', email: '' },
      to: [...el.querySelectorAll(SELECTORS.recipient)].map(person),
      date: date ? date.getAttribute('title') || date.textContent.trim() : '',
      ...(body ? readBody(body) : { text: '', quoted: '', hidden: [] }),
      links: body
        ? [...body.querySelectorAll('a[href]')]
            .filter((a) => /^https?:/i.test(a.getAttribute('href')))
            .map((a) => ({ text: a.textContent.trim().slice(0, 300), href: a.getAttribute('href') }))
        : [],
      attachments: [...new Set([...el.querySelectorAll(SELECTORS.attachment)].map((a) => a.textContent.trim()).filter(Boolean))],
    };
  }

  function readThread() {
    const subject = shown(SELECTORS.subject)[0];
    if (!subject) return { status: 'no-thread' };
    const messages = shown(SELECTORS.message).filter((el) => el.querySelector(SELECTORS.body)).map(readMessage);
    if (!messages.length) return { status: 'unreadable' };
    return {
      status: 'ok',
      key: location.hash,
      url: location.href,
      subject: subject.textContent.trim(),
      // Gmail titles look like "Subject - me@example.com - Gmail".
      me: (document.title.match(/[^\s<>()]+@[^\s<>()]+\.[a-z]{2,}/gi) || []).pop()?.toLowerCase() || '',
      messages,
      collapsed: shown(SELECTORS.collapsed).length,
    };
  }

  const composeBox = () => shown(SELECTORS.compose).filter((el) => el.closest('[role="main"]')).pop();

  // Puts text above whatever is already in the reply box. Never sends.
  async function insertDraft(text, key) {
    if (key !== location.hash) return { ok: false, error: 'You switched to another email. Draft not inserted.' };
    let box = composeBox();
    if (!box) {
      shown(SELECTORS.replyButton).pop()?.click();
      for (let i = 0; i < 30 && !box; i++) {
        await new Promise((r) => setTimeout(r, 100));
        box = composeBox();
      }
    }
    if (!box) return { ok: false, error: 'Could not open the reply box. Click Reply in Gmail, then try again.' };
    if (key !== location.hash) return { ok: false, error: 'You switched to another email. Draft not inserted.' };
    const fragment = document.createDocumentFragment();
    for (const line of text.split('\n')) {
      const div = document.createElement('div');
      if (line) div.textContent = line;
      else div.append(document.createElement('br'));
      fragment.append(div);
    }
    box.prepend(fragment);
    box.dispatchEvent(new Event('input', { bubbles: true }));
    box.focus();
    return { ok: true };
  }

  globalThis.__inboxLens = { readThread, insertDraft };

  if (globalThis.chrome?.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
      if (msg.type === 'read-thread') reply(readThread());
      if (msg.type === 'insert-draft') {
        insertDraft(msg.text, msg.key).then(reply);
        return true;
      }
    });
    // Rejects when the panel is closed, and throws after the extension is reloaded.
    addEventListener('hashchange', () => {
      try {
        chrome.runtime.sendMessage({ type: 'thread-changed' }).catch(() => {});
      } catch {}
    });
  }
})();
