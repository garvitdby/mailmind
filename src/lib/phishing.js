// Local phishing rules. No AI, no network. Findings are hints, never proof of safety.

// Names scammers imitate, with extra domains each one really uses.
const BRANDS = {
  paypal: [], google: ['youtube.com', 'withgoogle.com'], microsoft: ['office.com', 'live.com', 'outlook.com', 'microsoftonline.com', 'office365.com'],
  apple: ['icloud.com'], amazon: ['amazonaws.com', 'amazonses.com', 'primevideo.com'], netflix: [], facebook: ['facebookmail.com', 'meta.com'],
  instagram: ['facebookmail.com', 'meta.com'], whatsapp: ['meta.com'], linkedin: [], dropbox: ['dropboxmail.com'], docusign: ['docusign.net'], coinbase: [],
  binance: [], hdfcbank: ['hdfc.bank.in'], icicibank: ['icici.bank.in'], flipkart: [], paytm: [], phonepe: [], razorpay: [], fedex: [],
};
const RISKY_TLDS = new Set(['xyz', 'top', 'click', 'zip', 'mov', 'icu', 'buzz', 'rest', 'cam', 'monster', 'sbs', 'cfd', 'tk', 'ml', 'ga', 'cf', 'gq']);
const SHORTENERS = new Set(['bit.ly', 'tinyurl.com', 't.co', 'is.gd', 'cutt.ly', 'rb.gy', 'shorturl.at', 'rebrand.ly', 'ow.ly']);
const SECOND_LEVEL = new Set(['co', 'com', 'net', 'org', 'gov', 'ac', 'edu', 'gen', 'bank']);
const RISKY_FILE = /\.(exe|scr|js|jse|vbs|vbe|bat|cmd|com|ps1|msi|hta|lnk|iso|img|jar|docm|xlsm|pptm|html?|svg)$/i;

const URGENT = /\b(urgent(ly)?|immediately|right away|within \d+ (hours?|hrs?|minutes?)|final (notice|warning)|act now|(account|access) (has been |is |will be )?(suspended|locked|limited|disabled|closed)|legal action)\b/i;
const MONEY = /\b(gift ?cards?|wire transfer|bank (details|account)|crypto|bitcoin|refund|invoice|payment|verify your (account|identity)|confirm your (password|identity|account)|password|otp|pin|kyc|upi|card (number|details)|send (me )?(money|funds))\b/i;

export function registrable(host) {
  const parts = host.toLowerCase().replace(/\.$/, '').split('.');
  const takeThree = parts.length > 2 && parts.at(-1).length === 2 && SECOND_LEVEL.has(parts.at(-2));
  return parts.slice(takeThree ? -3 : -2).join('.');
}

function toUrl(value) {
  try {
    const url = new URL(value);
    // Google wraps some links; look at the real destination.
    const target = /(^|\.)google\.com$/.test(url.hostname) && url.pathname === '/url' && (url.searchParams.get('q') || url.searchParams.get('url'));
    return target ? new URL(target) : url;
  } catch {
    return null;
  }
}

function oneEditApart(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length && a[i] === b[i + 1] && a[i + 1] === b[i]) return a.slice(i + 2) === b.slice(i + 2);
  return a.slice(i + (a.length >= b.length)) === b.slice(i + (b.length >= a.length));
}

const unmask = (s) => s.replace(/0/g, 'o').replace(/[1|]/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/rn/g, 'm').replace(/vv/g, 'w');

// Returns the brand a host pretends to be, or ''.
export function imitatedBrand(host) {
  const domain = registrable(host);
  const [label, ...rest] = domain.split('.');
  const subdomains = host.toLowerCase().slice(0, -domain.length).split('.');
  for (const [brand, extra] of Object.entries(BRANDS)) {
    if (extra.includes(domain)) return '';
    if (label === brand) {
      if (RISKY_TLDS.has(rest.at(-1))) return brand;
      return '';
    }
  }
  for (const brand of Object.keys(BRANDS)) {
    if (unmask(label) === unmask(brand)) return brand;
    if (brand.length >= 6 && oneEditApart(label, brand)) return brand;
    if (label.split('-').some((p) => unmask(p) === unmask(brand)) || subdomains.includes(brand)) return brand;
  }
  return '';
}

export function scanPhishing(message) {
  const findings = [];
  const add = (severity, title, detail) => {
    if (!findings.some((f) => f.title === title && f.detail === detail)) findings.push({ severity, title, detail });
  };

  const senderHost = message.from.email.split('@')[1] || '';
  if (senderHost) {
    const brand = imitatedBrand(senderHost);
    if (brand) add('high', 'Lookalike sender address', `${senderHost} resembles ${brand} but is not its usual domain.`);
    if (/(^|\.)xn--/.test(senderHost)) add('high', 'Disguised sender address', `${senderHost} uses special characters that can imitate other letters.`);
    const claimed = !brand && Object.keys(BRANDS).find((b) => new RegExp(`\\b${b}\\b`, 'i').test(message.from.name));
    const official = claimed && (registrable(senderHost).split('.')[0] === claimed || BRANDS[claimed].includes(registrable(senderHost)));
    if (claimed && !official) add('medium', 'Sender name and address differ', `The name says "${message.from.name}", but the address is at ${senderHost}.`);
    const nameEmail = message.from.name.match(/[^\s<>"]+@([^\s<>"]+\.[a-z]{2,})/i);
    if (nameEmail && registrable(nameEmail[1]) !== registrable(senderHost)) add('high', 'Sender name shows a different address', `It shows ${nameEmail[0]}, but was sent from ${message.from.email}.`);
  }

  for (const link of message.links) {
    const url = toUrl(link.href);
    if (!url) continue;
    const host = url.hostname;
    const shownHost = link.text.match(/^(?:https?:\/\/)?(?:[^\s/@]*@)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?=[/:?#\s]|$)/i)?.[1];
    if (shownHost && registrable(shownHost) !== registrable(host)) add('medium', 'Link goes somewhere else', `It shows ${shownHost} but opens ${host}. This can also be a tracking link.`);
    if (/^[\d.]+$/.test(host) || host.startsWith('[')) add('high', 'Link to a bare IP address', `Opens ${host}.`);
    if (/(^|\.)xn--/.test(host)) add('high', 'Disguised link address', `${host} uses special characters that can imitate other letters.`);
    if (url.username) add('high', 'Misleading link', `Text before "@" hides the real site, ${host}.`);
    const brand = imitatedBrand(host);
    if (brand) add('high', 'Lookalike link', `${host} resembles ${brand} but is not its usual domain.`);
    if (SHORTENERS.has(host)) add('low', 'Shortened link', `${host} hides the real destination.`);
  }

  for (const name of message.attachments) if (RISKY_FILE.test(name)) add('medium', 'Risky attachment type', `${name} can run code or open a fake login page.`);

  const text = `${message.text}\n${message.quoted}`;
  const urgent = text.match(URGENT);
  const money = text.match(MONEY);
  if (urgent && money) add('medium', 'Pressure plus money or passwords', `Mentions "${urgent[0]}" and "${money[0]}" together.`);
  return findings;
}
