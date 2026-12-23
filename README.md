# Dr. Denker Image Puzzle Web App

🎮 **[Speel / installeer de app](https://gvdvenis.github.io/dr-denker-app/?install)**: `https://gvdvenis.github.io/dr-denker-app/?install`

Open the link on your phone and the app offers to install itself: an *Installeren* button in Chrome, Edge and Samsung Internet; step-by-step instructions on iPhone/iPad (Share → *Zet op beginscherm*). Opened inside WhatsApp's own browser, it explains how to open the page in Chrome or Safari first. The same link is the one to share on WhatsApp and other socials: it shows a preview card with the Dr. Denker icon.

A Vue 3 + Vite-based interactive image puzzle web application with smooth animations, zoom/pan capabilities, and an elegant thumbnail carousel.

## Features

- **Responsive Grid Layout** - Adaptive column counts (5×8, 4×10, 2×20) across all devices
- **Interactive Zoom Dialog** - Click any image to open full-screen zoom view with smooth fade-in animation
- **Pan & Zoom Controls** - Pinch, scroll, and drag gestures via panzoom with constrained bounds
- **Thumbnail Carousel** - Swiper-based carousel with auto-sizing and smooth centering
- **Cross-Fade Transitions** - Smooth image transitions when switching between puzzle pieces
- **Internationalization (i18n)** - Multi-language support (English/Dutch) with automatic detection
- **Solution Input** - Floating action button with modal for submitting solutions
- **Single-Page Architecture** - No routing, pure Vue state management with dialog overlays
- **GitHub Pages Deployment** - Automated CI/CD with GitHub Actions

## Technology Stack

- **Vue 3.4+** - Composition API with TypeScript
- **Vite 5** - Lightning-fast build tooling
- **vue-i18n 9** - Internationalization with automatic language detection
- **Panzoom 9.4** - Smooth image zoom and pan with bounds
- **Swiper 12** - Touch-friendly carousel with loop mode
- **CSS Transitions** - Native Vue transitions for animations

## Project Structure

```
src/
├── components/
│   ├── PuzzleGrid.vue          # Responsive grid (5×8, 4×10, 2×20 layouts)
│   ├── ImageZoomView.vue       # Full-screen zoom dialog with panzoom
│   ├── ThumbnailCarousel.vue   # Auto-sizing carousel with fixed heights
│   └── SolutionButton.vue      # Floating solution input modal
├── locales/
│   ├── index.ts                # i18n configuration and language detection
│   ├── en.json                 # English translations
│   └── nl.json                 # Dutch translations
├── App.vue                     # Root component with zoom state management
├── main.js                     # Vue app initialization with i18n
└── style.css                   # Global styles and transitions

public/images/                  # Puzzle image assets (40 images)

.github/workflows/
└── deploy.yml                  # GitHub Actions deployment workflow
```

## Architecture Highlights

- **Single-Page Application**: No routing library - uses Vue's reactive state and v-if for dialog management
- **Prop/Emit Pattern**: Components communicate via props and events, not route parameters
- **Smooth Animations**: Fade-in transitions for dialog opening, cross-fade for image switching
- **Internationalization**: Automatic language detection (URL → localStorage → browser → default 'en')
- **Fixed-Height Carousel**: 130px (desktop) / 90px (mobile) with explicit thumbnail sizing (100px / 60px)
- **Panzoom Reinitialization**: Disposes and recreates panzoom instance on image change to handle DOM transitions

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

```bash
npm install
```

### Development

Start the development server:

```bash
npm run dev
```

The app will be available at `http://localhost:5173/dr-denker-app/`

Forum tips from roderik.net (the tips tab and the tips page) come from the `forum_tips` table in Supabase, which the app reads through the `forum_tips_since` function. The Edge Function `supabase/functions/scrape-forum-tips` fills it: every 5 minutes in December and January, but only within 60 minutes of the last tips request (`supabase/migrations/`). Most runs cost roderik.net one cached `304 Not Modified`. Check the scraper against the live forum with:

```bash
node supabase/functions/scrape-forum-tips/scrape.check.ts
```

### Build

Build for production:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Deployment

The project is configured for automatic deployment to GitHub Pages via GitHub Actions.

### Configuration

- **Base URL**: `/dr-denker-app/` (configurable in `vite.config.js`)
- **Deployment Target**: `gh-pages` branch
- **Build Output**: `dist/` folder

### Manual Deployment

1. Push to `main` or `master` branch
2. GitHub Actions automatically:
   - Installs dependencies
   - Builds the project
   - Deploys to GitHub Pages

## Usage

1. **Browse Grid** - Click on any puzzle piece to open the zoom dialog with fade-in animation
2. **Navigate While Zoomed** - Use the thumbnail carousel at the bottom to switch images with cross-fade
3. **Zoom & Pan** - Scroll/pinch to zoom; drag to pan (with bounds to keep image visible)
4. **Close** - Click the red ✕ button or press ESC to return to grid
5. **Submit Solution** - Click the "✓ Solution" button to submit your puzzle answer
6. **Switch Language** - Add `?lang=nl` or `?lang=en` to URL (persists in localStorage)

## Configuration Notes

- Repository name: `dr-denker-app` (used in base URL)
- Images: 40 PNG files in `public/images/`
- Solution validation: Client-side only (customizable in `SolutionButton.vue`)

## Privacy

The app works without an account and without sending anything about you. This section lists everything that does
leave your device, and how long it is kept. Everything is stored in a Supabase project in Frankfurt (EU).

### Anonymous usage counts

To see how many people play and which parts of the app they use, the app adds 1 to a few shared counters. There is
one counter per day for each thing it counts, shared by everybody (for example "puzzle 7 opened on 24 December: 31").
No record is kept per visit or per person.

What is counted, at most once per device per day:

- that the app was opened (and in which hour; that one at most once per hour), this week and this month, and
  whether this device was counted before
- the country the request comes from, as Cloudflare (Supabase's network) reports it from the IP address
- the app's language, and whether it runs as an installed app or in a browser
- which puzzles were opened, and for which puzzles an answer was typed (the puzzle number only, never the answer)
- whether the tips, the crossword, the story, sign-in, "What's new" or app install were used

What is not stored: IP addresses, a device ID, cookies, the answers you type, or anything else that could tell one
player from another. To count each thing only once a day, your device remembers what it already counted in its own
storage (`dr-denker-counted`); that list never leaves the device and is cleared each day. Counts are deleted after
13 months.

The code: `src/composables/useTelemetry.ts` (app) and `supabase/migrations/20261224000000_usage_counters.sql`
(database).

### With an account

Signing in is optional; it syncs your answers between devices. Stored for that, until the account is deleted:

- your e-mail address, and the player name and emoji you picked
- your answers per puzzle, with the time you last changed them
- the sign-in sessions of your devices (Supabase Auth)

The sign-in code is e-mailed by Brevo, which receives your e-mail address for that. To have your account and answers
deleted, open an issue on this repository or contact the maintainer.

### Forum tips

Tips are public comments from roderik.net, copied into the app's database. Reading them sends nothing about you
beyond the counts above.

## License

MIT
