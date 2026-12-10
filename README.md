# NotesNest

NotesNest is a browser-based study companion for planning coursework, organizing study materials, and preparing for exams. It is a Next.js application with local, device-specific storage; there is no account system or cloud sync configured.

## App sections

### Home (`/`)

- Shows a live countdown to the next upcoming exam when one has been added.
- Provides quick links to Study Assistant, Study Timer, and Calendar.
- Includes a quick light/dark theme toggle.

### Study Assistant (`/assistant`)

- Paste study material or add files and folders. Text input supports up to 250,000 characters. Supported materials include PDF, image, TXT, Markdown, and CSV files; visual uploads are limited to 10 files and 15 MB total.
- PDF pages are read for their text. Diagrams, charts, flowcharts, and scanned pages can be interpreted from their visual content.
- Generate one of three study outputs: a revision summary, structured flashcards, or an exam answer. Exam answers can be tailored to a question and mark count.
- Turn on **Explain with examples** and optionally request a diagram or flowchart for written answers. Generated Mermaid diagrams are rendered graphically.
- Study flashcards one at a time: reveal the answer, move between cards, and mark each card **Known** or **Need practice**. Save the deck to Files.
- Refine written answers to be simpler, shorter, or more detailed. Save summaries and exam answers to Study History and reopen them later.
- Download the current response as PDF or Word.

### Calendar (`/calendar`)

- Browse by month, jump back to Today, and select a date.
- Add study tasks to a date, with optional subject and due time. Mark tasks complete or delete them.
- Add exams with a title, subject, date, time, and optional location. Delete exams when they are no longer needed.
- See task and exam markers on calendar days, then view that day's tasks and exams together.
- The next upcoming exam also feeds the countdown on Home.

### Files (`/files`)

- Manage saved assistant responses, flashcard decks, notes, and uploaded study files in one place.
- Create folders and notes; upload PDF, TXT, Markdown, CSV, and supported image files.
- Browse all files, unfiled items, or one folder. Search file names and content, and filter by type.
- Select multiple items and move them together into a folder or back to Unfiled. You can also rename an item, change its folder, preview it, or delete it.
- Preview saved answers with formatted text and rendered diagrams, open flashcard decks, and view uploaded PDFs and images.
- Deleting a folder leaves its items saved and moves them to Unfiled.

### Study Timer (`/timer`)

- Run a stopwatch for a study session and label it with a subject and topic.
- Start, pause, resume, reset, and save a session. Resetting time that has not been saved asks for confirmation.
- Use **Space** to start or pause/resume; use **Esc** to reset while paused.
- Review saved sessions with their duration, subject, topic, and date; see total study time and delete sessions you no longer need.

### Settings (`/settings`)

- Set and save a display name.
- Switch between light and dark themes.
- View the app name and version.

### Navigation

The same six sections are available from the collapsible desktop sidebar and the mobile bottom navigation.

## Tech stack

| Layer | Technology | Role in NotesNest |
| --- | --- | --- |
| App framework | Next.js 15 App Router | Page routing, layouts, client-rendered screens, and server API route handlers. |
| UI | React 19 | Interactive pages and reusable interface components. |
| Language | TypeScript 5.8 | Typed application code and data models. |
| Styling | Tailwind CSS 4, PostCSS, and custom CSS | Responsive layout, utility styling, and theme styles. |
| Server/API | Next.js Route Handler on the Node.js runtime | Keeps the Gemini API request and secret key on the server. |
| AI provider | Google Gemini Developer API, free tier | Generates revision summaries, flashcards, and exam answers. Default model: `gemini-3.1-flash-lite`; there is no paid fallback. |
| Diagram rendering | Mermaid 12 | Converts generated diagram and flowchart definitions into SVG visuals. |
| PDF input | PDF.js (`pdfjs-dist`) | Extracts searchable text from uploaded PDF pages. |
| PDF/Word output | jsPDF and `docx` | Creates downloadable study responses in PDF and Word formats. |
| Browser persistence | `localStorage` and IndexedDB | Stores study data, folders, preferences, and uploaded PDF/image blobs on the current browser and device. |
| Development tools | npm, ESLint, and TypeScript | Installs dependencies and provides the scripts listed below. |

## Requirements

- Node.js and npm.
- A Gemini API key for AI generation. NotesNest uses the Gemini free tier; manage your own quota in Google AI Studio.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Configure Gemini

Create a `.env.local` file in the project root and add your Gemini API key:

```text
GEMINI_API_KEY=your_gemini_api_key
```

The API route uses `gemini-3.1-flash-lite` by default. To select a different Gemini model available to your account, set `GEMINI_MODEL` in `.env.local`. Restart the development server after changing environment variables.

Keep `.env.local` private: it is ignored by Git and must never be committed or shared. Notes and attached materials are sent to Google only when you choose **Generate**. Google may use free-tier prompts to improve its products; review Google's current terms before sending sensitive material.

## Other commands

```bash
npm run build
npm run start
npm run lint
```

## Data storage

Study records and preferences are stored in this browser's `localStorage`. Uploaded PDF and image files use IndexedDB. Data stays on this browser and device; there is no account-based cloud sync. Clearing the browser's site data removes locally stored NotesNest content.
