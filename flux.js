/* Ma vie — « Où va l'argent » : le flux du mois, des business jusqu'au portefeuille.
   Étage 1 : d'où vient l'argent (chaque business, les ventes ; ce qu'ils ne couvrent pas vient des économies).
   Étage 2 : le total du mois. Étage 3 : perte, investi, gardé. Étage 4 : où l'investi est placé. */
(() => {
const A = window.App, S = A.S, esc = A.esc;

/* une couleur bien distincte par classe d'actif (clair, sombre) */
const CLS = { 'ETF': ['#059669', '#34D399'], 'Actions': ['#2563EB', '#60A5FA'], 'Crypto': ['#EA580C', '#FB923C'], 'Obligations': ['#DB2777', '#F472B6'], 'Matières premières': ['#CA8A04', '#FACC15'], 'Private equity': ['#9333EA', '#C084FC'], 'Immobilier': ['#0D9488', '#2DD4BF'], 'Monétaire': ['#64748B', '#94A3B8'], 'Autre': ['#78716C', '#D6D3D1'], 'Autres': ['#78716C', '#D6D3D1'] };

A.moneyFlow = (m) => {
  const src = [];
  S.biz.forEach((b, i) => {
    const t = A.bizTotals(S.ops.filter((o) => o.biz === b.id), m);
    if (t.inn > 0.5) src.push({ name: b.name, v: t.inn, c: `var(--fx${(i % 5) + 1})` });
  });
  const out = A.bizTotals(S.ops, m).out;
  const lines = A.investFlowBy ? A.investFlowBy(m) : [];
  const buy = lines.filter((x) => x.v > 0.5), sold = -A.sum(lines.filter((x) => x.v < -0.5), (x) => x.v);
  if (sold > 0.5) src.push({ name: 'Ventes', v: sold, c: 'var(--fx-sell)' });
  const inv = A.sum(buy, (x) => x.v), inn = A.sum(src, (x) => x.v), need = out + inv;
  /* ce que les business n'ont pas couvert ce mois-ci vient des économies (demandé) */
  if (need > inn + 0.5) src.push({ name: 'Économie', v: need - inn, c: 'light-dark(#65A30D,#A3E635)', save: true });
  const total = Math.max(inn, need), dst = [];
  if (out > 0.5) dst.push({ k: 'out', name: 'Perte', v: out, c: 'light-dark(#DC2626,#F87171)' });
  if (inv > 0.5) dst.push({ k: 'inv', name: 'Investi', v: inv, c: 'var(--fx-inv)' });
  if (inn - need > 0.5) dst.push({ k: 'keep', name: 'Gardé', v: inn - need, c: 'var(--fx-keep)' });
  let pl = buy.map((x) => ({ name: x.name, v: x.v }));
  if (pl.length > 5) pl = pl.slice(0, 4).concat([{ name: 'Autres', v: A.sum(pl.slice(4), (x) => x.v) }]);
  pl = pl.map((x, i) => ({ ...x, c: CLS[x.name] ? `light-dark(${CLS[x.name][0]},${CLS[x.name][1]})` : `var(--fx-p${i + 1})` }));
  return { src, dst, pl, total, inv };
};

const G = 1.4; // écart entre deux blocs, en % de la largeur
const place = (list, sum, x0 = 0, span = 100) => {
  const k = (span - G * (list.length - 1)) / sum; let x = x0;
  return list.map((it) => { const w = it.v * k, r = { ...it, x, w }; x += w + G; return r; });
};
/* le flux est dessiné en fils fins : un fil vaut à peu près 1/70 de l'argent du mois */
let UNIT = 1;
const rib = (a0, b0, y0, a1, b1, y1, c, op, v) => {
  const n = Math.max(1, Math.min(120, Math.round((v || 0) / UNIT))), ym = (y0 + y1) / 2, f = (x) => x.toFixed(2); let d = '';
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x0 = a0 + t * (b0 - a0), x1 = a1 + t * (b1 - a1); d += `M${f(x0)},${y0} C${f(x0)},${ym} ${f(x1)},${ym} ${f(x1)},${y1} `; }
  return `<path d="${d}" fill="none" style="stroke:${c}" stroke-opacity=".8" stroke-width="1.1" vector-effect="non-scaling-stroke"></path>`;
};
const bar = (x, y, w, h, c) => `<rect x="${x.toFixed(2)}" y="${y}" width="${Math.max(0.4, w).toFixed(2)}" height="${h}" rx="0.8" ry="3" style="fill:${c}"></rect>`;
/* étiquette : à gauche du bloc, ou alignée sur sa fin ; coupée proprement si le bloc est étroit */
const label = (it, top, end, edge, key) => {
  const room = Math.min(100, Math.max(it.w + G * 0.8, edge ? 24 : 0)), pos = end ? `right:${(100 - it.x - it.w).toFixed(2)}%;text-align:right` : `left:${it.x.toFixed(2)}%`;
  return `<div class="fx-l"${key ? ` data-fx="${key}"` : ''} style="${pos};top:${top}px;max-width:${room.toFixed(2)}%" title="${esc(it.name)} : ${esc(A.money(it.v))}"><b>${esc(it.name)}</b><span>${A.money(it.v)}</span></div>`;
};
/* nom écrit en petit dans sa case ; s'il n'y tient pas, il part dans la légende du bas */
const euros = (v) => Math.round(v).toLocaleString('fr-FR') + ' €';
const onFlux = (it, top, key) => `<div class="fx-l fx-on" data-fx="${key}" style="left:${it.x.toFixed(2)}%;width:${it.w.toFixed(2)}%;top:${top}px" title="${esc(it.name)} : ${esc(A.money(it.v))}"><b>${esc(it.name)}</b> <span>${euros(it.v)}</span></div>`;

/* zone à toucher sur chaque bloc (au moins 28 px de haut) : affiche son nom, son montant et sa part */
const hit = (it, y, h, total, what) => `<button type="button" class="fx-hit" data-act="fx-tip" data-tip="${esc(it.name + ' · ' + A.money(it.v) + ' · ' + Math.round(it.v / total * 100) + ' % ' + what)}" aria-label="${esc(it.name + ' : ' + A.money(it.v))}" style="${it.x + it.w > 90 ? `right:${Math.max(0, 100 - it.x - it.w).toFixed(2)}%` : `left:${it.x.toFixed(2)}%`};width:${it.w.toFixed(2)}%;top:${y + h / 2 - 14}px"></button>`;
/* un nom qui ne tient pas dans sa place est simplement masqué : on le retrouve en touchant le bloc */
A.fxFit = () => document.querySelectorAll('.card.fx .fx-c [data-fx]').forEach((l) => {
  l.hidden = false;
  l.hidden = l.classList.contains('fx-on') ? l.scrollWidth > l.clientWidth + 1 : [...l.children].some((c) => c.scrollWidth > c.clientWidth + 1);
});
let tipT = 0;
A.acts['fx-tip'] = (el) => {
  const box = el.closest('.fx-c'), tip = box && box.querySelector('.fx-tip'); if (!tip) return;
  tip.textContent = el.dataset.tip; tip.hidden = false;
  const bw = box.clientWidth, cx = el.offsetLeft + el.offsetWidth / 2, tw = tip.offsetWidth;
  tip.style.left = Math.max(0, Math.min(bw - tw, cx - tw / 2)) + 'px';
  tip.style.top = Math.max(-6, el.offsetTop - tip.offsetHeight - 2) + 'px';
  clearTimeout(tipT); tipT = setTimeout(() => { tip.hidden = true; }, 3200);
};
document.addEventListener('click', (e) => { if (!e.target.closest('.fx-hit')) document.querySelectorAll('.fx-tip').forEach((t) => { t.hidden = true; }); });
const prevPaint = A.afterPaint;
A.afterPaint = () => { if (prevPaint) prevPaint(); A.fxFit(); };
let fitT = 0; window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(A.fxFit, 120); });

A.fluxCard = (m) => {
  /* sur le mois affiché, ou sur toute son année (interrupteur Année / Mois) */
  const yr = A.ui('fxp', 'm') === 'y', P = yr ? m.slice(0, 4) : m;
  const f = A.moneyFlow(P), month = yr ? P : A.monthName(m), ofP = yr ? 'de l’année' : 'du mois';
  const sw = A.seg('fxp', [['y', 'Année'], ['m', 'Mois']], yr ? 'y' : 'm');
  const head = `<div class="head fx-head"><div><h2 class="h">Où va l’argent</h2><p class="lbl">${esc(month.replace(/^./, (c) => c.toUpperCase()))} : d’où il vient, où il part, jusqu’à ton portefeuille</p></div>${sw}</div>`;
  if (f.total < 1) return `<section class="card fx">${head}<p class="lbl" style="margin:0">Rien n’a encore bougé en ${esc(month)}. Dès qu’une opération ou un achat est noté, le flux s’affiche ici.</p></section>`;
  const deep = f.inv > 0.5 && f.pl.length > 0;
  const src = place(f.src, f.total), dst = place(f.dst, f.total), pl0 = deep ? place(f.pl, f.inv) : [];
  const top = 44, y1 = top, ym = top + 72, y3 = top + 172, y4 = top + 322, H = deep ? y4 + 24 : y3 + 24;
  const midD = (() => { let x = 1; const k = 98 / f.total; return f.dst.map((d) => { const r = { x, w: d.v * k }; x += r.w; return r; }); })();
  let svg = '', lab = '';
  /* étage 1 → total */
  let mx = 1; const km = 98 / f.total; UNIT = Math.max(f.total / 70, 0.01);
  src.forEach((s) => { const w = s.v * km; svg += rib(s.x, s.x + s.w, y1 + 12, mx, mx + w, ym, s.c, 0, s.v); mx += w; });
  /* total → sorties, investi, gardé */
  dst.forEach((d, j) => { svg += rib(midD[j].x, midD[j].x + midD[j].w, ym + 26, d.x, d.x + d.w, y3, d.c, 0, d.v); });
  /* investi → lignes du portefeuille */
  const inv = dst.find((d) => d.k === 'inv'); let pl = [];
  if (deep && inv) {
    pl = pl0; let a = inv.x; const ki = inv.w / f.inv;
    pl.forEach((p) => { const w = p.v * ki; svg += rib(a, a + w, y3 + 20, p.x, p.x + p.w, y4, p.c, 0, p.v); a += w; });
  }
  src.forEach((s, i) => { svg += bar(s.x, y1, s.w, 12, s.c); lab += label(s, top - 40, i === src.length - 1 && i > 0, false, 's' + i) + hit(s, y1, 12, f.total, 'de l’argent ' + ofP); });
  svg += bar(1, ym, 98, 26, 'var(--ink)');
  lab += `<div class="fx-mid" style="top:${ym}px">Argent ${ofP} · ${A.money(f.total)}</div>`;
  /* sorties, investi, gardé : des cases comme en bas, le nom écrit dedans s'il tient, sinon on touche la case */
  dst.forEach((d, j) => { svg += bar(d.x, y3, d.w, 20, d.c); lab += onFlux(d, y3, 'd' + j) + hit(d, y3, 20, f.total, 'de l’argent ' + ofP); });
  pl.forEach((p, i) => { svg += bar(p.x, y4, p.w, 20, p.c); lab += onFlux(p, y4, 'p' + i) + hit(p, y4, 20, f.inv, 'de l’investi'); });
  const aria = `Flux de ${month} : ` + f.src.map((s) => `${s.name} ${A.money(s.v)}`).join(', ') + ` ; vers ` + f.dst.map((d) => `${d.name} ${A.money(d.v)}`).join(', ') + (deep ? ` ; investi dans ` + f.pl.map((p) => `${p.name} ${A.money(p.v)}`).join(', ') : '');
  const sum = A.investSummary ? A.investSummary() : null;
  const foot = `<div class="fx-foot"><span>Investi en ${esc(month)} <b>${A.money(f.inv)}</b></span>${sum && sum.value ? `<span>Portefeuille <b>${A.money(sum.value, false, sum.cur)}</b> <span class="${A.cls(sum.perf)}">${sum.perf >= 0 ? '+' : '−'}${Math.abs(sum.perf * 100).toFixed(1).replace('.', ',')} %</span></span>` : ''}</div>`;
  return `<section class="card fx">${head}<div class="fx-c" style="height:${H}px" role="img" aria-label="${esc(aria)}"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${svg}</svg>${lab}<div class="fx-tip" role="status" hidden></div></div>${foot}</section>`;
};
})();
