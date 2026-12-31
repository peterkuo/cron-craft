'use strict';

const el = id => document.getElementById(id);
const STORAGE_LANG = 'cron-craft.language';
const STORAGE_STATE = 'cron-craft.state';
const DEFAULT_EXPR = '0 9 * * 1-5';
const STEP_PRESETS = {
  minute: [2, 5, 10, 15, 20, 30],
  hour: [2, 3, 4, 6, 8, 12],
  dom: [2, 3, 5, 7, 10, 15],
  month: [2, 3, 4, 6],
  dow: [2, 3]
};

const browserTz = CronCraft.getBrowserTimeZone();
const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const cronInput = el('cronInput');
const tzSelect = el('tzSelect');

let toastTimer = 0;
function showToast(message, durationMs = 1900) {
  if (!toast) return;
  clearTimeout(toastTimer);
  toast.textContent = String(message ?? '');
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

let langChoice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { langChoice ||= matchLanguage(localStorage.getItem(STORAGE_LANG)); } catch {}

function currentLang() {
  return langChoice || detectLanguage(navigator.languages, navigator.language);
}

function tdict() {
  return messages[currentLang()] || messages.en;
}

// App state
const state = {
  expr: DEFAULT_EXPR,
  activeField: 'minute',
  tz: browserTz,
  previousExpr: null
};

// Restore saved state defensively
try {
  const savedRaw = localStorage.getItem(STORAGE_STATE);
  if (savedRaw) {
    const saved = JSON.parse(savedRaw);
    if (saved && typeof saved.expr === 'string' && saved.expr.length <= 160) {
      const check = CronCraft.parseCron(saved.expr);
      if (check.ok) state.expr = saved.expr.trim();
    }
    if (saved && typeof saved.tz === 'string' && CronCraft.isValidTimeZone(saved.tz)) {
      state.tz = saved.tz;
    }
  }
} catch {}

// Apply validated URL query params (?expr=...&tz=...)
try {
  const params = new URLSearchParams(location.search);
  const urlExpr = params.get('expr');
  if (urlExpr && urlExpr.length <= 160) {
    const check = CronCraft.parseCron(urlExpr);
    if (check.ok) state.expr = urlExpr.trim();
  }
  const urlTz = params.get('tz');
  if (urlTz && CronCraft.isValidTimeZone(urlTz)) {
    state.tz = urlTz;
  }
} catch {}

function saveState() {
  try {
    localStorage.setItem(STORAGE_STATE, JSON.stringify({ expr: state.expr, tz: state.tz }));
  } catch {}
}

function canReloadForUpdate() {
  return state.expr === DEFAULT_EXPR;
}

// Populate language selector
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) {
  language.add(new Option(text.name, code));
}

// Populate timezone selector
function populateTimeZones() {
  const t = tdict();
  const prev = state.tz;
  tzSelect.replaceChildren();
  const seen = new Set();
  const localOpt = new Option(`${t.localTz} (${browserTz})`, browserTz);
  tzSelect.add(localOpt);
  seen.add(browserTz);
  for (const tz of CronCraft.COMMON_TIMEZONES) {
    if (seen.has(tz)) continue;
    tzSelect.add(new Option(tz, tz));
    seen.add(tz);
  }
  if (!seen.has(prev) && CronCraft.isValidTimeZone(prev)) {
    tzSelect.add(new Option(prev, prev));
  }
  tzSelect.value = CronCraft.isValidTimeZone(prev) ? prev : browserTz;
}

function fieldLabel(key) {
  const t = tdict();
  const map = {
    minute: t.fieldMinute,
    hour: t.fieldHour,
    dom: t.fieldDom,
    month: t.fieldMonth,
    dow: t.fieldDow
  };
  return map[key] || key;
}

function valueOptionLabel(fieldKey, val) {
  const lang = currentLang();
  if (fieldKey === 'month') {
    const name = lang === 'zh-TW' ? CronCraft.MONTH_LABELS_ZH[val] : CronCraft.MONTH_LABELS_EN[val].slice(0, 3);
    return `${val} (${name})`;
  }
  if (fieldKey === 'dow') {
    const name = lang === 'zh-TW' ? CronCraft.DOW_LABELS_ZH[val] : CronCraft.DOW_LABELS_EN[val].slice(0, 3);
    return `${val} (${name})`;
  }
  if (fieldKey === 'minute' || fieldKey === 'hour') return String(val).padStart(2, '0');
  return String(val);
}

function translate() {
  const code = currentLang();
  const t = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t.appTitle;
  el('appTitle').textContent = t.appTitle;
  el('version').textContent = RELEASE + ' · Beta by TaiOne';
  language.options[0].textContent = t.auto;
  language.value = langChoice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    el(id).setAttribute('aria-label', t[id]);
  }
  el('shareBtn').setAttribute('aria-label', t.share);
  el('copyRunsBtn').setAttribute('aria-label', t.copyRuns);
  el('tzSelect').setAttribute('aria-label', t.timezone);
  el('cronInput').setAttribute('aria-label', t.exprLabel);
  el('stepDec').setAttribute('aria-label', t.stepDec);
  el('stepInc').setAttribute('aria-label', t.stepInc);
  el('fieldTabs').setAttribute('aria-label', t.fieldTabsLabel);
  el('modePills').setAttribute('aria-label', t.modeLabel);
  el('presets').setAttribute('aria-label', t.presetsLabel);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (t[key] !== undefined) node.textContent = t[key];
  }
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'cron-craft', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  populateTimeZones();
  renderAll();
}

function formatError(parsed) {
  const t = tdict();
  const f = parsed.field ? fieldLabel(parsed.field) : '';
  switch (parsed.error) {
    case 'empty': return t.errEmpty;
    case 'sixFields': return t.errSixFields;
    case 'sevenFields': return t.errSevenFields;
    case 'fieldCount': return t.errFieldCount.replace('{n}', String(parsed.count));
    case 'unknownAlias': return t.errUnknownAlias.replace('{v}', parsed.detail || '');
    case 'invertedRange': return t.errInvertedRange.replace('{f}', f).replace('{v}', parsed.detail || '');
    case 'step': return t.errStep.replace('{f}', f).replace('{v}', parsed.detail || '');
    case 'range':
    case 'value':
    case 'syntax':
      return t.errFieldSyntax.replace('{f}', f).replace('{v}', parsed.detail || '');
    default: return t.errGeneric;
  }
}

function formatWarning(w) {
  const t = tdict();
  switch (w.code) {
    case 'everyMinute':
      return { level: 'warn', text: t.warnEveryMinute };
    case 'highFreq':
      return { level: 'warn', text: t.warnHighFreq.replace('{n}', String(w.perDay)) };
    case 'domDowOr':
      return { level: 'warn', text: t.warnDomDowOr };
    case 'impossibleDate':
      return { level: 'error', text: t.warnImpossibleDate };
    case 'leapDayOnly':
      return { level: 'info', text: t.warnLeapDay };
    case 'sundaySeven':
      return { level: 'info', text: t.warnSundaySeven };
    case 'stepOne':
      return { level: 'info', text: t.warnStepOne };
    case 'aliasExpanded':
      return { level: 'info', text: t.warnAliasExpanded.replace('{v}', w.detail || '') };
    default:
      return null;
  }
}

function formatCadence(cadence, parsed) {
  const t = tdict();
  if (!parsed?.ok) return { text: '—', risk: false };
  if (!cadence) return { text: t.cadenceNone, risk: false };
  const d = cadence.perDay;
  if (d >= 288) {
    return { text: t.cadencePerDay.replace('{n}', Math.round(d).toLocaleString()), risk: true };
  }
  if (d >= 1.5) {
    return { text: t.cadencePerDay.replace('{n}', d >= 10 ? Math.round(d) : d.toFixed(1)), risk: false };
  }
  const m = cadence.perMonth;
  if (m >= 0.95) {
    return { text: t.cadencePerMonth.replace('{n}', m >= 10 ? Math.round(m) : m.toFixed(1)), risk: false };
  }
  const y = m * 12;
  return { text: t.cadencePerYear.replace('{n}', y >= 10 ? Math.round(y) : y.toFixed(1)), risk: false };
}

function renderFieldTabs(tokens) {
  const container = el('fieldTabs');
  container.replaceChildren();
  CronCraft.FIELDS.forEach((meta, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'field-tab';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', meta.key === state.activeField ? 'true' : 'false');
    const tok = document.createElement('span');
    tok.className = 'tok';
    tok.dir = 'ltr';
    tok.textContent = tokens[idx] || '?';
    const lbl = document.createElement('span');
    lbl.className = 'lbl';
    lbl.textContent = fieldLabel(meta.key);
    btn.append(tok, lbl);
    btn.onclick = () => {
      state.activeField = meta.key;
      renderAll();
    };
    container.append(btn);
  });
}

function renderPresets(normalized) {
  const t = tdict();
  const container = el('presets');
  container.replaceChildren();
  for (const preset of CronCraft.PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn' + (normalized === preset.expr ? ' is-active' : '');
    btn.textContent = t['preset_' + preset.id] || preset.expr;
    btn.onclick = () => {
      setExpression(preset.expr, true);
    };
    container.append(btn);
  }
}

function renderBuilder(parsed) {
  const t = tdict();
  const meta = CronCraft.FIELDS.find(f => f.key === state.activeField) || CronCraft.FIELDS[0];
  const fieldIdx = CronCraft.FIELDS.indexOf(meta);
  const rawToken = parsed.ok ? parsed.tokens[fieldIdx] : (state.expr.trim().split(/\s+/)[fieldIdx] || '*');
  const fState = CronCraft.inspectFieldState(rawToken, meta.key);

  el('activeFieldMeta').textContent = `${meta.min}–${meta.max}`;

  // Mode pills
  const modes = [
    { id: 'every', label: t.modeEvery },
    { id: 'step', label: t.modeStep },
    { id: 'range', label: t.modeRange },
    { id: 'specific', label: t.modeSpecific }
  ];
  if (fState.mode === 'custom') {
    modes.push({ id: 'custom', label: t.modeCustom });
  }
  const pillsEl = el('modePills');
  pillsEl.replaceChildren();
  for (const m of modes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mode-pill';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', fState.mode === m.id ? 'true' : 'false');
    btn.textContent = m.label;
    btn.onclick = () => {
      if (m.id === 'custom') return;
      let nextToken = '*';
      if (m.id === 'every') nextToken = '*';
      else if (m.id === 'step') nextToken = CronCraft.buildFieldToken(meta.key, { mode: 'step', step: STEP_PRESETS[meta.key][1] || 2, start: meta.min });
      else if (m.id === 'range') {
        const defaultTo = meta.key === 'dow' ? 5 : (meta.key === 'hour' ? 17 : Math.min(meta.max, meta.min + 4));
        const defaultFrom = meta.key === 'dow' ? 1 : (meta.key === 'hour' ? 9 : meta.min);
        nextToken = CronCraft.buildFieldToken(meta.key, { mode: 'range', rangeStart: defaultFrom, rangeEnd: defaultTo });
      } else if (m.id === 'specific') {
        const initial = fState.values.length ? fState.values : (parsed.ok ? parsed.fields[meta.key].values : [meta.min]);
        const safeVals = initial.length && initial.length < (meta.max - meta.min + 1) ? initial : [meta.min];
        nextToken = CronCraft.buildFieldToken(meta.key, { mode: 'specific', values: safeVals });
      }
      updateFieldToken(fieldIdx, nextToken);
    };
    pillsEl.append(btn);
  }

  // Show/hide panels
  el('panelEvery').hidden = fState.mode !== 'every';
  el('panelStep').hidden = fState.mode !== 'step';
  el('panelRange').hidden = fState.mode !== 'range';
  el('panelSpecific').hidden = fState.mode !== 'specific';
  el('panelCustom').hidden = fState.mode !== 'custom';

  if (fState.mode === 'every') {
    el('everyHint').textContent = t.everyHint.replace('{f}', fieldLabel(meta.key));
  }

  if (fState.mode === 'step') {
    const stepInput = el('stepValue');
    stepInput.min = '1';
    stepInput.max = String(meta.max - meta.min + 1);
    stepInput.value = String(fState.step);
    const startSel = el('stepStart');
    startSel.replaceChildren();
    for (let v = meta.min; v <= meta.max; v++) {
      startSel.add(new Option(valueOptionLabel(meta.key, v), String(v)));
    }
    startSel.value = String(fState.start);

    const chips = el('stepPresets');
    chips.replaceChildren();
    for (const presetStep of STEP_PRESETS[meta.key] || []) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (fState.step === presetStep ? ' is-active' : '');
      b.textContent = `*/${presetStep}`;
      b.onclick = () => {
        updateFieldToken(fieldIdx, CronCraft.buildFieldToken(meta.key, {
          mode: 'step',
          step: presetStep,
          start: Number(startSel.value)
        }));
      };
      chips.append(b);
    }
  }

  if (fState.mode === 'range') {
    const fromSel = el('rangeFrom');
    const toSel = el('rangeTo');
    fromSel.replaceChildren();
    toSel.replaceChildren();
    for (let v = meta.min; v <= meta.max; v++) {
      fromSel.add(new Option(valueOptionLabel(meta.key, v), String(v)));
      toSel.add(new Option(valueOptionLabel(meta.key, v), String(v)));
    }
    fromSel.value = String(fState.rangeStart);
    toSel.value = String(fState.rangeEnd);
  }

  if (fState.mode === 'specific') {
    const selectedSet = new Set(fState.values);
    el('specificHint').textContent = t.specificHint.replace('{n}', String(selectedSet.size));
    const grid = el('valueGrid');
    grid.replaceChildren();
    grid.className = 'value-grid' + ((meta.key === 'dow' || meta.key === 'month') ? ' is-wide' : '');
    const lang = currentLang();
    for (let v = meta.min; v <= meta.max; v++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = selectedSet.has(v);
      btn.className = 'val-btn' + (isSelected ? ' is-selected' : '');
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      if (meta.key === 'dow') {
        btn.textContent = lang === 'zh-TW' ? CronCraft.DOW_LABELS_ZH[v] : CronCraft.DOW_LABELS_EN[v].slice(0, 3);
      } else if (meta.key === 'month') {
        btn.textContent = lang === 'zh-TW' ? CronCraft.MONTH_LABELS_ZH[v] : `${v} ${CronCraft.MONTH_LABELS_EN[v].slice(0, 3)}`;
      } else if (meta.key === 'minute' || meta.key === 'hour') {
        btn.textContent = String(v).padStart(2, '0');
      } else {
        btn.textContent = String(v);
      }
      btn.onclick = () => {
        const nextSet = new Set(selectedSet);
        if (nextSet.has(v)) nextSet.delete(v);
        else nextSet.add(v);
        if (nextSet.size === 0 || nextSet.size === meta.max - meta.min + 1) {
          updateFieldToken(fieldIdx, '*');
        } else {
          updateFieldToken(fieldIdx, CronCraft.buildFieldToken(meta.key, { mode: 'specific', values: [...nextSet] }));
        }
      };
      grid.append(btn);
    }
  }
}

let lastRunsText = '';

function renderAll() {
  const t = tdict();
  const lang = currentLang();
  const parsed = CronCraft.parseCron(state.expr);
  if (cronInput.value !== state.expr && document.activeElement !== cronInput) {
    cronInput.value = state.expr;
  }

  cronInput.classList.toggle('is-invalid', !parsed.ok);
  const tokens = parsed.ok ? parsed.tokens : state.expr.trim().split(/\s+/);
  renderFieldTabs(tokens);
  renderPresets(parsed.ok ? parsed.expression : '');

  const humanEl = el('humanText');
  const bannerEl = el('statusBanner');
  bannerEl.replaceChildren();
  const alerts = [];

  if (!parsed.ok) {
    humanEl.classList.add('is-invalid');
    humanEl.textContent = formatError(parsed);
    el('cadenceBadge').textContent = '—';
    el('cadenceBadge').classList.remove('is-risk');
    el('runsList').replaceChildren();
    el('runsEmpty').hidden = false;
    el('runsEmpty').textContent = t.runsInvalid;
    lastRunsText = '';
    el('copyRunsBtn').disabled = true;
  } else {
    humanEl.classList.remove('is-invalid');
    const descLang = lang === 'zh-TW' ? 'zh-TW' : 'en';
    humanEl.textContent = CronCraft.describeCron(parsed, descLang);
    const nowMs = Date.now();
    const { runs, impossible } = CronCraft.getNextRuns(parsed, 10, state.tz, nowMs);
    const cadence = CronCraft.estimateCadence(runs, parsed);
    const badge = formatCadence(cadence, parsed);
    const badgeEl = el('cadenceBadge');
    badgeEl.textContent = badge.text;
    badgeEl.classList.toggle('is-risk', badge.risk);

    for (const w of parsed.warnings) {
      const a = formatWarning(w);
      if (a) alerts.push(a);
    }

    const listEl = el('runsList');
    listEl.replaceChildren();
    if (!runs.length) {
      el('runsEmpty').hidden = false;
      el('runsEmpty').textContent = impossible ? t.runsImpossible : t.runsEmpty;
      lastRunsText = '';
      el('copyRunsBtn').disabled = true;
    } else {
      el('runsEmpty').hidden = true;
      const copyLines = [`${parsed.expression} (${state.tz})`, humanEl.textContent, ''];
      runs.forEach((run, i) => {
        const formatted = CronCraft.formatRun(run, state.tz, descLang);
        const rel = CronCraft.formatRelative(run.utcMs, nowMs, descLang);
        copyLines.push(`${String(i + 1).padStart(2, '0')}. ${formatted.full}`);
        const li = document.createElement('li');
        li.className = 'run-item';

        const idxSpan = document.createElement('span');
        idxSpan.className = 'run-idx';
        idxSpan.dir = 'ltr';
        idxSpan.textContent = String(i + 1).padStart(2, '0');

        const mainDiv = document.createElement('div');
        mainDiv.className = 'run-main';
        mainDiv.dir = 'ltr';
        const timeSpan = document.createElement('span');
        timeSpan.className = 'run-time';
        timeSpan.textContent = `${formatted.dateStr} (${formatted.dowLabel}) ${formatted.timeStr}`;
        mainDiv.append(timeSpan);
        if (state.tz !== 'UTC') {
          const utcSpan = document.createElement('span');
          utcSpan.className = 'run-utc';
          utcSpan.textContent = formatted.utcStr;
          mainDiv.append(utcSpan);
        }

        const relSpan = document.createElement('span');
        relSpan.className = 'run-rel';
        relSpan.textContent = rel;

        li.append(idxSpan, mainDiv, relSpan);
        listEl.append(li);
      });
      lastRunsText = copyLines.join('\n');
      el('copyRunsBtn').disabled = false;
    }
  }

  if (alerts.length) {
    bannerEl.hidden = false;
    for (const a of alerts) {
      const div = document.createElement('div');
      div.className = `alert-item is-${a.level}`;
      const dot = document.createElement('span');
      dot.className = 'alert-dot';
      dot.setAttribute('aria-hidden', 'true');
      const txt = document.createElement('span');
      txt.textContent = a.text;
      div.append(dot, txt);
      bannerEl.append(div);
    }
  } else {
    bannerEl.hidden = true;
  }

  renderBuilder(parsed);
}

function setExpression(nextExpr, updateInput = true) {
  state.expr = nextExpr;
  if (updateInput) cronInput.value = nextExpr;
  const check = CronCraft.parseCron(nextExpr);
  if (check.ok) saveState();
  renderAll();
}

function updateFieldToken(fieldIdx, nextToken) {
  const parsed = CronCraft.parseCron(state.expr);
  const tokens = parsed.ok ? [...parsed.tokens] : DEFAULT_EXPR.split(' ');
  tokens[fieldIdx] = nextToken;
  setExpression(tokens.join(' '), true);
}

async function copyText(text, successMsg) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (ok) {
      showToast(successMsg);
      return true;
    }
  } catch {}
  showToast(tdict().copyFailed);
  return false;
}

// Event bindings
cronInput.addEventListener('input', () => {
  state.expr = cronInput.value;
  const check = CronCraft.parseCron(state.expr);
  if (check.ok) saveState();
  renderAll();
});

cronInput.addEventListener('blur', () => {
  const check = CronCraft.parseCron(state.expr);
  if (check.ok && check.aliasUsed) {
    setExpression(check.expression, true);
  }
});

el('copyBtn').onclick = () => {
  const parsed = CronCraft.parseCron(state.expr);
  const val = parsed.ok ? parsed.expression : state.expr.trim();
  if (!val) return;
  copyText(val, tdict().copiedExpr);
};

el('copyRunsBtn').onclick = () => {
  if (!lastRunsText) return;
  copyText(lastRunsText, tdict().copiedRuns);
};

el('shareBtn').onclick = async () => {
  const t = tdict();
  const parsed = CronCraft.parseCron(state.expr);
  const expr = parsed.ok ? parsed.expression : state.expr.trim();
  const shareUrl = location.protocol === 'file:'
    ? `${expr} (${state.tz})`
    : (() => {
        const u = new URL(location.href);
        u.search = '';
        u.hash = '';
        u.searchParams.set('expr', expr);
        u.searchParams.set('tz', state.tz);
        return u.toString();
      })();
  if (navigator.share && location.protocol !== 'file:') {
    try {
      await navigator.share({ title: t.appTitle, text: `${expr} (${state.tz})`, url: shareUrl });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  copyText(shareUrl, t.copiedShare);
};

el('resetBtn').onclick = () => {
  if (state.expr === DEFAULT_EXPR && state.tz === browserTz) {
    showToast(tdict().alreadyDefault);
    return;
  }
  state.tz = browserTz;
  tzSelect.value = browserTz;
  setExpression(DEFAULT_EXPR, true);
  showToast(tdict().resetDone);
};

tzSelect.onchange = () => {
  if (!CronCraft.isValidTimeZone(tzSelect.value)) return;
  state.tz = tzSelect.value;
  saveState();
  renderAll();
};

el('stepDec').onclick = () => {
  const meta = CronCraft.FIELDS.find(f => f.key === state.activeField) || CronCraft.FIELDS[0];
  const idx = CronCraft.FIELDS.indexOf(meta);
  const cur = Number(el('stepValue').value) || 1;
  const next = Math.max(1, cur - 1);
  updateFieldToken(idx, CronCraft.buildFieldToken(meta.key, { mode: 'step', step: next, start: Number(el('stepStart').value) }));
};

el('stepInc').onclick = () => {
  const meta = CronCraft.FIELDS.find(f => f.key === state.activeField) || CronCraft.FIELDS[0];
  const idx = CronCraft.FIELDS.indexOf(meta);
  const maxStep = meta.max - meta.min + 1;
  const cur = Number(el('stepValue').value) || 1;
  const next = Math.min(maxStep, cur + 1);
  updateFieldToken(idx, CronCraft.buildFieldToken(meta.key, { mode: 'step', step: next, start: Number(el('stepStart').value) }));
};

el('stepValue').addEventListener('change', () => {
  const meta = CronCraft.FIELDS.find(f => f.key === state.activeField) || CronCraft.FIELDS[0];
  const idx = CronCraft.FIELDS.indexOf(meta);
  updateFieldToken(idx, CronCraft.buildFieldToken(meta.key, { mode: 'step', step: Number(el('stepValue').value) || 1, start: Number(el('stepStart').value) }));
});

el('stepStart').addEventListener('change', () => {
  const meta = CronCraft.FIELDS.find(f => f.key === state.activeField) || CronCraft.FIELDS[0];
  const idx = CronCraft.FIELDS.indexOf(meta);
  updateFieldToken(idx, CronCraft.buildFieldToken(meta.key, { mode: 'step', step: Number(el('stepValue').value) || 1, start: Number(el('stepStart').value) }));
});

el('rangeFrom').addEventListener('change', () => {
  const meta = CronCraft.FIELDS.find(f => f.key === state.activeField) || CronCraft.FIELDS[0];
  const idx = CronCraft.FIELDS.indexOf(meta);
  updateFieldToken(idx, CronCraft.buildFieldToken(meta.key, { mode: 'range', rangeStart: Number(el('rangeFrom').value), rangeEnd: Number(el('rangeTo').value) }));
});

el('rangeTo').addEventListener('change', () => {
  const meta = CronCraft.FIELDS.find(f => f.key === state.activeField) || CronCraft.FIELDS[0];
  const idx = CronCraft.FIELDS.indexOf(meta);
  updateFieldToken(idx, CronCraft.buildFieldToken(meta.key, { mode: 'range', rangeStart: Number(el('rangeFrom').value), rangeEnd: Number(el('rangeTo').value) }));
});

el('clearFieldBtn').onclick = () => {
  const meta = CronCraft.FIELDS.find(f => f.key === state.activeField) || CronCraft.FIELDS[0];
  const idx = CronCraft.FIELDS.indexOf(meta);
  updateFieldToken(idx, '*');
};

el('simplifyBtn').onclick = () => {
  const meta = CronCraft.FIELDS.find(f => f.key === state.activeField) || CronCraft.FIELDS[0];
  const idx = CronCraft.FIELDS.indexOf(meta);
  const parsed = CronCraft.parseCron(state.expr);
  const vals = parsed.ok ? parsed.fields[meta.key].values : [meta.min];
  updateFieldToken(idx, CronCraft.buildFieldToken(meta.key, { mode: 'specific', values: vals }));
};

language.onchange = () => {
  langChoice = matchLanguage(language.value);
  try {
    if (langChoice) localStorage.setItem(STORAGE_LANG, langChoice);
    else localStorage.removeItem(STORAGE_LANG);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => {
  if (!langChoice) translate();
});

el('help').onclick = () => dialog.showModal();

translate();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
