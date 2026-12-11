# NotesNest

NotesNest is a study companion for planning coursework, organizing study materials, and preparing for exams. It supports email accounts and cross-device sync through Supabase. Study data is private to the signed-in account.

## App sections

### Home (`/`)
- Shows a live countdown to the next upcoming exam.
- Provides quick links to Study Assistant, Study Timer, and Calendar.
- Includes a light/dark theme toggle.

### Study Assistant (`/assistant`)
- Paste study material or upload supported documents and images, including PDF, TXT, Markdown, and CSV files.
- Generate AI-powered revision summaries, flashcards, and exam answers tailored to a topic and mark count.
- For flashcards, choose the number of cards to generate (1–30). Gemini returns structured question-and-answer data for the interactive deck.
- Study one flashcard at a time: reveal or hide its answer, move between cards, and mark each card **Known** or **Need practice**.
- View progress counts for cards marked Known and Need practice.
- Refine written responses to be simpler, shorter, or more detailed.
- Save generated results and flashcard decks. Saved material is available from Files.
- Export supported written responses as PDF or Word.

### Calendar (`/calendar`)
- Browse by month, jump to Today, and select a date.
- Add tasks with an optional subject and due time; mark tasks complete or delete them.
- Add exams with title, subject, date, time, and optional location.
- See task and exam markers on calendar days. The next exam also appears as a countdown on Home.

### Files (`/files`)
- Manage saved answers, flashcard decks, notes, and uploaded study files.
- Create folders and notes; upload supported PDFs, TXT, Markdown, CSV, and image files.
- Browse all files, unfiled items, or a folder. Search names and content, and filter by file type.
- Select multiple items and move them into a folder or back to Unfiled. Rename, preview, move, or delete items.
- Review saved flashcard questions, answers, and Known / Need practice status.
- Preview written responses and open uploaded PDFs and images.
- Deleting a folder keeps its contents and moves them to Unfiled.

### Study Timer (`/timer`)
- Track a stopwatch session labelled with subject and topic.
- Start, pause, resume, reset, and save a session. Unsaved time requires confirmation before reset.
- Use **Space** to start or pause/resume and **Esc** to reset while paused.
- Review session duration, subject, topic, and date; see total study time and delete sessions.

### Settings (`/settings`)
- View the signed-in account and sync status, or sign out.
- Save a display name and switch between light and dark themes.
- View app information.

### Sign-in and cloud sync (`/login`)
- On a new browser, the sign-in screen appears first. Create an account or sign in with email and password; email confirmation may be required by the Supabase project settings. Choose **Continue without an account** to use browser-only storage until Supabase is configured. You can sign in later from Settings.
- Request a password reset by email.
- On first sign-in, NotesNest imports and merges the study data already in that browser into the account. Study records then sync between devices when signed into the same account.
- PDF and image blobs sync through a private Supabase Storage bucket. Other study data, folders, history, and preferences sync through Supabase Postgres and Realtime.
- Each account can access only its own database rows and files through Row Level Security (RLS). The app uses the Supabase publishable key with RLS; it does not use a service-role secret in the browser.

The same app sections are available from the collapsible desktop sidebar and the mobile bottom navigation.

## Tech stack

| Layer | Technology | Role in NotesNest |
| --- | --- | --- |
| App framework | Next.js 15 App Router | Page routing, layouts, server API route handlers, and authentication middleware. |
| UI | React 19 | Interactive pages and reusable interface components. |
| Language | TypeScript 5.8 | Typed application code and data models. |
| Styling | Tailwind CSS 4, PostCSS, and custom CSS | Responsive layout, utility styling, and themes. |
| Authentication | Supabase Auth and `@supabase/ssr` | Email/password accounts, password reset, and cookie-based Next.js sessions. |
| Cloud database | Supabase Postgres, RLS, and Realtime | Stores each user's study data and sends account-specific changes to signed-in devices. |
| Cloud files | Private Supabase Storage bucket with RLS | Syncs uploaded PDFs and images into a per-user storage path. |
| AI | Google Gemini Developer API, free tier | Generates revision summaries, structured flashcards, and exam answers through a server-side API route. No paid Gemini fallback is configured. |
| Diagram rendering | Mermaid 12 | Renders generated diagrams and flowcharts as SVG. |
| PDF input | PDF.js (`pdfjs-dist`) | Extracts searchable text from uploaded PDF pages. |
| PDF/Word output | jsPDF and `docx` | Creates downloadable study responses. |
| Browser cache | `localStorage` and IndexedDB | Keeps a local cache of study data and file blobs for the current browser. |
| Development tools | npm, ESLint, and TypeScript | Installs dependencies and runs the commands below. |

## Requirements

- Node.js and npm.
- A Supabase project for accounts, database sync, and file storage. The Supabase Free plan can be used to start; its quotas and inactivity behavior are set by Supabase and can change. See [Supabase plan limits](https://supabase.com/docs/guides/platform/billing-on-supabase).
- A Gemini API key for AI generation. NotesNest is configured to use the Gemini API free tier. Free-tier quotas and model availability are controlled by Google and can change; no paid fallback is configured.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Configure Supabase

1. Create a Supabase project on the plan you choose.
2. In its SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql). This creates the account-data table, per-user RLS policies, Realtime publication, and private `study-files` bucket policies.
3. In Supabase Authentication settings, enable email/password sign-in. Set the Site URL to `http://localhost:3000` and add these allowed redirect URLs:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/auth/reset-password`
4. Copy `.env.example` to `.env.local`, then enter your Supabase project URL and **publishable** key in `.env.local`. Keep that local file out of Git. Do not use a Supabase service-role/secret key in the browser or in a `NEXT_PUBLIC_` variable.
5. Add `GEMINI_API_KEY` to `.env.local` if you want to use AI generation. It remains a server-only secret. Optionally set `GEMINI_MODEL` to a model available to your Google AI Studio project. Restart the development server after changing environment settings.

## Deploy to Vercel

NotesNest is a Next.js app and can be deployed from the private GitHub repository with Vercel's Next.js support. See [Vercel's Next.js guide](https://vercel.com/docs/frameworks/nextjs).

1. Import `lorenaedwin08-hub/NotesNest` from GitHub in the Vercel dashboard. Keep the detected Next.js framework and default build settings.
2. Before deploying, add these environment variables to the Vercel project for **Production** (and **Preview** if you use preview deployments):
   - `NEXT_PUBLIC_SUPABASE_URL` — the Supabase project URL.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — the Supabase publishable key. Do not use a service-role or secret key here.
   - `GEMINI_API_KEY` — server-only Gemini key; required for Study Assistant generation. Do not prefix it with `NEXT_PUBLIC_`.
   - `GEMINI_MODEL` — optional model override, if configured.
3. Deploy the project. Vercel detects Next.js and builds it from the selected Git branch.
4. In Supabase **Authentication → URL Configuration**, set the Site URL to the Vercel production URL. Add `https://<your-vercel-domain>/auth/callback` and `https://<your-vercel-domain>/auth/reset-password` to Redirect URLs. Keep the localhost URLs for local development.
5. Redeploy after changing Vercel environment variables so the deployment receives the new values. See [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables).

Keep `.env.local` local and ignored by Git. Enter production values directly in Vercel Project Settings; never commit or share secret values.

## Other commands

```bash
npm run build
npm run start
npm run lint
```

## Data and privacy

Signed-in study records are stored in Supabase Postgres with RLS policies that scope rows to the account ID. Uploaded PDFs and images use a private Storage bucket with matching per-user access policies. The browser also keeps a local cache in `localStorage` and IndexedDB. When a different account signs in on the same browser, NotesNest replaces the previous account's local cache with the newly signed-in account's data.

Notes and attached study materials are sent to Google only when you choose **Generate**. Free-tier prompts may be used by Google to improve its products; review Google's current terms before sending sensitive material.
