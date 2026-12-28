# Architecture & Design Specification

## 1. Guiding Principles

- **Zero runtime dependencies:** Pure HTML5, modern CSS3, and Vanilla JavaScript (ES modules). Runs on any static host (Netlify, Vercel, GitHub Pages) including subpath URLs via relative paths.
- **Privacy by design:** 100% client-side validation. No network requests, analytics, or external APIs. User identifiers never leave the browser.
- **Easy to read and modify:** Small, single-responsibility modules with descriptive names and clear separation between business logic (Node-testable) and DOM rendering.
- **Honest validation:** Distinguishes three outcomes — `valid`, `needs_review`, and `invalid` — and never invents unencoded metadata or falsely verifies official MCA registration.

## 2. Folder Structure

```
FileSure-CIN-Checker/
  index.html              # Single-page app markup (relative asset paths)
  css/
    styles.css            # Design system tokens, desktop/tablet/mobile layouts
  js/
    mappings.js           # Listing, state/UT (with tiers), and company classification maps
    validator.js          # Normalization, CIN/LLPIN validators, FCRN/FLLPIN detection, batch runner
    export.js             # CSV formula-injection-safe export & clipboard text formatting
    app.js                # UI state management, safe DOM rendering, filters, pagination, events
  tests/
    validator.test.js     # Automated Node.js test suite (node:test + node:assert/strict)
  docs/
    research.md           # Verified CIN/LLPIN rules, sources, uncertainties
    architecture.md       # This document
    testing.md            # Actual test results, performance measurements, browser QA notes
    development-log.md    # Factual engineering log
    understanding-guide.md # Beginner-friendly code walkthrough
  ai-chats/
    README.md             # Guide for exporting unedited AI conversation transcripts
  README.md               # Overview, setup, validation rules, deployment guide
  package.json            # Minimal config ("type": "module", test & start scripts)
  .gitignore
```

## 3. Module Responsibilities

### `js/mappings.js`
Pure frozen lookup tables derived from `docs/research.md`:
- `LISTING_STATUS_MAP`: `L`, `U`
- `STATE_CODE_MAP`: each entry carries `{ name, type, tier, note? }` where `tier` is:
  - `'standard'` — widely verified active MCA state/UT code
  - `'historical'` — valid historical/dual-use code (e.g., `OR`, `UR`, `DD`, `TG`, `TS`, `CT`, `CG`, `OD`) with clear explanatory note
  - `'unverified'` — conflicting third-party reports (`PN`, `UK`); triggers `needs_review`
- `COMPANY_CLASS_MAP`: 12 verified 3-letter codes (`PTC`, `PLC`, `OPC`, `GOI`, `SGC`, `FTC`, `NPL`, `ULL`, `ULT`, `GAP`, `GAT`, `FLC`)
- `MIN_HISTORICAL_YEAR` (`1850`, Joint Stock Companies Act, 1850) and `EARLIEST_REVIEW_YEAR` (`1800`)
- `MAX_INPUT_LINES` (`10000`) practical safety cap

### `js/validator.js`
Pure ES module (zero DOM references) so it runs identically in browsers and Node.js:
- `normalizeInput(raw)`: trims leading/trailing whitespace and uppercases ASCII characters **without** stripping internal characters, hyphens, spaces, or Unicode. Tracks `wasNormalized`.
- `detectIdentifierKind(normalized)`: routes input cleanly to:
  - `cin` (length 21, or length 18–24 with CIN-like structure/prefix `[LU]` + digits)
  - `llpin` (contains hyphen/dash with short length, or 7–8 alphanumeric matching LLPIN-like pattern)
  - `foreign_hint` (starts with `F` or `FL` followed by digits, resembling FCRN/FLLPIN)
  - `unknown` (anything else, e.g., random text, URLs, HTML tags, numeric strings)
- `validateCIN(normalized, original, options)`:
  - If length !== 21: reports exact length error **without** cascading offset-based field errors (still checks for unexpected non-ASCII/internal whitespace if present).
  - If length === 21: independently validates all 6 fields and collects every independent `error` and `warning` at once.
  - Checks cross-field anomalies (`L` + `OPC`, year `< 1850`, registration `000000`, unrecognized state/classification codes).
- `validateLLPIN(normalized, original)`:
  - Detects Unicode dash lookalikes (e.g., en-dash `–`, em-dash `—`), missing hyphen (`AAA1234`), multiple hyphens, wrong prefix/suffix lengths, non-letter prefix, non-digit suffix, and `0000` sequence warning.
  - Populates non-encoded fields explicitly as `'Not encoded'` / `'Not applicable'`.
- `validateBatch(rawText, options)`:
  - Splits on `\r\n`, `\n`, or `\r` (Windows, Unix, old Mac line endings).
  - Preserves original 1-based line numbers while skipping blank lines.
  - Detects duplicates via normalized key and marks `isDuplicate` + `duplicateOfLine` without dropping duplicate rows.
  - Computes summary counts: `total`, `valid`, `needsReview`, `invalid`, `duplicates`, `cinCount`, `llpinCount`, `truncated`, `droppedLines`, `durationMs`.

### `js/export.js`
Pure functions usable in both browser and Node.js tests:
- `sanitizeCsvCell(value)`: neutralizes spreadsheet formula injection (CWE-1236) by prefixing cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` (even after leading spaces) with a single quote `'`, then applies standard RFC 4180 CSV quoting.
- `generateCsv(results)`: builds UTF-8 CSV with clear columns (`Line`, `Original Input`, `Normalized`, `Identifier Type`, `Entity Type`, `Status`, `Listing Status`, `Industry Code`, `State / UT`, `Incorporation Year`, `Classification`, `Registration / Sequence`, `Duplicate`, `Errors`, `Warnings`).
- `formatCopySummary(result)` & `formatBatchCopyText(results)`: clean plain-text output for clipboard copy.

### `js/app.js`
- **Safe DOM construction:** Helper `el(tag, attrs, children)` uses `document.createElement` and `textContent` exclusively. **Zero `innerHTML` with user-supplied data.**
- **Stale result handling:** Editing the textarea after a check immediately marks existing results as outdated with a clear amber banner (never masquerading old results as belonging to the edited input).
- **Responsive presentation:** Clean semantic table on desktop (`>= 768px`) that transforms cleanly into stacked accessible cards on mobile (`< 768px`) with zero horizontal page overflow.
- **Large list performance:** Validates all lines synchronously (measured < 20ms for 1,000 lines), renders rows in progressive chunks of `100` with a **"Show more"** button to keep initial DOM light and responsive on 1,000+ entries. Filtering and CSV export always operate across the **entire** result set.
- **Accessible interactions:** Visible `:focus-visible` outlines, keyboard-accessible expand/collapse buttons (`aria-expanded`, `aria-controls`), status badges pairing icon + text + colour (never colour alone), segmented CIN visual breakdown with labeled fields, live region announcements (`aria-live="polite"`).

## 4. Security Summary
- **XSS prevention:** Strict `textContent` DOM rendering; no `innerHTML`, `outerHTML`, `eval`, or `Function`.
- **CSV formula injection prevention:** Neutralizes leading formula characters in `export.js` before quoting.
- **No external requests:** Zero CDNs, zero Google Fonts, zero analytics, zero API calls.
- **Content Security Policy friendly:** All styles in `css/styles.css`, all JS in `js/*.js` (no inline event handlers or inline scripts).
