# Deploy Project Radar and use it on your phone

## 1. Publish the app (free, GitHub Pages)
1. Create a **public** repo named `project-radar` on GitHub and push this project to the `main` branch.
2. Repo Settings, Pages, Source: **GitHub Actions**.
3. Open the Actions tab and wait for "Deploy to GitHub Pages" to finish.
4. Your app is at `https://<your-username>.github.io/project-radar/`.
If you name the repo differently, change `BASE_PATH` in `.github/workflows/deploy.yml` to `/<repo-name>/`.
The public site contains only the app, never your data.

## 2. Create your private data repo
1. Create a **private** repo, for example `my-projects`.
2. GitHub, Settings, Developer settings, Personal access tokens, **Fine-grained tokens**: select only `my-projects`, permission **Contents: Read and write**.
3. Copy the token (shown once).

## 3. Connect on any device
Open the site, choose **Connect a GitHub repo**, enter your username, `my-projects`, branch `main` and the token. Use **+ New project** to create projects; each becomes a folder with a `.plan` folder in that repo and every change is a git commit.

## 4. Phone
Open the site in your phone browser, then Add to Home Screen. Settings has a Phone, Desktop or Auto layout switch.

## Notes
- The token is saved in that browser only. Do not use it on shared devices; Settings, Disconnect removes it.
- Folder mode (desktop Chrome or Edge only) still works for local, offline folders.
- Not built yet: offline caching of the app, planning sheet, timeline, automations, API and AI.
