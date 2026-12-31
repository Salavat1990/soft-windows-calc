/* Калькулятор мягких окон — прототип (v4: заказ из нескольких окон и дверей; цвет окантовки и низ — общие для заказа; смета и состав — один блок на заказ; плёнка считается в м²; обрезки — справочно; печать всех схем на одном листе А5; кнопка «В работу» → «История заказов»: снимок заказа с итогами и схемами; двери: молния 1 по центру или 2 по бокам с расстоянием между ними, люверсы по бокам 10 мм или овальные, цена молнии; порядок изделий: дверь первая, окна по названию и числу; склад комплектующих: приходы, списание по заказам «В работу», остатки; утяжелитель — кант 7 см в ассортименте, общий по цветам; поворотные скобы — по числу овальных люверсов, в цвет окантовки, на складе по 5 цветам) */
'use strict';

const STORE_KEY = 'soft-windows-proto-v4';
const OLD_KEYS = ['soft-windows-proto-v3'];

const TAPE_COLORS = {
  brown:    { label: 'коричневая', hex: '#6B4A2F' },
  graphite: { label: 'графит',      hex: '#4B5563' },
  black:    { label: 'чёрная',      hex: '#1F2937' },
  white:    { label: 'белая',       hex: '#F1F5F9', border: '#CBD5E1' },
  gray:     { label: 'серая',       hex: '#9CA3AF' },
};
// поворотные скобы — те же 5 цветов, что у окантовки (формы для подписей: «скобы коричневые», «скобы графит»)
// ссылка на прототип — печатается в правом верхнем углу листа схем (уточнение 19)
const SITE_HREF = 'http://localhost:8766/%D0%9F%D1%80%D0%BE%D1%82%D0%BE%D1%82%D0%B8%D0%BF/index.html';
const SITE_TEXT = 'http://localhost:8766/Прототип/index.html';
const SKOBA_COLORS = {
  brown: 'коричневые', graphite: 'графит', black: 'чёрные', white: 'белые', gray: 'серые',
};
const skobaColor = k => SKOBA_COLORS[k] || String(k);
// мобильные подписи: на узком экране (≤700 px) показываем короткие варианты слов там, где смысл не теряется
const MOBILE_MQ = window.matchMedia('(max-width: 700px)');
function isMobileUI() { return MOBILE_MQ.matches; }
function MT(full, short) { return isMobileUI() ? short : full; }
function applyShortTexts(root) {
  const mob = isMobileUI();
  (root || document).querySelectorAll('[data-mshort]').forEach(el => {
    if (el.dataset.mfull == null) el.dataset.mfull = el.textContent;
    const t = mob ? el.dataset.mshort : el.dataset.mfull;
    if (el.textContent !== t) el.textContent = t;
  });
}

const DEFAULTS = {
  prices: {
    rolls: [
      { w: 140, price: 365, active: true },
      { w: 180, price: 470, active: true },
      { w: 200, price: 520, active: true },
      { w: 220, price: 575, active: true },
      { w: 240, price: 625, active: true },
    ],
    tape: 65, tapeWastePct: 8,
    round: 1.5, oval: 8, skoba: 18, weight: 120, zipper: 150,
    strap: 25,            // ремешок для подвязки, ₽/шт (себестоимость; 2 шт на изделие, 3 шт при ширине > 2,5 м)
    workPerM2: 250, packaging: 100,
    pricePerM2: 1600, taxPct: 6,
    zipSale: 400,         // доп. услуга «Молния» в цене продажи, ₽/пог.м (сверх цены за м²)
    patch: 250,           // доп. услуга «Заплатка» в цене продажи, ₽/шт (сверх цены за м²)
    strapSale: 100,       // доп. услуга «Ремешки» в цене продажи, ₽/шт (сверх цены за м²; количество ремешков — по изделиям)
    pitch: 40, pocket: 5, overlap: 2,
    // «План продаж» (уточнения 21–22, 24): желаемая прибыль (остаток за месяц) и постоянные расходы за месяц, ₽
    // (реклама 12 000 ₽/мес — по сценарию А из анализа рынка: «реклама/Авито 12 тыс.»; итого постоянных 35 000 ₽/мес)
    planProfit: 20000, rent: 15000, delivery: 5000, ads: 12000, other: 3000,
  },
  order: {
    name: 'Заказ от 25.12.2026',
    date: '2026-12-25',   // дата заказа (ISO), печатается на листе схем
    tape: 'brown',        // цвет окантовки — один на весь заказ
    bottom: 'weight',     // низ по умолчанию для новых изделий: 'weight' — утяжелитель, 'oval' — овальные люверсы
    doorZip: 'single',    // молния по умолчанию для новых дверей: 'single' — 1 по центру, 'double' — 2 по бокам
    doorZipDist: 60,      // расстояние между молниями по умолчанию для новых дверей (см)
    doorSides: 'oval',    // люверсы по бокам по умолчанию: 'oval' — овальные 42×22, 'round' — круглые 10 мм
    patches: 0,           // доп. услуга «Заплатка»: количество штук на заказ (цена — в «Ценах и ставках»)
    // индивидуальные настройки изделия: bottom, sideEyes ('oval'|'round'), у двери — zip ('single'|'double') и zipDist;
    // у окна — skos (окно со скосом) и вторая высота h2 (левая высота — h, правая — h2)
    items: [
      { id: 'w1', name: 'Окно 1', w: 100, h: 200, kind: 'window', bottom: 'weight', sideEyes: 'oval' },
      { id: 'w2', name: 'Окно 2', w: 100, h: 300, kind: 'window', bottom: 'weight', sideEyes: 'oval' },
      { id: 'w3', name: 'Окно 3', w: 140, h: 250, kind: 'window', bottom: 'weight', sideEyes: 'oval' },
    ],
  },
};

// что добавляет кнопка в шапке заказа: окно или дверь
const ADD_KINDS = {
  window: { label: 'Окно',  w: 100, h: 200 },
  door:   { label: 'Дверь', w: 100, h: 210 },
};
let addKind = 'window';
let cutSel = null;           // выбранное окно в блоке «Раскрой плёнки» (id)

let state = loadState();
// окно «Цены и ставки»: пока оно открыто, правки — черновик (сразу пересчитывают главную),
// сохраняются и применяются ко всем разделам только по кнопке «Применить»
let pricesOpen = false;
let pricesDraft = null;
let pricesBase = null;
let planOpen = false;     // окно «План продаж» (уточнение 22)
let planBase = null;      // снимок цен и плана на момент открытия окна (для отката)

/* ---------- storage ---------- */
function uid() { return 'w' + Math.random().toString(36).slice(2, 8); }
const pad2 = n => String(n).padStart(2, '0');
function todayISO() { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function isoFromName(name) {
  const m = /(\d{2})\.(\d{2})\.(\d{4})/.exec(String(name || ''));
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}
function fmtDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  return m ? `${m[3]}.${m[2]}.${m[1]}` : String(iso || '');
}
// чистим старые названия окон: «Окно 1 — беседка» → «Окно 1», «Окно 3 — терраса» → «Окно 3»
function cleanItemName(name) {
  return String(name || '').replace(/\s*[—–-]\s*(?:беседк[а-яё]*|террас[а-яё]*)\s*$/i, '').trim();
}
// порядок изделий в заказе: дверь всегда первая, дальше — по названию с учётом числа в нём («Окно 2» раньше «Окно 10»)
function cmpItemName(a, b) {
  a = String(a || ''); b = String(b || '');
  const c = a.localeCompare(b, 'ru', { numeric: true, sensitivity: 'base' });
  if (c) return c;
  return a < b ? -1 : a > b ? 1 : 0;
}
function sortOrderItems(items) {
  if (!Array.isArray(items)) return items;
  // сортировка стабильная: изделия с одинаковым названием сохраняют прежний порядок
  items.sort((a, b) => {
    const da = a && a.kind === 'door' ? 0 : 1, db = b && b.kind === 'door' ? 0 : 1;
    if (da !== db) return da - db;          // дверь всегда стоит первой
    return cmpItemName(a && a.name, b && b.name);   // окна — по названию и числу в нём
  });
  return items;
}
// следующий свободный номер для нового изделия: «Окно 2» после удаления среднего окна из 1–3
function nextItemNum(kind) {
  const label = ADD_KINDS[kind].label;
  const re = new RegExp('^' + label + '\\s+(\\d+)(?!\\d)', 'i');
  const used = new Set();
  for (const it of state.order.items) {
    if ((it.kind === 'door' ? 'door' : 'window') !== kind) continue;
    const m = re.exec(String(it.name || '').trim());
    if (m) used.add(parseInt(m[1], 10));
  }
  let n = 1;
  while (used.has(n)) n++;
  return n;
}
function clampDim(v, def) {
  let n = Math.round(parseFloat(String(v).replace(',', '.')));
  if (!isFinite(n)) n = def;
  return Math.max(30, Math.min(600, n));
}
function healPrices(p) {
  const d = JSON.parse(JSON.stringify(DEFAULTS.prices));
  if (!p || typeof p !== 'object') return d;
  const out = Object.assign(d, p);
  delete out.scrapReturn;   // старый флаг: обрезки теперь только справочно и в себестоимость не входят
  delete out.planSales;     // уточнение 22: в плане теперь желаемая прибыль (planProfit), а не выручка
  if (!Array.isArray(out.rolls) || !out.rolls.length) out.rolls = d.rolls;
  return out;
}
function normalizeState(s) {
  if (!s || !s.order || !Array.isArray(s.order.items) || !s.order.items.length) return null;
  const first = s.order.items[0] || {};
  const tape = TAPE_COLORS[s.order.tape] ? s.order.tape : (TAPE_COLORS[first.tape] ? first.tape : 'brown');
  const bottom = (s.order.bottom || first.bottom) === 'oval' ? 'oval' : 'weight';
  // настройки по умолчанию для новых изделий и для старых сохранений, где у изделий не было своих настроек
  const doorZip = s.order.doorZip === 'double' ? 'double' : 'single';
  const doorSides = s.order.doorSides === 'round' ? 'round' : 'oval';
  const items = sortOrderItems(s.order.items.slice(0, 60).map(it => {
    const name = (cleanItemName(it.name) || 'Окно').slice(0, 80);
    const kind = it.kind === 'door' || it.kind === 'window' ? it.kind : (/^дверь/i.test(name) ? 'door' : 'window');
    const w = clampDim(it.w, 100), h = clampDim(it.h, 200);
    const skos = kind === 'window' && !!it.skos;      // скос — только у окна (две высоты: слева h, справа h2)
    const item = {
      id: String(it.id || uid()),
      name,
      w,
      h,
      kind,
      skos,
      // индивидуальные настройки: низ — у каждого изделия своё (у старых сохранений — общий низ заказа)
      bottom: it.bottom === 'oval' ? 'oval' : (it.bottom === 'weight' ? 'weight' : bottom),
      // люверсы по бокам: 10 мм или овальные; у окон по умолчанию овальные
      sideEyes: it.sideEyes === 'round' ? 'round' : (it.sideEyes === 'oval' ? 'oval' : (kind === 'door' ? doorSides : 'oval')),
    };
    if (kind === 'door') {
      item.zip = it.zip === 'double' ? 'double' : (it.zip === 'single' ? 'single' : doorZip);
      item.zipDist = clampZipDist(it.zipDist != null ? it.zipDist : s.order.doorZipDist, w);
    }
    if (skos) item.h2 = clampDim(it.h2 != null ? it.h2 : h, h);
    return item;
  }));
  const date = /^\d{4}-\d{2}-\d{2}$/.test(s.order.date || '') ? s.order.date : (isoFromName(s.order.name) || todayISO());
  const doorWs = items.filter(i => i.kind === 'door').map(i => i.w);
  const doorZipDist = clampZipDist(s.order.doorZipDist, doorWs.length ? Math.min.apply(null, doorWs) : 100);
  const patches = Math.max(0, Math.min(999, Math.round(parseFloat(String(s.order.patches)) || 0)));
  return {
    prices: healPrices(s.prices),
    order: { name: String(s.order.name || 'Заказ'), date, tape, bottom, doorZip, doorZipDist, doorSides, patches, items },
  };
}
function loadState() {
  try {
    for (const k of [STORE_KEY, ...OLD_KEYS]) {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const st = normalizeState(JSON.parse(raw));
      if (st) return st;
    }
  } catch (e) { /* ignore */ }
  return JSON.parse(JSON.stringify(DEFAULTS));
}
function saveState() {
  if (pricesOpen || planOpen) return;   // черновики цен и плана сохраняются только кнопкой «Применить»
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

/* ---------- formatting ---------- */
const nf = new Intl.NumberFormat('ru-RU');
const fmt = n => nf.format(Math.round(n));
const n2 = n => n.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const n1 = n => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
const dim = n => { const r = Math.round(n * 10) / 10; return Number.isInteger(r) ? String(r) : n1(r); };   // 300 → «300», 201,33 → «201,3»
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r0 = x => Math.round(x);
function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

/* ---------- core: окно со скосом (две высоты: слева h, справа h2) ---------- */
// скос бывает только у окна; у двери и у обычного окна высота одна
function itemSkos(item) { return !!(item && item.kind !== 'door' && item.skos); }
// подписи размеров: обычное изделие — «100 × 200 см», со скосом — «150 × 120 / 100 см»
function itemSizeText(item) { return itemSkos(item) ? `${item.w} × ${item.h} / ${item.h2} см` : `${item.w} × ${item.h} см`; }
function itemSizeShort(item) { return itemSkos(item) ? `${item.w}×${item.h}/${item.h2}` : `${item.w}×${item.h}`; }
// плёнка вырезается меньше готового изделия: по 2 см с каждой стороны — окантовка без плёнки (уточнение 19)
// окно 200×150 → плёнка 196×146; у окна со скосом — ширина w−4 и высоты h−4 / h2−4
const FILM_EDGE = 2;
function filmDims(item) {
  const skos = itemSkos(item);
  const hR0 = skos ? item.h2 : item.h;
  const hL = item.h - 2 * FILM_EDGE, hR = hR0 - 2 * FILM_EDGE;
  return { w: item.w - 2 * FILM_EDGE, hL, hR, h: Math.max(hL, hR) };
}
// размеры заготовки плёнки строкой: «96×196» (у скоса — прямоугольная заготовка w−4 × hMax−4)
function filmSizeShort(item) { const f = filmDims(item); return `${f.w}×${f.h}`; }

/* ---------- core: крепёж по зонам ---------- */
function pointsOf(item, isWeight, p) {
  const W = item.w, s = p.pitch, d = p.pocket;
  const skos = itemSkos(item);
  const hL = item.h, hR = skos ? item.h2 : item.h, H = Math.max(hL, hR);
  // верхний и нижний ряды идут параллельно: одно число пролётов n = ceil(W / s), шаг = W / n
  // (100 → 4 точки, шаг 33,3 см; 140 → 5, шаг 35; 200 → 6, шаг 40; 210 → 7, шаг 35);
  // у окна со скосом верхние люверсы ложатся на наклонную кромку с тем же шагом по ширине
  const nSpan = Math.max(1, Math.ceil(W / s));
  const nTop = nSpan + 1;
  const topX = Array.from({ length: nTop }, (_, i) => W * i / nSpan);
  const yL = H - hL, yR = H - hR;                 // см от верхней линии габарита до угла окна
  const topY = topX.map(x => yL + (yR - yL) * (W ? x / W : 0));
  const hEffL = hL - (isWeight ? d : 0), hEffR = hR - (isWeight ? d : 0);
  const nSideL = Math.max(2, Math.ceil(hEffL / s)), nSideR = Math.max(2, Math.ceil(hEffR / s));
  const sideYL = Array.from({ length: nSideL }, (_, k) => hEffL * (k + 1) / nSideL);
  const sideYR = Array.from({ length: nSideR }, (_, k) => hEffR * (k + 1) / nSideR);
  const nBot = isWeight ? 0 : nSpan - 1;
  const botX = Array.from({ length: nBot }, (_, j) => W * (j + 1) / nSpan);
  return {
    nTop, topX, topY, nSideL, nSideR, sideYL, sideYR, nBot, botX, pitch: W / nSpan,
    nOval: nSideL + nSideR + nBot, weightM: isWeight ? W / 100 : 0,
    hEff: hEffL, hEffL, hEffR, hL, hR, H, yL, yR, skos,
  };
}
// сколько точек по нижней кромке нужно окну, если низ — люверсы (на одну меньше числа пролётов)
function bottomPointsOf(item, p) {
  return Math.max(0, Math.max(1, Math.ceil(item.w / p.pitch)) - 1);
}
// ремешки для подвязки: 1 шт на каждый метр ширины изделия (100 → 1, 130 → 2, 140 → 2, 210 → 3)
function strapsOf(item) { return item.w > 250 ? 3 : 2; }   // 2 ремешка на изделие; если ширина больше 2,5 м — 3

/* ---------- core: индивидуальные настройки изделия (низ, бока, молния двери) ---------- */
// низ изделия: 'weight' — утяжелитель-кант, 'oval' — овальные люверсы 42×22; у каждого изделия свой
function itemBottom(item, order) {
  if (item && (item.bottom === 'weight' || item.bottom === 'oval')) return item.bottom;
  const o = order || state.order;
  return o.bottom === 'oval' ? 'oval' : 'weight';
}
// люверсы по бокам изделия: true — круглые 10 мм, false — овальные 42×22; у каждого изделия свой выбор
function itemSideRound(item, order) {
  if (item && item.sideEyes === 'round') return true;
  if (item && item.sideEyes === 'oval') return false;
  const o = order || state.order;
  // старые сохранения: у дверей бока брались из общих настроек заказа, у окон всегда были овальные
  return !!(item && item.kind === 'door' && o.doorSides === 'round');
}
// расстояние между молниями при 2 молниях: не меньше 20 см (если дверь позволяет) и не выходит на окантовку 10 см
function zipDistBounds(W) {
  const max = Math.max(10, W - 20);
  return [Math.min(20, max), max];
}
function clampZipDist(v, W) {
  let n = Math.round(parseFloat(String(v).replace(',', '.')));
  if (!isFinite(n)) n = 60;
  const b = zipDistBounds(W);
  return Math.max(b[0], Math.min(b[1], n));
}
function minDoorW(order) {
  const ws = order.items.filter(i => i.kind === 'door').map(i => i.w);
  return ws.length ? Math.min.apply(null, ws) : 100;
}
// у каждой двери своё расстояние; общее (для новых дверей и старых сохранений) ограничиваем самой узкой дверью
function syncDoorZipDist(order) {
  order.doorZipDist = clampZipDist(order.doorZipDist, minDoorW(order));
  for (const it of order.items) {
    if (it.kind === 'door' && it.zipDist != null) it.zipDist = clampZipDist(it.zipDist, it.w);
  }
}
// молния двери: 'single' — 1 по центру, 'double' — 2 по бокам (у каждой двери своя настройка)
function itemZipMode(item, order) {
  if (item && (item.zip === 'single' || item.zip === 'double')) return item.zip;
  const o = order || state.order;
  return o.doorZip === 'double' ? 'double' : 'single';
}
function itemZipDist(item, order) {
  const o = order || state.order;
  const v = item && item.zipDist != null ? item.zipDist : o.doorZipDist;
  return clampZipDist(v, item.w);
}
// координаты молний двери по ширине, см от левого края: 1 — строго по центру, 2 — симметрично по бокам
function zipPositions(item, order) {
  if (!item || item.kind !== 'door') return [];
  const W = item.w;
  if (itemZipMode(item, order) === 'double') {
    const D = itemZipDist(item, order);
    return [(W - D) / 2, (W + D) / 2];
  }
  return [W / 2];
}
function itemZipSummary(item, order) {
  return itemZipMode(item, order) === 'double' ? `2 по бокам, ${dim(itemZipDist(item, order))} см` : '1 по центру';
}
function itemSidesSummary(item, order) {
  return itemSideRound(item, order) ? 'люверсы 10 мм' : 'овальные';
}
// сводка по всем дверям заказа: если у всех одинаково — одна фраза, если по-разному — по каждой двери
function doorsZipSummary(order) {
  const doors = order.items.filter(i => i.kind === 'door');
  if (!doors.length) return '';
  const parts = doors.map(d => itemZipSummary(d, order));
  if (new Set(parts).size === 1) return parts[0];
  return doors.map(d => `${d.name} — ${itemZipSummary(d, order)}`).join('; ');
}
function doorsSidesSummary(order) {
  const doors = order.items.filter(i => i.kind === 'door');
  if (!doors.length) return '';
  const parts = doors.map(d => itemSidesSummary(d, order));
  if (new Set(parts).size === 1) return parts[0];
  return doors.map(d => `${d.name} — ${itemSidesSummary(d, order)}`).join('; ');
}
/* ---------- core: раскрой плёнки ---------- */
function cheapestRollAtLeast(rolls, need) {
  const ok = rolls.filter(r => r.active && r.w >= need - 1e-9).sort((a, b) => a.price - b.price || a.w - b.w);
  return ok[0] || null;
}
function planCut(W, H, p) {
  const rolls = p.rolls, options = [];
  for (const r of rolls) {
    if (!r.active) continue;
    if (r.w >= W) options.push({
      type: 'single', orientation: 'normal', rollW: r.w, price: r.price,
      cutCm: H, cost: H / 100 * r.price, wasteM2: (r.w - W) * H / 10000, seams: 0, strips: [],
    });
    if (r.w >= H) options.push({
      type: 'single', orientation: 'rotated', rollW: r.w, price: r.price,
      cutCm: W, cost: W / 100 * r.price, wasteM2: (r.w - H) * W / 10000, seams: 0, strips: [],
    });
  }
  if (!options.length) {
    // составное окно: сторона total делится на k полос; полоса = stripW по ширине рулона × cutLen по длине отреза
    for (const dir of ['width', 'height']) {
      const total = dir === 'width' ? W : H;
      const stripLen = dir === 'width' ? H : W;          // размер полосы вдоль полотна (вторая сторона окна)
      for (let k = 2; k <= 4; k++) {
        const need = (total + (k - 1) * p.overlap) / k;   // ширина полосы при dir=width, высота полосы при dir=height
        const stripW = dir === 'width' ? need : W;        // что должно поместиться по ширине рулона
        const cutLen = dir === 'width' ? H : need;        // длина отреза на одну полосу
        const r = cheapestRollAtLeast(rolls, stripW);
        if (!r) continue;
        options.push({
          type: 'splice', orientation: dir, rollW: r.w, price: r.price,
          cutCm: cutLen, cost: k * cutLen / 100 * r.price,
          wasteM2: k * (r.w - stripW) * cutLen / 10000,
          seams: (k - 1) * stripLen / 100,
          strips: Array.from({ length: k }, () => need),
        });
      }
    }
  }
  options.sort((a, b) => a.cost - b.cost || a.seams - b.seams || a.wasteM2 - b.wasteM2 || a.rollW - b.rollW);
  return { best: options[0] || null, options: options.slice(0, 5) };
}

/* ---------- core: расчёт окна и заказа ---------- */
function calcItem(item, p) {
  const w = item.w, order = state.order;
  const skos = itemSkos(item);                               // окно со скосом: слева высота h, справа h2
  const hL = item.h, hR = skos ? item.h2 : item.h, hMax = Math.max(hL, hR);
  const isWeight = itemBottom(item, order) === 'weight';     // низ изделия: утяжелитель-кант или овальные люверсы
  const isDoor = item.kind === 'door';
  const sideRound = itemSideRound(item, order);              // бока изделия: круглые люверсы 10 мм вместо овальных
  // площадь трапеции при скосе; периметр — по наклонной верхней кромке; раскрой — из прямоугольной заготовки w × hMax
  const topLen = skos ? Math.hypot(w, hR - hL) : w;
  const area = w * (hL + hR) / 2 / 10000;
  const perimeter = (w + topLen + hL + hR) / 100;
  const tapeLen = perimeter * (1 + p.tapeWastePct / 100);
  const fd = filmDims(item);                                 // вырез плёнки: готовое изделие минус окантовка 2 см с каждой стороны
  const cut = planCut(fd.w, fd.h, p);
  const pts = pointsOf(item, isWeight, p);
  const zips = zipPositions(item, order);                    // молнии двери, см от левого края (у окна — пусто)
  const zipM = zips.length * hL / 100;                       // длина молнии = высота двери × число молний, пог.м
  const doorZipDist = zips.length === 2 ? itemZipDist(item, order) : 0;
  const roundN = pts.nTop + (sideRound ? pts.nSideL + pts.nSideR : 0);
  const ovalN = (sideRound ? 0 : pts.nSideL + pts.nSideR) + pts.nBot;
  const strapN = strapsOf(item);
  const filmQty = cut.best ? (cut.best.type === 'single' ? cut.best.cutCm / 100 : cut.best.strips.length * cut.best.cutCm / 100) : 0;
  return { area, perimeter, tapeLen, cut, pts, filmQty, isDoor, sideRound, isWeight, skos, hL, hR, hMax, zips, zipM, doorZipDist, roundN, ovalN, strapN,
    fw: fd.w, fh: fd.h, fhL: fd.hL, fhR: fd.hR };
}
/* ---------- раскрой заказа: окна компонуются на рулонах, чтобы было меньше обрезков и дешевле ---------- */
// площадь подмножества окон по битовой маске
function subsetArea(S, mask) {
  let a = 0;
  for (let i = 0; i < S.length; i++) if (mask & (1 << i)) a += S[i].area;
  return a;
}
// лучшая полоса рулона для конкретного набора окон members (индексы в S):
// полоса = ряд «полок» вдоль рулона; в полке окна стоят рядом по ширине рулона (с поворотом на 90°, если так выгоднее).
// Критерий: минимальная стоимость плёнки (длина полосы × цена пог.м), при равенстве — меньше обрезков, затем уже рулон.
function bestStripForMembers(members, S, rolls) {
  const m = members.length, FULL = (1 << m) - 1, INF = Infinity;
  let best = null;
  for (const r of rolls) {
    const R = r.w, P = r.price;
    const shelfLen = new Float64Array(FULL + 1).fill(INF);
    const shelfLay = new Array(FULL + 1).fill(null);
    for (let T = 1; T <= FULL; T++) {
      const ms = [];
      for (let j = 0; j < m; j++) if (T & (1 << j)) ms.push(j);
      const cnt = ms.length;
      for (let mask = 0; mask < (1 << cnt); mask++) {
        let sw = 0, ml = 0;
        for (let q = 0; q < cnt; q++) {
          const it = S[members[ms[q]]];
          const rot = !!(mask & (1 << q));
          sw += rot ? it.h : it.w;
          const bl = rot ? it.w : it.h;
          if (bl > ml) ml = bl;
        }
        if (sw > R + 1e-9) continue;
        if (ml < shelfLen[T] - 1e-9) {
          shelfLen[T] = ml;
          shelfLay[T] = ms.map((j, q) => {
            const it = S[members[j]], rot = !!(mask & (1 << q));
            return { m: members[j], rotated: rot, w: rot ? it.h : it.w, h: rot ? it.w : it.h };
          }).sort((a, b) => b.h - a.h);
        }
      }
    }
    const f = new Float64Array(FULL + 1).fill(INF);
    const ch = new Int32Array(FULL + 1);
    f[0] = 0;
    for (let X = 1; X <= FULL; X++) {
      const low = X & -X;
      for (let T = X; T; T = (T - 1) & X) {
        if (!(T & low) || shelfLen[T] === INF || f[X ^ T] === INF) continue;
        const v = shelfLen[T] + f[X ^ T];
        if (v < f[X] - 1e-9) { f[X] = v; ch[X] = T; }
      }
    }
    if (f[FULL] === INF) continue;
    const len = f[FULL], raw = len / 100 * P;
    const area = members.reduce((s, i) => s + S[i].area, 0);
    const wasteM2 = Math.max(0, R * len / 10000 - area);
    const better = !best || raw < best.raw - 1e-8 || (Math.abs(raw - best.raw) <= 1e-8 && (wasteM2 < best.wasteM2 - 1e-8 || (Math.abs(wasteM2 - best.wasteM2) <= 1e-8 && R < best.rollW)));
    if (!better) continue;
    const pieces = [], shelves = [];
    let y = 0, X = FULL;
    while (X) {
      const T = ch[X], lay = shelfLay[T];
      let x = 0;
      for (const pc of lay) { pieces.push({ m: pc.m, x, y, w: pc.w, h: pc.h, rotated: pc.rotated }); x += pc.w; }
      shelves.push({ y, len: shelfLen[T] });
      y += shelfLen[T];
      X ^= T;
    }
    best = { members: members.slice(), pieces, shelves, rollW: R, price: P, lengthCm: len, raw, cost: r0(raw), wasteM2 };
  }
  return best;
}
// раскрой всех окон заказа: N ≤ 10 — точный перебор (какие окна резать вместе и из какого рулона), больше — жадным объединением
function packOrder(S, rolls) {
  const N = S.length;
  if (N <= 10) {
    const FULL = (1 << N) - 1, INF = Infinity;
    const stripBest = new Array(FULL + 1).fill(null);
    for (const r of rolls) {
      const R = r.w, P = r.price;
      const shelfLen = new Float64Array(FULL + 1).fill(INF);
      const shelfLay = new Array(FULL + 1).fill(null);
      for (let T = 1; T <= FULL; T++) {
        const ms = [];
        for (let j = 0; j < N; j++) if (T & (1 << j)) ms.push(j);
        const cnt = ms.length;
        for (let mask = 0; mask < (1 << cnt); mask++) {
          let sw = 0, ml = 0;
          for (let q = 0; q < cnt; q++) {
            const it = S[ms[q]], rot = !!(mask & (1 << q));
            sw += rot ? it.h : it.w;
            const bl = rot ? it.w : it.h;
            if (bl > ml) ml = bl;
          }
          if (sw > R + 1e-9) continue;
          if (ml < shelfLen[T] - 1e-9) {
            shelfLen[T] = ml;
            shelfLay[T] = ms.map((j, q) => {
              const it = S[j], rot = !!(mask & (1 << q));
              return { m: j, rotated: rot, w: rot ? it.h : it.w, h: rot ? it.w : it.h };
            }).sort((a, b) => b.h - a.h);
          }
        }
      }
      const f = new Float64Array(FULL + 1).fill(INF);
      const ch = new Int32Array(FULL + 1);
      f[0] = 0;
      for (let X = 1; X <= FULL; X++) {
        const low = X & -X;
        for (let T = X; T; T = (T - 1) & X) {
          if (!(T & low) || shelfLen[T] === INF || f[X ^ T] === INF) continue;
          const v = shelfLen[T] + f[X ^ T];
          if (v < f[X] - 1e-9) { f[X] = v; ch[X] = T; }
        }
      }
      for (let X = 1; X <= FULL; X++) {
        if (f[X] === INF) continue;
        const len = f[X], raw = len / 100 * P;
        const wasteM2 = Math.max(0, R * len / 10000 - subsetArea(S, X));
        const cur = stripBest[X];
        const better = !cur || raw < cur.raw - 1e-8 || (Math.abs(raw - cur.raw) <= 1e-8 && (wasteM2 < cur.wasteM2 - 1e-8 || (Math.abs(wasteM2 - cur.wasteM2) <= 1e-8 && R < cur.rollW)));
        if (!better) continue;
        const pieces = [], shelves = [];
        let y = 0, Tt = X;
        while (Tt) {
          const T = ch[Tt], lay = shelfLay[T];
          let x = 0;
          for (const pc of lay) { pieces.push({ m: pc.m, x, y, w: pc.w, h: pc.h, rotated: pc.rotated }); x += pc.w; }
          shelves.push({ y, len: shelfLen[T] });
          y += shelfLen[T];
          Tt ^= T;
        }
        stripBest[X] = { pieces, shelves, rollW: R, price: P, lengthCm: len, raw, cost: r0(raw), wasteM2 };
      }
    }
    // разбиение окон на полосы: минимум стоимости, затем обрезков, затем числа полос
    const dpC = new Float64Array(FULL + 1).fill(INF), dpW = new Float64Array(FULL + 1).fill(INF);
    const dpN = new Int32Array(FULL + 1), pick = new Int32Array(FULL + 1);
    dpC[0] = 0; dpW[0] = 0;
    for (let X = 1; X <= FULL; X++) {
      const low = X & -X;
      for (let T = X; T; T = (T - 1) & X) {
        if (!(T & low)) continue;
        const g = stripBest[T];
        if (!g || dpC[X ^ T] === INF) continue;
        const c = g.raw + dpC[X ^ T], w = g.wasteM2 + dpW[X ^ T], cnt = dpN[X ^ T] + 1;
        const better = c < dpC[X] - 1e-8 || (Math.abs(c - dpC[X]) <= 1e-8 && (w < dpW[X] - 1e-8 || (Math.abs(w - dpW[X]) <= 1e-8 && (dpN[X] === 0 || cnt < dpN[X]))));
        if (better) { dpC[X] = c; dpW[X] = w; dpN[X] = cnt; pick[X] = T; }
      }
    }
    const groups = [];
    let X = FULL;
    while (X) {
      const T = pick[X], g = stripBest[T];
      const members = [];
      for (let i = 0; i < N; i++) if (T & (1 << i)) members.push(i);
      groups.push(Object.assign({}, g, { members }));
      X ^= T;
    }
    return groups;
  }
  // много окон: каждое отдельно, затем жадно объединяем полосы, если вместе дешевле
  let groups = [];
  for (let i = 0; i < N; i++) {
    const g = bestStripForMembers([i], S, rolls);
    if (g) groups.push(g);
  }
  let improved = true;
  while (improved) {
    improved = false;
    let bestMerge = null;
    for (let a = 0; a < groups.length; a++) for (let b = a + 1; b < groups.length; b++) {
      const mem = groups[a].members.concat(groups[b].members);
      if (mem.length > 10) continue;
      const g = bestStripForMembers(mem, S, rolls);
      if (!g) continue;
      const gain = groups[a].raw + groups[b].raw - g.raw;
      if (gain > 1e-6 && (!bestMerge || gain > bestMerge.gain + 1e-6)) bestMerge = { a, b, g, gain };
    }
    if (bestMerge) {
      groups = groups.filter((_, i) => i !== bestMerge.a && i !== bestMerge.b);
      groups.push(bestMerge.g);
      improved = true;
    }
  }
  return groups;
}
function cutGroupLabel(g) {
  const names = g.items.map(it => it.name).join(' + ');
  if (g.type === 'splice') return `рулон ${g.rollW} см · ${g.strips.length} полосы по ${n1(g.strips[0])} см (шов ${n1(g.seams)} м) — ${names}`;
  if (g.pieces.length === 1) return `рулон ${g.rollW} см, ${g.pieces[0].rotated ? 'поворот 90°' : 'прямо'} — ${names}`;
  return `рулон ${g.rollW} см, вместе — ${names}`;
}
// раскрой заказа: полосы рулонов (совместный раскрой окон) + составные окна (шов) + экономия против раздельного раскроя
function planOrderCut(rows, p) {
  const rolls = p.rolls.filter(r => r.active).slice().sort((a, b) => a.w - b.w);
  // заготовка плёнки: (w−4) × (hMax−4) — у окна со скосом из прямоугольника вырезается трапеция
  const canSingle = rows.map(({ c }) => rolls.some(r => r.w >= Math.min(c.fw, c.fh) - 1e-9));
  const singleRows = [], extra = [];
  rows.forEach(({ item, c }, k) => {
    if (canSingle[k]) { singleRows.push(k); return; }
    const cut = c.cut && c.cut.best;
    if (!cut) return;
    if (cut.type === 'splice') {
      extra.push({
        type: 'splice', rollW: cut.rollW, price: cut.price, lengthCm: cut.strips.length * cut.cutCm,
        raw: cut.cost, cost: r0(cut.cost), wasteM2: cut.wasteM2, seams: cut.seams, strips: cut.strips.slice(),
        orientation: cut.orientation, idx: [k], items: [item], pieces: [], shelves: [],
        qty: cut.strips.length * cut.cutCm / 100,
        areaM2: cut.rollW * (cut.strips.length * cut.cutCm) / 10000,
      });
    } else {
      extra.push({
        type: 'single', rollW: cut.rollW, price: cut.price, lengthCm: cut.cutCm,
        raw: cut.cost, cost: r0(cut.cost), wasteM2: cut.wasteM2, seams: 0, idx: [k], items: [item],
        pieces: [{ k, x: 0, y: 0, w: cut.orientation === 'normal' ? c.fw : c.fh, h: cut.cutCm, rotated: cut.orientation === 'rotated' }],
        shelves: [{ y: 0, len: cut.cutCm }], qty: cut.cutCm / 100,
        areaM2: cut.rollW * cut.cutCm / 10000,
      });
    }
  });
  let single = [];
  if (singleRows.length) {
    const S = singleRows.map(k => ({ k, w: rows[k].c.fw, h: rows[k].c.fh, area: rows[k].c.fw * rows[k].c.fh / 10000 }));
    single = packOrder(S, rolls).map(g => ({
      type: 'single', rollW: g.rollW, price: g.price, lengthCm: g.lengthCm, raw: g.raw, cost: g.cost,
      wasteM2: g.wasteM2, seams: 0,
      idx: g.members.map(m => S[m].k),
      items: g.members.map(m => rows[S[m].k].item),
      pieces: g.pieces.map(pc => ({ k: S[pc.m].k, m: pc.m, x: pc.x, y: pc.y, w: pc.w, h: pc.h, rotated: pc.rotated })),
      shelves: g.shelves, qty: g.lengthCm / 100,
      areaM2: g.rollW * g.lengthCm / 10000,   // купленная площадь полосы рулона, м² (включая обрезки)
    }));
  }
  const groups = single.concat(extra).sort((a, b) => Math.min.apply(null, a.idx) - Math.min.apply(null, b.idx));
  for (const g of groups) g.label = cutGroupLabel(g);
  const totalQty = Math.round(groups.reduce((s, g) => s + g.lengthCm, 0)) / 100;
  const totalArea = groups.reduce((s, g) => s + g.areaM2, 0);
  const totalCost = groups.reduce((s, g) => s + g.cost, 0);
  const totalWaste = groups.reduce((s, g) => s + g.wasteM2, 0);
  let indCost = 0, indWaste = 0;
  for (const { c } of rows) {
    const b = c.cut && c.cut.best;
    if (!b) continue;
    indCost += r0(b.cost);   // сравниваем округлённые суммы, как в смете
    indWaste += b.wasteM2;
  }
  return {
    groups, totalQty, totalArea, totalCost, totalWaste,
    indCost, indWaste,
    saveC: Math.max(0, indCost - totalCost),
    saveW: Math.max(0, indWaste - totalWaste),
  };
}
let orderCache = { sig: '', o: null };
function calcOrder() {
  const p = state.prices, order = state.order;
  const sig = JSON.stringify(p) + '|' + JSON.stringify(order);
  if (orderCache.o && orderCache.sig === sig) return orderCache.o;
  const rows = order.items.map((item, i) => ({ item, i, c: calcItem(item, p) }));
  const area = rows.reduce((s, r) => s + r.c.area, 0);
  const perimeter = rows.reduce((s, r) => s + r.c.perimeter, 0);
  const tapeLen = rows.reduce((s, r) => s + r.c.tapeLen, 0);
  // раскрой на весь заказ: окна компонуются на рулонах (меньше обрезков и дешевле), остальные — составные окна со швом
  const cut = planOrderCut(rows, p);
  const filmGroups = cut.groups;
  const filmArea = cut.totalArea;   // купленная площадь плёнки, м² (полосы рулонов вместе с обрезками)
  const filmC = cut.totalCost;
  const filmWaste = cut.totalWaste;
  // обрезки: площадь × цена рулона за м² — только справочно, в себестоимость и прибыль не входят
  let scrapRaw = 0;
  for (const g of filmGroups) {
    g.scrapCost = g.wasteM2 * g.price / (g.rollW / 100);
    scrapRaw += g.scrapCost;
  }
  const filmScrapC = r0(scrapRaw);
  // крепёж и комплектующие — по индивидуальным настройкам каждого изделия
  const roundN = rows.reduce((s, r) => s + r.c.roundN, 0);
  const ovalN = rows.reduce((s, r) => s + r.c.ovalN, 0);
  const botN = rows.reduce((s, r) => s + r.c.pts.nBot, 0);   // овальные люверсы по низу (только у изделий с низом-люверсами)
  const weightM = rows.reduce((s, r) => s + (r.c.isWeight ? r.c.pts.weightM : 0), 0);
  const roundTopN = rows.reduce((s, r) => s + r.c.pts.nTop, 0);                              // верх всех изделий — круглые 10 мм
  const sideN = r => r.c.pts.nSideL + r.c.pts.nSideR;                                             // люверсы на двух боках (у скоса — по каждой высоте)
  const roundSideN = rows.reduce((s, r) => s + (r.c.sideRound ? sideN(r) : 0), 0);             // бока с люверсами 10 мм
  const ovalSideN = rows.reduce((s, r) => s + (!r.c.sideRound ? sideN(r) : 0), 0);              // бока с овальными люверсами
  const weightItems = rows.filter(r => r.c.isWeight).length;
  const ovalItems = rows.length - weightItems;
  const allWeight = rows.length > 0 && weightItems === rows.length;
  const allOval = rows.length > 0 && weightItems === 0;
  const zipM = rows.reduce((s, r) => s + r.c.zipM, 0);       // молнии дверей, пог.м
  const zipN = rows.reduce((s, r) => s + (r.c.zips ? r.c.zips.length : 0), 0);
  const strapN = rows.reduce((s, r) => s + r.c.strapN, 0);    // ремешки для подвязки — 2 шт на изделие, 3 шт при ширине > 2,5 м
  const skobaN = ovalN;                                      // поворотные скобы — по числу овальных люверсов (в цвет окантовки)
  const tapeC = r0(tapeLen * p.tape);
  const roundC = r0(roundN * p.round);
  const ovalC = r0(ovalN * p.oval);
  const skobaC = r0(skobaN * p.skoba);
  const weightC = r0(weightM * p.weight);
  const zipC = r0(zipM * p.zipper);
  const strapC = r0(strapN * p.strap);
  const materials = filmC + tapeC + roundC + ovalC + skobaC + weightC + zipC + strapC;
  const work = r0(area * p.workPerM2);
  const packaging = p.packaging;
  const cost = materials + work + packaging;
  // цена продажи = площадь × цена за м² + доп. услуги сверх неё: молния (по метрам молний дверей), заплатки (по количеству), ремешки (по изделиям)
  const saleBase = r0(area * p.pricePerM2);
  const zipSaleC = r0(zipM * p.zipSale);
  const patchN = Math.max(0, Math.min(999, Math.round(+order.patches || 0)));
  const patchC = r0(patchN * p.patch);
  const strapSaleC = r0(strapN * p.strapSale);
  const extrasC = zipSaleC + patchC + strapSaleC;
  const revenue = saleBase + extrasC;
  const tax = r0(revenue * p.taxPct / 100);
  const profit = revenue - cost - tax;
  const res = {
    rows, isWeight: allWeight, allWeight, allOval, weightItems, ovalItems, area, perimeter, tapeLen,
    filmGroups, filmArea, filmQty: filmArea, filmC, filmWaste,
    filmScrapC, filmScrapRaw: scrapRaw, filmSaveC: cut.saveC, filmSaveW: cut.saveW,
    tapeC, roundN, roundC, ovalN, ovalC, skobaN, skobaC, botN, weightM, weightC, zipM, zipN, zipC, strapN, strapC,
    roundTopN, roundSideN, ovalSideN,
    saleBase, zipSaleC, patchN, patchC, strapSaleN: strapN, strapSaleC, extrasC,
    hasDoor: rows.some(r => r.c.isDoor), hasWin: rows.some(r => !r.c.isDoor),
    materials, work, packaging, cost, revenue, tax, profit,
    margin: revenue ? profit / revenue * 100 : 0,
    breakeven: cost / (1 - p.taxPct / 100),
  };
  orderCache = { sig, o: res };
  return res;
}

/* ---------- SVG: схема окна ---------- */
const SVG_CFG = {
  card:  { VW: 340, VH: 310, ML: 44, MR: 12, MT: 14, MB: 40, fs: 11, tMin: 4, tMax: 10, rTop: 3.4, rx: 4.0, ry: 6.2, seamW: 1.4, dash: '4 3', barH: 8, barIn: 3, hiIn: 9, hiW: 1.2, dimW: 1.1, tick: 4, dimGap: 17, dimPad: 14, leftGap: 18, leftText: 7, pocketW: 1.2, pocketDash: '4 3', topR: 3,
          zipW: 2.2, zipTooth: 1, zipDash: '2 2.4', runW: 5.4, runH: 7.2, zipDimGap: 17, zipTick: 3, zipFs: 9.3 },
  print: { VW: 260, VH: 380, ML: 50, MR: 12, MT: 12, MB: 54, fs: 17, tMin: 7, tMax: 15, rTop: 5.6, rx: 6.6, ry: 10.2, seamW: 2.2, dash: '7 5', barH: 14, barIn: 5, hiIn: 12, hiW: 2.2, dimW: 1.8, tick: 5, dimGap: 20, dimPad: 26, leftGap: 28, leftText: 12, pocketW: 1.9, pocketDash: '7 5', topR: 5,
          zipW: 3.4, zipTooth: 1.5, zipDash: '3 3.4', runW: 8.2, runH: 11, zipDimGap: 25, zipTick: 4.5, zipFs: 13.5 },
};
function schemeSVG(item, c, mode) {
  const W = item.w, p = state.prices, pts = c.pts;
  const skos = itemSkos(item);                               // окно со скосом: трапеция с двумя высотами
  const hL = item.h, hR = skos ? item.h2 : item.h, H = Math.max(hL, hR);
  const col = TAPE_COLORS[state.order.tape] || TAPE_COLORS.brown;
  const isWeight = c.isWeight !== undefined ? c.isWeight : itemBottom(item, state.order) === 'weight';
  const isDoor = item.kind === 'door';
  const sideRound = c.sideRound !== undefined ? c.sideRound : itemSideRound(item, state.order);
  const q = SVG_CFG[mode] || SVG_CFG.card;
  const VW = q.VW, VH = q.VH, ML = q.ML, MT = q.MT, MB = q.MB;
  // у окна со скосом справа нужно место для размерной линии второй высоты
  const extraR = skos ? q.dimGap * 0.8 + q.tick + q.leftText + q.fs * 0.5 + 1 : 0;
  const MR = q.MR + extraR;
  const sc = Math.min((VW - ML - MR) / W, (VH - MT - MB) / H);
  const pw = W * sc, ph = H * sc;
  const ox = ML + (VW - ML - MR - pw) / 2, oy = MT + (VH - MT - MB - ph) / 2;
  const X = cm => ox + cm * sc, Y = cm => oy + cm * sc;
  const t = Math.max(q.tMin, Math.min(q.tMax, Math.min(pw, ph) * 0.07));
  const fs = q.fs, rTop = q.rTop, rx = q.rx, ry = q.ry;
  const f1 = v => v.toFixed(1);
  const yL = pts.yL != null ? pts.yL : 0;                    // см от верха габарита до левого/правого верхнего угла
  const yR = pts.yR != null ? pts.yR : 0;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="${mode === 'print' ? 'xMidYMin meet' : 'xMidYMid meet'}" role="img" aria-label="Схема ${isDoor ? 'двери' : 'окна'} ${W} на ${skos ? `${hL}/${hR}` : H} см${skos ? ' со скосом' : ''}">`);
  // окантовка + плёнка; у окна со скосом — трапеция (верхняя кромка наклонная), у остальных — прямоугольник
  if (!skos) {
    out.push(`<rect x="${f1(ox)}" y="${f1(oy)}" width="${f1(pw)}" height="${f1(ph)}" rx="${Math.max(3, t * 0.7).toFixed(1)}" fill="${col.hex}" stroke="${col.border || 'rgba(15,23,42,.3)'}" stroke-width="1"/>`);
    out.push(`<rect x="${f1(ox + t)}" y="${f1(oy + t)}" width="${f1(pw - 2 * t)}" height="${f1(ph - 2 * t)}" fill="#CFEFFF" stroke="rgba(15,118,110,.22)" stroke-width="1"/>`);
  } else {
    const ay = Y(yL), by = Y(yR), slope = (by - ay) / pw;
    const tTop = t * Math.hypot(1, slope);   // вертикальный сдвиг внутренней кромки при отступе t по нормали
    const outer = [`${f1(ox)},${f1(ay)}`, `${f1(ox + pw)},${f1(by)}`, `${f1(ox + pw)},${f1(oy + ph)}`, `${f1(ox)},${f1(oy + ph)}`].join(' ');
    const inner = [`${f1(ox + t)},${f1(ay + tTop + t * slope)}`, `${f1(ox + pw - t)},${f1(ay + tTop + (pw - t) * slope)}`, `${f1(ox + pw - t)},${f1(oy + ph - t)}`, `${f1(ox + t)},${f1(oy + ph - t)}`].join(' ');
    out.push(`<polygon points="${outer}" fill="${col.hex}" stroke="${col.border || 'rgba(15,23,42,.3)'}" stroke-width="1" stroke-linejoin="round"/>`);
    out.push(`<polygon points="${inner}" fill="#CFEFFF" stroke="rgba(15,118,110,.22)" stroke-width="1" stroke-linejoin="round"/>`);
  }
  // верхняя граница плёнки (внутри окантовки) на расстоянии x от левого края — для швов и молний
  const slopePx = (Y(yR) - Y(yL)) / pw;
  const tTopPx = t * Math.hypot(1, slopePx);
  const innerTop = x => Y(yL) + tTopPx + slopePx * (x - ox - t);
  // сварной шов
  if (c.cut && c.cut.best && c.cut.best.type === 'splice') {
    const k = c.cut.best.strips.length;
    for (let s = 1; s < k; s++) {
      if (c.cut.best.orientation === 'width') {
        const x = ox + t + (pw - 2 * t) * s / k;
        out.push(`<line x1="${x.toFixed(1)}" y1="${innerTop(x).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(oy + ph - t).toFixed(1)}" stroke="#EF4444" stroke-width="${q.seamW}" stroke-dasharray="${q.dash}"/>`);
      } else {
        const y = oy + t + (ph - 2 * t) * s / k;
        out.push(`<line x1="${(ox + t).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(ox + pw - t).toFixed(1)}" y2="${y.toFixed(1)}" stroke="#EF4444" stroke-width="${q.seamW}" stroke-dasharray="${q.dash}"/>`);
      }
    }
  }
  // утяжелитель (кант 7 см в ассортименте): линия кармана + скруглённая полоса-кант
  if (isWeight) {
    const py = Y(H - p.pocket);
    out.push(`<line x1="${(ox + t).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(ox + pw - t).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#64748B" stroke-width="${q.pocketW}" stroke-dasharray="${q.pocketDash}" opacity=".8"/>`);
    const bh = q.barH;
    out.push(`<rect x="${(ox + q.barIn).toFixed(1)}" y="${(oy + ph - bh / 2).toFixed(1)}" width="${(pw - 2 * q.barIn).toFixed(1)}" height="${bh}" rx="${bh / 2}" fill="#334155"/>`);
    out.push(`<line x1="${(ox + q.hiIn).toFixed(1)}" y1="${(oy + ph - bh * 0.12).toFixed(1)}" x2="${(ox + pw - q.hiIn).toFixed(1)}" y2="${(oy + ph - bh * 0.12).toFixed(1)}" stroke="#94A3B8" stroke-width="${q.hiW}" stroke-linecap="round" opacity=".7"/>`);
  }
  // круглые люверсы 10 мм: верх всех изделий + бока, если выбраны 10 мм
  const round = (cx, cy) => {
    out.push(`<circle class="pin-round" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rTop}" fill="#0F766E"/>`);
    out.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rTop * 0.42).toFixed(2)}" fill="#E6F4F1"/>`);
  };
  // овальные люверсы 42×22
  const oval = (cx, cy) => {
    out.push(`<ellipse class="pin-oval" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx}" ry="${ry}" fill="#1F2937"/>`);
    out.push(`<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(rx * 0.42).toFixed(2)}" ry="${(ry * 0.42).toFixed(2)}" fill="#E2E8F0"/>`);
  };
  // верх: у скоса люверсы идут по наклонной кромке (высота точки — topY)
  for (let k = 0; k < pts.topX.length; k++) round(X(pts.topX[k]), Y(pts.topY ? pts.topY[k] : 0));
  // бока: у окон — овальные или круглые 10 мм (выбор в карточке), у скоса — по каждой высоте своё число точек
  for (const dy of pts.sideYL) {
    const y = yL + dy;
    if (sideRound) round(X(0), Y(y)); else oval(X(0), Y(y));
  }
  for (const dy of pts.sideYR) {
    const y = yR + dy;
    if (sideRound) round(X(W), Y(y)); else oval(X(W), Y(y));
  }
  // низ: овальные люверсы (если низ не утяжелитель)
  if (!isWeight) for (const x of pts.botX) oval(X(x), Y(H));
  // молния двери: 1 строго по центру или 2 симметрично по бокам; при 2 молниях — размер между ними
  if (isDoor) {
    const zxs = c.zips || zipPositions(item, state.order);
    const yT = oy + t, yB = oy + ph - t;
    for (const zx of zxs) {
      const cx = X(zx).toFixed(1);
      out.push(`<line class="zip-line" x1="${cx}" y1="${yT.toFixed(1)}" x2="${cx}" y2="${yB.toFixed(1)}" stroke="#334155" stroke-width="${q.zipW}" stroke-linecap="round"/>`);
      out.push(`<line class="zip-teeth" x1="${cx}" y1="${yT.toFixed(1)}" x2="${cx}" y2="${yB.toFixed(1)}" stroke="#F8FAFC" stroke-width="${q.zipTooth}" stroke-dasharray="${q.zipDash}"/>`);
      out.push(`<rect class="zip-runner" x="${(X(zx) - q.runW / 2).toFixed(1)}" y="${(yT - q.runH * 0.25).toFixed(1)}" width="${q.runW}" height="${q.runH}" rx="${(q.runW * 0.34).toFixed(1)}" fill="#B45309" stroke="#FFFFFF" stroke-width="${(q.zipTooth * 0.75).toFixed(1)}"/>`);
    }
    if (zxs.length === 2) {
      const yD = yT + q.zipDimGap, zc = '#B45309';
      const x1 = X(zxs[0]), x2 = X(zxs[1]);
      out.push(`<line class="zip-dim" x1="${x1.toFixed(1)}" y1="${yD.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${yD.toFixed(1)}" stroke="${zc}" stroke-width="${q.dimW}"/>`);
      out.push(`<line x1="${x1.toFixed(1)}" y1="${(yD - q.zipTick).toFixed(1)}" x2="${x1.toFixed(1)}" y2="${(yD + q.zipTick).toFixed(1)}" stroke="${zc}" stroke-width="${q.dimW}"/>`);
      out.push(`<line x1="${x2.toFixed(1)}" y1="${(yD - q.zipTick).toFixed(1)}" x2="${x2.toFixed(1)}" y2="${(yD + q.zipTick).toFixed(1)}" stroke="${zc}" stroke-width="${q.dimW}"/>`);
      out.push(`<text class="zip-dim-label" x="${((x1 + x2) / 2).toFixed(1)}" y="${(yD + q.zipFs + 2).toFixed(1)}" text-anchor="middle" font-size="${q.zipFs}" font-weight="700" fill="${zc}" stroke="#FFFFFF" stroke-width="3" paint-order="stroke">${dim(c.doorZipDist || itemZipDist(item, state.order))} см</text>`);
    }
  }
  // размерные линии показывают размер плёнки (готовое изделие минус окантовка 2 см с каждой стороны):
  // окно 200×150 → плёнка 196×146; у окна со скосом — ширина и обе высоты плёнки (уточнение 19)
  const fd = filmDims(item);
  const dc = '#64748B', dt = '#334155';
  const filmL = ox + t, filmR = ox + pw - t, filmB = oy + ph - t;
  // верх плёнки слева/справа: у прямоугольника — oy + t; у скоса — точки внутреннего полигона
  let filmTL, filmTR;
  if (!skos) { filmTL = oy + t; filmTR = oy + t; }
  else {
    const ay = Y(yL), by = Y(yR), slope = (by - ay) / pw;
    const tTop = t * Math.hypot(1, slope);
    filmTL = ay + tTop + t * slope;
    filmTR = ay + tTop + (pw - t) * slope;
  }
  // ширина плёнки — снизу
  const yb = oy + ph + q.dimGap;
  out.push(`<line x1="${filmL.toFixed(1)}" y1="${yb.toFixed(1)}" x2="${filmR.toFixed(1)}" y2="${yb.toFixed(1)}" stroke="${dc}" stroke-width="${q.dimW}"/>`);
  out.push(`<line x1="${filmL.toFixed(1)}" y1="${(yb - q.tick).toFixed(1)}" x2="${filmL.toFixed(1)}" y2="${(yb + q.tick).toFixed(1)}" stroke="${dc}" stroke-width="${q.dimW}"/>`);
  out.push(`<line x1="${filmR.toFixed(1)}" y1="${(yb - q.tick).toFixed(1)}" x2="${filmR.toFixed(1)}" y2="${(yb + q.tick).toFixed(1)}" stroke="${dc}" stroke-width="${q.dimW}"/>`);
  out.push(`<text data-dim="w" x="${((filmL + filmR) / 2).toFixed(1)}" y="${(yb + q.dimPad).toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${dt}">${fd.w} см</text>`);
  // высота плёнки слева (у скоса — левая высота hL − 4)
  const xl = ox - q.leftGap;
  out.push(`<line x1="${xl.toFixed(1)}" y1="${filmTL.toFixed(1)}" x2="${xl.toFixed(1)}" y2="${filmB.toFixed(1)}" stroke="${dc}" stroke-width="${q.dimW}"/>`);
  out.push(`<line x1="${(xl - q.tick).toFixed(1)}" y1="${filmTL.toFixed(1)}" x2="${(xl + q.tick).toFixed(1)}" y2="${filmTL.toFixed(1)}" stroke="${dc}" stroke-width="${q.dimW}"/>`);
  out.push(`<line x1="${(xl - q.tick).toFixed(1)}" y1="${filmB.toFixed(1)}" x2="${(xl + q.tick).toFixed(1)}" y2="${filmB.toFixed(1)}" stroke="${dc}" stroke-width="${q.dimW}"/>`);
  const tx = xl - q.leftText, ty = (filmTL + filmB) / 2;
  out.push(`<text data-dim="h-left" x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${dt}" transform="rotate(-90 ${tx.toFixed(1)} ${ty.toFixed(1)})">${fd.hL} см</text>`);
  // вторая высота плёнки справа — только у окна со скосом
  if (skos) {
    const xr = ox + pw + q.dimGap * 0.8;
    out.push(`<line data-dim="h-right-line" x1="${xr.toFixed(1)}" y1="${filmTR.toFixed(1)}" x2="${xr.toFixed(1)}" y2="${filmB.toFixed(1)}" stroke="${dc}" stroke-width="${q.dimW}"/>`);
    out.push(`<line x1="${(xr - q.tick).toFixed(1)}" y1="${filmTR.toFixed(1)}" x2="${(xr + q.tick).toFixed(1)}" y2="${filmTR.toFixed(1)}" stroke="${dc}" stroke-width="${q.dimW}"/>`);
    out.push(`<line x1="${(xr - q.tick).toFixed(1)}" y1="${filmB.toFixed(1)}" x2="${(xr + q.tick).toFixed(1)}" y2="${filmB.toFixed(1)}" stroke="${dc}" stroke-width="${q.dimW}"/>`);
    const txr = xr + q.leftText, tyr = (filmTR + filmB) / 2;
    out.push(`<text data-dim="h-right" x="${txr.toFixed(1)}" y="${tyr.toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${dt}" transform="rotate(-90 ${txr.toFixed(1)} ${tyr.toFixed(1)})">${fd.hR} см</text>`);
  }
  out.push('</svg>');
  return out.join('');
}

/* ---------- рендер: левая колонка ---------- */
function swatchesHTML() {
  return Object.entries(TAPE_COLORS).map(([key, v]) =>
    `<button type="button" class="sw${state.order.tape === key ? ' on' : ''}" style="background:${v.hex}" title="${v.label}" aria-label="${v.label}" onclick="setOrder('tape','${key}')"></button>`
  ).join('');
}
function renderOrderHead() {
  document.getElementById('orderName').value = state.order.name;
  document.getElementById('orderDate').value = state.order.date || todayISO();
  document.querySelectorAll('#addKind button').forEach(b => b.classList.toggle('on', b.dataset.kind === addKind));
  document.getElementById('addItemBtn').textContent = `+ ${ADD_KINDS[addKind].label}`;
}
// «Условия заказа»: окантовка — общая; низ и настройки дверей — общие переключатели «сразу всем»,
// а индивидуальные настройки каждого изделия — в его карточке в блоке «Окна заказа»
function renderOrderOpts() {
  const p = state.prices, order = state.order, items = order.items;
  const weightTotal = items.reduce((s, it) => s + (itemBottom(it) === 'weight' ? it.w / 100 : 0), 0);
  const botTotal = items.reduce((s, it) => s + (itemBottom(it) === 'oval' ? bottomPointsOf(it, p) : 0), 0);
  const allW = items.length > 0 && items.every(it => itemBottom(it) === 'weight');
  const allO = items.length > 0 && items.every(it => itemBottom(it) === 'oval');
  const doors = items.filter(it => it.kind === 'door');
  const zipD = doors.length ? doors.every(it => itemZipMode(it) === 'double') : order.doorZip === 'double';
  const anyZipD = doors.length ? doors.some(it => itemZipMode(it) === 'double') : order.doorZip === 'double';
  const sidesRound = doors.length ? doors.every(it => itemSideRound(it)) : order.doorSides === 'round';
  const sidesOval = doors.length ? doors.every(it => !itemSideRound(it)) : order.doorSides !== 'round';
  const zd = zipDistBounds(minDoorW(order));
  const dd = doors.filter(it => itemZipMode(it) === 'double');
  const bulkDist = dd.length ? itemZipDist(dd[0]) : clampZipDist(order.doorZipDist, minDoorW(order));
  document.getElementById('orderOpts').innerHTML = `
    <h2>Условия заказа</h2>
    <div class="row" style="margin-bottom:9px">
      <span class="lbl">Окантовка</span>
      <div class="swatches">${swatchesHTML()}</div>
    </div>
    <div class="row">
      <span class="lbl">Низ всем</span>
      <div class="seg">
        <button type="button" class="${allW ? 'on' : ''}" onclick="setOrder('bottom','weight')" title="Утяжелитель — кант 7 см в ассортименте, общий по цветам (в кармане 5 см) — поставить всем изделиям заказа">Утяжелитель · ${n1(weightTotal)} м</button>
        <button type="button" class="${allO ? 'on' : ''}" onclick="setOrder('bottom','oval')" title="Овальные люверсы 42×22 по нижней кромке — всего ${botTotal} шт на заказ; поставить всем изделиям">Люверсы · ${botTotal} шт</button>
      </div>
    </div>
    <div class="row" style="margin-top:8px">
      <span class="lbl">Заплатки</span>
      <div class="inp zip-inp"><input type="number" min="0" max="999" step="1" value="${order.patches || 0}" aria-label="Заплатки — количество, шт" title="Доп. услуга «Заплатка» — количество штук на заказ" onchange="setOrder('patches',this.value)"><span class="u">шт</span></div>
    </div>
    <div class="door-opts">
      <div class="opts-sub">Дверь</div>
      <div class="row" style="margin-bottom:8px">
        <span class="lbl">Молния</span>
        <div class="seg">
          <button type="button" class="${!zipD ? 'on' : ''}" onclick="setDoorOpt('doorZip','single')" title="Одна молния строго по центру двери — всем дверям заказа">1 по центру</button>
          <button type="button" class="${zipD ? 'on' : ''}" onclick="setDoorOpt('doorZip','double')" title="Две молнии симметрично по бокам — всем дверям заказа">2 по бокам</button>
        </div>
      </div>
      ${anyZipD ? `<div class="row" style="margin-bottom:8px">
        <span class="lbl" data-mshort="Между молн.">Между молниями</span>
        <div class="inp zip-inp"><input type="number" min="${zd[0]}" max="${zd[1]}" step="5" value="${bulkDist}" aria-label="Расстояние между молниями, см" onchange="setDoorOpt('doorZipDist',this.value)"><span class="u">см</span></div>
      </div>` : ''}
      <div class="row">
        <span class="lbl">Бока</span>
        <div class="seg">
          <button type="button" class="${sidesRound ? 'on' : ''}" onclick="setDoorOpt('doorSides','round')" title="Круглые люверсы 10 мм по боковым кромкам двери — всем дверям заказа">10 мм</button>
          <button type="button" class="${sidesOval ? 'on' : ''}" onclick="setDoorOpt('doorSides','oval')" title="Овальные люверсы 42×22 по боковым кромкам двери — всем дверям заказа">Овальные</button>
        </div>
      </div>
    </div>`;
  applyShortTexts(document.getElementById('orderOpts'));
}
// карточки изделий: клик по карточке выбирает её (подсветка + схема + раскрой), здесь же — индивидуальные настройки
function renderItems() {
  const selId = cutSel;
  document.getElementById('itemsCount').textContent = `— ${state.order.items.length} шт`;
  document.getElementById('items').innerHTML = state.order.items.map((item, i) => {
    const id = item.id, sel = id === selId;
    const isW = itemBottom(item) === 'weight';
    const sideRound = itemSideRound(item);
    const isDoor = item.kind === 'door';
    const skos = itemSkos(item);            // окно со скосом — трапеция с двумя высотами (слева h, справа h2)
    const zipD = isDoor && itemZipMode(item) === 'double';
    const zd = zipDistBounds(item.w);
    return `
    <div class="win${sel ? ' sel' : ''}" data-id="${id}" data-kind="${isDoor ? 'door' : 'window'}" onclick="if(!event.target.closest('input,button,label')) selectItem('${id}')">
      <div class="win-head">
        <span class="win-idx">${i + 1}</span>
        <input type="text" value="${esc(item.name)}" aria-label="Название окна или двери" onchange="setItem('${id}','name',this.value)">
        <button type="button" class="btn sm ghost" title="Дублировать" onclick="dupItem('${id}')">⧉</button>
        <button type="button" class="btn sm ghost danger" title="Удалить" onclick="delItem('${id}')"${state.order.items.length <= 1 ? ' disabled' : ''}>✕</button>
      </div>
      <div class="win-body">
        <div class="dims${skos ? ' three' : ''}">
          <div class="fld"><label>Ширина</label><div class="inp"><input type="number" min="30" max="600" step="5" value="${item.w}" onchange="setItem('${id}','w',this.value)"><span class="u">см</span></div></div>
          <div class="fld"><label>${skos ? MT('Высота слева', 'Выс. слева') : 'Высота'}</label><div class="inp"><input type="number" min="30" max="600" step="5" value="${item.h}" onchange="setItem('${id}','h',this.value)"><span class="u">см</span></div></div>
          ${skos ? `<div class="fld"><label>${MT('Высота справа', 'Выс. справа')}</label><div class="inp"><input type="number" min="30" max="600" step="5" value="${item.h2}" onchange="setItem('${id}','h2',this.value)"><span class="u">см</span></div></div>` : ''}
        </div>
        <div class="item-opts">
          ${!isDoor ? `<div class="row">
            <span class="lbl">Скос</span>
            <div class="seg">
              <button type="button" class="${!skos ? 'on' : ''}" onclick="setItemOpt('${id}','skos',false)" title="Обычное окно — одна высота">Нет</button>
              <button type="button" class="${skos ? 'on' : ''}" onclick="setItemOpt('${id}','skos',true)" title="Окно со скосом — трапеция с двумя высотами: слева и справа">Есть</button>
            </div>
          </div>` : ''}
          <div class="row">
            <span class="lbl">Низ</span>
            <div class="seg">
              <button type="button" class="${isW ? 'on' : ''}" onclick="setItemOpt('${id}','bottom','weight')" title="Утяжелитель — кант 7 см в ассортименте (в кармане 5 см) — только у этого изделия">Утяжелитель</button>
              <button type="button" class="${!isW ? 'on' : ''}" onclick="setItemOpt('${id}','bottom','oval')" title="Овальные люверсы 42×22 по нижней кромке — только у этого изделия">Люверсы 42×22</button>
            </div>
          </div>
          ${isDoor ? `<div class="row">
            <span class="lbl">Молния</span>
            <div class="seg">
              <button type="button" class="${!zipD ? 'on' : ''}" onclick="setItemOpt('${id}','zip','single')" title="Одна молния строго по центру этой двери">1 по центру</button>
              <button type="button" class="${zipD ? 'on' : ''}" onclick="setItemOpt('${id}','zip','double')" title="Две молнии симметрично по бокам этой двери">2 по бокам</button>
            </div>
            ${zipD ? `<div class="inp zip-inp"><input type="number" min="${zd[0]}" max="${zd[1]}" step="5" value="${itemZipDist(item)}" aria-label="Расстояние между молниями этой двери, см" onchange="setItemOpt('${id}','zipDist',this.value)"><span class="u">см</span></div>` : ''}
          </div>` : ''}
          <div class="row">
            <span class="lbl">Бока</span>
            <div class="seg">
              <button type="button" class="${sideRound ? 'on' : ''}" onclick="setItemOpt('${id}','sideEyes','round')" title="Круглые люверсы 10 мм по боковым кромкам этого изделия">10 мм</button>
              <button type="button" class="${!sideRound ? 'on' : ''}" onclick="setItemOpt('${id}','sideEyes','oval')" title="Овальные люверсы 42×22 по боковым кромкам этого изделия">Овальные</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  }).join('');
}

/* ---------- рендер: цены и ставки (окно «Цены и ставки») ---------- */
// точечное обновление подсказок и пометок в окне цен без перерисовки полей —
// чтобы ввод в поле не терял фокус, пока заказ на главной пересчитывается
function syncPricesUI() {
  const p = state.prices;
  for (const r of p.rolls) {
    const row = document.querySelector(`#prices tr[data-roll="${r.w}"]`);
    if (row) row.classList.toggle('off', !r.active);
    const hint = document.querySelector(`#prices [data-roll-hint="${r.w}"]`);
    if (hint) hint.textContent = `= ${n1(r.price)} ₽/пог.м`;
  }
  syncPricesHead();
}
// признак «есть неприменённые изменения» и подпись в шапке окна цен
function pricesDirty() {
  if (!pricesBase) return false;
  return JSON.stringify(state.prices) !== JSON.stringify(pricesBase);
}
function syncPricesHead() {
  const cnt = document.getElementById('pricesCount');
  if (cnt) {
    const dirty = pricesOpen && pricesDirty();
    cnt.textContent = dirty
      ? MT('есть неприменённые изменения — нажмите «Применить»', 'не применено — нажмите «Применить»')
      : '';
    cnt.classList.toggle('dirty', dirty);
  }
  const btn = document.getElementById('pricesApply');
  if (btn) btn.classList.toggle('attention', pricesOpen && pricesDirty());
}
function renderPrices() {
  const p = state.prices;
  const el = document.getElementById('prices');
  if (!el) return;
  const num = (k, v, step) => `<div class="inp"><input type="number" step="${step || 1}" value="${v}" data-price-key="${k}" oninput="this.dataset.ed='1';setPrice('${k}',this.value,false)" onchange="this.dataset.ed='1';setPrice('${k}',this.value,true)"></div>`;
  el.innerHTML = `
    <section class="price-sec">
      <div class="price-h"><h3>Плёнка ПВХ 700 мкм</h3><span class="hint">цена вводится за м²; справа — цена за погонный метр рулона</span></div>
      <div class="price-tbl-wrap"><table class="ptable">
        <thead><tr><th>Рулон</th><th class="num">${MT('Цена, ₽/м²', '₽/м²')}</th><th class="num">${MT('За погонный метр', '₽/пог.м')}</th></tr></thead>
        <tbody>
        ${p.rolls.map(r => `<tr class="${r.active ? '' : 'off'}" data-roll="${r.w}">
          <td><label class="chk"><input type="checkbox" ${r.active ? 'checked' : ''} onchange="setRoll(${r.w},'active',this.checked)"> рулон ${r.w} см</label></td>
          <td class="num"><div class="inp"><input type="number" step="0.01" value="${(r.price * 100 / r.w).toFixed(2)}" data-roll-m2="${r.w}" oninput="this.dataset.ed='1';setRoll(${r.w},'m2',this.value,false)" onchange="this.dataset.ed='1';setRoll(${r.w},'m2',this.value,true)"></div></td>
          <td class="hint num" data-roll-hint="${r.w}">= ${n1(r.price)} ₽/пог.м</td>
        </tr>`).join('')}
        </tbody>
      </table></div>
    </section>
    <section class="price-sec">
      <div class="price-h"><h3>Комплектующие и материалы</h3></div>
      <div class="pgrid">
        <div class="fld"><label data-mshort="Окантовка 10 см, ₽/м">Окантовка ПВХ 10 см, ₽/м</label>${num('tape', p.tape)}</div>
        <div class="fld"><label>Запас на раскрой, %</label>${num('tapeWastePct', p.tapeWastePct)}</div>
        <div class="fld"><label data-mshort="Люверс 10 мм, ₽/шт">Круглый люверс 10 мм, ₽/шт</label>${num('round', p.round, 0.1)}</div>
        <div class="fld"><label data-mshort="Люверс 42×22, ₽/шт">Овальный люверс 42×22, ₽/шт</label>${num('oval', p.oval, 0.1)}</div>
        <div class="fld"><label data-mshort="Скоба, ₽/шт">Поворотная скоба, ₽/шт</label>${num('skoba', p.skoba, 0.1)}</div>
        <div class="fld"><label data-mshort="Кант 7 см, ₽/пог.м">Утяжелитель — кант 7 см, ₽/пог.м</label>${num('weight', p.weight)}</div>
        <div class="fld"><label data-mshort="Молния, ₽/пог.м">Молния для двери, ₽/пог.м</label>${num('zipper', p.zipper)}</div>
        <div class="fld"><label data-mshort="Ремешок, ₽/шт">Ремешок для подвязки, ₽/шт</label>${num('strap', p.strap)}</div>
      </div>
    </section>
    <section class="price-sec">
      <div class="price-h"><h3>Работа, цена продажи и параметры</h3></div>
      <div class="pgrid">
        <div class="fld"><label data-mshort="Работа, ₽/м²">Работа за готовое окно, ₽/м²</label>${num('workPerM2', p.workPerM2)}</div>
        <div class="fld"><label data-mshort="Упаковка, ₽">Упаковка заказа, ₽</label>${num('packaging', p.packaging)}</div>
        <div class="fld"><label>Цена продажи, ₽/м²</label>${num('pricePerM2', p.pricePerM2)}</div>
        <div class="fld"><label data-mshort="Молния, ₽/пог.м">Молния — цена за метр, ₽/пог.м</label>${num('zipSale', p.zipSale)}</div>
        <div class="fld"><label data-mshort="Заплатка, ₽/шт">Заплатка — цена за количество, ₽/шт</label>${num('patch', p.patch)}</div>
        <div class="fld"><label data-mshort="Ремешки, ₽/шт">Ремешки — цена за количество, ₽/шт</label>${num('strapSale', p.strapSale)}</div>
        <div class="fld"><label>УСН, %</label>${num('taxPct', p.taxPct, 0.5)}</div>
        <div class="fld"><label>Шаг точек, см</label>${num('pitch', p.pitch)}</div>
      </div>
    </section>`;
  applyShortTexts(el);
  syncPricesHead();
}
// «План продаж» (окно #planModal, уточнения 22–24): по желаемой прибыли за месяц (остатку после всех
// расходов) считает нужную выручку. В плане учитываются завершённые заказы текущего месяца: их прибыль
// уменьшает остаток до желаемой прибыли, а число примерных заказов оценивается по средней выручке
// всех завершённых заказов (если завершённых ещё нет — по текущему заказу). Себестоимость и УСН новых
// заказов — по структуре текущего заказа (доля себестоимости cost / revenue и ставка УСН); в себестоимости
// отдельной строкой показан ФОТ (работа — обработка окон, доля work / revenue); постоянные расходы —
// аренда, доставка, реклама, прочие; отдельно — безубыточная выручка за месяц (остаток 0)
const PLAN_KEYS = ['planProfit', 'rent', 'delivery', 'ads', 'other'];
// завершённые заказы из истории: за текущий месяц — в план месяца, все — для средней выручки заказа
function planDoneStats() {
  const done = orderHistory.filter(histIsDone).map(rec => ({
    rec, s: histSummary(rec), work: withSnapshot(rec, () => calcOrder().work),   // work — ФОТ (работа) по снимку заказа
  }));
  const now = new Date();
  const cur = done.filter(d => {
    const t = new Date(d.rec.doneAt || d.rec.savedAt);
    return !isNaN(t.getTime()) && t.getFullYear() === now.getFullYear() && t.getMonth() === now.getMonth();
  });
  const sum = (arr, k) => arr.reduce((a, d) => a + (d.s[k] || 0), 0);
  return {
    allN: done.length,
    avgRev: done.length ? sum(done, 'revenue') / done.length : 0,   // средний чек по всем завершённым заказам
    monthN: cur.length,
    monthRev: sum(cur, 'revenue'),
    monthCost: sum(cur, 'cost'),
    monthWork: cur.reduce((a, d) => a + (d.work || 0), 0),   // ФОТ завершённых заказов текущего месяца
    monthProfit: sum(cur, 'profit'),
  };
}
function calcSalesPlan() {
  const p = state.prices, o = calcOrder();
  const nn = v => Math.max(0, +v || 0);
  const wish = nn(p.planProfit), rent = nn(p.rent), delivery = nn(p.delivery), ads = nn(p.ads), other = nn(p.other);
  const fixed = rent + delivery + ads + other;   // постоянные расходы за месяц
  const costShare = o.revenue > 0 ? o.cost / o.revenue : 0;   // доля себестоимости в выручке текущего заказа
  const workShare = o.revenue > 0 ? o.work / o.revenue : 0;   // доля ФОТ (работа — обработка окон) в выручке
  const taxPct = nn(p.taxPct), taxShare = taxPct / 100;
  const profitShare = 1 - costShare - taxShare;
  const ds = planDoneStats();
  const doneTax = ds.monthRev - ds.monthCost - ds.monthProfit;
  const avgRev = ds.avgRev > 0 ? ds.avgRev : o.revenue;   // средняя выручка завершённого (или текущий заказ)
  const avgSource = ds.avgRev > 0 ? 'done' : 'current';
  const newProfitAt = v => v - r0(v * costShare) - r0(v * taxShare);   // прибыль по заказам на новые заказы
  const needProfit = Math.max(0, wish + fixed - ds.monthProfit);   // остаток до желаемой прибыли (по завершённым)
  let newRev = null, be = null;   // выручка на новые заказы и безубыточная выручка за месяц, ₽ (с учётом округления строк)
  if (profitShare > 0) {
    if (needProfit <= 0) newRev = 0;
    else {
      newRev = Math.ceil(needProfit / profitShare);
      while (newRev > 0 && newProfitAt(newRev - 1) >= needProfit) newRev--;
      while (newProfitAt(newRev) < needProfit) newRev++;
    }
    // безубыточность: минимальная выручка за месяц (завершённые + новые), при которой остаток ≥ 0
    if (ds.monthProfit >= fixed) be = ds.monthRev;
    else {
      const needBe = fixed - ds.monthProfit;
      let v = Math.ceil(needBe / profitShare);
      while (v > 0 && newProfitAt(v - 1) >= needBe) v--;
      while (newProfitAt(v) < needBe) v++;
      be = ds.monthRev + v;
    }
  }
  const newCost = newRev != null ? r0(newRev * costShare) : 0;
  const newWork = newRev != null ? r0(newRev * workShare) : 0;   // ФОТ новых заказов (в составе себестоимости)
  const newTax = newRev != null ? r0(newRev * taxShare) : 0;
  const newProfit = newRev != null ? newRev - newCost - newTax : 0;
  const rev = newRev != null ? ds.monthRev + newRev : null;
  const cost = newRev != null ? ds.monthCost + newCost : 0;
  const work = newRev != null ? ds.monthWork + newWork : 0;   // ФОТ за месяц (завершённые + новые), в составе себестоимости
  const tax = newRev != null ? doneTax + newTax : 0;
  const orderProfit = newRev != null ? ds.monthProfit + newProfit : 0;
  const left = newRev != null ? orderProfit - fixed : -fixed;
  return {
    wish, rev, newRev, possible: newRev != null, rent, delivery, ads, other, fixed, cost, work, tax, orderProfit,
    left, costShare, workShare, taxPct, profitShare, be, orderRev: o.revenue, avgRev, avgSource,
    doneN: ds.monthN, doneRev: ds.monthRev, doneCost: ds.monthCost, doneWork: ds.monthWork, doneProfit: ds.monthProfit,
    doneAllN: ds.allN, needProfit, newCost, newWork, newProfit,
    margin: rev ? left / rev * 100 : 0,
  };
}
// точечное обновление расчёта «Плана продаж» (без перерисовки полей — фокус ввода не теряется)
function syncPlanUI() {
  const el = document.getElementById('planCalc');
  if (!el) return;
  const s = calcSalesPlan();
  const fn = v => fmt(v).replace(/^-/, '−');
  const row = (label, val, cls) => `<div class="plan-row${cls ? ' ' + cls : ''}"><span>${label}</span><span>${val}</span></div>`;
  const ordNote = s.avgSource === 'done'
    ? MT(`по средней завершённого (${fn(s.avgRev)} ₽)`, `средний чек (${fn(s.avgRev)} ₽)`)
    : `как текущий (${fn(s.avgRev)} ₽)`;
  const ordEq = x => {
    const r = Math.round(x * 10) / 10;
    const frac = Math.abs(r - Math.round(r)) > 1e-9;
    return `≈ ${frac ? n1(r) : String(Math.round(r))} ${frac ? 'заказа' : plural(Math.round(r), 'заказ', 'заказа', 'заказов')} ${ordNote}`;
  };
  const canEq = s.avgRev > 0;
  const minus = v => r0(v) > 0 ? `−${fn(r0(v))} ₽` : '0 ₽';
  const plus = v => r0(v) > 0 ? `+${fn(r0(v))} ₽` : '0 ₽';
  const pct = v => n1(v).replace(/,0$/, '') + ' %';   // 6 → «6 %», 54.38 → «54,38 %»
  if (!s.possible) {
    el.innerHTML = `<div class="plan-meta neg">При текущей структуре заказа прибыль не формируется: себестоимость и УСН занимают ${pct((s.costShare + s.taxPct / 100) * 100)} выручки.${s.doneN ? `<br>Завершено за месяц: ${s.doneN} ${plural(s.doneN, 'заказ', 'заказа', 'заказов')} · прибыль ${plus(s.doneProfit)}` : ''}</div>`;
    return;
  }
  const doneLabel = s.doneN
    ? MT(`Завершено за месяц · ${s.doneN} ${plural(s.doneN, 'заказ', 'заказа', 'заказов')} (выручка ${fn(s.doneRev)} ₽)`,
         `Завершено · ${s.doneN} ${plural(s.doneN, 'заказ', 'заказа', 'заказов')} (${fn(s.doneRev)} ₽)`)
    : MT('Завершено за месяц · 0 заказов', 'Завершено · 0 заказов');
  const targetReached = s.doneN > 0 && s.needProfit <= 0;
  const eqRev = canEq && s.rev > 0 ? ` · ${ordEq(s.rev / s.avgRev)}` : '';
  const eqBe = canEq && s.be > 0 ? ` · ${ordEq(s.be / s.avgRev)}` : '';
  const eqMore = canEq && s.newRev > 0 && s.doneN > 0 ? `<br>Осталось выполнить: <b>${ordEq(s.newRev / s.avgRev)}</b>` : '';
  const pctOf = (v, total) => pct(total > 0 ? v / total * 100 : 0);
  el.innerHTML = `
    ${row(MT('План продаж (выручка)', 'Выручка (план)'), `${fn(s.rev)} ₽`)}
    ${row(doneLabel, plus(s.doneProfit), 'sub pos')}
    ${row(MT('Остаток до желаемой прибыли (по завершённым)', 'Остаток до прибыли'), `${fn(s.needProfit)} ₽`, 'sub' + (s.needProfit > 0 ? ' need' : ''))}
    ${row(MT('Осталось выполнить (выручка)', 'Осталось выполнить'), `${fn(s.newRev)} ₽`, 'sub')}
    ${row(MT(`Себестоимость · ${pctOf(s.cost, s.rev)} от выручки`, `Себестоимость · ${pctOf(s.cost, s.rev)}`), minus(s.cost))}
    ${row(MT(`в т.ч. ФОТ (работа) · ${pctOf(s.work, s.rev)} от выручки`, `в т.ч. ФОТ · ${pctOf(s.work, s.rev)}`), `${fn(s.work)} ₽`, 'sub')}
    ${row(`УСН · ${pct(s.taxPct)}`, minus(s.tax))}
    ${row(`Прибыль по заказам · ${pctOf(s.orderProfit, s.rev)}`, `${fn(s.orderProfit)} ₽`, 'sum')}
    ${row(MT('Платежи по аренде', 'Аренда'), minus(s.rent))}
    ${row(MT('Доставка товаров', 'Доставка'), minus(s.delivery))}
    ${row(MT('Расходы на рекламу', 'Реклама'), minus(s.ads))}
    ${row(MT('Прочие расходы', 'Прочие'), minus(s.other))}
    <div class="plan-row total${s.left < 0 ? ' neg' : ''}"><span>Остаток за месяц</span><span>${s.left < 0 ? minus(-s.left) : `${fn(s.left)} ₽`}<small>· ${pct(s.margin)}</small></span></div>
    <div class="plan-meta">Желаемая прибыль: <b>${fn(s.wish)} ₽/мес</b>${eqRev}${targetReached ? MT(' · цель уже достигнута завершёнными заказами', ' · цель достигнута') : ''}${eqMore}<br>Безубыточность: <b>${fn(s.be)} ₽/мес</b>${eqBe}</div>`;
}
// окно «План продаж»: отдельная кнопка в шапке (уточнение 22); правки — черновик,
// «Применить» сохраняет, ✕ / Esc / фон / другое окно — откатывают к последним применённым
function planDirty() {
  if (!planBase) return false;
  return PLAN_KEYS.some(k => state.prices[k] !== planBase[k]);
}
function syncPlanHead() {
  const cnt = document.getElementById('planCount');
  if (cnt) {
    const dirty = planOpen && planDirty();
    cnt.textContent = dirty ? MT('есть неприменённые изменения — нажмите «Применить»', 'не применено — нажмите «Применить»') : '';
    cnt.classList.toggle('dirty', dirty);
  }
  const btn = document.getElementById('planApply');
  if (btn) btn.classList.toggle('attention', planOpen && planDirty());
}
function renderPlan() {
  const p = state.prices;
  const el = document.getElementById('plan');
  if (!el) return;
  const num = (k, v) => `<div class="inp"><input type="number" step="1" value="${v}" data-price-key="${k}" oninput="setPrice('${k}',this.value,false)" onchange="setPrice('${k}',this.value,true)"></div>`;
  el.innerHTML = `
    <section class="price-sec" id="planSec">
      <div class="price-h"><h3>План на месяц</h3></div>
      <div class="plangrid">
        <div class="fld wide"><label data-mshort="Желаемая прибыль, ₽/мес">Желаемая прибыль (остаток за месяц), ₽/мес</label>${num('planProfit', p.planProfit)}</div>
        <div class="fld"><label data-mshort="Аренда, ₽/мес">Платежи по аренде, ₽/мес</label>${num('rent', p.rent)}</div>
        <div class="fld"><label data-mshort="Доставка, ₽/мес">Доставка товаров, ₽/мес</label>${num('delivery', p.delivery)}</div>
        <div class="fld"><label data-mshort="Реклама, ₽/мес">Расходы на рекламу, ₽/мес</label>${num('ads', p.ads)}</div>
        <div class="fld"><label data-mshort="Прочие, ₽/мес">Прочие расходы, ₽/мес</label>${num('other', p.other)}</div>
      </div>
      <div class="plan-calc" id="planCalc"></div>
    </section>`;
  applyShortTexts(el);
  syncPlanHead();
  syncPlanUI();
}
function openPlan() {
  if (backupOpen) closeBackup();
  if (histOpen) closeHistory();
  if (stockOpen) closeStock();
  if (reportOpen) closeReport();
  if (pricesOpen) closePrices();
  planOpen = true;
  planBase = JSON.parse(JSON.stringify(state.prices));
  renderPlan();
  const m = document.getElementById('planModal');
  if (!m) return;
  m.hidden = false;
  document.body.classList.add('modal-open');
  const x = m.querySelector('.hist-close');
  if (x) x.focus();
}
function closePlan() {
  const wasOpen = planOpen;
  const dirty = wasOpen && planDirty();
  if (wasOpen && planBase) {
    for (const k of PLAN_KEYS) state.prices[k] = planBase[k];
    planOpen = false;
    planBase = null;
    const m = document.getElementById('planModal');
    if (m) m.hidden = true;
    document.body.classList.remove('modal-open');
    render();
    if (dirty) toast('Изменения плана не применены — нажмите «Применить»');
    return;
  }
  planOpen = false;
  planBase = null;
  const m = document.getElementById('planModal');
  if (m) m.hidden = true;
  document.body.classList.remove('modal-open');
}
function applyPlan() {
  if (!planOpen) return;
  const src = planBase || DEFAULTS.prices;
  for (const k of PLAN_KEYS) {
    if (!(isFinite(state.prices[k]) && state.prices[k] >= 0)) state.prices[k] = src[k];
  }
  planOpen = false;
  planBase = null;
  const m = document.getElementById('planModal');
  if (m) m.hidden = true;
  document.body.classList.remove('modal-open');
  render();
  toast('План продаж сохранён');
}
// окно «Цены и ставки»: кнопка в шапке рядом со «Складом» и «Отчётом».
// Правки в полях — черновик: главная пересчитывается сразу, а «Применить» сохраняет цены
// и пересчитывает по ним историю, списания и остатки склада, отчёт (приходы остаются по ценам закупки).
function openPrices() {
  if (backupOpen) closeBackup();
  if (histOpen) closeHistory();
  if (stockOpen) closeStock();
  if (reportOpen) closeReport();
  if (planOpen) closePlan();
  pricesOpen = true;
  pricesBase = JSON.parse(JSON.stringify(state.prices));
  pricesDraft = JSON.parse(JSON.stringify(state.prices));
  state.prices = pricesDraft;
  renderPrices();
  const m = document.getElementById('pricesModal');
  if (!m) return;
  m.hidden = false;
  document.body.classList.add('modal-open');
  const x = m.querySelector('.hist-close');
  if (x) x.focus();
}
// закрытие без «Применить» (✕, фон, Esc, переход в другое окно): черновик отбрасывается
function closePrices() {
  const wasOpen = pricesOpen;
  const dirty = wasOpen && pricesDirty();
  if (wasOpen && pricesBase) {
    pricesOpen = false;
    state.prices = pricesBase;
    pricesDraft = null;
    pricesBase = null;
    const m = document.getElementById('pricesModal');
    if (m) m.hidden = true;
    document.body.classList.remove('modal-open');
    render();   // главная возвращается к сохранённым ценам, состояние сохраняется
    if (dirty) toast('Изменения цен не применены — нажмите «Применить»');
    return;
  }
  pricesOpen = false;
  pricesDraft = null;
  pricesBase = null;
  const m = document.getElementById('pricesModal');
  if (m) m.hidden = true;
  document.body.classList.remove('modal-open');
}
// собрать значения из полей, которые правили в этом окне (data-ed), — в т. ч. из поля в фокусе,
// где change ещё не сработал. Нетронутые поля не пересчитываем: ввод ₽/м² округлён до 2 знаков,
// и обратный пересчёт дал бы 364,994 вместо 365 ₽/пог.м.
function collectPricesFromDom() {
  const el = document.getElementById('prices');
  if (!el) return;
  el.querySelectorAll('input[data-price-key][data-ed]').forEach(inp => {
    const n = parseFloat(String(inp.value).replace(',', '.'));
    if (isFinite(n) && n >= 0) state.prices[inp.getAttribute('data-price-key')] = n;
  });
  el.querySelectorAll('tr[data-roll]').forEach(tr => {
    const w = +tr.getAttribute('data-roll');
    const r = state.prices.rolls.find(x => x.w === w);
    if (!r) return;
    const chk = tr.querySelector('input[type=checkbox]');
    if (chk) r.active = !!chk.checked;
    const inp = tr.querySelector('input[data-roll-m2]');
    if (inp && inp.hasAttribute('data-ed')) {
      const n = parseFloat(String(inp.value).replace(',', '.'));
      if (isFinite(n) && n >= 0) r.price = n * r.w / 100;
    }
  });
}
// «Применить»: сохранить цены и применить их на всех экранах — главная, склад, отчёт, история
function applyPrices() {
  if (!pricesOpen) return;
  collectPricesFromDom();
  state.prices = JSON.parse(JSON.stringify(state.prices));
  pricesOpen = false;
  pricesDraft = null;
  pricesBase = null;
  const m = document.getElementById('pricesModal');
  if (m) m.hidden = true;
  document.body.classList.remove('modal-open');
  applyPricesToData();
  render();
  toast('Цены применены: заказ, склад, отчёт и история пересчитаны по новым ценам (приходы — по ценам закупки)');
}
// пересчёт истории и склада по применённым ценам:
//  • история: снимок цен = применённые цены, сметы и итоги заказов пересчитываются;
//  • связанные списания: количества комплектующих (раскрой) и суммы — по пересчитанному заказу;
//  • приходы — факт закупки: их цены и суммы не меняются (syncStockOps лишь добирает старые приходы без цен)
function applyPricesToData() {
  const priceSnap = JSON.parse(JSON.stringify(state.prices));
  for (const rec of orderHistory) {
    rec.prices = JSON.parse(JSON.stringify(priceSnap));
    const o = withSnapshot(rec, () => calcOrder());
    rec.summary = { n: o.rows.length, area: o.area, cost: o.cost, revenue: o.revenue, profit: o.profit, margin: o.margin };
    for (const op of stockOps) {
      if (op.kind === 'out' && op.orderId === rec.id) {
        op.total = r0(o.revenue); op.cost = r0(o.cost);
        op.items = stockItemsFromOrder(rec.order, o);
      }
    }
  }
  syncStockOps();
  saveHistory();
  saveStock();
  updateHistoryBadge();
  updateStockBadge();
}

/* ---------- рендер: правая колонка ---------- */
// «3 окна», «1 дверь», «4 изделия» — для KPI заказа
function itemsCountText(order) {
  const n = order.items.length;
  const doors = order.items.filter(i => i.kind === 'door').length, wins = n - doors;
  const w = wins && doors ? ['изделие', 'изделия', 'изделий'] : (doors ? ['дверь', 'двери', 'дверей'] : ['окно', 'окна', 'окон']);
  return `${n} ${plural(n, w[0], w[1], w[2])}`;
}
function renderKpis() {
  const o = calcOrder(), p = state.prices;
  document.getElementById('kpis').innerHTML = `
    <div class="card kpi">
      <div class="k-l">${MT('Себестоимость заказа', 'Себестоимость')}</div>
      <div class="k-v">${fmt(o.cost)} ₽ <small>${o.area ? fmt(o.cost / o.area) + ' ₽/м²' : ''}</small></div>
      <div class="k-s">${MT(`материалы ${fmt(o.materials)} · работа ${fmt(o.work)} · упаковка ${fmt(o.packaging)}`,
        `мат. ${fmt(o.materials)} · раб. ${fmt(o.work)} · упак. ${fmt(o.packaging)}`)}</div>
    </div>
    <div class="card kpi">
      <div class="k-l">Цена продажи</div>
      <div class="k-v">${fmt(o.revenue)} ₽ <small>${fmt(p.pricePerM2)} ₽/м²</small></div>
      <div class="k-s">${MT(`${o.extrasC ? `площадь ${fmt(o.saleBase)} ₽ + услуги ${fmt(o.extrasC)} ₽ · ` : ''}УСН ${p.taxPct}% — ${fmt(o.tax)} ₽ · точка безубыточности ${fmt(o.breakeven)} ₽`,
        `${o.extrasC ? `площ. ${fmt(o.saleBase)} ₽ + услуги ${fmt(o.extrasC)} ₽ · ` : ''}УСН ${p.taxPct}% — ${fmt(o.tax)} ₽ · безубыт. ${fmt(o.breakeven)} ₽`)}</div>
    </div>
    <div class="card kpi profit${o.profit < 0 ? ' neg' : ''}">
      <div class="k-l">Чистая прибыль</div>
      <div class="k-v">${fmt(o.profit)} ₽ <small>маржа ${n1(o.margin)}%</small></div>
      <div class="k-s">${o.area ? fmt(o.profit / o.area) + ' ₽/м²' : ''} · ${itemsCountText(state.order)} · ${n1(o.area)} м²</div>
    </div>
    <div class="card kpi">
      <div class="k-l">Заказ</div>
      <div class="k-v">${o.rows.length} <small>${itemsCountText(state.order)} · ${n1(o.area)} м²</small></div>
      <div class="k-s">${MT(`работа ${fmt(p.workPerM2)} ₽/м² · упаковка ${fmt(p.packaging)} ₽ за заказ`,
        `работа ${fmt(p.workPerM2)} ₽/м² · упаковка ${fmt(p.packaging)} ₽/заказ`)}</div>
    </div>`;
}
// выбор изделия (общий для карточек «Окна заказа», схем, раскроя плёнки и сметы): подсветка + перерисовка
function selectItem(id) {
  if (!state.order.items.some(i => i.id === id)) return;
  cutSel = id;
  render();
}
// «Раскрой плёнки»: выбор изделия + схема полосы рулона (с соседями по совместному раскрою) + короткие цифры
function selectCut(id) {
  selectItem(id);
}
function wasteText(w) {
  return !w || w < 0.005 ? 'нет' : `${n1(w)} м²`;
}
// схема полосы рулона: выбранное окно подсвечено, соседние окна на той же полосе — бледнее, обрезки — серым
function cutGroupSVG(g, selK) {
  const font = '-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,Arial,sans-serif';
  if (!g) {
    return `<svg viewBox="0 0 320 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Нет подходящего рулона"><rect x="8" y="22" width="304" height="76" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-dasharray="5 4"/><text x="160" y="65" text-anchor="middle" font-size="11" font-weight="600" fill="#64748B" font-family="${font}">Нет подходящего рулона</text></svg>`;
  }
  const tape = TAPE_COLORS[state.order.tape] || TAPE_COLORS.brown;
  const R = g.rollW, L = g.lengthCm;
  const isSplice = g.type === 'splice';
  // составное окно: k полос одинакового размера, уложенных вдоль рулона; sW — сколько занимает по ширине рулона, sH — по длине отреза
  const sW = isSplice ? (g.orientation === 'height' ? L / g.strips.length : g.strips[0]) : 0;
  const sH = isSplice ? (g.orientation === 'height' ? g.strips[0] : L / g.strips.length) : 0;
  let pieces;
  if (isSplice) {
    pieces = Array.from({ length: g.strips.length }, (_, i) => ({ x: 0, y: i * sH, w: sW, h: sH, rotated: false }));
  } else {
    pieces = g.pieces;
  }
  // обрезки: прямоугольники полосы, не занятые окнами
  const waste = [];
  if (isSplice) {
    waste.push({ x: sW, y: 0, w: Math.max(0, R - sW), h: L });
  } else if (g.shelves && g.shelves.length) {
    for (const sh of g.shelves) {
      let usedW = 0;
      for (const pc of pieces) {
        if (Math.abs(pc.y - sh.y) > 1e-6) continue;
        usedW = Math.max(usedW, pc.x + pc.w);
        if (pc.h < sh.len - 1e-6) waste.push({ x: pc.x, y: pc.y + pc.h, w: pc.w, h: sh.len - pc.h });
      }
      if (usedW < R - 1e-6) waste.push({ x: usedW, y: sh.y, w: R - usedW, h: sh.len });
    }
  } else {
    const usedW = Math.max.apply(null, pieces.map(pc => pc.x + pc.w).concat([0]));
    waste.push({ x: usedW, y: 0, w: Math.max(0, R - usedW), h: L });
  }
  // масштаб: полоса вписывается в 236×112 логических единиц, холст — по фактическому размеру полосы
  const MAXW = 236, MAXH = 112, padL = 10, padT = 28, padR = 66;
  const padB = isSplice ? 22 : 8;
  const s = Math.min(MAXW / R, MAXH / L);
  const pw = R * s, ph = L * s;
  const VW = padL + pw + padR, VH = padT + ph + padB;
  const ox = padL, oy = padT;
  const X = cm => ox + cm * s, Y = cm => oy + cm * s;
  const f1 = v => v.toFixed(1);
  const out = [];
  out.push(`<svg viewBox="0 0 ${f1(VW)} ${f1(VH)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Схема раскроя: ${esc(g.label)}" font-family="${font}">`);
  // полотно рулона
  out.push(`<rect x="${f1(ox)}" y="${f1(oy)}" width="${f1(pw)}" height="${f1(ph)}" rx="2" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1"/>`);
  // обрезки
  for (const w of waste) {
    const wpx = w.w * s, hpx = w.h * s;
    if (wpx < 0.8 || hpx < 0.8) continue;
    out.push(`<rect x="${f1(X(w.x))}" y="${f1(Y(w.y))}" width="${f1(wpx)}" height="${f1(hpx)}" fill="#E7EDF3"/>`);
    out.push(`<line x1="${f1(X(w.x))}" y1="${f1(Y(w.y))}" x2="${f1(X(w.x + w.w))}" y2="${f1(Y(w.y + w.h))}" stroke="#CBD5E1" stroke-width="0.8"/>`);
  }
  // подпись обрезка — в самом большом по площади свободном прямоугольнике; кегль и число строк подбираются под его размер
  let bigW = null;
  for (const w of waste) {
    const wpx = w.w * s, hpx = w.h * s;
    if (wpx < 24 || hpx < 12) continue;
    if (!bigW || wpx * hpx > bigW.area) bigW = { w, wpx, hpx, area: wpx * hpx };
  }
  if (bigW) {
    const cx = X(bigW.w.x + bigW.w.w / 2), cy = Y(bigW.w.y + bigW.w.h / 2);
    const txt = 'обрезок', areaTxt = `${n1(g.wasteM2)} м²`;
    const two = bigW.hpx >= 24 && bigW.wpx >= 36;
    const need = two ? Math.max(txt.length, areaTxt.length) : txt.length;
    const fs = Math.min(8.6, (bigW.wpx - 4) / (need * 0.58), (bigW.hpx - (two ? 4 : 2)) / (two ? 2.4 : 1.15));
    if (fs >= 5.6) {
      if (two) {
        out.push(`<text x="${f1(cx)}" y="${f1(cy - 0.6)}" text-anchor="middle" font-size="${f1(fs)}" font-weight="600" fill="#8A99AD">${txt}</text>`);
        out.push(`<text x="${f1(cx)}" y="${f1(cy + fs + 1.4)}" text-anchor="middle" font-size="${f1(fs)}" font-weight="600" fill="#8A99AD">${areaTxt}</text>`);
      } else {
        out.push(`<text x="${f1(cx)}" y="${f1(cy + fs * 0.36)}" text-anchor="middle" font-size="${f1(fs)}" font-weight="600" fill="#8A99AD">${txt}</text>`);
      }
    }
  }
  // куски плёнки (окна) в окантовке
  for (const pc of pieces) {
    const sel = !isSplice && pc.k === selK;
    const sw = isSplice ? 2.4 : (sel ? 3 : 1.6);
    out.push(`<rect x="${f1(X(pc.x))}" y="${f1(Y(pc.y))}" width="${f1(pc.w * s)}" height="${f1(pc.h * s)}" fill="${sel ? '#CFEFFF' : '#E4F3FC'}" stroke="${tape.hex}" stroke-width="${f1(sw)}"/>`);
  }
  // сварные швы у составного окна
  if (isSplice) {
    const k = g.strips.length, sw = g.strips[0];
    for (let q = 1; q < k; q++) {
      const y = Y(q * sH);
      out.push(`<line x1="${f1(X(0))}" y1="${f1(y)}" x2="${f1(X(sW))}" y2="${f1(y)}" stroke="#64748B" stroke-width="1.4" stroke-dasharray="4 3"/>`);
    }
    out.push(`<text x="${f1(VW / 2)}" y="${f1(VH - 6)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="#334155">${k} полосы по ${n1(sw)} см · шов ${n1(g.seams)} м</text>`);
  }
  // подписи кусков: название + размеры (кегль подбирается под размер куска, чтобы не вылезал за край)
  if (!isSplice) {
    for (const pc of pieces) {
      const it = state.order.items[pc.k];
      if (!it) continue;
      const sel = pc.k === selK;
      const wp = pc.w * s, hp = pc.h * s;
      if (wp < 24 || hp < 13) continue;
      const cx = X(pc.x + pc.w / 2), cy = Y(pc.y + pc.h / 2);
      const name = it.name, dims = filmSizeShort(it);   // размер заготовки плёнки (готовое изделие минус окантовка 2 см с каждой стороны)
      const fit = (txt, maxFs) => Math.min(maxFs, (wp - 7) / (Math.max(3, txt.length) * 0.62), hp / 3.4);
      let fsMain = fit(name, 11.2), fsSub = fit(dims, 9.2);
      let showName = fsMain >= 6.6 && hp >= 17;
      if (!showName) fsSub = fit(dims, 10.2);
      const showSub = fsSub >= 6.4 && wp >= 26 && hp >= (showName ? 28 : 14);
      if (!showName && !showSub) continue;
      const tm = showName ? name.length * fsMain * 0.62 : 0;
      const ts = showSub ? dims.length * fsSub * 0.62 : 0;
      const bw = Math.min(wp - 2, Math.max(tm, ts) + 6.5);
      const bh = Math.min(hp - 2, (showName ? fsMain + 1.2 : 0) + (showSub ? fsSub + 1.2 : 0) + 4);
      out.push(`<rect x="${f1(cx - bw / 2)}" y="${f1(cy - bh / 2)}" width="${f1(bw)}" height="${f1(bh)}" rx="3.5" fill="rgba(255,255,255,${sel ? 0.88 : 0.72})"/>`);
      let ty = cy - bh / 2 + 2;
      if (showName) {
        ty += fsMain - 0.6;
        out.push(`<text x="${f1(cx)}" y="${f1(ty)}" text-anchor="middle" font-size="${f1(fsMain)}" font-weight="700" fill="${sel ? '#0F172A' : '#475569'}">${esc(name)}</text>`);
        ty += 1;
      }
      if (showSub) {
        ty += fsSub - 0.2;
        out.push(`<text x="${f1(cx)}" y="${f1(ty)}" text-anchor="middle" font-size="${f1(fsSub)}" font-weight="${sel ? 600 : 500}" fill="${sel ? '#334155' : '#64748B'}">${dims}</text>`);
      }
    }
  }
  // размер: ширина рулона сверху
  out.push(`<line x1="${f1(ox)}" y1="${f1(oy - 8)}" x2="${f1(ox + pw)}" y2="${f1(oy - 8)}" stroke="#64748B" stroke-width="1.1"/>`);
  out.push(`<line x1="${f1(ox)}" y1="${f1(oy - 12)}" x2="${f1(ox)}" y2="${f1(oy - 4)}" stroke="#64748B" stroke-width="1.1"/>`);
  out.push(`<line x1="${f1(ox + pw)}" y1="${f1(oy - 12)}" x2="${f1(ox + pw)}" y2="${f1(oy - 4)}" stroke="#64748B" stroke-width="1.1"/>`);
  out.push(`<text x="${f1(ox + pw / 2)}" y="${f1(oy - 13.5)}" text-anchor="middle" font-size="10.2" font-weight="700" fill="#334155" stroke="#fff" stroke-width="3" paint-order="stroke">${R} см</text>`);
  // размер: длина отреза справа
  const dx = ox + pw + 6;
  out.push(`<line x1="${f1(dx)}" y1="${f1(oy)}" x2="${f1(dx)}" y2="${f1(oy + ph)}" stroke="#64748B" stroke-width="1.1"/>`);
  out.push(`<line x1="${f1(dx - 3.5)}" y1="${f1(oy)}" x2="${f1(dx + 3.5)}" y2="${f1(oy)}" stroke="#64748B" stroke-width="1.1"/>`);
  out.push(`<line x1="${f1(dx - 3.5)}" y1="${f1(oy + ph)}" x2="${f1(dx + 3.5)}" y2="${f1(oy + ph)}" stroke="#64748B" stroke-width="1.1"/>`);
  out.push(`<text x="${f1(dx + 5)}" y="${f1(oy + ph / 2 + 3.5)}" font-size="10.2" font-weight="700" fill="#334155">${n1(L)} см</text>`);
  out.push('</svg>');
  return out.join('');
}
function renderCutBlock(o) {
  const items = state.order.items;
  if (!items.length) return '';
  const selId = items.some(i => i.id === cutSel) ? cutSel : items[0].id;
  cutSel = selId;
  const tabs = o.rows.map(({ item, i }) => `
    <button type="button" class="cut-tab${item.id === selId ? ' on' : ''}" onclick="selectCut('${item.id}')" title="Показать схему раскроя: ${esc(item.name)}">
      <span class="n">${i + 1}</span>${esc(item.name)}<span class="d">${itemSizeShort(item)}</span>
    </button>`).join('');
  const k = Math.max(0, o.rows.findIndex(r => r.item.id === selId));
  const selItem = o.rows[k].item;
  const g = o.filmGroups.find(x => x.idx.indexOf(k) >= 0) || null;
  const scrapOf = (g && g.wasteM2 > 0.005) ? `<small class="blk">${fmt(g.scrapCost)} ₽</small>` : '';
  const filmAreaStat = g ? `<div class="cut-stat"><span>Плёнка</span><b>${n1(g.areaM2)} м²<small class="blk">${g.rollW} × ${dim(g.lengthCm)} см</small></b></div>` : '';
  let stats;
  if (!g) {
    stats = `<div class="cut-stat wide"><span>Откуда резать</span><b>Нет подходящего рулона</b></div>`;
  } else if (g.type === 'splice') {
    stats = `
      <div class="cut-stat wide"><span>Откуда резать</span><b>Рулон ${g.rollW} см · ${g.strips.length} полосы по ${n1(g.strips[0])} см</b></div>
      ${filmAreaStat}
      <div class="cut-stat"><span>Обрезок</span><b>${wasteText(g.wasteM2)}${scrapOf}</b></div>
      <div class="cut-stat"><span>Шов</span><b>${n1(g.seams)} м</b></div>
      <div class="cut-stat"><span>Цена плёнки</span><b>${fmt(g.cost)} ₽</b></div>`;
  } else if (g.pieces.length === 1) {
    const pc = g.pieces[0];
    stats = `
      <div class="cut-stat wide"><span>Откуда резать</span><b>Рулон ${g.rollW} см · ${pc.rotated ? 'поворот 90°' : 'прямо'}</b></div>
      ${filmAreaStat}
      <div class="cut-stat"><span>Обрезок</span><b>${wasteText(g.wasteM2)}${scrapOf}</b></div>
      <div class="cut-stat wide"><span>Цена плёнки</span><b>${fmt(g.cost)} ₽</b></div>`;
  } else {
    const others = g.items.filter(it => it.id !== selItem.id).map(it => it.name);
    const together = others.length <= 1 ? (others[0] ? `вместе с ${esc(others[0])}` : '') : `вместе с ${esc(others[0])} и ещё ${others.length - 1}`;
    const n = g.items.length, gd = g.items.filter(it => it.kind === 'door').length, gw = n - gd;
    const on = `на ${n} ${plural(n, ...(gw && gd ? ['изделие', 'изделия', 'изделий'] : (gd ? ['дверь', 'двери', 'дверей'] : ['окно', 'окна', 'окон'])))}`;
    stats = `
      <div class="cut-stat wide"><span>Откуда резать</span><b>Рулон ${g.rollW} см · ${together}</b></div>
      ${filmAreaStat}
      <div class="cut-stat"><span>Обрезок</span><b>${wasteText(g.wasteM2)}${scrapOf}</b></div>
      <div class="cut-stat wide"><span>Цена плёнки</span><b>${fmt(g.cost)} ₽<small class="blk">${on}</small></b></div>`;
  }
  return `<div class="cut-wrap">
    <div class="bom-head"><h2>Раскрой плёнки</h2></div>
    <div class="cut-tabs" role="tablist" aria-label="Изделие для схемы раскроя">${tabs}</div>
    <div class="cut-body">
      <div class="cut-svg">${cutGroupSVG(g, k)}</div>
      <div class="cut-stats">${stats}
      </div>
    </div>
  </div>`;
}
// низ заказа одной строкой: «утяжелитель», «люверсы» или «утяжелитель (2) + люверсы (1)»
function bottomSummary(order, o) {
  const oo = o || calcOrder();
  if (oo.allWeight) return 'утяжелитель';
  if (oo.allOval) return 'люверсы';
  return `утяжелитель (${oo.weightItems}) + люверсы (${oo.ovalItems})`;
}
// «Раскрой плёнки» — отдельный блок правой колонки, первым после итогов
function renderCut() {
  const el = document.getElementById('cut');
  if (el) el.innerHTML = renderCutBlock(calcOrder());
}
// Смета и состав заказа: один блок на весь заказ — материалы (с количеством и ценой), работа, упаковка, итоги
function renderSummary() {
  const o = calcOrder(), p = state.prices, order = state.order;
  const tape = TAPE_COLORS[order.tape];
  const rows = [];
  if (o.filmGroups.length) {
    for (const g of o.filmGroups) {
      const m2 = g.price * 100 / g.rollW;   // цена рулона за м²
      rows.push(`<tr><td>Плёнка ПВХ 700 мкм · ${esc(g.label)}</td><td>${n1(g.areaM2)} м²</td><td>${n2(m2)} ₽/м²</td><td>${fmt(g.cost)} ₽</td></tr>`);
    }
  } else {
    rows.push(`<tr><td>Плёнка ПВХ 700 мкм — нет подходящего рулона</td><td>—</td><td>—</td><td>0 ₽</td></tr>`);
  }
  rows.push(`<tr><td>Окантовка ПВХ 10 см, ${tape.label}</td><td>${n2(o.tapeLen)} м</td><td>${fmt(p.tape)} ₽/м</td><td>${fmt(o.tapeC)} ₽</td></tr>`);
  rows.push(`<tr><td>Круглые люверсы 10 мм</td><td>${o.roundN} шт</td><td>${n2(p.round)} ₽/шт</td><td>${fmt(o.roundC)} ₽</td></tr>`);
  if (o.ovalN > 0) rows.push(`<tr><td>Овальные люверсы 42×22</td><td>${o.ovalN} шт</td><td>${n2(p.oval)} ₽/шт</td><td>${fmt(o.ovalC)} ₽</td></tr>`);
  if (o.skobaN > 0) rows.push(`<tr><td>Поворотные скобы, ${skobaColor(order.tape)}</td><td>${o.skobaN} шт</td><td>${n2(p.skoba)} ₽/шт</td><td>${fmt(o.skobaC)} ₽</td></tr>`);
  if (o.weightM > 0) rows.push(`<tr><td>Утяжелитель — кант 7 см в ассортименте</td><td>${n1(o.weightM)} пог.м</td><td>${fmt(p.weight)} ₽/пог.м</td><td>${fmt(o.weightC)} ₽</td></tr>`);
  if (o.zipM > 0) rows.push(`<tr><td>Молния</td><td>${n2(o.zipM)} пог.м</td><td>${fmt(p.zipper)} ₽/пог.м</td><td>${fmt(o.zipC)} ₽</td></tr>`);
  if (o.strapN > 0) rows.push(`<tr><td>Ремешки для подвязки</td><td>${o.strapN} шт</td><td>${n2(p.strap)} ₽/шт</td><td>${fmt(o.strapC)} ₽</td></tr>`);
  // обрезки плёнки — отдельной справочной строкой, в себестоимость и прибыль не входят
  let scrapRow = '';
  if (o.filmWaste > 0.005) {
    const avg = o.filmScrapRaw / o.filmWaste;
    scrapRow = `<tr class="info-grp"><td colspan="4">Справочно — в себестоимость не входит</td></tr>
        <tr class="scrap-row"><td>Обрезки плёнки</td><td>${n1(o.filmWaste)} м²</td><td>${n2(avg)} ₽/м²</td><td>${fmt(o.filmScrapC)} ₽</td></tr>`;
  }
  // цена продажи: площадь × цена за м² + доп. услуги сверх неё (молния — по метрам молний дверей, заплатка — по количеству, ремешки — по изделиям)
  const saleRows = [
    `<tr><td>Окна и двери</td><td>${n1(o.area)} м²</td><td>${fmt(p.pricePerM2)} ₽/м²</td><td>${fmt(o.saleBase)} ₽</td></tr>`,
    o.zipM > 0 ? `<tr><td>Доп. услуга «Молния»</td><td>${n2(o.zipM)} пог.м</td><td>${fmt(p.zipSale)} ₽/пог.м</td><td>${fmt(o.zipSaleC)} ₽</td></tr>` : '',
    o.patchN > 0 ? `<tr><td>Доп. услуга «Заплатка»</td><td>${o.patchN} шт</td><td>${fmt(p.patch)} ₽/шт</td><td>${fmt(o.patchC)} ₽</td></tr>` : '',
    o.strapN > 0 ? `<tr><td>Доп. услуга «Ремешки»</td><td>${o.strapN} шт</td><td>${fmt(p.strapSale)} ₽/шт</td><td>${fmt(o.strapSaleC)} ₽</td></tr>` : '',
    o.extrasC > 0 ? `<tr class="tot"><td>Итого доп. услуги</td><td></td><td></td><td>${fmt(o.extrasC)} ₽</td></tr>` : '',
    `<tr class="tot grand"><td>Цена продажи заказа</td><td></td><td></td><td>${fmt(o.revenue)} ₽</td></tr>`,
    `<tr><td>УСН ${p.taxPct}%</td><td></td><td></td><td>${fmt(o.tax)} ₽</td></tr>`,
    `<tr class="tot"><td>Чистая прибыль</td><td></td><td></td><td>${fmt(o.profit)} ₽ (${n1(o.margin)}%)</td></tr>`,
  ].join('');
  document.getElementById('summary').innerHTML = `<div class="bom-head"><h2>${MT('Смета и состав заказа', 'Смета заказа')}</h2><span class="hint">${orderWhat(order)} · ${n1(o.area)} м² · окантовка ${tape.label} · низ: ${bottomSummary(order, o)}</span></div>
    <div class="tbl-wrap"><table class="bom-tbl">
      <thead><tr><th>Статья</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead>
      <tbody>
        <tr class="grp"><td colspan="4">Материалы</td></tr>
        ${rows.join('')}
        <tr class="tot"><td>Итого материалы</td><td></td><td></td><td>${fmt(o.materials)} ₽</td></tr>
        <tr class="grp"><td colspan="4">Работа</td></tr>
        <tr><td>Обработка окон</td><td>${n1(o.area)} м²</td><td>${fmt(p.workPerM2)} ₽/м²</td><td>${fmt(o.work)} ₽</td></tr>
        <tr class="grp"><td colspan="4">Упаковка</td></tr>
        <tr><td>Упаковка заказа</td><td>1</td><td>${fmt(p.packaging)} ₽</td><td>${fmt(o.packaging)} ₽</td></tr>
        <tr class="tot grand"><td>Итого себестоимость заказа</td><td></td><td></td><td>${fmt(o.cost)} ₽ (${o.area ? fmt(o.cost / o.area) : 0} ₽/м²)</td></tr>
        ${scrapRow}
        <tr class="grp"><td colspan="4">Цена продажи</td></tr>
        ${saleRows}
      </tbody>
    </table></div>`;
}
function renderSchemes() {
  const p = state.prices, selId = cutSel;
  document.getElementById('schemes').innerHTML = state.order.items.map((item, i) => {
    const c = calcItem(item, p);
    const sel = item.id === selId;
    return `<div class="card scheme${sel ? ' sel' : ''}" data-id="${item.id}" data-kind="${item.kind === 'door' ? 'door' : 'window'}" onclick="selectItem('${item.id}')" title="Выбрать изделие — настройки откроются в его карточке">
      <div class="scheme-head">
        <span class="win-idx">${i + 1}</span>
        <span class="t">${esc(item.name)}</span>
        <span class="s">${itemSizeText(item)}</span>
      </div>
      <div class="scheme-step">Шаг люверсов: <b>${dim(c.pts.pitch)} см</b></div>
      ${schemeSVG(item, c, 'card')}
    </div>`;
  }).join('');
}
// выбранное изделие (для подсветки карточки, схемы и раскроя); если оно удалено — выбираем первое
function syncSel() {
  const items = state.order.items;
  if (!items.length) { cutSel = null; return; }
  if (!items.some(i => i.id === cutSel)) cutSel = items[0].id;
}
/* ---------- рендер целиком ---------- */
function render() {
  sortOrderItems(state.order.items);    // дверь всегда первая, окна — по названию и числу в нём
  syncDoorZipDist(state.order);   // расстояние между молниями не может быть больше, чем позволяет ширина двери (у каждой своё)
  syncSel();
  renderOrderHead();
  renderOrderOpts();
  renderItems();
  if (pricesOpen) syncPricesUI();
  else renderPrices();
  if (planOpen) { syncPlanUI(); syncPlanHead(); }
  renderKpis();
  renderCut();
  renderSummary();
  renderSchemes();
  saveState();
}

/* ---------- действия ---------- */
// общие переключатели в «Условиях заказа»: окантовка — на весь заказ, низ — сразу всем изделиям
// (потом у каждого изделия низ можно поменять индивидуально в его карточке)
function setOrder(key, val) {
  if (key === 'tape' && TAPE_COLORS[val]) state.order.tape = val;
  else if (key === 'bottom' && (val === 'weight' || val === 'oval')) {
    state.order.bottom = val;
    for (const it of state.order.items) it.bottom = val;
  } else if (key === 'patches') {
    const n = Math.round(parseFloat(String(val).replace(',', '.')));
    state.order.patches = isFinite(n) ? Math.max(0, Math.min(999, n)) : 0;   // доп. услуга «Заплатка»: количество штук на заказ
  } else return;
  render();
}
// настройки дверей в «Условиях заказа»: применяются сразу ко всем дверям заказа
// (у каждой двери свои молния, расстояние и бока — их можно изменить в её карточке)
function setDoorOpt(key, val) {
  const doors = state.order.items.filter(i => i.kind === 'door');
  if (key === 'doorZip' && (val === 'single' || val === 'double')) {
    state.order.doorZip = val;
    for (const d of doors) d.zip = val;
  } else if (key === 'doorSides' && (val === 'round' || val === 'oval')) {
    state.order.doorSides = val;
    for (const d of doors) d.sideEyes = val;
  } else if (key === 'doorZipDist') {
    state.order.doorZipDist = clampZipDist(val, minDoorW(state.order));
    for (const d of doors) d.zipDist = clampZipDist(val, d.w);
  } else return;
  render();
}
// индивидуальные настройки одного изделия (карточка в «Окнах заказа»): низ, бока, у двери — молния и расстояние
function setItemOpt(id, key, val) {
  const item = state.order.items.find(i => i.id === id);
  if (!item) return;
  if (key === 'bottom' && (val === 'weight' || val === 'oval')) item.bottom = val;
  else if (key === 'sideEyes' && (val === 'round' || val === 'oval')) item.sideEyes = val;
  else if (key === 'zip' && (val === 'single' || val === 'double') && item.kind === 'door') item.zip = val;
  else if (key === 'zipDist' && item.kind === 'door') item.zipDist = clampZipDist(val, item.w);
  else if (key === 'skos' && item.kind !== 'door') {
    // скос — только у окна: две высоты, слева h, справа h2 (при включении вторая высота равна первой, пока её не изменили)
    item.skos = !!val;
    if (item.skos && item.h2 == null) item.h2 = item.h;
    if (!item.skos) delete item.h2;
  }
  else return;
  render();
}
function setItem(id, key, val) {
  const item = state.order.items.find(i => i.id === id);
  if (!item) return;
  if (key === 'w' || key === 'h') item[key] = clampDim(val, key === 'w' ? 100 : 200);
  else if (key === 'h2' && item.kind !== 'door' && item.skos) item.h2 = clampDim(val, item.h);   // вторая высота окна со скосом
  else if (key === 'name') item.name = String(val).trim() || 'Окно';
  render();
}
function setAddKind(kind) {
  if (!ADD_KINDS[kind]) return;
  addKind = kind;
  renderOrderHead();
}
function addItem(kind) {
  kind = ADD_KINDS[kind] ? kind : addKind;
  const cfg = ADD_KINDS[kind];
  const n = nextItemNum(kind);
  // новое изделие получает текущие общие настройки заказа, дальше их можно менять индивидуально
  const it = {
    id: uid(), name: `${cfg.label} ${n}`, w: cfg.w, h: cfg.h, kind,
    bottom: state.order.bottom === 'oval' ? 'oval' : 'weight',
    sideEyes: kind === 'door' && state.order.doorSides === 'round' ? 'round' : 'oval',
  };
  if (kind === 'door') {
    it.zip = state.order.doorZip === 'double' ? 'double' : 'single';
    it.zipDist = clampZipDist(state.order.doorZipDist, it.w);
  }
  state.order.items.push(it);
  cutSel = it.id;   // новое изделие сразу выбрано: видно его схему и настройки в карточке
  render();   // render сам ставит дверь первой и сортирует окна по названию/числу
  const el = document.querySelector(`.win[data-id="${it.id}"]`);
  if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function dupItem(id) {
  const i = state.order.items.findIndex(x => x.id === id);
  if (i < 0) return;
  // копия наследует индивидуальные настройки изделия (низ, бока, молнию и расстояние)
  const copy = Object.assign({}, state.order.items[i], { id: uid(), name: state.order.items[i].name + ' (копия)' });
  if (!copy.kind) copy.kind = /^дверь/i.test(copy.name) ? 'door' : 'window';
  if (copy.kind === 'door') copy.zipDist = clampZipDist(copy.zipDist != null ? copy.zipDist : state.order.doorZipDist, copy.w);
  state.order.items.splice(i + 1, 0, copy);
  cutSel = copy.id;
  render();
}
function delItem(id) {
  if (state.order.items.length <= 1) return;
  const i = state.order.items.findIndex(x => x.id === id);
  if (i < 0) return;
  state.order.items.splice(i, 1);
  render();
}
// setPrice/setRoll: oninput — мягкое обновление черновика (некорректный/пустой ввод не мешает печатать),
// onchange (strict=true) — при уходе из поля некорректное значение возвращает прежнее
function setPrice(key, val, strict) {
  const n = parseFloat(String(val).replace(',', '.'));
  if (!(isFinite(n) && n >= 0)) {   // вернуть прежнее значение в поле
    if (strict && pricesOpen) renderPrices();
    else if (strict && planOpen) renderPlan();
    return;
  }
  state.prices[key] = n;
  render();
}
// цена рулона: в панели вводится ₽/м², внутри храним ₽/пог.м (price = ₽/м² × ширина рулона / 100)
function setRoll(w, key, val, strict) {
  const r = state.prices.rolls.find(x => x.w === w);
  if (!r) return;
  if (key === 'active') r.active = !!val;
  else {
    const n = parseFloat(String(val).replace(',', '.'));
    if (!(isFinite(n) && n >= 0)) { if (strict && pricesOpen) renderPrices(); return; }   // вернуть прежнее значение в поле
    r.price = key === 'm2' ? n * r.w / 100 : n;
  }
  render();
}

/* ---------- история заказов: заказы, отправленные в работу ---------- */
const HIST_KEY = 'soft-windows-history-v1';
let orderHistory = loadHistory();   // снимки заказов (заказ + цены + итоги), новые сверху
let histSel = null;                 // выбранная запись в окне «История заказов»
let histOpen = false;
let lastSent = { sig: '', t: 0 };
let toastTimer = 0;

function loadHistory() {
  try {
    const arr = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (const rec of arr) {
      if (!rec || !rec.order) continue;
      const st = normalizeState({ order: rec.order, prices: rec.prices });
      if (!st) continue;
      const id = String(rec.id || '').replace(/[^a-z0-9_-]/gi, '') || ('h' + (out.length + 1));
      const status = rec.status === 'done' ? 'done' : 'work';   // старые записи без статуса — «в работе»
      out.push({
        id, savedAt: String(rec.savedAt || ''), status,
        doneAt: status === 'done' ? String(rec.doneAt || rec.savedAt || '') : null,
        order: st.order, prices: st.prices, summary: rec.summary || null,
      });
    }
    return out;
  } catch (e) { return []; }
}
function saveHistory() {
  try { localStorage.setItem(HIST_KEY, JSON.stringify(orderHistory)); } catch (e) { /* ignore */ }
}
function fmtDateTime(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}, ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
// «27.12, 14:35» — год добавляется, только если он не текущий
function fmtShortDate(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  const y = d.getFullYear() === new Date().getFullYear() ? '' : '.' + d.getFullYear();
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}${y}, ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
// временно подставляем сохранённый снимок заказа вместо текущего — для расчёта, схем и печати
function withSnapshot(rec, fn) {
  const prevState = state, prevCache = orderCache;
  state = { prices: rec.prices, order: rec.order };
  orderCache = { sig: '', o: null };
  try { return fn(); }
  finally { state = prevState; orderCache = prevCache; }
}
// итоги записи истории всегда считаются по её снимку заказа и цен — так список истории, окно заказа и отчёт совпадают
function histSummary(rec) {
  return withSnapshot(rec, () => {
    const o = calcOrder();
    return { n: o.rows.length, area: o.area, cost: o.cost, revenue: o.revenue, profit: o.profit, margin: o.margin };
  });
}
function orderWhat(order) {
  const nWin = order.items.filter(i => i.kind !== 'door').length;
  const nDoor = order.items.length - nWin;
  return [
    nWin ? `${nWin} ${plural(nWin, 'окно', 'окна', 'окон')}` : '',
    nDoor ? `${nDoor} ${plural(nDoor, 'дверь', 'двери', 'дверей')}` : '',
  ].filter(Boolean).join(' + ');
}
// статус записи истории: «в работе» (work) или «завершён» (done); завершённый заказ остаётся в истории
const HIST_OVERDUE_MS = 3 * 24 * 60 * 60 * 1000;   // заказ в работе дольше 3 дней — просрочен (подсветка красным)
function histIsDone(rec) { return rec.status === 'done'; }
function histOverdue(rec) {
  if (histIsDone(rec)) return false;
  const t = new Date(rec.savedAt).getTime();
  return isFinite(t) && Date.now() - t > HIST_OVERDUE_MS;
}
function histOverdueDays(rec) {
  const t = new Date(rec.savedAt).getTime();
  return isFinite(t) ? Math.max(1, Math.ceil((Date.now() - t) / 86400000)) : 0;
}
// бейдж в шапке — число заказов в работе; красный, если среди них есть просроченные (> 3 дней)
function updateHistoryBadge() {
  const el = document.getElementById('historyCount');
  if (!el) return;
  const active = orderHistory.filter(r => !histIsDone(r));
  el.textContent = active.length ? String(active.length) : '';
  el.hidden = !active.length;
  el.classList.toggle('warn', active.some(histOverdue));
}
function hideToast() {
  clearTimeout(toastTimer);
  const el = document.getElementById('toast');
  if (el) el.classList.remove('on');
}
function toast(msg, action) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.innerHTML = '';
  const sp = document.createElement('span');
  sp.textContent = msg;
  el.appendChild(sp);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-btn';
    b.textContent = action.label;
    b.addEventListener('click', () => { hideToast(); action.fn(); });
    el.appendChild(b);
  }
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 5000);
}
// «В работу»: снимок текущего заказа (заказ + цены + итоги) сохраняется в «Истории заказов»
function sendToWork() {
  if (!state.order.items.length) return;
  const o = calcOrder();
  const rec = {
    id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    savedAt: new Date().toISOString(),
    status: 'work', doneAt: null,
    order: JSON.parse(JSON.stringify(state.order)),
    prices: JSON.parse(JSON.stringify(state.prices)),
    summary: { n: o.rows.length, area: o.area, cost: o.cost, revenue: o.revenue, profit: o.profit, margin: o.margin },
  };
  const sig = JSON.stringify(rec.order) + '|' + JSON.stringify(rec.prices);
  const now = Date.now();
  if (lastSent.sig === sig && now - lastSent.t < 4000) {
    toast('Заказ уже отправлен в работу');
    return;
  }
  // такой же заказ уже есть в истории «в работе» — не дублируем запись и списание со склада, открываем существующую
  const orderJson = JSON.stringify(rec.order);
  const dup = orderHistory.find(r => !histIsDone(r) && JSON.stringify(r.order) === orderJson);
  if (dup) {
    lastSent = { sig, t: now };
    histSel = dup.id;
    toast(`Заказ «${dup.order.name}» уже в работе — открыта запись в истории`, { label: 'Открыть историю', fn: () => openHistory(dup.id) });
    return;
  }
  lastSent = { sig, t: now };
  orderHistory.unshift(rec);
  histSel = rec.id;
  saveHistory();
  updateHistoryBadge();
  // списание комплектующих со склада по этому заказу (плёнка, люверсы, окантовка, утяжелитель, молния)
  stockWriteOff(rec, o);
  const lack = calcStock().defs.length;
  toast(`Заказ «${rec.order.name}» отправлен в работу и сохранён в истории · списано со склада${lack ? ` (не хватает: ${lack} ${plural(lack, 'позиции', 'позиций', 'позиций')})` : ''}`, { label: 'Открыть историю', fn: () => openHistory(rec.id) });
}
// удаление записи истории: связанное списание со склада удаляется, комплектующие возвращаются в остаток
function removeHistory(id) {
  const rec = orderHistory.find(r => r.id === id);
  if (!rec) return;
  if (!confirm(`Удалить заказ «${rec.order.name}» из истории? Списание комплектующих по нему вернётся на склад.`)) return;
  orderHistory = orderHistory.filter(r => r.id !== id);
  if (histSel === id) histSel = orderHistory.length ? orderHistory[0].id : null;
  saveHistory();
  const linked = stockOps.filter(op => op.kind === 'out' && op.orderId === id);
  if (linked.length) {
    stockOps = stockOps.filter(op => !(op.kind === 'out' && op.orderId === id));
    saveStock();
    updateStockBadge();
    if (stockOpen) renderStock();
    if (reportOpen) renderReport();
  }
  updateHistoryBadge();
  renderHistory();
  toast(linked.length ? 'Заказ удалён из истории, списание возвращено на склад' : 'Заказ удалён из истории');
}
// «Завершить»: выбранный заказ уходит в статус «завершён» и остаётся в истории
function finishHistory(id) {
  const rec = orderHistory.find(r => r.id === id);
  if (!rec || histIsDone(rec)) return;
  rec.status = 'done';
  rec.doneAt = new Date().toISOString();
  saveHistory();
  updateHistoryBadge();
  renderHistory();
  toast(`Заказ «${rec.order.name}» завершён и остался в истории`);
}
// «Вернуть в работу»: завершённый заказ снова становится «в работе»
function reopenHistory(id) {
  const rec = orderHistory.find(r => r.id === id);
  if (!rec || !histIsDone(rec)) return;
  rec.status = 'work';
  rec.doneAt = null;
  saveHistory();
  updateHistoryBadge();
  renderHistory();
  toast(`Заказ «${rec.order.name}» возвращён в работу`);
}
function openHistory(id) {
  if (backupOpen) closeBackup();
  if (stockOpen) closeStock();
  if (reportOpen) closeReport();
  if (pricesOpen) closePrices();
  if (planOpen) closePlan();
  if (id && orderHistory.some(r => r.id === id)) histSel = id;
  if (!histSel || !orderHistory.some(r => r.id === histSel)) histSel = orderHistory.length ? orderHistory[0].id : null;
  histOpen = true;
  renderHistory();
  const m = document.getElementById('historyModal');
  m.hidden = false;
  document.body.classList.add('modal-open');
  const x = m.querySelector('.hist-close');
  if (x) x.focus();
}
function closeHistory() {
  histOpen = false;
  const m = document.getElementById('historyModal');
  if (m) m.hidden = true;
  document.body.classList.remove('modal-open');
}
function selectHistory(id) {
  if (!orderHistory.some(r => r.id === id)) return;
  histSel = id;
  renderHistory();
}
function renderHistory() {
  const listEl = document.getElementById('histList'), detEl = document.getElementById('histDetail'), cntEl = document.getElementById('histCount');
  if (!listEl || !detEl) return;
  const nDone = orderHistory.filter(histIsDone).length, nWork = orderHistory.length - nDone;
  if (cntEl) cntEl.textContent = !orderHistory.length ? ''
    : (!nDone ? `${orderHistory.length} ${plural(orderHistory.length, 'заказ', 'заказа', 'заказов')} в работе`
      : `${orderHistory.length} ${plural(orderHistory.length, 'заказ', 'заказа', 'заказов')} · завершено ${nDone}${nWork ? ` · в работе ${nWork}` : ''}`);
  if (!orderHistory.length) {
    listEl.innerHTML = `<div class="hist-empty">Пока пусто.<br>Заказы, отправленные в работу, появятся здесь.</div>`;
    detEl.innerHTML = `<div class="hist-empty"><b>В истории пока нет заказов.</b><br>Нажмите «В работу» у схем окон — заказ сохранится здесь вместе со схемами и итогами.<br><br><button class="btn sm primary" type="button" onclick="closeHistory()">Понятно</button></div>`;
    return;
  }
  // в списке сначала заказы «в работе» (новые сверху), затем завершённые — они уходят вниз и показываются приглушённо-серыми
  const shown = orderHistory.slice().sort((a, b) => Number(histIsDone(a)) - Number(histIsDone(b)));
  listEl.innerHTML = shown.map(rec => {
    const s = histSummary(rec);
    const done = histIsDone(rec), over = histOverdue(rec);
    const badge = done ? 'Завершён' : (over ? `Просрочен · ${histOverdueDays(rec)} дн.` : 'В работе');
    const when = done ? `завершён ${fmtShortDate(rec.doneAt || rec.savedAt)}` : MT(`в работе с ${fmtShortDate(rec.savedAt)}`, `с ${fmtShortDate(rec.savedAt)}`);
    const cls = `hist-row${rec.id === histSel ? ' on' : ''}${over ? ' overdue' : ''}${done ? ' done' : ''}`;
    return `<button type="button" class="${cls}" onclick="selectHistory('${rec.id}')">
      <span class="hist-row-top"><b>${esc(rec.order.name)}</b><span>${fmt(s.revenue)} ₽</span></span>
      <span class="hist-row-sub">${orderWhat(rec.order)} · ${n1(s.area)} м² · прибыль ${fmt(s.profit)} ₽</span>
      <span class="hist-row-foot"><span class="hist-badge ${done ? 'done' : (over ? 'overdue' : 'work')}">${badge}</span><span class="hist-row-sub${over ? ' over' : ''}">${when}</span></span>
    </button>`;
  }).join('');
  const rec = orderHistory.find(r => r.id === histSel) || orderHistory[0];
  detEl.innerHTML = renderHistDetail(rec);
}
// краткая информация о сохранённом заказе + схемы (снимок на момент отправки в работу)
function renderHistDetail(rec) {
  return withSnapshot(rec, () => {
    const p = state.prices, order = state.order, o = calcOrder();
    const tape = TAPE_COLORS[order.tape] || TAPE_COLORS.brown;
    const cells = o.rows.map(({ item, i }) => {
      const c = calcItem(item, p);
      return `<div class="card scheme hist-scheme" data-kind="${item.kind === 'door' ? 'door' : 'window'}">
        <div class="scheme-head">
          <span class="win-idx">${i + 1}</span>
          <span class="t">${esc(item.name)}</span>
          <span class="s">${itemSizeText(item)}</span>
        </div>
        <div class="scheme-step">Шаг люверсов: <b>${dim(c.pts.pitch)} см</b></div>
        ${schemeSVG(item, c, 'card')}
      </div>`;
    }).join('');
    const items = order.items.map((item, i) => `<span class="hist-item"><i>${i + 1}</i>${esc(item.name)} <small>${itemSizeText(item)}</small></span>`).join('');
    const nDoor = order.items.filter(i => i.kind === 'door').length;
    const doorFact = nDoor ? `<div><span>Двери</span><b>${nDoor} ${plural(nDoor, 'дверь', 'двери', 'дверей')} · ${doorsZipSummary(order)} · по бокам: ${doorsSidesSummary(order)}</b></div>` : '';
    const done = histIsDone(rec), over = histOverdue(rec);
    const stBadge = done ? '<span class="hist-badge done">Завершён</span>' : (over ? '<span class="hist-badge overdue">Просрочен</span>' : '<span class="hist-badge work">В работе</span>');
    const when = done
      ? `в работе с ${fmtDateTime(rec.savedAt)} · завершён ${fmtDateTime(rec.doneAt || rec.savedAt)} · дата заказа ${fmtDate(order.date)}`
      : `в работе с ${fmtDateTime(rec.savedAt)}${over ? ` · <b class="over-txt">больше 3 дней</b>` : ''} · дата заказа ${fmtDate(order.date)}`;
    const overdueNote = over ? `<div class="hist-overdue-note">Заказ в работе больше 3 дней (${histOverdueDays(rec)} дн.) — нажмите «Завершить», когда работа будет сдана.</div>` : '';
    return `<div class="hist-detail-head">
        <div>
          <div class="hist-name">${esc(order.name)} ${stBadge}</div>
          <div class="hint">${when}</div>
        </div>
        <div class="hist-actions">
          ${done
            ? `<button class="btn sm" type="button" onclick="reopenHistory('${rec.id}')" title="Вернуть заказ в работу">Вернуть в работу</button>`
            : `<button class="btn sm finish" type="button" onclick="finishHistory('${rec.id}')">Завершить</button>`}
          <button class="btn sm" type="button" onclick="printHistory('${rec.id}')">Печать (А5)</button>
          <button class="btn sm ghost danger" type="button" onclick="removeHistory('${rec.id}')">Удалить</button>
        </div>
      </div>
      ${overdueNote}
      <div class="hist-facts">
        <div><span>Изделия</span><b>${orderWhat(order)} · ${n1(o.area)} м²</b></div>
        <div><span>Окантовка</span><b>${tape.label}</b></div>
        <div><span>Низ</span><b>${bottomSummary(order, o)}</b></div>
        ${doorFact}
        <div><span>Себестоимость</span><b>${fmt(o.cost)} ₽</b></div>
        <div><span>Цена продажи</span><b>${fmt(o.revenue)} ₽</b></div>
        <div><span>Прибыль</span><b class="${o.profit < 0 ? 'neg' : 'pr'}">${fmt(o.profit)} ₽ · ${n1(o.margin)}%</b></div>
      </div>
      <div class="hist-items">${items}</div>
      <div class="hist-sub">Схемы окон</div>
      <div class="schemes hist-schemes">${cells}</div>`;
  });
}
function printHistory(id) {
  const rec = orderHistory.find(r => r.id === id);
  if (!rec) return;
  document.getElementById('printArea').innerHTML = withSnapshot(rec, () => buildPrintHTML());
  window.print();
}

/* ---------- склад комплектующих: приходы, списание по заказам, остатки ---------- */
const STOCK_KEY = 'soft-windows-stock-v1';
const FILM_WIDTHS = [140, 180, 200, 220, 240];
let stockOps = [];            // операции склада (приходы и списания по заказам), новые сверху
let stockOpen = false;

function parseQty(v) {
  const n = parseFloat(String(v == null ? '' : v).replace(',', '.'));
  return isFinite(n) && n > 0 ? n : 0;
}
const r3 = x => Math.round(x * 1000) / 1000;
// количество для склада: до 2 знаков, без лишних нулей («30», «6,5», «12,34»)
function qfmt(v) {
  let r = Math.round((+v || 0) * 100) / 100;
  if (Math.abs(r) < 0.005) r = 0;
  return r.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
}
const capFirst = s => { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
function stockId() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
// состав операции склада: плёнка по ширине рулона (м), люверсы (шт), окантовка и поворотные скобы по цветам (м / шт), утяжелитель-кант (м, общий по цветам), молния (м)
function normStockItems(raw) {
  const out = { film: {}, round: 0, oval: 0, tape: {}, skoba: {}, weight: 0, zipper: 0, strap: 0 };
  if (!raw || typeof raw !== 'object') return out;
  if (raw.film && typeof raw.film === 'object') {
    for (const k of Object.keys(raw.film)) {
      const w = parseInt(k, 10), v = parseQty(raw.film[k]);
      if (w > 0 && v > 0) out.film[w] = r3((out.film[w] || 0) + v);
    }
  }
  if (raw.tape && typeof raw.tape === 'object') {
    for (const k of Object.keys(raw.tape)) {
      const v = parseQty(raw.tape[k]);
      if (TAPE_COLORS[k] && v > 0) out.tape[k] = r3((out.tape[k] || 0) + v);
    }
  }
  if (raw.skoba && typeof raw.skoba === 'object') {
    for (const k of Object.keys(raw.skoba)) {
      const v = Math.round(parseQty(raw.skoba[k]));
      if (TAPE_COLORS[k] && v > 0) out.skoba[k] = (out.skoba[k] || 0) + v;
    }
  }
  out.round = Math.round(parseQty(raw.round));
  out.oval = Math.round(parseQty(raw.oval));
  out.weight = r3(parseQty(raw.weight));
  out.zipper = r3(parseQty(raw.zipper));
  out.strap = Math.round(parseQty(raw.strap));
  return out;
}
// цены позиций прихода (ключ — ref вида «film:140», «round», «tape:brown» …): нужны для оценки остатка по цене закупки
function normStockPrices(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const k of Object.keys(raw)) {
    const v = parseFloat(String(raw[k] == null ? '' : raw[k]).replace(',', '.'));
    if (isFinite(v) && v >= 0) out[k] = v;
  }
  return out;
}
// refs, для которых в приходе указана своя (не из «Цен и ставок») цена закупки
function normStockCustom(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const k of Object.keys(raw)) if (raw[k]) out[k] = 1;
  return out;
}
function loadStock() {
  try {
    const arr = JSON.parse(localStorage.getItem(STOCK_KEY) || '[]');
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (const rec of arr) {
      if (!rec || (rec.kind !== 'in' && rec.kind !== 'out')) continue;
      out.push({
        id: String(rec.id || '').replace(/[^a-z0-9_-]/gi, '') || ('s' + (out.length + 1)),
        kind: rec.kind,
        date: /^\d{4}-\d{2}-\d{2}$/.test(rec.date || '') ? rec.date : todayISO(),
        at: String(rec.at || ''),
        name: String(rec.name || '').slice(0, 120),
        orderId: rec.orderId ? String(rec.orderId) : '',
        total: Math.max(0, r0(parseQty(rec.total))),
        cost: rec.cost == null || rec.cost === '' ? null : Math.max(0, r0(parseQty(rec.cost))),
        prices: normStockPrices(rec.prices),
        custom: normStockCustom(rec.custom),
        items: normStockItems(rec.items),
      });
    }
    return out;
  } catch (e) { return []; }
}
function saveStock() {
  try { localStorage.setItem(STOCK_KEY, JSON.stringify(stockOps)); } catch (e) { /* ignore */ }
}
stockOps = loadStock();
// приходы — факт закупки: цены и суммы фиксируются; при загрузке один раз оцениваются только старые приходы без цен,
// а списания по заказам сверяются с историей
if (syncStockOps()) saveStock();
// остатки по всем комплектующим: куплено (приходы) − списано (заказы «В работу»)
function calcStock() {
  const zeroPos = () => ({ in: 0, out: 0, left: 0 });
  const b = { film: {}, round: zeroPos(), oval: zeroPos(), tape: {}, skoba: {}, weight: zeroPos(), zipper: zeroPos(), strap: zeroPos() };
  for (const w of FILM_WIDTHS) b.film[w] = zeroPos();
  for (const k of Object.keys(TAPE_COLORS)) { b.tape[k] = zeroPos(); b.skoba[k] = zeroPos(); }
  const add = (p, v, dir) => { if (dir === 'in') p.in += v; else p.out += v; };
  for (const op of stockOps) {
    const it = op.items, dir = op.kind;
    for (const k of Object.keys(it.film)) {
      const w = +k;
      if (!b.film[w]) b.film[w] = zeroPos();
      add(b.film[w], it.film[k], dir);
    }
    for (const k of Object.keys(it.tape)) {
      if (!b.tape[k]) b.tape[k] = zeroPos();
      add(b.tape[k], it.tape[k], dir);
    }
    for (const k of Object.keys(it.skoba || {})) {
      if (!b.skoba[k]) b.skoba[k] = zeroPos();
      add(b.skoba[k], it.skoba[k], dir);
    }
    for (const k of ['round', 'oval', 'weight', 'zipper', 'strap']) add(b[k], it[k] || 0, dir);
  }
  const fin = p => { p.in = r3(p.in); p.out = r3(p.out); p.left = r3(p.in - p.out); return p; };
  for (const w of Object.keys(b.film)) fin(b.film[w]);
  for (const k of Object.keys(b.tape)) fin(b.tape[k]);
  for (const k of Object.keys(b.skoba)) fin(b.skoba[k]);
  for (const k of ['round', 'oval', 'weight', 'zipper', 'strap']) fin(b[k]);
  const defs = [];
  const chk = (label, p, unit) => { if (p.left < -1e-9) defs.push({ label, unit, lack: Math.round(-p.left * 100) / 100 }); };
  for (const w of Object.keys(b.film).map(Number).sort((x, y) => x - y)) chk(`плёнка ${w} см`, b.film[w], 'м');
  chk('круглые люверсы 10 мм', b.round, 'шт');
  chk('овальные люверсы 42×22', b.oval, 'шт');
  for (const k of Object.keys(TAPE_COLORS)) chk(`окантовка (${TAPE_COLORS[k].label})`, b.tape[k], 'м');
  for (const k of Object.keys(TAPE_COLORS)) chk(`поворотные скобы (${skobaColor(k)})`, b.skoba[k], 'шт');
  chk('утяжелитель (кант 7 см в ассортименте)', b.weight, 'м');
  chk('молния', b.zipper, 'м');
  chk('ремешки для подвязки', b.strap, 'шт');
  return { b, defs, defCount: defs.length };
}
// что спишется со склада по заказу: плёнка по ширине рулона (длина отреза полос, м), люверсы, окантовка и поворотные скобы (в цвет заказа), утяжелитель-кант, молния
function stockItemsFromOrder(order, o) {
  const film = {}, tape = {}, skoba = {};
  for (const g of o.filmGroups) film[g.rollW] = r3((film[g.rollW] || 0) + g.lengthCm / 100);
  if (o.tapeLen > 0) tape[order.tape] = r3(o.tapeLen);
  if (o.ovalN > 0) skoba[order.tape] = o.ovalN;   // скобы — по числу овальных люверсов, в цвет окантовки
  return { film, round: o.roundN, oval: o.ovalN, tape, skoba, weight: r3(o.weightM), zipper: r3(o.zipM), strap: o.strapN };
}
// «В работу»: списание по заказу (дата заказа, название, сумма заказа, себестоимость и список комплектующих)
function stockWriteOff(rec, o) {
  const op = {
    id: stockId(), kind: 'out',
    date: rec.order.date || todayISO(), at: rec.savedAt || new Date().toISOString(),
    name: rec.order.name || 'Заказ', orderId: rec.id,
    total: r0(o.revenue), cost: r0(o.cost),
    items: stockItemsFromOrder(rec.order, o),
  };
  stockOps.unshift(op);
  saveStock();
  updateStockBadge();
  if (stockOpen) renderStock();
  return op;
}
// ссылочная цена для формы прихода — из «Цен и ставок» (пользователь может изменить её под фактическую закупку)
function refPrice(cat, key) {
  const p = state.prices;
  if (cat === 'film') { const r = p.rolls.find(x => x.w === +key); return r ? r.price : 0; }
  if (cat === 'round') return p.round;
  if (cat === 'oval') return p.oval;
  if (cat === 'tape') return p.tape;
  if (cat === 'skoba') return p.skoba;
  if (cat === 'weight') return p.weight;
  if (cat === 'zipper') return p.zipper;
  if (cat === 'strap') return p.strap;
  return 0;
}
function stockFormGroups() {
  const row = (cat, key, label, unit, step) => ({ ref: key ? `${cat}:${key}` : cat, label, unit, step, price: refPrice(cat, key) });
  return [
    { title: 'Плёнка ПВХ 700 мкм — рулоны, метры отреза', rows: FILM_WIDTHS.map(w => row('film', String(w), `Рулон ${w} см`, 'м', '0.01')) },
    { title: 'Люверсы', rows: [row('round', '', 'Круглые 10 мм', 'шт', '1'), row('oval', '', 'Овальные 42×22', 'шт', '1')] },
    { title: 'Окантовка ПВХ 10 см — по цветам', rows: Object.keys(TAPE_COLORS).map(k => row('tape', k, capFirst(TAPE_COLORS[k].label), 'м', '0.01')) },
    { title: 'Поворотные скобы — по цветам, шт', rows: Object.keys(TAPE_COLORS).map(k => row('skoba', k, `Скобы, ${skobaColor(k)}`, 'шт', '1')) },
    { title: 'Доп. услуги', rows: [row('weight', '', 'Утяжелитель — кант 7 см в ассортименте', 'м', '0.01'), row('zipper', '', 'Молния для двери', 'м', '0.01'), row('strap', '', 'Ремешки для подвязки', 'шт', '1')] },
  ];
}
function stockFormHTML() {
  const groups = stockFormGroups().map(g => `<div class="stk-grp">${esc(g.title)}</div>${g.rows.map(r => `<div class="stk-in-row">
      <span class="stk-in-name">${esc(r.label)}</span>
      <div class="inp"><input type="number" min="0" step="${r.step}" inputmode="decimal" placeholder="0" data-ref="${r.ref}" data-role="qty" oninput="updateStockTotal()" aria-label="${esc(r.label)} — количество, ${r.unit}"><span class="u">${r.unit}</span></div>
      <div class="inp"><input type="number" min="0" step="0.01" value="${Math.round((+r.price || 0) * 100) / 100}" data-ref="${r.ref}" data-role="price" oninput="updateStockTotal()" aria-label="${esc(r.label)} — цена, ₽"><span class="u">₽</span></div>
      <span class="stk-in-sum zero" data-sum="${r.ref}">—</span>
    </div>`).join('')}`).join('');
  return `<form class="stk-form" id="stockForm" onsubmit="event.preventDefault(); addStockIn();">
    <div class="stk-form-top">
      <label class="fld"><span>Дата прихода</span><input type="date" id="stkDate" value="${todayISO()}"></label>
      <label class="fld"><span>Поставщик / комментарий</span><input type="text" id="stkNote" maxlength="120" placeholder="например, закупка у поставщика"></label>
    </div>
    ${groups}
    <div class="stk-form-foot">
      <div class="stk-total">Сумма прихода: <b id="stkTotal">0 ₽</b></div>
      <button class="btn primary" type="submit" id="stockAddBtn">Добавить приход</button>
    </div>
  </form>`;
}
function setStockSum(el, sum, on) {
  if (!el) return;
  el.textContent = on ? `${fmt(sum)} ₽` : '—';
  el.classList.toggle('zero', !on);
}
// читает форму прихода: количество и цену по каждой позиции, считает суммы
function readStockForm() {
  const items = { film: {}, round: 0, oval: 0, tape: {}, skoba: {}, weight: 0, zipper: 0, strap: 0 };
  const prices = {}, custom = {};
  const form = document.getElementById('stockForm');
  let total = 0, n = 0;
  if (!form) return { items, total, n, prices, custom };
  const num = el => { const v = parseFloat(String(el && el.value != null ? el.value : '').replace(',', '.')); return isFinite(v) ? v : NaN; };
  form.querySelectorAll('[data-role="qty"]').forEach(q => {
    const ref = q.getAttribute('data-ref');
    const pEl = form.querySelector(`[data-role="price"][data-ref="${ref}"]`);
    const sumEl = form.querySelector(`[data-sum="${ref}"]`);
    const parts = ref.split(':'), cat = parts[0], key = parts[1];
    let qv = num(q);
    let pv = pEl ? num(pEl) : 0;
    if (!isFinite(pv) || pv < 0) pv = 0;
    if (!isFinite(qv) || qv <= 0) { setStockSum(sumEl, 0, false); return; }
    if (cat === 'round' || cat === 'oval' || cat === 'skoba' || cat === 'strap') qv = Math.round(qv); else qv = r3(qv);
    if (qv <= 0) { setStockSum(sumEl, 0, false); return; }
    if (cat === 'film' || cat === 'tape' || cat === 'skoba') items[cat][key] = (items[cat][key] || 0) + qv;
    else items[cat] = qv;
    prices[ref] = pv;
    // цена отличается от цены из «Цен и ставок» — запоминаем как собственную цену закупки
    if (Math.abs(pv - refPrice(cat, key || '')) > 1e-9) custom[ref] = 1;
    total += qv * pv;
    n++;
    setStockSum(sumEl, qv * pv, true);
  });
  return { items, total, n, prices, custom };
}
function updateStockTotal() {
  const el = document.getElementById('stkTotal');
  if (el) el.textContent = `${fmt(readStockForm().total)} ₽`;
}
function addStockIn() {
  const dEl = document.getElementById('stkDate'), nEl = document.getElementById('stkNote');
  const { items, total, n, prices, custom } = readStockForm();
  if (!n) { toast('Укажите количество хотя бы по одной позиции'); return; }
  const date = /^\d{4}-\d{2}-\d{2}$/.test((dEl && dEl.value) || '') ? dEl.value : todayISO();
  const op = {
    id: stockId(), kind: 'in', date, at: new Date().toISOString(),
    name: nEl ? nEl.value.trim().slice(0, 120) : '',
    orderId: '', total: r0(total), cost: null, prices, custom, items,
  };
  stockOps.unshift(op);
  saveStock();
  updateStockBadge();
  renderStock();
  toast(`Приход от ${fmtDate(date)} сохранён: ${fmt(op.total)} ₽ · ${n} ${plural(n, 'позиция', 'позиции', 'позиций')}`);
}
// удаление операции склада: списание, связанное с записью истории, удаляется вместе с ней (склад ↔ история ↔ отчёт согласованы)
function removeStockOp(id) {
  const op = stockOps.find(x => x.id === id);
  if (!op) return;
  const linked = op.kind === 'out' && op.orderId ? orderHistory.find(r => r.id === op.orderId) : null;
  const msg = op.kind === 'in'
    ? `Удалить приход от ${fmtDate(op.date)} на ${fmt(op.total)} ₽? Остатки пересчитаются.`
    : (linked
      ? `Удалить списание по заказу «${op.name}»? Запись заказа «${linked.order.name}» тоже будет удалена из истории, комплектующие вернутся в остаток.`
      : `Удалить списание по заказу «${op.name}»? Комплектующие вернутся в остаток.`);
  if (!confirm(msg)) return;
  stockOps = stockOps.filter(x => x.id !== id);
  let removedHist = false;
  if (linked) {
    orderHistory = orderHistory.filter(r => r.id !== linked.id);
    if (histSel === linked.id) histSel = orderHistory.length ? orderHistory[0].id : null;
    saveHistory();
    updateHistoryBadge();
    removedHist = true;
  }
  saveStock();
  updateStockBadge();
  renderStock();
  toast(op.kind === 'in'
    ? 'Приход удалён, остатки пересчитаны'
    : (removedHist ? 'Списание удалено, запись заказа удалена из истории, комплектующие вернулись в остаток' : 'Списание удалено, комплектующие вернулись в остаток'));
}
// список комплектующих операции — чипсами: «Плёнка 200 см — 6,5 м», «Круглые люверсы 10 мм — 17 шт» …
function stockItemChips(items) {
  const out = [];
  for (const w of Object.keys(items.film).map(Number).sort((a, b) => a - b)) out.push(`Плёнка ${w} см — ${qfmt(items.film[w])} м`);
  if (items.round) out.push(`Круглые люверсы 10 мм — ${qfmt(items.round)} шт`);
  if (items.oval) out.push(`Овальные люверсы 42×22 — ${qfmt(items.oval)} шт`);
  for (const k of Object.keys(TAPE_COLORS)) if (items.tape[k]) out.push(`Окантовка ${TAPE_COLORS[k].label} — ${qfmt(items.tape[k])} м`);
  for (const k of Object.keys(TAPE_COLORS)) if (items.skoba && items.skoba[k]) out.push(`Поворотные скобы ${skobaColor(k)} — ${qfmt(items.skoba[k])} шт`);
  if (items.weight) out.push(`Утяжелитель — кант 7 см в ассортименте — ${qfmt(items.weight)} м`);
  if (items.zipper) out.push(`Молния — ${qfmt(items.zipper)} м`);
  if (items.strap) out.push(`Ремешки для подвязки — ${qfmt(items.strap)} шт`);
  return out;
}
function stockBalRow(label, p, unit, title) {
  const neg = p.left < -1e-9;
  return `<tr>
    <td class="stk-nm">${label}</td>
    <td>${qfmt(p.in)} ${unit}</td>
    <td>${qfmt(p.out)} ${unit}</td>
    <td class="stk-left${neg ? ' neg' : ''}"${title ? ` title="${esc(title)}"` : ''}><b>${qfmt(p.left)} ${unit}</b>${neg ? `<small>не хватает ${qfmt(-p.left)} ${unit}</small>` : ''}</td>
  </tr>`;
}
function stkBalRow(label, p, unit, title) {
  const neg = p.left < -1e-9;
  return `<tr>
    <td class="stk-nm">${label}</td>
    <td>${qfmt(p.in)} ${unit}</td>
    <td>${qfmt(p.out)} ${unit}</td>
    <td class="stk-left${neg ? ' neg' : ''}"${title ? ` title="${esc(title)}"` : ''}><b>${qfmt(p.left)} ${unit}</b>${neg ? `<small>не хватает ${qfmt(-p.left)} ${unit}</small>` : ''}</td>
  </tr>`;
}
function stockBalHTML() {
  const { b, defs } = calcStock();
  const filmRows = Object.keys(b.film).map(Number).sort((x, y) => x - y)
    .map(w => stkBalRow(`${w} см`, b.film[w], 'м', `остаток ≈ ${qfmt(b.film[w].left * w / 100)} м² плёнки`)).join('');
  const hwRows = stkBalRow('Круглые 10 мм', b.round, 'шт')
    + stkBalRow('Овальные 42×22', b.oval, 'шт')
    + stkBalRow('Утяжелитель — кант 7 см в ассортименте', b.weight, 'м', 'общий остаток по всем цветам')
    + stkBalRow('Молния для двери', b.zipper, 'м')
    + stkBalRow('Ремешки для подвязки', b.strap, 'шт');
  const colorRow = (key, text, p, unit) => stkBalRow(`<span class="stk-sw" style="background:${TAPE_COLORS[key].hex}"></span>${text}`, p, unit);
  const tapeRows = Object.keys(TAPE_COLORS)
    .map(k => colorRow(k, capFirst(TAPE_COLORS[k].label), b.tape[k], 'м')).join('');
  const skobaRows = Object.keys(TAPE_COLORS)
    .map(k => colorRow(k, capFirst(skobaColor(k)), b.skoba[k], 'шт')).join('');
  const alert = defs.length
    ? `<div class="stk-alert">Не хватает на складе: ${defs.map(d => `${esc(d.label)} — ${qfmt(d.lack)} ${d.unit}`).join(' · ')}</div>`
    : '';
  return `${alert}<div class="stk-bal">
    <section class="stk-card"><h3 data-mshort="Плёнка ПВХ, рулоны">Плёнка ПВХ 700 мкм, рулоны — метры отреза</h3>
      <div class="stk-tbl-wrap"><table class="stk-tbl"><thead><tr><th>Рулон</th><th>Куплено</th><th>Списано</th><th>Остаток</th></tr></thead><tbody>${filmRows}</tbody></table></div></section>
    <section class="stk-card"><h3 data-mshort="Комплектующие">Люверсы, утяжелитель, молния, ремешки</h3>
      <div class="stk-tbl-wrap"><table class="stk-tbl"><thead><tr><th>Комплектующее</th><th>Куплено</th><th>Списано</th><th>Остаток</th></tr></thead><tbody>${hwRows}</tbody></table></div></section>
    <section class="stk-card"><h3 data-mshort="Окантовка ПВХ">Окантовка ПВХ 10 см — по цветам</h3>
      <div class="stk-tbl-wrap"><table class="stk-tbl"><thead><tr><th>Цвет</th><th>Куплено</th><th>Списано</th><th>Остаток</th></tr></thead><tbody>${tapeRows}</tbody></table></div></section>
    <section class="stk-card"><h3 data-mshort="Скобы по цветам, шт">Поворотные скобы — по цветам, шт</h3>
      <div class="stk-tbl-wrap"><table class="stk-tbl"><thead><tr><th>Цвет</th><th>Куплено</th><th>Списано</th><th>Остаток</th></tr></thead><tbody>${skobaRows}</tbody></table></div></section>
  </div>`;
}
// запись журнала: приход (дата, сумма, список купленного) или списание по заказу (дата и сумма заказа, список комплектующих)
function stockOpHTML(op) {
  const chips = stockItemChips(op.items).map(c => `<span class="stk-chip">${esc(c)}</span>`).join('') || '<span class="hint">—</span>';
  const del = `<button class="stk-op-del" type="button" title="Удалить запись" aria-label="Удалить запись" onclick="removeStockOp('${op.id}')">✕</button>`;
  if (op.kind === 'in') {
    return `<div class="stk-op in">
      <div class="stk-op-top"><span class="stk-tag in">Приход</span><b class="stk-op-date">${fmtDate(op.date)}</b><span class="stk-op-sum">${fmt(op.total)} ₽</span>${del}</div>
      ${op.name ? `<div class="stk-op-sub">${esc(op.name)}</div>` : ''}
      <div class="stk-chips">${chips}</div>
    </div>`;
  }
  return `<div class="stk-op out">
    <div class="stk-op-top"><span class="stk-tag out">Списание</span><b class="stk-op-date">${fmtDate(op.date)}</b><span class="stk-op-sum">сумма заказа ${fmt(op.total)} ₽</span>${del}</div>
    <div class="stk-op-sub">Заказ «${esc(op.name)}»${op.cost != null ? ` · себестоимость ${fmt(op.cost)} ₽` : ''}</div>
    <div class="stk-chips">${chips}</div>
  </div>`;
}
function renderStock() {
  const el = document.getElementById('stockBody');
  if (!el) return;
  const { defs } = calcStock();
  const cnt = document.getElementById('stockCount');
  if (cnt) cnt.textContent = defs.length
    ? `не хватает ${defs.length} ${plural(defs.length, 'позиции', 'позиций', 'позиций')}`
    : MT('приходы, списания по заказам и остатки', 'приходы, списания, остатки');
  const journal = stockOps.length
    ? stockOps.map(stockOpHTML).join('')
    : `<div class="hist-empty">${MT('Журнал пуст.<br>Внесите приход или отправьте заказ «В работу»: расход по заказу спишется автоматически.',
      'Журнал пуст.<br>Внесите приход или отправьте заказ «В работу».')}</div>`;
  el.innerHTML = `
    <div class="stk-sec"><div class="stk-h"><h3>Остатки на складе</h3></div>${stockBalHTML()}</div>
    <div class="stk-cols">
      <section class="stk-sec"><div class="stk-h"><h3>Добавить приход</h3></div>${stockFormHTML()}</section>
      <section class="stk-sec"><div class="stk-h"><h3>Журнал склада</h3></div><div class="stk-ops" id="stockOps">${journal}</div></section>
    </div>`;
  applyShortTexts(el);
  updateStockTotal();
}
function updateStockBadge() {
  const el = document.getElementById('stockAlert');
  if (!el) return;
  const n = calcStock().defs.length;
  el.textContent = n ? String(n) : '';
  el.hidden = !n;
  const btn = document.getElementById('stockBtn');
  if (btn) btn.title = n
    ? `Склад комплектующих: не хватает ${n} ${plural(n, 'позиции', 'позиций', 'позиций')}`
    : 'Склад комплектующих: приходы, списания по заказам, остатки';
}
function openStock() {
  if (backupOpen) closeBackup();
  if (histOpen) closeHistory();
  if (reportOpen) closeReport();
  if (pricesOpen) closePrices();
  if (planOpen) closePlan();
  stockOpen = true;
  renderStock();
  const m = document.getElementById('stockModal');
  m.hidden = false;
  document.body.classList.add('modal-open');
  const x = m.querySelector('.hist-close');
  if (x) x.focus();
}
function closeStock() {
  stockOpen = false;
  const m = document.getElementById('stockModal');
  if (m) m.hidden = true;
  document.body.classList.remove('modal-open');
}

/* ---------- отчёт: сальдо склада, остаток товара на сумму, продажи, расходы, прибыль, оборот ---------- */
const REPORT_GROUPS = [
  ['film', 'Плёнка ПВХ 700 мкм'],
  ['eyes', 'Люверсы'],
  ['tape', 'Окантовка ПВХ'],
  ['skoba', 'Поворотные скобы'],
  ['weight', 'Утяжелитель (кант 7 см)'],
  ['zipper', 'Молния для двери'],
  ['strap', 'Ремешки для подвязки'],
];
let reportOpen = false;

// перебор позиций операции склада: fn(ref, qty), ref — «film:140», «tape:brown», «round» …
function eachStockRef(items, fn) {
  if (!items) return;
  for (const k of Object.keys(items.film || {})) fn(`film:${k}`, items.film[k]);
  if (items.round) fn('round', items.round);
  if (items.oval) fn('oval', items.oval);
  for (const k of Object.keys(items.tape || {})) fn(`tape:${k}`, items.tape[k]);
  for (const k of Object.keys(items.skoba || {})) fn(`skoba:${k}`, items.skoba[k]);
  if (items.weight) fn('weight', items.weight);
  if (items.zipper) fn('zipper', items.zipper);
  if (items.strap) fn('strap', items.strap);
}
// цена прихода для позиции — зафиксированная в приходе на дату внесения (факт закупки).
// «Цены и ставки» на неё не влияют: новые цены действуют только для следующих приходов и заказов.
// Только у старых приходов без цен (до фиксации) цена один раз подставляется из «Цен и ставок» и сохраняется.
function stockInPrice(op, ref) {
  const stored = op && op.prices && Object.prototype.hasOwnProperty.call(op.prices, ref) ? +op.prices[ref] : NaN;
  if (isFinite(stored) && stored >= 0) return stored;
  const [cat, key] = ref.split(':');
  const rp = +refPrice(cat, key || '');
  return isFinite(rp) ? rp : 0;
}
// суммы операций склада приводим в соответствие с историей:
//  • приход — факт закупки: цены и сумма фиксируются при внесении и больше не переоцениваются
//    (старый приход без цен один раз оцениваем по «Ценам и ставкам» и сохраняем);
//  • списание по заказу — сумма и себестоимость связанной записи истории.
function syncStockOps() {
  let changed = false;
  for (const op of stockOps) {
    if (op.kind === 'in') {
      const prices = op.prices || (op.prices = {});
      let total = 0;
      eachStockRef(op.items, (ref, qty) => {
        const has = Object.prototype.hasOwnProperty.call(prices, ref);
        const cur = has ? +prices[ref] : NaN;
        if (!has || !isFinite(cur) || cur < 0) {
          prices[ref] = stockInPrice(op, ref);   // старый приход без цен — один раз по «Ценам и ставкам»
          changed = true;
        }
        total += qty * prices[ref];
      });
      const t = r0(total);
      if (op.total !== t) { op.total = t; changed = true; }
    } else if (op.orderId) {
      const rec = orderHistory.find(r => r.id === op.orderId);
      if (rec) {
        const s = histSummary(rec);
        const t = r0(s.revenue), c = r0(s.cost);
        if (op.total !== t || op.cost !== c) { op.total = t; op.cost = c; changed = true; }
      }
    }
  }
  return changed;
}
// справочная цена позиции из «Цен и ставок»
function reportRefPrice(ref) {
  const [cat, key] = ref.split(':');
  return +refPrice(cat, key || '') || 0;
}

// все цифры отчёта: склад (сальдо, остаток на сумму) + заказы из истории (оборот, расходы, прибыль)
function reportData() {
  const { b, defs } = calcStock();
  const rows = [];
  const groups = {};
  // 1) приходы — факт закупки: количество и сумма по зафиксированным в приходе ценам на дату внесения
  //    («Цены и ставки» на уже внесённые приходы не влияют — новые цены действуют для следующих заказов и приходов)
  const inQ = {}, inS = {};
  for (const op of stockOps) {
    if (op.kind !== 'in') continue;
    eachStockRef(op.items, (ref, qty) => {
      if (!(qty > 0)) return;
      const price = stockInPrice(op, ref);
      inQ[ref] = (inQ[ref] || 0) + qty;
      inS[ref] = (inS[ref] || 0) + qty * price;
    });
  }
  // 2) списания: по заказам из истории — себестоимость материалов из сметы (как в «Расходах и прибыли»),
  //    поэтому «Расход» склада, «материалы» в прибыли и суммы в истории совпадают до рубля;
  //    списания без записи истории — по цене позиции
  const recById = {};
  for (const rec of orderHistory) recById[rec.id] = rec;
  const outLinked = {}, outOrphanQ = {}, outOrderIds = {};
  let orphanN = 0;
  for (const op of stockOps) {
    if (op.kind !== 'out') continue;
    const rec = op.orderId && recById[op.orderId];
    if (rec) {
      if (outOrderIds[rec.id]) continue;   // заказ учитывается один раз, даже если списаний по нему несколько
      outOrderIds[rec.id] = 1;
      const o = withSnapshot(rec, () => calcOrder());
      const add = (ref, v) => { if (v > 0) outLinked[ref] = (outLinked[ref] || 0) + v; };
      for (const g of o.filmGroups) add(`film:${g.rollW}`, g.cost);
      add(`tape:${rec.order.tape}`, o.tapeC);
      add('round', o.roundC); add('oval', o.ovalC);
      add(`skoba:${rec.order.tape}`, o.skobaC);
      add('weight', o.weightC); add('zipper', o.zipC); add('strap', o.strapC);
    } else {
      orphanN++;
      eachStockRef(op.items, (ref, qty) => { if (qty > 0) outOrphanQ[ref] = (outOrphanQ[ref] || 0) + qty; });
    }
  }
  const addPos = (gkey, ref, label, p, unit) => {
    if (!(p.in > 0) && !(p.out > 0) && Math.abs(p.left) < 1e-9) return;
    const listPrice = reportRefPrice(ref);
    const qIn = inQ[ref] || 0, sIn = inS[ref] || 0;
    const avg = qIn > 0 ? sIn / qIn : listPrice;   // средняя цена закупки по приходам
    const inSum = r0(sIn);
    // расход — себестоимость материалов по заказам из истории (как «материалы» в прибыли); списания-сироты — по прайсу
    const outSum = r0((outLinked[ref] || 0) + (outOrphanQ[ref] || 0) * listPrice);
    const val = inSum - outSum;    // сальдо по позиции = приход − расход (в рублях)
    rows.push({ group: gkey, ref, label, unit, inQ: p.in, outQ: p.out, left: p.left, price: avg, inSum, outSum, val });
    const g = groups[gkey] || (groups[gkey] = { key: gkey, title: (REPORT_GROUPS.find(x => x[0] === gkey) || [gkey, gkey])[1], inSum: 0, outSum: 0, val: 0 });
    g.inSum += inSum; g.outSum += outSum; g.val += val;
  };
  for (const w of Object.keys(b.film).map(Number).sort((x, y) => x - y)) addPos('film', `film:${w}`, `Плёнка ${w} см`, b.film[w], 'м');
  addPos('eyes', 'round', 'Круглые люверсы 10 мм', b.round, 'шт');
  addPos('eyes', 'oval', 'Овальные люверсы 42×22', b.oval, 'шт');
  for (const k of Object.keys(TAPE_COLORS)) addPos('tape', `tape:${k}`, `Окантовка ${TAPE_COLORS[k].label}`, b.tape[k], 'м');
  for (const k of Object.keys(TAPE_COLORS)) addPos('skoba', `skoba:${k}`, `Поворотные скобы ${skobaColor(k)}`, b.skoba[k], 'шт');
  addPos('weight', 'weight', 'Утяжелитель — кант 7 см в ассортименте', b.weight, 'м');
  addPos('zipper', 'zipper', 'Молния для двери', b.zipper, 'м');
  addPos('strap', 'strap', 'Ремешки для подвязки', b.strap, 'шт');
  const sum = (arr, f) => arr.reduce((a, x) => a + (f(x) || 0), 0);
  const stock = {
    rows,
    groups: REPORT_GROUPS.map(([k]) => groups[k]).filter(Boolean),
    inSum: sum(rows, r => r.inSum),
    outSum: sum(rows, r => r.outSum),
    val: sum(rows, r => r.val),
    positions: rows.length,
    inOps: stockOps.filter(o => o.kind === 'in'),
    outOps: stockOps.filter(o => o.kind === 'out'),
    spent: sum(rows, r => r.inSum),   // стоимость приходов по ценам закупки (сходится с «Приходом» в сальдо)
    lacks: defs,
    noOutN: orderHistory.filter(r => !outOrderIds[r.id]).length,   // старые записи истории без списания со склада
    orphanN,                                                        // списания без записи в истории
    roundNote: rows.some(r => r.val !== r0(r.left * r.price)),      // «сумма» строки ≠ «остаток × средняя цена закупки»
  };
  // заказы из «Истории заказов» (заказ и применённые цены; при «Применить» история пересчитывается по новым ценам)
  const orders = orderHistory.map(rec => {
    const s = histSummary(rec);
    const full = withSnapshot(rec, () => calcOrder());
    const revenue = r0(s.revenue), cost = r0(s.cost), profit = r0(s.profit);
    const tax = Math.max(0, revenue - cost - profit);    // прибыль в смете уже после налога
    return {
      rec, id: rec.id, name: rec.order.name || 'Заказ', date: rec.order.date || '',
      done: histIsDone(rec), overdue: histOverdue(rec),
      n: s.n, area: s.area || 0, revenue, cost, profit, tax,
      materials: r0(full.materials), labor: r0(full.work), packaging: r0(full.packaging),
      margin: revenue ? profit / revenue * 100 : 0,
    };
  });
  const doneOrders = orders.filter(o => o.done), workOrders = orders.filter(o => !o.done);
  const sales = {
    orders, doneN: doneOrders.length, workN: workOrders.length,
    doneSum: sum(doneOrders, o => o.revenue), workSum: sum(workOrders, o => o.revenue),
    n: orders.length, area: sum(orders, o => o.area),
    revenue: sum(orders, o => o.revenue), cost: sum(orders, o => o.cost), profit: sum(orders, o => o.profit),
    tax: sum(orders, o => o.tax), materials: sum(orders, o => o.materials), labor: sum(orders, o => o.labor),
    packaging: sum(orders, o => o.packaging),
  };
  sales.margin = sales.revenue ? sales.profit / sales.revenue * 100 : 0;
  return { stock, sales };
}
function reportHTML(d) {
  const { stock, sales } = d;
  const ordWord = n => plural(n, 'заказ', 'заказа', 'заказов');
  const fn = v => fmt(v).replace(/^-/, '−');          // минус — типографский (−), а не дефис
  const rub = v => `${fn(v)} ₽`;
  const negTxt = v => (v ? `−${fmt(Math.abs(v))} ₽` : '0 ₽');
  const kpi = (label, value, sub, cls) => `<div class="rep-kpi${cls ? ' ' + cls : ''}"><span>${label}</span><b>${value}</b><small>${sub}</small></div>`;
  const salesSub = sales.n
    ? `завершено ${sales.doneN}: ${rub(sales.doneSum)} · в работе ${sales.workN}: ${rub(sales.workSum)}`
    : 'заказов в истории пока нет';
  const kpis = `<div class="rep-kpis">
    ${kpi(MT('Оборот (продажи)', 'Оборот'), rub(sales.revenue), salesSub)}
    ${kpi(MT('Расходы (себестоимость)', 'Расходы'), rub(sales.cost), MT(`материалы ${rub(sales.materials)} · работа ${rub(sales.labor)} · упаковка ${rub(sales.packaging)}`, `мат. ${rub(sales.materials)} · раб. ${rub(sales.labor)} · упак. ${rub(sales.packaging)}`))}
    ${kpi('Прибыль', rub(sales.profit), `маржа ${n1(sales.margin)} % · налог ${rub(sales.tax)}`, sales.profit < 0 ? 'neg' : (sales.profit > 0 ? 'pr' : ''))}
    ${kpi(MT('Остаток товара на сумму', 'Остаток товара'), rub(stock.val), stock.positions ? MT(`сальдо склада · ${stock.positions} ${plural(stock.positions, 'позиция', 'позиции', 'позиций')}${stock.lacks.length ? ` · не хватает ${stock.lacks.length}` : ''}`, `${stock.positions} ${plural(stock.positions, 'позиция', 'позиции', 'позиций')}${stock.lacks.length ? ` · не хватает ${stock.lacks.length}` : ''}`) : 'склад пуст', stock.val < 0 ? 'neg' : '')}
    ${kpi(MT('Закуплено (приходы)', 'Закуплено'), rub(stock.spent), MT(`${stock.inOps.length} ${plural(stock.inOps.length, 'приход', 'прихода', 'приходов')} · списаний по заказам: ${stock.outOps.length}`, `${stock.inOps.length} ${plural(stock.inOps.length, 'приход', 'прихода', 'приходов')} · списаний: ${stock.outOps.length}`))}
  </div>`;
  const saldo = stock.groups.length
    ? `<div class="rep-tbl-wrap"><table class="rep-tbl" id="repSaldo">
        <thead><tr><th>Группа</th><th class="num">Приход, ₽</th><th class="num">Расход, ₽</th><th class="num">Сальдо, ₽</th></tr></thead>
        <tbody>${stock.groups.map(g => `<tr><td>${esc(g.title)}</td><td class="num">${fn(g.inSum)}</td><td class="num">${fn(g.outSum)}</td><td class="num${g.val < 0 ? ' negv' : ''}"><b>${fn(g.val)}</b></td></tr>`).join('')}</tbody>
        <tfoot><tr><td>Итого</td><td class="num">${fn(stock.inSum)}</td><td class="num">${fn(stock.outSum)}</td><td class="num${stock.val < 0 ? ' negv' : ''}">${fn(stock.val)}</td></tr></tfoot>
      </table></div>`
    : `<div class="rep-empty">${MT('Движения по складу пока нет: внесите приход в разделе «Склад» или отправьте заказ «В работу» — комплектующие спишутся автоматически.',
      'Движений по складу нет: внесите приход в «Складе» или отправьте заказ «В работу».')}</div>`;
  const pl = `<table class="rep-pl" id="repPl"><tbody>
      <tr><td>Оборот (выручка)</td><td class="num"><b>${rub(sales.revenue)}</b></td></tr>
      <tr class="minus"><td>Себестоимость</td><td class="num">${negTxt(sales.cost)}</td></tr>
      <tr class="sub"><td>материалы</td><td class="num">${rub(sales.materials)}</td></tr>
      <tr class="sub"><td>работа</td><td class="num">${rub(sales.labor)}</td></tr>
      <tr class="sub last"><td>упаковка</td><td class="num">${rub(sales.packaging)}</td></tr>
      <tr class="minus"><td>Налог</td><td class="num">${negTxt(sales.tax)}</td></tr>
      <tr class="tot"><td>Прибыль</td><td class="num ${sales.profit < 0 ? 'negv' : 'pr'}">${rub(sales.profit)}</td></tr>
      <tr class="sub last"><td>${MT('Рентабельность (маржа)', 'Маржа')}</td><td class="num">${n1(sales.margin)} %</td></tr>
    </tbody></table>`;
  const posTbl = stock.positions
    ? `<div class="rep-tbl-wrap"><table class="rep-tbl rep-pos" id="repPos">
        <thead><tr><th>Позиция</th><th class="num">Куплено</th><th class="num">Списано</th><th class="num">Остаток</th><th class="num">Цена, ₽</th><th class="num">Сумма, ₽</th></tr></thead>
        <tbody>${stock.rows.map(r => {
          const lack = r.left < -1e-9;
          return `<tr><td>${esc(r.label)}</td><td class="num">${qfmt(r.inQ)} ${r.unit}</td><td class="num">${qfmt(r.outQ)} ${r.unit}</td><td class="num${lack ? ' neg' : ''}"><b>${qfmt(r.left)} ${r.unit}</b>${lack ? `<small>не хватает ${qfmt(-r.left)} ${r.unit}</small>` : ''}</td><td class="num">${qfmt(r.price)}</td><td class="num${r.val < 0 ? ' negv' : ''}">${fn(r.val)}</td></tr>`;
        }).join('')}</tbody>
        <tfoot><tr><td colspan="5">${MT('Остаток товара на сумму', 'Остаток на сумму')}</td><td class="num${stock.val < 0 ? ' negv' : ''}">${rub(stock.val)}</td></tr></tfoot>
      </table></div>`
    : `<div class="rep-empty">${MT('На складе пока нет остатков: внесите приход в разделе «Склад» или отправьте заказ «В работу».',
      'Остатков нет: внесите приход в «Складе» или отправьте заказ «В работу».')}</div>`;
  const ordTbl = sales.orders.length
    ? `<div class="rep-tbl-wrap"><table class="rep-tbl rep-orders" id="repOrders">
        <thead><tr><th>Заказ</th><th>Дата</th><th>Статус</th><th class="num">Оборот, ₽</th><th class="num">Расходы, ₽</th><th class="num">Прибыль, ₽</th><th class="num">Маржа</th></tr></thead>
        <tbody>${sales.orders.map(o => `<tr><td>${esc(o.name)}</td><td class="rep-date">${fmtDate(o.date)}</td><td><span class="hist-badge ${o.done ? 'done' : (o.overdue ? 'overdue' : 'work')}">${o.done ? 'Завершён' : (o.overdue ? 'Просрочен' : 'В работе')}</span></td><td class="num">${fn(o.revenue)}</td><td class="num">${fn(o.cost)}</td><td class="num${o.profit < 0 ? ' negv' : ' pr'}">${fn(o.profit)}</td><td class="num">${n1(o.margin)} %</td></tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="3">Итого · ${sales.n} ${ordWord(sales.n)}</td><td class="num">${fn(sales.revenue)}</td><td class="num">${fn(sales.cost)}</td><td class="num${sales.profit < 0 ? ' negv' : ' pr'}">${fn(sales.profit)}</td><td class="num">${n1(sales.margin)} %</td></tr></tfoot>
      </table></div>`
    : `<div class="rep-empty">${MT('Заказов в истории пока нет. Нажмите «В работу» у схем — заказ попадёт в историю и в отчёт.',
      'Заказов пока нет. Нажмите «В работу» у схем — заказ попадёт в историю и отчёт.')}</div>`;
  return `${kpis}
    <div class="rep-cols">
      <section class="rep-sec"><div class="rep-h"><h3>Сальдо склада</h3></div>${saldo}</section>
      <section class="rep-sec"><div class="rep-h"><h3>Расходы и прибыль</h3></div>${pl}</section>
    </div>
    <section class="rep-sec"><div class="rep-h"><h3>Остатки по позициям</h3></div>${posTbl}</section>
    <section class="rep-sec"><div class="rep-h"><h3>Продажи и заказы</h3></div>${ordTbl}</section>`;
}
function renderReport() {
  const body = document.getElementById('reportBody');
  if (!body) return;
  const d = reportData();
  const cnt = document.getElementById('reportCount');
  if (cnt) cnt.textContent = (!orderHistory.length && !stockOps.length)
    ? 'данных пока нет'
    : MT(`${d.sales.n} ${plural(d.sales.n, 'заказ', 'заказа', 'заказов')} · ${stockOps.length} ${plural(stockOps.length, 'операция', 'операции', 'операций')} склада`,
         `${d.sales.n} ${plural(d.sales.n, 'заказ', 'заказа', 'заказов')} · ${stockOps.length} ${plural(stockOps.length, 'операция', 'операции', 'операций')}`);
  body.innerHTML = reportHTML(d);
}
function openReport() {
  if (backupOpen) closeBackup();
  if (histOpen) closeHistory();
  if (stockOpen) closeStock();
  if (pricesOpen) closePrices();
  if (planOpen) closePlan();
  reportOpen = true;
  renderReport();
  const m = document.getElementById('reportModal');
  if (!m) return;
  m.hidden = false;
  document.body.classList.add('modal-open');
  const x = m.querySelector('.hist-close');
  if (x) x.focus();
}
function closeReport() {
  reportOpen = false;
  const m = document.getElementById('reportModal');
  if (m) m.hidden = true;
  document.body.classList.remove('modal-open');
}

/* ---------- печать: все схемы на одном листе А5 ---------- */
function printLayout(n) {
  const cols = n <= 3 ? n : (n === 4 ? 2 : 3);
  return { cols, rows: Math.ceil(n / cols) };
}
function buildPrintHTML() {
  const p = state.prices, o = calcOrder(), order = state.order;
  const items = order.items;
  const { cols, rows } = printLayout(items.length);
  const cells = items.map((item) => {
    const c = calcItem(item, p);
    return `<div class="p-cell">
      <div class="p-cap"><b>${esc(item.name)}</b><span>${itemSizeText(item)}${item.kind === 'door' ? ' · дверь' : ''} · шаг люверсов ${dim(c.pts.pitch)} см · ремешки ${c.strapN} шт${c.ovalN > 0 ? ` · скобы ${c.ovalN} шт` : ''}</span></div>
      <div class="p-svg">${schemeSVG(item, c, 'print')}</div>
    </div>`;
  }).join('');
  const tape = TAPE_COLORS[order.tape] || TAPE_COLORS.brown;
  const sub = [
    `дата заказа ${fmtDate(order.date)}`,
    orderWhat(order),
    `${n1(o.area)} м²`,
    `окантовка ${tape.label}`,
    `низ: ${bottomSummary(order, o)}`,
  ].join(' · ');
  return `<section class="p-page">
    <div class="p-head">
      <div class="p-title">
        <b>${esc(order.name || 'Заказ')}</b>
        <span>${sub}</span>
      </div>
      <div class="p-brand">
        <b>Калькулятор мягких окон</b>
        <a href="${SITE_HREF}">${SITE_TEXT}</a>
      </div>
    </div>
    <div class="p-grid" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:repeat(${rows},minmax(0,1fr))">${cells}</div>
  </section>`;
}
function printOrder() {
  if (!state.order.items.length) return;
  document.getElementById('printArea').innerHTML = buildPrintHTML();
  window.print();
}
window.addEventListener('afterprint', () => { document.getElementById('printArea').innerHTML = ''; });

/* ---------- данные и приложение: резервная копия (JSON), установка (PWA) ----------
   Копия — снимок всех данных браузера в одном JSON-файле (см. «Схема_данных_и_синхронизация.md»):
   { app: 'soft-windows-calc', schemaVersion: 1, exportedAt, data: { current: { prices, order }, history: [...], stockOps: [...] } }.
   Эта же схема — основа для будущей облачной синхронизации: текущий заказ и цены, история заказов, журнал складских операций. */
const BACKUP_APP = 'soft-windows-calc';
const BACKUP_VERSION = 1;
const IMPORT_FLAG = 'soft-windows-imported';
let backupOpen = false;
let pwaInstallPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  pwaInstallPrompt = e;
  if (backupOpen) renderBackup();
});
window.addEventListener('appinstalled', () => {
  pwaInstallPrompt = null;
  if (backupOpen) renderBackup();
  toast('Приложение установлено на устройство');
});
function backupFileStamp() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}_${pad2(d.getHours())}${pad2(d.getMinutes())}`;
}
function backupFileName() { return `soft-windows-backup-${backupFileStamp()}.json`; }
function collectBackup() {
  return {
    app: BACKUP_APP,
    schemaVersion: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      current: JSON.parse(JSON.stringify(state)),
      history: JSON.parse(JSON.stringify(orderHistory)),
      stockOps: JSON.parse(JSON.stringify(stockOps)),
    },
  };
}
function parseBackup(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { error: 'файл не является резервной копией' };
  if (obj.app !== BACKUP_APP) return { error: 'неизвестный формат файла' };
  if (obj.schemaVersion !== BACKUP_VERSION) return { error: `неподдерживаемая версия копии: ${obj.schemaVersion}` };
  const d = obj.data;
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { error: 'в копии нет данных' };
  const st = normalizeState(d.current);
  if (!st) return { error: 'нет текущего заказа и цен' };
  if (!Array.isArray(d.history)) return { error: 'нет истории заказов' };
  if (!Array.isArray(d.stockOps)) return { error: 'нет склада' };
  if (d.history.some(r => !r || typeof r !== 'object' || Array.isArray(r) || !r.order || typeof r.order !== 'object')) return { error: 'история заказов повреждена' };
  if (d.stockOps.some(r => !r || typeof r !== 'object' || Array.isArray(r) || (r.kind !== 'in' && r.kind !== 'out'))) return { error: 'склад повреждён' };
  return { state: st, history: d.history, stockOps: d.stockOps };
}
function backupMsg(text, isErr) {
  const el = document.getElementById('backupMsg');
  if (!el) return;
  el.textContent = text || '';
  el.hidden = !text;
  el.classList.toggle('err', !!isErr);
}
function exportBackup() {
  const obj = collectBackup();
  const name = backupFileName();
  const txt = JSON.stringify(obj, null, 2);
  try {
    const blob = new Blob([txt], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (e) {
    backupMsg('Не удалось сохранить копию', true);
    toast('Не удалось сохранить резервную копию');
    return { ok: false, name };
  }
  backupMsg(`Копия сохранена: ${name}`, false);
  toast(`Резервная копия сохранена: ${name}`);
  return { ok: true, name, bytes: txt.length };
}
// загрузка копии в localStorage (без reload — reload делает onBackupFile после подтверждения)
function importBackupObject(obj) {
  const res = parseBackup(obj);
  if (res.error) {
    backupMsg('Копия не загружена: ' + res.error, true);
    toast('Копия не загружена: ' + res.error);
    return { ok: false, error: res.error };
  }
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(res.state));
    localStorage.setItem(HIST_KEY, JSON.stringify(res.history));
    localStorage.setItem(STOCK_KEY, JSON.stringify(res.stockOps));
    try { localStorage.removeItem(OLD_KEYS[0]); } catch (e) { /* ignore */ }
    sessionStorage.setItem(IMPORT_FLAG, '1');
  } catch (e) {
    backupMsg('Не удалось сохранить данные из копии', true);
    toast('Не удалось сохранить данные из копии');
    return { ok: false, error: 'ошибка сохранения' };
  }
  return { ok: true, history: res.history.length, stockOps: res.stockOps.length };
}
function onBackupFile(e) {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    let obj;
    try { obj = JSON.parse(String(reader.result || '')); }
    catch (err) {
      backupMsg('Копия не загружена: файл повреждён (не JSON)', true);
      toast('Копия не загружена: файл повреждён');
      return;
    }
    const res = parseBackup(obj);
    if (res.error) {
      backupMsg('Копия не загружена: ' + res.error, true);
      toast('Копия не загружена: ' + res.error);
      return;
    }
    const ok = confirm(`Загрузить копию и заменить все данные этого браузера?\n\nСейчас: заказов в истории — ${orderHistory.length}, операций склада — ${stockOps.length}.\nВ копии: заказов в истории — ${res.history.length}, операций склада — ${res.stockOps.length}.\n\nБудут заменены текущий заказ и цены, история и склад.`);
    if (!ok) { backupMsg('Загрузка копии отменена', false); return; }
    const r = importBackupObject(obj);
    if (r && r.ok) location.reload();
  };
  reader.onerror = () => {
    backupMsg('Не удалось прочитать файл копии', true);
    toast('Не удалось прочитать файл копии');
  };
  reader.readAsText(file);
}
function backupPwaState() {
  const standalone = !!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true);
  const sw = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  return { standalone, sw, canInstall: !!pwaInstallPrompt };
}
function installApp() {
  if (!pwaInstallPrompt) return;
  const p = pwaInstallPrompt;
  pwaInstallPrompt = null;
  try {
    p.prompt();
    if (p.userChoice && p.userChoice.then) p.userChoice.then(() => { if (backupOpen) renderBackup(); });
  } catch (e) { /* ignore */ }
}
function renderBackup() {
  const body = document.getElementById('backupBody');
  if (!body) return;
  const nWork = orderHistory.filter(r => !histIsDone(r)).length, nDone = orderHistory.length - nWork, nOps = stockOps.length;
  const cnt = document.getElementById('backupCount');
  if (cnt) cnt.textContent = MT(`${orderHistory.length} ${plural(orderHistory.length, 'заказ', 'заказа', 'заказов')} в истории · ${nOps} ${plural(nOps, 'операция', 'операции', 'операций')} склада`,
    `${orderHistory.length} ${plural(orderHistory.length, 'заказ', 'заказа', 'заказов')} · ${nOps} ${plural(nOps, 'операция', 'операции', 'операций')}`);
  const pwa = backupPwaState();
  const pwaText = pwa.standalone
    ? MT('Приложение установлено на этом устройстве.', 'Приложение установлено.')
    : (pwa.canInstall ? MT('Установите приложение — иконка появится на рабочем столе, в меню приложений или на экране «Домой».', 'Установите приложение — иконка появится на экране «Домой».')
      : MT('На компьютере: значок установки в адресной строке Chrome или Edge. На Android: меню → «Установить приложение». На iPhone: Safari → «Поделиться» → «На экран „Домой“».',
           'Компьютер: значок установки в адресной строке. Android: меню → «Установить». iPhone: Safari → «Поделиться» → «На экран „Домой“».'));
  const offline = pwa.sw ? 'Офлайн-режим: готов' : MT('Офлайн-режим включится после первой загрузки.', 'Офлайн включится после первой загрузки.');
  body.innerHTML = `
    <section class="backup-sec">
      <h3>Резервная копия</h3>
      <div class="backup-row">
        <button class="btn primary" type="button" id="backupExport" onclick="exportBackup()" data-mshort="Скачать копию">Скачать копию (JSON)</button>
        <button class="btn" type="button" id="backupImportBtn" onclick="document.getElementById('backupFile').click()" data-mshort="Загрузить копию">Загрузить копию (JSON)</button>
        <input type="file" id="backupFile" accept=".json,application/json" hidden onchange="onBackupFile(event)">
      </div>
      <p class="backup-note">${MT('Копия сохраняет текущий заказ, цены и план продаж, историю заказов и склад. Загрузка копии заменит все данные в этом браузере.',
        'Копия: заказ, цены, план, история и склад. Загрузка заменит все данные в этом браузере.')}</p>
      <div class="backup-msg" id="backupMsg" hidden></div>
    </section>
    <section class="backup-sec">
      <h3 data-mshort="Установка приложения">Приложение на устройствах</h3>
      <p class="backup-note" id="backupPwaText">${pwaText}</p>
      <p class="backup-note small" id="backupOffline">${offline}</p>
      ${pwa.canInstall ? '<div class="backup-row"><button class="btn primary" type="button" id="backupInstall" onclick="installApp()">Установить приложение</button></div>' : ''}
    </section>`;
  applyShortTexts(body);
}
function openBackup() {
  if (histOpen) closeHistory();
  if (stockOpen) closeStock();
  if (reportOpen) closeReport();
  if (pricesOpen) closePrices();
  if (planOpen) closePlan();
  backupOpen = true;
  renderBackup();
  const m = document.getElementById('backupModal');
  if (!m) return;
  const msg = document.getElementById('backupMsg');
  if (msg) { msg.hidden = true; msg.textContent = ''; }
  m.hidden = false;
  document.body.classList.add('modal-open');
  const x = m.querySelector('.hist-close');
  if (x) x.focus();
}
function closeBackup() {
  backupOpen = false;
  const m = document.getElementById('backupModal');
  if (m) m.hidden = true;
  document.body.classList.remove('modal-open');
}

/* ---------- init ---------- */
document.getElementById('addItemBtn').addEventListener('click', () => addItem(addKind));
document.getElementById('orderName').addEventListener('change', e => { state.order.name = e.target.value.trim() || 'Заказ'; saveState(); });
document.getElementById('orderDate').addEventListener('change', e => { state.order.date = e.target.value || todayISO(); saveState(); });
document.getElementById('pricesBtn').addEventListener('click', () => openPrices());
document.getElementById('planBtn').addEventListener('click', () => openPlan());
document.getElementById('printAll').addEventListener('click', () => printOrder());
document.getElementById('historyBtn').addEventListener('click', () => openHistory());
document.getElementById('stockBtn').addEventListener('click', () => openStock());
document.getElementById('reportBtn').addEventListener('click', () => openReport());
document.getElementById('backupBtn').addEventListener('click', () => openBackup());
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (backupOpen) closeBackup();
  else if (reportOpen) closeReport();
  else if (stockOpen) closeStock();
  else if (histOpen) closeHistory();
  else if (pricesOpen) closePrices();
  else if (planOpen) closePlan();
});
// Enter в поле цены = «Применить» (значение из поля в фокусе подхватывает collectPricesFromDom)
document.getElementById('prices').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') {
    e.preventDefault();
    applyPrices();
  }
});
// Enter в поле плана = «Применить»
document.getElementById('plan').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') {
    e.preventDefault();
    applyPlan();
  }
});

updateHistoryBadge();
updateStockBadge();
render();
applyShortTexts(document);
// при переходе через порог 700 px (поворот телефона и т.п.) обновляем короткие подписи и перерисовываем блоки
let lastMobileUI = isMobileUI();
let mqTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(mqTimer);
  mqTimer = setTimeout(() => {
    const m = isMobileUI();
    if (m === lastMobileUI) return;
    lastMobileUI = m;
    render();
    if (pricesOpen) { syncPricesHead(); syncPricesUI(); }
    if (planOpen) { syncPlanHead(); syncPlanUI(); }
    if (histOpen) renderHistory();
    if (reportOpen) renderReport();
    if (backupOpen) renderBackup();
    if (stockOpen) renderStock();
    applyShortTexts(document);
  }, 120);
});

// PWA: service worker кэширует файлы приложения — иконка на устройстве, запуск и работа без сети
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* file:// или старый браузер */ }); });
}
// тост после загрузки резервной копии (страница перезагружается)
try {
  if (sessionStorage.getItem(IMPORT_FLAG) === '1') {
    sessionStorage.removeItem(IMPORT_FLAG);
    setTimeout(() => toast('Данные загружены из резервной копии'), 350);
  }
} catch (e) { /* ignore */ }
