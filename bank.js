/* Ma vie — module Compte courant : relevé de la banque importé, solde, entrées et sorties, dépenses classées.
   Rien de personnel ici (le code du site est public) : les règles propres à la personne sont dans ses réglages. */
(() => {
const A = window.App, S = A.S, esc = A.esc;

/* catégories : out = dépense, in = argent reçu, move = épargne, investissements et virements entre tes comptes */
const CATS = [
  ['Restaurants', 'out'], ['Courses', 'out'], ['Transport', 'out'], ['Abonnements', 'out'], ['Trading', 'out'], ['Loisirs', 'out'],
  ['Shopping', 'out'], ['Santé & sport', 'out'], ['Voyages', 'out'], ['Retraits', 'out'], ['Autres dépenses', 'out'],
  ['Virements reçus', 'in'], ['Remboursements & gains', 'in'], ['Autres entrées', 'in'],
  ['Épargne', 'move'], ['Investissements', 'move'], ['Mes comptes', 'move']
];
const KIND = Object.fromEntries(CATS);
const kindOf = (c) => KIND[c] || 'out';
A.BANK_CATS = CATS;

/* règles de classement : [motif, catégorie, nom affiché, sens ('in' = argent reçu seulement)] — la première qui colle gagne */
const RULES = [
  [/^PRLV SURAVENIR/, 'Épargne', 'Assurance vie (Suravenir)'],
  [/^VIR S\/ PEA/, 'Épargne', 'Versement PEA'],
  [/^VIR VERSEMENT INITIAL/, 'Épargne', 'Versement initial'],
  [/^VIR (INST )?VIREMENT AVEC FORTUNEO/, 'Mes comptes', 'Virement Fortuneo'],
  [/KRAKEN/, 'Investissements', 'Kraken'], [/MOONPAY/, 'Investissements', 'MoonPay'], [/XTB\.COM/, 'Investissements', 'XTB'],
  [/FREEDOM FINANCE/, 'Investissements', 'Freedom Finance'], [/PU PRIME/, 'Investissements', 'PU Prime'], [/BOURSORAMA BOURSE|TRADE REPUBLIC|DEGIRO/, 'Investissements'],
  [/REVOLUT/, 'Mes comptes', 'Revolut'],
  [/TRADINGVIEW/, 'Trading', 'TradingView'], [/WHOP\*/, 'Trading', 'Whop'], [/HORIIZON/, 'Trading', 'Horizon'], [/BBFUNDED/, 'Trading', 'BBFunded'],
  [/TRADER\.FTM|FTMO/, 'Trading', 'FTMO'], [/PROTRADINGLABS/, 'Trading', 'ProTradingLabs'],
  [/APPLE\.COM/, 'Abonnements', 'Apple'], [/SPOTIFY/, 'Abonnements', 'Spotify'], [/ANTHROPIC/, 'Abonnements', 'Claude (Anthropic)'], [/UBER \*ONE/, 'Abonnements', 'Uber One'],
  [/KAHOOT/, 'Abonnements', 'Kahoot'], [/MICROSOFT/, 'Abonnements', 'Microsoft'], [/NETFLIX|DISNEY|CANAL\+|DEEZER|YOUTUBE|OPENAI|CHATGPT|AMAZON PRIME/, 'Abonnements'],
  [/WINAMAX|BETCLIC|UNIBET/, 'Remboursements & gains', null, 'in'],
  [/DDFIP|DGFIP/, 'Remboursements & gains', 'Impôts (remboursement)'], [/PRIME PARRAINAGE/, 'Remboursements & gains', 'Prime de parrainage'],
  [/CPAM|\bCAF\b|REMBOURSEMENT/, 'Remboursements & gains'],
  [/FITNESS PARK|BASIC.?FIT|MYPROTEIN|BIOTECH|URBAN ROCKS|DECATHLON/, 'Santé & sport'],
  [/DOCTEUR|\bDR\b|PHARMA|SELARL|ZENOU|MEDECIN|DENTI|OPTIC|LABORATOIRE/, 'Santé & sport'],
  [/UBER \* ?EATS|DELIVEROO|MCDONALD|MC DONALD|\bBK\b|BURGER KING|KFC|QUICK|BURRITO|DOUGH|TAQUIN|ASIE|MEMOLI|BABOOTEA|PAIN QUOTIDIEN|BRIOCHE|RESTO|RESTAURANT|PATISS|BOULANG|BLACHERE|CUPKIE|GLACE|COCCI|SELECTA|MAXICOFFEE|SALFIANA|ECUME|HORETO|FABRI|PAINS PA|MARQUISE|ROSIERE|SUSHI|PIZZ|CAFE|STARBUCKS/, 'Restaurants'],
  [/INTERMARCHE|CARREFOUR|LIDL|FRANPRIX|PICARD|AUCHAN|LECLERC|MONOPRIX|ESPACE FRUITS|SENKO|CASINO|ALDI|NETTO|SUPER U|HYPER U/, 'Courses'],
  [/ESSO|TOTAL|CERTAS|PETRO|COFIROUTE|SAPN|AUTOROUTE|PONT DE N|\bUBER\b|IDFM|SNCF|RATP|PARKING|IVS FRANCE|COMMUNE DE|PERMIS|BOLT|NAVIGO/, 'Transport'],
  [/LUFTHAN|AIR FRANCE|EASYJET|RYANAIR|TRANSAVIA|GETYOURGUIDE|BOOKING|AIRBNB|HOTEL/, 'Voyages'],
  [/PATHE|UGC|MICROMANIA|STEAM|INSTANT GAMING|SKINBARON|CULTURA|FNAC|SEA LIFE|WOODY|UNDER THE SEA|SHOTGUN|RESONANC|BETCLIC|WINAMAX|FDJ|POP MART|WANKUL|PINTEL|UNIPOP|LIBRAIRIE|TABAC|PLAYSTATION|NINTENDO/, 'Loisirs'],
  [/^RET(RAIT)? DAB|^RETRAIT/, 'Retraits', 'Retrait au distributeur'],
  [/YSL|TEMU|TIKTOK|CDISCOUNT|AMAZON|MINISO|UNDIZ|ZHZ|MAC DOUGLAS|TANGEM|STOCK-LENS|JAXXED|ARTHUR ET MALO|AIGOO|ZARA|H&M|SHEIN|VINTED|IKEA/, 'Shopping']
];

/* noms propres des enseignes courantes (sinon : les premiers mots du libellé) */
const NAMES = [
  [/MCDONALD|MC DONALD/, 'McDonald’s'], [/\bBK\b|BURGER KING/, 'Burger King'], [/KFC/, 'KFC'], [/QUICK/, 'Quick'], [/UBER \* ?EATS/, 'Uber Eats'], [/\bUBER\b/, 'Uber'],
  [/BRIOCHE DOREE/, 'Brioche Dorée'], [/BLACHERE/, 'Marie Blachère'], [/PAIN QUOTIDIEN/, 'Le Pain Quotidien'], [/SELECTA/, 'Selecta'], [/STARBUCKS/, 'Starbucks'],
  [/CARREFOUR/, 'Carrefour'], [/LIDL/, 'Lidl'], [/INTERMARCHE/, 'Intermarché'], [/FRANPRIX/, 'Franprix'], [/PICARD/, 'Picard'], [/MONOPRIX/, 'Monoprix'], [/AUCHAN/, 'Auchan'], [/LECLERC/, 'E.Leclerc'],
  [/CERTAS|ESSO/, 'Esso'], [/TOTAL/, 'TotalEnergies'], [/COFIROUTE/, 'Cofiroute (péage)'], [/SAPN|AUTOROUTE/, 'Péage autoroute'], [/PONT DE N/, 'Pont de Normandie'], [/IDFM/, 'Navigo (IDF Mobilités)'], [/SNCF/, 'SNCF'], [/RATP/, 'RATP'], [/PERMIS/, 'Auto-école'],
  [/LUFTHAN/, 'Lufthansa'], [/GETYOURGUIDE/, 'GetYourGuide'], [/AIRBNB/, 'Airbnb'], [/BOOKING/, 'Booking.com'],
  [/PATHE/, 'Pathé'], [/UGC/, 'UGC'], [/CULTURA/, 'Cultura'], [/MICROMANIA/, 'Micromania'], [/FNAC/, 'Fnac'], [/STEAM/, 'Steam'], [/INSTANT GAMING/, 'Instant Gaming'], [/SKINBARON/, 'SkinBaron'],
  [/WINAMAX/, 'Winamax'], [/BETCLIC/, 'Betclic'], [/FDJ/, 'FDJ'], [/POP MART/, 'Pop Mart'], [/SEA LIFE/, 'Sea Life'], [/SHOTGUN/, 'Shotgun'], [/WANKUL/, 'Wankul'], [/LIBRAIRIE/, 'Librairie'], [/TABAC/, 'Tabac'],
  [/FITNESS PARK/, 'Fitness Park'], [/MYPROTEIN/, 'Myprotein'], [/DOCTEUR|\bDR\b/, 'Médecin'], [/PHARMA/, 'Pharmacie'],
  [/TEMU/, 'Temu'], [/TIKTOK/, 'TikTok Shop'], [/CDISCOUNT/, 'Cdiscount'], [/AMAZON/, 'Amazon'], [/MINISO/, 'Miniso'], [/UNDIZ/, 'Undiz'], [/YSL/, 'YSL Beauty'], [/TANGEM/, 'Tangem'], [/MAC DOUGLAS/, 'Mac Douglas'], [/ARTHUR ET MALO/, 'Arthur & Malo'], [/ZARA/, 'Zara']
];
const norm = (s) => String(s || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const clean = (label) => norm(label).replace(/^CARTE \d\d\/\d\d\s+/, '').replace(/\s+\d[\d ]*,\d\d\s+[A-Z]{3}$/, '').replace(/\s+/g, ' ').trim();
/* un mot avec des chiffres : on garde le début en lettres (LUFTHAN220410515 → LUFTHAN), sinon on l'enlève */
const tok = (t) => { if (!/\d/.test(t)) return t; const m = t.match(/^([A-Z*.&'/-]{3,})\d/); return m ? m[1] : (/\d.*\d/.test(t) ? '' : t); };
A.bankKey = (label) => clean(label).split(' ').map(tok).filter(Boolean).slice(0, 4).join(' ');
const titled = (s) => s.toLowerCase().replace(/(^|[\s'(/-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const userRules = () => A.setting('bankrules').map || {};

/* catégorie et nom lisible d'une opération */
A.bankCat = (label, amount) => {
  const L = clean(label), key = A.bankKey(label), isVir = /^(VIR|PRIME)\b/.test(L);
  const rule = RULES.find(([re, , , dir]) => re.test(L) && (!dir || (dir === 'in' ? amount > 0 : amount < 0)));
  let name = rule && rule[2];
  if (!name) { const nm = NAMES.find(([re]) => re.test(L)); if (nm) name = nm[1]; }
  if (!name) {
    const s = L.replace(/^(VIR(EMENT)?( INST)?( SEPA)?|PRLV( SEPA)?)\s+/, '').replace(/^(M|MR|MME|MLE|M\.)\s+/, '').replace(/^(SUMUP|SQ|SP|PAYPAL)\s*\*\s*/, '').replace(/\*/g, ' ');
    const w = s.split(' ').map(tok).filter((t) => t && t.length > 1); name = titled(w.slice(0, /^(VIR|PRLV|PRIME)\b/.test(L) ? 3 : 2).join(' ')) || 'Opération';
  }
  let cat = userRules()[key] || (rule && rule[1]);
  if (!cat) cat = amount > 0 ? (isVir ? 'Virements reçus' : /^CARTE/.test(norm(label)) ? 'Autres dépenses' : 'Autres entrées') : 'Autres dépenses';
  return { cat, name, key };
};

/* lecture du relevé : CSV « Date opération ; Date valeur ; libellé ; Débit ; Crédit » (ou une colonne Montant) */
const hash = (str) => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0'); };
A.bankParse = (text) => {
  const lines = String(text || '').replace(/^﻿/, '').replace(/\r/g, '').split('\n').filter((l) => l.trim());
  if (lines.length < 2) return null;
  const sep = lines[0].includes(';') ? ';' : ',', head = lines[0].split(sep).map((h) => norm(h).replace(/"/g, '').trim());
  const at = (p) => head.findIndex((h) => h.startsWith(p));
  const iD = at('DATE OP') >= 0 ? at('DATE OP') : at('DATE'), iL = at('LIBELLE') >= 0 ? at('LIBELLE') : at('LABEL'), iDeb = at('DEBIT'), iCre = at('CREDIT'), iAmt = at('MONTANT');
  if (iD < 0 || iL < 0 || (iAmt < 0 && (iDeb < 0 || iCre < 0))) return null;
  const n = (s) => { const v = parseFloat(String(s || '').replace(/["\s  ]/g, '').replace(',', '.')); return isFinite(v) ? v : 0; };
  const out = [], seen = {};
  lines.slice(1).forEach((l) => {
    const c = l.split(sep).map((x) => x.replace(/^"|"$/g, ''));
    const m = (c[iD] || '').trim().match(/^(\d\d)\/(\d\d)\/(\d{4})$/); if (!m) return;
    const date = `${m[3]}-${m[2]}-${m[1]}`, label = (c[iL] || '').replace(/\s+/g, ' ').trim(); if (!label) return;
    const amount = Math.round((iAmt >= 0 ? n(c[iAmt]) : -Math.abs(n(c[iDeb])) + Math.abs(n(c[iCre]))) * 100) / 100;
    const base = date + '|' + label + '|' + amount.toFixed(2), k = (seen[base] = (seen[base] || 0) + 1);
    out.push({ id: 'b' + hash(base + '|' + k), date, label, amount });
  });
  return out;
};
/* un .zip de la banque : on sort le premier .csv (lecteur zip minimal, décompression du navigateur) */
async function unzipCsv(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf); let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) return null;
  let c = dv.getUint32(e + 16, true); const count = dv.getUint16(e + 10, true);
  for (let i = 0; i < count && dv.getUint32(c, true) === 0x02014b50; i++) {
    const method = dv.getUint16(c + 10, true), size = dv.getUint32(c + 20, true), nl = dv.getUint16(c + 28, true), xl = dv.getUint16(c + 30, true), kl = dv.getUint16(c + 32, true), off = dv.getUint32(c + 42, true);
    const name = new TextDecoder().decode(u8.subarray(c + 46, c + 46 + nl)); c += 46 + nl + xl + kl;
    if (!/\.csv$/i.test(name)) continue;
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = u8.subarray(start, start + size);
    if (method === 0) return data;
    if (method === 8 && typeof DecompressionStream !== 'undefined') return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    return null;
  }
  return null;
}
async function readStatement(file) {
  const buf = await file.arrayBuffer(); let bytes = new Uint8Array(buf);
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) bytes = await unzipCsv(buf);
  if (!bytes) return null;
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { return new TextDecoder('windows-1252').decode(bytes); }
}

/* solde : le solde donné un jour + les opérations depuis */
const meta = (o) => o._m || (o._m = { ...A.bankCat(o.label, o.amount), ...(o.name ? { name: o.name } : {}), ...(o.key ? { key: o.key } : {}) });
const raw = (o) => { const { id, _m, ...d } = o; return d; };
const nameOf = (o) => meta(o).name, keyOf = (o) => meta(o).key;
const anchor = () => A.setting('bank');
const lastDate = () => S.bank.reduce((m, o) => (o.date > m ? o.date : m), '');
const offset = () => { const a = anchor(); return a.balance == null ? null : a.balance - A.sum(S.bank.filter((o) => o.date <= a.at), (o) => o.amount); };
function balanceSeries() {
  const off = offset(); if (off == null || !S.bank.length) return [];
  const byDay = {}; S.bank.forEach((o) => (byDay[o.date] = (byDay[o.date] || 0) + o.amount));
  const days = Object.keys(byDay).sort(), out = []; let bal = off, j = 0;
  const first = A.addDays(days[0], -1);
  for (let d = first; d <= A.TODAY; d = A.addDays(d, 1)) { while (j < days.length && days[j] <= d) bal += byDay[days[j++]]; out.push({ d, v: Math.round(bal * 100) / 100 }); }
  return out;
}
const balanceAt = (d) => { const off = offset(); return off == null ? null : off + A.sum(S.bank.filter((o) => o.date <= d), (o) => o.amount); };
const monthEnd = (m) => { const d = A.addDays(A.monthAdd(m, 1) + '-01', -1); return d < A.TODAY ? d : A.TODAY; };
const signed = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + A.money(Math.abs(v));

function balanceCard() {
  const day = balanceSeries(); if (day.length < 2) return '';
  const per = A.ui('bper', '6M'), cut = { '1M': A.addDays(A.TODAY, -30), '6M': A.addDays(A.TODAY, -182), '1A': A.addDays(A.TODAY, -365), Tout: '0000' }[per] || '0000';
  let sub = day.filter((p) => p.d >= cut); if (sub.length < 2) sub = day.slice(-2);
  const N = Math.min(150, sub.length), pts = [];
  for (let k = 0; k < N; k++) pts.push(sub[Math.round(k * (sub.length - 1) / (N - 1))]);
  return `<section class="card evo-card"><div class="ev-top"><h2 class="h">Évolution du solde</h2></div>${A.evo(pts, { mode: 's', cur: 'EUR' })}
    <div class="ev-per">${A.seg('bper', [['1M', '1M'], ['6M', '6M'], ['1A', '1A'], ['Tout', 'Tout']], per)}</div></section>`;
}

A.views.compte = () => {
  const imp = '<button class="btn pri" type="button" data-act="bank-imp">Importer un relevé</button>';
  if (!S.bank.length) return `${A.status()}${A.hero({ title: 'Compte courant', acts: [imp] })}<div class="empty"><h2 class="h">Importe ton relevé</h2>
    <p style="margin:0;max-width:480px">Télécharge l’historique de ton compte au format CSV sur le site de ta banque (le .zip de Fortuneo marche aussi). L’appli classe chaque opération toute seule : courses, restos, abonnements, épargne… Tu pourras corriger.</p>${imp}</div>`;
  const m = S.month, inM = S.bank.filter((o) => (o.date || '').slice(0, 7) === m);
  const K = (o) => kindOf(o.cat);
  const spent = -A.sum(inM.filter((o) => K(o) === 'out'), (o) => o.amount), income = A.sum(inM.filter((o) => K(o) === 'in'), (o) => o.amount);
  const saved = -A.sum(inM.filter((o) => K(o) === 'move' && o.amount < 0), (o) => o.amount), fromOwn = A.sum(inM.filter((o) => K(o) === 'move' && o.amount > 0), (o) => o.amount);
  const prevSpent = -A.sum(S.bank.filter((o) => (o.date || '').slice(0, 7) === A.monthAdd(m, -1) && K(o) === 'out'), (o) => o.amount);
  const isCur = m === A.TODAY.slice(0, 7), bal = balanceAt(monthEnd(m)), net = A.sum(inM, (o) => o.amount), last = lastDate(), a = anchor();
  const hero = A.hero({ title: 'Compte courant', sub: esc(a.name || 'Compte') + (last ? ' · dernière opération le ' + esc(A.dayLabel(last)) : ''), nav: A.monthNav(''),
    label: isCur ? 'Solde' : 'Solde fin ' + esc(A.monthName(m)), value: bal == null ? '—' : A.money(bal),
    chip: inM.length ? signed(net) + ' en ' + esc(A.monthName(m)) : '', ccls: net > 0 ? 'pos' : net < 0 ? 'neg' : '',
    acts: [imp], more: [['bank-bal', 'Corriger le solde']] });
  /* où part l'argent : catégories de dépenses du mois, un clic filtre la liste */
  const byCat = {}; inM.filter((o) => K(o) === 'out').forEach((o) => (byCat[o.cat] = (byCat[o.cat] || 0) - o.amount));
  const cats = Object.entries(byCat).filter(([, v]) => Math.abs(v) > 0.004).sort((x, y) => y[1] - x[1]), cmax = Math.max(1e-9, ...cats.map(([, v]) => Math.abs(v)));
  const filt = A.ui('bcat', '');
  const catRows = cats.map(([c, v]) => `<li><button type="button" class="${filt === c ? 'on' : ''}" data-act="ui" data-k="bcat" data-v="${filt === c ? '' : esc(c)}"><span class="bk-c">${esc(c)}</span>
    <span class="mm-bar"><i class="${v < 0 ? 'n' : 'p'} inv" style="left:0;width:${Math.max(1.5, Math.abs(v) / cmax * 100).toFixed(2)}%"></i></span>
    <span class="mm-n">${A.money(v)}<small>${spent > 0 ? Math.round(v / spent * 100) + ' %' : ''}</small></span></button></li>`).join('');
  /* dépenses des 12 derniers mois */
  const months = []; for (let k = -11; k <= 0; k++) months.push(A.monthAdd(m, k));
  const per = months.map((x) => ({ m: x, v: -A.sum(S.bank.filter((o) => (o.date || '').slice(0, 7) === x && K(o) === 'out'), (o) => o.amount) }));
  /* opérations du mois */
  const list = inM.filter((o) => !filt || o.cat === filt).sort((x, y) => y.date.localeCompare(x.date) || x.amount - y.amount);
  const ops = list.map((o) => `<button type="button" class="bk-op ${K(o)}" data-act="bank-edit" data-id="${esc(o.id)}"><span class="bk-d">${esc(A.dayLabel(o.date).replace(/\.? \d{4}$/, ''))}</span>
    <span class="bk-n"><b>${esc(nameOf(o))}</b><small>${esc(o.cat)}${o.note ? ' · ' + esc(o.note) : ''}</small></span><span class="bk-a ${o.amount > 0 ? 'pos' : ''}">${signed(o.amount)}</span></button>`).join('');
  return `${A.status()}${hero}
  <div class="kpis">
    ${A.kpi('Rentré', A.money(income), fromOwn > 0.004 ? '+ ' + A.money(fromOwn) + ' de tes comptes' : 'en ' + esc(A.monthName(m)))}
    ${A.kpi('Dépensé', A.money(spent), prevSpent > 0.004 ? (spent >= prevSpent ? '+' : '−') + A.money(Math.abs(spent - prevSpent)) + ' vs ' + esc(A.monthName(A.monthAdd(m, -1))) : 'en ' + esc(A.monthName(m)))}
    ${A.kpi('Mis de côté', A.money(saved), 'épargne et investissements')}
  </div>
  ${balanceCard()}
  <div class="row">
    <section class="card" style="flex:1 1 360px"><div><h2 class="h">Où part ton argent</h2><p class="lbl" style="margin-top:4px">Dépenses de ${esc(A.monthName(m))}, touche une catégorie pour voir le détail</p></div>
      ${cats.length ? `<ol class="mm bk-cats">${catRows}</ol>` : '<p class="lbl">Aucune dépense ce mois-ci</p>'}</section>
    <section class="card" style="flex:1 1 360px"><div><h2 class="h">Dépensé par mois</h2><p class="lbl" style="margin-top:4px">Hors épargne, investissements et virements entre tes comptes</p></div>
      ${A.bars(per.map((x) => ({ label: A.monthShort(x.m), v: x.v, cur: x.m === m, title: A.monthLong(x.m) + ' : ' + A.money(x.v) })), { cls: 'spend', aria: 'Dépenses des 12 derniers mois' })}</section>
  </div>
  <section class="card"><div class="head"><div><h2 class="h">Opérations de ${esc(A.monthName(m))}</h2><p class="lbl" style="margin-top:4px">${list.length} opération${list.length > 1 ? 's' : ''}${filt ? ' · ' + esc(filt) : ''} · touche une ligne pour la reclasser</p></div>
    ${filt ? `<button class="btn sm" type="button" data-act="ui" data-k="bcat" data-v="">Tout afficher</button>` : ''}</div>
    ${list.length ? `<div class="bk-ops">${ops}</div>` : '<p class="lbl">Aucune opération ce mois-ci</p>'}</section>`;
};

/* reclasser une opération (et, si tu veux, toutes celles du même nom, plus les prochaines importées) */
function formEdit(o) {
  const k = keyOf(o), same = S.bank.filter((x) => keyOf(x) === k), groups = [['out', 'Dépenses'], ['in', 'Argent reçu'], ['move', 'Épargne, investissements, tes comptes']];
  A.open('Opération', `<p style="margin:0;font-weight:600">${esc(nameOf(o))} <span class="lbl" style="font-weight:400">· ${esc(A.dayLabel(o.date))} · ${signed(o.amount)}</span></p>
    <p class="lbl" style="margin:0;word-break:break-word">${esc(o.label)}</p>
    ${A.field('Catégorie', `<select name="cat">${groups.map(([k, l]) => `<optgroup label="${l}">${A.options(CATS.filter((c) => c[1] === k).map((c) => [c[0], c[0]]), o.cat)}</optgroup>`).join('')}</select>`)}
    ${same.length > 1 ? `<label class="chk"><input type="checkbox" name="all" checked><span>Pareil pour les ${same.length} opérations « ${esc(nameOf(o))} »<small>et pour celles que tu importeras plus tard</small></span></label>` : ''}
    ${A.field('Note', `<input name="note" value="${esc(o.note || '')}" placeholder="Facultatif" maxlength="200">`)}`, (f) => {
    const cat = KIND[f.cat] ? f.cat : o.cat;
    if (f.all && same.length > 1) {
      A.put('settings', 'bankrules', { map: { ...userRules(), [k]: cat } });
      same.forEach((x) => { if (x.cat !== cat || x.id === o.id) A.put('bank', x.id, { ...raw(x), cat, ...(x.id === o.id ? { note: f.note.trim() } : {}) }); });
      A.toast(same.length + ' opérations classées en ' + cat);
    } else { A.put('bank', o.id, { ...raw(o), cat, note: f.note.trim() }); }
  }, 'Enregistrer');
}

/* import d'un relevé : aperçu, puis ajout des seules opérations nouvelles */
let PEND = null;
function formImport() {
  PEND = null; const a = anchor();
  A.open('Importer un relevé', `<p class="lbl" style="margin:0">Le fichier CSV de l’historique de ton compte, téléchargé sur le site de ta banque. Le .zip de Fortuneo marche tel quel. Les opérations déjà importées sont ignorées.</p>
    ${A.field('Fichier', '<input type="file" name="file" accept=".csv,.zip,text/csv,application/zip" data-on="bank-file">')}
    <p class="lbl" id="bankPrev" style="margin:0"></p>
    ${a.balance == null ? A.field('Solde actuel du compte (€)', '<input name="bal" inputmode="decimal" placeholder="Ex. 1 250,00">') + '<p class="lbl" style="margin:0">Il sert à tracer l’évolution du solde. Tu pourras le corriger plus tard.</p>' : ''}
    ${A.field('Nom du compte', `<input name="name" value="${esc(a.name || '')}" placeholder="Ex. Fortuneo" maxlength="40">`)}`, (f) => {
    if (!PEND) return 'Choisis d’abord le fichier de ton relevé.';
    const bal = String(f.bal || '').trim() ? A.num(f.bal) : null;
    if (f.bal != null && String(f.bal).trim() && !isFinite(bal)) return 'Le solde doit être un nombre.';
    importOps(PEND, bal, (f.name || '').trim());
  }, 'Importer');
}
A.changes['bank-file'] = async (el, form) => {
  const p = form.querySelector('#bankPrev'); PEND = null; if (!el.files || !el.files[0]) { p.textContent = ''; return; }
  p.textContent = 'Lecture du fichier…';
  try {
    const ops = A.bankParse(await readStatement(el.files[0]));
    if (!ops || !ops.length) { p.textContent = 'Je ne reconnais pas ce fichier : il faut l’historique du compte au format CSV.'; return; }
    const have = new Set(S.bank.map((o) => o.id)), fresh = ops.filter((o) => !have.has(o.id)), ds = ops.map((o) => o.date).sort();
    PEND = { fresh, last: ds[ds.length - 1] };
    p.innerHTML = `${ops.length} opérations du ${esc(A.dayLabel(ds[0]))} au ${esc(A.dayLabel(ds[ds.length - 1]))} · <b>${fresh.length ? fresh.length + ' nouvelle' + (fresh.length > 1 ? 's' : '') : 'aucune nouvelle'}</b>${ops.length - fresh.length ? ', ' + (ops.length - fresh.length) + ' déjà là' : ''}`;
  } catch (e) { console.error(e); p.textContent = 'Impossible de lire ce fichier.'; }
};
async function importOps(P, bal, name) {
  const now = A.now(), a = anchor();
  if (bal != null || (name && name !== a.name)) await A.put('settings', 'bank', { ...a, ...(bal != null ? { balance: Math.round(bal * 100) / 100, at: P.last } : {}), ...(name ? { name } : {}) });
  const rows = P.fresh.map((o) => ({ ...o, ...A.bankCat(o.label, o.amount) }));
  for (let i = 0; i < rows.length; i += 20) await Promise.all(rows.slice(i, i + 20).map(({ id, ...r }) => A.put('bank', id, { ...r, imp: now })));
  if (rows.length) S.month = rows.map((r) => r.date).sort().pop().slice(0, 7);
  A.toast(rows.length ? rows.length + ' opération' + (rows.length > 1 ? 's' : '') + ' importée' + (rows.length > 1 ? 's' : '') : 'Rien de nouveau');
  A.render();
}
function formBalance() {
  const last = lastDate(), cur = balanceAt(last || A.TODAY);
  A.open('Corriger le solde', `<p class="lbl" style="margin:0">Le solde de ton compte juste après la dernière opération importée${last ? ' (' + esc(A.dayLabel(last)) + ')' : ''}. L’appli recalcule toute la courbe à partir de lui.</p>
    ${A.field('Solde (€)', `<input name="bal" inputmode="decimal" value="${cur == null ? '' : esc(A.dec(Math.round(cur * 100) / 100))}" required>`)}`, (f) => {
    const v = A.num(f.bal); if (!isFinite(v)) return 'Indique un montant.';
    A.put('settings', 'bank', { ...anchor(), balance: Math.round(v * 100) / 100, at: last || A.TODAY }); A.toast('Solde enregistré');
  }, 'Enregistrer');
}
Object.assign(A.acts, {
  'bank-imp': () => formImport(),
  'bank-edit': (el, id) => { const o = A.get('bank', id); if (o) formEdit(o); },
  'bank-bal': () => formBalance()
});
})();
