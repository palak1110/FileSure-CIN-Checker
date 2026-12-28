/**
 * UI controller for the CIN & LLPIN Checker.
 * Uses safe DOM creation (document.createElement + textContent) exclusively.
 * Zero innerHTML with user-supplied data.
 */

import { countNonEmptyLines, validateBatch } from './validator.js';
import { formatBatchCopyText, formatResultText, generateCsv } from './export.js';

const PAGE_SIZE = 100;

const EXAMPLE_INPUT = [
  'L17110MH1973PLC019786',
  '  u72200ka2015ptc082145  ',
  'L23109WB1973GOI028844',
  'U72200OR2016PTC012345',
  'AAA-1234',
  'aab-5678',
  'L17110MH1973PLC019786',
  'U72200XX2020PTC123456',
  'L72200KA2022OPC123456',
  'F01234',
  'L17110MH1973PLC01978',
  'U72200KA2099PTC012345',
  'AAA1234',
  'AAA–1234',
].join('\n');

const STATUS_META = Object.freeze({
  valid: Object.freeze({ label: 'Valid Format', icon: '✓', className: 'badge-valid' }),
  needs_review: Object.freeze({ label: 'Needs Review', icon: '!', className: 'badge-needs_review' }),
  invalid: Object.freeze({ label: 'Invalid', icon: '×', className: 'badge-invalid' }),
});

const state = {
  results: [],
  summary: null,
  lastCheckedRaw: null,
  isStale: false,
  activeFilter: 'all',
  visibleLimit: PAGE_SIZE,
  expandedLines: new Set(),
  toastTimer: null,
};

// DOM references
const dom = {
  textarea: document.getElementById('identifier-input'),
  liveCount: document.getElementById('live-count'),
  checkBtn: document.getElementById('check-btn'),
  exampleBtn: document.getElementById('example-btn'),
  clearBtn: document.getElementById('clear-btn'),
  recheckBtn: document.getElementById('recheck-btn'),
  inputFeedback: document.getElementById('input-feedback'),
  staleBanner: document.getElementById('stale-banner'),
  resultsSection: document.getElementById('results-section'),
  emptyState: document.getElementById('empty-state'),
  resultsContent: document.getElementById('results-content'),
  resultsMeta: document.getElementById('results-meta'),
  truncationBanner: document.getElementById('truncation-banner'),
  statTotal: document.getElementById('stat-total'),
  statValid: document.getElementById('stat-valid'),
  statReview: document.getElementById('stat-review'),
  statInvalid: document.getElementById('stat-invalid'),
  filterTabs: Array.from(document.querySelectorAll('.filter-tab')),
  filterCountAll: document.getElementById('filter-count-all'),
  filterCountValid: document.getElementById('filter-count-valid'),
  filterCountReview: document.getElementById('filter-count-review'),
  filterCountInvalid: document.getElementById('filter-count-invalid'),
  noFilterMatches: document.getElementById('no-filter-matches'),
  noFilterText: document.getElementById('no-filter-text'),
  resetFilterBtn: document.getElementById('reset-filter-btn'),
  tableWrapper: document.getElementById('table-wrapper'),
  resultsTbody: document.getElementById('results-tbody'),
  paginationBar: document.getElementById('pagination-bar'),
  paginationInfo: document.getElementById('pagination-info'),
  showMoreBtn: document.getElementById('show-more-btn'),
  showAllBtn: document.getElementById('show-all-btn'),
  copyAllBtn: document.getElementById('copy-all-btn'),
  exportCsvBtn: document.getElementById('export-csv-btn'),
  toast: document.getElementById('toast'),
};

/**
 * Tiny safe DOM element builder. Strings are always attached as text nodes.
 */
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'className') {
      node.className = value;
    } else if (key === 'text') {
      node.textContent = value;
    } else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else {
      node.setAttribute(key, String(value));
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function showToast(message) {
  dom.toast.textContent = message;
  dom.toast.hidden = false;
  if (state.toastTimer) clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    dom.toast.hidden = true;
  }, 2600);
}

function showFeedback(message, type = 'error') {
  dom.inputFeedback.textContent = message;
  dom.inputFeedback.classList.toggle('is-info', type === 'info');
  dom.inputFeedback.hidden = false;
}

function hideFeedback() {
  dom.inputFeedback.hidden = true;
  dom.inputFeedback.textContent = '';
}

function updateLiveCount() {
  const count = countNonEmptyLines(dom.textarea.value);
  dom.liveCount.textContent = `${count.toLocaleString()} identifier${count === 1 ? '' : 's'} entered`;
}

function syncStaleState() {
  if (state.lastCheckedRaw === null) {
    state.isStale = false;
    dom.staleBanner.hidden = true;
    dom.resultsSection.classList.remove('is-stale');
    return;
  }
  const changed = dom.textarea.value !== state.lastCheckedRaw;
  state.isStale = changed;
  dom.staleBanner.hidden = !changed;
  dom.resultsSection.classList.toggle('is-stale', changed);
}

function getFilteredResults() {
  if (state.activeFilter === 'all') return state.results;
  return state.results.filter((r) => r.status === state.activeFilter);
}

function createStatusBadge(status) {
  const meta = STATUS_META[status] || STATUS_META.invalid;
  return el('span', { className: `status-badge ${meta.className}` }, [
    el('span', { 'aria-hidden': 'true', text: meta.icon }),
    meta.label,
  ]);
}

function summarizeRowText(result) {
  if (result.errors.length > 0) {
    const extra = result.errors.length > 1 ? ` (+${result.errors.length - 1} more)` : '';
    return `${result.errors[0]}${extra}`;
  }
  if (result.warnings.length > 0) {
    const extra = result.warnings.length > 1 ? ` (+${result.warnings.length - 1} more)` : '';
    return `${result.warnings[0]}${extra}`;
  }
  if (result.identifierType === 'CIN' && result.fields) {
    return `${result.fields.companyClassification} · ${result.fields.stateName} · ${result.fields.incorporationYear}`;
  }
  if (result.identifierType === 'LLPIN' && result.fields) {
    return `Limited Liability Partnership · Series ${result.fields.alphaPrefix}, No. ${result.fields.numericSequence}`;
  }
  return result.entityType;
}

async function copyTextToClipboard(text, successLabel) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const temp = el('textarea', {
        'aria-hidden': 'true',
        style: 'position:fixed;left:-9999px;top:0;',
      });
      temp.value = text;
      document.body.appendChild(temp);
      temp.select();
      const copied = document.execCommand('copy');
      temp.remove();
      if (!copied) throw new Error('Copy command failed');
    }
    showToast(successLabel);
  } catch {
    showToast('Unable to copy automatically. Select and copy the text manually.');
  }
}

function buildSegmentsView(segments, typeLabel) {
  const strip = el(
    'div',
    { className: 'segment-strip', role: 'list', 'aria-label': `${typeLabel} segment breakdown` },
    segments.map((seg) => {
      const mod = seg.state === 'error' ? ' is-error' : seg.state === 'warn' ? ' is-warn' : '';
      return el('div', { className: `segment-card${mod}`, role: 'listitem' }, [
        el('span', { className: 'segment-value', text: seg.value }),
        el('span', { className: 'segment-label', text: seg.label }),
        el('span', { className: 'segment-meaning', text: seg.meaning }),
      ]);
    })
  );

  return el('div', {}, [
    el('p', { className: 'segment-section-title', text: `${typeLabel} Breakdown` }),
    strip,
  ]);
}

function buildDetailItem(label, value, subnote = null) {
  const ddChildren = [el('span', { text: value })];
  if (subnote) {
    ddChildren.push(el('div', { className: 'detail-subnote', text: subnote }));
  }
  return el('div', { className: 'detail-item' }, [
    el('dt', { text: label }),
    el('dd', {}, ddChildren),
  ]);
}

function buildMessageList(items, typeClass, label) {
  if (!items || items.length === 0) return null;
  return el(
    'ul',
    { className: `message-list ${typeClass}`, 'aria-label': label },
    items.map((msg) => el('li', { text: msg }))
  );
}

function buildDetailRow(result) {
  const boxChildren = [];

  if (result.segments && result.segments.length > 0) {
    boxChildren.push(buildSegmentsView(result.segments, result.identifierType));
  }

  // Decoded field list
  const gridItems = [
    buildDetailItem('Original Input', result.originalInput),
    buildDetailItem('Normalized Input', result.normalizedInput || '—'),
    buildDetailItem('Entity Type', result.entityType),
  ];

  if (result.fields) {
    if (result.identifierType === 'CIN') {
      gridItems.push(
        buildDetailItem('Listing Status', result.fields.listingStatus),
        buildDetailItem('Industry Code (NIC)', result.fields.industryCode, result.fields.industryNote),
        buildDetailItem('State / Union Territory', result.fields.stateName),
        buildDetailItem('Incorporation Year', result.fields.incorporationYear),
        buildDetailItem(
          'Company Classification',
          result.fields.companyClassification,
          result.fields.companyClassificationDescription
        ),
        buildDetailItem('Registration Number', result.fields.registrationNumber)
      );
    } else if (result.identifierType === 'LLPIN') {
      gridItems.push(
        buildDetailItem('Series Prefix', result.fields.alphaPrefix),
        buildDetailItem('Numeric Sequence', result.fields.numericSequence),
        buildDetailItem('Listing Status', result.fields.listingStatus),
        buildDetailItem('State / Union Territory', result.fields.stateName),
        buildDetailItem('Incorporation Year', result.fields.incorporationYear),
        buildDetailItem('Industry Code', result.fields.industryCode)
      );
    } else {
      gridItems.push(
        buildDetailItem('Listing Status', result.fields.listingStatus),
        buildDetailItem('State / Union Territory', result.fields.stateName),
        buildDetailItem('Incorporation Year', result.fields.incorporationYear)
      );
    }
  }

  boxChildren.push(el('dl', { className: 'detail-grid' }, gridItems));

  const errList = buildMessageList(result.errors, 'is-error', 'Validation errors');
  if (errList) boxChildren.push(errList);

  const warnList = buildMessageList(result.warnings, 'is-warning', 'Review warnings');
  if (warnList) boxChildren.push(warnList);

  const infoList = buildMessageList(result.infoNotes, 'is-info', 'Additional notes');
  if (infoList) boxChildren.push(infoList);

  const copyBtn = el('button', {
    type: 'button',
    className: 'btn btn-secondary btn-sm',
    text: 'Copy Details',
    onClick: () => copyTextToClipboard(formatResultText(result), `Copied details for ${result.normalizedInput || result.originalInput}.`),
  });

  boxChildren.push(
    el('div', { className: 'detail-footer' }, [
      el('span', {
        className: 'detail-footer-note',
        text: 'Format decoding only — verify live company status on the official MCA portal.',
      }),
      copyBtn,
    ])
  );

  return el(
    'tr',
    {
      className: 'detail-row',
      id: `detail-row-${result.lineNumber}`,
    },
    [
      el('td', { colSpan: 6, className: 'detail-cell' }, [
        el('div', { className: 'detail-box' }, boxChildren),
      ]),
    ]
  );
}

function renderResultsTable() {
  const filtered = getFilteredResults();
  dom.resultsTbody.replaceChildren();

  if (filtered.length === 0) {
    dom.noFilterMatches.hidden = false;
    dom.tableWrapper.hidden = true;
    dom.paginationBar.hidden = true;
    const labelMap = {
      all: 'All',
      valid: 'Valid',
      needs_review: 'Needs Review',
      invalid: 'Invalid',
    };
    dom.noFilterText.textContent = `No identifiers match the "${labelMap[state.activeFilter] || state.activeFilter}" filter.`;
    return;
  }

  dom.noFilterMatches.hidden = true;
  dom.tableWrapper.hidden = false;

  const visibleSlice = filtered.slice(0, state.visibleLimit);
  const fragment = document.createDocumentFragment();

  for (const r of visibleSlice) {
    const isExpanded = state.expandedLines.has(r.lineNumber);
    const detailId = `detail-row-${r.lineNumber}`;

    const tags = [];
    if (r.isDuplicate) {
      tags.push(
        el('span', {
          className: 'meta-pill meta-pill-dup',
          text: `Duplicate of line ${r.duplicateOfLine}`,
        })
      );
    }
    if (r.wasNormalized && r.status !== 'invalid') {
      tags.push(el('span', { className: 'meta-pill', text: 'Normalized' }));
    }

    const idChildren = [
      el('div', { className: 'id-main', text: r.normalizedInput || r.originalInput }),
    ];
    if (r.wasNormalized) {
      idChildren.push(
        el('div', { className: 'id-original', text: `Entered: ${r.originalInput}` })
      );
    }
    if (tags.length > 0) {
      idChildren.push(el('div', { className: 'id-tags' }, tags));
    }

    const toggleBtn = el('button', {
      type: 'button',
      className: 'toggle-btn',
      'aria-expanded': isExpanded ? 'true' : 'false',
      'aria-controls': detailId,
      text: isExpanded ? 'Hide' : 'Details',
      onClick: () => {
        if (state.expandedLines.has(r.lineNumber)) {
          state.expandedLines.delete(r.lineNumber);
        } else {
          state.expandedLines.add(r.lineNumber);
        }
        renderResultsTable();
      },
    });

    const row = el(
      'tr',
      { className: `result-row${isExpanded ? ' is-expanded' : ''}` },
      [
        el('td', { className: 'col-line', text: String(r.lineNumber) }),
        el('td', { className: 'col-id' }, idChildren),
        el('td', { className: 'col-type', text: r.identifierType }),
        el('td', { className: 'col-status' }, [createStatusBadge(r.status)]),
        el('td', { className: 'col-summary', text: summarizeRowText(r) }),
        el('td', { className: 'col-action' }, [toggleBtn]),
      ]
    );

    fragment.appendChild(row);
    if (isExpanded) {
      fragment.appendChild(buildDetailRow(r));
    }
  }

  dom.resultsTbody.appendChild(fragment);

  // Pagination controls for large batches
  if (filtered.length > visibleSlice.length) {
    dom.paginationBar.hidden = false;
    dom.paginationInfo.textContent = `Showing ${visibleSlice.length.toLocaleString()} of ${filtered.length.toLocaleString()} matching results.`;
    const remaining = filtered.length - visibleSlice.length;
    dom.showMoreBtn.textContent = `Show ${Math.min(PAGE_SIZE, remaining)} More`;
  } else if (filtered.length > PAGE_SIZE) {
    dom.paginationBar.hidden = false;
    dom.paginationInfo.textContent = `Showing all ${filtered.length.toLocaleString()} matching results.`;
    dom.showMoreBtn.hidden = true;
    dom.showAllBtn.hidden = true;
  } else {
    dom.paginationBar.hidden = true;
  }

  if (filtered.length > visibleSlice.length) {
    dom.showMoreBtn.hidden = false;
    dom.showAllBtn.hidden = false;
  }
}

function renderSummary() {
  const s = state.summary;
  dom.statTotal.textContent = s.total.toLocaleString();
  dom.statValid.textContent = s.valid.toLocaleString();
  dom.statReview.textContent = s.needsReview.toLocaleString();
  dom.statInvalid.textContent = s.invalid.toLocaleString();

  dom.filterCountAll.textContent = s.total.toLocaleString();
  dom.filterCountValid.textContent = s.valid.toLocaleString();
  dom.filterCountReview.textContent = s.needsReview.toLocaleString();
  dom.filterCountInvalid.textContent = s.invalid.toLocaleString();

  const metaParts = [
    `${s.cinCount.toLocaleString()} CIN${s.cinCount === 1 ? '' : 's'}`,
    `${s.llpinCount.toLocaleString()} LLPIN${s.llpinCount === 1 ? '' : 's'}`,
  ];
  if (s.duplicates > 0) {
    metaParts.push(`${s.duplicates.toLocaleString()} duplicate${s.duplicates === 1 ? '' : 's'}`);
  }
  metaParts.push(`Checked in ${s.durationMs} ms`);
  dom.resultsMeta.textContent = metaParts.join(' · ');

  if (s.truncated) {
    dom.truncationBanner.textContent = `Safety limit reached: checked the first ${s.maxLines.toLocaleString()} non-empty identifiers and skipped ${s.droppedLines.toLocaleString()} additional line${s.droppedLines === 1 ? '' : 's'}. Split very large lists into batches to check all entries.`;
    dom.truncationBanner.hidden = false;
  } else {
    dom.truncationBanner.hidden = true;
  }
}

function setFilter(filter) {
  state.activeFilter = filter;
  state.visibleLimit = PAGE_SIZE;
  for (const tab of dom.filterTabs) {
    const active = tab.dataset.filter === filter;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', active ? 'true' : 'false');
  }
  renderResultsTable();
}

function runCheck() {
  hideFeedback();
  const raw = dom.textarea.value;

  if (raw.trim().length === 0) {
    showFeedback('Please paste at least one CIN or LLPIN before checking, or click "Load Example" to test sample data.');
    dom.textarea.focus();
    return;
  }

  try {
    const { results, summary } = validateBatch(raw);
    state.results = results;
    state.summary = summary;
    state.lastCheckedRaw = raw;
    state.isStale = false;
    state.activeFilter = 'all';
    state.visibleLimit = PAGE_SIZE;
    state.expandedLines.clear();

    // Auto-expand single identifier result for immediate clarity
    if (results.length === 1) {
      state.expandedLines.add(results[0].lineNumber);
    }

    dom.emptyState.hidden = true;
    dom.resultsContent.hidden = false;
    dom.staleBanner.hidden = true;
    dom.resultsSection.classList.remove('is-stale');

    for (const tab of dom.filterTabs) {
      const active = tab.dataset.filter === 'all';
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    }

    renderSummary();
    renderResultsTable();
  } catch (err) {
    console.error('Validation error:', err);
    showFeedback('An unexpected error occurred while processing your input. Please try again with plain text lines.');
  }
}

function handleClear() {
  dom.textarea.value = '';
  hideFeedback();
  updateLiveCount();
  state.results = [];
  state.summary = null;
  state.lastCheckedRaw = null;
  state.isStale = false;
  state.expandedLines.clear();
  state.activeFilter = 'all';
  dom.staleBanner.hidden = true;
  dom.resultsSection.classList.remove('is-stale');
  dom.resultsContent.hidden = true;
  dom.emptyState.hidden = false;
  dom.textarea.focus();
}

function handleLoadExample() {
  dom.textarea.value = EXAMPLE_INPUT;
  hideFeedback();
  updateLiveCount();
  syncStaleState();
  runCheck();
}

function handleExportCsv() {
  if (state.results.length === 0) return;
  const csv = generateCsv(state.results);
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);
  const link = el('a', {
    href: url,
    download: `cin-llpin-validation-${stamp}.csv`,
  });
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Exported ${state.results.length.toLocaleString()} results to CSV.`);
}

function handleCopyVisible() {
  const filtered = getFilteredResults();
  if (filtered.length === 0) {
    showToast('No visible results to copy.');
    return;
  }
  const text = formatBatchCopyText(filtered);
  copyTextToClipboard(text, `Copied ${filtered.length.toLocaleString()} result${filtered.length === 1 ? '' : 's'} to clipboard.`);
}

// Event listeners
dom.textarea.addEventListener('input', () => {
  hideFeedback();
  updateLiveCount();
  syncStaleState();
});

dom.textarea.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    runCheck();
  }
});

dom.checkBtn.addEventListener('click', runCheck);
dom.recheckBtn.addEventListener('click', runCheck);
dom.exampleBtn.addEventListener('click', handleLoadExample);
dom.clearBtn.addEventListener('click', handleClear);
dom.copyAllBtn.addEventListener('click', handleCopyVisible);
dom.exportCsvBtn.addEventListener('click', handleExportCsv);
dom.resetFilterBtn.addEventListener('click', () => setFilter('all'));

dom.showMoreBtn.addEventListener('click', () => {
  state.visibleLimit += PAGE_SIZE;
  renderResultsTable();
});

dom.showAllBtn.addEventListener('click', () => {
  state.visibleLimit = getFilteredResults().length;
  renderResultsTable();
});

for (const tab of dom.filterTabs) {
  tab.addEventListener('click', () => {
    setFilter(tab.dataset.filter);
  });
}

// Initial paint
updateLiveCount();
