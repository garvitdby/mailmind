# Microsoft Edge Add-ons listing

Copy these into [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/public/login). The upload package is built with:

```sh
git archive --format=zip -o dist/mailmind-edge-v0.1.1.zip HEAD manifest.json src icons LICENSE
```

## Properties

- **Category:** Productivity
- **Website:** leave empty
- **Support contact:** https://github.com/garvitdby/mailmind/issues
- **Mature content:** No

## Store listing (English)

**Description**

> MailMind checks the Gmail thread you have open and helps you deal with it. It opens in the side panel, next to your email.
>
> WORKS WITHOUT AI
> • Safety check: points out misleading links, lookalike senders, risky attachments and pressure tactics, and explains why.
> • AI Injection Shield: finds text hidden in an email to manipulate AI assistants, and shows it to you.
> • Quick find: picks out a date and time, then opens a filled-in Google Calendar page or saves an .ics file.
>
> WITH YOUR OWN GEMINI API KEY
> • Promise Tracker: lists what you promised and what others promised you, with the source sentence and a reminder.
> • Summaries, reply drafts, answers about the thread, and translation.
>
> These features need a Gemini API key, which you create yourself with Google. Google offers a free tier with limits. When you use one of these features, the open thread is sent to Google. Nothing is sent until you add a key and agree in Settings.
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
> MailMind is an independent project, not affiliated with or endorsed by Google. Gmail, Gemini and Google Calendar are trademarks of Google LLC.

**Search terms:** gmail, phishing check, email summary, reply drafts, email safety, prompt injection, email reminders

**Images** (in this folder): `logo-300.png`, `tile-440x280.png` (small tile), and `screenshot-1` to `screenshot-4`

## Privacy

**Single purpose**

> Help the user understand and act on the Gmail thread they have open: check it for scams, and optionally summarize it, draft a reply, and save events and promises from it.

**Permission reasons**

| Permission | Reason |
|---|---|
| `sidePanel` | Shows MailMind next to the open email. This is its main interface. |
| `storage` | Saves the user's settings, optional API key, and the promises they choose to save, in the browser profile. |
| `alarms` | Schedules a reminder on the due date of a saved promise. |
| `notifications` | Shows that reminder. |
| `https://mail.google.com/*` | Reads the open thread to check it, and inserts a draft into the reply box when the user presses Insert into Gmail. |
| `https://generativelanguage.googleapis.com/*` (optional) | Sends the open thread to Google's Gemini API, only after the user adds a key, agrees, and uses an AI feature. Requested at that moment, not at install. |

**Remote code:** No. All code is in the package. The Gemini API returns data, which is shown as plain text and never run.

**Data usage:** tick *personal communications*, *personally identifiable information* (names and email addresses in the thread), and *authentication information* (the optional API key), or the closest options shown.

**Privacy policy:** https://github.com/garvitdby/mailmind/blob/main/PRIVACY.md

## Notes for certification

> MailMind has no account of its own. You need any Gmail account.
>
> 1. Send the test account an email with this text: "Urgent: verify your account within 24 hours. Can we have a call tomorrow at 4 pm?"
> 2. Open that email in Gmail and click the MailMind toolbar icon. If Gmail was open before you installed MailMind, reload it first.
> 3. Overview > Safety check shows "Pressure plus money or passwords".
> 4. Event > Quick find fills in tomorrow's date and 16:00. "Open in Google Calendar" opens a filled-in page.
>
> Buttons that need AI are disabled until a key is added. This is expected, and a notice in the panel explains it. To test them, create a free key at https://aistudio.google.com, then open Settings, choose "My own Gemini API key", paste the key, tick the consent box and save. We do not include a key because each user supplies their own.
