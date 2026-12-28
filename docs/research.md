# CIN & LLPIN Format Research

**Research Date:** 27 December 2026  
**Scope:** Structural rules, field codes, historical exceptions, and known limitations for Indian Corporate Identity Numbers (CIN) and Limited Liability Partnership Identification Numbers (LLPIN).

> [!IMPORTANT]
> This research documents **identifier structure and code mappings**, not live company registration records. A structurally valid identifier with recognized codes does **not** prove that an entity is registered, active, or legally compliant with the Ministry of Corporate Affairs (MCA).

---

## 1. Sources Consulted and Transparency Note

Direct programmatic scraping of `mca.gov.in` master tables was not performed in this environment. Rules below were verified through web search results across Indian government publications, statutory references, and corporate registry examples. Every source URL listed below was returned in search results during this session.

### Primary / Government & Statutory References
- Ministry of Corporate Affairs (MCA) — LLPIN format reference: `https://www.mca.gov.in` (LLP Portal / Form references returned via search redirect)
- Ministry of Statistics and Programme Implementation (MoSPI) — National Industrial Classification (NIC-2004 / NIC-2008) divisions: `https://www.mospi.gov.in`, `https://microdata.gov.in`
- Department of VAT, Daman & Diu (state/UT abbreviation table): `https://www.ddvat.gov.in`
- Puducherry Government NIC-2004 reference: `https://www.py.gov.in`
- Directorate of Commerce & Industries, Manipur NIC-2004 reference: `https://dcimanipur.gov.in`
- BSE India company listing reference (NTPC Ltd CIN): `https://www.bseindia.com`

### Verified Secondary & Corporate Record Cross-Checks
- Wikipedia — Corporate Identification Number (India) & Bombay Burmah Trading Corporation: `https://en.wikipedia.org`
- ZaubaCorp / Tofler / InstaFinancials / Tracxn / FalconEBiz — cross-checked real registered company CINs (Reliance Industries, Infosys, TCS, Coal India, NTPC, Bombay Burmah Trading Corp., Peninsula Land, etc.)
- TaxGuru, IncorpX, CS Pratik, Razorpay, Ujjivan SFB, Quicko, IndiaFilings, LegalXIndia, Company's Registration — cross-checked field definitions and conflicting third-party state code claims.

*(Note: Search tool results return HTTP redirect URLs; only canonical origin domains and specific real-world records returned in those results are cited here. We do **not** claim to have fetched or downloaded a complete official MCA master CSV.)*

---

## 2. Corporate Identity Number (CIN) Structure

Every domestic company registered under the Companies Act in India is allotted a unique **21-character alphanumeric CIN** by the Registrar of Companies (ROC) under the MCA.

Example: `L17110MH1973PLC019786` (Reliance Industries Limited)

| Position (1-based) | Length | Field | Format / Allowed Values |
| :--- | :--- | :--- | :--- |
| 1 | 1 | Listing Status | `L` (Listed) or `U` (Unlisted) |
| 2–6 | 5 | Industry / Economic Activity Code | 5 numeric digits (`00000`–`99999`), derived from NIC |
| 7–8 | 2 | State / UT (ROC Jurisdiction) Code | 2 uppercase ASCII letters |
| 9–12 | 4 | Year of Incorporation | 4 numeric digits (`YYYY`) |
| 13–15 | 3 | Company Classification / Ownership | 3 uppercase ASCII letters |
| 16–21 | 6 | ROC Registration Number | 6 numeric digits (`000000`–`999999`) |

Canonical structural pattern (uppercase normalized):
`^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$`

*(Note: Our validator checks the 6 segments independently once length is 21 so users get all specific field errors at once rather than a single generic regex failure.)*

---

## 3. Field-by-Field Verified Rules & Nuances

### 3.1 Listing Status (Position 1)
- `L` — Listed on a recognized stock exchange in India.
- `U` — Unlisted company.
- Any other character at position 1 is **invalid**.

### 3.2 Industry / Economic Activity Code (Positions 2–6)
- Must be **5 ASCII digits**.
- Based on India's **National Industrial Classification (NIC)** system maintained by MoSPI.
- **Critical real-world finding (Why we do NOT fabricate exact descriptions):**
  - **Infosys Limited** (`L85110KA1981PLC013115`, incorporated 1981): carries `85110`, which under **NIC-2004** maps to *Health and Social Work / Hospital activities*, even though Infosys is an IT services company.
  - **Tata Consultancy Services Limited** (`L22210MH1995PLC084781`, incorporated 1995): carries `22210`, which under **NIC-2004** maps to *Printing and related activities*, even though TCS is an IT services company.
  - **Reliance Industries Limited** (`L17110MH1973PLC019786`, incorporated 1973): carries `17110`, reflecting its historical textile manufacturing roots under NIC-2004 (*Preparation and spinning of textile fibres*), though it now operates broadly across petrochemicals, retail, and telecom.
- Because the 5-digit code inside a CIN is **static once issued** and mixes legacy NIC schedules (pre-2004, NIC-2004, and NIC-2008), blindly printing a single NIC-2004 label as "the company's industry" would mislead compliance professionals.
- **Design decision:** Always display the exact 5-digit numeric code and explicitly note that it originates from MCA's NIC classification at incorporation (which may reflect a historical NIC revision or earlier business activity). Do **not** invent a 5-digit description.

### 3.3 State and Union Territory Codes (Positions 7–8)

Cross-checking multiple sources revealed **conflicting third-party claims** (for example, one guide claimed `PN` = Maharashtra while another claimed `PN` = Punjab; different guides disagreed on whether `TS` or `TG`, or `UR` or `UT`, is the newer code). Rather than blindly rejecting legitimate CINs, we classify state codes into three honest tiers:

#### Standard / Widely Verified State & UT Codes (29 active standard codes)
`AN` (Andaman and Nicobar Islands), `AP` (Andhra Pradesh), `AR` (Arunachal Pradesh), `AS` (Assam), `BR` (Bihar), `CH` (Chandigarh), `DL` (Delhi), `DN` (Dadra and Nagar Haveli and Daman and Diu — merged UT since January 2020; formerly Dadra and Nagar Haveli), `GA` (Goa), `GJ` (Gujarat), `HP` (Himachal Pradesh), `HR` (Haryana), `JH` (Jharkhand), `JK` (Jammu and Kashmir), `KA` (Karnataka), `KL` (Kerala), `LA` (Ladakh — UT created in 2019; older entities retain `JK`), `LD` (Lakshadweep), `MH` (Maharashtra), `ML` (Meghalaya), `MN` (Manipur), `MP` (Madhya Pradesh), `MZ` (Mizoram), `NL` (Nagaland), `PB` (Punjab), `PY` (Puducherry), `RJ` (Rajasthan), `SK` (Sikkim), `TN` (Tamil Nadu), `TR` (Tripura), `UP` (Uttar Pradesh), `WB` (West Bengal).

#### Recognized Historical / Renamed / Dual-Use Codes (Valid with informational note)
Because existing CINs generally remain static after state reorganizations or renaming, companies validly carry these codes in MCA records:
- `TG` — Telangana (adopted for Telangana; coexists with `TS` across MCA records)
- `TS` — Telangana (used following the 2014 bifurcation of Andhra Pradesh; coexists with `TG`)
- `UR` — Uttarakhand (historical code from Uttaranchal era; still present in legacy CINs)
- `UT` — Uttarakhand (used on MCA Certificates of Incorporation / modern records)
- `OR` — Odisha (historical code prior to 2011 renaming from Orissa; widespread in existing CINs)
- `OD` — Odisha (official modern abbreviation; appears in newer references)
- `CT` — Chhattisgarh (recognized MCA/ISO code for Chhattisgarh; created 2000)
- `CG` — Chhattisgarh (commonly used alternative code in registries/tax tables)
- `DD` — Daman and Diu (historical separate UT code prior to the January 2020 merger with Dadra & Nagar Haveli into `DN`; retained by pre-merger entities)

#### Unverified / Ambiguous Codes (Needs review, NOT rejected)
- `UK` — Uttarakhand (seen in some third-party state lists and GST/vehicle contexts, though `UR`/`UT` are standard in MCA CINs). Marked `needs_review` so a user checks MCA master data.
- `PN` — Conflicting third-party sources map `PN` either to Pune/Maharashtra (ROC Pune historical context) or Punjab. Because this could not be conclusively verified from an official MCA table, it is flagged `needs_review` rather than silently accepted as a definite state or falsely rejected.
- Any other 2-letter ASCII code (e.g., `XX`, `ZZ`) — structurally valid CIN format, marked `needs_review` with warning: *"State/UT code 'XX' is not recognized in our verified MCA code list. Verify against official MCA records."*

### 3.4 Year of Incorporation (Positions 9–12)
- Must be **4 ASCII digits** (`0000`–`9999`).
- `0000` — **Invalid** (not a valid calendar year).
- Year `>` current calendar year (e.g., `2099` when current year is `2026`) — **Invalid** (future incorporation year).
- Years `1850`–current year — **Valid**.
  - Historical anchor: India's first formal general company registration law was the **Joint Stock Companies Act, 1850** (followed by the Act of 1857 introducing limited liability).
  - Verified real 19th-century examples in MCA records:
    - *Jhunjhunu Commercial Company Limited* (`U74999RJ1857PLC000649`, 1857)
    - *Bombay Burmah Trading Corporation Limited* (`L99999MH1863PLC000002`, 1863 — roots date to 1736, formally incorporated in 1863)
    - *Peninsula Land Limited* (`L17120MH1871PLC000005`, 1871)
    - *The Mylapore Hindu Permanent Fund Limited* (`U65991TN1872PLC001381`, 1872)
- Years `1800`–`1849` — **Needs review** (structurally valid 4-digit year, but predates the Joint Stock Companies Act, 1850; verify if legacy Royal Charter / re-registered entity).
- Years `0001`–`1799` — **Invalid** (implausibly early for a registered Indian company CIN under MCA; check for typos).

### 3.5 Company Classification / Ownership Code (Positions 13–15)
Must be **3 uppercase ASCII letters**. Verified common and specialized codes:

| Code | Classification | Notes |
| :--- | :--- | :--- |
| `PTC` | Private Limited Company | Most common domestic company structure |
| `PLC` | Public Limited Company | Can be Listed (`L`) or Unlisted (`U`) |
| `OPC` | One Person Company | Private company with a single member; always unlisted (`U`) |
| `GOI` | Government of India Company | Central Government PSU (e.g., Coal India `L23109WB1973GOI028844`, NTPC `L40101DL1975GOI007966`) |
| `SGC` | State Government Company | State Government owned/controlled company |
| `FTC` | Subsidiary of a Foreign Company | Indian-incorporated subsidiary of a foreign body corporate |
| `NPL` | Not-for-Profit License Company (Section 8) | Formerly Section 25 under the 1956 Act |
| `ULL` | Public Company with Unlimited Liability | Rare unlimited liability public company |
| `ULT` | Private Company with Unlimited Liability | Rare unlimited liability private company |
| `GAP` | General Association — Public | Public company limited by guarantee / association |
| `GAT` | General Association — Private | Private company limited by guarantee / association |
| `FLC` | Financial Lease Company | Public company structured for financial leasing |

- Any other 3-letter ASCII code (e.g., `XYZ`, `MGT`) — structurally valid CIN format, marked **`needs_review`** with a clear warning (do **not** silently invent a meaning or reject potentially rare legacy MCA codes).
- **Cross-field business rule check:**
  - `L` + `OPC`: One Person Companies are private companies restricted to a single member and cannot be listed on a stock exchange. Structurally valid, flagged **`needs_review`** with an anomaly warning.

### 3.6 Registration Number (Positions 16–21)
- Must be **6 ASCII digits** (`000000`–`999999`).
- Preserves leading zeros (e.g., `019786`, `000002`).
- `000000` is flagged as **`needs_review`** (sequential ROC registration numbers start from `000001`).

---

## 4. LLPIN Structure

Every domestic Limited Liability Partnership registered under the **Limited Liability Partnership Act, 2008** is allotted a unique **LLPIN** by the MCA.

Example: `AAA-1234`

| Component | Length | Format | Meaning |
| :--- | :--- | :--- | :--- |
| Alphabetical Prefix | 3 | 3 uppercase ASCII letters (`A`–`Z`) | Sequential alphabetical series assigned chronologically (`AAA`, `AAB`, ..., `ACA`, ...) |
| Separator | 1 | ASCII hyphen (`-`, U+002D) | Required separator between series and sequence |
| Numeric Sequence | 4 | 4 ASCII digits (`0`–`9`) | Sequential number within the alphabetical series (`0001`–`9999`) |

Canonical format: **`^[A-Z]{3}-[0-9]{4}$`** (7 alphanumeric characters plus 1 hyphen = 8 characters total).

### What LLPIN Does **Not** Encode
Unlike a CIN, an LLPIN contains **no embedded metadata** for:
- Listing status (*Not applicable* — LLPs cannot list equity shares)
- Industry / NIC code (*Not encoded*)
- State / UT of registration (*Not encoded* — remains permanent even if registered office moves states)
- Incorporation year (*Not encoded*)
- Company classification (*Not applicable* — entity type is LLP)

### Historical Evolution
- **2008:** LLP Act enacted; sequential `AAA-0001` format introduced.
- **2022:** MCA V3 portal overhaul and LLP (Second Amendment) Rules integrated PAN/TAN on Certificate of Incorporation (Form 16); LLPIN format itself stayed unchanged (`AAA-1234`).
- **2025:** MCA restructured ROC jurisdictions (expanding to 23 ROC offices); existing and new LLPIN format remained unchanged.
- No alternative domestic LLPIN hyphenless or variable-length format was documented in verified sources. (Hyphenless `AAA1234` is reported as **invalid** with an actionable message noting the missing hyphen `-`.)
- `0000` numeric sequence (e.g., `AAA-0000`) is structurally valid format but flagged **`needs_review`** since sequential numbering starts at `0001`.

---

## 5. Related MCA Identifiers (Distinct From CIN & LLPIN)

To help compliance users avoid confusion, our tool recognizes patterns resembling foreign entity identifiers and explains why they are neither domestic CINs nor domestic LLPINs:

| Identifier | Full Name | Scope | Typical Format |
| :--- | :--- | :--- | :--- |
| **CIN** | Corporate Identity Number | Domestic companies (India) | 21 chars: `L17110MH1973PLC019786` |
| **LLPIN** | LLP Identification Number | Domestic LLPs (India) | 3 letters + `-` + 4 digits: `AAA-1234` |
| **FCRN** | Foreign Company Registration Number | Foreign companies with a place of business in India (Form FC-1) | `F` + 5 digits (e.g., `F01234`) |
| **FLLPIN** | Foreign LLP Identification Number | Foreign LLPs with a place of business in India | Prefix like `F` / `FL` + digits (exact current MCA length varies across sources; reported cautiously as likely foreign identifier) |

*(Note: When a user pastes an `F`-prefixed identifier like `F01234`, our validator does not pretend to validate it as a CIN/LLPIN — it reports an informative message that it resembles an MCA Foreign Company Registration Number (FCRN) or Foreign LLPIN, which is outside the scope of domestic CIN/LLPIN validation.)*

---

## 6. Unresolved Questions & Assumptions

1. **Authoritative live MCA state code master table:** Because we did not query `mca.gov.in` directly, disputed edge codes (`PN`, `UK`) are handled conservatively as `needs_review` instead of hard-rejected or falsely labelled.
2. **Complete official NIC-2004 / NIC-2008 5-digit table:** Not embedded to avoid shipping unverified descriptions or mislabelling legacy companies (such as Infosys `85110` and TCS `22210`).
3. **Rare legacy company classification codes:** If MCA ever issued niche historical 3-letter codes outside the 12 verified codes above, our tool classifies them as `needs_review` rather than `invalid`.
4. **No live registry check:** Format validation cannot detect whether a CIN/LLPIN was actually allotted, struck off, converted, liquidated, or forged.
5. **No check digit:** Neither CIN nor LLPIN includes a mathematical check digit (unlike PAN/GSTIN). Therefore, a single mistyped digit in a valid position remains structurally valid.
6. **FLLPIN exact current format:** Sources agree foreign LLPs use an `F`-/`FL`-based identifier rather than `AAA-1234`, but do not publish a single guaranteed length specification; therefore `F`-prefixed identifiers trigger a cautious informational/needs-review note instead of asserting FLLPIN validity.
