# Chrome Web Store listing

Copy these into the [Developer Dashboard](https://chrome.google.com/webstore/devconsole). The upload package is built with:

```sh
git archive --format=zip -o dist/mailmind-chrome-v0.1.1.zip HEAD manifest.json src icons LICENSE
```

The name and short summary come from `manifest.json`.

## Store listing

**Description**

> MailMind checks the Gmail thread you have open and helps you deal with it. It opens in the side panel, next to your email.
>
> WORKS WITHOUT AI
> • Safety check: points out misleading links, lookalike senders, risky attachments and pressure tactics, and explains why.
> • AI Injection Shield: finds text hidden in an email to manipulate AI assistants, and shows it to you.
> • Quick find: picks out a date and time, then opens a filled-in Google Calendar page or saves an .ics file.
>
> WITH AI
> • Promise Tracker: lists what you promised and what others promised you, with the source sentence and a reminder.
> • Summaries, reply drafts and answers about the thread.
> • Translation of the newest email.
>
> YOU CHOOSE THE AI
> • On-device (default): uses the AI model built into Chrome, so email text stays on your computer. It needs 22 GB of free disk space, a one-time model download, and either a GPU with more than 4 GB of video memory or 16 GB of RAM and 4 CPU cores. It supports English, Spanish, French, German and Japanese.
> • Your own Gemini API key (optional): for other computers and languages. The open thread is sent to Google when you use an AI feature. Nothing is sent until you add a key and agree in Settings.
> MailMind shows which one is active and never switches on its own.
>
> YOU STAY IN CONTROL
> • MailMind never sends email. You check each draft and press Send yourself.
> • No MailMind account, server, ads or tracking.
> • Open source under the MIT license.
>
> GOOD TO KNOW
> • It reads only the thread you have open, and only its expanded messages.
> • Safety checks are hints. No warning does not mean an email is safe.
> • AI makes mistakes, so check drafts and dates.
>
> MailMind is an independent project, not affiliated with or endorsed by Google. Gmail, Chrome, Gemini and Google Calendar are trademarks of Google LLC.

- **Category:** the closest option to Productivity or Tools
- **Language:** English
- **Homepage URL:** https://github.com/garvitdby/mailmind
- **Support URL:** https://github.com/garvitdby/mailmind/issues
- **Mature content:** No

**Images** (in this folder): `icon-128.png` (store icon), `tile-440x280.png` (small promo tile), and `screenshot-1` to `screenshot-4`

## Privacy practices

**Single purpose**

> Help the user understand and act on the Gmail thread they have open: check it for scams, and optionally summarize it, draft a reply, and save events and promises from it.

**Permission justifications**

| Permission | Justification |
|---|---|
| `sidePanel` | Shows MailMind next to the open email. This is its main interface. |
| `storage` | Saves the user's settings, optional API key, and the promises they choose to save, in the browser profile. |
| `alarms` | Schedules a reminder on the due date of a saved promise. |
| `notifications` | Shows that reminder. |
| Host permission | `https://mail.google.com/*`: reads the open thread to check it, and inserts a draft into the reply box when the user presses Insert into Gmail. `https://generativelanguage.googleapis.com/*` (optional, requested only when the user sets up Gemini): sends the open thread to Google's Gemini API, only after the user adds a key, agrees, and uses an AI feature. |

**Remote code:** No, I am not using remote code. All code is in the package. The Gemini API returns data, which is shown as plain text and never run.

**Data usage:** tick *Personally identifiable information*, *Authentication information* (the optional API key), *Personal communications* and *Website content*. Data handled only on the user's computer must be disclosed too.

**Certifications:** tick all three. MailMind does not sell data, use it for anything unrelated, or use it for credit decisions.

**Privacy policy:** https://github.com/garvitdby/mailmind/blob/main/PRIVACY.md

## Distribution

Free, Public, All regions.

## Test instructions

> MailMind has no account of its own. You need any Gmail account.
>
> 1. Send the test account an email with this text: "Urgent: verify your account within 24 hours. Can we have a call tomorrow at 4 pm?"
> 2. Open that email in Gmail and click the MailMind toolbar icon. If Gmail was open before you installed MailMind, reload it first.
> 3. Overview > Safety check shows "Pressure plus money or passwords".
> 4. Event > Quick find fills in tomorrow's date and 16:00. "Open in Google Calendar" opens a filled-in page.
>
> AI buttons stay disabled until AI is ready. A notice in the panel explains what to do: download Chrome's built-in model if the computer supports it, or add a free Gemini key from https://aistudio.google.com in Settings.
