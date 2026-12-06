# Soilwise — Smart Crop & Fertilizer Recommendation System

Soilwise helps farmers record farm plots and soil test readings, explore ranked crop options with transparent explanations, and review cautious, non-prescriptive soil next steps.

> **Informational Disclaimer:** Soilwise provides planning guidance based on an illustrative crop catalog and user-entered values. It does **not** replace a certified soil laboratory, local agronomist, or regional agricultural extension office.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide icons
- **Backend API:** Express (`server.ts`) with Zod validation and sliding-window rate limiting on `/api/*`
- **Database & Auth:** Firebase Authentication (Google Sign-In) + Cloud Firestore (`firestore.rules` owner-scoped security rules)
- **Validation & Testing:** Zod schemas + Node built-in test runner (`tsx --test`)

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in Google Maps / Gemini values (optional for Demo Mode):
   ```bash
   cp .env.example .env
   ```
3. Run unit tests:
   ```bash
   npm test
   ```
4. Start the development server on port `3000`:
   ```bash
   npm run dev
   ```
5. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Environment Variables

| Variable | Required for | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | Full-site AI translation (`/api/translate`) | Server-side only; never exposed to client |
| `VITE_GOOGLE_MAPS_API_KEY` | Interactive map picker | Browser key restricted by HTTP Referrers |
| `GOOGLE_MAPS_API_KEY` | Location geocoding & elevation (`/api/geo/resolve-location`) | Server-side Maps key |
| `VITE_ENABLE_DEMO_MODE` | Local Demo Mode | Defaults to `"true"` |
| `APP_URL` | Self-referential URLs | Defaults to `http://localhost:3000` |

## Firebase Database & Backup

- Firebase project configuration is stored in `firebase-applet-config.json`.
- Cloud Firestore stores user preferences (`/users/{userId}`), farm plots (`/users/{userId}/farms/{farmId}`), and soil assessments (`/users/{userId}/assessments/{assessmentId}`).
- Security rules in `firestore.rules` enforce verified Google account ownership (`request.auth.uid == userId && request.auth.token.email_verified == true`), strict field schemas, and server-side timestamps (`request.time`).
- In **Settings**, signed-in users can back up any locally created browser plots into Firebase Cloud Firestore or download a portable `.json` backup.

## Demo Mode Behavior

When exploring without signing in (or when choosing **Local Demo Mode** from the sign-in screen or **Explore a sample recommendation** on the landing page):
- Soilwise clearly displays a **Demo Mode** notice on every workspace screen.
- Seeded illustrative farms and assessments are loaded and persisted strictly in the browser's `localStorage` (`soilwise_demo_workspace_v1`).
- Demo mode never claims that records were saved to Firebase until you sign in and back them up.
