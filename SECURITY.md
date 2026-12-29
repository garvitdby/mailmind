# Security

Please report vulnerabilities privately with **Security > Report a vulnerability** on GitHub, not in a public issue. Do not include real email content.

Design rules:
- Email text and AI output are untrusted. They are shown only with `textContent`.
- AI output never triggers an action. Every action needs a click, and nothing is ever sent for you.
- Text hidden from the reader is removed before AI sees the email. This lowers the risk of prompt injection but cannot rule it out.
- The API key is kept out of reach of the script that runs inside Gmail.
