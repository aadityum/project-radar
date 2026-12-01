# Project Radar: setup from A to Z (Mac)

Two repos: **project-radar** (PUBLIC, the app code) and **my-projects** (PRIVATE, your tickets). Replace `<username>` with your GitHub username.

## A. Check tools
```
git --version
node -v          # 18 or higher
```
Install **Xcode** from the Mac App Store, open it once and accept the license, then run `xcode-select --install`.

## B. Run it locally
```
cd ~/dev/project-radar
npm install
npm run web
```
Open http://localhost:5173. Stop with Ctrl+C.

## C. Create the PUBLIC app repo
1. On github.com click New repository. Name: `project-radar`. Visibility: **Public**. Do not add a README. Create.
2. In Terminal, in the project folder:
```
git init -b main
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/<username>/project-radar.git
git push -u origin main
```
(If git asks you to sign in, use the browser prompt or a personal access token, not your password.)

## D. Publish the website (GitHub Pages)
1. Repo, Settings, Pages, Source: **GitHub Actions**.
2. Repo, Actions tab: wait for "Deploy to GitHub Pages" to turn green (re-run it if it ran before you enabled Pages).
3. Your app: `https://<username>.github.io/project-radar/`
Blank page? The repo name must be `project-radar`, or edit `BASE_PATH` in `.github/workflows/deploy.yml`.

## E. Create the PRIVATE data repo and token
1. New repository, name `my-projects`, visibility **Private**, tick **Add a README** (it must not be empty).
2. GitHub, Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token. Expiry 90 days (set a reminder), Only select repositories: `my-projects`, Permissions: **Contents: Read and write**. Copy the token.

## F. Use the website
Open the Pages link, Connect a GitHub repo: username, `my-projects`, branch `main`, the token. Tap + New project. On your phone open the same link and Add to Home Screen.

## G. Build the iOS app in Xcode
The iOS app wraps the same web app (Capacitor). Folder mode does not work inside it; it uses the GitHub connection.
```
cd ~/dev/project-radar/apps/web
npm install @capacitor/core @capacitor/ios
npm install -D @capacitor/cli
npm run build
npx cap add ios
npx cap sync ios
npx cap open ios
```
(If it asks for CocoaPods: `sudo gem install cocoapods` or `brew install cocoapods`, then repeat `npx cap sync ios`.)

In Xcode:
1. Click the **App** project, then target **App**, tab **Signing & Capabilities**: tick Automatically manage signing, choose your **Team**. Bundle Identifier: `com.adibotz.projectradar`.
2. Icon: left sidebar, App, Assets, **AppIcon**; drag in `apps/web/ios-assets/ProjRadar-ios-1024.png` (square, no transparency, as Apple requires).
3. Pick your iPhone (cable, enable Developer Mode on the phone) or a Simulator and press **Run**.
4. First launch: Connect a GitHub repo, same details as step F.
5. TestFlight: Product, Archive, Distribute App, App Store Connect, Upload; then add yourself as an internal tester in App Store Connect.

## H. Push changes (daily workflow)
```
cd ~/dev/project-radar
git status
git add .
git commit -m "Describe the change"
git push
```
- The website updates by itself after each push (watch the Actions tab).
- iOS app: `npm run ios` from the project root, then Run in Xcode. Commit the `apps/web/ios` folder too.
- Another computer: `git pull`, then `npm install`.
- Your tickets are saved to `my-projects` automatically as commits. To back them up locally: `git clone https://github.com/<username>/my-projects.git ~/dev/my-projects`.

## I. If something goes wrong
- **401 or 404 from GitHub:** token expired, wrong repo name, or token not given access to `my-projects`.
- **Empty repo error:** add a README to `my-projects`.
- **Blank page on Pages:** repo name or `BASE_PATH` mismatch.
- **Changes not live:** check the Actions tab for a red cross.
- **Xcode signing error:** choose your Team and make sure the Bundle Identifier is unique.
- **Token gone in the iOS app:** iOS can clear web storage; connect again.

## Security
See SECURITY.md. Enable branch protection, secret scanning and private vulnerability reporting in the repo settings.

## Still to add
Offline caching, conflict warnings, passcode lock, token expiry reminder, planning sheet, timeline, automations, API and AI.
