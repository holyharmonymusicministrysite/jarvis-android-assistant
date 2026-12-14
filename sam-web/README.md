# SAM Web Operator

A lightweight, installable, browser-based JARVIS workspace with Supabase email/password authentication and protected application views. No Termux, subscription, or build step is required to run the static app.

## Run it
Open `index.html` from a local web server or host the `sam-web` folder as a static website. HTTPS is required for service-worker installation and microphone permissions on most browsers. On Android Chrome, open the hosted site menu and choose **Install app** / **Add to Home screen**.

## Included
- Responsive command-centre UI for Android and desktop.
- Plan-first task queue: every supported action waits for explicit approval.
- Local notes and business records stored in browser localStorage, isolated per signed-in account.
- Supabase email/password registration, sign-in, sign-out and password recovery.
- Protected workspace views; Builder API requests require a verified account with an admin role.
- Exportable JSON backup and text-note download.
- User-selected local text/Markdown/JSON/CSV file preview; files are not uploaded.
- Browser voice input where SpeechRecognition is supported.
- Approved web-search handoff and Wikipedia summary lookup.
- PWA manifest and offline shell cache.

## Honest capability boundary
This is a working local operator workspace, not a general-purpose LLM. It does not contain GPT-class model weights, silently control Android/Windows, crawl the whole web, or perform payments/messages. Search and Wikipedia lookup require internet. Browser storage is device/browser-specific and can be cleared by the browser; export backups. A future model adapter can be added when a genuinely free inference source or local model runtime is available. Free public inference services cannot be guaranteed unlimited.

## Privacy
Local notes and records stay in this browser profile, isolated by Supabase user ID, unless the owner exports them. Supabase stores account identity and JARVIS profile roles. The browser uses only the project's publishable key and the user's short-lived Auth session; server-side Supabase secrets are never sent to the browser. No analytics or tracking SDK is included.