# Project Radar

Git-native project targets, tickets, deadlines and dashboards. Tickets are Markdown files in `.plan/`.

## Layout

```
packages/core   shared logic (parse tickets, compute progress/overdue)
packages/cli    `radar` command line tool
apps/web        React + Vite web app (PWA/offline next)
apps/desktop    Tauri wrapper (to add)
```

See SETUP-A-TO-Z.md for the full steps, INSTALL.md (run locally) and DEPLOY.md (publish).

## Old setup notes

1. Install Node.js LTS, Git and VS Code.
2. Unzip into a plain folder such as `C:\dev\project-radar` (avoid OneDrive-synced folders).
3. In that folder: `git init`, then `npm install`.
4. Create an empty public repo `project-radar` on GitHub (Aadityum), then:
   `git remote add origin https://github.com/Aadityum/project-radar.git`, `git add .`, `git commit -m "Initial scaffold"`, `git push -u origin main`.
5. Try the CLI: `npm run radar -- init "Demo"` then `npm run radar -- add "First task"`.
6. Run the web app: `npm run web`, open the URL, click "Open .plan folder" and pick the folder created in step 5 (Chrome/Edge).

## Next

- CLI to use `plan-core` (remove duplicated code)
- PWA offline support, ticket create/edit in the web app
- Desktop app with Tauri (needs Rust installed)
- Phone interface later (Capacitor)

## Icons

Source: `apps/web/public/ProjRadar.svg`. Generated: `ProjRadar-{16,32,48,180,192,512,1024}.png` and `ProjRadar.ico` (favicon). Use `ProjRadar-1024.png` as the source for Tauri and Capacitor app icons.
