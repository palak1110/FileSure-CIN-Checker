/**
 * Pure ES module for validating and decoding Indian CIN and LLPIN identifiers.
 * Contains zero DOM references so it runs identically in browsers and Node.js.
 */

import {
  ASCII_DIGITS,
  ASCII_LETTERS,
  ASCII_ONLY_PRINTABLE,
  COMPANY_CLASS_MAP,
  EARLIEST_REVIEW_YEAR,
  LISTING_STATUS_MAP,
  MAX_INPUT_LINES,
  MIN_HISTORICAL_YEAR,
  STATE_CODE_MAP,
  UNICODE_DASH_REGEX,
} from './mappings.js';

/**
 * Safely normalizes an input string by trimming leading/trailing whitespace
 * and uppercasing ASCII letters only (so Unicode characters like 'ß' or 'ı'
 * are never silently altered into ASCII lookalikes or different lengths).
 */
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

/**
 * Finds the first non-ASCII printable character for clear error reporting.
 */
function describeNonAscii(value) {
  for (const ch of value) {
    const code = ch.codePointAt(0);
    if (code < 0x20 || code > 0x7E) {
      const hex = code.toString(16).toUpperCase().padStart(4, '0');
      if (code === 0x200B || code === 0x200C || code === 0x200D || code === 0xFEFF) {
        return `invisible Unicode character (U+${hex})`;
      }
      return `"${ch}" (U+${hex})`;
    }
  }
  return null;
}

/**
 * Routes a normalized non-empty string to the closest identifier family
 * so users receive relevant, non-generic error messages.
 */
export function detectIdentifierKind(normalized) {
  const compact = normalized.replace(/\s+/g, '');

  // Foreign company (FCRN) or Foreign LLPIN (FLLPIN) hint
  if (/^FL?[0-9]{3,7}$/.test(compact) && !/\s/.test(normalized)) {
    return 'foreign_hint';
  }

  // Exact 21-char string with mostly alphanumeric characters
  if (normalized.length === 21 && /^[A-Z0-9\s]+$/.test(normalized)) {
    return 'cin';
  }

  // Internal whitespace inside an otherwise CIN-length string
  if (compact.length === 21 && /^[A-Z0-9]+$/.test(compact)) {
    return 'cin';
  }

  // Contains a hyphen or Unicode dash and looks like an LLPIN attempt
  const hasDash = normalized.includes('-') || UNICODE_DASH_REGEX.test(normalized);
  if (hasDash && compact.length >= 4 && compact.length <= 12 && !/[<>'"`]/.test(normalized)) {
    const normalizedDashes = compact.replace(/[\u2010-\u2015\u2212]/g, '-');
    const parts = normalizedDashes.split('-');
    // Match single-dash LLPIN attempts (e.g., AAA-1234, AA-1234, AAA-12A4, A1A-1234, 123-4567)
    if (parts.length === 2 && /^[A-Z0-9]{1,5}$/.test(parts[0]) && /^[A-Z0-9]{1,6}$/.test(parts[1])) {
      return 'llpin';
    }
    // Match repeated-dash typos like AAA--1234
    const nonEmptyParts = parts.filter((p) => p.length > 0);
    if (
      parts.length > 2 &&
      nonEmptyParts.length === 2 &&
      /^[A-Z]{2,4}$/.test(nonEmptyParts[0]) &&
      /^[0-9]{3,5}$/.test(nonEmptyParts[1])
    ) {
      return 'llpin';
    }
  }

  // Short alphanumeric string resembling a hyphenless LLPIN (e.g., AAA1234, AA1234, AAA12345)
  if (/^[A-Z]{2,4}[0-9]{3,5}$/.test(compact) && compact.length >= 6 && compact.length <= 9) {
    return 'llpin';
  }

  // Near-length CIN attempt (18-25 chars, starts with letter + digits, no markup symbols)
  if (
    compact.length >= 18 &&
    compact.length <= 25 &&
    /^[A-Z][0-9]/.test(compact) &&
    /^[A-Z0-9\s-]+$/.test(normalized)
  ) {
    return 'cin';
  }

  return 'unknown';
}

/**
 * Validates and decodes a Corporate Identity Number (CIN).
 */
export function validateCIN(normalized, original, options = {}) {
  const currentYear = Number.isInteger(options.currentYear)
    ? options.currentYear
    : new Date().getFullYear();

  const errors = [];
  const warnings = [];
  const infoNotes = [];

  const nonAscii = describeNonAscii(normalized);
  if (nonAscii) {
    errors.push(`Contains unexpected non-ASCII character: ${nonAscii}. CINs use only ASCII letters A-Z and digits 0-9.`);
  }

  if (/\s/.test(normalized)) {
    errors.push('Contains internal whitespace. Remove spaces inside the CIN (do not rely on auto-removal).');
  }

  if (/[^A-Z0-9\s]/.test(normalized) && !nonAscii) {
    errors.push('Contains unexpected punctuation or special characters. CINs contain only letters (A-Z) and digits (0-9).');
  }

  // Guard against offset-dependent cascading errors when length != 21
  if (normalized.length !== 21) {
    errors.push(`Expected 21 characters for a CIN but received ${normalized.length}.`);
    return {
      originalInput: original,
      normalizedInput: normalized,
      wasNormalized: original !== normalized,
      identifierType: 'CIN',
      entityType: 'Company (unverified format)',
      status: 'invalid',
      errors,
      warnings,
      infoNotes,
      fields: null,
      segments: null,
    };
  }

  // Extract fixed-position fields independently
  const listingCode = normalized.slice(0, 1);
  const industryCode = normalized.slice(1, 6);
  const stateCode = normalized.slice(6, 8);
  const yearStr = normalized.slice(8, 12);
  const classCode = normalized.slice(12, 15);
  const regNumber = normalized.slice(15, 21);

  // 1. Listing Status (position 1)
  const listingInfo = LISTING_STATUS_MAP[listingCode] || null;
  if (!listingInfo) {
    errors.push(`Listing status "${listingCode}" at position 1 must be L (Listed) or U (Unlisted).`);
  }

  // 2. Industry / NIC Code (positions 2-6)
  const industryValid = ASCII_DIGITS.test(industryCode);
  if (!industryValid) {
    errors.push(`Industry classification code "${industryCode}" (positions 2–6) must contain exactly five digits.`);
  }

  // 3. State / UT Code (positions 7-8)
  const stateFormatValid = ASCII_LETTERS.test(stateCode);
  const stateInfo = stateFormatValid ? STATE_CODE_MAP[stateCode] || null : null;
  if (!stateFormatValid) {
    errors.push(`State/UT code "${stateCode}" (positions 7–8) must contain exactly two letters (A–Z).`);
  } else if (!stateInfo) {
    warnings.push(
      `State/UT code "${stateCode}" is not recognized in our verified MCA code list. Verify against official MCA records.`
    );
  } else if (stateInfo.tier === 'unverified') {
    warnings.push(`State/UT code "${stateCode}": ${stateInfo.note}`);
  } else if (stateInfo.tier === 'historical' || stateInfo.note) {
    infoNotes.push(`State/UT code "${stateCode}": ${stateInfo.note}`);
  }

  // 4. Incorporation Year (positions 9-12)
  const yearFormatValid = ASCII_DIGITS.test(yearStr);
  let yearNum = null;
  if (!yearFormatValid) {
    errors.push(`Incorporation year "${yearStr}" (positions 9–12) must contain four digits.`);
  } else {
    yearNum = Number.parseInt(yearStr, 10);
    if (yearNum === 0) {
      errors.push('Incorporation year "0000" is not a valid calendar year.');
    } else if (yearNum > currentYear) {
      errors.push(`Incorporation year ${yearNum} is in the future (current year: ${currentYear}).`);
    } else if (yearNum < EARLIEST_REVIEW_YEAR) {
      errors.push(
        `Incorporation year ${yearNum} is implausibly early for an Indian company CIN (before ${EARLIEST_REVIEW_YEAR}).`
      );
    } else if (yearNum < MIN_HISTORICAL_YEAR) {
      warnings.push(
        `Incorporation year ${yearNum} predates the Joint Stock Companies Act, ${MIN_HISTORICAL_YEAR}. Verify against official MCA records.`
      );
    }
  }

  // 5. Company Classification Code (positions 13-15)
  const classFormatValid = ASCII_LETTERS.test(classCode);
  const classInfo = classFormatValid ? COMPANY_CLASS_MAP[classCode] || null : null;
  if (!classFormatValid) {
    errors.push(`Company classification "${classCode}" (positions 13–15) must contain exactly three letters (A–Z).`);
  } else if (!classInfo) {
    warnings.push(
      `Company classification code "${classCode}" is not recognized in our verified MCA list. Verify against official MCA records.`
    );
  }

  // Cross-field compliance check: OPC cannot be listed
  if (listingCode === 'L' && classCode === 'OPC') {
    warnings.push(
      'A One Person Company (OPC) is a private entity with a single member and cannot be listed on a stock exchange. Verify listing status "L" against MCA records.'
    );
  }

  // 6. ROC Registration Number (positions 16-21)
  const regValid = ASCII_DIGITS.test(regNumber);
  if (!regValid) {
    errors.push(`Registration number "${regNumber}" (positions 16–21) must contain exactly six digits.`);
  } else if (regNumber === '000000') {
    warnings.push(
      'Registration number "000000" is unusual because sequential ROC registration numbers typically start at 000001. Verify against official MCA records.'
    );
  }

  let status = 'valid';
  if (errors.length > 0) {
    status = 'invalid';
  } else if (warnings.length > 0) {
    status = 'needs_review';
  }

  const fields = {
    listingStatus: listingInfo
      ? `${listingInfo.label} (${listingCode})`
      : `Invalid (${listingCode})`,
    industryCode: industryValid ? industryCode : `Invalid (${industryCode})`,
    industryNote: industryValid
      ? '5-digit NIC code assigned at incorporation. Legacy CINs may reflect older NIC revisions or prior business activity, so no description is inferred.'
      : 'Must be 5 numeric digits.',
    stateCode,
    stateName: stateInfo
      ? `${stateInfo.name} (${stateCode})`
      : stateFormatValid
        ? `Unrecognized code (${stateCode})`
        : `Invalid (${stateCode})`,
    stateTier: stateInfo ? stateInfo.tier : stateFormatValid ? 'unrecognized' : 'invalid',
    incorporationYear: yearFormatValid ? yearStr : `Invalid (${yearStr})`,
    companyClassification: classInfo
      ? `${classInfo.label} (${classCode})`
      : classFormatValid
        ? `Unrecognized code (${classCode})`
        : `Invalid (${classCode})`,
    companyClassificationDescription: classInfo ? classInfo.description : null,
    registrationNumber: regValid ? regNumber : `Invalid (${regNumber})`,
  };

  const segments = [
    {
      value: listingCode,
      label: 'Listing',
      meaning: listingInfo ? listingInfo.label : 'Invalid',
      state: listingInfo ? 'ok' : 'error',
    },
    {
      value: industryCode,
      label: 'Industry (NIC)',
      meaning: industryValid ? '5-digit NIC code' : 'Must be 5 digits',
      state: industryValid ? 'ok' : 'error',
    },
    {
      value: stateCode,
      label: 'State / UT',
      meaning: stateInfo
        ? stateInfo.name
        : stateFormatValid
          ? 'Unrecognized'
          : 'Invalid',
      state: !stateFormatValid
        ? 'error'
        : !stateInfo || stateInfo.tier === 'unverified'
          ? 'warn'
          : 'ok',
    },
    {
      value: yearStr,
      label: 'Year',
      meaning:
        !yearFormatValid || yearNum === 0 || (yearNum !== null && (yearNum > currentYear || yearNum < EARLIEST_REVIEW_YEAR))
          ? 'Invalid year'
          : yearNum < MIN_HISTORICAL_YEAR
            ? 'Pre-1850 (review)'
            : 'Incorporation year',
      state:
        !yearFormatValid || yearNum === 0 || (yearNum !== null && (yearNum > currentYear || yearNum < EARLIEST_REVIEW_YEAR))
          ? 'error'
          : yearNum < MIN_HISTORICAL_YEAR
            ? 'warn'
            : 'ok',
    },
    {
      value: classCode,
      label: 'Class',
      meaning: classInfo
        ? classInfo.label
        : classFormatValid
          ? 'Unrecognized'
          : 'Invalid',
      state: !classFormatValid
        ? 'error'
        : !classInfo || (listingCode === 'L' && classCode === 'OPC')
          ? 'warn'
          : 'ok',
    },
    {
      value: regNumber,
      label: 'Reg. No.',
      meaning: !regValid ? 'Must be 6 digits' : regNumber === '000000' ? 'Unusual (000000)' : 'ROC sequence',
      state: !regValid ? 'error' : regNumber === '000000' ? 'warn' : 'ok',
    },
  ];

  return {
    originalInput: original,
    normalizedInput: normalized,
    wasNormalized: original !== normalized,
    identifierType: 'CIN',
    entityType: 'Company',
    status,
    errors,
    warnings,
    infoNotes,
    fields,
    segments,
  };
}

/**
 * Validates and decodes a Limited Liability Partnership Identification Number (LLPIN).
 * Standard MCA format: AAA-1234 (3 uppercase ASCII letters + hyphen + 4 digits).
 */
export function validateLLPIN(normalized, original) {
  const errors = [];
  const warnings = [];
  const infoNotes = [];

  if (UNICODE_DASH_REGEX.test(normalized)) {
    const match = normalized.match(UNICODE_DASH_REGEX);
    const hex = match[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
    errors.push(`LLPIN uses "${match[0]}" (U+${hex}) instead of a standard ASCII hyphen "-".`);
  }

  const nonAscii = describeNonAscii(normalized.replace(UNICODE_DASH_REGEX, '-'));
  if (nonAscii) {
    errors.push(`Contains unexpected non-ASCII character: ${nonAscii}. LLPINs use only ASCII letters A-Z, "-", and digits 0-9.`);
  }

  if (/\s/.test(normalized)) {
    errors.push('Contains internal whitespace. LLPINs must be formatted as AAA-1234 with no spaces.');
  }

  // Normalize dash ONLY for local component inspection so we can give precise errors
  const hasAsciiHyphen = normalized.includes('-');
  const dashCount = (normalized.match(/-/g) || []).length;
  const unicodeDashCount = (normalized.match(/[\u2010-\u2015\u2212]/g) || []).length;
  const totalSeparators = dashCount + unicodeDashCount;

  let prefix = '';
  let sequence = '';

  if (totalSeparators === 0) {
    errors.push('LLPIN is missing its required hyphen separator (expected format: AAA-1234).');
    // Inspect letters vs digits if purely alphanumeric without spaces
    if (/^[A-Z0-9]+$/.test(normalized)) {
      const m = normalized.match(/^([A-Z]+)([0-9]+)$/);
      if (m) {
        prefix = m[1];
        sequence = m[2];
        if (prefix.length !== 3) {
          errors.push(`LLPIN letter prefix "${prefix}" must contain 3 letters (received ${prefix.length}).`);
        }
        if (sequence.length !== 4) {
          errors.push(`LLPIN numeric sequence "${sequence}" must contain 4 digits (received ${sequence.length}).`);
        }
      } else {
        errors.push('LLPIN must start with 3 letters followed by a hyphen and 4 digits (e.g., AAA-1234).');
      }
    }
  } else if (totalSeparators > 1) {
    errors.push(`LLPIN contains ${totalSeparators} hyphen separators; expected exactly 1 (format: AAA-1234).`);
  } else {
    const parts = normalized.replace(UNICODE_DASH_REGEX, '-').split('-');
    prefix = parts[0];
    sequence = parts[1];

    if (prefix.length !== 3) {
      errors.push(`LLPIN letter prefix "${prefix}" must contain 3 letters (received ${prefix.length}).`);
    } else if (!ASCII_LETTERS.test(prefix)) {
      errors.push(`LLPIN letter prefix "${prefix}" must contain only letters A–Z.`);
    }

    if (sequence.length !== 4) {
      errors.push(`LLPIN numeric sequence "${sequence}" must contain 4 digits (received ${sequence.length}).`);
    } else if (!ASCII_DIGITS.test(sequence)) {
      errors.push(`LLPIN numeric sequence "${sequence}" must contain only digits 0–9.`);
    } else if (sequence === '0000') {
      warnings.push(
        'Numeric sequence "0000" is unusual because sequential LLPIN numbering typically starts at 0001. Verify against official MCA records.'
      );
    }
  }

  // Flag any extra punctuation other than hyphen
  if (/[^A-Z0-9\-\s]/.test(normalized) && !UNICODE_DASH_REGEX.test(normalized) && ASCII_ONLY_PRINTABLE.test(normalized)) {
    errors.push('Contains unexpected special characters. LLPINs allow only letters A–Z, a single hyphen "-", and digits 0–9.');
  }

  // Ensure exact canonical format if no dash-based structural errors occurred
  if (hasAsciiHyphen && totalSeparators === 1 && errors.length === 0 && !/^[A-Z]{3}-[0-9]{4}$/.test(normalized)) {
    errors.push('LLPIN must match the format AAA-1234 (3 letters, hyphen, 4 digits).');
  }

  let status = 'valid';
  if (errors.length > 0) {
    status = 'invalid';
  } else if (warnings.length > 0) {
    status = 'needs_review';
  }

  const fields = {
    listingStatus: 'Not applicable',
    industryCode: 'Not encoded',
    industryNote: 'LLPINs do not encode industry or NIC classifications.',
    stateCode: 'Not encoded',
    stateName: 'Not encoded',
    stateTier: 'not_encoded',
    incorporationYear: 'Not encoded',
    companyClassification: 'Not applicable',
    companyClassificationDescription: null,
    registrationNumber: status !== 'invalid' ? sequence : 'Invalid',
    alphaPrefix: /^[A-Z]{3}$/.test(prefix) ? prefix : prefix || 'Invalid',
    numericSequence: /^[0-9]{4}$/.test(sequence) ? sequence : sequence || 'Invalid',
  };

  const segments =
    status !== 'invalid'
      ? [
          {
            value: prefix,
            label: 'Series',
            meaning: 'Alphabetical series',
            state: 'ok',
          },
          {
            value: '-',
            label: 'Separator',
            meaning: 'Required hyphen',
            state: 'ok',
          },
          {
            value: sequence,
            label: 'Sequence',
            meaning: sequence === '0000' ? 'Unusual (0000)' : 'Sequential number',
            state: sequence === '0000' ? 'warn' : 'ok',
          },
        ]
      : null;

  if (status !== 'invalid') {
    infoNotes.push(
      'An LLPIN is a permanent sequential identifier. State, incorporation year, listing status, and industry are not encoded in it.'
    );
  }

  return {
    originalInput: original,
    normalizedInput: normalized,
    wasNormalized: original !== normalized,
    identifierType: 'LLPIN',
    entityType: 'Limited Liability Partnership',
    status,
    errors,
    warnings,
    infoNotes,
    fields,
    segments,
  };
}

/**
 * Validates a single identifier string.
 */
export function validateIdentifier(raw, options = {}) {
  const { original, normalized } = normalizeInput(raw);

  if (normalized.length === 0) {
    return {
      originalInput: original,
      normalizedInput: '',
      wasNormalized: false,
      identifierType: 'Empty',
      entityType: 'Not applicable',
      status: 'invalid',
      errors: ['Input is empty. Enter a 21-character CIN or an LLPIN (e.g., AAA-1234).'],
      warnings: [],
      infoNotes: [],
      fields: null,
      segments: null,
    };
  }

  const kind = detectIdentifierKind(normalized);

  if (kind === 'cin') {
    return validateCIN(normalized, original, options);
  }

  if (kind === 'llpin') {
    return validateLLPIN(normalized, original);
  }

  if (kind === 'foreign_hint') {
    const isFlPrefix = normalized.startsWith('FL');
    const hintLabel = isFlPrefix ? 'FLLPIN (Foreign LLPIN)' : 'FCRN (Foreign Company Registration Number)';
    return {
      originalInput: original,
      normalizedInput: normalized,
      wasNormalized: original !== normalized,
      identifierType: isFlPrefix ? 'Possible FLLPIN' : 'Possible FCRN',
      entityType: isFlPrefix ? 'Possible Foreign LLP' : 'Possible Foreign Company',
      status: 'needs_review',
      errors: [],
      warnings: [
        `This resembles an MCA ${hintLabel}, not a domestic 21-character CIN or AAA-1234 LLPIN. This tool validates domestic CIN and LLPIN formats only; verify foreign entity registrations on the MCA portal.`,
      ],
      infoNotes: [],
      fields: {
        listingStatus: 'Not applicable',
        industryCode: 'Not encoded',
        industryNote: 'Foreign entity registration numbers do not follow domestic CIN encoding.',
        stateCode: 'Not encoded',
        stateName: 'Not encoded',
        stateTier: 'not_encoded',
        incorporationYear: 'Not encoded',
        companyClassification: 'Not applicable',
        companyClassificationDescription: null,
        registrationNumber: normalized,
      },
      segments: null,
    };
  }

  const errors = [];
  const nonAscii = describeNonAscii(normalized);
  if (nonAscii) {
    errors.push(`Contains unexpected non-ASCII character: ${nonAscii}.`);
  }
  errors.push(
    `Unrecognized format (received ${normalized.length} character${normalized.length === 1 ? '' : 's'}). Enter a 21-character CIN (e.g., L17110MH1973PLC019786) or an LLPIN formatted as AAA-1234.`
  );

  return {
    originalInput: original,
    normalizedInput: normalized,
    wasNormalized: original !== normalized,
    identifierType: 'Unknown',
    entityType: 'Unknown',
    status: 'invalid',
    errors,
    warnings: [],
    infoNotes: [],
    fields: null,
    segments: null,
  };
}

/**
 * Validates multiline bulk input while preserving 1-based line numbers
 * and flagging duplicate normalized identifiers without dropping them.
 */
export function validateBatch(rawText, options = {}) {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const maxLines = Number.isInteger(options.maxLines) ? options.maxLines : MAX_INPUT_LINES;
  const text = String(rawText ?? '');
  const lines = text.split(/\r\n|\n|\r/);

  const results = [];
  const firstSeenLine = new Map();
  let nonEmptyCount = 0;
  let droppedLines = 0;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    if (rawLine.trim().length === 0) {
      continue;
    }

    nonEmptyCount++;
    if (results.length >= maxLines) {
      droppedLines++;
      continue;
    }

    const lineNumber = i + 1;
    const item = validateIdentifier(rawLine, options);
    const dedupeKey = item.normalizedInput;
    const isDuplicate = firstSeenLine.has(dedupeKey);
    const duplicateOfLine = isDuplicate ? firstSeenLine.get(dedupeKey) : null;

    if (!isDuplicate) {
      firstSeenLine.set(dedupeKey, lineNumber);
    }

    results.push({
      ...item,
      lineNumber,
      isDuplicate,
      duplicateOfLine,
    });
  }

  let valid = 0;
  let needsReview = 0;
  let invalid = 0;
  let duplicates = 0;
  let cinCount = 0;
  let llpinCount = 0;

  for (const r of results) {
    if (r.status === 'valid') valid++;
    else if (r.status === 'needs_review') needsReview++;
    else invalid++;

    if (r.isDuplicate) duplicates++;
    if (r.identifierType === 'CIN') cinCount++;
    if (r.identifierType === 'LLPIN') llpinCount++;
  }

  const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    results,
    summary: {
      total: results.length,
      valid,
      needsReview,
      invalid,
      duplicates,
      cinCount,
      llpinCount,
      truncated: droppedLines > 0,
      droppedLines,
      maxLines,
      nonEmptyTotal: nonEmptyCount,
      durationMs: Math.round((endMs - startMs) * 100) / 100,
    },
  };
}

/**
 * Counts non-empty lines quickly for the live counter without running full validation.
 */
export function countNonEmptyLines(rawText) {
  const text = String(rawText ?? '');
  if (!text) return 0;
  const lines = text.split(/\r\n|\n|\r/);
  let count = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().length > 0) count++;
  }
  return count;
}
