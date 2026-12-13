/* Ma vie — Accueil : tableau de bord des business (résultat, courbe, chaque business, actions) */
(() => {
const A = window.App, S = A.S, esc = A.esc;
A.views.accueil = () => {
  const m = A.TODAY.slice(0, 7), pm = A.monthAdd(m, -1);
  const live = A.liveBiz();
  const b = A.bizTotals(S.ops, m), prev = A.bizTotals(S.ops, pm);
  const acts = A.bizTodo();
  const series = Array.from({ length: 12 }, (_, i) => { const mm = A.monthAdd(m, i - 11), t = A.bizTotals(S.ops, mm); return { label: A.monthShort(mm), v: Math.round(t.res), cur: i === 11, title: A.monthLong(mm) + ' : ' + A.money(t.res, true) }; });
  const hasCurve = series.some((x) => x.v);
  const delta = b.res - prev.res;
  const hero = A.hero({
    title: esc(A.dayLong(A.TODAY).replace(/^./, (c) => c.toUpperCase())), small: true,
    label: `Résultat de tes business · ${esc(A.monthName(m))}`,
    value: A.money(b.res, true), vcls: A.cls(b.res),
    chip: S.ops.length ? `${A.money(delta, true)} vs ${esc(A.monthName(pm))}` : 'Ta première opération lancera le suivi', ccls: S.ops.length ? A.cls(delta) : '',
    acts: ['<button class="btn pri" type="button" data-act="op-new">+ Opération</button>', '<button class="btn" type="button" data-act="act-new">+ Action</button>'],
    more: [['time-new', '+ Temps passé'], ['biz-new', '+ Nouveau business']],
    ring: (() => { const g = A.monthGoal ? A.monthGoal('all') : null;
      if (!g) return live.length ? `<button class="ph-ring" type="button" data-act="goal-new" data-id="biz">${A.ring(0, '+')}<span>Fixer un objectif</span></button>` : '';
      const r = g.target > 0 ? g.v / g.target : 0;
      return `<div class="ph-ring" title="${esc(A.money(g.v))} sur ${esc(A.money(g.target, false))}">${A.ring(r, Math.round(Math.max(0, r) * 100) + ' %')}<span>de ${A.money(g.target, false).replace(',00', '')}</span></div>`; })()
  });
  /* une tuile colorée par business : son résultat du mois et où il en est de son objectif */
  const order = S.biz.map((x) => x.id);
  const btiles = live.length ? `<div class="btiles">${live.map((x) => {
    const t = A.bizTotals(S.ops.filter((o) => o.biz === x.id), m), g = A.monthGoal ? A.monthGoal(x.id) : null, c = `var(--fx${(order.indexOf(x.id) % 5) + 1})`;
    const r = g && g.target > 0 ? g.v / g.target : 0;
    return `<a class="btile" href="#biz-${esc(x.id)}" style="--c:${c}"><span class="bt-n">${esc(x.name)}</span><b class="bt-v">${A.money(g ? g.v : t.res, true).replace(',00', '')}</b>
      ${g ? `<span class="bt-g">${A.ring(r, Math.round(Math.max(0, r) * 100) + ' %', 36, 'currentColor')}<span>objectif<br>${A.money(g.target, false).replace(',00', '')}</span></span>` : '<span class="bt-g bt-no">pas d’objectif</span>'}</a>`; }).join('')}</div>` : '';
  const tiles = `<div class="kpis">${A.kpi('Entrées', A.money(b.inn))}${A.kpi('Sorties', A.money(b.out))}${A.kpi('Temps passé', A.hours(b.h))}${A.kpi('Par heure', b.h ? A.money(b.res / b.h) : '—', '', b.h ? A.cls(b.res) : '')}</div>`;
  const curve = hasCurve ? `<section class="card"><div><h2 class="h">Résultat par mois</h2><p class="lbl" style="margin-top:4px">Tous tes business, 12 derniers mois, en €</p></div>${A.bars(series, { aria: 'Résultat de tes business sur 12 mois', color: 'var(--accent-line)' })}</section>` : '';

  const rows = live.map((x) => {
    const t = A.bizTotals(S.ops.filter((o) => o.biz === x.id), m), n = acts.filter((a) => a.biz === x.id).length;
    return `<a class="item" href="#biz-${esc(x.id)}" style="text-decoration:none;color:inherit"><div class="grow"><div style="font-weight:500">${esc(x.name)}</div>
      <div class="lbl" style="font-family:var(--mono);font-size:12px">${x.tpl === 'trading' ? 'Trading · ' : ''}entrées ${A.money(t.inn)} · sorties ${A.money(t.out)}${n ? ` · ${n} action${n > 1 ? 's' : ''}` : ''}</div></div>
      <b class="${A.cls(t.res)}" style="font:500 16px var(--display);white-space:nowrap">${A.money(t.res, true)}</b></a>`;
  }).join('');
  const bizCard = `<section class="card" style="flex:1 1 340px"><div class="head"><div><h2 class="h">Tes business</h2><p class="lbl">Résultat de ${esc(A.monthLong(m).split(' ')[0].toLowerCase())}</p></div><a class="btn sm" href="#business">Tout voir</a></div>
    ${live.length ? `<div class="list">${rows}</div>` : `<div class="empty"><p style="margin:0">Crée ton premier business pour suivre ce qu’il te rapporte</p><button class="btn pri" type="button" data-act="biz-new">+ Business</button></div>`}</section>`;
  const todoCard = `<section class="card" style="flex:1 1 340px"><div class="head"><div><h2 class="h">À faire</h2><p class="lbl">${acts.length ? acts.length + ' action' + (acts.length > 1 ? 's' : '') + ' en cours' : 'Aucune action en cours'}</p></div><button class="btn sm" type="button" data-act="act-new">+ Action</button></div>
    ${acts.length ? `<div class="list">${acts.slice(0, 6).map(A.actionRow).join('')}</div>` : '<p class="lbl">Tes prochaines actions business apparaîtront ici</p>'}</section>`;
  /* sur PC : en-tête et tuiles business côte à côte, courbe à côté de la liste des business ; sur téléphone, tout reste empilé dans le même ordre */
  const duo = (a, b) => (b ? `<div class="row duo">${a}<div class="stack">${b}</div></div>` : a);
  return `${A.status()}${duo(hero, btiles)}${A.backupNag ? A.backupNag() : ''}${A.fluxCard ? A.fluxCard(m) : ''}${tiles}${A.goalsCard ? A.goalsCard() : ''}${curve ? duo(curve, bizCard + todoCard) : `<div class="row">${bizCard}${todoCard}</div>`}`;
};
})();
