# CIN & LLPIN Checker

An independent, lightweight, browser-based utility for validating and decoding Indian **Corporate Identity Numbers (CINs)** and **Limited Liability Partnership Identification Numbers (LLPINs)** in bulk—built as a take-home assignment inspired by FileSure.

> **Disclaimer:** This tool validates and decodes identification number formats. It does not verify whether an entity is registered, active or legally compliant with the Ministry of Corporate Affairs.

*(This is an independent recruitment project and is not an official FileSure product.)*

---

## Problem Solved

Chartered accountants, lawyers, compliance teams, and founders regularly receive spreadsheets or documents containing dozens or hundreds of CINs and LLPINs. Manually checking character positions, historical state codes, lowercase/padded entries, Unicode dashes pasted from Word/PDFs, and duplicates is slow and error-prone.

This tool provides instant, privacy-first **format validation and decoding** directly in the browser—no servers, logins, or paid APIs required.

---

## Key Features

- **100% local browser processing** — entered identifiers are never transmitted externally; strict Content Security Policy included.
- **Bulk multiline input** — single or mixed CIN & LLPIN lists, Windows (`\r\n`) and Unix (`\n`) line endings, blank-line skipping with preserved 1-based line numbers, duplicate detection without dropping rows.
- **Safe normalization** — trims outer whitespace and uppercases ASCII letters only, preserving original input and never silently deleting internal characters or morphing Unicode lookalikes.
- **Detailed CIN decoding** — listing status, 5-digit NIC industry code (without fabricating outdated descriptions), state/UT (with historical/dual-use notes), incorporation year, 12 verified company classifications, and 6-digit ROC registration number.
- **Honest LLPIN decoding** — validates `AAA-1234` format, catches missing hyphens and Unicode dash lookalikes (e.g., en-dash `–`), and explicitly marks non-encoded fields as *Not encoded* or *Not applicable*.
- **Three-tier validation status** — `Valid Format`, `Needs Review` (unrecognized/disputed codes, `L`+`OPC` anomaly, pre-1850 year, `000000`/`0000`, foreign `FCRN`/`FLLPIN` hints), and `Invalid` (specific, non-cascading errors).
- **Accessible segmented visual breakdown** — `L | 17110 | MH | 1973 | PLC | 019786` with labels and meanings visible without colour or hover.
- **Filters, stale-state detection & large lists** — status filter tabs (`All`, `Valid`, `Needs Review`, `Invalid`), automatic amber warning if input changes after checking, progressive pagination (`100` rows per page) for `1,000+` lines, safety cap of `10,000` lines.
- **Copy & safe CSV export** — copy individual details or all visible results; CSV export neutralizes spreadsheet formula injection (CWE-1236).
- **Responsive design** — desktop table cleanly converts into stacked cards at `<= 900px` with zero horizontal page overflow down to `320px`.

---

## Tech Stack

- **HTML5** (semantic markup, CSP meta header)
- **Modern CSS3** (CSS custom properties, responsive grid/table-to-cards, WCAG AA contrast)
- **Vanilla JavaScript (ES Modules)** — zero frameworks, zero external runtime dependencies
- **Node.js built-in test runner** (`node:test` + `node:assert/strict`) + browser import-map test runner fallback

---

## Folder Structure

```
FileSure-CIN-Checker/
  index.html                 # Single-page app (relative paths for subpath hosting)
  css/
    styles.css               # Design tokens, desktop table, responsive cards
  js/
    mappings.js              # Verified listing, state/UT, and company classification maps
    validator.js             # Pure normalization, CIN/LLPIN validation, batch summary
    export.js                # Safe CSV export (formula-injection protection) & copy helpers
    app.js                   # Safe DOM rendering (textContent only), filters, UI states
  scripts/
    serve.mjs                # Zero-dependency Node.js local static server
  tests/
    validator.test.js        # 55 automated test cases (node:test)
    browser-runner.html      # Runs the exact same test file in Chromium/modern browsers
    browser-test-shim.js     # Minimal browser shim for node:test
    browser-assert-shim.js   # Minimal browser shim for node:assert/strict
  docs/
    research.md              # Verified sources, field rules, edge cases, uncertainties
    architecture.md          # Module responsibilities, status model, security notes
    testing.md               # Actual test results, Chrome QA checks, bugs fixed
    development-log.md       # Factual engineering log
    understanding-guide.md   # Beginner-friendly walkthrough & modification recipes
  ai-chats/
    README.md                # Guide for storing unedited original AI conversations
  package.json
  .gitignore
```

---

## Local Setup & Commands

### With Node.js (>= 18)
```bash
# Run the automated test suite (55 tests)
npm test

# Start the local static server at http://127.0.0.1:4173
npm start
```

### Without Node.js (Browser Fallback)
Serve the folder with any static HTTP server (ES modules require HTTP, not `file://`) and open:
- App: `index.html`
- Browser test runner: `tests/browser-runner.html`

---

## Validation Rules Summary

Detailed citations, real-world cross-checks, and uncertainties are documented in [`docs/research.md`](docs/research.md).

- **CIN (21 chars):** `[L|U][5 digits NIC][2 letters State/UT][4 digits Year][3 letters Class][6 digits Reg No.]`
  - Standard & verified historical/dual-use state codes (`OR`, `OD`, `UR`, `UT`, `TG`, `TS`, `CT`, `CG`, `DD`) → `Valid Format` (with informational notes where relevant).
  - Disputed (`PN`, `UK`) or unknown 2-letter state codes, unknown 3-letter class codes, `L`+`OPC`, pre-1850 years (`1800`–`1849`), and `000000` reg numbers → `Needs Review`.
  - Wrong length reports **only** length/character issues (no cascading offset errors).
  - Future years (`> currentYear`), year `0000`, years `< 1800`, non-numeric segments, invalid listing letters, internal whitespace, and non-ASCII characters → `Invalid`.
- **LLPIN (`AAA-1234`):** 3 ASCII letters + required ASCII hyphen `-` + 4 ASCII digits.
  - Sequence `0000` → `Needs Review`.
  - Missing hyphen, Unicode dash (`U+2013`, etc.), multiple hyphens, wrong lengths, wrong characters, internal spaces → `Invalid`.
- **Foreign entity hints (`F01234`, `FL00123`):** Flagged as `Needs Review` (possible `FCRN`/`FLLPIN`, outside domestic CIN/LLPIN scope).

---

## Known Limitations

- **Format only:** Does not connect to MCA live master data; cannot confirm company existence, active/struck-off status, or director details.
- **No check digit:** Neither CIN nor LLPIN contains a mathematical check digit, so a single typo in a valid position remains structurally valid.
- **No inferred NIC industry names:** Legacy CINs often retain outdated NIC codes (e.g., Infosys `85110`, TCS `22210`), so the 5-digit code is displayed honestly without guessing an industry label.
- **Disputed third-party codes:** Because no live MCA master table was downloaded directly, `PN` and `UK` trigger `Needs Review`.
- **Local Node.js execution:** See [`docs/testing.md`](docs/testing.md) — Node.js was not installed in the build environment, so the 55 tests were executed directly in Google Chrome V8 via `tests/browser-runner.html`.

---

## Deployment Instructions (Static Hosting)

All asset links (`css/styles.css`, `js/app.js`) are relative, so the project deploys cleanly at either a root domain or a GitHub Pages subpath.

### 1. Push to a Public GitHub Repository
```bash
git init
git add .
git commit -m "Initial commit: CIN & LLPIN Checker"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

### 2. Deploy on GitHub Pages
1. Open the repository on GitHub → **Settings** → **Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Select branch `main` and folder `/ (root)`, then click **Save**.
4. Wait ~1–2 minutes and open `https://<your-username>.github.io/<repo-name>/` in an **Incognito** window to verify.

### 3. Deploy on Netlify (Alternative)
1. Sign in to Netlify → **Add new site** → **Import an existing project**.
2. Connect your GitHub repository.
3. Leave **Build command** blank and set **Publish directory** to `.` (repository root).
4. Click **Deploy site** and test the public URL in an **Incognito** window.
