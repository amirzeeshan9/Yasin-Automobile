# Yasin Automobiles

The original cinematic, responsive React + JavaScript site, including the updated Yasin logo and Amir Zeeshan developer signature. This export supports both a full local backend and a static GitHub Pages website. The live hosted site is unchanged.

## 1. Run in VS Code (Windows, macOS or Linux)

Install [Node.js 22 or newer](https://nodejs.org/) and Git. Extract the ZIP and open the **Yasin_Automobiles** folder in VS Code (the folder containing package.json). Select Terminal → New Terminal.

```bash
node -v
npm install
npm run dev
```

Open **http://localhost:5173**. The development command builds the code and starts the frontend and backend together. Keep the terminal running; press Ctrl+C to stop. After source edits, restart the dev command to rebuild.

For a busy port:

```bash
npm run dev -- --port 5174
```

Then open http://localhost:5174.

On Windows, if PowerShell blocks npm.ps1 with an execution policy error, select **Command Prompt** from VS Code's terminal profile menu and run the same commands there; no system security settings need changing.

### Local workshop administration

Click **Workshop access** at the bottom of the local website. The local-only example passphrase is `preview-demo`. Booking requests are stored in `data/bookings.json` and retained between local server restarts. This file and all environment files are excluded from Git. Treat real customer information as private.

For a private local passphrase in PowerShell:
```powershell
$env:ADMIN_PASS = "replace-with-your-own-long-private-passphrase"
npm run dev
```

The local server binds to localhost and is for personal development, not public production. On a new machine its bookings database starts empty. For production, use a protected server and persistent database with a new secret.

## 2. Push the source code to GitHub

Create a new repository on GitHub called **Yasin-Automobiles**. For free public GitHub Pages hosting, choose Public. A public repo also exposes your source code and the shop contact details included in the website. Do not publish private secrets or customer records. Leave the new repository empty (don't add a README or license at creation).

In the VS Code terminal, inside the folder containing package.json:
```bash
git init
git add .
git commit -m "Initial Yasin Automobiles website"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/Yasin-Automobiles.git
git push -u origin main
```

Replace YOUR-USERNAME with your actual GitHub username. Authenticate through GitHub if prompted. If you receive a missing identity error, configure your Git author name and email first.

For an existing repo, use its existing local clone. Copy the new source into it without deleting its .git directory, then add, commit, and push. Do not force-push.

## 3. Get your public website link

A GitHub Actions workflow is included at `.github/workflows/pages.yml`. It builds and tests the frontend, then publishes the static output.

1. Open your GitHub repository → **Settings** → **Pages**.
2. Under **Build and deployment**, choose **GitHub Actions** as Source.
3. Select the repository's **Actions** tab, choose the workflow "Deploy Yasin Automobiles to GitHub Pages", then use **Run workflow** on main if a new run did not start automatically.
4. When deployment is successful, open **Settings → Pages** and click **Visit site**. The address should be similar to https://YOUR-USERNAME.github.io/Yasin-Automobiles/.

Every later push to the main branch automatically rebuilds and redeploys. Do not select "Deploy from a branch" or open raw JSX files on GitHub to view the website.

### What works where?

| Feature | VS Code local server | GitHub Pages |
|---|---|---|
| Cinematic UI, responsive animations, photos and logos | Yes | Yes |
| Services and contact links | Yes | Yes |
| Appointment request | Saved to local database | Prepare and send WhatsApp message |
| Booking tracking | Reference + phone | Contact workshop on WhatsApp or phone |
| Workshop access/admin | Yes, local passphrase | Not available on static hosting |
| Automatic confirmation, payments, SMS/email notifications | Not configured | Not configured |

GitHub Pages hosts static files, not the Node.js or Cloudflare backend. The public booking form prepares a WhatsApp message and asks the visitor to send it. It does not invent a booking reference or falsely claim a booking was saved. If you want public online database-backed bookings and admin access, deploy the backend to a compatible server; GitHub Pages alone cannot provide those features. In production the Cloudflare Worker build uses the DB binding and ADMIN_PASS secret, and the D1 schema is provided in drizzle/0000_booking.sql.

## 4. Build and verify

```bash
npm run build
npm test
```

The frontend output is in dist/ (including index.html and all assets) and the server Worker output is in dist-server/index.js. The included test suite checks the static output plus booking, tracking, authorization and database persistence on an isolated local server.

## Project structure

- src/app.jsx: React UI and interactive behavior
- src/style.css: cinematic styling and responsive design
- src/business.js: business contact details and service content
- src/worker.js: API (booking, tracking, workshop admin)
- src/index.html: HTML entry point
- public/: logos, favicon and photographs
- dev.mjs: local HTTP server and local file-backed database
- build.mjs: builds static and server bundles
- drizzle/0000_booking.sql: production D1 table migration
- tests/: automatic verification
- .github/workflows/pages.yml: automatic GitHub Pages deployment

The photography is illustrative stock photography, not photos of the actual garage. See PHOTO-CREDITS.md for attribution. 
