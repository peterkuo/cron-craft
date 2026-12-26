'use strict';

// Pure, zero-dependency 5-field Cron parser, validator, translator, and DST-safe scheduler.
(() => {
  const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const DOW_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const MONTH_LABELS_ZH = ['', '1 月', '2 月', '3 月', '4 月', '5 月', '6 月', '7 月', '8 月', '9 月', '10 月', '11 月', '12 月'];
  const MONTH_LABELS_EN = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DOW_LABELS_ZH = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
  const DOW_LABELS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DOW_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DOW_SHORT_ZH = ['日', '一', '二', '三', '四', '五', '六'];

  const FIELDS = [
    { key: 'minute', min: 0, max: 59, names: null, allowSeven: false },
    { key: 'hour', min: 0, max: 23, names: null, allowSeven: false },
    { key: 'dom', min: 1, max: 31, names: null, allowSeven: false },
    { key: 'month', min: 1, max: 12, names: MONTH_NAMES, nameOffset: 1, allowSeven: false },
    { key: 'dow', min: 0, max: 6, names: DOW_NAMES, nameOffset: 0, allowSeven: true }
  ];

  const ALIASES = Object.freeze({
    '@yearly': '0 0 1 1 *',
    '@annually': '0 0 1 1 *',
    '@monthly': '0 0 1 * *',
    '@weekly': '0 0 * * 0',
    '@daily': '0 0 * * *',
    '@midnight': '0 0 * * *',
    '@hourly': '0 * * * *'
  });

  const COMMON_TIMEZONES = Object.freeze([
    'UTC',
    'Asia/Taipei',
    'Asia/Tokyo',
    'Asia/Singapore',
    'Asia/Shanghai',
    'Asia/Seoul',
    'Asia/Kolkata',
    'Europe/London',
    'Europe/Berlin',
    'Europe/Paris',
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'America/Sao_Paulo',
    'Australia/Sydney',
    'Pacific/Auckland'
  ]);

  const PRESETS = Object.freeze([
    { id: 'every5m', expr: '*/5 * * * *' },
    { id: 'hourly', expr: '0 * * * *' },
    { id: 'daily9', expr: '0 9 * * *' },
    { id: 'weekdays9', expr: '0 9 * * 1-5' },
    { id: 'weeklyMon', expr: '0 9 * * 1' },
    { id: 'monthly1', expr: '0 0 1 * *' }
  ]);

  const fmtCache = new Map();

  function isValidTimeZone(tz) {
    if (typeof tz !== 'string' || !tz.trim() || tz.length > 64) return false;
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }

  function getBrowserTimeZone() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (isValidTimeZone(tz)) return tz;
    } catch {}
    return 'UTC';
  }

  function getFormatter(tz) {
    let f = fmtCache.get(tz);
    if (!f) {
      f = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      });
      fmtCache.set(tz, f);
    }
    return f;
  }

  function partsAtUtc(utcMs, tz) {
    const parts = getFormatter(tz).formatToParts(new Date(utcMs));
    let year = 0, month = 0, day = 0, hour = 0, minute = 0;
    for (const p of parts) {
      if (p.type === 'year') year = Number(p.value);
      else if (p.type === 'month') month = Number(p.value);
      else if (p.type === 'day') day = Number(p.value);
      else if (p.type === 'hour') hour = Number(p.value) % 24;
      else if (p.type === 'minute') minute = Number(p.value);
    }
    return { year, month, day, hour, minute };
  }

  function tzOffsetMs(utcMs, tz) {
    const floored = Math.floor(utcMs / 60000) * 60000;
    const p = partsAtUtc(floored, tz);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - floored;
  }

  // Returns all matching UTC instants for a wall clock time in tz (0 = DST gap, 2 = DST fall-back).
  function wallToUtcCandidates(year, month, day, hour, minute, tz) {
    const target = Date.UTC(year, month - 1, day, hour, minute);
    if (tz === 'UTC') return [target];
    const probes = [
      target - tzOffsetMs(target, tz),
      target - tzOffsetMs(target - 3 * 3600000, tz),
      target - tzOffsetMs(target + 3 * 3600000, tz)
    ];
    probes.push(target - tzOffsetMs(probes[0], tz));
    const unique = [];
    for (const candidate of probes) {
      const rounded = Math.floor(candidate / 60000) * 60000;
      if (unique.includes(rounded)) continue;
      const p = partsAtUtc(rounded, tz);
      if (p.year === year && p.month === month && p.day === day && p.hour === hour && p.minute === minute) {
        unique.push(rounded);
      }
    }
    unique.sort((a, b) => a - b);
    return unique;
  }

  function parseValue(token, meta, flags) {
    const upper = token.toUpperCase();
    if (meta.names) {
      const idx = meta.names.indexOf(upper);
      if (idx !== -1) return idx + meta.nameOffset;
    }
    if (!/^\d+$/.test(upper)) return null;
    const n = Number(upper);
    const maxInput = meta.allowSeven ? 7 : meta.max;
    if (!Number.isInteger(n) || n < meta.min || n > maxInput) return null;
    if (meta.allowSeven && n === 7) flags.sawSeven = true;
    return n;
  }

  function parseField(raw, meta) {
    const text = String(raw ?? '').trim();
    if (!text) return { error: 'empty', field: meta.key, raw: text };
    const values = new Set();
    const flags = { sawSeven: false, sawStepOne: false };
    const parts = text.split(',');
    const maxInput = meta.allowSeven ? 7 : meta.max;

    for (const seg of parts) {
      const trimmed = seg.trim();
      if (!trimmed) return { error: 'syntax', field: meta.key, raw: trimmed };
      const slashParts = trimmed.split('/');
      if (slashParts.length > 2) return { error: 'syntax', field: meta.key, raw: trimmed };
      const rangeStr = slashParts[0];
      const stepStr = slashParts[1];
      let step = 1;
      if (stepStr !== undefined) {
        if (!/^\d+$/.test(stepStr)) return { error: 'step', field: meta.key, raw: trimmed };
        step = Number(stepStr);
        if (step <= 0 || step > maxInput - meta.min + 1) {
          return { error: 'step', field: meta.key, raw: trimmed };
        }
        if (step === 1) flags.sawStepOne = true;
      }

      let start, end;
      if (rangeStr === '*') {
        start = meta.min;
        end = meta.max;
      } else if (rangeStr.includes('-')) {
        const bounds = rangeStr.split('-');
        if (bounds.length !== 2) return { error: 'range', field: meta.key, raw: trimmed };
        start = parseValue(bounds[0], meta, flags);
        end = parseValue(bounds[1], meta, flags);
        if (start === null || end === null) return { error: 'range', field: meta.key, raw: trimmed };
        if (start > end) return { error: 'invertedRange', field: meta.key, raw: trimmed };
      } else {
        const single = parseValue(rangeStr, meta, flags);
        if (single === null) return { error: 'value', field: meta.key, raw: trimmed };
        start = single;
        end = stepStr !== undefined ? (meta.allowSeven && single === 7 ? 7 : meta.max) : single;
      }

      for (let v = start; v <= end; v += step) {
        values.add(meta.allowSeven && v === 7 ? 0 : v);
      }
    }

    const sorted = [...values].sort((a, b) => a - b);
    const totalPossible = meta.max - meta.min + 1;
    const wildcard = text === '*' || (sorted.length === totalPossible && parts.length === 1 && /^\*(?:\/1)?$/.test(text));
    return {
      key: meta.key,
      raw: text,
      set: values,
      values: sorted,
      wildcard,
      sawSeven: flags.sawSeven,
      sawStepOne: flags.sawStepOne
    };
  }

  function parseCron(input) {
    const original = String(input ?? '').trim();
    if (!original) return { ok: false, error: 'empty' };
    if (original.length > 160) return { ok: false, error: 'tooLong' };

    const lower = original.toLowerCase();
    let expanded = original;
    let aliasUsed = null;
    if (Object.hasOwn(ALIASES, lower)) {
      expanded = ALIASES[lower];
      aliasUsed = lower;
    } else if (lower.startsWith('@')) {
      return { ok: false, error: 'unknownAlias', detail: original };
    }

    const tokens = expanded.split(/\s+/);
    if (tokens.length === 6) return { ok: false, error: 'sixFields', count: 6 };
    if (tokens.length === 7) return { ok: false, error: 'sevenFields', count: 7 };
    if (tokens.length !== 5) return { ok: false, error: 'fieldCount', count: tokens.length };

    const parsed = {};
    const fields = [];
    for (let i = 0; i < FIELDS.length; i++) {
      const f = parseField(tokens[i], FIELDS[i]);
      if (f.error) return { ok: false, error: f.error, field: f.field, detail: f.raw };
      parsed[FIELDS[i].key] = f;
      fields.push(f);
    }

    const normalized = tokens.join(' ');
    const warnings = [];
    if (aliasUsed) warnings.push({ code: 'aliasExpanded', detail: aliasUsed + ' → ' + normalized });
    if (parsed.dow.sawSeven) warnings.push({ code: 'sundaySeven' });
    if (fields.some(f => f.sawStepOne)) warnings.push({ code: 'stepOne' });

    const domRestricted = !parsed.dom.wildcard && parsed.dom.values.length < 31;
    const dowRestricted = !parsed.dow.wildcard && parsed.dow.values.length < 7;
    if (domRestricted && dowRestricted) {
      warnings.push({ code: 'domDowOr' });
    }

    // Check impossible calendar day/month combination (ignoring leap year)
    const maxDaysPerMonth = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let hasValidDayMonth = false;
    if (!domRestricted) {
      hasValidDayMonth = true;
    } else {
      for (const m of parsed.month.values) {
        for (const d of parsed.dom.values) {
          if (d <= maxDaysPerMonth[m]) { hasValidDayMonth = true; break; }
        }
        if (hasValidDayMonth) break;
      }
    }
    if (!hasValidDayMonth && !dowRestricted) {
      warnings.push({ code: 'impossibleDate' });
    } else if (domRestricted && parsed.month.values.length === 1 && parsed.month.values[0] === 2 &&
               parsed.dom.values.length === 1 && parsed.dom.values[0] === 29) {
      warnings.push({ code: 'leapDayOnly' });
    }

    // Estimate runs per day for bill-risk / runaway detection
    const runsPerActiveDay = parsed.minute.values.length * parsed.hour.values.length;
    const allDays = !domRestricted && !dowRestricted;
    if (allDays && runsPerActiveDay >= 1440) {
      warnings.push({ code: 'everyMinute', perDay: runsPerActiveDay });
    } else if (allDays && runsPerActiveDay >= 288) {
      warnings.push({ code: 'highFreq', perDay: runsPerActiveDay });
    }

    return {
      ok: true,
      expression: normalized,
      aliasUsed,
      tokens,
      fields: parsed,
      hasValidDayMonth: hasValidDayMonth || dowRestricted,
      warnings
    };
  }

  function nextMatch(sortedValues, minValue) {
    for (let i = 0; i < sortedValues.length; i++) {
      if (sortedValues[i] >= minValue) return sortedValues[i];
    }
    return null;
  }

  function getNextRuns(parsed, count = 10, tz = 'UTC', fromMs = Date.now()) {
    if (!parsed?.ok) return { runs: [], exhausted: false, impossible: false };
    const safeTz = isValidTimeZone(tz) ? tz : 'UTC';
    const refMs = Math.floor(fromMs / 60000) * 60000 + 60000;
    const start = partsAtUtc(refMs, safeTz);
    const maxYear = start.year + 40;
    const { minute, hour, dom, month, dow } = parsed.fields;
    const domWild = dom.wildcard || dom.values.length === 31;
    const dowWild = dow.wildcard || dow.values.length === 7;

    if (!parsed.hasValidDayMonth) {
      return { runs: [], exhausted: true, impossible: true };
    }

    let y = start.year, mo = start.month, d = start.day, h = start.hour, mi = start.minute;
    const runs = [];
    let iterations = 0;
    const maxIterations = 200000;

    while (runs.length < count && y <= maxYear && iterations < maxIterations) {
      iterations++;
      const nextMo = nextMatch(month.values, mo);
      if (nextMo === null) {
        y++; mo = month.values[0]; d = 1; h = 0; mi = 0;
        continue;
      }
      if (nextMo !== mo) {
        mo = nextMo; d = 1; h = 0; mi = 0;
      }

      const daysInMonth = new Date(Date.UTC(y, mo, 0)).getUTCDate();
      if (d > daysInMonth) {
        mo++; d = 1; h = 0; mi = 0;
        if (mo > 12) { mo = 1; y++; }
        continue;
      }

      const weekday = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
      const domOk = dom.set.has(d);
      const dowOk = dow.set.has(weekday);
      const dayMatches = (domWild && dowWild)
        ? true
        : (domWild ? dowOk : (dowWild ? domOk : (domOk || dowOk)));
      if (!dayMatches) {
        d++; h = 0; mi = 0;
        continue;
      }

      const nextH = nextMatch(hour.values, h);
      if (nextH === null) {
        d++; h = 0; mi = 0;
        continue;
      }
      if (nextH !== h) {
        h = nextH; mi = 0;
      }

      const nextMi = nextMatch(minute.values, mi);
      if (nextMi === null) {
        h++; mi = 0;
        if (h > 23) { h = 0; d++; }
        continue;
      }
      if (nextMi !== mi) {
        mi = nextMi;
      }

      const candidates = wallToUtcCandidates(y, mo, d, h, mi, safeTz);
      const nextUtc = candidates.find(utcMs => utcMs >= refMs);
      if (nextUtc !== undefined && runs.length < count) {
        runs.push({ utcMs: nextUtc, year: y, month: mo, day: d, hour: h, minute: mi, dow: weekday });
      }

      mi++;
      if (mi > 59) { mi = 0; h++; }
      if (h > 23) { h = 0; d++; }
    }

    return {
      runs,
      exhausted: runs.length < count,
      impossible: runs.length === 0
    };
  }

  function estimateCadence(runs, parsed) {
    if (!parsed?.ok || !runs || runs.length < 2) return null;
    const gaps = [];
    for (let i = 1; i < runs.length; i++) gaps.push(runs[i].utcMs - runs[i - 1].utcMs);
    gaps.sort((a, b) => a - b);
    const avgMs = gaps.reduce((s, x) => s + x, 0) / gaps.length;
    if (avgMs <= 0) return null;
    const perDay = 86400000 / avgMs;
    const perMonth = perDay * 30.4375;
    return { avgMs, perDay, perMonth };
  }

  function inspectFieldState(raw, fieldKey) {
    const meta = FIELDS.find(f => f.key === fieldKey);
    const text = String(raw ?? '').trim();
    if (!meta || text === '*') {
      return { mode: 'every', step: fieldKey === 'minute' ? 5 : 2, start: meta ? meta.min : 0, rangeStart: meta ? meta.min : 0, rangeEnd: meta ? Math.min(meta.max, fieldKey === 'dow' ? 5 : meta.min + 1) : 1, values: [] };
    }
    const stepMatch = /^\*\/(\d+)$/.exec(text);
    if (stepMatch) {
      const s = Number(stepMatch[1]);
      if (s >= 1 && s <= meta.max - meta.min + 1) {
        return { mode: 'step', step: s, start: meta.min, rangeStart: meta.min, rangeEnd: meta.max, values: [] };
      }
    }
    const startStepMatch = /^(\d+)\/(\d+)$/.exec(text);
    if (startStepMatch) {
      const a = Number(startStepMatch[1]);
      const s = Number(startStepMatch[2]);
      if (a >= meta.min && a <= meta.max && s >= 1 && s <= meta.max - meta.min + 1) {
        return { mode: 'step', step: s, start: a, rangeStart: meta.min, rangeEnd: meta.max, values: [] };
      }
    }
    const rangeMatch = /^(\d+|[A-Za-z]{3})-(\d+|[A-Za-z]{3})$/.exec(text);
    if (rangeMatch) {
      const flags = { sawSeven: false };
      const a = parseValue(rangeMatch[1], meta, flags);
      const b = parseValue(rangeMatch[2], meta, flags);
      if (a !== null && b !== null && a <= b) {
        const normA = meta.allowSeven && a === 7 ? 0 : a;
        const normB = meta.allowSeven && b === 7 ? 0 : b;
        if (normA <= normB) {
          return { mode: 'range', step: fieldKey === 'minute' ? 5 : 2, start: meta.min, rangeStart: normA, rangeEnd: normB, values: [] };
        }
      }
    }
    const parsed = parseField(text, meta);
    if (!parsed.error) {
      const isSimpleList = text.split(',').every(seg => !seg.includes('/') && !seg.includes('*'));
      return {
        mode: isSimpleList ? 'specific' : 'custom',
        step: fieldKey === 'minute' ? 5 : 2,
        start: meta.min,
        rangeStart: parsed.values[0] ?? meta.min,
        rangeEnd: parsed.values[parsed.values.length - 1] ?? meta.max,
        values: parsed.values
      };
    }
    return { mode: 'custom', step: fieldKey === 'minute' ? 5 : 2, start: meta.min, rangeStart: meta.min, rangeEnd: meta.max, values: [] };
  }

  function compactList(values) {
    if (!values.length) return '';
    const runs = [];
    let s = values[0], e = values[0];
    for (let i = 1; i < values.length; i++) {
      if (values[i] === e + 1) e = values[i];
      else { runs.push([s, e]); s = e = values[i]; }
    }
    runs.push([s, e]);
    return runs.map(([a, b]) => a === b ? String(a) : (b - a === 1 ? `${a},${b}` : `${a}-${b}`)).join(',');
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatDowSet(values, lang) {
    if (lang === 'zh-TW') {
      if (values.length === 5 && values.join(',') === '1,2,3,4,5') return '週一至週五';
      if (values.length === 2 && values.join(',') === '0,6') return '週末（週六、週日）';
      const runs = [];
      let s = values[0], e = values[0];
      for (let i = 1; i < values.length; i++) {
        if (values[i] === e + 1) e = values[i];
        else { runs.push([s, e]); s = e = values[i]; }
      }
      runs.push([s, e]);
      return runs.map(([a, b]) => a === b ? DOW_LABELS_ZH[a] : `${DOW_LABELS_ZH[a]}至${DOW_LABELS_ZH[b]}`).join('、');
    }
    if (values.length === 5 && values.join(',') === '1,2,3,4,5') return 'Monday through Friday';
    if (values.length === 2 && values.join(',') === '0,6') return 'Saturday and Sunday';
    const runs = [];
    let s = values[0], e = values[0];
    for (let i = 1; i < values.length; i++) {
      if (values[i] === e + 1) e = values[i];
      else { runs.push([s, e]); s = e = values[i]; }
    }
    runs.push([s, e]);
    return runs.map(([a, b]) => a === b ? DOW_LABELS_EN[a] : (b - a === 1 ? `${DOW_LABELS_EN[a]} and ${DOW_LABELS_EN[b]}` : `${DOW_LABELS_EN[a]} through ${DOW_LABELS_EN[b]}`)).join(', ');
  }

  function formatMonthSet(values, lang) {
    if (lang === 'zh-TW') {
      return values.map(v => MONTH_LABELS_ZH[v]).join('、');
    }
    return values.map(v => MONTH_LABELS_EN[v]).join(', ');
  }

  function ordinalEn(n) {
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return n + 'th';
    switch (n % 10) {
      case 1: return n + 'st';
      case 2: return n + 'nd';
      case 3: return n + 'rd';
      default: return n + 'th';
    }
  }

  function describeCron(parsed, lang = 'en') {
    if (!parsed?.ok) return '';
    const isZh = lang === 'zh-TW';
    const { minute, hour, dom, month, dow } = parsed.fields;
    const minState = inspectFieldState(minute.raw, 'minute');
    const hrState = inspectFieldState(hour.raw, 'hour');
    const domWild = dom.wildcard || dom.values.length === 31;
    const moWild = month.wildcard || month.values.length === 12;
    const dowWild = dow.wildcard || dow.values.length === 7;

    let timePart;
    if (minute.values.length === 60 && hour.values.length === 24) {
      timePart = isZh ? '每分鐘' : 'Every minute';
    } else if (minState.mode === 'step' && minState.start === 0 && hour.values.length === 24) {
      timePart = isZh ? `每 ${minState.step} 分鐘` : `Every ${minState.step} minutes`;
    } else if (minState.mode === 'step' && minState.start > 0 && hour.values.length === 24) {
      timePart = isZh ? `每小時第 ${minState.start} 分起，每 ${minState.step} 分鐘` : `Every ${minState.step} minutes, starting at minute ${minState.start}`;
    } else if (minute.values.length === 1 && hour.values.length === 24) {
      const m = minute.values[0];
      if (m === 0) timePart = isZh ? '每小時整點（:00）' : 'Every hour on the hour';
      else timePart = isZh ? `每小時第 ${pad2(m)} 分` : `At minute ${m} past every hour`;
    } else if (minute.values.length === 1 && hour.values.length === 1) {
      const t = `${pad2(hour.values[0])}:${pad2(minute.values[0])}`;
      timePart = isZh ? `於 ${t}` : `At ${t}`;
    } else if (minute.values.length === 1 && hrState.mode === 'step' && hrState.start === 0) {
      const m = pad2(minute.values[0]);
      timePart = isZh ? `每 ${hrState.step} 小時的 :${m}` : `Every ${hrState.step} hours, at :${m}`;
    } else if (minute.values.length === 1 && hrState.mode === 'range') {
      const m = pad2(minute.values[0]);
      timePart = isZh
        ? `${pad2(hrState.rangeStart)}:${m} 至 ${pad2(hrState.rangeEnd)}:${m} 每小時`
        : `At :${m} past every hour from ${pad2(hrState.rangeStart)}:00 through ${pad2(hrState.rangeEnd)}:00`;
    } else if (minute.values.length === 60 && hrState.mode === 'range') {
      timePart = isZh
        ? `${pad2(hrState.rangeStart)}:00 至 ${pad2(hrState.rangeEnd)}:59 每分鐘`
        : `Every minute from ${pad2(hrState.rangeStart)}:00 through ${pad2(hrState.rangeEnd)}:59`;
    } else if (minute.values.length === 1 && hour.values.length <= 6) {
      const times = hour.values.map(h => `${pad2(h)}:${pad2(minute.values[0])}`).join(isZh ? '、' : ', ');
      timePart = isZh ? `於 ${times}` : `At ${times}`;
    } else {
      const mDesc = minState.mode === 'every'
        ? (isZh ? '每分鐘' : 'every minute')
        : (minState.mode === 'step'
          ? (isZh ? `每 ${minState.step} 分鐘` : `every ${minState.step} minutes`)
          : (isZh ? `第 ${compactList(minute.values)} 分` : `minute ${compactList(minute.values)}`));
      const hDesc = hour.values.length === 24
        ? (isZh ? '每小時' : 'of every hour')
        : (hrState.mode === 'step'
          ? (isZh ? `每 ${hrState.step} 小時` : `every ${hrState.step} hours`)
          : (isZh ? `${compactList(hour.values)} 點` : `hour ${compactList(hour.values)}`));
      timePart = isZh ? `${hDesc} ${mDesc}` : `${mDesc} past ${hDesc}`;
    }

    const clauses = [];
    if (!domWild && !dowWild) {
      const domText = isZh ? `每月 ${compactList(dom.values)} 號` : `day ${dom.values.map(ordinalEn).join(', ')} of the month`;
      const dowText = formatDowSet(dow.values, lang);
      clauses.push(isZh ? `${domText} 或 每${dowText}` : `on ${domText}, or every ${dowText}`);
    } else if (!domWild) {
      const domState = inspectFieldState(dom.raw, 'dom');
      if (domState.mode === 'step' && domState.start === 1) {
        clauses.push(isZh ? `每 ${domState.step} 天` : `every ${domState.step} days`);
      } else {
        clauses.push(isZh ? `每月 ${compactList(dom.values)} 號` : `on the ${dom.values.map(ordinalEn).join(', ')}`);
      }
    } else if (!dowWild) {
      clauses.push(isZh ? `${formatDowSet(dow.values, lang)}` : `on ${formatDowSet(dow.values, lang)}`);
    } else if (minute.values.length === 1 && hour.values.length === 1) {
      clauses.push(isZh ? '每天' : 'every day');
    }

    if (!moWild) {
      const moText = formatMonthSet(month.values, lang);
      clauses.push(isZh ? `僅限 ${moText}` : `in ${moText}`);
    }

    if (!clauses.length) return timePart;
    if (isZh) {
      return `${clauses.slice().reverse().join('、')} ${timePart}`.replace(/\s+/g, ' ').trim();
    }
    const sentence = `${timePart}, ${clauses.join(', ')}`;
    return sentence.charAt(0).toUpperCase() + sentence.slice(1);
  }

  function formatRun(run, tz, lang = 'en') {
    const dowLabel = lang === 'zh-TW' ? DOW_SHORT_ZH[run.dow] : DOW_SHORT_EN[run.dow];
    const dateStr = `${run.year}-${pad2(run.month)}-${pad2(run.day)}`;
    const timeStr = `${pad2(run.hour)}:${pad2(run.minute)}:00`;
    const utc = new Date(run.utcMs);
    const utcStr = `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())} ${pad2(utc.getUTCHours())}:${pad2(utc.getUTCMinutes())} UTC`;
    return { dateStr, timeStr, dowLabel, utcStr, full: `${dateStr} (${dowLabel}) ${timeStr} ${tz}` };
  }

  function formatRelative(targetMs, nowMs, lang = 'en') {
    const diffMin = Math.max(1, Math.round((targetMs - nowMs) / 60000));
    const isZh = lang === 'zh-TW';
    if (diffMin < 60) return isZh ? `${diffMin} 分鐘後` : `in ${diffMin}m`;
    const diffH = Math.floor(diffMin / 60);
    const remM = diffMin % 60;
    if (diffH < 24) {
      if (remM === 0) return isZh ? `${diffH} 小時後` : `in ${diffH}h`;
      return isZh ? `${diffH} 小時 ${remM} 分後` : `in ${diffH}h ${remM}m`;
    }
    const diffD = Math.floor(diffH / 24);
    const remH = diffH % 24;
    if (diffD < 365) {
      if (remH === 0) return isZh ? `${diffD} 天後` : `in ${diffD}d`;
      return isZh ? `${diffD} 天 ${remH} 小時後` : `in ${diffD}d ${remH}h`;
    }
    const yrs = (diffD / 365.25).toFixed(1);
    return isZh ? `約 ${yrs} 年後` : `in ~${yrs}y`;
  }

  function buildFieldToken(fieldKey, state) {
    const meta = FIELDS.find(f => f.key === fieldKey);
    if (!meta || !state) return '*';
    if (state.mode === 'every') return '*';
    if (state.mode === 'step') {
      const s = Math.max(1, Math.min(meta.max - meta.min + 1, Math.round(Number(state.step) || 1)));
      if (s === 1 && (state.start === undefined || Number(state.start) === meta.min)) return '*';
      const st = state.start !== undefined && Number(state.start) > meta.min && Number(state.start) <= meta.max
        ? Number(state.start)
        : null;
      return st !== null ? `${st}/${s}` : `*/${s}`;
    }
    if (state.mode === 'range') {
      let a = Number(state.rangeStart);
      let b = Number(state.rangeEnd);
      if (!Number.isInteger(a)) a = meta.min;
      if (!Number.isInteger(b)) b = meta.max;
      a = Math.max(meta.min, Math.min(meta.max, a));
      b = Math.max(meta.min, Math.min(meta.max, b));
      if (a > b) { const t = a; a = b; b = t; }
      if (a === meta.min && b === meta.max) return '*';
      return a === b ? String(a) : `${a}-${b}`;
    }
    if (state.mode === 'specific') {
      const uniq = [...new Set((state.values || []).map(Number).filter(n => Number.isInteger(n) && n >= meta.min && n <= meta.max))].sort((a, b) => a - b);
      if (!uniq.length || uniq.length === meta.max - meta.min + 1) return '*';
      return compactList(uniq);
    }
    return '*';
  }

  const api = {
    FIELDS,
    ALIASES,
    COMMON_TIMEZONES,
    PRESETS,
    MONTH_NAMES,
    DOW_NAMES,
    DOW_LABELS_EN,
    DOW_LABELS_ZH,
    MONTH_LABELS_EN,
    MONTH_LABELS_ZH,
    isValidTimeZone,
    getBrowserTimeZone,
    parseCron,
    getNextRuns,
    estimateCadence,
    inspectFieldState,
    buildFieldToken,
    compactList,
    describeCron,
    formatRun,
    formatRelative
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof globalThis !== 'undefined') globalThis.CronCraft = api;
})();
