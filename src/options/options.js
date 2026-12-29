import { GEMINI_ORIGIN, getSettings, LANGUAGES, saveSettings } from '../lib/settings.js';

const $ = (id) => document.getElementById(id);
const form = $('form');

for (const [value, textContent] of Object.entries(LANGUAGES)) $('language').append(Object.assign(document.createElement('option'), { value, textContent }));

const toggle = () => ($('gemini').hidden = form.engine.value !== 'gemini');

async function show() {
  const s = await getSettings();
  form.engine.value = s.engine;
  $('key').value = s.geminiKey;
  $('consent').checked = s.engine === 'gemini';
  $('model').value = s.geminiModel;
  $('language').value = s.language;
  $('day-first').checked = s.dayFirst;
  toggle();
}

form.addEventListener('change', toggle);
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const engine = form.engine.value;
  const geminiKey = $('key').value.trim();
  if (engine === 'gemini') {
    if (!geminiKey) return ($('status').textContent = 'Enter your API key first.');
    if (!$('consent').checked) return ($('status').textContent = 'Tick the box to agree before using Gemini.');
    // Must be the first await: the browser only allows this request right after a click.
    if (!(await chrome.permissions.request({ origins: [GEMINI_ORIGIN] }))) return ($('status').textContent = 'Not saved. Gemini needs that permission.');
  }
  await saveSettings({
    engine,
    geminiKey,
    ...($('model').value.trim() && { geminiModel: $('model').value.trim() }),
    language: $('language').value,
    dayFirst: $('day-first').checked,
  });
  $('status').textContent = 'Saved.';
});
$('erase').addEventListener('click', async () => {
  await saveSettings({ engine: 'device', geminiKey: '' });
  await chrome.permissions.remove({ origins: [GEMINI_ORIGIN] });
  await show();
  $('status').textContent = 'Key and access removed. Email text is no longer sent to Google.';
});

$('no-model').hidden = 'LanguageModel' in globalThis;
show();
