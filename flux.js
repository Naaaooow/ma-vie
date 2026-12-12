/* Ma vie — « Où va l'argent » : le flux du mois, des business jusqu'au portefeuille.
   Étage 1 : d'où vient l'argent (chaque business, les ventes ; ce qu'ils ne couvrent pas compte comme une perte).
   Étage 2 : le total du mois. Étage 3 : sorties, investi, gardé. Étage 4 : où l'investi est placé. */
(() => {
const A = window.App, S = A.S, esc = A.esc;

A.moneyFlow = (m) => {
  const src = [];
  for (const b of S.biz) {
    const t = A.bizTotals(S.ops.filter((o) => o.biz === b.id), m);
    if (t.inn > 0.5) src.push({ name: b.name, v: t.inn, c: `var(--fx${(src.length % 5) + 1})` });
  }
  const out = A.bizTotals(S.ops, m).out;
  const lines = A.investFlowBy ? A.investFlowBy(m) : [];
  const buy = lines.filter((x) => x.v > 0.5), sold = -A.sum(lines.filter((x) => x.v < -0.5), (x) => x.v);
  if (sold > 0.5) src.push({ name: 'Ventes', v: sold, c: 'var(--fx-sell)' });
  const inv = A.sum(buy, (x) => x.v), inn = A.sum(src, (x) => x.v), need = out + inv;
  /* ce que les business n'ont pas couvert ce mois-ci compte comme une perte (demandé) */
  if (need > inn + 0.5) src.push({ name: 'Perte', v: need - inn, c: 'var(--loss)', loss: true });
  const total = Math.max(inn, need), dst = [];
  if (out > 0.5) dst.push({ k: 'out', name: 'Sorties', v: out, c: 'var(--fx-ch)' });
  if (inv > 0.5) dst.push({ k: 'inv', name: 'Investi', v: inv, c: 'var(--fx-inv)' });
  if (inn - need > 0.5) dst.push({ k: 'keep', name: 'Gardé', v: inn - need, c: 'var(--fx-keep)' });
  let pl = buy.map((x) => ({ name: x.name, v: x.v }));
  if (pl.length > 5) pl = pl.slice(0, 4).concat([{ name: 'Autres', v: A.sum(pl.slice(4), (x) => x.v) }]);
  pl = pl.map((x, i) => ({ ...x, c: `var(--fx-p${i + 1})` }));
  return { src, dst, pl, total, inv };
};

const G = 1.4; // écart entre deux blocs, en % de la largeur
const place = (list, sum, x0 = 0, span = 100) => {
  const k = (span - G * (list.length - 1)) / sum; let x = x0;
  return list.map((it) => { const w = it.v * k, r = { ...it, x, w }; x += w + G; return r; });
};
const rib = (a0, b0, y0, a1, b1, y1, c, op = 0.24) => {
  const ym = (y0 + y1) / 2, f = (n) => n.toFixed(2);
  return `<path d="M${f(a0)},${y0} C${f(a0)},${ym} ${f(a1)},${ym} ${f(a1)},${y1} L${f(b1)},${y1} C${f(b1)},${ym} ${f(b0)},${ym} ${f(b0)},${y0} Z" style="fill:${c}" fill-opacity="${op}"></path>`;
};
const bar = (x, y, w, h, c) => `<rect x="${x.toFixed(2)}" y="${y}" width="${Math.max(0.4, w).toFixed(2)}" height="${h}" rx="0.8" ry="3" style="fill:${c}"></rect>`;
/* étiquette : à gauche du bloc, ou alignée sur sa fin ; coupée proprement si le bloc est étroit */
const label = (it, top, end, edge) => {
  if (it.w < 4 && !edge) return '';
  const room = Math.min(100, Math.max(it.w + G * 0.8, edge ? 24 : 0)), pos = end ? `right:${(100 - it.x - it.w).toFixed(2)}%;text-align:right` : `left:${it.x.toFixed(2)}%`;
  return `<div class="fx-l" style="${pos};top:${top}px;max-width:${room.toFixed(2)}%" title="${esc(it.name)} : ${esc(A.money(it.v))}"><b>${esc(it.name)}</b><span>${A.money(it.v)}</span></div>`;
};

/* légende en ligne, quand une rangée a des blocs trop étroits pour porter leur nom */
const legend = (list, cls) => `<div class="fx-leg ${cls}">${list.map((it) => `<span><i style="background:${it.c}"></i><b>${esc(it.name)}</b> ${A.money(it.v)}</span>`).join('')}</div>`;
const roomy = (list) => list.length === 1 || list.every((it) => it.w >= 18);

A.fluxCard = (m) => {
  const f = A.moneyFlow(m), month = A.monthName(m);
  const head = `<div class="head"><div><h2 class="h">Où va l’argent</h2><p class="lbl">${esc(month.replace(/^./, (c) => c.toUpperCase()))} : d’où il vient, où il part, jusqu’à ton portefeuille</p></div></div>`;
  if (f.total < 1) return `<section class="card fx">${head}<p class="lbl" style="margin:0">Rien n’a encore bougé en ${esc(month)}. Dès qu’une opération ou un achat est noté, le flux du mois s’affiche ici.</p></section>`;
  const deep = f.inv > 0.5 && f.pl.length > 0;
  const src = place(f.src, f.total), dst = place(f.dst, f.total), pl0 = deep ? place(f.pl, f.inv) : [];
  const in1 = roomy(src), in4 = !deep || roomy(pl0), top = in1 ? 44 : 10;
  const y1 = top, ym = top + 72, y3 = top + 172, y4 = top + 322, H = deep ? (in4 ? y4 + 54 : y4 + 16) : y3 + 56;
  const midD = (() => { let x = 1; const k = 98 / f.total; return f.dst.map((d) => { const r = { x, w: d.v * k }; x += r.w; return r; }); })();
  let svg = '', lab = '';
  /* étage 1 → total */
  let mx = 1; const km = 98 / f.total;
  src.forEach((s) => { const w = s.v * km; svg += rib(s.x, s.x + s.w, y1 + 12, mx, mx + w, ym, s.c); mx += w; });
  /* total → sorties, investi, gardé */
  dst.forEach((d, j) => { svg += rib(midD[j].x, midD[j].x + midD[j].w, ym + 26, d.x, d.x + d.w, y3, d.c, 0.15); });
  /* investi → lignes du portefeuille */
  const inv = dst.find((d) => d.k === 'inv'); let pl = [];
  if (deep && inv) {
    pl = pl0; let a = inv.x; const ki = inv.w / f.inv;
    pl.forEach((p) => { const w = p.v * ki; svg += rib(a, a + w, y3 + 24, p.x, p.x + p.w, y4, p.c, 0.18); a += w; });
  }
  src.forEach((s, i) => { svg += bar(s.x, y1, s.w, 12, s.c); if (in1) lab += label(s, top - 40, i === src.length - 1 && i > 0); });
  svg += bar(1, ym, 98, 26, 'var(--ink)');
  lab += `<div class="fx-mid" style="top:${ym}px">Argent du mois · ${A.money(f.total)}</div>`;
  dst.forEach((d, j) => {
    const tall = deep && d.k === 'inv';
    svg += bar(d.x, y3, d.w, tall ? 24 : 12, d.c);
    if (tall) { if (d.w >= 16) lab += `<div class="fx-in" style="left:${d.x.toFixed(2)}%;width:${d.w.toFixed(2)}%;top:${y3}px">${d.w >= 30 ? `Investi · ${A.money(d.v)}` : 'Investi'}</div>`; }
    else lab += label(d, y3 + 18, j === dst.length - 1 && j > 0, j === 0 || j === dst.length - 1);
  });
  pl.forEach((p, i) => { svg += bar(p.x, y4, p.w, 12, p.c); if (in4) lab += label(p, y4 + 18, i === pl.length - 1 && i > 0); });
  const aria = `Flux de ${month} : ` + f.src.map((s) => `${s.name} ${A.money(s.v)}`).join(', ') + ` ; vers ` + f.dst.map((d) => `${d.name} ${A.money(d.v)}`).join(', ') + (deep ? ` ; investi dans ` + f.pl.map((p) => `${p.name} ${A.money(p.v)}`).join(', ') : '');
  const sum = A.investSummary ? A.investSummary() : null;
  const foot = `<div class="fx-foot"><span>Investi en ${esc(month)} <b>${A.money(f.inv)}</b></span>${sum && sum.value ? `<span>Portefeuille <b>${A.money(sum.value, false, sum.cur)}</b> <span class="${A.cls(sum.perf)}">${sum.perf >= 0 ? '+' : '−'}${Math.abs(sum.perf * 100).toFixed(1).replace('.', ',')} %</span></span>` : ''}</div>`;
  return `<section class="card fx">${head}${in1 ? '' : legend(src, 'fx-leg-top')}<div class="fx-c" style="height:${H}px" role="img" aria-label="${esc(aria)}"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${svg}</svg>${lab}</div>${in4 ? '' : legend(pl, 'fx-leg-bot')}${foot}</section>`;
};
})();
