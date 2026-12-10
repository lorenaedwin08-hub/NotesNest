# NotesNest

NotesNest is a study companion for organizing coursework and preparing for exams. It includes a calendar, tasks, reminders, a study timer, saved files and folders, and an AI study assistant.

## Features

- Track exams, study tasks, reminders, and focused study sessions.
- Create notes and folders, organize saved work, and upload study materials.
- Generate revision summaries, structured flashcards, and exam answers from your notes.
- Ask for examples and optional diagrams or flowcharts; diagrams are displayed graphically.
- Export assistant responses as PDF or Word documents.
- Use light or dark theme and choose a preferred time format.

## Tech stack

- **Framework:** Next.js 15 using the App Router and server route handlers.
- **UI:** React 19 with TypeScript 5.8.
- **Styling:** Tailwind CSS 4 with project-specific CSS.
- **AI:** Google Gemini Developer API, called from a Next.js server route. The default model is `gemini-3.1-flash-lite`; the app is configured for Gemini's free tier and has no paid fallback.
- **Diagrams:** Mermaid, rendered as SVG in the assistant and saved-file views.
- **Study material parsing:** PDF.js (`pdfjs-dist`) for PDF text extraction; browser file APIs for image uploads.
- **Exports:** jsPDF for PDF files and `docx` for Word documents.
- **Local persistence:** `localStorage` for study data and preferences; IndexedDB for uploaded PDF and image blobs.
- **Package manager / scripts:** npm (`dev`, `build`, `start`, and `lint`).

## Requirements

- Node.js and npm.
- A Gemini API key for AI generation. NotesNest uses the Gemini free tier; configure your own quota and usage limits in Google AI Studio.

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

The API route uses `gemini-3.1-flash-lite` by default. To select a different Gemini model available to your account, you can also set `GEMINI_MODEL` in `.env.local`.

Restart the development server after changing environment variables. Keep `.env.local` private: it is ignored by Git and must never be committed or shared. AI requests send the notes and attached study materials to Google only when you choose **Generate**. Free-tier prompts may be used by Google to improve its products; review Google's current terms before sending sensitive material.

## Other commands

```bash
npm run build
npm run start
npm run lint
```

## Data storage

Study information and preferences are stored in the browser on this device. Uploaded PDF and image files use browser IndexedDB storage. Clearing browser site data removes locally stored NotesNest content. There is no account-based cloud sync configured.
