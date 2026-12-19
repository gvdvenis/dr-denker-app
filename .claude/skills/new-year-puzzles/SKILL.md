---
name: new-year-puzzles
description: Yearly update of the app to the new Dr. Denker Kerstpuzzel - images, answer grid, story page, optional upscaling, local preview.
disable-model-invocation: true
---

# New year's puzzles

Walk the user through updating the app to this year's puzzle, one step at a time. Finish each step's **done when** before starting the next, and show the user the result of every step that changes what players see. `YEAR` is the puzzle year (the edition published in December). Scripts live in `scripts/` next to this file; run them from the repo root so they find `sharp` in `node_modules`.

## 1. Workspace

The app deploys from `main`. Make a worktree of `main` beside the repo (`git worktree add ../dr-denker-app-main main`) when the current branch is not `main` or has uncommitted work, then `npm ci` in it.
**Done when** `npm run build` passes in the worktree.

## 2. Puzzle images

Last edition's images came from `https://roderik.net/lib/img/drdenker2026/{1..40}.png`. Try the same pattern with `YEAR`; when that 404s, ask the user for the source. Download all 40 into a fresh `/tmp/dd{YEAR}/` and check each is a real PNG (`file`).
**Done when** 40 PNGs exist and the user has confirmed they are this year's pictures (show a few).

## 3. Answer grid

Ask the user for the "antwoordblad": a photo/scan of the diagram page, or the lengths and positions as structured data. From an image:

`node .claude/skills/new-year-puzzles/scripts/read-grid.cjs <antwoordblad> public/answers.json`

It finds the coloured column, walks each row's cells and writes `answerLength` (cells in the row) and `solutionIndex` (0-based position of the coloured cell). It prints a table.

Fallback when the script fails, finds a row count other than 40, or the user supplies a layout it can't parse: read the grid yourself from the image. Crop it into bands of about 10 rows, zoom in, and per row count the cells left of the coloured column and the total cells. Write the same JSON format. Reading it yourself is also a good cross-check on the script's rows you are unsure of.
**Done when** there are exactly 40 rows and you have checked at least 6 rows against the picture yourself, including rows whose number label sits inside the coloured column (2026: rows 12, 21, 32) and the longest and shortest rows.

## 4. Story page

The same page carries Dr. Denker's story and the "Wat moet u doen?" / "Oplossen en inzenden" blocks, in the text columns beside the diagram. Transcribe them **verbatim** into `public/story-{YEAR}.html`, using last year's `public/story-*.html` as the template (same markup and styles). The story hides clues, so wording, odd grammar, punctuation and quote shapes (`„…”`, `‘…’`, `…`) stay exactly as printed. Crop and zoom the columns (about 3×) to read them.

- **Hyphens**: join a word split by a hyphen at a line end (`lees-/voer` → `leesvoer`); keep a hyphen that sits mid-line (`denk-beelden`). When a line-end split could be a real hyphenated word, list it for the user.
- **Paragraphs** follow the print: a first-line indent in print → `<p class="indent">`; a new paragraph after a heading or a short stand-alone line → plain `<p>`.
- **Info blocks**: both go in the one `<section class="info">`, each under its own `<h2>`. Leave out the QR codes and their captions; make the website address a link.

The book button under the grid button opens a popup (`src/components/StoryView.vue`) that loads `/dr-denker-app/story-{EDITION}.html` and shows its `<main>` in a newspaper layout. So the file name must match `EDITION` in `src/edition.ts` (step 5), and the page must keep the template's classes (`kicker`, `lead`, `indent`, `info`): the popup's styling hooks onto them.

**Done when** a second, independent transcription agrees word for word, and the user has proofread the page in the browser. For the second transcription, dispatch a subagent with the answer sheet and a text-free copy of the template (the page with the contents of `<main>` replaced by placeholders), then diff both pages' text word by word and settle every difference against the image. In 2026 this matched on all 748 words.

## 5. Year bumps

- `src/edition.ts`: `EDITION = {YEAR}`. The saved-answers key (`dr-denker-solutions-{EDITION}`) and the story button's link derive from it, so a new edition starts with an empty grid and opens the new story. Change it only for a new edition: a fix release within the same edition keeps it, so players keep their answers through the reload.
- `src/locales/nl.json`: the year in `meta.title` and `meta.description`.

**Done when** `git grep` for last year's number finds nothing player-facing.

## 6. Image quality check

The zoom view shows each image at up to 800px (`ImageZoomView.vue`). Check the source size with `file`. When the images are 800px or larger and look sharp, upscaling is unnecessary: tell the user and go to step 8. Otherwise show one at 800px and ask whether to upscale or skip.
**Done when** the user has chosen upscale or skip.

## 7. Upscaling (skippable)

See [UPSCALING.md](UPSCALING.md) for the setup, the 2026 model shoot-out and its pitfalls. In short:

1. **Key**: create an empty `~/.config/openrouter.key` (`chmod 600`) and open it in Windows Notepad (`notepad.exe "$(wslpath -w ~/.config/openrouter.key)"`) for the user to paste into. The key stays in that file: never print it or ask for it in chat.
2. **Samples**: run 2 images (2026 used #1, flat shapes plus lettering, and #15, detailed illustration plus clue text) through last year's winner, the current strongest image-output models on OpenRouter, and the faithful local model. Build a comparison with `scripts/compare.cjs`, copy it to the user's Windows Downloads folder and open it (`cmd.exe /c start "" "<windows path>"`). Give a verdict per model and the cost for all 40.
3. **Run all 40** with the model the user picks.
4. **Clue check**: build review sheets with `scripts/review-sheet.cjs` (5 pairs per sheet) and compare every pair yourself. Look for *clue drift*: any changed letter, sign (`-`, `=`, `+`, `•`), number, count of objects, arrow direction, or anything added in the margins. Fix each drifted image down this ladder: re-run once → local faithful model → `upscale-local.py plain` (exact, just enlarged). Paint out a stray margin number with `scripts/paint-top-margin.cjs`.
5. **Clean canvas**: the white canvas around each picture's frame must be pure white right up to the image edge, with no outline. AI upscalers often draw a faint 1–3px line along the edge, at a different darkness per image; it is hard to see in the zoom view but shows as a thin border around the tiles in the grid. Run `node .claude/skills/new-year-puzzles/scripts/clean-canvas-edge.cjs <all 40 results>` on every result, including ones you re-ran or fixed by hand. It paints only an edge line that is followed by white margin, so frames and content stay intact, and it prints what it changed.
6. Copy the results into `images/` under the same names.

**Done when** all 40 pass the clue check, `clean-canvas-edge.cjs` reports every image clean on a second run, and the user has seen the drift you fixed.

## 8. Build and preview

`npm run force-optimize` (plain `optimize-images` skips images that already have a `.webp`, so new pictures would not show), then `npm run build` and `npm run preview -- --port 4174`, kept running in the background. Open `http://localhost:4174/dr-denker-app/` in the user's browser (`cmd.exe /c start "" <url>`). An earlier build may be served from the offline cache: clear it via DevTools → Application → Storage → "Clear site data".
**Done when** the user has clicked through the grid, the zoom view and the crossword view and is happy.

## 9. Ship

Commit each step separately on `main`. Pushing `main` deploys to GitHub Pages for every player, so push only when the user says so.
