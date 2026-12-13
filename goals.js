/* Ma vie — Objectifs : résultat d'un business (par mois ou sur l'année), valeur du portefeuille, montant investi par mois.
   L'objectif mensuel d'un business de trading reste rangé dans ce business (la page Trading l'affiche aussi). */
(() => {
const A = window.App, S = A.S, esc = A.esc;
const KINDS = [['biz', 'Résultat d’un business'], ['pf', 'Valeur du portefeuille'], ['inv', 'Montant investi par mois']];
const isTrading = (id) => (A.get('biz', id) || {}).tpl === 'trading';
const curM = () => A.TODAY.slice(0, 7), curY = () => A.TODAY.slice(0, 4);

/* tous les objectifs : ceux de la collection + l'objectif mensuel de chaque business de trading */
const list = () => S.goals.filter((g) => g.type).map((g) => ({ ...g, src: 'goal' }))
  .concat(S.biz.filter((b) => b.status !== 'archive' && isTrading(b.id) && +b.goal > 0).map((b) => ({ id: 'biz:' + b.id, type: 'biz', biz: b.id, period: 'month', target: +b.goal, src: 'biz', created: b.created })));

/* résultat d'un business (ou de tous) sur un mois */
const bizMonth = (id, m) => id === 'all' ? A.bizTotals(S.ops, m).res : isTrading(id) && A.tradingNet ? A.tradingNet(id, m) : A.bizTotals(S.ops.filter((o) => o.biz === id), m).res;
function progress(g) {
  const daysIn = (m) => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(), today = +A.TODAY.slice(8, 10);
  if (g.type === 'pf') { const s = A.investSummary ? A.investSummary() : { value: 0, cur: 'EUR' }; return { v: s.value || 0, cur: s.cur || 'EUR' }; }
  if (g.type === 'inv') { const x = A.investedIn ? A.investedIn(curM()) : { v: 0, cur: 'EUR' }; return { ...x, pace: today / daysIn(curM()), end: 'fin ' + A.monthName(curM()) }; }
  if (g.period === 'year') {
    let v = 0; for (let k = 1; k <= +A.TODAY.slice(5, 7); k++) v += bizMonth(g.biz, curY() + '-' + A.pad(k));
    const start = new Date(+curY(), 0, 1), end = new Date(+curY() + 1, 0, 1), now = new Date(A.TODAY + 'T12:00');
    return { v, cur: 'EUR', pace: (now - start) / (end - start), end: 'fin ' + curY() };
  }
  return { v: bizMonth(g.biz, curM()), cur: 'EUR', pace: today / daysIn(curM()), end: 'fin ' + A.monthName(curM()) };
}
/* objectif du mois : d'un business, ou de tous ('all' : l'objectif « tous mes business », sinon la somme de ceux de chaque business) */
A.monthGoal = (id) => {
  const gs = list().filter((g) => g.type === 'biz' && g.period === 'month');
  if (id === 'all') { const g = gs.find((x) => x.biz === 'all'); if (g) return { target: g.target, v: progress(g).v };
    const per = gs.filter((x) => x.biz !== 'all'); return per.length ? { target: A.sum(per, (x) => x.target), v: A.sum(per, (x) => progress(x).v) } : null; }
  const g = gs.find((x) => x.biz === id); return g ? { target: g.target, v: progress(g).v } : null;
};
const title = (g) => g.type === 'pf' ? 'Valeur du portefeuille' : g.type === 'inv' ? 'Investi en ' + A.monthName(curM())
  : (g.biz === 'all' ? 'Tous mes business' : (A.get('biz', g.biz) || {}).name || 'Business') + (g.period === 'year' ? ' · résultat ' + curY() : ' · résultat de ' + A.monthName(curM()));

function row(g) {
  const p = progress(g), r = g.target > 0 ? p.v / g.target : 0, done = r >= 1, left = g.target - p.v;
  let txt = done ? 'Objectif atteint' : p.v < 0 ? A.money(p.v, true, p.cur) + ' pour l’instant' : 'reste ' + A.money(left, false, p.cur);
  if (!done && p.pace && p.pace > 0.08 && p.pace < 0.98 && p.v > 0) txt += ' · à ce rythme : ' + A.money(p.v / p.pace, false, p.cur) + ' ' + p.end;
  return `<li class="bud goal${done ? ' done' : ''}"><div class="bud-t"><span class="bud-c">${esc(title(g))}</span>
    <details class="more"><summary class="btn sm" aria-label="Actions pour cet objectif">•••</summary>${A.menu([['goal-edit', 'Modifier', g.id], ['goal-del', 'Supprimer', g.id]])}</details></div>
    <div class="bud-bar"><i style="width:${Math.max(0, Math.min(100, r * 100)).toFixed(1)}%"></i>${p.pace && !done ? `<b class="pace" style="left:${(p.pace * 100).toFixed(1)}%" title="Où tu devrais en être aujourd’hui"></b>` : ''}</div>
    <div class="goal-b"><span class="bud-n"><b>${A.money(p.v, false, p.cur)}</b> / ${A.money(g.target, false, p.cur)}</span><span class="bud-l">${txt}</span></div></li>`;
}
/* carte des objectifs ; kinds = types à montrer (l'accueil les montre tous) */
A.goalsCard = (kinds) => {
  const gs = list().filter((g) => !kinds || kinds.includes(g.type));
  const add = `<button class="btn sm" type="button" data-act="goal-new"${kinds ? ` data-id="${kinds[0]}"` : ''}>+ Objectif</button>`;
  if (!gs.length && kinds) return '';
  return `<section class="card goals-card"><div class="head"><div><h2 class="h">Objectifs</h2><p class="lbl" style="margin-top:4px">${gs.length ? 'Le trait clair sur la barre : où tu devrais en être aujourd’hui' : 'Fixe-toi un cap : un résultat par mois, une valeur de portefeuille…'}</p></div>${add}</div>
    ${gs.length ? `<ul class="buds">${gs.map(row).join('')}</ul>` : ''}</section>`;
};

function formGoal(g, kind) {
  const v = g || { type: kind || 'biz', biz: 'all', period: 'month', target: '' }, live = A.liveBiz();
  const cur = A.investSummary ? A.investSummary().cur : 'EUR', sym = cur === 'USD' ? '$' : '€';
  A.open(g ? 'Modifier l’objectif' : 'Nouvel objectif', `
    ${A.field('Objectif', `<select name="type" data-on="goal-type"${g ? ' disabled' : ''}>${A.options(KINDS, v.type)}</select>`)}
    <div class="two g-biz"${v.type === 'biz' ? '' : ' hidden'}>${A.field('Business', `<select name="biz"${g && g.src === 'biz' ? ' disabled' : ''}>${A.options([['all', 'Tous mes business']].concat(live.map((b) => [b.id, b.name])), v.biz)}</select>`)}
      ${A.field('Période', `<select name="period"${g && g.src === 'biz' ? ' disabled' : ''}>${A.options([['month', 'Chaque mois'], ['year', 'Sur l’année']], v.period)}</select>`)}</div>
    ${A.field(`<span>Montant à atteindre (<span class="g-sym">${v.type === 'biz' ? '€' : sym}</span>)</span>`, `<input name="target" inputmode="decimal" value="${esc(v.target ? A.dec(v.target) : '')}" placeholder="Ex. 1 000" required>`)}
    <p class="lbl g-help" style="margin:0">${help(v.type)}</p>`, (f) => {
    const type = g ? g.type : f.type, target = A.num(f.target);
    if (!(target > 0)) return 'Indique un montant positif.';
    const t = Math.round(target * 100) / 100, biz = g && g.src === 'biz' ? g.biz : f.biz || 'all', period = g && g.src === 'biz' ? 'month' : f.period || 'month';
    if (type === 'biz' && period === 'month' && biz !== 'all' && isTrading(biz)) {
      A.patch('biz', biz, { goal: t }); /* la page Trading montre le même objectif */
      if (g && g.src === 'goal') A.del('goals', g.id);
    } else {
      if (g && g.src === 'biz') A.patch('biz', g.biz, { goal: 0 });
      A.put('goals', g && g.src === 'goal' ? g.id : A.uid(), { type, biz: type === 'biz' ? biz : '', period: type === 'biz' ? period : type === 'inv' ? 'month' : '', target: t, created: (g && g.created) || A.now() });
    }
    A.toast(g ? 'Objectif modifié' : 'Objectif ajouté');
  }, g ? 'Enregistrer' : 'Ajouter');
}
const help = (t) => t === 'pf' ? 'La valeur actuelle de tous tes portefeuilles, avec les prix du jour.' : t === 'inv' ? 'Ce que tu as acheté ce mois-ci, moins ce que tu as vendu.' : 'Entrées moins sorties ; pour le trading, le net après impôt, comme sur sa page.';
A.changes['goal-type'] = (el, form) => {
  const t = el.value, sym = (A.investSummary ? A.investSummary().cur : 'EUR') === 'USD' ? '$' : '€';
  form.querySelector('.g-biz').hidden = t !== 'biz'; form.querySelector('.g-sym').textContent = t === 'biz' ? '€' : sym; form.querySelector('.g-help').textContent = help(t);
};
const find = (id) => list().find((g) => g.id === id);
Object.assign(A.acts, {
  'goal-new': (el, kind) => formGoal(null, kind),
  'goal-edit': (el, id) => { const g = find(id); if (g) formGoal(g); },
  'goal-del': (el, id) => {
    const g = find(id); if (!g) return;
    if (g.src === 'biz') { const old = g.target; A.patch('biz', g.biz, { goal: 0 }); A.toast('Objectif supprimé', () => A.patch('biz', g.biz, { goal: old })); }
    else A.remove('goals', g.id, 'Objectif supprimé');
  }
});
})();
