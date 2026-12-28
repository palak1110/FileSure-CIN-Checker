import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeInput,
  validateIdentifier,
  validateBatch,
  countNonEmptyLines,
} from '../js/validator.js';
import { sanitizeCsvCell, generateCsv, formatResultText } from '../js/export.js';

const OPTS = { currentYear: 2026 };

describe('Input normalization', () => {
  it('trims leading and trailing spaces and uppercases ASCII letters', () => {
    const res = normalizeInput('  l17110mh1973plc019786 \t');
    assert.equal(res.original, '  l17110mh1973plc019786 \t');
    assert.equal(res.normalized, 'L17110MH1973PLC019786');
    assert.equal(res.wasNormalized, true);
  });

  it('does not silently strip internal whitespace or hyphens', () => {
    const res = normalizeInput(' L17110 MH 1973 PLC 019786 ');
    assert.equal(res.normalized, 'L17110 MH 1973 PLC 019786');
  });

  it('does not alter non-ASCII characters like sharp-s during uppercasing', () => {
    const res = normalizeInput('ßaa-1234');
    assert.equal(res.normalized, 'ßAA-1234');
    assert.equal(res.normalized.length, 8);
  });

  it('marks clean uppercase input as not normalized', () => {
    const res = normalizeInput('AAA-1234');
    assert.equal(res.wasNormalized, false);
  });
});

describe('Valid CINs — real-world and verified formats', () => {
  it('validates Reliance Industries listed CIN (L17110MH1973PLC019786)', () => {
    const r = validateIdentifier('L17110MH1973PLC019786', OPTS);
    assert.equal(r.status, 'valid');
    assert.equal(r.identifierType, 'CIN');
    assert.equal(r.entityType, 'Company');
    assert.equal(r.fields.listingStatus, 'Listed (L)');
    assert.equal(r.fields.industryCode, '17110');
    assert.equal(r.fields.stateName, 'Maharashtra (MH)');
    assert.equal(r.fields.incorporationYear, '1973');
    assert.equal(r.fields.companyClassification, 'Public Limited Company (PLC)');
    assert.equal(r.fields.registrationNumber, '019786');
    assert.equal(r.segments.length, 6);
    assert.equal(r.errors.length, 0);
    assert.equal(r.warnings.length, 0);
  });

  it('validates Infosys CIN without mislabelling legacy NIC code 85110 as health', () => {
    const r = validateIdentifier('L85110KA1981PLC013115', OPTS);
    assert.equal(r.status, 'valid');
    assert.equal(r.fields.industryCode, '85110');
    assert.equal(r.fields.stateName, 'Karnataka (KA)');
    assert.equal(r.fields.industryNote.includes('no description is inferred'), true);
  });

  it('validates TCS CIN (L22210MH1995PLC084781)', () => {
    const r = validateIdentifier('L22210MH1995PLC084781', OPTS);
    assert.equal(r.status, 'valid');
    assert.equal(r.fields.industryCode, '22210');
    assert.equal(r.fields.incorporationYear, '1995');
  });

  it('validates unlisted private limited CIN (PTC)', () => {
    const r = validateIdentifier('U72200KA2015PTC082145', OPTS);
    assert.equal(r.status, 'valid');
    assert.equal(r.fields.listingStatus, 'Unlisted (U)');
    assert.equal(r.fields.companyClassification, 'Private Limited Company (PTC)');
  });

  it('validates Government of India company CINs (Coal India & NTPC)', () => {
    const coalIndia = validateIdentifier('L23109WB1973GOI028844', OPTS);
    const ntpc = validateIdentifier('L40101DL1975GOI007966', OPTS);
    assert.equal(coalIndia.status, 'valid');
    assert.equal(coalIndia.fields.companyClassification, 'Government of India Company (GOI)');
    assert.equal(ntpc.status, 'valid');
    assert.equal(ntpc.fields.stateName, 'Delhi (DL)');
  });

  it('validates all other verified company classifications', () => {
    const cases = [
      ['U72200KA2013OPC097389', 'One Person Company (OPC)'],
      ['U40109GJ2010SGC061234', 'State Government Company (SGC)'],
      ['U72900HR2019FTC078901', 'Subsidiary of a Foreign Company (FTC)'],
      ['U85300DL2018NPL332211', 'Not-for-Profit License Company (Section 8) (NPL)'],
      ['U74999MH2005ULL154321', 'Public Company with Unlimited Liability (ULL)'],
      ['U74999TN2008ULT067890', 'Private Company with Unlimited Liability (ULT)'],
      ['U91990WB1998GAP087654', 'General Association — Public (GAP)'],
      ['U91990KL2001GAT012345', 'General Association — Private (GAT)'],
      ['U65910MH1994FLC078123', 'Financial Lease Company (FLC)'],
    ];
    for (const [cin, expectedClass] of cases) {
      const r = validateIdentifier(cin, OPTS);
      assert.equal(r.status, 'valid', `Expected ${cin} to be valid`);
      assert.equal(r.fields.companyClassification, expectedClass);
    }
  });

  it('validates 19th-century historical CINs (1857, 1863, 1871)', () => {
    assert.equal(validateIdentifier('U74999RJ1857PLC000649', OPTS).status, 'valid');
    assert.equal(validateIdentifier('L99999MH1863PLC000002', OPTS).status, 'valid');
    assert.equal(validateIdentifier('L17120MH1871PLC000005', OPTS).status, 'valid');
  });

  it('validates current incorporation year boundary (2026)', () => {
    const r = validateIdentifier('U62011KA2026PTC123456', OPTS);
    assert.equal(r.status, 'valid');
    assert.equal(r.fields.incorporationYear, '2026');
  });

  it('accepts lowercase CIN and preserves original input', () => {
    const r = validateIdentifier('  l17110mh1973plc019786  ', OPTS);
    assert.equal(r.status, 'valid');
    assert.equal(r.originalInput, '  l17110mh1973plc019786  ');
    assert.equal(r.normalizedInput, 'L17110MH1973PLC019786');
    assert.equal(r.wasNormalized, true);
  });

  it('validates diverse standard state and UT codes (including LA, DN, PY, SK, AN, LD)', () => {
    const states = [
      ['LA', 'Ladakh'],
      ['DN', 'Dadra and Nagar Haveli and Daman and Diu'],
      ['PY', 'Puducherry'],
      ['SK', 'Sikkim'],
      ['AN', 'Andaman and Nicobar Islands'],
      ['LD', 'Lakshadweep'],
      ['JH', 'Jharkhand'],
      ['MZ', 'Mizoram'],
      ['NL', 'Nagaland'],
      ['ML', 'Meghalaya'],
      ['MN', 'Manipur'],
      ['TR', 'Tripura'],
      ['AR', 'Arunachal Pradesh'],
      ['CH', 'Chandigarh'],
      ['GA', 'Goa'],
      ['HP', 'Himachal Pradesh'],
      ['PB', 'Punjab'],
      ['UP', 'Uttar Pradesh'],
      ['AP', 'Andhra Pradesh'],
      ['AS', 'Assam'],
      ['BR', 'Bihar'],
    ];
    for (const [code, expectedName] of states) {
      const r = validateIdentifier(`U72200${code}2021PTC012345`, OPTS);
      assert.equal(r.status, 'valid', `Expected state ${code} to be valid`);
      assert.ok(r.fields.stateName.includes(expectedName));
    }
  });

  it('validates recognized historical/dual-use state codes with informational notes', () => {
    const historical = ['OR', 'OD', 'UR', 'UT', 'TG', 'TS', 'CT', 'CG', 'DD'];
    for (const code of historical) {
      const r = validateIdentifier(`U72200${code}2016PTC012345`, OPTS);
      assert.equal(r.status, 'valid', `Expected historical state ${code} to remain valid`);
      assert.equal(r.warnings.length, 0);
      assert.ok(r.infoNotes.length >= 1, `Expected info note for historical code ${code}`);
    }
  });
});

describe('CIN warnings & needs_review cases', () => {
  it('flags unrecognized state code as needs_review rather than invalid', () => {
    const r = validateIdentifier('U72200XX2020PTC123456', OPTS);
    assert.equal(r.status, 'needs_review');
    assert.equal(r.errors.length, 0);
    assert.ok(r.warnings.some((w) => w.includes('"XX"') && w.includes('not recognized')));
  });

  it('flags disputed state codes PN and UK as needs_review', () => {
    const pn = validateIdentifier('U72200PN2019PTC123456', OPTS);
    const uk = validateIdentifier('U72200UK2019PTC123456', OPTS);
    assert.equal(pn.status, 'needs_review');
    assert.equal(uk.status, 'needs_review');
  });

  it('flags unrecognized company classification code as needs_review', () => {
    const r = validateIdentifier('U72200MH2020XYZ123456', OPTS);
    assert.equal(r.status, 'needs_review');
    assert.equal(r.errors.length, 0);
    assert.ok(r.warnings.some((w) => w.includes('"XYZ"') && w.includes('not recognized')));
  });

  it('flags Listed + OPC combination as needs_review anomaly', () => {
    const r = validateIdentifier('L72200KA2022OPC123456', OPTS);
    assert.equal(r.status, 'needs_review');
    assert.ok(r.warnings.some((w) => w.includes('One Person Company') && w.includes('cannot be listed')));
  });

  it('flags pre-1850 year (1840) as needs_review', () => {
    const r = validateIdentifier('U74999WB1840PLC000010', OPTS);
    assert.equal(r.status, 'needs_review');
    assert.ok(r.warnings.some((w) => w.includes('1850')));
  });

  it('flags registration number 000000 as needs_review', () => {
    const r = validateIdentifier('U72200MH2020PTC000000', OPTS);
    assert.equal(r.status, 'needs_review');
    assert.ok(r.warnings.some((w) => w.includes('000000')));
  });

  it('identifies FCRN-like and FLLPIN-like foreign identifiers separately', () => {
    const fcrn = validateIdentifier('F01234', OPTS);
    const fllpin = validateIdentifier('FL00123', OPTS);
    assert.equal(fcrn.status, 'needs_review');
    assert.equal(fcrn.identifierType, 'Possible FCRN');
    assert.equal(fllpin.status, 'needs_review');
    assert.equal(fllpin.identifierType, 'Possible FLLPIN');
  });
});

describe('Invalid CINs — specific, non-cascading errors', () => {
  it('reports length error for 20-char CIN without cascading field errors', () => {
    const r = validateIdentifier('L17110MH1973PLC01978', OPTS);
    assert.equal(r.status, 'invalid');
    assert.equal(r.identifierType, 'CIN');
    assert.equal(r.errors.length, 1);
    assert.ok(r.errors[0].includes('Expected 21 characters'));
    assert.ok(r.errors[0].includes('received 20'));
  });

  it('reports length error for 22-char CIN without cascading field errors', () => {
    const r = validateIdentifier('L17110MH1973PLC0197861', OPTS);
    assert.equal(r.status, 'invalid');
    assert.equal(r.errors.length, 1);
    assert.ok(r.errors[0].includes('received 22'));
  });

  it('reports invalid listing status', () => {
    const r = validateIdentifier('X17110MH1973PLC019786', OPTS);
    assert.equal(r.status, 'invalid');
    assert.ok(r.errors.some((e) => e.includes('must be L (Listed) or U (Unlisted)')));
  });

  it('reports non-numeric industry code', () => {
    const r = validateIdentifier('L17A10MH1973PLC019786', OPTS);
    assert.equal(r.status, 'invalid');
    assert.ok(r.errors.some((e) => e.includes('five digits')));
  });

  it('reports numeric state code', () => {
    const r = validateIdentifier('L17110M11973PLC019786', OPTS);
    assert.equal(r.status, 'invalid');
    assert.ok(r.errors.some((e) => e.includes('two letters')));
  });

  it('reports non-numeric incorporation year', () => {
    const r = validateIdentifier('L17110MH19ABPLC019786', OPTS);
    assert.equal(r.status, 'invalid');
    assert.ok(r.errors.some((e) => e.includes('four digits')));
  });

  it('reports future incorporation year', () => {
    const r = validateIdentifier('U72200KA2099PTC012345', OPTS);
    assert.equal(r.status, 'invalid');
    assert.ok(r.errors.some((e) => e.includes('in the future')));
  });

  it('reports year 0000 and implausibly early year 1750 as invalid', () => {
    const zero = validateIdentifier('U72200KA0000PTC012345', OPTS);
    const early = validateIdentifier('U72200KA1750PTC012345', OPTS);
    assert.equal(zero.status, 'invalid');
    assert.ok(zero.errors.some((e) => e.includes('0000')));
    assert.equal(early.status, 'invalid');
    assert.ok(early.errors.some((e) => e.includes('implausibly early')));
  });

  it('reports non-letter company classification', () => {
    const r = validateIdentifier('U72200KA2020P1C012345', OPTS);
    assert.equal(r.status, 'invalid');
    assert.ok(r.errors.some((e) => e.includes('three letters')));
  });

  it('reports non-numeric registration number', () => {
    const r = validateIdentifier('U72200KA2020PTC01234A', OPTS);
    assert.equal(r.status, 'invalid');
    assert.ok(r.errors.some((e) => e.includes('six digits')));
  });

  it('reports multiple independent errors simultaneously for a 21-char CIN', () => {
    const r = validateIdentifier('X17A10992099P1C01234Z', OPTS);
    assert.equal(r.status, 'invalid');
    assert.ok(r.errors.length >= 5, `Expected >= 5 errors, got ${r.errors.length}`);
  });

  it('rejects internal spaces without silently removing them', () => {
    const r = validateIdentifier('L17110 MH 1973 PLC 019786', OPTS);
    assert.equal(r.status, 'invalid');
    assert.ok(r.errors.some((e) => e.includes('internal whitespace')));
  });
});

describe('LLPIN validation & decoding', () => {
  it('validates standard LLPIN (AAA-1234) and marks unencoded fields honestly', () => {
    const r = validateIdentifier('AAA-1234', OPTS);
    assert.equal(r.status, 'valid');
    assert.equal(r.identifierType, 'LLPIN');
    assert.equal(r.entityType, 'Limited Liability Partnership');
    assert.equal(r.fields.alphaPrefix, 'AAA');
    assert.equal(r.fields.numericSequence, '1234');
    assert.equal(r.fields.stateName, 'Not encoded');
    assert.equal(r.fields.incorporationYear, 'Not encoded');
    assert.equal(r.fields.listingStatus, 'Not applicable');
    assert.equal(r.fields.industryCode, 'Not encoded');
    assert.equal(r.segments.length, 3);
  });

  it('accepts lowercase LLPIN with surrounding spaces', () => {
    const r = validateIdentifier('  acb-9876  ', OPTS);
    assert.equal(r.status, 'valid');
    assert.equal(r.normalizedInput, 'ACB-9876');
    assert.equal(r.originalInput, '  acb-9876  ');
    assert.equal(r.wasNormalized, true);
  });

  it('flags AAA-0000 as needs_review', () => {
    const r = validateIdentifier('AAA-0000', OPTS);
    assert.equal(r.status, 'needs_review');
    assert.ok(r.warnings.some((w) => w.includes('0000')));
  });

  it('rejects LLPIN missing hyphen separator', () => {
    const r = validateIdentifier('AAA1234', OPTS);
    assert.equal(r.status, 'invalid');
    assert.equal(r.identifierType, 'LLPIN');
    assert.ok(r.errors.some((e) => e.includes('missing its required hyphen')));
  });

  it('rejects LLPIN with Unicode en-dash instead of ASCII hyphen', () => {
    const r = validateIdentifier('AAA–1234', OPTS);
    assert.equal(r.status, 'invalid');
    assert.ok(r.errors.some((e) => e.includes('U+2013')));
  });

  it('rejects LLPIN with incorrect letter prefix length or digits', () => {
    const shortPrefix = validateIdentifier('AA-1234', OPTS);
    const longPrefix = validateIdentifier('AAAA-1234', OPTS);
    const digitInPrefix = validateIdentifier('A1A-1234', OPTS);
    assert.equal(shortPrefix.status, 'invalid');
    assert.ok(shortPrefix.errors.some((e) => e.includes('3 letters')));
    assert.equal(longPrefix.status, 'invalid');
    assert.ok(longPrefix.errors.some((e) => e.includes('3 letters')));
    assert.equal(digitInPrefix.status, 'invalid');
    assert.ok(digitInPrefix.errors.some((e) => e.includes('only letters')));
  });

  it('rejects LLPIN with incorrect numeric sequence length or letters', () => {
    const shortNum = validateIdentifier('AAA-123', OPTS);
    const longNum = validateIdentifier('AAA-12345', OPTS);
    const letterInNum = validateIdentifier('AAA-12A4', OPTS);
    assert.equal(shortNum.status, 'invalid');
    assert.ok(shortNum.errors.some((e) => e.includes('4 digits')));
    assert.equal(longNum.status, 'invalid');
    assert.ok(longNum.errors.some((e) => e.includes('4 digits')));
    assert.equal(letterInNum.status, 'invalid');
    assert.ok(letterInNum.errors.some((e) => e.includes('only digits')));
  });

  it('rejects LLPIN with multiple hyphens or internal spaces', () => {
    const doubleDash = validateIdentifier('AAA--1234', OPTS);
    const spaced = validateIdentifier('AAA - 1234', OPTS);
    assert.equal(doubleDash.status, 'invalid');
    assert.ok(doubleDash.errors.some((e) => e.includes('2 hyphen separators')));
    assert.equal(spaced.status, 'invalid');
    assert.ok(spaced.errors.some((e) => e.includes('internal whitespace')));
  });
});

describe('Empty, special, Unicode, and injection inputs', () => {
  it('handles empty and whitespace-only single inputs', () => {
    assert.equal(validateIdentifier('', OPTS).status, 'invalid');
    assert.equal(validateIdentifier('   \t  ', OPTS).status, 'invalid');
  });

  it('handles HTML and script injection strings safely as invalid', () => {
    const payloads = [
      '<script>alert(1)</script>',
      '<img src=x onerror=alert(1)>',
      'javascript:alert(1)',
    ];
    for (const p of payloads) {
      const r = validateIdentifier(p, OPTS);
      assert.equal(r.status, 'invalid');
      assert.equal(r.originalInput, p);
    }
  });

  it('detects Cyrillic lookalike characters and zero-width spaces', () => {
    const cyrillic = validateIdentifier('АAA-1234', OPTS); // First char is U+0410
    const zwsp = validateIdentifier('L17110MH1973PLC01978\u200B6', OPTS);
    assert.equal(cyrillic.status, 'invalid');
    assert.ok(cyrillic.errors.some((e) => e.includes('non-ASCII')));
    assert.equal(zwsp.status, 'invalid');
    assert.ok(zwsp.errors.some((e) => e.includes('U+200B')));
  });

  it('rejects special character noise and emoji', () => {
    assert.equal(validateIdentifier('L17110@MH1973#PLC0197', OPTS).status, 'invalid');
    assert.equal(validateIdentifier('🏢L17110MH1973PLC019786', OPTS).status, 'invalid');
  });

  it('routes hyphenated non-LLPIN strings like BAD-ENTRY-1 to Unknown, not LLPIN', () => {
    const r = validateIdentifier('BAD-ENTRY-1', OPTS);
    assert.equal(r.status, 'invalid');
    assert.equal(r.identifierType, 'Unknown');
  });
});

describe('Batch processing & duplicate detection', () => {
  it('handles empty and whitespace-only batch input', () => {
    const b1 = validateBatch('', OPTS);
    const b2 = validateBatch('   \r\n\t\n  ', OPTS);
    assert.equal(b1.summary.total, 0);
    assert.equal(b2.summary.total, 0);
    assert.equal(countNonEmptyLines('   \r\n\n  '), 0);
  });

  it('handles Windows CRLF, Unix LF, blank lines, and preserves 1-based line numbers', () => {
    const input = '\r\nL17110MH1973PLC019786\r\n\r\n   \nAAA-1234\n\nU72200XX2020PTC123456\r\nBAD\n';
    const batch = validateBatch(input, OPTS);
    assert.equal(batch.summary.total, 4);
    assert.equal(batch.summary.valid, 2);
    assert.equal(batch.summary.needsReview, 1);
    assert.equal(batch.summary.invalid, 1);
    assert.equal(batch.summary.cinCount, 2);
    assert.equal(batch.summary.llpinCount, 1);
    assert.deepEqual(
      batch.results.map((r) => r.lineNumber),
      [2, 5, 7, 8]
    );
  });

  it('flags duplicate normalized identifiers while keeping every row', () => {
    const input = 'L17110MH1973PLC019786\n  l17110mh1973plc019786  \nAAA-1234\naaa-1234';
    const batch = validateBatch(input, OPTS);
    assert.equal(batch.summary.total, 4);
    assert.equal(batch.summary.duplicates, 2);
    assert.equal(batch.results[0].isDuplicate, false);
    assert.equal(batch.results[1].isDuplicate, true);
    assert.equal(batch.results[1].duplicateOfLine, 1);
    assert.equal(batch.results[3].isDuplicate, true);
    assert.equal(batch.results[3].duplicateOfLine, 3);
  });

  it('processes 1,200 mixed identifiers quickly and accurately', () => {
    const lines = [];
    for (let i = 1; i <= 600; i++) {
      const seq = String(i).padStart(6, '0');
      lines.push(`U72200KA2022PTC${seq}`);
    }
    for (let i = 1; i <= 400; i++) {
      const seq = String(i).padStart(4, '0');
      lines.push(`AAB-${seq}`);
    }
    for (let i = 1; i <= 200; i++) {
      lines.push(`INVALID-ITEM-${i}`);
    }
    const batch = validateBatch(lines.join('\n'), OPTS);
    assert.equal(batch.summary.total, 1200);
    assert.equal(batch.summary.valid, 1000);
    assert.equal(batch.summary.invalid, 200);
    assert.equal(batch.summary.duplicates, 0);
    assert.ok(batch.summary.durationMs < 1000, `Expected <1000ms, got ${batch.summary.durationMs}ms`);
  });

  it('enforces maxLines safety cap cleanly', () => {
    const input = Array.from({ length: 15 }, () => 'AAA-1234').join('\n');
    const batch = validateBatch(input, { ...OPTS, maxLines: 10 });
    assert.equal(batch.summary.total, 10);
    assert.equal(batch.summary.truncated, true);
    assert.equal(batch.summary.droppedLines, 5);
  });
});

describe('Export safety (CSV formula injection & copy text)', () => {
  it('neutralizes formula injection characters (=, +, -, @, tab, leading spaces)', () => {
    assert.equal(sanitizeCsvCell('=CMD|"/C calc"!A0'), '"\'=CMD|""/C calc""!A0"');
    assert.equal(sanitizeCsvCell('+1+2'), '"\'+1+2"');
    assert.equal(sanitizeCsvCell('-123'), '"\'-123"');
    assert.equal(sanitizeCsvCell('@SUM(A1:A2)'), '"\'@SUM(A1:A2)"');
    assert.equal(sanitizeCsvCell('  =1+1'), '"\'  =1+1"');
    assert.equal(sanitizeCsvCell('L17110MH1973PLC019786'), 'L17110MH1973PLC019786');
  });

  it('generates valid RFC 4180 CSV headers and sanitized rows', () => {
    const batch = validateBatch('L17110MH1973PLC019786\n=HYPERLINK("http://bad")', OPTS);
    const csv = generateCsv(batch.results);
    const rows = csv.split('\r\n');
    assert.equal(rows.length, 3);
    assert.ok(rows[0].startsWith('Line,Original Input,Normalized,Identifier Type'));
    assert.ok(rows[2].includes('"\'=HYPERLINK'));
  });

  it('formats single result plain text clearly for clipboard copy', () => {
    const r = validateIdentifier('AAA-1234', OPTS);
    const txt = formatResultText(r);
    assert.ok(txt.includes('AAA-1234'));
    assert.ok(txt.includes('Limited Liability Partnership'));
    assert.ok(txt.includes('Not encoded'));
  });
});
