# Understanding Guide (For Beginner Developers)

This guide explains how the **CIN & LLPIN Checker** works from end to end in plain language, so you can read, explain, and modify any part of it confidently.

---

## 1. How the Entire Application Works

Think of the app in three simple layers:

1. **HTML (`index.html`) + CSS (`css/styles.css`)** — The page layout, textarea, buttons, summary cards, table/mobile cards, and colour system.
2. **Validation Brain (`js/mappings.js` + `js/validator.js` + `js/export.js`)** — Pure JavaScript logic that checks strings, decodes fields, and formats CSV exports. It does not touch the webpage at all.
3. **UI Connector (`js/app.js`)** — Listens for button clicks and typing, sends the text to `validator.js`, and safely builds the visible results on the page.

### Why is there no backend or database?
Every rule for checking the **format** of a CIN or LLPIN (length, allowed characters, state code table, company class codes, incorporation year range) is public and small enough to live right inside `js/mappings.js`. Because we do **not** claim to look up live company registration records from MCA's private database, running everything in the browser is:
- **Faster** (checks 1,000+ lines in milliseconds with zero network delay).
- **Safer and more private** (user identifiers never leave their computer).
- **Simpler to host** (works free on Netlify, Vercel, or GitHub Pages).

---

## 2. What Happens When You Click "Check Numbers"

Step by step inside `runCheck()` in `js/app.js`:

1. Clears any old error banner.
2. Reads the text inside `<textarea id="identifier-input">`.
3. If the box is empty (or only spaces/blank lines), shows a friendly message and stops.
4. Calls `validateBatch(raw)` from `js/validator.js`.
5. `validateBatch` splits the text into lines, skips blank lines (keeping each line's original 1-based line number), checks every identifier, marks duplicates, and computes summary counts (`valid`, `needsReview`, `invalid`, `duplicates`, `durationMs`).
6. Saves the result into the `state` object in `js/app.js`.
7. Calls `renderSummary()` (updates the 4 top numbers and filter tab counts) and `renderResultsTable()` (builds the table rows safely using `document.createElement` and `textContent`).

If you later type in the textarea, `syncStaleState()` compares the current text to `state.lastCheckedRaw`. As soon as they differ, an amber banner warns you that the displayed results belong to your previous check.

---

## 3. How Input Normalization Works

In `js/validator.js`:

```js
export function normalizeInput(raw) {
  const original = String(raw ?? '');
  const trimmed = original.trim();
  const uppercased = trimmed.replace(/[a-z]/g, (ch) => ch.toUpperCase());
  return {
    original,
    normalized: uppercased,
    wasNormalized: uppercased !== original,
  };
}
```

Why do we write `trimmed.replace(/[a-z]/g, ...)` instead of `trimmed.toUpperCase()`?
- Standard `.toUpperCase()` can change non-ASCII characters (for example, German `ß` becomes `SS`, turning 1 character into 2).
- Our version only uppercases plain English letters `a`–`z`, trims outer whitespace, and **keeps** internal spaces, hyphens, or weird Unicode characters untouched so the validator catches them honestly.

---

## 4. How Regular Expressions Work in This Project

Regular expressions (regex) are short text patterns wrapped in `/.../`. Here are the main ones we use:

| Regex | Where | Plain-English Meaning |
| :--- | :--- | :--- |
| `/\r\n\|\n\|\r/` | `validateBatch` | Split on Windows (`\r\n`), Unix (`\n`), or old Mac (`\r`) line endings. |
| `/^[0-9]+$/` | `ASCII_DIGITS` | From start (`^`) to end (`$`), every character is a digit `0`–`9`. |
| `/^[A-Z]+$/` | `ASCII_LETTERS` | Every character is an uppercase English letter `A`–`Z`. |
| `/^[A-Z]{3}-[0-9]{4}$/` | `validateLLPIN` | Exactly 3 letters, then `-`, then exactly 4 digits. |
| `/[\u2010-\u2015\u2212]/` | `UNICODE_DASH_REGEX` | Matches lookalike dashes like en-dash `–` or em-dash `—` pasted from Word/PDFs. |
| `/^[\s]*[=+\-@\t\r]/` | `sanitizeCsvCell` | Detects cells that Excel/Sheets might wrongly treat as formulas. |

---

## 5. How CIN Fields Are Extracted

Once we confirm a CIN has **exactly 21 characters** (otherwise we stop early so we don't produce fake errors from shifted positions), we slice it by fixed positions in `validateCIN()`:

```js
const listingCode  = normalized.slice(0, 1);   // Position 1:     L or U
const industryCode = normalized.slice(1, 6);   // Positions 2–6:  5 digits (NIC)
const stateCode    = normalized.slice(6, 8);   // Positions 7–8:  2 letters (State/UT)
const yearStr      = normalized.slice(8, 12);  // Positions 9–12: 4 digits (Year)
const classCode    = normalized.slice(12, 15); // Positions 13–15: 3 letters (Class)
const regNumber    = normalized.slice(15, 21); // Positions 16–21: 6 digits (Reg No.)
```

Remember that JavaScript `.slice(start, end)` starts counting at **0** and stops **before** `end`:
- `"L17110MH1973PLC019786".slice(0, 1)` → `"L"`
- `"L17110MH1973PLC019786".slice(1, 6)` → `"17110"`
- `"L17110MH1973PLC019786".slice(6, 8)` → `"MH"`

Each field is checked **independently**, so if a 21-character CIN has three mistakes (bad listing letter, bad year, bad registration number), the user sees **all three** errors in one go.

---

## 6. How State and Company-Type Mappings Work

In `js/mappings.js`, lookup objects act like fast dictionaries:

```js
export const COMPANY_CLASS_MAP = Object.freeze({
  PTC: Object.freeze({
    label: 'Private Limited Company',
    description: 'Privately held company with restricted share transfers.',
  }),
  // ...
});
```

`Object.freeze(...)` prevents accidental bugs that overwrite the lookup table while the app runs.

For `STATE_CODE_MAP`, each state code also carries a **`tier`**:
- `'standard'` — widely verified active code (shows green Valid).
- `'historical'` — valid renamed/legacy/dual-use code like `OR`, `UR`, `DD`, `TG`, `TS` (shows Valid with an informative note).
- `'unverified'` — conflicting third-party reports like `PN` or `UK` (shows amber Needs Review instead of falsely rejecting or confirming).

---

## 7. How LLPIN Validation Differs From CIN Validation

A **CIN** packs 6 pieces of information into 21 characters.  
An **LLPIN** (`AAA-1234`) is only a sequential serial number: 3 letters + a required ASCII hyphen `-` + 4 digits.

So in `validateLLPIN()`:
- We check for Unicode dash lookalikes (like `AAA–1234` from Microsoft Word).
- We check for a missing hyphen (`AAA1234`), extra hyphens (`AAA--1234`), internal spaces (`AAA - 1234`), wrong prefix/suffix lengths, and `0000`.
- For fields that do not exist in an LLPIN (state, year, industry, listing status), we explicitly return `'Not encoded'` or `'Not applicable'` — never guessing!

---

## 8. How JavaScript Displays Results Safely

In `js/app.js`, we never write `row.innerHTML = userInput` because an attacker could paste `<script>alert(1)</script>` or `<img src=x onerror=alert(1)>` (Cross-Site Scripting / XSS).

Instead, our small helper `el(tag, attrs, children)` always creates real DOM nodes and assigns user strings through `textContent`:

```js
node.textContent = value; // Browser treats HTML tags as plain harmless letters
```

And for CSV export (`js/export.js`), `sanitizeCsvCell()` prefixes values starting with `=`, `+`, `-`, `@`, tab, or carriage return with a single quote `'`, so Excel/Google Sheets never execute a malicious formula (CSV formula injection).

---

## 9. How Automated Testing Works

`tests/validator.test.js` uses Node.js's built-in test runner (`node:test` and `node:assert/strict`) — no Jest or Mocha needed:

```js
it('validates Reliance Industries listed CIN', () => {
  const r = validateIdentifier('L17110MH1973PLC019786', { currentYear: 2026 });
  assert.equal(r.status, 'valid');
  assert.equal(r.fields.stateName, 'Maharashtra (MH)');
});
```

Passing `{ currentYear: 2026 }` keeps year checks predictable even if someone runs the tests in 2027 or later.

If Node.js is installed, run:
```bash
npm test
```
If Node.js is not installed, you can also open `tests/browser-runner.html` through a local HTTP server to run the **exact same** test file in your browser using HTML5 import maps (`tests/browser-test-shim.js` and `tests/browser-assert-shim.js`).

---

## 10. Common Modifications (How-To Recipes)

### How to add or update a state code
Open `js/mappings.js` and add a 2-letter uppercase key inside `STATE_CODE_MAP`:
```js
XX: Object.freeze({
  name: 'Example Territory',
  type: 'Union Territory',
  tier: 'standard', // or 'historical' or 'unverified'
}),
```
Then add a test case in `tests/validator.test.js` and re-run tests.

### How to modify a validation rule
Open `js/validator.js`:
- Length/field rules for companies live inside `validateCIN()`.
- Hyphen/series/sequence rules for LLPs live inside `validateLLPIN()`.
- Cross-field rules (like `L` + `OPC` warning) sit right after the individual field checks in `validateCIN()`.

### How to add a new decoded field to the UI
1. Add the property to the `fields` object returned by `validateCIN()` / `validateLLPIN()` in `js/validator.js`.
2. Add a `buildDetailItem('My Label', result.fields.myField)` call inside `buildDetailRow()` in `js/app.js`.
3. Optionally add the column header and value inside `generateCsv()` in `js/export.js`.

### How to change the visual theme
All colours, radii, shadows, and fonts are CSS variables at the top of `css/styles.css` inside `:root { ... }`. Changing `--brand-primary` and `--brand-accent` updates buttons, borders, focus rings, and highlights across the whole app at once.

### How to run and deploy the application
- **Run locally with Node.js:** `npm start` → open `http://127.0.0.1:4173`
- **Deploy to Netlify / Vercel / GitHub Pages:** Push the folder as a static site (no build command required, publish directory = repository root `.`). All asset links (`css/styles.css`, `js/app.js`) are relative paths so it works under GitHub Pages subpaths like `https://username.github.io/FileSure-CIN-Checker/`.
