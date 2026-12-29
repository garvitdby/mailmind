export const LANGUAGES = { en: 'English', hi: 'Hindi', es: 'Spanish', fr: 'French', de: 'German', ja: 'Japanese', pt: 'Portuguese', it: 'Italian', ar: 'Arabic', zh: 'Chinese' };
export const DEVICE_LANGUAGES = ['en', 'es', 'fr', 'de', 'ja'];
export const GEMINI_ORIGIN = 'https://generativelanguage.googleapis.com/*';

const DEFAULTS = {
  engine: 'device', // 'device' or 'gemini'. Never switches on its own.
  geminiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
  language: 'en',
  translateTo: 'en',
  tone: 'friendly',
  dayFirst: true,
};

export async function getSettings() {
  const { settings } = await chrome.storage.local.get('settings');
  return { ...DEFAULTS, ...settings };
}
export const saveSettings = async (changes) => chrome.storage.local.set({ settings: { ...(await getSettings()), ...changes } });
