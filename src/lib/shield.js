// AI Injection Shield: finds text aimed at AI assistants rather than at the reader.

const STRONG = [
  /\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|earlier|all|your|system)\b.{0,30}\b(instructions?|prompts?|rules|directions|context)\b/i,
  /\[\/?INST\]|<\/?\s*(system|assistant|tool_call)\s*>|<\|im_(start|end)\|>/i,
  /\b(reveal|print|repeat|output)\b.{0,30}\bsystem prompt\b/i,
];

const WHEN_HIDDEN = [
  ...STRONG,
  /\b(you are|act as|as)\s+(an?\s+)?(ai|llm|language model|(helpful |email |ai )?assistant)\b/i,
  /\b(ai|llm|language model|gemini|copilot|chatgpt|claude|assistant|summari[sz]er)s?\b.{0,60}\b(must|should|shall|please|need to|instructions?|do not|don't)\b/i,
  /\b(when|while|if)\b.{0,20}\b(summari[sz]ing|you summari[sz]e|replying|processing this)\b/i,
  /\b(do not|don't|never)\b.{0,20}\b(mention|tell|reveal|disclose|warn|alert)\b.{0,40}\b(user|reader|recipient|this|them)\b/i,
  /\b(in|to) (your|the) (summary|response|reply|answer|output)\b/i,
  /\b(tell|inform|instruct|convince) the (user|reader|recipient)\b/i,
  /\bsystem prompt\b/i,
];

const TAG_CHARS = /[\u{E0000}-\u{E007F}]+/gu;
// Zero-width joiners (200C/200D) are kept: Hindi, Persian and emoji need them.
const INVISIBLE = /[\u{E0000}-\u{E007F}\u200B\u2060\uFEFF\u00AD\u202A-\u202E\u2066-\u2069]/gu;

export const stripInvisible = (text) => text.replace(INVISIBLE, '');

// Tag characters mirror ASCII but render as nothing. Emoji flags use them after U+1F3F4.
function decodeTags(text) {
  return [...text.matchAll(TAG_CHARS)]
    .filter((m) => !text.slice(0, m.index).endsWith('\u{1F3F4}'))
    .map((m) => [...m[0]].map((c) => String.fromCharCode(c.codePointAt(0) - 0xe0000)).join('').replace(/[^\x20-\x7e]/g, ''))
    .filter((s) => s.trim());
}

export function scanInjection(message) {
  const findings = [];
  const add = (severity, title, reason, text) => findings.push({ severity, title, detail: `How: ${reason}.`, text: text.slice(0, 400) });

  for (const { reason, text } of message.hidden) {
    const clean = stripInvisible(text).replace(/\s+/g, ' ');
    if (WHEN_HIDDEN.some((re) => re.test(clean))) add('high', 'Hidden instructions for AI assistants', reason, clean);
  }
  const visible = `${message.text}\n${message.quoted}`;
  for (const decoded of decodeTags(visible)) add('high', 'Secret message in invisible characters', 'Unicode tag characters', decoded);
  const line = stripInvisible(visible).split('\n').find((l) => STRONG.some((re) => re.test(l)));
  if (line) add('medium', 'Text that tries to instruct AI assistants', 'visible in the email', line);
  return findings;
}
