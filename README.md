# MailMind

A private assistant for the Gmail thread you have open. It runs inside Chrome, with no server, no account, no tracking and no running cost.

| Safety check | Promise Tracker | Reply drafts |
|---|---|---|
| <img src="docs/safety.png" width="260" alt="Safety check listing hidden AI instructions, a lookalike sender, a misleading link and pressure wording"> | <img src="docs/promises.png" width="260" alt="Promises tab showing one promise you made and one made to you, each with a quote and reminder date"> | <img src="docs/reply.png" width="260" alt="Reply tab with a tone menu, a note and an editable draft"> |

*Made-up emails with example AI answers.*

| Feature | What it does | Needs AI |
|---|---|---|
| **AI Injection Shield** | Finds text hidden in an email to manipulate AI assistants, shows it to you, and keeps hidden text away from its own AI | No |
| **Phishing check** | Flags lookalike senders, deceptive links, risky attachments and pressure tactics, with reasons | No |
| **Promise Tracker** | Separates what you promised from what others promised you, with the source quote and a reminder | Yes |
| Summary | Short summary and key points | Yes |
| Reply drafts | Writes a draft and inserts it into Gmail. It never sends | Yes |
| Calendar events | Opens a prefilled Google Calendar page or saves an `.ics` file | Optional |
| Ask this thread | Answers questions, and tells you when no quote supports the answer | Yes |
| Translate | Translates the newest email on your device | Chrome's translator |

## Install

1. Download the ZIP from Releases and unzip it, or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Press **Load unpacked** and choose the folder that contains `manifest.json`.
4. Reload Gmail, open an email, and click the MailMind icon.

There is nothing to build. Extensions installed this way do not update themselves.

**Microsoft Edge:** the same steps work at `edge://extensions`. Edge 159 has no on-device model for extensions, so the AI features there need your own Gemini key. The safety check and Quick find work without one.

## AI options

**On-device (default).** Uses the Gemini Nano model built into Chrome. Email text stays on your computer. It needs:

- Desktop Chrome 138 or newer on Windows 10/11, macOS 13+, Linux or a Chromebook Plus
- 22 GB of free disk space on the drive with your Chrome profile
- A GPU with more than 4 GB of video memory, or 16 GB of RAM and 4 CPU cores
- An unmetered connection for the one-time model download

It officially supports English, Spanish, French, German and Japanese email.

**Your own Gemini key (optional).** For computers that can't run the model, or for other languages. The open thread is then sent to Google when you use an AI feature, and Google may use free-tier data to improve its products. The panel always shows which engine is active, and never switches on its own.

## Limits

- Reads only the thread you have open, and only its expanded messages.
- Safety checks are hints. No warning does not mean an email is safe.
- AI makes mistakes. Check drafts, dates and answers.
- Gmail can change its page layout and break reading. All selectors are in `src/content/gmail.js`.
- Reminders appear only while Chrome is running. Missed ones appear when it starts.

## Development

Needs Node 22 or newer. `jsdom` is the only development dependency, and nothing is added to the extension itself.

```sh
npm install
npm test
```

See [CONTRIBUTING.md](CONTRIBUTING.md), [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

Not affiliated with or endorsed by Google. Gmail, Chrome and Gemini are trademarks of Google LLC. Licensed under [MIT](LICENSE).
