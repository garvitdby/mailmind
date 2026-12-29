# Privacy

Inbox Lens has no server, analytics or tracking. The developers receive nothing.

**What it reads:** the Gmail thread you have open, when the panel is open. It does not read the rest of your mailbox.

**What it stores, in your Chrome profile only:**
- Your settings, including a Gemini API key if you add one. The key is not encrypted.
- Promises and to-dos you save: their text, a short quote, the email subject, a link to the thread and the due date.

Full email bodies are never stored. Removing the extension deletes everything it stored.

**What leaves your computer:**
- With on-device AI: no email text. Chrome itself downloads the AI model and language packs.
- With your own Gemini key: the open thread, or the text to translate, is sent to Google's Gemini API each time you use an AI feature. [Google's terms](https://ai.google.dev/gemini-api/terms) apply, and free-tier data may be used to improve its products.
- When you press **Open in Google Calendar**: the event details in the form go to Google Calendar.
