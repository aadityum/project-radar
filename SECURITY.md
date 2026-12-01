# Security

## Reporting a vulnerability
Use GitHub's private reporting: repo, Security tab, Report a vulnerability. Please do not open a public issue.

## What is protected today
- The public repo holds only the app code. Your tickets live in a separate private repo.
- The GitHub token is encrypted on your device (AES-GCM, key from your passcode via PBKDF2, 600,000 rounds) and is held in memory only while unlocked. The app locks after 5 minutes of inactivity.
- The production build ships a Content-Security-Policy: only the app's own scripts run, and the only network destination is api.github.com. No third-party scripts.
- Dependabot and CodeQL scan the code weekly. Every ticket change is a git commit (audit trail).

## Known limits (be aware)
- This is a static site with no server, so there is no account system. Anyone who has your token AND your passcode (or can read memory on an unlocked device) can access the data.
- A weak passcode can be guessed offline if someone copies the browser storage. Use a long passphrase.
- Data is not end-to-end encrypted in the private repo (GitHub can read it). Do not store secrets in tickets.
- Not independently audited. Not recommended for other people's sensitive data until a backend, proper sign-in and a security review are added.

## Recommended settings
- GitHub: 2-factor or passkeys, fine-grained token on one repo only, 90-day expiry.
- Repo settings: enable branch protection on main, secret scanning and private vulnerability reporting.
- Back up with scripts/backup-my-projects.sh and keep a copy off GitHub.
