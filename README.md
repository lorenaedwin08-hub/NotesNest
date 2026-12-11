# NotesNest

NotesNest is a student study assistant designed to help students organize study materials, plan their schedules, and prepare for exams. It combines AI-powered study tools, task management, file organization, and study-time tracking in one application.

## Features

### 1. Dashboard
- Displays a countdown to the next upcoming exam.
- Provides quick access to the Study Assistant, Study Timer, and Calendar.
- Includes a personalized greeting using the display name saved in Settings.
- Supports light and dark themes.
- Responsive layout for desktop and mobile devices.

### 2. AI Study Assistant
- Accepts pasted study notes and supported file uploads, including PDF, images, TXT, Markdown, and CSV.
- Generates AI-powered revision summaries.
- Creates structured question-and-answer flashcards.
- Generates exam answers based on the selected topic and mark allocation.
- Supports optional diagrams and flowcharts in generated answers.
- Allows users to refine written responses by making them simpler, shorter, or more detailed.
- Maintains study history and allows generated results to be saved.
- Exports study content as PDF or Word documents.

**Interactive Flashcards**
- Choose between 1 and 30 flashcards per generation.
- View one question at a time.
- Reveal and hide answers.
- Navigate using Previous and Next.
- Mark cards as **Known** or **Need Practice**.
- Track learning progress through card status counts.
- Save flashcard decks for later review.

### 3. Calendar
- Displays a monthly calendar with date navigation.
- Add, complete, and delete study tasks.
- Schedule exams with subject, date, time, and optional location.
- View tasks and exams associated with selected dates.
- Navigate directly to the current date.

### 4. Files
- Store notes, revision summaries, exam answers, flashcard decks, PDFs, and images.
- Create and manage folders.
- Upload supported study materials.
- Search files by name and content.
- Filter files by type.
- Rename, preview, move, and delete files.
- Move multiple items between folders.
- Review saved flashcards and their learning status.

### 5. Study Timer
- Track study sessions using a stopwatch.
- Record a subject and topic for each session.
- Start, pause, resume, reset, and save sessions.
- View session history and total study time.
- Use keyboard shortcuts:
  - **Space:** Start or pause/resume.
  - **Esc:** Reset while paused.

### 6. Settings and Personalization
- Set a preferred display name.
- Use the saved name in the greeting across the application.
- Switch between light and dark themes.
- View account and cloud-sync status.
- Sign in, sign out, and manage account access.

### 7. Authentication and Cloud Synchronization
- Email and password authentication through Supabase.
- Password reset support.
- Browser-only usage without an account.
- Synchronization of study records between signed-in devices.
- Import and merge existing browser data when signing in for the first time.
- Account-specific access controls for stored data and uploaded files.

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend Framework | Next.js 15 |
| UI Library | React 19 |
| Programming Language | TypeScript |
| Styling | Tailwind CSS 4, PostCSS, Custom CSS |
| AI Integration | Google Gemini Developer API |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| Cloud Synchronization | Supabase Realtime |
| File Storage | Supabase Storage |
| Database Security | Row Level Security (RLS) |
| Diagram Rendering | Mermaid.js |
| PDF Processing | PDF.js |
| PDF Export | jsPDF |
| Word Export | docx |
| Browser Storage | LocalStorage and IndexedDB |

## Architecture Overview

NotesNest uses Next.js for its application frontend and server-side API routes. The Study Assistant communicates with the Google Gemini API through a server-side endpoint.

Supabase provides authentication, database storage, file storage, and synchronization between signed-in devices. Browser storage maintains a local cache of study data and uploaded file references.

## Data and Privacy

- Signed-in users' study records are stored in Supabase PostgreSQL.
- Row Level Security policies restrict access to account-specific records.
- Uploaded PDFs and images are stored in a private Supabase Storage bucket.
- Browser storage maintains a local cache of study data.
- Study notes and attachments are sent to Google when the user selects **Generate** in the Study Assistant.
- Google may use prompts submitted through its free tier to improve its products. Users should avoid submitting sensitive or confidential information.

## macOS start script

The repository includes an executable `start-macos.sh` script for starting NotesNest on macOS.

From Terminal, open the NotesNest project folder and run:

```bash
./start-macos.sh
```

The script checks that Node.js 20 or newer and npm are available, installs dependencies with `npm ci` when `node_modules` is missing, and starts the development server with `npm run dev`. Keep the Terminal window open while using the app. The app is available at [http://localhost:3000](http://localhost:3000).

The script displays a reminder when `.env.local` is missing. Add your own private Supabase and Gemini settings to that file when those services are needed. Never commit `.env.local` or share its secret values.

[View the macOS start script](start-macos.sh).

## License

NotesNest is licensed under the [MIT License](LICENSE).

Copyright (c) 2026 Lorena Immaculate J.

---

**NotesNest — Organize. Learn. Prepare.**
