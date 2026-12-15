import * as XLSX from 'xlsx';

// Clean search helper: removes accents, whitespace, lowercase
export function cleanSearch(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

// Robust Store name normalization dictionary
export function normalizeStoreName(name) {
  if (!name) return '';
  let n = String(name).trim();
  n = n.replace(/^(Mi Gusto|Mi gusto)\s*[-–—]?\s*/i, '').trim();
  n = n.replace(/\.+$/, '').trim(); // Remove trailing dots e.g. 'Bella Vista.'
  n = n.replace(/\s+/g, ' ');

  const clean = cleanSearch(n);

  if (/^(villa\s+)?devoto$/i.test(clean)) return 'Devoto';
  if (/^(la\s+)?paternal$/i.test(clean)) return 'Paternal';
  if (/^barrancas(\s+de\s+belgrano)?$/i.test(clean)) return 'Barrancas de Belgrano';
  if (/^bella\s+vista$/i.test(clean)) return 'Bella Vista';
  if (/^(las\s+)?canitas$/i.test(clean)) return 'Las Cañitas';
  if (/^jose\s+c\.?\s*paz$/i.test(clean)) return 'José C. Paz';
  if (/^vicente\s+lopez$/i.test(clean)) return 'Vicente López';
  if (/^(?:(?:gral\.?|general)\s+)?pacheco$/i.test(clean)) return 'General Pacheco';
  if (/^(los\s+)?polvorines$/i.test(clean)) return 'Los Polvorines';
  if (/^(?:(?:ing\.?|ingeniero)\s+)?maschwitz$/i.test(clean)) return 'Ingeniero Maschwitz';
  if (/^san\s+martin$/i.test(clean)) return 'San Martín';
  if (/^san\s+miguel$/i.test(clean)) return 'San Miguel';
  if (/^san\s+fernando$/i.test(clean)) return 'San Fernando';
  if (/^muniz$/i.test(clean)) return 'Muñiz';
  if (/^martinez$/i.test(clean)) return 'Martínez';
  if (/^ituzaingo$/i.test(clean)) return 'Ituzaingó';
  if (/^del\s+viso$/i.test(clean)) return 'Del Viso';
  if (/^don\s+torcuato$/i.test(clean)) return 'Don Torcuato';
  if (/^pilar\s+centro$/i.test(clean)) return 'Pilar Centro';
  if (/^pilar\s+derqui$/i.test(clean)) return 'Pilar Derqui';
  if (/^pilar\s+palmas$/i.test(clean)) return 'Pilar Palmas';
  if (/^puerto\s+madero$/i.test(clean)) return 'Puerto Madero';
  if (/^villa\s+adelina$/i.test(clean)) return 'Villa Adelina';
  if (/^villa\s+crespo$/i.test(clean)) return 'Villa Crespo';
  if (/^villa\s+urquiza$/i.test(clean)) return 'Villa Urquiza';

  return n;
}

export function cleanNum(v, defaultVal = 0) {
  if (v === null || v === undefined || v === '-' || v === '') return defaultVal;
  if (typeof v === 'number') return isNaN(v) ? defaultVal : v;

  let s = String(v).replace(/[$€£\s%]/g, '').trim();
  if (!s || s === '-') return defaultVal;

  if (s.includes(',') && s.includes('.')) {
    // Both separators present: the last one is the decimal separator
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (s.includes(',')) {
    const parts = s.split(',');
    if (parts.length > 2) {
      // Multiple commas: thousands separators (e.g. 1,239,000)
      s = parts.join('');
    } else if (parts.length === 2 && parts[1].length === 3) {
      // Exactly 3 digits after comma without decimal: Argentine/European thousands separator (e.g. 239,000)
      s = parts[0] + parts[1];
    } else {
      // Otherwise comma is decimal separator (e.g. 239,50 or 2,5)
      s = s.replace(',', '.');
    }
  } else if (s.includes('.')) {
    const parts = s.split('.');
    if (parts.length > 2) {
      // Multiple dots: thousands separators (e.g. 1.239.000)
      s = parts.join('');
    } else if (parts.length === 2 && parts[1].length === 3) {
      // Exactly 3 digits after dot without further decimals: thousands separator (e.g. 239.000)
      s = parts[0] + parts[1];
    }
    // Otherwise dot is standard decimal (e.g. 239.5)
  }

  const parsed = parseFloat(s);
  return isNaN(parsed) ? defaultVal : parsed;
}

export function cleanPct(v, defaultVal = 0) {
  if (v === null || v === undefined || v === '-' || v === '') return defaultVal;
  if (typeof v === 'number') {
    if (isNaN(v)) return defaultVal;
    // In Excel, percentages stored as real decimals are > 0 and < 1.0 (e.g. 0.025 for 2.5%)
    // An integer 1, 2, 3 or 0 in a column should not be blindly multiplied if it's already an integer percentage or count
    return (v > 0 && v < 1.0) ? v * 100 : v;
  }
  const rawStr = String(v).trim();
  const hasPctSymbol = rawStr.includes('%');
  let s = rawStr.replace(/[$€£\s%]/g, '').trim();
  if (s.includes(',')) s = s.replace(',', '.');
  const parsed = parseFloat(s);
  if (isNaN(parsed)) return defaultVal;
  if (hasPctSymbol) return parsed;
  return (parsed > 0 && parsed < 1.0) ? parsed * 100 : parsed;
}

// Format numbers for display
export function fmtInt(val) {
  return new Intl.NumberFormat('es-AR').format(Math.round(val || 0));
}

export function fmtCurrency(val) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    currencyDisplay: 'symbol',
    maximumFractionDigits: 0
  }).format(val || 0);
}

export function fmtPct(val) {
  return `${(val || 0).toFixed(2)}%`;
}

// Compute Semaphore Status for a metric value
export function getMetricStatus(metricKey, value, thresholds) {
  const conf = thresholds[metricKey];
  if (!conf) return 'ok';
  const val = Number(value) || 0;

  if (conf.invert) {
    // Lower is better (e.g. cancellations, complaints, delays)
    if (val <= conf.ok) return 'ok';
    if (val <= conf.warning) return 'warning';
    return 'danger';
  } else {
    // Higher is better (e.g. availability)
    if (val >= conf.ok) return 'ok';
    if (val >= conf.warning) return 'warning';
    return 'danger';
  }
}

function parseHeaders(headersRow) {
  const norm = (headersRow || []).map(h => String(h || '').toLowerCase().trim());
  const findCol = (predicate) => norm.findIndex(predicate);

  const colCanal = findCol(h => h.includes('canal'));
  const colTienda = findCol(h => h.includes('tienda') || h.includes('sucursal'));
  const colConfirmadas = findCol(h => h.includes('confirmad'));

  // Cancelaciones: Cantidad vs %
  let colCancCant = findCol(h => h.includes('cancel') && !h.includes('%') && (h.includes('órdenes') || h.includes('ordenes') || h.includes('cant') || h.includes('pedidos')));
  let colCancPct = findCol(h => h.includes('cancel') && (h.includes('%') || h.includes('tasa') || h.includes('porcent')));
  if (colCancCant === -1 && colCancPct === -1) {
    colCancCant = findCol(h => h.includes('cancel') && !h.includes('%'));
  }

  const colCancCosto = findCol(h => h.includes('cargo') || (h.includes('rechazo') && h.includes('$')));

  // Reclamos: Cantidad vs %
  let colRecCant = findCol(h => (h.includes('reclam') && !h.includes('%') && !h.includes('$') && (h.includes('cant') || h === 'reclamos' || h.includes('órdenes') || h.includes('pedidos'))));
  let colRecPct = findCol(h => h.includes('reclam') && (h.includes('%') || h.includes('tasa') || h.includes('porcent')));
  if (colRecCant === -1 && colRecPct === -1) {
    colRecCant = findCol(h => h.includes('reclam') && !h.includes('%') && !h.includes('$'));
  }
  const colRecCosto = findCol(h => (h.includes('reclam') && h.includes('$')) || h.includes('$ de reclamos') || h.includes('costo'));

  // Demoras: Cantidad vs %
  let colDemCant = findCol(h => (h.includes('demor') && !h.includes('%') && (h.includes('cant') || h.includes('pedidos') || h === 'demoras')));
  let colDemPct = findCol(h => (h.includes('demor') && h.includes('%')) || h.includes('awt'));
  if (colDemCant === -1 && colDemPct === -1) {
    colDemCant = findCol(h => h.includes('demor') && !h.includes('%'));
  }

  let colDisp = findCol(h => h.includes('disponib'));

  return {
    colCanal: colCanal !== -1 ? colCanal : 0,
    colTienda: colTienda !== -1 ? colTienda : 1,
    colConfirmadas: colConfirmadas !== -1 ? colConfirmadas : 2,
    colCancCant,
    colCancPct,
    colCancCosto,
    colRecCant,
    colRecPct,
    colRecCosto,
    colDemCant,
    colDemPct,
    colDisp
  };
}

// Parse Excel file in the browser
export async function parseUploadedExcel(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const wb = XLSX.read(data, { type: 'array' });
        const results = {};

        wb.SheetNames.forEach((sheetName) => {
          const ws = wb.Sheets[sheetName];
          const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
          if (!rawRows || rawRows.length === 0) return;

          // Find header index
          let headerIdx = -1;
          for (let i = 0; i < Math.min(10, rawRows.length); i++) {
            const rowStr = (rawRows[i] || []).join(' ').toLowerCase();
            if (rowStr.includes('canal') || rowStr.includes('tienda') || rowStr.includes('ordenes')) {
              headerIdx = i;
              break;
            }
          }

          if (headerIdx === -1) return;

          const mapping = parseHeaders(rawRows[headerIdx]);
          const records = [];

          for (let i = headerIdx + 1; i < rawRows.length; i++) {
            const r = rawRows[i];
            if (!r || !r.some((c) => c !== null)) continue;

            const c0 = String(r[mapping.colCanal] || '').trim().toLowerCase();
            const c1 = String(r[mapping.colTienda] || '').trim();
            if (!c1 || c1.toLowerCase().startsWith('total') || c1.toLowerCase().startsWith('promedio') || c0.startsWith('total')) {
              continue;
            }

            let canal = 'PEYA';
            if (c0.includes('peya') || c0.includes('pedidos')) canal = 'PEYA';
            else if (c0.includes('rappi')) canal = 'Rappi';
            else if (c0.includes('mdl') || c0.includes('mercado')) canal = 'Mercado Delivery';

            const store = normalizeStoreName(c1);
            const confirmadas = cleanNum(r[mapping.colConfirmadas]);

            let canc_cant = mapping.colCancCant !== -1 ? cleanNum(r[mapping.colCancCant]) : 0;
            let canc_pct = mapping.colCancPct !== -1 ? cleanPct(r[mapping.colCancPct]) : 0;
            let canc_costo = mapping.colCancCosto !== -1 ? cleanNum(r[mapping.colCancCosto]) : 0;

            let rec_cant = mapping.colRecCant !== -1 ? cleanNum(r[mapping.colRecCant]) : 0;
            let rec_pct = mapping.colRecPct !== -1 ? cleanPct(r[mapping.colRecPct]) : 0;
            let rec_costo = mapping.colRecCosto !== -1 ? cleanNum(r[mapping.colRecCosto]) : 0;

            let dem_cant = mapping.colDemCant !== -1 ? cleanNum(r[mapping.colDemCant]) : 0;
            let dem_pct = mapping.colDemPct !== -1 ? cleanPct(r[mapping.colDemPct]) : 0;
            let disp = mapping.colDisp !== -1 ? cleanPct(r[mapping.colDisp], 100) : 100;

            // Consistency reconciliation:
            // 1. If only % column existed or was mapped, but its value looks like an integer count while count was 0:
            if (canc_cant === 0 && canc_pct > 0) {
              // If canc_pct is integer or >= 1 with confirmadas > 0, check if (canc_pct / confirmadas) makes sense as real count
              if (confirmadas > 0 && canc_pct >= 1 && (canc_pct === Math.round(canc_pct) || canc_pct <= 100)) {
                // If canc_pct === 100 and canc_costo > 0 or confirmadas > 10, it's 1 cancellation that was converted by old logic
                const countCandidate = canc_pct === 100 ? 1 : Math.round(canc_pct);
                canc_cant = countCandidate;
                canc_pct = (countCandidate / confirmadas) * 100;
              }
            } else if (canc_cant > 0 && (canc_pct === 0 || mapping.colCancPct === -1)) {
              canc_pct = confirmadas > 0 ? (canc_cant / confirmadas) * 100 : 0;
            }

            if (rec_cant === 0 && rec_pct > 0) {
              if (confirmadas > 0) {
                const countCandidate = rec_pct === 100 ? 1 : Math.round(rec_pct);
                rec_cant = countCandidate;
                rec_pct = (countCandidate / confirmadas) * 100;
              }
            } else if (rec_cant > 0 && (rec_pct === 0 || mapping.colRecPct === -1)) {
              rec_pct = confirmadas > 0 ? (rec_cant / confirmadas) * 100 : 0;
            }

            if (dem_cant > 0 && (dem_pct === 0 || mapping.colDemPct === -1)) {
              dem_pct = confirmadas > 0 ? (dem_cant / confirmadas) * 100 : 0;
            }

            records.push({
              canal,
              tienda: store,
              confirmadas: Math.round(confirmadas),
              cancelaciones: Math.round(canc_cant),
              cancelacionesPct: Number(canc_pct.toFixed(2)),
              cancelacionesCosto: Number(canc_costo.toFixed(2)),
              reclamos: Math.round(rec_cant),
              reclamosPct: Number(rec_pct.toFixed(2)),
              reclamosCosto: Number(rec_costo.toFixed(2)),
              demoras: Math.round(dem_cant),
              demorasPct: Number(dem_pct.toFixed(2)),
              disponibilidad: Number(disp.toFixed(2))
            });
          }

          if (records.length > 0) {
            const cleanSheetName = sheetName.trim().replace(/\s+/g, ' ');
            const isCierre = cleanSheetName.toLowerCase().includes('cierre') || cleanSheetName.toLowerCase() === 'septiembre';
            results[cleanSheetName] = {
              isCierre,
              records
            };
          }
        });

        resolve(results);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Cleans a review score value (1-5), handling commas, typos like "3,,9", and zeros.
 */
export function cleanReviewScore(v) {
  if (v === null || v === undefined || v === '' || v === '-') return 0;
  if (typeof v === 'number') {
    return isNaN(v) ? 0 : v;
  }
  let s = String(v).replace(/[★*$\s]/g, '').trim();
  if (!s || s === '-') return 0;
  // Collapse accidental repeated commas/dots (e.g. "3,,9" -> "3,9")
  s = s.replace(/,+/g, ',').replace(/\.+/g, '.');
  if (s.includes(',') && !s.includes('.')) {
    s = s.replace(',', '.');
  } else if (s.includes(',') && s.includes('.')) {
    s = s.replace(',', '.');
  }
  const parsed = parseFloat(s);
  return isNaN(parsed) ? 0 : parsed;
}

const MONTH_NAMES_ES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

function inferMonthLabelFromSheetName(sheetName) {
  const clean = String(sheetName || '').trim().replace(/\s+/g, ' ');
  const lower = cleanSearch(clean);
  const foundMonth = MONTH_NAMES_ES.find((m) => lower.includes(m));
  if (!foundMonth) return null;
  const capitalized = foundMonth.charAt(0).toUpperCase() + foundMonth.slice(1);
  const yearMatch = clean.match(/(20\d{2})/);
  const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
  return `${capitalized} ${year}`;
}

/**
 * Parses an Excel file of Reviews & Ratings with format:
 * Sucursal | tepido | google | peya | Rappi | Mercado
 * Supports single or multiple sheets, comma decimals, typos like "3,,9", and skips 0/empty cells.
 */
export async function parseUploadedReviewsExcel(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const wb = XLSX.read(data, { type: 'array' });
        const sheets = [];

        wb.SheetNames.forEach((sheetName) => {
          const ws = wb.Sheets[sheetName];
          const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
          if (!rawRows || rawRows.length === 0) return;

          // Locate header row
          let headerIdx = -1;
          for (let i = 0; i < Math.min(10, rawRows.length); i++) {
            const rowStr = cleanSearch((rawRows[i] || []).join(' '));
            const hasStore = rowStr.includes('sucursal') || rowStr.includes('tienda') || rowStr.includes('local');
            const hasChannel =
              rowStr.includes('tepido') ||
              rowStr.includes('te pido') ||
              rowStr.includes('google') ||
              rowStr.includes('peya') ||
              rowStr.includes('pedidos') ||
              rowStr.includes('rappi') ||
              rowStr.includes('mercado') ||
              rowStr.includes('mdl');
            if (hasStore && hasChannel) {
              headerIdx = i;
              break;
            }
          }

          if (headerIdx === -1) return;

          const headers = (rawRows[headerIdx] || []).map((h) => cleanSearch(String(h || '')));
          const findCol = (pred) => headers.findIndex((h) => h && pred(h));

          const colStore = findCol((h) => h.includes('sucursal') || h.includes('tienda') || h.includes('local'));
          const channelCols = [
            { canal: 'TePido', idx: findCol((h) => h.includes('tepido') || h.includes('te pido')) },
            { canal: 'Google', idx: findCol((h) => h.includes('google')) },
            { canal: 'PEYA', idx: findCol((h) => h.includes('peya') || h.includes('pedidos')) },
            { canal: 'Rappi', idx: findCol((h) => h.includes('rappi')) },
            { canal: 'Mercado Delivery', idx: findCol((h) => h.includes('mercado') || h.includes('mdl')) }
          ].filter((c) => c.idx !== -1);

          if (colStore === -1 || channelCols.length === 0) return;

          const records = [];
          const storeSet = new Set();
          const channelsSet = new Set();

          for (let i = headerIdx + 1; i < rawRows.length; i++) {
            const row = rawRows[i];
            if (!row || !row.some((c) => c !== null && c !== '')) continue;

            const rawStore = String(row[colStore] || '').trim();
            const rawLower = cleanSearch(rawStore);
            if (!rawStore || rawLower.startsWith('total') || rawLower.startsWith('promedio')) {
              continue;
            }

            const tienda = normalizeStoreName(rawStore);
            storeSet.add(tienda);

            channelCols.forEach(({ canal, idx }) => {
              const score = cleanReviewScore(row[idx]);
              if (score > 0 && score <= 5) {
                channelsSet.add(canal);
                records.push({
                  tienda,
                  canal,
                  score: Number(score.toFixed(2)),
                  prevScore: null,
                  count: 0,
                  prevCount: 0
                });
              }
            });
          }

          if (records.length > 0) {
            sheets.push({
              sheetName: sheetName.trim(),
              suggestedMonth: inferMonthLabelFromSheetName(sheetName),
              records,
              storesCount: storeSet.size,
              channelsDetected: Array.from(channelsSet)
            });
          }
        });

        resolve(sheets);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}

const MONTH_REGEX_LIST = [
  { idx: 0, rx: /\b(enero|ene)\b/i },
  { idx: 1, rx: /\b(febrero|feb)\b/i },
  { idx: 2, rx: /\b(marzo|mar)\b/i },
  { idx: 3, rx: /\b(abril|abr)\b/i },
  { idx: 4, rx: /\b(mayo|may)\b/i },
  { idx: 5, rx: /\b(junio|jun)\b/i },
  { idx: 6, rx: /\b(julio|jul)\b/i },
  { idx: 7, rx: /\b(agosto|agos|ago)\b/i },
  { idx: 8, rx: /\b(septiembre|sept|sep)\b/i },
  { idx: 9, rx: /\b(octubre|oct)\b/i },
  { idx: 10, rx: /\b(noviembre|nov)\b/i },
  { idx: 11, rx: /\b(diciembre|dic)\b/i }
];

/**
 * Computes a numeric chronological key for a period label (e.g. "cierre agosto 2026", "5 al 12 de octubre").
 * Ensures chronological sorting from oldest to newest.
 */
export function getPeriodChronoRank(periodName, fallbackOrder = []) {
  const raw = String(periodName || '').trim();
  const clean = cleanSearch(raw);

  // Find all months mentioned; use the last month (end of range, e.g., "28 sep al 4 de octubre")
  let matchedMonth = -1;
  let lastPos = -1;
  MONTH_REGEX_LIST.forEach(({ idx, rx }) => {
    const globalRx = new RegExp(rx.source, 'gi');
    let m;
    while ((m = globalRx.exec(clean)) !== null) {
      if (m.index >= lastPos) {
        lastPos = m.index;
        matchedMonth = idx;
      }
    }
  });

  if (matchedMonth === -1) {
    const idx = fallbackOrder.indexOf(periodName);
    return idx >= 0 ? idx : Number.MAX_SAFE_INTEGER;
  }

  const yearMatch = clean.match(/\b(20\d{2})\b/);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : 2026;

  const isCierre = clean.includes('cierre');
  let day = 32;
  if (!isCierre) {
    // Extract day numbers (1..31), ignoring 4-digit years
    const dayMatches = clean.replace(/\b20\d{2}\b/g, '').match(/\b([1-9]|[12]\d|3[01])\b/g);
    if (dayMatches && dayMatches.length > 0) {
      day = parseInt(dayMatches[dayMatches.length - 1], 10);
    }
  }

  return year * 10000 + (matchedMonth + 1) * 100 + day;
}

export function sortPeriodsChronologically(periods = [], referenceOrder = []) {
  return [...periods].sort((a, b) => {
    const rankA = getPeriodChronoRank(a, referenceOrder);
    const rankB = getPeriodChronoRank(b, referenceOrder);
    if (rankA !== rankB) return rankA - rankB;
    return referenceOrder.indexOf(a) - referenceOrder.indexOf(b);
  });
}

/**
 * Extracts first name and last name initials (e.g. "Damaris Burgos" -> "DB")
 */
export function getInitials(name) {
  if (!name) return '';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

