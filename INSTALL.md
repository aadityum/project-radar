# Install and run Project Radar (Windows)

1. Install **Node.js LTS** (nodejs.org), **Git** and **VS Code**. Check: `node -v` (18+) and `git --version`.
2. Unzip this project to `C:\dev\project-radar` (a normal folder, not OneDrive).
3. Open a terminal in that folder and run `npm install`.
4. Start the web app: `npm run web`, then open the link it prints (usually http://localhost:5173) in **Chrome or Edge**.
5. Click **Open workspace folder**. Try `sample-workspace` first. When the browser asks, allow it to edit files.
6. Track all your projects: make one folder (for example `C:\dev\projects` or a OneDrive folder), open it, then use **+ New project**. Each project becomes a subfolder with a `.plan` folder.
7. In a project: **+ New ticket**, click a ticket title to edit or delete it, use the dropdown on a card to move it between statuses, **+ Target** for milestones.
8. Next visit, use **Reopen last workspace** (the browser asks for permission again).
9. Optional CLI: `npm run radar -- add "Task" --due 2026-12-31` inside a project folder.
10. Optional: `git init` in your projects folder, push to a private GitHub repo to back up and sync.

Not built yet: planning sheet, timeline, automations, desktop app, offline PWA caching, API and AI.
