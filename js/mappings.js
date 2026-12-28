/**
 * Verified MCA code mappings and validation constants for CIN & LLPIN.
 * See docs/research.md for sources, historical context, and uncertainties.
 */

export const MIN_HISTORICAL_YEAR = 1850; // Joint Stock Companies Act, 1850
export const EARLIEST_REVIEW_YEAR = 1800; // Pre-1850 years require manual review
export const MAX_INPUT_LINES = 10000; // Practical browser safety cap

export const LISTING_STATUS_MAP = Object.freeze({
  L: Object.freeze({
    code: 'L',
    label: 'Listed',
    description: 'Listed on a recognized stock exchange in India.',
  }),
  U: Object.freeze({
    code: 'U',
    label: 'Unlisted',
    description: 'Not listed on a recognized stock exchange in India.',
  }),
});

/**
 * State & Union Territory codes appearing in positions 7-8 of a CIN.
 * tier:
 *   - 'standard'   : Widely verified current MCA code.
 *   - 'historical' : Valid legacy, renamed, or dual-use code (valid with note).
 *   - 'unverified' : Disputed across third-party sources (needs manual review).
 */
export const STATE_CODE_MAP = Object.freeze({
  AN: Object.freeze({ name: 'Andaman and Nicobar Islands', type: 'Union Territory', tier: 'standard' }),
  AP: Object.freeze({ name: 'Andhra Pradesh', type: 'State', tier: 'standard' }),
  AR: Object.freeze({ name: 'Arunachal Pradesh', type: 'State', tier: 'standard' }),
  AS: Object.freeze({ name: 'Assam', type: 'State', tier: 'standard' }),
  BR: Object.freeze({ name: 'Bihar', type: 'State', tier: 'standard' }),
  CH: Object.freeze({ name: 'Chandigarh', type: 'Union Territory', tier: 'standard' }),
  CG: Object.freeze({
    name: 'Chhattisgarh',
    type: 'State',
    tier: 'historical',
    note: 'Alternative code for Chhattisgarh; "CT" is also widely used in MCA records.',
  }),
  CT: Object.freeze({
    name: 'Chhattisgarh',
    type: 'State',
    tier: 'historical',
    note: 'Recognized code for Chhattisgarh (state formed in 2000); "CG" also appears in some registries.',
  }),
  DD: Object.freeze({
    name: 'Daman and Diu (historical UT)',
    type: 'Union Territory',
    tier: 'historical',
    note: 'Historical code used prior to the January 2020 merger of Daman & Diu with Dadra & Nagar Haveli into "DN".',
  }),
  DL: Object.freeze({ name: 'Delhi', type: 'Union Territory', tier: 'standard' }),
  DN: Object.freeze({
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    type: 'Union Territory',
    tier: 'standard',
    note: 'Unified Union Territory code since January 2020 (previously Dadra and Nagar Haveli only).',
  }),
  GA: Object.freeze({ name: 'Goa', type: 'State', tier: 'standard' }),
  GJ: Object.freeze({ name: 'Gujarat', type: 'State', tier: 'standard' }),
  HP: Object.freeze({ name: 'Himachal Pradesh', type: 'State', tier: 'standard' }),
  HR: Object.freeze({ name: 'Haryana', type: 'State', tier: 'standard' }),
  JH: Object.freeze({ name: 'Jharkhand', type: 'State', tier: 'standard' }),
  JK: Object.freeze({
    name: 'Jammu and Kashmir',
    type: 'Union Territory',
    tier: 'standard',
    note: 'Entities incorporated in Ladakh prior to the 2019 reorganization also carry "JK".',
  }),
  KA: Object.freeze({ name: 'Karnataka', type: 'State', tier: 'standard' }),
  KL: Object.freeze({ name: 'Kerala', type: 'State', tier: 'standard' }),
  LA: Object.freeze({
    name: 'Ladakh',
    type: 'Union Territory',
    tier: 'standard',
    note: 'Union Territory created in 2019; older entities from the region retain "JK".',
  }),
  LD: Object.freeze({ name: 'Lakshadweep', type: 'Union Territory', tier: 'standard' }),
  MH: Object.freeze({ name: 'Maharashtra', type: 'State', tier: 'standard' }),
  ML: Object.freeze({ name: 'Meghalaya', type: 'State', tier: 'standard' }),
  MN: Object.freeze({ name: 'Manipur', type: 'State', tier: 'standard' }),
  MP: Object.freeze({ name: 'Madhya Pradesh', type: 'State', tier: 'standard' }),
  MZ: Object.freeze({ name: 'Mizoram', type: 'State', tier: 'standard' }),
  NL: Object.freeze({ name: 'Nagaland', type: 'State', tier: 'standard' }),
  OD: Object.freeze({
    name: 'Odisha',
    type: 'State',
    tier: 'historical',
    note: 'Modern code for Odisha (renamed from Orissa in 2011); older CINs retain "OR".',
  }),
  OR: Object.freeze({
    name: 'Odisha (formerly Orissa)',
    type: 'State',
    tier: 'historical',
    note: 'Historical code used before Odisha was renamed from Orissa in 2011; widely present in active CINs.',
  }),
  PB: Object.freeze({ name: 'Punjab', type: 'State', tier: 'standard' }),
  PN: Object.freeze({
    name: 'Unverified / ambiguous (sources cite Maharashtra/ROC Pune or Punjab)',
    type: 'Unknown',
    tier: 'unverified',
    note: 'Third-party references conflict on "PN" (some map it to ROC Pune/Maharashtra, others to Punjab). Verify against official MCA records.',
  }),
  PY: Object.freeze({ name: 'Puducherry', type: 'Union Territory', tier: 'standard' }),
  RJ: Object.freeze({ name: 'Rajasthan', type: 'State', tier: 'standard' }),
  SK: Object.freeze({ name: 'Sikkim', type: 'State', tier: 'standard' }),
  TG: Object.freeze({
    name: 'Telangana',
    type: 'State',
    tier: 'historical',
    note: 'Dual-use code for Telangana; "TS" also appears across MCA records.',
  }),
  TN: Object.freeze({ name: 'Tamil Nadu', type: 'State', tier: 'standard' }),
  TR: Object.freeze({ name: 'Tripura', type: 'State', tier: 'standard' }),
  TS: Object.freeze({
    name: 'Telangana',
    type: 'State',
    tier: 'historical',
    note: 'Used after the 2014 bifurcation of Andhra Pradesh; "TG" also appears across MCA records.',
  }),
  UK: Object.freeze({
    name: 'Uttarakhand (unverified CIN code)',
    type: 'State',
    tier: 'unverified',
    note: 'Common outside CINs, whereas MCA CINs typically use "UT" or historical "UR". Verify against official MCA records.',
  }),
  UP: Object.freeze({ name: 'Uttar Pradesh', type: 'State', tier: 'standard' }),
  UR: Object.freeze({
    name: 'Uttarakhand (historical / Uttaranchal)',
    type: 'State',
    tier: 'historical',
    note: 'Historical code from the Uttaranchal era; retained in older CINs while newer records use "UT".',
  }),
  UT: Object.freeze({
    name: 'Uttarakhand',
    type: 'State',
    tier: 'historical',
    note: 'Standard MCA CIN code for Uttarakhand; legacy records may carry "UR".',
  }),
  WB: Object.freeze({ name: 'West Bengal', type: 'State', tier: 'standard' }),
});

/**
 * Verified 3-letter company classification codes (positions 13-15 of a CIN).
 */
export const COMPANY_CLASS_MAP = Object.freeze({
  PTC: Object.freeze({
    label: 'Private Limited Company',
    description: 'Privately held company with restricted share transfers.',
  }),
  PLC: Object.freeze({
    label: 'Public Limited Company',
    description: 'Public company (may be listed or unlisted).',
  }),
  OPC: Object.freeze({
    label: 'One Person Company',
    description: 'Private company with a single member/shareholder (cannot be listed).',
  }),
  GOI: Object.freeze({
    label: 'Government of India Company',
    description: 'Central Government company (majority owned by the Government of India).',
  }),
  SGC: Object.freeze({
    label: 'State Government Company',
    description: 'Company majority owned or controlled by a State Government.',
  }),
  FTC: Object.freeze({
    label: 'Subsidiary of a Foreign Company',
    description: 'Domestic company incorporated as a subsidiary of a foreign body corporate.',
  }),
  NPL: Object.freeze({
    label: 'Not-for-Profit License Company (Section 8)',
    description: 'Non-profit company licensed under Section 8 (formerly Section 25).',
  }),
  ULL: Object.freeze({
    label: 'Public Company with Unlimited Liability',
    description: 'Rare public company structure where member liability is unlimited.',
  }),
  ULT: Object.freeze({
    label: 'Private Company with Unlimited Liability',
    description: 'Rare private company structure where member liability is unlimited.',
  }),
  GAP: Object.freeze({
    label: 'General Association — Public',
    description: 'Public association-style company, commonly limited by guarantee.',
  }),
  GAT: Object.freeze({
    label: 'General Association — Private',
    description: 'Private association-style company, commonly limited by guarantee.',
  }),
  FLC: Object.freeze({
    label: 'Financial Lease Company',
    description: 'Public company structured specifically for financial leasing.',
  }),
});

export const UNICODE_DASH_REGEX = /[\u2010-\u2015\u2212]/;
export const ASCII_ONLY_PRINTABLE = /^[\x20-\x7E]*$/;
export const ASCII_LETTERS = /^[A-Z]+$/;
export const ASCII_DIGITS = /^[0-9]+$/;
