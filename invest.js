/* Ma vie — module Investissements : portefeuilles, transactions, positions, prix, dividendes, calendrier */
(() => {
const A = window.App, S = A.S, esc = A.esc;
const TYPES = ['CTO', 'PEA', 'PEA-PME', 'Assurance-vie', 'Crypto', 'Autre'];
const EVK = { resultats: 'Résultats', ag: 'Assemblée générale', autre: 'Autre' };
const tickId = (t) => String(t || '').trim().toUpperCase().replace(/[^A-Z0-9_.~:@+-]/g, '_').replace(/^\.+$/, '_') || '_';
const inst = (t) => A.get('instruments', tickId(t));
/* code ISIN : 2 lettres (pays), 9 caractères, 1 chiffre de contrôle (formule de Luhn) */
const isIsin = (v) => {
  const s = String(v || '').trim().toUpperCase(); if (!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(s)) return false;
  const d = s.split('').map((c) => (/\d/.test(c) ? c : String(c.charCodeAt(0) - 55))).join('');
  let sum = 0, dbl = false; for (let i = d.length - 1; i >= 0; i--) { let n = +d[i]; if (dbl) { n *= 2; if (n > 9) n -= 9; } sum += n; dbl = !dbl; }
  return sum % 10 === 0;
};
/* classe d'actif : choisie à la main sur le titre, sinon devinée (portefeuille crypto, nom, secteur) */
const CLASSES = ['Actions', 'ETF', 'Crypto', 'Obligations', 'Private equity', 'Matières premières', 'Immobilier', 'Monétaire', 'Autre'];
const CRYPTO = /^(BTC|XBT|ETH|SOL|XRP|ADA|DOT|DOGE|AVAX|LINK|LTC|BNB|MATIC|POL|ATOM|TRX|SHIB|UNI|XLM|ALGO|NEAR|APT|ARB|OP|SUI|TON|PEPE|USDT|USDC|DAI|EURC)([-_.]?(USD|EUR|USDT))?$/;
const guessClass = (k) => {
  const i = inst(k);
  if (CRYPTO.test(k) || S.trades.some((t) => tickId(t.ticker) === k && A.get('wallets', t.wallet)?.type === 'Crypto')) return 'Crypto';
  const n = ((i && i.name) || '') + ' ' + ((i && i.sector) || '');
  if (/private equity|\bFCPR\b|\bFCPI\b|\bFIP\b|\bLBO\b/i.test(n)) return 'Private equity';
  if (/obligat|\bbonds?\b|treasury|\bOAT\b|aggregate|govt|government/i.test(n)) return 'Obligations';
  if (/\bETC\b|physical (gold|silver)|or physique|matières premières/i.test(n) && /\bETC\b|physical|physique|\bETF\b|UCITS/i.test(n)) return 'Matières premières';
  if (/\bSCPI\b|\bOPCI\b/i.test(n)) return 'Immobilier';
  if (/monétaire|money market/i.test(n)) return 'Monétaire';
  if (/\bETF\b|UCITS|ishares|amundi|lyxor|vanguard|spdr|xtrackers|invesco|indice \(etf\)|\bMSCI\b|S&P 500/i.test(n)) return 'ETF';
  return 'Actions';
};
const assetClass = (t) => { const k = tickId(t), i = inst(k); return (i && CLASSES.includes(i.cls)) ? i.cls : guessClass(k); };
A.assetClass = assetClass;
const cfg = () => A.setting('invest');
const rate = () => cfg().usdPerEur;
const disp = () => cfg().display || 'EUR';
const conv = (x, from, to) => { if (!x || !from || from === to) return x || 0; const r = rate(); if (!r) return x; return from === 'EUR' ? x * r : x / r; };
const sorted = (trs) => trs.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.created || '').localeCompare(b.created || ''));
const walletCur = (id) => A.get('wallets', id)?.currency || 'EUR';
const curOf = (ticker, walletId) => inst(ticker)?.currency || walletCur(walletId);
const kfmt = (v) => Math.abs(v) >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + 'k' : String(Math.round(v));

/* ---------- calculs ---------- */
function positions(trs, upTo) {
  const m = {};
  for (const t of sorted(trs)) {
    if (upTo && t.date > upTo) break;
    const k = tickId(t.ticker), p = m[k] || (m[k] = { ticker: k, qty: 0, cost: 0, realized: 0, lastPrice: null, cur: curOf(t.ticker, t.wallet) });
    const q = +t.qty || 0, pr = +t.price || 0, f = +t.fees || 0;
    if (t.side === 'sell') { const avg = p.qty > 0 ? p.cost / p.qty : 0, qq = Math.min(q, p.qty); p.realized += qq * pr - f - qq * avg; p.cost -= qq * avg; p.qty -= qq; if (p.qty < 1e-9) { p.qty = 0; p.cost = 0; } }
    else { p.cost += q * pr + f; p.qty += q; }
    p.lastPrice = pr;
  }
  return m;
}
/* prix d'un jour donné : interpolé entre deux points connus (la courbe glisse au lieu de faire des marches) */
let hRef = null, hMap = new Map();
const histOf = (ticker) => {
  if (hRef !== S.instruments) { hRef = S.instruments; hMap = new Map(); }
  const k = tickId(ticker); if (hMap.has(k)) return hMap.get(k);
  const i = inst(ticker), m = new Map((i && i.history) || []);
  if (i && i.price != null && i.priceDate) m.set(i.priceDate, +i.price);
  const h = [...m].filter((x) => isFinite(x[1])).sort((a, b) => a[0].localeCompare(b[0])).map(([d, p]) => [d, +p, new Date(d + 'T00:00').getTime()]);
  hMap.set(k, h); return h;
};
function priceAt(ticker, d) {
  const h = histOf(ticker); if (!h.length || d < h[0][0]) return null;
  const t = new Date(d + 'T00:00').getTime();
  for (let j = 0; j < h.length; j++) {
    if (h[j][0] === d) return h[j][1];
    if (h[j][0] > d) { const a = h[j - 1], b = h[j]; return a[1] + (b[1] - a[1]) * (t - a[2]) / ((b[2] - a[2]) || 1); }
  }
  return h[h.length - 1][1];
}
const priceNow = (ticker, fallback) => { const i = inst(ticker); return i && i.price != null ? i.price : fallback; };
function stats(trs, to) {
  const pos = positions(trs);
  let value = 0, cost = 0, realized = 0; const lines = [];
  for (const p of Object.values(pos)) {
    realized += conv(p.realized, p.cur, to);
    if (p.qty <= 0) continue;
    const i = inst(p.ticker), price = priceNow(p.ticker, p.lastPrice), val = p.qty * price;
    value += conv(val, p.cur, to); cost += conv(p.cost, p.cur, to);
    lines.push({ ...p, price, val, valTo: conv(val, p.cur, to), name: i?.name || p.ticker, sector: i?.sector || 'Non renseigné', country: i?.country || 'Non renseigné', latent: val - p.cost, pru: p.cost / p.qty, perf: p.cost ? (val - p.cost) / p.cost : 0, realizedCur: p.realized });
  }
  return { value, cost, latent: value - cost, realized, lines: lines.sort((a, b) => b.valTo - a.valTo), perf: cost ? (value - cost) / cost : 0 };
}
function valueAt(trs, d, to) {
  const pos = positions(trs, d); let v = 0, c = 0;
  for (const p of Object.values(pos)) { if (p.qty <= 0) continue; const pr = priceAt(p.ticker, d) ?? p.lastPrice; v += conv(p.qty * pr, p.cur, to); c += conv(p.cost, p.cur, to); }
  return { v, c };
}
/* valeur et montant investi jour par jour, de la première transaction à aujourd'hui */
function evolution(trs, to) {
  if (!trs.length) return [];
  const first = sorted(trs)[0].date; if (first > A.TODAY) return [];
  const days = Math.round((new Date(A.TODAY + 'T00:00') - new Date(first + 'T00:00')) / 864e5), step = Math.max(1, Math.ceil(days / 700)), out = [];
  for (let d = first; d < A.TODAY; d = A.addDays(d, step)) { const x = valueAt(trs, d, to); out.push({ d, v: x.v, b: x.c }); }
  const x = valueAt(trs, A.TODAY, to); out.push({ d: A.TODAY, v: x.v, b: x.c });
  return out;
}
/* même nombre de points quelle que soit la période : la courbe peut se transformer en douceur d'une période à l'autre */
function resample(sub, N) {
  const T = (d) => new Date(d + 'T00:00').getTime(), t0 = T(sub[0].d), t1 = T(sub[sub.length - 1].d), out = []; let j = 0;
  for (let k = 0; k < N; k++) {
    const t = t0 + (t1 - t0) * k / (N - 1);
    while (j < sub.length - 2 && T(sub[j + 1].d) <= t) j++;
    const a = sub[j], b = sub[j + 1] || a, ta = T(a.d), tb = T(b.d), f = tb > ta ? Math.min(1, Math.max(0, (t - ta) / (tb - ta))) : 0;
    out.push({ d: k === N - 1 ? sub[sub.length - 1].d : A.isoDay(new Date(t)), v: a.v + (b.v - a.v) * f, b: a.b + (b.b - a.b) * f });
  }
  return out;
}
const flow = (t, to) => { const c = curOf(t.ticker, t.wallet), g = (+t.qty || 0) * (+t.price || 0); return conv(t.side === 'sell' ? -(g - (+t.fees || 0)) : g + (+t.fees || 0), c, to); };
const monthEnd = (m) => { const [y, mo] = m.split('-').map(Number); return A.isoDay(new Date(y, mo, 0)); };
/* mois par mois : rendement (hors versements) et montant net investi, pour chaque année */
function monthData(trs, to) {
  if (!trs.length) return [];
  const first = sorted(trs)[0].date.slice(0, 7), curM = A.TODAY.slice(0, 7), years = [];
  if (first > curM) return [];
  for (let y = +first.slice(0, 4); y <= +curM.slice(0, 4); y++) {
    const months = []; let comp = 1, any = false, invY = 0;
    for (let mo = 1; mo <= 12; mo++) {
      const m = y + '-' + A.pad(mo); if (m < first || m > curM) continue;
      const F = A.sum(trs.filter((t) => (t.date || '').slice(0, 7) === m), (t) => flow(t, to));
      const end = m === curM ? A.TODAY : monthEnd(m), v0 = valueAt(trs, monthEnd(A.monthAdd(m, -1)), to).v, v1 = valueAt(trs, end, to).v;
      const den = v0 + F / 2, r = den > 0 ? (v1 - v0 - F) / den : null;
      if (r != null) { comp *= 1 + r; any = true; }
      invY += F; months.push({ m, r, F, now: m === curM });
    }
    years.push({ year: String(y), months: months.reverse(), r: any ? comp - 1 : null, F: invY });
  }
  return years.reverse();
}
function moves(lines, days) {
  const d = A.addDays(A.TODAY, -days);
  return lines.map((l) => { const p0 = priceAt(l.ticker, d); if (!p0) return null; const r = l.price / p0 - 1; return { l, r, amt: l.qty * (l.price - p0) }; }).filter(Boolean).sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, 6);
}
const divsOf = (walletId) => S.dividends.filter((x) => !walletId || x.wallet === walletId);
const divSum = (list, to, f) => A.sum(list.filter(f), (x) => conv(x.amount || 0, x.currency || curOf(x.ticker, x.wallet), to));
const last365 = (x) => x.status === 'paid' && x.date <= A.TODAY && x.date > A.addDays(A.TODAY, -365);
A.investCurve = () => { const to = disp(), out = []; if (!S.trades.length) return out;
  for (let k = -11; k <= 0; k++) { const m = A.monthAdd(A.TODAY.slice(0, 7), k), end = k === 0 ? A.TODAY : A.addDays(A.monthAdd(m, 1) + '-01', -1); out.push({ m, v: valueAt(S.trades, end, to).v }); }
  return out; };
A.investedIn = (m) => { const to = disp(); return { v: A.sum(S.trades.filter((t) => (t.date || '').slice(0, 7) === m), (t) => flow(t, to)), cur: to }; };
/* argent placé dans le mois, par classe d'actif (actions, ETF, crypto…), en euros, achats moins ventes : sert au flux de l'Accueil */
/* par classe d'actif, sur la période : v = argent mis (achats − ventes, en €) ; now = ce que valent aujourd'hui les achats de la période (valeur latente) */
A.investFlowBy = (m) => { const by = {}, now = {};
  for (const t of S.trades) {
    if ((t.date || '').slice(0, m.length) !== m) continue;
    const c = assetClass(t.ticker), f = flow(t, 'EUR'); by[c] = (by[c] || 0) + f;
    let g = 0; if (t.side !== 'sell') { const p = priceNow(t.ticker, null); if (p != null) g = conv((+t.qty || 0) * (p - (+t.price || 0)) - (+t.fees || 0), curOf(t.ticker, t.wallet), 'EUR'); }
    now[c] = (now[c] || 0) + f + g;
  }
  return Object.entries(by).map(([k, v]) => ({ k, name: k, v, now: now[k] })).sort((a, b) => b.v - a.v); };
A.investSummary = () => { const s = stats(S.trades, disp()); return { ...s, cur: disp(), wallets: S.wallets.length }; };

/* ---------- morceaux d'écran ---------- */
function banners(trs) {
  const held = stats(trs, disp()).lines;
  let out = '';
  if (held.length) {
    const last = held.map((l) => inst(l.ticker)?.priceDate || '').sort().pop();
    const age = last ? Math.round((new Date(A.TODAY) - new Date(last)) / 864e5) : null;
    if (age == null || age > 3) out += `<p class="banner">${age == null ? 'Les prix n’ont pas encore été mis à jour' : 'Certains prix datent de ' + age + ' jours'}. <button class="btn sm" type="button" data-act="inv-refresh" style="margin-left:8px">Actualiser les prix</button></p>`;
    const miss = (A.setting('prices').failed || []).filter((t) => held.some((l) => l.ticker === tickId(t)));
    if (miss.length) out += `<p class="banner">Prix introuvable automatiquement pour ${esc(miss.join(', '))} : indique son code ISIN (12 caractères, sur ton relevé ou la fiche du titre chez ton courtier), ou saisis le prix à la main. ${miss.slice(0, 3).map((t) => `<button class="btn sm" type="button" data-act="inst-edit" data-id="${esc(tickId(t))}" style="margin-left:8px">ISIN de ${esc(t)}</button>`).join('')}<button class="btn sm" type="button" data-act="inv-prices" style="margin-left:8px">Saisir un prix</button></p>`;
  }
  const curs = new Set(S.wallets.map((w) => w.currency).concat(S.instruments.map((i) => i.currency)).filter(Boolean));
  if (curs.size > 1 && !rate()) out += '<p class="banner">Tu as des montants en $ et en € : indique le taux de change dans « Mettre à jour les prix » pour les additionner correctement.</p>';
  return out;
}
const tabs = (on) => `<nav class="tabs" aria-label="Onglets">${[['investissements', 'Vue d’ensemble'], ['inv-transactions', 'Transactions'], ['inv-dividendes', 'Dividendes'], ['inv-calendrier', 'Calendrier']].map(([h, l]) => `<a href="#${h}" class="${h === on ? 'on' : ''}"${h === on ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;
function kpis(st, divs, to) {
  const rec = divSum(divs, to, last365);
  return `<div class="kpis">
    ${A.kpi('Investi', A.money(st.cost, false, to), 'Ce que tu as payé pour ce que tu possèdes')}
    ${A.kpi('Dividendes reçus', A.money(rec, false, to), 'Sur 12 mois · rendement ' + A.pct(st.value ? rec / st.value : 0, false))}
  </div>`;
}
function evoCard(trs, to, title) {
  const day = evolution(trs, to), per = A.ui('per', '1A'), mode = A.ui('evo', 'v');
  const head = `<div class="ev-top"><h2 class="h">${title}</h2>${A.seg('evo', [['v', 'Valeur'], ['p', '%']], mode)}</div>`;
  if (day.length < 2) return `<section class="card evo-card">${head}<p class="lbl">La courbe apparaît le lendemain de ta première transaction.</p></section>`;
  const cut = { '1M': A.addDays(A.TODAY, -30), '6M': A.addDays(A.TODAY, -182), '1A': A.addDays(A.TODAY, -365), Tout: '0000' }[per] || '0000';
  let sub = day.filter((p) => p.d >= cut); if (sub.length < 2) sub = day.slice(-2);
  let pts = resample(sub, 120);
  if (mode === 'p') pts = pts.map((p) => ({ d: p.d, v: p.b ? (p.v - p.b) / p.b * 100 : 0 }));
  return `<section class="card evo-card">${head}${A.evo(pts, { mode, cur: to })}
    <div class="ev-per">${A.seg('per', [['1M', '1M'], ['6M', '6M'], ['1A', '1A'], ['Tout', 'Tout']], per)}</div></section>`;
}

const pct1 = (r) => (r > 0.0005 ? '+' : r < -0.0005 ? '−' : '') + Math.abs(r * 100).toFixed(1).replace('.', ',') + ' %';
const money0 = (n, to) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: to, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(n).replace(/[\u202f\u00a0]/g, ' ').replace('-', '−');
function heatCards(trs, to) {
  const years = monthData(trs, to); if (!years.length) return '';
  const mode = A.ui('mm', 'r'), Y = years.find((y) => y.year === A.ui('mmy', years[0].year)) || years[0], perf = mode === 'r';
  const ms = Y.months, max = Math.max(1e-9, ...ms.map((x) => Math.abs(perf ? (x.r || 0) : x.F)));
  const rows = ms.map((x) => {
    const v = perf ? x.r : x.F, has = v != null && Math.abs(v) > (perf ? 0.00005 : 0.5);
    const w = has ? Math.max(1.5, Math.abs(v) / max * (perf ? 50 : 100)) : 0;
    const left = perf ? (v < 0 ? 50 - w : 50) : 0;
    const txt = !has ? '—' : perf ? pct1(v) : money0(v, to);
    return `<li class="${x.now ? 'now' : ''}" title="${esc(A.monthLong(x.m))}"><span class="mm-m">${esc(A.monthName(x.m))}${x.now ? '<small>en cours</small>' : ''}</span>
      <span class="mm-bar${perf ? ' mid' : ''}"><i class="${v < 0 ? 'n' : 'p'}${perf ? '' : ' inv'}" style="left:${left.toFixed(2)}%;width:${w.toFixed(2)}%"></i></span>
      <span class="mm-n ${perf && has ? A.cls(v) : ''}">${txt}</span></li>`;
  }).join('');
  const big = perf ? (Y.r == null ? '—' : pct1(Y.r)) : money0(Y.F, to);
  const sub = perf ? 'de rendement en ' + Y.year + ', hors versements' : 'investis en ' + Y.year;
  return `<section class="card mm-card"><div class="ev-top"><h2 class="h">Mois par mois</h2>${A.seg('mm', [['r', 'Rendement'], ['i', 'Investi']], mode)}</div>
    <div class="ev-head"><span class="ev-v">${big}</span><span class="ev-date">${sub}</span></div>
    ${years.length > 1 ? `<div class="ev-per">${A.seg('mmy', years.map((y) => [y.year, y.year]), Y.year)}</div>` : ''}
    <ol class="mm">${rows}</ol></section>`;
}
function posVisual(lines, to) {
  const tot = A.sum(lines, (l) => l.valTo) || 1;
  if (A.ui('pos', 'ring') === 'map') return A.treemap(lines.map((l) => ({ name: l.ticker, v: l.valTo, sub: A.pct(l.valTo / tot, false) + ' · ' + A.pct(l.perf), bg: A.tone(l.perf) }))) + '<p class="lbl">Taille = poids · couleur = performance (vert : gain, orange : perte)</p>';
  return A.donut(lines.map((l) => ({ name: l.ticker, v: l.valTo })), String(lines.length), lines.length > 1 ? 'positions' : 'position');
}
function moveCard(lines, cur) {
  const k = A.ui('mv', 'w'), list = moves(lines, { w: 7, m: 31, q: 92 }[k]);
  return `<section class="card" style="flex:2 1 320px"><div class="head" style="align-items:center"><div><h2 class="h">Mouvements</h2><p class="lbl" style="margin-top:4px">Plus fortes variations des prix</p></div>${A.seg('mv', [['w', 'Semaine'], ['m', 'Mois'], ['q', '3 mois']], k)}</div>
  ${list.length ? `<div class="list">${list.map((x) => `<div class="item"><span class="av">${esc(x.l.ticker[0] || '?')}</span><div class="grow"><div style="font-weight:600">${esc(x.l.name)}</div><div class="lbl">${esc(x.l.ticker)}</div></div><div style="text-align:right"><div class="${A.cls(x.r)}" style="font-weight:600">${A.pct(x.r)}</div><div class="lbl">${A.money(x.amt, true, x.l.cur)}</div></div></div>`).join('')}</div>` : '<p class="lbl">Les variations apparaissent quand tu as mis à jour les prix au moins deux fois sur la période</p>'}</section>`;
}
/* prix automatiques : la fonction « prix » de Supabase (CoinGecko, Kraken, Yahoo, Stooq, BCE) ; à l'ouverture si les prix ont plus d'une heure */
let pricing = false;
A.refreshPrices = async (manual) => {
  if (!A.callFn || S.offline || pricing || !S.trades.length) return;
  const at = A.setting('prices').at;
  if (!manual && at && Date.now() - Date.parse(at) < 60 * 60 * 1000) return;
  pricing = true; if (manual) A.toast('Actualisation des prix…');
  try {
    const { data, error } = await A.callFn('prix'); if (error) throw error;
    const r = data && data.report && data.report[0];
    if (manual) A.toast(data && data.skipped ? 'Les prix sont déjà à jour' : r ? r.ok.length + ' prix actualisé' + (r.ok.length > 1 ? 's' : '') + (r.failed.length ? ' · introuvable : ' + r.failed.join(', ') : '') : 'Prix actualisés');
  } catch (e) { if (manual) A.toast('Les sources de prix ne répondent pas pour l’instant. Réessaie plus tard.'); }
  finally { pricing = false; }
};
/* cours d'un seul titre, tout de suite (après avoir indiqué son ISIN) */
const findPrice = async (k, quiet) => {
  if (!A.callFn || S.offline) return;
  if (quiet) { try { await A.callFn('prix', { only: k }); } catch (e) { /* la mise à jour du soir s'en chargera */ } return; }
  A.toast('Recherche du cours…');
  try {
    const { data, error } = await A.callFn('prix', { only: k }); if (error) throw error;
    const r = data && data.report && data.report[0], m = r && r.ok[0] && r.ok[0].match(/ ([\d.e+-]+) ([A-Z]{3}) \((\w+)(?: (\S+))?\)$/);
    A.toast(m ? `Cours trouvé : ${A.money(+m[1], false, m[2])}${m[4] ? ' (' + m[4] + ')' : ''}` : r && r.failed.length ? 'Cours introuvable, même avec l’ISIN. Vérifie le code ou saisis le prix à la main.' : 'Ce titre n’est plus détenu : pas de cours à chercher.');
  } catch (e) { A.toast('Les sources de prix ne répondent pas pour l’instant. Réessaie plus tard.'); }
};
const pricesNote = () => { const at = A.setting('prices').at; if (!at) return ''; const d = new Date(at), today = d.toDateString() === new Date().toDateString(); return ' · prix ' + (today ? 'à jour à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'du ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })); };
const heroVal = (st, to, label) => ({ label, value: A.money(st.value, false, to), chip: st.cost || st.value ? `${A.money(st.latent, true, to)} · ${A.pct(st.cost ? st.latent / st.cost : 0)} depuis l’achat` : '', ccls: A.cls(st.latent) });
const walletSw = (active) => [['#investissements', 'Tous les portefeuilles', !active], ...S.wallets.map((w) => ['#pf-' + w.id, esc(w.name), w.id === active]), '-', ['wal-new', '+ Nouveau portefeuille']];
const btnTr = (wid) => `<button class="btn pri" type="button" data-act="tr-new"${wid ? ` data-id="${esc(wid)}"` : ''}>+ Transaction</button>`;
const btnImp = (wid) => `<button class="btn" type="button" data-act="imp-open"${wid ? ` data-id="${esc(wid)}"` : ''}>Importer</button>`;
const perfCard = (lines) => `<section class="card" style="flex:3 1 440px"><div><h2 class="h">Performance des positions</h2><p class="lbl" style="margin-top:4px">Plus-value latente par ligne depuis l’achat</p></div>
  ${lines.length ? A.hbars(lines.slice().sort((a, b) => b.perf - a.perf).map((l) => ({ name: l.ticker, v: l.perf, amt: A.money(l.latent, true, l.cur) })), (v) => A.pct(v)) : '<p class="lbl">Aucune position</p>'}</section>`;

/* ---------- vue d'ensemble ---------- */
const topBtns = (wid) => `<button class="btn" type="button" data-act="imp-open"${wid ? ` data-id="${esc(wid)}"` : ''}>Importer</button><button class="btn" type="button" data-act="inv-prices">Mettre à jour les prix</button><button class="btn" type="button" data-act="div-new"${wid ? ` data-id="${esc(wid)}"` : ''}>+ Dividende</button><button class="btn pri" type="button" data-act="tr-new"${wid ? ` data-id="${esc(wid)}"` : ''}>+ Transaction</button>`;
function overview() {
  const to = disp();
  if (!S.wallets.length) return `${A.status()}${A.hero({ title: 'Investissements' })}${tabs('investissements')}<div class="empty"><h2 class="h">Crée ton premier portefeuille</h2><p style="margin:0;max-width:480px">Un portefeuille par compte : CTO, PEA, assurance-vie… Ensuite, ajoute tes achats et ventes : les positions, plus-values et graphiques se calculent tout seuls.</p><button class="btn pri" type="button" data-act="wal-new">+ Nouveau portefeuille</button></div>`;
  const st = stats(S.trades, to), lines = st.lines;
  const head = A.hero({ title: 'Investissements', sw: walletSw(null), sub: S.wallets.length + ' portefeuille' + (S.wallets.length > 1 ? 's' : '') + ' · affiché en ' + (to === 'USD' ? 'dollars' : 'euros') + pricesNote(), ...heroVal(st, to, 'Capital total'),
    acts: [btnTr(), btnImp()],
    more: [['inv-refresh', 'Actualiser les prix'], ['inv-prices', 'Saisir un prix à la main'], ['div-new', '+ Dividende'], '-', ['inv-cur', to === 'USD' ? 'Afficher en euros' : 'Afficher en dollars', to === 'USD' ? 'EUR' : 'USD'], ['wal-new', '+ Nouveau portefeuille']] });
  const by = (f) => { const m = {}; lines.forEach((l) => (m[f(l)] = (m[f(l)] || 0) + l.valTo)); return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([name, v]) => ({ name, v })); };
  const split = A.ui('split', 'p');
  const splitRows = split === 'p' ? S.wallets.map((w) => ({ name: w.name, v: stats(S.trades.filter((t) => t.wallet === w.id), to).value })).filter((x) => x.v > 0) : by(split === 'k' ? (l) => assetClass(l.ticker) : split === 's' ? (l) => l.sector : (l) => l.country);
  const wrows = S.wallets.slice().sort((a, b) => (a.created || '').localeCompare(b.created || '')).map((w) => {
    const trs = S.trades.filter((t) => t.wallet === w.id), s = stats(trs, w.currency), d = divSum(divsOf(w.id), w.currency, last365);
    return `<tr><td><div style="display:flex;gap:12px;align-items:center"><span class="av">${esc((w.name || '?')[0])}</span><div><a href="#pf-${esc(w.id)}" style="font-weight:600;color:var(--ink)">${esc(w.name)}</a><div class="lbl" style="font-size:12px">${esc(w.type || '')} · ${s.lines.length} position${s.lines.length > 1 ? 's' : ''} · ${esc(w.currency)}</div></div></div></td>
    <td class="n" style="font-weight:600">${A.money(s.value, false, w.currency)}</td><td class="n">${A.money(s.cost, false, w.currency)}</td><td class="n"><span class="${A.cls(s.perf)}">${A.pct(s.perf)}</span></td><td class="n ${A.cls(s.latent)}">${A.money(s.latent, true, w.currency)}</td><td class="n">${d ? A.money(d, false, w.currency) : '—'}</td><td class="n"><a class="btn sm" href="#pf-${esc(w.id)}">Ouvrir</a></td></tr>`;
  }).join('');
  return `${A.status()}${head}${tabs('investissements')}${banners(S.trades)}
  ${kpis(st, divsOf(), to)}
  ${A.goalsCard ? A.goalsCard(['pf', 'inv']) : ''}
  ${evoCard(S.trades, to, 'Évolution globale')}
  ${heatCards(S.trades, to)}
  <div class="row">
    <section class="card"><div class="head" style="align-items:center;flex-wrap:wrap;gap:10px"><h2 class="h">Répartition</h2>${A.seg('split', [['p', 'Comptes'], ['k', 'Classes'], ['s', 'Secteurs'], ['g', 'Pays']], split)}</div>${A.donut(splitRows, String(splitRows.length), { p: 'portefeuilles', k: 'classes', s: 'secteurs', g: 'pays' }[split])}</section>
    <section class="card"><div class="head" style="align-items:center"><h2 class="h">Positions</h2>${A.seg('pos', [['ring', 'Anneau'], ['map', 'Carte']], A.ui('pos', 'ring'))}</div>${lines.length ? posVisual(lines, to) : '<p class="lbl">Ajoute une transaction pour voir tes positions</p>'}</section>
  </div>
  <div class="row">${perfCard(lines)}${moveCard(lines)}</div>
  <section class="card"><div class="head"><h2 class="h">Mes portefeuilles <span class="lbl" style="font-size:14px">${S.wallets.length}</span></h2><button class="btn sm" type="button" data-act="wal-new">+ Nouveau portefeuille</button></div>
    <div class="scroll"><table class="stack"><thead><tr><th>Portefeuille</th><th class="n">Valeur</th><th class="n">Investi</th><th class="n">Perf.</th><th class="n">Latente</th><th class="n">Dividendes 12 mois</th><th></th></tr></thead><tbody>${wrows}</tbody></table></div></section>
  <section class="card"><h2 class="h">Fondamentaux</h2><p class="lbl">PER, marges, ROE, endettement… arriveront quand le connecteur Alpha Vantage sera branché sur l’appli.</p></section>`;
}

/* ---------- page d'un portefeuille ---------- */
function walletPage(id) {
  const w = A.get('wallets', id);
  if (!w) return `${A.status()}<div class="empty"><h2 class="h">Ce portefeuille n’existe plus</h2><a class="btn" href="#investissements">Revenir aux investissements</a></div>`;
  A.pageTitle = w.name;
  const to = w.currency, trs = S.trades.filter((t) => t.wallet === id), st = stats(trs, to), lines = st.lines;
  const prow = lines.map((l) => { const h = (inst(l.ticker)?.history || []).slice(-8).map((x) => x[1]); return `<tr><td><div style="display:flex;gap:12px;align-items:center"><span class="av">${esc(l.ticker[0] || '?')}</span><div><div style="font-weight:600">${esc(l.name)}</div><div class="lbl" style="font-size:12px">${esc(l.ticker)}</div></div></div></td>
    <td class="n">${esc(A.dec(+l.qty.toFixed(6)))}</td><td class="n">${A.price(l.pru, l.cur)}</td><td class="n">${A.price(l.price, l.cur)}</td><td>${A.spark(h, 100, 28, l.perf >= 0 ? 'var(--gain)' : 'var(--loss)')}</td><td class="n" style="font-weight:600">${A.money(l.val, false, l.cur)}</td>
    <td class="n ${A.cls(l.latent)}" style="font-weight:600">${A.money(l.latent, true, l.cur)}<div style="font-size:12px;font-weight:500">${A.pct(l.perf)}</div></td>
    <td class="n"><button class="btn ghost sm" type="button" data-act="inst-edit" data-id="${esc(l.ticker)}">Modifier</button></td></tr>`; }).join('');
  return `${A.status()}
  ${A.hero({ back: ['investissements', 'Investissements'], title: esc(w.name), sw: walletSw(id), sub: `${esc(w.type || '')} · ${esc(to)} · ${lines.length} position${lines.length > 1 ? 's' : ''}${pricesNote()}`, ...heroVal(st, to, 'Valeur du portefeuille'),
    acts: [btnTr(id), btnImp(id)],
    more: [['inv-refresh', 'Actualiser les prix'], ['inv-prices', 'Saisir un prix à la main'], ['div-new', '+ Dividende', id], '-', ['goto', 'Gérer le portefeuille', 'gererpf'], ['wal-new', '+ Nouveau portefeuille']] })}
  ${walletTabs(id, 'pos', trs.length)}
  ${banners(trs)}${kpis(st, divsOf(id), to)}
  ${evoCard(trs, to, 'Évolution du portefeuille')}
  <section class="card"><div class="head"><h2 class="h">Positions</h2><button class="btn sm" type="button" data-act="tr-new" data-id="${esc(id)}">+ Ajouter</button></div>
    ${lines.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Société</th><th class="n">Quantité</th><th class="n">PRU</th><th class="n">Prix actuel</th><th>8 derniers prix</th><th class="n">Valeur</th><th class="n">Plus-value</th><th></th></tr></thead><tbody>${prow}</tbody></table></div>` : '<p class="lbl">Aucune position : ajoute un achat avec « + Transaction »</p>'}</section>
  <div class="row"><section class="card" style="flex:3 1 420px"><div class="head" style="align-items:center"><h2 class="h">Allocation</h2>${A.seg('pos', [['ring', 'Anneau'], ['map', 'Carte']], A.ui('pos', 'ring'))}</div>${lines.length ? posVisual(lines, to) : '<p class="lbl">—</p>'}</section>${moveCard(lines)}</div>
  ${perfCard(lines)}
  ${heatCards(trs, to)}
  ${divTable(divsOf(id), 'Dividendes de ce portefeuille')}
  <section class="card" id="gererpf" tabindex="-1"><div><h2 class="h">Gérer ce portefeuille</h2><p class="lbl" style="margin-top:4px">${trs.length} transaction${trs.length > 1 ? 's' : ''} · ${divsOf(id).length} dividende${divsOf(id).length > 1 ? 's' : ''}</p></div>
    <div class="bar"><button class="btn" type="button" data-act="wal-edit" data-id="${esc(id)}">Renommer ou changer le type</button><button class="btn ghost" type="button" data-act="wal-del" data-id="${esc(id)}" style="color:var(--loss)">Supprimer</button></div></section>`;
}

/* ---------- dividendes ---------- */
/* nombre de parts au moment d'un dividende : celui du versement automatique, sinon les parts détenues ce jour-là dans ce portefeuille */
const divQty = (x) => { if (x.perShare > 0) return x.amount / x.perShare; const p = positions(S.trades.filter((t) => t.wallet === x.wallet), x.date)[tickId(x.ticker)]; return p ? p.qty : null; };
const qtyTxt = (q) => q == null ? '—' : String(+q.toFixed(4)).replace('.', ',');
const dateLong = (d) => new Date(d + 'T00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const DVS = { paid: ['Payé', 'dv-p'], confirmed: ['Confirmé', 'dv-c'], estimated: ['Estimé', 'dv-e'] };
/* versements : en lecture seule (récupérés tout seuls chaque soir), du plus ancien des 12 derniers mois au plus lointain à venir */
function divTable(list, title) {
  const from = A.addDays(A.TODAY, -365), rows = list.filter((x) => x.date >= from).sort((a, b) => a.date.localeCompare(b.date) || String(a.ticker).localeCompare(String(b.ticker)));
  const row = (x) => { const st = DVS[x.status] || DVS.estimated, i = inst(x.ticker), name = i?.name || x.ticker;
    return `<tr><td><div class="dv-co"><span class="av">${esc((name || '?')[0].toUpperCase())}</span><div><div style="font-weight:600">${esc(name)}</div><div class="lbl" style="font-size:12px">${esc(i?.ysym || x.ticker)}</div></div></div></td><td><span class="dv-pill ${st[1]}">${st[0]}</span></td><td>${esc(dateLong(x.date))}</td><td class="n">${qtyTxt(divQty(x))}</td><td class="n" style="font-weight:700">${A.money(conv(x.amount || 0, x.currency || curOf(x.ticker, x.wallet), disp()), false, disp())}</td></tr>`; };
  return `<section class="card"><div class="head"><h2 class="h">${title}</h2></div>
  ${rows.length ? `<div class="scroll"><table class="stack dv-tab"><thead><tr><th>Société</th><th>Statut</th><th>Date</th><th class="n">Quantité</th><th class="n">Revenu</th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table></div>` : '<p class="lbl">Aucun dividende pour l’instant. Ceux de tes actions et ETF sont récupérés tout seuls chaque soir, avec la mise à jour des prix.</p>'}</section>`;
}
/* échelle « ronde » pour les graduations : 1, 2, 2,5, 3, 5 × 10^n */
const niceMax = (v) => { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p; return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => x >= n) * p; };
function dividendsPage() {
  const to = disp(), list = divsOf(), st = stats(S.trades, to), Y = A.TODAY.slice(0, 4), curM = A.TODAY.slice(0, 7);
  const sumM = (m, f) => divSum(list.filter((x) => (x.date || '').slice(0, 7) === m), to, f);
  const P = (x) => x.status === 'paid', C = (x) => x.status === 'confirmed', E = (x) => x.status === 'estimated';
  /* 1) reçus sur 12 mois */
  const rec = divSum(list, to, last365), recY = divSum(list, to, (x) => P(x) && x.date.slice(0, 4) === Y && x.date <= A.TODAY);
  const last12 = Array.from({ length: 12 }, (_, k) => A.monthAdd(curM, k - 11)).map((m) => sumM(m, P));
  /* 2) revenus de l'année (versés et à venir) */
  const yearMs = Array.from({ length: 12 }, (_, k) => `${Y}-${String(k + 1).padStart(2, '0')}`), yearV = yearMs.map((m) => sumM(m, () => true)), yearT = A.sum(yearV, (v) => v);
  /* 3) à venir ; 4) rendement prévisionnel sur les 12 prochains mois */
  const conf = divSum(list, to, (x) => C(x) && x.date >= A.TODAY), est = divSum(list, to, (x) => E(x) && x.date >= A.TODAY), up = conf + est;
  const fwd = divSum(list, to, (x) => !P(x) && x.date >= A.TODAY && x.date <= A.addDays(A.TODAY, 365));
  const mini = (vals, cls, hi) => { const mx = Math.max(...vals, 0); return `<div class="dv-mini ${cls}">${vals.map((v, i) => `<i class="${i === hi ? 'hi' : ''}" style="height:${mx ? Math.max(2, v / mx * 100).toFixed(0) : 2}%"></i>`).join('')}</div>`; };
  const M = (v) => A.money(v, false, to);
  const cards = `<div class="dv-kpis">
    <section class="card dv-k"><p class="dv-t">Revenus reçus</p><p class="dv-v">${M(rec)}</p>${mini(last12, 'g', 11)}<p class="dv-f"><span>${Y} <b class="pos">${M(recY)}</b></span><span>12 derniers mois <b>${M(rec)}</b></span><span>Moy. mensuelle <b>${M(rec / 12)}</b></span></p></section>
    <section class="card dv-k"><p class="dv-t">Revenus annuels</p><p class="dv-v">${M(yearT)}</p>${mini(yearV, 'y', +A.TODAY.slice(5, 7) - 1)}<p class="dv-f"><span>Payé <b class="pos">${M(recY)}</b></span><span><b>${M(yearT / 12)}</b> / mois</span></p></section>
    <section class="card dv-k"><p class="dv-t">À venir</p><p class="dv-v">${M(up)}</p><div class="dv-split"><i class="c" style="flex:${conf || (up ? 0 : 1)}"></i><i class="e" style="flex:${est || (up ? 0 : 1)}"></i></div><p class="dv-f"><span><i class="dot c"></i>Confirmé <b>${M(conf)}</b></span><span><i class="dot e"></i>Estimé <b>${M(est)}</b></span></p></section>
    <section class="card dv-k"><p class="dv-t">Rendement</p><div class="dv-r"><p class="dv-v" style="color:var(--dv-y)">${A.pct(st.value ? fwd / st.value : 0, false)}</p><p class="lbl">Prévisionnel<br><b style="color:var(--ink)">${M(fwd)} / an</b></p></div></section>
  </div>`;
  /* calendrier : 12 mois passés et 6 à venir, barres empilées (payé, confirmé, estimé) */
  const ms = Array.from({ length: 19 }, (_, k) => A.monthAdd(curM, k - 12)), cols = ms.map((m) => ({ m, p: sumM(m, P), c: sumM(m, C), e: sumM(m, E) }));
  const top = niceMax(Math.max(...cols.map((c) => c.p + c.c + c.e))), ticks = [0, 1, 2, 3, 4, 5].map((k) => top * k / 5);
  const sel = cols.find((c) => c.m === A.ui('dvm', curM)) || cols[12], nn = (v) => (v < 10 ? +v.toFixed(2) : Math.round(v)).toLocaleString('fr-FR');
  const dayFrac = (+A.TODAY.slice(8, 10) - 0.5) / new Date(+Y, +A.TODAY.slice(5, 7), 0).getDate();
  const plot = `<div class="dv-cal"><div class="dv-plot">${ticks.map((t) => `<div class="dv-g" style="bottom:${(t / top * 100).toFixed(2)}%"><span>${nn(t)}</span></div>`).join('')}
    <div class="dv-now" style="left:${((12 + dayFrac) / 19 * 100).toFixed(2)}%"><span>Aujourd’hui</span></div>
    <div class="dv-cols">${cols.map((c) => `<button type="button" class="dv-col${c.m === sel.m ? ' on' : ''}" data-act="ui" data-k="dvm" data-v="${c.m}" aria-label="${esc(A.monthLong(c.m))} : payé ${esc(M(c.p))}, confirmé ${esc(M(c.c))}, estimé ${esc(M(c.e))}">
      <span class="dv-bar" style="height:${((c.p + c.c + c.e) / top * 100).toFixed(2)}%"><i class="e" style="flex:${c.e}"></i><i class="c" style="flex:${c.c}"></i><i class="p" style="flex:${c.p}"></i></span>
      <span class="dv-tip"><b>${esc(A.monthLong(c.m))}</b><span><i class="dot p"></i>Payé ${esc(M(c.p))}</span><span><i class="dot c"></i>Confirmé ${esc(M(c.c))}</span><span><i class="dot e"></i>Estimé ${esc(M(c.e))}</span></span></button>`).join('')}</div></div>
    <div class="dv-x">${cols.map((c, i) => `<span>${i % 3 === 0 ? esc(A.monthShort(c.m) + ' ' + c.m.slice(2, 4)) : ''}</span>`).join('')}</div>
    <div class="dv-legend"><span class="lbl">${esc(A.monthLong(sel.m).replace(/^./, (x) => x.toUpperCase()))}</span><span><i class="dot p"></i>Payé <b>${M(sel.p)}</b></span><span><i class="dot c"></i>Confirmé <b>${M(sel.c)}</b></span><span><i class="dot e"></i>Estimé <b>${M(sel.e)}</b></span></div></div>`;
  return `${A.status()}${A.hero({ title: 'Investissements', acts: [btnImp()], more: [['div-new', '+ Dividende'], ['tr-new', '+ Transaction'], ['inv-refresh', 'Actualiser les prix']] })}${tabs('inv-dividendes')}
  ${cards}
  <section class="card"><div class="head"><div><h2 class="h">Calendrier des dividendes</h2><p class="lbl" style="margin-top:4px">Récupérés tout seuls chaque soir pour tes actions et ETF, montants bruts en ${to === 'USD' ? '$' : '€'}. Touche un mois pour le détail.</p></div></div>${plot}</section>
  ${divTable(list, 'Versements')}`;
}

/* ---------- calendrier ---------- */
function calendarPage() {
  const cm = A.ui('calM', A.TODAY.slice(0, 7)), f = A.ui('calF', 'all');
  const items = S.events.map((e) => ({ date: e.date, kind: 'res', ticker: e.ticker, title: EVK[e.kind] || 'Événement', note: e.title, id: e.id, src: 'ev' }))
    .concat(S.dividends.map((d) => ({ date: d.date, kind: 'div', ticker: d.ticker, title: 'Dividende' + (d.status === 'estimated' ? ' estimé' : d.status === 'paid' ? ' reçu' : ''), amt: A.money(d.amount, false, d.currency || curOf(d.ticker, d.wallet)), id: d.id, src: 'div' })))
    .filter((x) => x.date).sort((a, b) => a.date.localeCompare(b.date));
  const days = new Set(items.map((x) => x.date));
  const [y, mo] = cm.split('-').map(Number), first = new Date(y, mo - 1, 1), off = (first.getDay() + 6) % 7, n = new Date(y, mo, 0).getDate();
  const cells = []; for (let i = 0; i < off; i++) cells.push('<div class="o"></div>');
  for (let d = 1; d <= n; d++) { const iso = cm + '-' + A.pad(d); cells.push(`<div class="${iso === A.TODAY ? 't' : ''}"${days.has(iso) ? ` title="${esc(items.filter((x) => x.date === iso).map((x) => x.title + ' ' + (x.ticker || '')).join(', '))}"` : ''}>${d}${days.has(iso) ? '<i></i>' : ''}</div>`); }
  const shown = items.filter((x) => (f === 'all' || x.kind === f) && x.date >= A.addDays(A.TODAY, -90));
  let sepDone = false; const list = [];
  for (const x of shown) {
    if (!sepDone && x.date >= A.TODAY) { list.push(`<div class="sep">Aujourd’hui · ${esc(A.dayLong(A.TODAY))}</div>`); sepDone = true; }
    const i = inst(x.ticker || '');
    list.push(`<div class="item" style="${x.date < A.TODAY ? 'opacity:.6' : ''}"><span class="av">${esc((x.ticker || '•')[0])}</span><div class="grow"><div class="lbl" style="font-weight:600">${esc(A.dayLabel(x.date))}</div><div style="font-weight:600">${esc(i?.name || x.ticker || x.note || '—')} <span class="pill ${x.kind === 'div' ? 'acc' : 'ok'}">${esc(x.title)}</span></div>${x.note && (i?.name || x.ticker) ? `<div class="lbl">${esc(x.note)}</div>` : ''}</div>${x.amt ? `<b>${x.amt}</b>` : ''}${x.src === 'ev' ? `<button class="btn ghost sm" type="button" data-act="ev-del" data-id="${esc(x.id)}">Supprimer</button>` : ''}</div>`);
  }
  if (!sepDone) list.push(`<div class="sep">Aujourd’hui · ${esc(A.dayLong(A.TODAY))}</div>`);
  return `${A.status()}${A.hero({ title: 'Investissements', acts: ['<button class="btn pri" type="button" data-act="ev-new">+ Événement</button>', '<button class="btn" type="button" data-act="div-new">+ Dividende</button>'] })}${tabs('inv-calendrier')}
  <div class="row" style="align-items:flex-start"><section class="card" style="flex:1 1 300px"><div class="head" style="align-items:center"><button class="btn sm" type="button" data-act="cal-m" data-d="-1" aria-label="Mois précédent">‹</button><h2 class="h">${esc(A.monthLong(cm))}</h2><button class="btn sm" type="button" data-act="cal-m" data-d="1" aria-label="Mois suivant">›</button></div>
    <div class="cal">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<span>${d}</span>`).join('')}${cells.join('')}</div><p class="lbl">Point = résultat, événement ou dividende ce jour-là</p></section>
  <section class="card" style="flex:2 1 460px"><div class="head" style="align-items:center"><div><h2 class="h">Agenda financier</h2><p class="lbl" style="margin-top:4px">Résultats, événements et dividendes de tes positions</p></div>${A.seg('calF', [['all', 'Tout'], ['res', 'Résultats'], ['div', 'Dividendes']], f)}</div>
    <div class="list">${list.join('')}</div>${shown.length ? '' : '<p class="lbl">Rien de prévu. Ajoute les dates de résultats de tes sociétés avec « + Événement ».</p>'}</section></div>`;
}

const walletTabs = (id, on, n) => `<nav class="tabs" aria-label="Onglets du portefeuille"><a href="#pf-${esc(id)}" class="${on === 'pos' ? 'on' : ''}"${on === 'pos' ? ' aria-current="page"' : ''}>Positions</a><a href="#tx-${esc(id)}" class="${on === 'tx' ? 'on' : ''}"${on === 'tx' ? ' aria-current="page"' : ''}>Transactions${n != null ? `<span class="lbl" style="margin-left:6px">${n}</span>` : ''}</a></nav>`;
function txPage(rt) {
  const w = rt.id ? A.get('wallets', rt.id) : null, wid = w ? w.id : '';
  if (w) A.pageTitle = 'Transactions · ' + w.name;
  const all = S.trades.filter((t) => !wid || t.wallet === wid), tk = S.ui.txt && all.some((t) => tickId(t.ticker) === S.ui.txt) ? S.ui.txt : '';
  const list = all.filter((t) => !tk || tickId(t.ticker) === tk).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created || '').localeCompare(a.created || ''));
  const lim = S.ui.txl || 100, multi = !wid && S.wallets.length > 1;
  const head = w ? A.hero({ back: ['pf-' + w.id, esc(w.name)], title: 'Transactions', sw: [['#inv-transactions', 'Tous les portefeuilles', false], ...S.wallets.map((x) => ['#tx-' + x.id, esc(x.name), x.id === wid])], sub: esc(w.name) + ' · ' + all.length + ' ligne' + (all.length > 1 ? 's' : ''), acts: [btnTr(wid), btnImp(wid)] })
    : A.hero({ title: 'Investissements', sw: walletSw(null), acts: [btnTr(), btnImp()] });
  const tks = [...new Set(all.map((t) => tickId(t.ticker)))].sort();
  const filters = `<div class="bar" style="justify-content:center">${S.wallets.length > 1 ? `<select data-act="tx-wallet" aria-label="Portefeuille" style="width:auto">${A.options([['', 'Tous les portefeuilles']].concat(S.wallets.map((x) => [x.id, x.name])), wid)}</select>` : ''}<select data-act="tx-tick" aria-label="Symbole" style="width:auto">${A.options([['', 'Tous les symboles']].concat(tks.map((k) => [k, k])), tk)}</select></div>`;
  const rows = list.slice(0, lim).map((t) => { const c = curOf(t.ticker, t.wallet), wn = A.get('wallets', t.wallet)?.name || '—';
    return `<tr><td style="font-weight:600">${esc(t.ticker)}${t.note ? `<div class="lbl" style="font-size:12px;font-weight:400">${esc(t.note)}</div>` : ''}</td><td><span class="${t.side === 'sell' ? 'neg' : 'pos'}" style="font-weight:600">${t.side === 'sell' ? 'Vente' : 'Achat'}</span></td>
    <td class="n">${esc(A.dec(t.qty))}</td><td class="n">${A.price(t.price, c)}</td><td class="n">${A.money((+t.qty || 0) * (+t.price || 0), false, c)}</td><td class="n">${t.fees ? A.money(t.fees, false, c) : '—'}</td><td>${esc(A.dayLabel(t.date))}</td>${multi ? `<td>${esc(wn)}</td>` : ''}
    <td class="n" style="white-space:nowrap"><button class="btn ghost sm" type="button" data-act="tr-edit" data-id="${esc(t.id)}">Modifier</button><button class="btn ghost sm" type="button" data-act="tr-del" data-id="${esc(t.id)}" style="color:var(--loss)">Supprimer</button></td></tr>`; }).join('');
  const table = list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Symbole</th><th>Type</th><th class="n">Quantité</th><th class="n">Prix unitaire</th><th class="n">Montant</th><th class="n">Frais</th><th>Date</th>${multi ? '<th>Portefeuille</th>' : ''}<th></th></tr></thead><tbody>${rows}</tbody></table></div>${list.length > lim ? '<button class="btn" type="button" data-act="tx-more" style="align-self:center">Voir plus</button>' : ''}` : '<p class="lbl">Aucune transaction' + (tk ? ' pour ce symbole' : '') + '</p>';
  return `${A.status()}${head}${w ? walletTabs(wid, 'tx', all.length) : tabs('inv-transactions')}${filters}
  <section class="card"><div class="head"><h2 class="h">Transactions</h2><span class="lbl">${list.length} ligne${list.length > 1 ? 's' : ''}</span></div>${table}</section>`;
}
A.views.investissements = (rt) => rt.sub === 'imp' && A.importPage ? A.importPage() : rt.sub === 'pf' ? walletPage(rt.id) : rt.sub === 'tx' ? txPage(rt) : rt.sub === 'div' ? dividendsPage() : rt.sub === 'cal' ? calendarPage() : overview();

/* ---------- formulaires ---------- */
const tickers = () => [...new Set(S.instruments.map((i) => i.ticker || i.id).concat(S.trades.map((t) => tickId(t.ticker))))].sort();
const walletOpts = (sel) => A.options(S.wallets.map((w) => [w.id, w.name]), sel);
const sectors = () => [...new Set(S.instruments.map((i) => i.sector).filter(Boolean).concat(['Technologie', 'Santé', 'Énergie', 'Finance', 'Industrie', 'Consommation', 'Indice (ETF)', 'Immobilier', 'Matières premières']))];
const countries = () => [...new Set(S.instruments.map((i) => i.country).filter(Boolean).concat(['États-Unis', 'France', 'Europe', 'Monde', 'Taïwan', 'Espagne', 'Allemagne', 'Royaume-Uni', 'Japon', 'Chine']))];
function needWallet() { if (!S.wallets.length) { A.toast('Crée d’abord un portefeuille'); formWallet(); return true; } return false; }
A.changes.tick = (el, f) => {
  const i = inst(el.value); if (!i) return;
  for (const k of ['name', 'sector', 'country']) { const x = f.querySelector(`[name=${k}]`); if (x && !x.value) x.value = i[k] || ''; }
  const c = f.querySelector('[name=currency]'); if (c && i.currency) c.value = i.currency;
};
function formTrade(t, walletId) {
  if (needWallet()) return;
  const v = t || { side: 'buy', date: A.TODAY, wallet: walletId || S.wallets[0].id };
  const i = t ? inst(t.ticker) : null;
  A.open(t ? 'Modifier la transaction' : 'Nouvelle transaction', `
  ${A.radios('side', [['buy', 'Achat'], ['sell', 'Vente']], v.side)}
  <div class="two">${A.field('Portefeuille', `<select name="wallet">${walletOpts(v.wallet)}</select>`)}${A.field('Date', `<input type="date" name="date" value="${esc(v.date)}">`)}</div>
  <div class="two">${A.field('Symbole (ticker)', `<input name="ticker" list="tkList" value="${esc(v.ticker || '')}" placeholder="Ex. NVDA, TTE.PA ou un ISIN" maxlength="20" autocapitalize="characters" data-oninput="tick" required><datalist id="tkList">${tickers().map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`)}${A.field('Nom de la société', `<input name="name" value="${esc(i?.name || '')}" placeholder="Ex. NVIDIA" maxlength="80">`)}</div>
  <div class="two">${A.field('Quantité', `<input name="qty" inputmode="decimal" value="${esc(A.dec(v.qty))}" placeholder="Ex. 5">`)}${A.field('Prix unitaire', `<input name="price" inputmode="decimal" value="${esc(A.dec(v.price))}" placeholder="Ex. 139,29">`)}</div>
  <div class="two">${A.field('Frais', `<input name="fees" inputmode="decimal" value="${esc(A.dec(v.fees))}" placeholder="0">`)}${A.field('Devise du titre', `<select name="currency">${A.options([['EUR', '€ Euro'], ['USD', '$ Dollar']], i?.currency || walletCur(v.wallet))}</select>`)}</div>
  ${A.field('Note', `<input name="note" value="${esc(v.note || '')}" maxlength="80" placeholder="Facultatif, ex. frais de transfert">`)}
  <div class="two">${A.field('Secteur', `<input name="sector" list="secList" value="${esc(i?.sector || '')}" placeholder="Facultatif" maxlength="40"><datalist id="secList">${sectors().map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`)}${A.field('Pays', `<input name="country" list="cnList" value="${esc(i?.country || '')}" placeholder="Facultatif" maxlength="40"><datalist id="cnList">${countries().map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`)}</div>`, (f) => {
    const ticker = tickId(f.ticker); if (!f.ticker.trim()) return 'Indique le symbole du titre (par exemple NVDA) ou son code ISIN.';
    if (/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(ticker) && !isIsin(ticker)) return 'Ce code ISIN ne semble pas valide : vérifie les 12 caractères (ex. FR0011871128).';
    const qty = A.num(f.qty), price = A.num(f.price), fees = f.fees ? A.num(f.fees) : 0;
    if (!(qty > 0)) return 'Indique une quantité positive.'; if (!(price > 0)) return 'Indique un prix unitaire positif.'; if (!(fees >= 0)) return 'Les frais doivent être un nombre positif ou nul.';
    if (!f.date) return 'Choisis une date.';
    if (f.side === 'sell') { const held = positions(S.trades.filter((x) => x.wallet === f.wallet && (!t || x.id !== t.id)), f.date)[ticker]?.qty || 0; if (qty > held + 1e-9) return `Tu ne détiens que ${A.dec(+held.toFixed(6))} ${ticker} dans ce portefeuille à cette date.`; }
    A.put('trades', t ? t.id : A.uid(), { ...(t ? A.strip(t) : {}), wallet: f.wallet, side: f.side, ticker, qty, price, fees, date: f.date, note: (f.note || '').trim(), created: (t && t.created) || A.now() });
    const ex = inst(ticker), d = ex ? A.strip(ex) : { ticker, history: [] };
    const nd = { ...d, ticker, name: f.name.trim() || d.name || ticker, currency: f.currency, sector: f.sector.trim() || d.sector || '', country: f.country.trim() || d.country || '' };
    if (isIsin(ticker) && !nd.isin) nd.isin = ticker;
    /* cours suivi automatiquement : le prix d'achat ne remplace pas le cours de marché, et la fiche n'est réécrite que si ses infos changent */
    const auto = !!(ex && ex.source);
    if (!auto && (nd.price == null || !nd.priceDate || nd.priceDate <= f.date)) { nd.price = price; nd.priceDate = f.date; nd.history = addHist(nd.history, f.date, price); }
    if (!ex || ['name', 'currency', 'sector', 'country', 'isin', 'price', 'priceDate'].some((x) => (nd[x] ?? '') !== (ex[x] ?? ''))) A.put('instruments', ticker, nd);
    if (!t) A.toast((f.side === 'sell' ? 'Vente' : 'Achat') + ' ajouté');
    if (!ex && isIsin(ticker)) setTimeout(() => findPrice(ticker), 600);
    /* achat plus ancien que l'historique des cours : on récupère les clôtures passées pour que la courbe suive le marché */
    else if (auto && A.get('wallets', f.wallet)?.type !== 'Crypto') { const h0 = (ex.history || [])[0]; if (!h0 || f.date < h0[0]) setTimeout(() => findPrice(ticker, true), 600); }
  }, t ? 'Enregistrer' : 'Ajouter');
}
const addHist = (h, d, p) => (h || []).filter((x) => x[0] !== d).concat([[d, p]]).sort((a, b) => a[0].localeCompare(b[0])).slice(-400);
function formWallet(w, onCreate) {
  const v = w || { type: 'CTO', currency: 'EUR' };
  A.open(w ? 'Modifier le portefeuille' : 'Nouveau portefeuille', `
  ${A.field('Nom', `<input name="name" value="${esc(v.name || '')}" placeholder="Ex. CTO, PEA, CTO Dividende" maxlength="60" required>`)}
  <div class="two">${A.field('Type', `<select name="type">${A.options(TYPES.map((x) => [x, x]), v.type)}</select>`)}${A.field('Devise', `<select name="currency">${A.options([['EUR', '€ Euro'], ['USD', '$ Dollar']], v.currency)}</select>`)}</div>`, (f) => {
    const name = f.name.trim(); if (!name) return 'Donne un nom à ce portefeuille.';
    const id = w ? w.id : A.uid();
    A.put('wallets', id, { name, type: f.type, currency: f.currency, created: (w && w.created) || A.now() });
    if (!w && onCreate) { onCreate(id); A.toast('Portefeuille créé'); A.render(); } else if (!w) { location.hash = 'pf-' + id; A.toast('Portefeuille créé'); }
  }, w ? 'Enregistrer' : 'Créer le portefeuille');
}
function formDelWallet(w) {
  const trs = S.trades.filter((t) => t.wallet === w.id), dv = S.dividends.filter((d) => d.wallet === w.id);
  A.open('Supprimer « ' + esc(w.name) + ' » ?', `<p style="margin:0">${trs.length + dv.length ? 'Supprimé avec lui : ' + [trs.length && trs.length + ' transaction' + (trs.length > 1 ? 's' : ''), dv.length && dv.length + ' dividende' + (dv.length > 1 ? 's' : '')].filter(Boolean).join(', ') + '. ' : ''}C’est définitif.</p>`, () => {
    A.removeMany([['trades', trs], ['dividends', dv], ['wallets', [w]]]); location.hash = 'investissements'; A.toast('« ' + w.name + ' » supprimé');
  }, 'Supprimer définitivement', true);
}
function formPrices() {
  const held = [...new Set(S.trades.map((t) => tickId(t.ticker)))].filter((k) => Object.values(positions(S.trades)).some((p) => p.ticker === k && p.qty > 0));
  const anyUsd = S.wallets.some((w) => w.currency === 'USD') || S.instruments.some((i) => i.currency === 'USD') || disp() === 'USD';
  if (!held.length && !anyUsd) { A.toast('Ajoute d’abord une transaction'); return; }
  A.open('Mettre à jour les prix', `<p class="lbl">Recopie le dernier cours de chaque titre (depuis ton appli ou ton courtier). Une fois par semaine suffit.</p>
  ${A.field('Date des prix', `<input type="date" name="date" value="${A.TODAY}">`)}
  <div class="prices">${held.map((k) => { const i = inst(k); return `<label><span><b>${esc(k)}</b> <span class="lbl">${esc(i?.name || '')}${i?.priceDate ? ' · ' + esc(A.dayLabel(i.priceDate)) : ''}</span></span><input name="p_${esc(k)}" inputmode="decimal" value="${esc(A.dec(i?.price))}" placeholder="${i?.currency === 'USD' ? '$' : '€'}" aria-label="Prix de ${esc(k)} en ${i?.currency === 'USD' ? 'dollars' : 'euros'}"></label>`; }).join('')}</div>
  ${anyUsd ? A.field('Taux de change : 1 € = … $', `<input name="rate" inputmode="decimal" value="${esc(A.dec(rate()))}" placeholder="Ex. 1,08">`) : ''}`, (f) => {
    const d = f.date || A.TODAY, writes = [];
    for (const k of held) {
      const raw = f['p_' + k]; if (raw == null || raw === '') continue;
      const p = A.num(raw); if (!(p > 0)) return 'Prix invalide pour ' + k + '.';
      const i = inst(k); const base = i ? A.strip(i) : { ticker: k, name: k, currency: 'EUR', history: [] };
      if (i && i.price === p && i.priceDate === d) continue;
      writes.push([k, { ...base, price: p, priceDate: d, history: addHist(base.history, d, p) }]);
    }
    let r = null; if (anyUsd && f.rate) { r = A.num(f.rate); if (!(r > 0)) return 'Taux de change invalide.'; }
    (async () => { for (const [k, data] of writes) await A.put('instruments', k, data); if (r && r !== rate()) await A.put('settings', 'invest', { ...cfg(), usdPerEur: r }); })();
    A.toast(writes.length ? writes.length + ' prix mis à jour' : 'Rien à mettre à jour');
  }, 'Enregistrer les prix');
}
function formInst(k) {
  const i = inst(k) || { ticker: k };
  A.open('Titre ' + esc(k), `${A.field('Nom de la société', `<input name="name" value="${esc(i.name || '')}" maxlength="80">`)}
  <div class="two">${A.field('Secteur', `<input name="sector" list="secList" value="${esc(i.sector || '')}" maxlength="40"><datalist id="secList">${sectors().map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`)}${A.field('Pays', `<input name="country" list="cnList" value="${esc(i.country || '')}" maxlength="40"><datalist id="cnList">${countries().map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`)}</div>
  ${A.field('Code ISIN', `<input name="isin" value="${esc(i.isin || '')}" maxlength="14" autocapitalize="characters" placeholder="Ex. FR0011871128"><small class="lbl">${i.ysym ? `Cours trouvé avec l’ISIN : ${esc(i.ysym)}` : 'Si le prix n’est pas trouvé avec le symbole. 12 caractères, sur ton relevé ou la fiche du titre chez ton courtier.'}</small>`)}
  ${A.field('Classe d’actif', `<select name="cls">${A.options([['', 'Automatique : ' + guessClass(tickId(k))]].concat(CLASSES.map((x) => [x, x])), CLASSES.includes(i.cls) ? i.cls : '')}</select>`)}
  <div class="two">${A.field('Prix actuel', `<input name="price" inputmode="decimal" value="${esc(A.dec(i.price))}">`)}${A.field('Devise', `<select name="currency">${A.options([['EUR', '€ Euro'], ['USD', '$ Dollar']], i.currency || 'EUR')}</select>`)}</div>`, (f) => {
    const p = f.price ? A.num(f.price) : i.price; if (f.price && !(p > 0)) return 'Prix invalide.';
    const isin = (f.isin || '').trim().toUpperCase().replace(/\s+/g, ''); if (isin && !isIsin(isin)) return 'Ce code ISIN ne semble pas valide : vérifie les 12 caractères (ex. FR0011871128).';
    const base = i.id ? A.strip(i) : { ticker: k, history: [] };
    const nd = { ...base, name: f.name.trim() || k, sector: f.sector.trim(), country: f.country.trim(), currency: f.currency, cls: CLASSES.includes(f.cls) ? f.cls : '', isin };
    const newIsin = isin && isin !== (i.isin || ''); if (isin !== (i.isin || '')) delete nd.ysym;
    if (p !== i.price) { nd.price = p; nd.priceDate = A.TODAY; nd.history = addHist(base.history, A.TODAY, p); }
    A.put('instruments', tickId(k), nd);
    if (newIsin) setTimeout(() => findPrice(tickId(k)), 600);
  });
}
function formDiv(x, walletId) {
  if (needWallet()) return;
  const v = x || { status: 'paid', date: A.TODAY, wallet: walletId || S.wallets[0].id };
  A.open(x ? 'Modifier le dividende' : 'Nouveau dividende', `
  ${A.radios('status', [['paid', 'Reçu'], ['confirmed', 'Confirmé'], ['estimated', 'Estimé']], v.status)}
  <div class="two">${A.field('Portefeuille', `<select name="wallet">${walletOpts(v.wallet)}</select>`)}${A.field('Symbole', `<input name="ticker" list="tkList" value="${esc(v.ticker || '')}" placeholder="Ex. TTE.PA" maxlength="20" required><datalist id="tkList">${tickers().map((k) => `<option value="${esc(k)}">`).join('')}</datalist>`)}</div>
  <div class="two">${A.field('Date de versement', `<input type="date" name="date" value="${esc(v.date)}">`)}${A.field('Montant total', `<input name="amount" inputmode="decimal" value="${esc(A.dec(v.amount))}" placeholder="Ex. 5,86">`)}</div>
  ${A.field('Devise', `<select name="currency">${A.options([['EUR', '€ Euro'], ['USD', '$ Dollar']], v.currency || (v.ticker ? curOf(v.ticker, v.wallet) : walletCur(v.wallet)))}</select>`)}`, (f) => {
    if (!f.ticker.trim()) return 'Indique le symbole du titre.'; const a = A.num(f.amount); if (!(a > 0)) return 'Indique un montant positif.'; if (!f.date) return 'Choisis une date.';
    A.put('dividends', x ? x.id : A.uid(), { wallet: f.wallet, ticker: tickId(f.ticker), date: f.date, amount: a, currency: f.currency, status: f.status, created: (x && x.created) || A.now() });
  }, x ? 'Enregistrer' : 'Ajouter');
}
function formEvent() {
  A.open('Nouvel événement', `<div class="two">${A.field('Date', `<input type="date" name="date" value="${A.TODAY}">`)}${A.field('Type', `<select name="kind">${A.options(Object.entries(EVK), 'resultats')}</select>`)}</div>
  ${A.field('Symbole (facultatif)', `<input name="ticker" list="tkList" maxlength="20" placeholder="Ex. NVDA"><datalist id="tkList">${tickers().map((k) => `<option value="${esc(k)}">`).join('')}</datalist>`)}
  ${A.field('Note', '<input name="title" maxlength="140" placeholder="Ex. Résultats du 4e trimestre">')}`, (f) => {
    if (!f.date) return 'Choisis une date.'; if (!f.ticker.trim() && !f.title.trim()) return 'Indique un symbole ou une note.';
    A.put('events', A.uid(), { date: f.date, kind: f.kind, ticker: f.ticker.trim() ? tickId(f.ticker) : '', title: f.title.trim(), created: A.now() });
  }, 'Ajouter');
}
A.inv = { tickId, inst, positions, addHist, formWallet };
Object.assign(A.acts, {
  'inv-display': (el) => A.put('settings', 'invest', { ...cfg(), display: el.value }),
  'inv-cur': (el, id) => A.put('settings', 'invest', { ...cfg(), display: id }),
  'inv-prices': () => formPrices(),
  'inv-refresh': () => A.refreshPrices(true),
  'tr-new': (el, id) => formTrade(null, id || (A.route().sub === 'pf' ? A.route().id : null)),
  'tr-edit': (el, id) => A.get('trades', id) && formTrade(A.get('trades', id)),
  'tr-del': (el, id) => A.remove('trades', id, 'Transaction supprimée'),
  'tx-wallet': (el) => { location.hash = el.value ? 'tx-' + el.value : 'inv-transactions'; },
  'tx-tick': (el) => { S.ui.txt = el.value; A.render(); },
  'tx-more': () => { S.ui.txl = (S.ui.txl || 100) + 100; A.render(); },
  'wal-new': () => formWallet(),
  'wal-edit': (el, id) => A.get('wallets', id) && formWallet(A.get('wallets', id)),
  'wal-del': (el, id) => A.get('wallets', id) && formDelWallet(A.get('wallets', id)),
  'inst-edit': (el, id) => formInst(id),
  'div-new': (el, id) => formDiv(null, id || (A.route().sub === 'pf' ? A.route().id : null)),
  'div-edit': (el, id) => A.get('dividends', id) && formDiv(A.get('dividends', id)),
  'div-del': (el, id) => A.remove('dividends', id, 'Dividende supprimé'),
  'div-paid': (el, id) => { A.patch('dividends', id, { status: 'paid' }); A.toast('Dividende marqué comme reçu'); },
  'ev-new': () => formEvent(),
  'ev-del': (el, id) => A.remove('events', id, 'Événement supprimé'),
  'cal-m': (el) => { S.ui.calM = A.monthAdd(A.ui('calM', A.TODAY.slice(0, 7)), +el.dataset.d); A.render(); }
});
})();
