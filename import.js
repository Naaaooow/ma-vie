/* Ma vie — import dans Investissements : fichier CSV de ton courtier (ou texte collé)
   → choix des colonnes → aperçu → import, avec annulation possible de chaque import. */
(() => {
const A = window.App, S = A.S, esc = A.esc, I = A.inv;
let RAW = null; /* { name, rows } : le fichier lu, gardé hors de l'état pour ne pas l'enregistrer */

/* ---------- lecture du fichier ---------- */
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9/]+/g, ' ').trim();
function decode(buf) {
  const u8 = new Uint8Array(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch (e) { return new TextDecoder('windows-1252').decode(u8); }
}
function parseCSV(text) {
  text = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const sample = text.split('\n').filter((l) => l.trim()).slice(0, 30);
  const score = (d) => { const c = sample.map((l) => l.split(d).length - 1).filter((x) => x > 0).sort((a, b) => a - b); return c.length ? c[Math.floor(c.length / 2)] * (c.length / sample.length) : 0; };
  const delim = [';', ',', '\t', '|'].map((d) => [d, score(d)]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"' && cell.trim() === '') { q = true; cell = ''; continue; }
    if (ch === delim) { row.push(cell.trim()); cell = ''; continue; }
    if (ch === '\n') { row.push(cell.trim()); if (row.some((c) => c !== '')) rows.push(row); row = []; cell = ''; continue; }
    cell += ch;
  }
  row.push(cell.trim()); if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}
const pnum = (s) => {
  let t = String(s ?? '').trim(); if (!t) return NaN;
  const neg = /^\(.*\)$/.test(t) || /^[-−–]/.test(t) || /[-−]$/.test(t);
  t = t.replace(/[^\d.,]/g, '');
  if (!t) return NaN;
  const lc = t.lastIndexOf(','), ld = t.lastIndexOf('.');
  if (lc >= 0 && ld >= 0) t = lc > ld ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (lc >= 0) t = (t.match(/,/g).length > 1 || /,\d{3}$/.test(t) && t.length > 5 && false) ? t.replace(/,/g, '') : t.replace(',', '.');
  else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\./g, '');
  const v = parseFloat(t); return isFinite(v) ? (neg ? -v : v) : NaN;
};
const MONTHS = { jan: 1, janv: 1, fev: 2, feb: 2, fevr: 2, mar: 3, mars: 3, avr: 4, apr: 4, mai: 5, may: 5, juin: 6, jun: 6, juil: 7, jul: 7, aout: 8, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
function pdate(s, fmt) {
  const t = String(s ?? '').trim(); if (!t) return '';
  const two = (n) => String(n).padStart(2, '0');
  const ok = (y, m, d) => { y = +y; m = +m; d = +d; if (y < 100) y += 2000; if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && y > 1970 && y < 2100)) return ''; return `${y}-${two(m)}-${two(d)}`; };
  let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); if (m) return ok(m[1], m[2], m[3]);
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/); if (m) return fmt === 'mdy' ? ok(m[3], m[1], m[2]) : ok(m[3], m[2], m[1]);
  m = t.match(/^(\d{4})(\d{2})(\d{2})$/); if (m) return ok(m[1], m[2], m[3]);
  m = norm(t).match(/^(\d{1,2}) ([a-z]+) (\d{4})/); if (m && MONTHS[m[2].slice(0, 4)] || m && MONTHS[m[2].slice(0, 3)]) return ok(m[3], MONTHS[m[2].slice(0, 4)] || MONTHS[m[2].slice(0, 3)], m[1]);
  return '';
}
function guessFmt(vals) {
  for (const v of vals) { const m = String(v).trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.]/); if (m && +m[1] > 12) return 'dmy'; }
  for (const v of vals) { const m = String(v).trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.]/); if (m && +m[2] > 12) return 'mdy'; }
  return 'dmy';
}
const sideOf = (v) => {
  const n = norm(v);
  if (/dividend|coupon|distribution/.test(n)) return 'div';
  if (/\b(achat|buy|bought|purchase|acquisition|souscription|achat comptant|kauf)\b|^a$|^b$/.test(n)) return 'buy';
  if (/\b(vente|sell|sold|cession|rachat|verkauf)\b|^v$|^s$/.test(n)) return 'sell';
  return '';
};
const curOf = (v) => { const n = String(v || '').trim().toUpperCase(); if (n === '€' || n === 'EUR' || n === 'EURO') return 'EUR'; if (n === '$' || n === 'USD' || n === 'US$' || n === 'DOLLAR') return 'USD'; return n ? 'X' : ''; };

/* ---------- colonnes ---------- */
const FIELDS = {
  ops: [['date', 'Date', true], ['side', 'Sens (achat ou vente)', false], ['ticker', 'Symbole ou ISIN', true], ['name', 'Nom du titre', false], ['qty', 'Quantité', true], ['price', 'Prix unitaire', false], ['amount', 'Montant total', false], ['fees', 'Frais', false], ['cur', 'Devise', false]],
  pos: [['ticker', 'Symbole ou ISIN', true], ['name', 'Nom du titre', false], ['qty', 'Quantité', true], ['pru', 'Prix de revient unitaire (PRU)', true], ['cur', 'Devise', false]],
  div: [['date', 'Date', true], ['ticker', 'Symbole ou ISIN', true], ['amount', 'Montant reçu', true], ['cur', 'Devise', false]]
};
const KEYS = {
  date: ['date d execution', 'date operation', 'date', 'trade date', 'execution', 'jour', 'datum', 'time'],
  side: ['sens', 'type d operation', 'type', 'operation', 'nature', 'side', 'buy/sell', 'transaction', 'action'],
  ticker: ['ticker', 'symbole', 'symbol', 'code isin', 'isin', 'code', 'mnemo', 'instrument'],
  name: ['nom', 'libelle', 'produit', 'name', 'valeur', 'titre', 'description', 'societe'],
  qty: ['quantite', 'qte', 'qty', 'quantity', 'nombre', 'nb', 'shares', 'units', 'parts'],
  price: ['prix unitaire', 'cours d execution', 'cours', 'prix', 'price', 'unit price', 'execution price'],
  amount: ['montant net', 'montant', 'total', 'amount', 'net amount', 'proceeds', 'valeur'],
  fees: ['frais', 'courtage', 'commission', 'fees', 'fee'],
  cur: ['devise', 'currency', 'monnaie', 'ccy'],
  pru: ['pru', 'prix de revient', 'prix moyen', 'average price', 'avg price', 'cost basis', 'pmp', 'prix d achat']
};
function headerRow(rows) {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const r = rows[i]; if (r.length < 2) continue;
    const words = r.filter((c) => c && isNaN(pnum(c)) && !pdate(c, 'dmy')).length;
    if (words >= Math.max(2, r.filter(Boolean).length * 0.6)) return i;
  }
  return 0;
}
function autoMap(head, mode) {
  const h = head.map(norm), used = new Set(), map = {};
  for (const [f] of FIELDS[mode]) {
    let best = -1, bs = 0;
    (KEYS[f] || []).forEach((k, rank) => h.forEach((c, i) => { if (used.has(i) || !c) return; const s = c === k ? 100 - rank : c.includes(k) ? 50 - rank : 0; if (s > bs) { bs = s; best = i; } }));
    if (best >= 0) { map[f] = best; used.add(best); }
  }
  return map;
}
const st = () => S.ui.imp || (S.ui.imp = { mode: 'ops', wallet: '', map: {}, fmt: 'dmy', hdr: 0, posDate: A.TODAY, dupes: false });

/* Excel (.xlsx) et « Feuille XML 2003 » : lus sans bibliothèque */
async function readZip(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  let e = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('zip');
  const files = {}; let p = dv.getUint32(e + 16, true);
  for (let k = 0, n = dv.getUint16(e + 10, true); k < n && dv.getUint32(p, true) === 0x02014b50; k++) {
    const nl = dv.getUint16(p + 28, true);
    files[new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl))] = { m: dv.getUint16(p + 10, true), size: dv.getUint32(p + 20, true), off: dv.getUint32(p + 42, true) };
    p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
  }
  return async (name) => {
    const f = files[name]; if (!f) return null;
    const s = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), data = u8.subarray(s, s + f.size);
    if (f.m === 0) return new TextDecoder().decode(data);
    return new TextDecoder().decode(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  };
}
const xml = (t) => new DOMParser().parseFromString(t, 'application/xml');
const tags = (el, n) => [...el.getElementsByTagNameNS('*', n)];
const colIx = (ref) => { const m = /^([A-Z]+)/.exec(ref || ''); if (!m) return -1; let n = 0; for (const ch of m[1]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
const serialDate = (v) => { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v * 86400000)); return d.toISOString().slice(0, 10); };
async function readXlsx(buf) {
  const get = await readZip(buf);
  const wb = await get('xl/workbook.xml'); if (!wb) throw new Error('xlsx');
  const rels = xml(await get('xl/_rels/workbook.xml.rels') || '<r/>');
  const first = tags(xml(wb), 'sheet')[0], rid = first && (first.getAttribute('r:id') || first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
  let target = tags(rels, 'Relationship').find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target') || 'worksheets/sheet1.xml';
  target = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
  const ss = await get('xl/sharedStrings.xml'), strings = ss ? tags(xml(ss), 'si').map((si) => tags(si, 't').map((t) => t.textContent).join('')) : [];
  const st = await get('xl/styles.xml'), fmts = {}, xfs = [];
  if (st) { const d = xml(st); tags(d, 'numFmt').forEach((n) => (fmts[n.getAttribute('numFmtId')] = n.getAttribute('formatCode') || '')); const cx = tags(d, 'cellXfs')[0]; if (cx) tags(cx, 'xf').forEach((x) => xfs.push(+x.getAttribute('numFmtId') || 0)); }
  const isDate = (s) => { const id = xfs[+s] ?? 0; return (id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (fmts[id] && /[dy]/i.test(fmts[id].replace(/"[^"]*"|\[[^\]]*\]/g, ''))); };
  const sheet = xml(await get(target) || '<x/>'), rows = [];
  for (const r of tags(sheet, 'row')) {
    const row = []; let next = 0;
    for (const c of tags(r, 'c')) {
      const ix = c.getAttribute('r') ? colIx(c.getAttribute('r')) : next; next = ix + 1;
      const t = c.getAttribute('t'), v = tags(c, 'v')[0]?.textContent ?? '';
      let out = t === 's' ? strings[+v] ?? '' : t === 'inlineStr' ? tags(c, 't').map((x) => x.textContent).join('') : t === 'b' ? (v === '1' ? 'VRAI' : 'FAUX') : v;
      if ((!t || t === 'n') && v !== '' && isDate(c.getAttribute('s'))) out = serialDate(+v);
      while (row.length < ix) row.push(''); row[ix] = String(out).trim();
    }
    if (row.some((x) => x !== '')) rows.push(row);
  }
  return rows;
}
function readXml2003(text) {
  const d = xml(text), ws = tags(d, 'Worksheet')[0]; if (!ws) throw new Error('xml');
  const rows = [];
  for (const r of tags(ws, 'Row')) {
    const row = []; let ix = 0;
    for (const c of tags(r, 'Cell')) {
      const at = c.getAttribute('ss:Index') || c.getAttributeNS('urn:schemas-microsoft-com:office:spreadsheet', 'Index'); if (at) ix = +at - 1;
      const data = tags(c, 'Data')[0], ty = data && (data.getAttribute('ss:Type') || data.getAttributeNS('urn:schemas-microsoft-com:office:spreadsheet', 'Type'));
      let v = data ? data.textContent.trim() : '';
      if (ty === 'DateTime') v = v.slice(0, 10);
      while (row.length < ix) row.push(''); row[ix] = v; ix++;
    }
    if (row.some((x) => x !== '')) rows.push(row);
  }
  return rows;
}

/* Captures d'écran : lecture du texte sur l'appareil, puis une ligne de tableau par ligne de texte */
let ocrReady = null;
const loadScript = (src) => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
async function ocr(file) {
  ocrReady = ocrReady || loadScript('vendor/ocr/tesseract.min.js');
  await ocrReady;
  const base = new URL('vendor/ocr/', location.href).href;
  const w = await window.Tesseract.createWorker('fra', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base + 'lang', workerBlobURL: false, gzip: true });
  try { return (await w.recognize(file)).data.text; } finally { w.terminate(); }
}
const STOP = new Set(['PRU', 'EUR', 'USD', 'ETF', 'SA', 'SE', 'INC', 'CORP', 'PLC', 'NV', 'AG', 'LTD', 'CO', 'DE', 'ET', 'LA', 'LE', 'DU', 'DES', 'EN', 'US', 'PEA', 'CTO', 'ACHAT', 'VENTE', 'BUY', 'SELL', 'QTE', 'PV', 'TOTAL', 'X']);
const FILL = /^(titres?|parts?|actions?|qt[eé]|quantit[eé]|prix|cours|valeur|pru|achat|vente|le|la|du|de|à|a|x|@|·|-|–|:|\$|€)$/i;
function rowsFromText(text) {
  const head = ['Date trouvée', 'Sens trouvé', 'Symbole probable', 'Texte de la ligne', 'Devise trouvée', 'Nombre 1', 'Nombre 2', 'Nombre 3', 'Nombre 4'];
  const out = [head]; let prevWords = '';
  for (const raw of text.split(/\n/)) {
    const line = raw.replace(/[|]/g, ' ').trim(); if (!line) continue;
    const toks = line.split(/\s+/);
    const dateTok = toks.find((t) => pdate(t, 'dmy')) || '';
    const clean = (t) => t.replace(/^[^\w.]+|[^\w.]+$/g, '');
    const cands = toks.map(clean).filter((t) => /^[A-Z][A-Z0-9]{0,6}(?:[.:][A-Z]{1,3})?$/.test(t) && !STOP.has(t) && !/^\d/.test(t));
    const sym = cands.find((t) => t.includes('.')) || cands.find((t) => t.length <= 5) || cands[0] || '';
    const nums = []; const re = /[-+−]?\d+(?:[.,  ]\d+)*/g; let m;
    while ((m = re.exec(line))) { const after = line.slice(m.index + m[0].length).trimStart(); if (after.startsWith('%')) continue; if (dateTok && dateTok.includes(m[0])) continue; if (sym && sym.includes(m[0])) continue; nums.push(m[0]); }
    const words = toks.filter((t) => !/\d/.test(t) && clean(t) !== sym && !STOP.has(clean(t)) && !FILL.test(t) && clean(t).length > 1).join(' ').trim();
    const cur = /\$|USD/.test(line) ? 'USD' : /€|EUR/.test(line) ? 'EUR' : '';
    out.push([dateTok, sideOf(line) === 'div' ? 'Dividende' : sideOf(line) ? line.match(/achat|vente|buy|sell/i)?.[0] || '' : '', sym, words || prevWords, cur, ...nums.slice(0, 4)]);
    prevWords = words;
  }
  return out;
}
const OCRMAP = { ops: { date: 0, side: 1, ticker: 2, name: 3, cur: 4, qty: 5, price: 6 }, pos: { ticker: 2, name: 3, cur: 4, qty: 5, pru: 6 }, div: { date: 0, ticker: 2, cur: 4, amount: 5 } };
function loadOcr(text, name) {
  const rows = rowsFromText(text);
  RAW = { name, rows, ocr: text };
  const s = st(); s.hdr = 0; s.map = { ...OCRMAP[s.mode] }; s.fmt = 'dmy';
  A.render();
}
async function loadFile(f) {
  const n = (f.name || '').toLowerCase();
  if (/^image\//.test(f.type) || /\.(png|jpe?g|heic|webp)$/.test(n)) {
    if (f.size > 15e6) return A.toast('Cette image est trop lourde (15 Mo maximum)');
    A.toast('Lecture de l’image… La première fois, l’appli télécharge le module de lecture (quelques secondes)');
    try { loadOcr(await ocr(f), f.name || 'Capture'); A.toast('Image lue : vérifie les lignes avant d’importer'); }
    catch (e) { A.toast('Impossible de lire cette image. Essaie une capture plus nette, ou colle le texte'); }
    return;
  }
  if (f.size > 5e6) return A.toast('Ce fichier est trop gros (5 Mo maximum)');
  const buf = await f.arrayBuffer();
  if (/\.xls$/.test(n)) return A.toast('Ce vieux format Excel ne se lit pas ici : enregistre-le en .xlsx ou .csv');
  if (/\.(xlsx|xlsm)$/.test(n) || new Uint8Array(buf.slice(0, 2))[0] === 0x50 && new Uint8Array(buf.slice(0, 2))[1] === 0x4b) {
    try { const rows = await readXlsx(buf); return setRows(rows, f.name); } catch (e) { return A.toast('Impossible de lire ce fichier Excel : enregistre-le en .csv et réessaie'); }
  }
  const text = decode(buf);
  if (/\.xml$/.test(n) || /<Workbook[\s>]/.test(text.slice(0, 2000))) { try { return setRows(readXml2003(text), f.name); } catch (e) { return A.toast('Ce fichier XML n’est pas un tableau Excel lisible'); } }
  loadText(text, f.name);
}
function setRows(rows, name) {
  if (rows.length < 2) { A.toast('Ce fichier ne contient pas de tableau lisible'); return; }
  RAW = { name: name || 'Fichier', rows };
  const s = st(); s.hdr = headerRow(rows); s.map = autoMap(rows[s.hdr], s.mode);
  s.fmt = s.map.date != null ? guessFmt(rows.slice(s.hdr + 1, s.hdr + 200).map((r) => r[s.map.date])) : 'dmy';
  A.render();
}

function loadText(text, name) {
  const rows = parseCSV(text);
  if (rows.length < 2) { A.toast('Ce fichier ne contient pas de tableau lisible'); return; }
  RAW = { name: name || 'Texte collé', rows };
  const s = st(); s.hdr = headerRow(rows); s.map = autoMap(rows[s.hdr], s.mode);
  s.fmt = s.map.date != null ? guessFmt(rows.slice(s.hdr + 1, s.hdr + 200).map((r) => r[s.map.date])) : 'dmy';
  A.render();
}

/* ---------- lignes à importer ---------- */
const ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
const isinTicker = (isin) => { const m = st().isins || {}; if (m[isin]) return I.tickId(m[isin]); const ex = S.instruments.find((i) => i.isin === isin); return ex ? ex.ticker || ex.id : isin; };
function build() {
  const s = st(); if (!RAW) return null;
  const w = A.get('wallets', s.wallet), wcur = w ? w.currency : 'EUR';
  const g = (r, f) => s.map[f] != null ? r[s.map[f]] ?? '' : '';
  const have = new Set(S.trades.filter((t) => t.wallet === s.wallet).map((t) => [t.date, I.tickId(t.ticker), t.side, +(+t.qty).toFixed(6), +(+t.price).toFixed(4)].join('|')));
  const haveDiv = new Set(S.dividends.filter((d) => d.wallet === s.wallet).map((d) => [d.date, I.tickId(d.ticker), +(+d.amount).toFixed(2)].join('|')));
  const held = new Set(Object.values(I.positions(S.trades.filter((t) => t.wallet === s.wallet))).filter((p) => p.qty > 0).map((p) => p.ticker));
  const items = [];
  RAW.rows.slice(s.hdr + 1).forEach((r, n) => {
    const it = { n: s.hdr + n + 2, raw: r };
    const skip = (why) => { it.status = 'skip'; it.why = why; items.push(it); };
    const tk = String(g(r, 'ticker')).trim(); it.name = String(g(r, 'name')).trim();
    it.ticker = tk ? I.tickId(tk) : (it.name ? I.tickId(it.name.slice(0, 20)) : '');
    if (ISIN.test(it.ticker)) { it.isin = it.ticker; it.ticker = isinTicker(it.isin); }
    const c = curOf(g(r, 'cur')); it.cur = c === 'EUR' || c === 'USD' ? c : wcur; it.otherCur = c === 'X';
    if (s.mode === 'pos') {
      const q = pnum(g(r, 'qty')), p = pnum(g(r, 'pru'));
      if (!it.ticker) return skip('Pas de symbole');
      if (!(Math.abs(q) > 0)) return skip('Quantité vide');
      if (!(Math.abs(p) > 0)) return skip('PRU vide');
      Object.assign(it, { kind: 'buy', date: s.posDate || A.TODAY, qty: Math.abs(q), price: Math.abs(p), fees: 0 });
      it.status = held.has(it.ticker) ? 'dup' : 'ok'; if (it.status === 'dup') it.why = 'Déjà dans le portefeuille';
      return items.push(it);
    }
    it.date = pdate(g(r, 'date'), s.fmt); if (!it.date) return skip('Date illisible');
    if (!it.ticker) return skip('Pas de symbole');
    if (s.mode === 'div') {
      const a = pnum(g(r, 'amount')); if (!(Math.abs(a) > 0)) return skip('Montant vide');
      Object.assign(it, { kind: 'div', amount: Math.abs(a) });
    } else {
      const q = pnum(g(r, 'qty')), pr = pnum(g(r, 'price')), am = pnum(g(r, 'amount')), fe = pnum(g(r, 'fees'));
      let side = s.map.side != null ? sideOf(g(r, 'side')) : '';
      if (side === 'div') { const a = Math.abs(am) || Math.abs(pr * q) || 0; if (!(a > 0)) return skip('Dividende sans montant'); Object.assign(it, { kind: 'div', amount: a }); }
      else {
        if (!side) side = q < 0 ? 'sell' : am > 0 && s.map.side == null ? 'sell' : am < 0 && s.map.side == null ? 'buy' : s.map.side == null && q > 0 ? 'buy' : '';
        if (!side) return skip('Ni achat ni vente');
        const qty = Math.abs(q); if (!(qty > 0)) return skip('Quantité vide');
        const fees = isFinite(fe) ? Math.abs(fe) : 0;
        let price = Math.abs(pr);
        if (!(price > 0) && Math.abs(am) > 0) price = (Math.abs(am) + (side === 'buy' ? -fees : fees)) / qty;
        if (!(price > 0)) return skip('Prix introuvable');
        Object.assign(it, { kind: side, qty, price: Math.round(price * 1e6) / 1e6, fees: Math.round(fees * 100) / 100 });
      }
    }
    if (it.kind === 'div') { it.status = haveDiv.has([it.date, it.ticker, +it.amount.toFixed(2)].join('|')) ? 'dup' : 'ok'; }
    else it.status = have.has([it.date, it.ticker, it.kind, +it.qty.toFixed(6), +it.price.toFixed(4)].join('|')) ? 'dup' : 'ok';
    if (it.status === 'dup') it.why = 'Déjà importée';
    items.push(it);
  });
  return items;
}

/* ---------- page ---------- */
A.importPage = () => {
  A.pageTitle = 'Importer';
  const s = st();
  if (!s.wallet || !A.get('wallets', s.wallet)) s.wallet = S.wallets[0]?.id || '';
  const head = A.hero({ back: [s.wallet ? 'pf-' + s.wallet : 'investissements', 'Investissements'], title: 'Importer', sub: 'CSV, Excel ou capture d’écran', acts: ['<button class="btn" type="button" data-act="imp-model">Télécharger un modèle</button>'] });
  const wsel = S.wallets.length ? `<select data-act="imp-wallet" aria-label="Portefeuille">${A.options(S.wallets.map((w) => [w.id, w.name + ' · ' + w.currency]), s.wallet)}</select>` : '';
  const source = `<section class="card"><div><h2 class="h">1. Ton fichier</h2><p class="lbl">Un export CSV ou Excel de ton courtier, une capture d’écran de ton appli, ou le tableau copié depuis son site</p></div>
    <div style="display:flex;flex-wrap:wrap;gap:16px">
      <div class="f" style="flex:1 1 300px"><span>Ce que contient le fichier</span><div class="segb" role="group">${[['ops', 'Achats et ventes'], ['pos', 'Positions'], ['div', 'Dividendes']].map(([v, l]) => `<button type="button" class="${v === s.mode ? 'on' : ''}" aria-pressed="${v === s.mode}" data-act="imp-mode" data-v="${v}">${l}</button>`).join('')}</div></div>
      <div class="f" style="flex:1 1 260px"><span>Portefeuille où importer</span><div style="display:flex;gap:8px">${wsel || '<span class="lbl">Aucun portefeuille</span>'}<button class="btn" type="button" data-act="imp-wal-new" style="flex:none">+ Nouveau</button></div></div>
    </div>
    <p class="lbl" style="margin:0">${s.mode === 'pos' ? 'Une ligne par titre détenu, avec la quantité et le prix de revient : chaque ligne devient un achat à la date choisie' : s.mode === 'div' ? 'Une ligne par dividende reçu, avec la date, le titre et le montant' : 'L’historique de tes opérations : les lignes de dividendes du même fichier sont importées aussi'}</p>
    <div class="bar"><label class="btn pri" style="cursor:pointer">Choisir un fichier<input type="file" id="impFile" accept=".csv,.txt,.tsv,.xlsx,.xlsm,.xml,text/csv,text/plain,text/tab-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/*" hidden></label>${RAW ? `<span class="lbl">${esc(RAW.name)} · ${RAW.rows.length} lignes</span><button class="btn ghost sm" type="button" data-act="imp-reset">Changer de fichier</button>` : ''}</div>
    ${RAW ? '' : `<details><summary class="lbl" style="cursor:pointer">Ou colle le contenu ici</summary><div style="display:flex;flex-direction:column;gap:8px;margin-top:8px"><textarea id="impPaste" rows="6" placeholder="Date;Sens;Symbole;Quantité;Prix…" style="font-family:var(--mono);font-size:13px"></textarea><button class="btn" type="button" data-act="imp-paste" style="align-self:flex-start">Lire le texte</button></div></details>`}</section>`;
  if (!S.wallets.length) return `${A.status()}${head}${source}`;
  if (!RAW) return `${A.status()}${head}${source}${history()}`;

  const hdrRow = RAW.rows[s.hdr] || [];
  const colOpts = (sel) => `<option value="">— Aucune —</option>` + hdrRow.map((c, i) => `<option value="${i}"${+sel === i && sel !== '' && sel != null ? ' selected' : ''}>${esc(c || 'Colonne ' + (i + 1))}</option>`).join('');
  const fields = FIELDS[s.mode].map(([f, label, req]) => `<label class="f"><span>${label}${req ? '' : ' <span style="font-weight:400">(facultatif)</span>'}</span><select data-act="imp-map" data-id="${f}">${colOpts(s.map[f])}</select></label>`).join('');
  const ocrBox = RAW.ocr != null ? `<section class="card"><div><h2 class="h">Texte lu dans l’image</h2><p class="lbl">Corrige une erreur de lecture ici, puis relis</p></div>
    <textarea id="impOcr" rows="8" style="font-family:var(--mono);font-size:13px">${esc(RAW.ocr)}</textarea><button class="btn" type="button" data-act="imp-reread" style="align-self:flex-start">Relire</button></section>` : '';
  const mapping = `${ocrBox}<section class="card"><div><h2 class="h">2. Les colonnes</h2><p class="lbl">Vérifie à quelle colonne de ton fichier correspond chaque information</p></div>
    <div class="grid3" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px 16px">${fields}
      <label class="f">Ligne des titres de colonnes<select data-act="imp-hdr">${A.options(RAW.rows.slice(0, 15).map((r, i) => [String(i), `Ligne ${i + 1} : ${r.slice(0, 3).join(' · ').slice(0, 40)}`]), String(s.hdr))}</select></label>
      ${s.mode !== 'pos' ? `<label class="f">Format des dates<select data-act="imp-fmt">${A.options([['dmy', 'Jour/mois/année'], ['mdy', 'Mois/jour/année']], s.fmt)}</select></label>` : `<label class="f">Date d’achat à utiliser<input type="date" id="impPosDate" value="${esc(s.posDate)}"></label>`}
    </div>
    ${s.mode === 'ops' && s.map.side == null ? '<p class="banner">Sans colonne « Sens », une quantité négative compte comme une vente, sinon comme un achat</p>' : ''}
    ${s.mode === 'ops' && s.map.price == null && s.map.amount == null ? '<p class="banner">Choisis la colonne du prix unitaire ou du montant total</p>' : ''}</section>`;

  const items = build() || [];
  const ok = items.filter((x) => x.status === 'ok'), dup = items.filter((x) => x.status === 'dup'), skip = items.filter((x) => x.status === 'skip');
  const buys = ok.filter((x) => x.kind === 'buy').length, sells = ok.filter((x) => x.kind === 'sell').length, divs = ok.filter((x) => x.kind === 'div').length;
  const other = ok.filter((x) => x.otherCur).length, newT = new Set(ok.filter((x) => !I.inst(x.ticker)).map((x) => x.ticker)).size;
  const lab = { buy: 'Achat', sell: 'Vente', div: 'Dividende' };
  const isins = [...new Map(items.filter((x) => x.isin).map((x) => [x.isin, x.name])).entries()];
  const isinBox = isins.length ? `<section class="card"><div><h2 class="h">Symboles des codes ISIN</h2><p class="lbl">Ton fichier identifie ${isins.length > 1 ? 'ces titres' : 'ce titre'} par le code ISIN. Tape le symbole pour retrouver tes positions et tes prix, ou laisse vide pour garder le code</p></div>
    <div class="list">${isins.map(([code, name]) => `<div class="item"><div class="grow"><div>${esc(name || code)}</div><div class="lbl" style="font-family:var(--mono)">${esc(code)}</div></div><input data-isin="${esc(code)}" value="${esc((st().isins || {})[code] || (isinTicker(code) !== code ? isinTicker(code) : ''))}" placeholder="Ex. NVDA" maxlength="20" autocapitalize="characters" style="width:140px;flex:none" aria-label="Symbole pour ${esc(code)}"></div>`).join('')}</div></section>` : '';
  const show = items.slice(0, S.ui.limit || 60);
  const prev = `<section class="card"><div class="head"><div><h2 class="h">3. Aperçu</h2><p class="lbl">${ok.length} ligne${ok.length > 1 ? 's' : ''} à importer : ${[buys && buys + ' achat' + (buys > 1 ? 's' : ''), sells && sells + ' vente' + (sells > 1 ? 's' : ''), divs && divs + ' dividende' + (divs > 1 ? 's' : '')].filter(Boolean).join(', ') || 'aucune'}${dup.length ? ` · ${dup.length} déjà présente${dup.length > 1 ? 's' : ''}` : ''}${skip.length ? ` · ${skip.length} ignorée${skip.length > 1 ? 's' : ''}` : ''}${newT ? ` · ${newT} nouveau${newT > 1 ? 'x' : ''} titre${newT > 1 ? 's' : ''}` : ''}</p></div>
    <button class="btn pri" type="button" data-act="imp-go"${ok.length ? '' : ' disabled'}>Importer ${ok.length} ligne${ok.length > 1 ? 's' : ''}</button></div>
    ${other ? `<p class="banner">${other} ligne${other > 1 ? 's sont' : ' est'} dans une autre devise que l’euro ou le dollar : elle${other > 1 ? 's' : ''} sera${other > 1 ? 'ont' : ''} comptée${other > 1 ? 's' : ''} dans la devise du portefeuille</p>` : ''}
    <div class="scroll"><table class="stack"><thead><tr><th>Ligne</th><th>État</th><th>Date</th><th>Type</th><th>Titre</th><th class="n">Quantité</th><th class="n">Prix ou montant</th><th class="n">Frais</th></tr></thead><tbody>
    ${show.map((x) => `<tr class="${x.status === 'ok' ? '' : 'dim'}"><td class="lbl">${x.n}</td><td>${x.status === 'ok' ? '<span class="pill ok">À importer</span>' : `<span class="pill ${x.status === 'dup' ? '' : 'warn'}">${esc(x.why)}</span>`}</td>
      <td>${x.date ? esc(A.dayLabel(x.date)) : '<span class="lbl">—</span>'}</td><td>${esc(lab[x.kind] || '')}</td><td><div style="font-weight:500">${esc(x.ticker || '—')}</div>${x.name && x.name.toUpperCase() !== x.ticker ? `<div class="lbl">${esc(x.name)}</div>` : ''}</td>
      <td class="n">${x.qty ? esc(A.dec(+x.qty.toFixed(6))) : ''}</td><td class="n">${x.kind === 'div' ? A.money(x.amount, false, x.cur) : x.price ? A.money(x.price, false, x.cur) : ''}</td><td class="n">${x.fees ? A.money(x.fees, false, x.cur) : ''}</td></tr>`).join('')}</tbody></table></div>
    ${items.length > show.length ? '<button class="btn" type="button" data-act="more" style="align-self:flex-start">Voir plus de lignes</button>' : ''}</section>`;
  return `${A.status()}${head}${source}${mapping}${isinBox}${prev}${history()}`;
};
function history() {
  const list = (A.setting('imports').list || []).filter((b) => S.trades.some((t) => t.imp === b.id) || S.dividends.some((d) => d.imp === b.id));
  if (!list.length) return '';
  return `<section class="card"><div><h2 class="h">Imports précédents</h2><p class="lbl">Tu peux annuler un import : ses lignes sont retirées, le reste ne bouge pas</p></div>
    <div class="list">${list.slice().reverse().map((b) => { const n = S.trades.filter((t) => t.imp === b.id).length + S.dividends.filter((d) => d.imp === b.id).length;
      return `<div class="item"><div class="grow"><div>${esc(b.file || 'Import')}</div><div class="lbl">${esc(A.dayLabel((b.at || '').slice(0, 10)))} · ${esc(A.get('wallets', b.wallet)?.name || 'Portefeuille supprimé')} · ${n} ligne${n > 1 ? 's' : ''}</div></div><button class="btn ghost sm" type="button" data-act="imp-undo" data-id="${esc(b.id)}" style="color:var(--loss)">Annuler l’import</button></div>`; }).join('')}</div></section>`;
}

/* ---------- import ---------- */
async function run() {
  const s = st(), items = (build() || []).filter((x) => x.status === 'ok'); if (!items.length) return;
  const w = A.get('wallets', s.wallet); if (!w) return A.toast('Choisis un portefeuille');
  const batch = A.uid(), now = A.now(), jobs = [];
  const lastBy = {};
  for (const x of items) {
    if (x.kind === 'div') jobs.push(['dividends', A.uid(), { wallet: w.id, ticker: x.ticker, date: x.date, amount: Math.round(x.amount * 100) / 100, currency: x.cur, status: 'paid', created: now, imp: batch }]);
    else {
      jobs.push(['trades', A.uid(), { wallet: w.id, side: x.kind, ticker: x.ticker, qty: x.qty, price: x.price, fees: x.fees || 0, date: x.date, created: now, imp: batch }]);
      const l = lastBy[x.ticker]; if (!l || x.date >= l.date) lastBy[x.ticker] = x;
    }
  }
  for (const x of items) if (x.kind === 'div' && !lastBy[x.ticker] && !I.inst(x.ticker)) lastBy[x.ticker] = { ...x, price: null };
  for (const [tk, x] of Object.entries(lastBy)) {
    const ex = I.inst(tk), d = ex ? A.strip(ex) : { ticker: tk, history: [], sector: '', country: '' };
    const nd = { ...d, ticker: tk, name: d.name && d.name !== tk ? d.name : (x.name || tk), currency: d.currency || x.cur };
    if (x.isin && !nd.isin) nd.isin = x.isin;
    if (x.price && (nd.price == null || !nd.priceDate || nd.priceDate <= x.date)) { nd.price = x.price; nd.priceDate = x.date; nd.history = I.addHist(nd.history, x.date, x.price); }
    jobs.push(['instruments', tk, nd]);
  }
  const prevList = A.setting('imports').list || [];
  await A.put('settings', 'imports', { list: prevList.concat([{ id: batch, at: now, file: RAW.name, wallet: w.id, n: items.length }]).slice(-30) });
  let done = 0;
  for (let i = 0; i < jobs.length; i += 15) {
    await Promise.all(jobs.slice(i, i + 15).map(([c, id, data]) => A.put(c, id, data)));
    done = Math.min(jobs.length, i + 15);
    if (jobs.length > 30) A.toast(`Import… ${done} / ${jobs.length}`);
  }
  RAW = null; S.ui.imp = { ...s, map: {} };
  A.toast(`Import terminé : ${items.length} ligne${items.length > 1 ? 's' : ''}`);
  location.hash = 'pf-' + w.id;
}

function modelCSV() {
  const rows = s => s.join('\n');
  const csv = st().mode === 'pos' ? rows(['Symbole;Nom;Quantité;PRU;Devise', 'NVDA;NVIDIA;5;139,29;USD', 'TTE.PA;TotalEnergies;6;59,10;EUR'])
    : st().mode === 'div' ? rows(['Date;Symbole;Montant;Devise', '15/11/2026;TTE.PA;4,74;EUR'])
    : rows(['Date;Sens;Symbole;Nom;Quantité;Prix;Frais;Devise', '20/11/2026;Achat;NVDA;NVIDIA;5;139,29;1;USD', '02/12/2026;Vente;NVDA;NVIDIA;2;182,40;1;USD', '15/11/2026;Dividende;TTE.PA;TotalEnergies;;4,74;;EUR']);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv + '\n'], { type: 'text/csv;charset=utf-8' }));
  a.download = 'ma-vie-modele-' + st().mode + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

document.addEventListener('change', async (e) => {
  if (e.target.dataset && e.target.dataset.isin) { const s = st(); s.isins = { ...(s.isins || {}), [e.target.dataset.isin]: e.target.value.trim().toUpperCase() }; A.render(); return; }
  if (e.target.id === 'impPosDate') { st().posDate = e.target.value || A.TODAY; A.render(); return; }
  if (e.target.id !== 'impFile' || !e.target.files[0]) return;
  const f = e.target.files[0]; e.target.value = '';
  try { await loadFile(f); } catch (err) { A.toast('Impossible de lire ce fichier'); }
});
Object.assign(A.acts, {
  'imp-open': (el, id) => { st().wallet = id || st().wallet; location.hash = 'inv-import'; },
  'imp-mode': (el) => { const s = st(); s.mode = el.dataset.v; if (RAW) s.map = RAW.ocr != null ? { ...OCRMAP[s.mode] } : autoMap(RAW.rows[s.hdr], s.mode); A.render(); },
  'imp-wallet': (el) => { st().wallet = el.value; A.render(); },
  'imp-wal-new': () => I.formWallet(null, (id) => { st().wallet = id; }),
  'imp-map': (el, f) => { const s = st(), v = el.value === '' ? null : +el.value; for (const k of Object.keys(s.map)) if (s.map[k] === v && v != null) delete s.map[k]; if (v == null) delete s.map[f]; else s.map[f] = v; if (f === 'date' && v != null) s.fmt = guessFmt(RAW.rows.slice(s.hdr + 1, s.hdr + 200).map((r) => r[v])); A.render(); },
  'imp-hdr': (el) => { const s = st(); s.hdr = +el.value; s.map = autoMap(RAW.rows[s.hdr], s.mode); A.render(); },
  'imp-fmt': (el) => { st().fmt = el.value; A.render(); },
  'imp-paste': () => { const t = document.getElementById('impPaste')?.value || ''; if (!t.trim()) return A.toast('Colle d’abord le contenu'); loadText(t, 'Texte collé'); },
  'imp-reread': () => { const t = document.getElementById('impOcr')?.value || ''; if (RAW) loadOcr(t, RAW.name); },
  'imp-reset': () => { RAW = null; st().map = {}; A.render(); },
  'imp-model': () => modelCSV(),
  'imp-go': (el) => { el.disabled = true; run().catch(() => A.toast('L’import s’est arrêté en route : relance-le, les lignes déjà importées seront reconnues')); },
  'imp-undo': (el, id) => {
    const trs = S.trades.filter((t) => t.imp === id), dvs = S.dividends.filter((d) => d.imp === id);
    A.open('Annuler cet import ?', `<p style="margin:0">${trs.length} transaction${trs.length > 1 ? 's' : ''} et ${dvs.length} dividende${dvs.length > 1 ? 's' : ''} seront retirés. Ce que tu as saisi à la main ne bouge pas.</p>`, () => {
      (async () => { await A.removeMany([['trades', trs], ['dividends', dvs]]); const l = (A.setting('imports').list || []).filter((b) => b.id !== id); await A.put('settings', 'imports', { list: l }); A.toast('Import annulé'); })();
    }, 'Annuler l’import', true);
  }
});
})();
