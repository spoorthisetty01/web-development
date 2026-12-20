# InternLedger — Internship Eligibility Tracker

InternLedger is a responsive web application for logging internship postings with application deadlines, stipends, and required skills. It automatically checks each posting against your personal eligibility profile and helps you track every application from saved draft to final offer.

## Features

- **Postings Table & Pipeline Board**: Toggle between a sortable high-density data table (sort by company, deadline, stipend, or skill match) and a drag-and-drop status board (`Saved`, `Applied`, `Assessment`, `Interview`, `Offer`, `Rejected`, `Withdrawn`).
- **Deterministic Eligibility Checking**: Configure your GPA (4.0, 5.0, or 10.0 scale), graduation year, degree/major, work authorization, and skills inventory. Every posting is evaluated rule-by-rule with clear verdicts (`Eligible`, `Partial Match`, `Skill Gap`, or `Ineligible`) and skill alias normalization (e.g., `JS`/`JavaScript`, `TS`/`TypeScript`, `Node`/`Node.js`, `Postgres`/`PostgreSQL`).
- **Deadlines Calendar & Agenda**: View upcoming and overdue deadlines in chronological order or browse them on an interactive monthly calendar grid.
- **Skills Gap & Stipend Comparison**: See which missing skills unlock the highest number of active postings with one-click addition to your profile, alongside a normalized monthly stipend comparison (approximate USD equivalents for cross-currency and hourly/weekly/total stipends).
- **Slide-Over Detail Drawer**: Inspect rule-by-rule eligibility checks, add missing skills directly, edit notes, open validated external posting links, duplicate entries, or delete with an Undo toast.
- **Local Persistence & Backups**: All data is saved automatically in browser `localStorage`. Export formula-safe CSV spreadsheets or full JSON backups, and import JSON backups using either **Merge new** or **Replace all**.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 8**
- **Tailwind CSS v4**
- **lucide-react** icons
- Fonts: `Plus Jakarta Sans`, `DM Sans`, and `JetBrains Mono`

## Project Structure

```text
src/
├── components/
│   ├── DeadlinesView.tsx    # Monthly calendar and upcoming deadlines agenda
│   ├── ErrorBoundary.tsx    # Runtime error boundary fallback UI
│   ├── MetricsStrip.tsx     # Summary KPI ledger (roles, eligible, due soon, avg stipend)
│   ├── PostingDrawer.tsx    # Slide-over detail view with eligibility breakdown and notes
│   ├── PostingModal.tsx     # Validated create/edit internship posting modal
│   ├── PostingsBoard.tsx    # Drag-and-drop application pipeline board
│   ├── PostingsTable.tsx    # Sortable, responsive data grid
│   ├── ProfileView.tsx      # Eligibility profile editor and CSV/JSON import-export
│   └── SkillsView.tsx       # Missing skill demand ranking and stipend comparison
├── data/
│   └── seedData.ts          # Default profile and sample internship postings
├── hooks/
│   └── useTrackerStore.ts   # localStorage state store with undo and backup helpers
├── types/
│   └── internship.ts        # Shared TypeScript interfaces and status constants
├── utils/
│   ├── eligibility.ts       # Deterministic eligibility rules and skill-gap aggregator
│   └── format.ts            # Local date handling, stipend math, URL validation, CSV/JSON helpers
├── App.tsx                  # Workspace layout, navigation, search, and filters
├── index.css                # Tailwind v4 theme tokens and base styles
└── main.tsx                 # Application entry point
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm

### Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. (Optional) Copy the environment example file:
   ```bash
   cp .env.example .env.local
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```
   The app runs on `http://localhost:3000`.

### Available Scripts

- `npm run dev` — Start the Vite development server on port 3000
- `npm run build` — Build the production bundle into `dist/`
- `npm run preview` — Preview the production build locally
- `npm run lint` — Run TypeScript type-checking (`tsc --noEmit`)

## Environment Variables

This application runs entirely in the browser using `localStorage` and does **not** require any API keys to function locally. Placeholder variables in `.env.example` (`GEMINI_API_KEY`, `APP_URL`) are retained only for compatibility with the hosting template. Never commit `.env` or `.env.local` files containing real secrets.

## Privacy & Data Storage

No external backend or account is required. All logged postings, notes, and eligibility criteria stay inside your browser's `localStorage`. Use **Eligibility Profile → Download JSON backup** to transfer data between devices or preserve a snapshot.
