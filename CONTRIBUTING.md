# Contributing

1. Run `npm install` and `npm test`.
2. Load the folder in `chrome://extensions` and try your change on a real thread.
3. Add a test for any changed rule or parser, then open a pull request.

Please keep to these rules:
- No servers, tracking, paid services or runtime dependencies.
- Gmail selectors belong only in `src/content/gmail.js`.
- Phishing and shield rules need a test for a normal email that must **not** be flagged.
- Never put real email content, addresses or keys in tests or issues.
