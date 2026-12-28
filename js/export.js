/**
 * Safe CSV export (with spreadsheet formula-injection neutralization)
 * and plain-text copy helpers. Pure ES module (no DOM dependency).
 */

const FORMULA_PREFIX_REGEX = /^[\s]*[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and applies RFC 4180 quoting.
 */
export function sanitizeCsvCell(value) {
  let str = String(value ?? '');
  // Prefix risky leading characters with a single quote so Excel/Sheets treat them as text
  if (FORMULA_PREFIX_REGEX.test(str)) {
    str = `'${str}`;
  }
  // Escape internal quotes and wrap in quotes if needed
  if (/[",\r\n']/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const STATUS_LABELS = Object.freeze({
  valid: 'Valid Format',
  needs_review: 'Needs Review',
  invalid: 'Invalid',
});

/**
 * Converts validation results array to a UTF-8 CSV string.
 */
export function generateCsv(results) {
  const headers = [
    'Line',
    'Original Input',
    'Normalized',
    'Identifier Type',
    'Entity Type',
    'Status',
    'Listing Status',
    'Industry Code',
    'State / UT',
    'Incorporation Year',
    'Company Classification',
    'Registration / Sequence',
    'Duplicate',
    'Errors',
    'Warnings',
    'Notes',
  ];

  const rows = [headers.map(sanitizeCsvCell).join(',')];

  for (const r of results) {
    const f = r.fields;
    const row = [
      r.lineNumber ?? '',
      r.originalInput,
      r.normalizedInput,
      r.identifierType,
      r.entityType,
      STATUS_LABELS[r.status] || r.status,
      f ? f.listingStatus : '—',
      f ? f.industryCode : '—',
      f ? f.stateName : '—',
      f ? f.incorporationYear : '—',
      f ? f.companyClassification : '—',
      f ? f.registrationNumber : '—',
      r.isDuplicate ? `Yes (same as line ${r.duplicateOfLine})` : 'No',
      r.errors.join(' | '),
      r.warnings.join(' | '),
      r.infoNotes.join(' | '),
    ];
    rows.push(row.map(sanitizeCsvCell).join(','));
  }

  return rows.join('\r\n');
}

/**
 * Formats a single validation result as readable plain text for clipboard copy.
 */
export function formatResultText(result) {
  const lines = [
    `${result.normalizedInput || result.originalInput} — ${STATUS_LABELS[result.status] || result.status} (${result.identifierType})`,
    `Entity type: ${result.entityType}`,
  ];

  if (result.wasNormalized) {
    lines.push(`Original input: ${result.originalInput}`);
  }

  if (result.fields) {
    if (result.identifierType === 'CIN') {
      lines.push(`Listing status: ${result.fields.listingStatus}`);
      lines.push(`Industry code (NIC): ${result.fields.industryCode}`);
      lines.push(`State / UT: ${result.fields.stateName}`);
      lines.push(`Incorporation year: ${result.fields.incorporationYear}`);
      lines.push(`Classification: ${result.fields.companyClassification}`);
      lines.push(`Registration number: ${result.fields.registrationNumber}`);
    } else if (result.identifierType === 'LLPIN') {
      lines.push(`Series prefix: ${result.fields.alphaPrefix}`);
      lines.push(`Numeric sequence: ${result.fields.numericSequence}`);
      lines.push('Listing status: Not applicable');
      lines.push('Industry code: Not encoded');
      lines.push('State / UT: Not encoded');
      lines.push('Incorporation year: Not encoded');
    }
  }

  if (result.isDuplicate && result.duplicateOfLine) {
    lines.push(`Duplicate: Matches line ${result.duplicateOfLine}`);
  }

  for (const err of result.errors) lines.push(`Error: ${err}`);
  for (const warn of result.warnings) lines.push(`Warning: ${warn}`);
  for (const note of result.infoNotes) lines.push(`Note: ${note}`);

  return lines.join('\n');
}

/**
 * Formats multiple validation results as plain text for clipboard copy.
 */
export function formatBatchCopyText(results) {
  return results.map((r) => formatResultText(r)).join('\n\n---\n\n');
}
