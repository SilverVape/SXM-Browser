# 12 — Bounce Watcher & SMTP Email Notifications

## Overview
A background service (`mailer.cjs`) that watches all configured project directories for newly exported `.wav` bounces and automatically dispatches formatted email notifications via `nodemailer`—ideal for sending WIPs to collaborators, managers, or your own phone when exporting overnight.

---

## What We Built
1. **Recursive `.wav` Watcher (`startWatcher`)**:
   - Uses `chokidar.watch(globPaths, { ignored: /(^|[\/\\])\../, persistent: true, ignoreInitial: true })` watching `**/*.wav` across every configured `scanPaths` entry.
   - Automatically restarts cleanly (`currentWatcher.close()`) whenever scan paths are updated via `update-watcher` IPC.
2. **SMTP Transporter & Email Dispatch**:
   - Configured via `.env` (`dotenv`): `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and comma-separated `NOTIFICATION_EMAILS`.
   - On `add` event, extracts the project folder name and bounce filename (intentionally omitting full local filesystem paths for privacy) and sends both plain-text and HTML emails from `"SXM Browser"`.
   - Gracefully no-ops with a console log if SMTP credentials are not configured.

---

## Key Files
- `mailer.cjs` — `startWatcher`, `nodemailer` transporter
- `main.cjs` — starts `startWatcher(paths)` on `app.whenReady()` and on `update-watcher` IPC
