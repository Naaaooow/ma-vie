/* Ma vie — modèle Trading : le trading géré comme une entreprise
   (compte de résultat, comptes et capital, charges, plan du mois). Pas de journal de trades. */
(() => {
const A = window.App, S = A.S, esc = A.esc;
const CHARGES = [['abonnement', 'Abonnements'], ['data', 'Données et flux'], ['logiciel', 'Logiciels et outils'], ['formation', 'Formation'], ['challenge', 'Challenges prop firm'], ['frais', 'Frais de courtage'], ['autre', 'Autre']];
const CH = Object.fromEntries(CHARGES);
const PSTAT = [['challenge1', 'Challenge · phase 1'], ['challenge2', 'Challenge · phase 2'], ['finance', 'Financé'], ['perdu', 'Perdu'], ['clos', 'Clôturé']];
const ASTAT = [['actif', 'Actif'], ['clos', 'Clôturé']];
const STAT = Object.fromEntries(PSTAT.concat(ASTAT));
const TYPES = [['pnl', 'Résultat d’un compte perso'], ['ppnl', 'Résultat d’un compte prop firm'], ['payout', 'Payout reçu'], ['charge', 'Charge'], ['dep', 'Dépôt sur un compte'], ['wd', 'Retrait vers toi'], ['time', 'Temps passé']];
const TL = Object.assign(Object.fromEntries(TYPES), { in: 'Autre entrée' });
const cfg = (b) => ({ tax: b.tax ?? 30, goal: b.goal || 0, day: b.riskDay || 0, month: b.riskMonth || 0, trade: b.riskTrade || 0 });
const typeOf = (o) => o.kind === 'in' ? (o.cat === 'pnl' ? 'pnl' : o.cat === 'payout' ? 'payout' : 'in') : o.kind === 'out' ? (o.cat === 'pnl' ? 'pnl' : 'charge') : o.kind;
const signed = (o) => { const t = typeOf(o), a = o.amount || 0; return t === 'pnl' ? (o.kind === 'in' ? a : -a) : t === 'ppnl' ? a : t === 'charge' || t === 'wd' ? -a : a; };
const accts = (id) => S.accounts.filter((a) => a.biz === id).sort((x, y) => (x.created || '').localeCompare(y.created || ''));
const acctName = (aid) => A.get('accounts', aid)?.name || '';

function month(id, m, tax) {
  const r = { pnl: 0, payout: 0, other: 0, charges: 0, wd: 0, dep: 0, ppnl: 0, h: 0, n: 0, byCat: {}, days: {} };
  for (const o of S.ops) {
    if (o.biz !== id || (o.date || '').slice(0, 7) !== m) continue;
    const t = typeOf(o), a = o.amount || 0;
    if (t === 'pnl' || t === 'ppnl') { const v = signed(o); r[t] += v; r.days[o.date] = (r.days[o.date] || 0) + v; }
    else if (t === 'payout') r.payout += a; else if (t === 'in') r.other += a;
    else if (t === 'charge') { r.charges += a; r.n++; const c = o.ccat || 'autre'; r.byCat[c] = (r.byCat[c] || 0) + a; }
    else if (t === 'wd') r.wd += a; else if (t === 'dep') r.dep += a; else if (t === 'time') r.h += o.hours || 0;
  }
  r.gross = r.pnl + r.payout + r.other; r.before = r.gross - r.charges;
  r.tax = Math.max(0, r.before) * tax / 100; r.net = r.before - r.tax;
  r.worst = Math.min(0, ...Object.values(r.days));
  return r;
}
function acctState(a, m) {
  let dep = 0, wd = 0, res = 0, pay = 0, resM = 0;
  for (const o of S.ops) {
    if (o.acct !== a.id) continue;
    const t = typeOf(o), v = signed(o);
    if (t === 'dep') dep += o.amount || 0; else if (t === 'wd') wd += o.amount || 0; else if (t === 'payout') pay += o.amount || 0;
    else if (t === 'pnl' || t === 'ppnl') { res += v; if ((o.date || '').slice(0, 7) === m) resM += v; }
  }
  return a.type === 'prop' ? { balance: (a.size || 0) + res, res, resM, pay } : { balance: dep - wd + res, res, resM, dep, wd };
}

/* net du mois d'un business de trading (après impôt), utilisé par les objectifs */
A.tradingNet = (id, m) => { const b = A.get('biz', id); return b ? month(id, m, cfg(b).tax).net : 0; };
A.tradingPage = (b) => {
  const id = b.id, c = cfg(b), mcur = month(id, S.month, c.tax), archived = b.status === 'archive';
  /* en-tête, chiffres clés et compte de résultat : sur l'année (par défaut) ou sur le mois */
  const per = A.ui('tbp', 'y'), Y = S.month.slice(0, 4), isCurY = Y === A.TODAY.slice(0, 4);
  const agg = (ms) => { const r = { pnl: 0, payout: 0, other: 0, charges: 0, wd: 0, dep: 0, ppnl: 0, h: 0, n: 0, byCat: {}, days: {} };
    for (const m of ms) { const x = month(id, m, c.tax); for (const k of ['pnl', 'payout', 'other', 'charges', 'wd', 'dep', 'ppnl', 'h', 'n']) r[k] += x[k]; for (const [k, v] of Object.entries(x.byCat)) r.byCat[k] = (r.byCat[k] || 0) + v; Object.assign(r.days, x.days); }
    r.gross = r.pnl + r.payout + r.other; r.before = r.gross - r.charges; r.tax = Math.max(0, r.before) * c.tax / 100; r.net = r.before - r.tax; r.worst = Math.min(0, ...Object.values(r.days)); return r; };
  const monthsOf = (y, upto) => Array.from({ length: upto }, (_, k) => `${y}-${String(k + 1).padStart(2, '0')}`);
  const upto = isCurY ? +A.TODAY.slice(5, 7) : 12, yCur = agg(monthsOf(Y, 12)), yPrev = agg(monthsOf(String(+Y - 1), upto));
  const yGoal = (S.goals || []).find((g) => g.type === 'biz' && g.period === 'year' && g.biz === id);
  const cur = per === 'y' ? yCur : mcur;
  const st = A.BIZ_STATUS[b.status] || A.BIZ_STATUS.actif, list = accts(id);
  const yearMonths = []; for (let k = 0; k < 12; k++) { const m = A.monthAdd(S.month, -k); if (m.slice(0, 4) !== S.month.slice(0, 4)) break; yearMonths.push(m); }
  const year = yearMonths.map((m) => month(id, m, c.tax));
  const yBefore = A.sum(year, (x) => x.before), yTax = Math.max(0, yBefore) * c.tax / 100, yWd = A.sum(year, (x) => x.wd), yNet = yBefore - yTax;
  const perso = list.filter((a) => a.type !== 'prop' && a.status !== 'clos'), funded = list.filter((a) => a.type === 'prop' && a.status === 'finance');
  const capital = A.sum(perso, (a) => acctState(a, S.month).balance), fundedSize = A.sum(funded, (a) => a.size || 0);
  const ops = S.ops.filter((o) => o.biz === id);
  const prevNet = month(id, A.monthAdd(S.month, -1), c.tax).net;
  const yNav = `<div class="head" style="align-items:center"><div class="bar"><button class="btn sm" type="button" data-act="tb-year" data-d="-1" aria-label="Année précédente">‹</button><strong style="min-width:110px;text-align:center">${Y}</strong><button class="btn sm" type="button" data-act="tb-year" data-d="1" aria-label="Année suivante"${isCurY ? ' disabled' : ''}>›</button></div></div>`;
  const perSw = A.seg('tbp', [['y', 'Année'], ['m', 'Mois']], per);

  const kpis = `<div class="kpis">
    ${A.kpi('Gains bruts', A.money(cur.gross, true), `Comptes ${A.money(cur.pnl, true)} · payouts ${A.money(cur.payout)}`)}
    ${A.kpi('Charges', A.money(cur.charges), cur.n ? `${cur.n} dépense${cur.n > 1 ? 's' : ''} ${per === 'y' ? 'cette année' : 'ce mois'}` : (per === 'y' ? 'Aucune cette année' : 'Aucune ce mois'))}
    ${A.kpi('Capital', A.money(capital), `${perso.length} compte${perso.length > 1 ? 's' : ''} perso${funded.length ? ` · ${A.money(fundedSize)} financés` : ''}`)}</div>`;

  const line = (l, v, cls) => `<div class="${cls || ''}"><span>${l}</span><b class="${cls && cls.includes('net') ? A.cls(v) : ''}">${A.money(v, true)}</b></div>`;
  const statement = `<section class="card" style="flex:1 1 320px"><div><h2 class="h">Compte de résultat</h2><p class="lbl">${per === 'y' ? 'Année ' + esc(Y) : esc(A.monthLong(S.month))}</p></div>
    <div class="stmt">${line('Résultat des comptes perso', cur.pnl)}${line('Payouts reçus', cur.payout)}${cur.other ? line('Autres entrées', cur.other) : ''}${line('Charges', -cur.charges)}
    ${line('Résultat avant impôts', cur.before, 'tot')}${line(`Impôts à mettre de côté (${String(c.tax).replace('.', ',')} %)`, -cur.tax)}${line(per === 'y' ? 'Net de l’année' : 'Net du mois', cur.net, 'tot net')}</div>
    <p class="lbl">${per === 'y' ? `Impôts à provisionner ${A.money(cur.tax)} · versé à toi ${A.money(cur.wd)}` : `Depuis janvier : net ${A.money(yNet, true)} · impôts à provisionner ${A.money(yTax)} · versé à toi ${A.money(yWd)}`}</p></section>`;

  const series = []; for (let k = -11; k <= 0; k++) { const m = A.monthAdd(S.month, k), r = month(id, m, c.tax); series.push({ label: A.monthShort(m), v: Math.round(r.net * 100) / 100, cur: k === 0, title: A.monthLong(m) + ' : ' + A.money(r.net, true) }); }
  const chart = `<section class="card" style="flex:2 1 440px"><div><h2 class="h">Net par mois</h2><p class="lbl">12 derniers mois, après charges et impôts, en €</p></div>
    ${ops.length ? A.bars(series, { aria: 'Net des 12 derniers mois' }) : '<p class="lbl">La courbe se remplit dès ta première saisie</p>'}</section>`;

  const rows = list.map((a) => {
    const s = acctState(a, S.month), prop = a.type === 'prop';
    return `<tr class="${a.status === 'clos' || a.status === 'perdu' ? 'dim' : ''}"><td><div style="font-weight:500">${esc(a.name)}</div><div class="lbl">${prop ? 'Prop firm' : 'Capital perso'}${a.firm ? ' · ' + esc(a.firm) : ''}</div></td>
      <td><span class="pill ${a.status === 'finance' || a.status === 'actif' ? 'ok' : a.status === 'perdu' ? 'warn' : a.status && a.status.startsWith('challenge') ? 'acc' : ''}">${esc(STAT[a.status] || 'Actif')}</span></td>
      <td class="n">${A.money(s.balance)}${prop ? `<div class="lbl">taille ${A.money(a.size || 0)}</div>` : ''}</td>
      <td class="n ${A.cls(s.resM)}">${A.money(s.resM, true)}</td>
      <td class="n">${prop ? A.money(s.pay) : `<span class="lbl">retiré ${A.money(s.wd)}</span>`}</td>
      <td class="n"><button class="btn ghost sm" type="button" data-act="tb-acc-edit" data-id="${esc(a.id)}">Modifier</button><button class="btn ghost sm" type="button" data-act="tb-acc-del" data-id="${esc(a.id)}">Supprimer</button></td></tr>`;
  }).join('');
  const accounts = `<section class="card"><div class="head"><div><h2 class="h">Comptes et capital</h2><p class="lbl">Tes comptes chez les courtiers et tes comptes prop firm</p></div><button class="btn sm" type="button" data-act="tb-acc-new">+ Compte</button></div>
    ${list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Compte</th><th>Statut</th><th class="n">Solde</th><th class="n">Résultat du mois</th><th class="n">Payouts</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
      : '<div class="empty"><p style="margin:0">Ajoute tes comptes : courtier pour ton capital, prop firm pour tes challenges et comptes financés</p><button class="btn pri" type="button" data-act="tb-acc-new">+ Premier compte</button></div>'}</section>`;

  const cat12 = {}; let tot12 = 0;
  for (let k = -11; k <= 0; k++) { const r = month(id, A.monthAdd(S.month, k), c.tax); for (const [k2, v] of Object.entries(r.byCat)) { cat12[k2] = (cat12[k2] || 0) + v; tot12 += v; } }
  const cats = Object.entries(cat12).sort((x, y) => y[1] - x[1]);
  const catMax = cats.length ? cats[0][1] : 1;
  const charges = `<section class="card" style="flex:1 1 320px"><div class="head"><div><h2 class="h">Charges</h2><p class="lbl">Sur 12 mois : ${A.money(tot12)} · ${A.money(tot12 / 12)} par mois en moyenne</p></div><button class="btn sm" type="button" data-act="tb-charge">+ Charge</button></div>
    ${cats.length ? cats.map(([k, v]) => `<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:14px"><span>${esc(CH[k] || 'Autre')}</span><span class="lbl" style="font-family:var(--mono)">${A.money(v)} · ${A.pct(v / (tot12 || 1), false)}</span></div><div class="meter"><i style="width:${(v / catMax * 100).toFixed(1)}%;background:var(--muted2)"></i></div></div>`).join('')
      : '<p class="lbl">Abonnements, données, logiciels, formations, challenges : note ce que le trading te coûte vraiment</p>'}</section>`;

  const rev = A.get('reviews', id + '_' + S.month);
  const goalPct = c.goal ? Math.max(0, Math.min(1, mcur.net / c.goal)) : 0;
  const trade = mcur.pnl + mcur.ppnl;
  const limits = [
    c.day ? `<div class="item"><div class="grow"><div>Perte max par jour : ${A.money(c.day)}</div><div class="lbl">Pire journée du mois : ${A.money(mcur.worst, true)}</div></div>${-mcur.worst > c.day ? '<span class="pill warn">Dépassée</span>' : '<span class="pill ok">Respectée</span>'}</div>` : '',
    c.month ? `<div class="item"><div class="grow"><div>Perte max sur le mois : ${A.money(c.month)}</div><div class="lbl">Résultat des comptes ce mois : ${A.money(trade, true)}</div></div>${-trade > c.month ? '<span class="pill warn">Dépassée</span>' : '<span class="pill ok">Respectée</span>'}</div>` : '',
    c.trade ? `<div class="item"><div class="grow"><div>Risque max par trade : ${String(c.trade).replace('.', ',')} %</div><div class="lbl">Du capital du compte</div></div></div>` : ''].join('');
  const plan = `<section class="card" style="flex:1 1 320px"><div class="head"><div><h2 class="h">Plan du mois</h2><p class="lbl">Objectif, limites de risque et revue</p></div><button class="btn sm" type="button" data-act="tb-cfg" data-id="${esc(id)}">Régler</button></div>
    ${c.goal ? `<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;font-size:14px"><span>Objectif net : ${A.money(c.goal)}</span><span class="lbl" style="font-family:var(--mono)">${A.pct(mcur.net / c.goal, false)}</span></div><div class="meter"><i style="width:${(goalPct * 100).toFixed(1)}%"></i></div></div>` : '<p class="lbl">Fixe un objectif net par mois et tes limites de risque avec « Régler »</p>'}
    ${limits ? `<div class="list">${limits}</div>` : ''}
    <div style="display:flex;flex-direction:column;gap:8px">${rev ? `<p style="margin:0;font-weight:500">Revue de ${esc(A.monthLong(S.month))}</p>
      ${rev.good ? `<div><p class="lbl">Ce qui a marché</p><div class="note">${esc(rev.good)}</div></div>` : ''}${rev.fix ? `<div><p class="lbl">À améliorer</p><div class="note">${esc(rev.fix)}</div></div>` : ''}${rev.next ? `<div><p class="lbl">Décisions pour le mois suivant</p><div class="note">${esc(rev.next)}</div></div>` : ''}
      <button class="btn sm" type="button" data-act="tb-review" data-id="${esc(id)}" style="align-self:flex-start">Modifier la revue</button>`
      : `<button class="btn" type="button" data-act="tb-review" data-id="${esc(id)}" style="align-self:flex-start">Faire la revue de ${esc(A.monthLong(S.month))}</button>`}</div></section>`;

  const lim = S.ui.limit || 30;
  const sorted = ops.slice().sort((x, y) => (y.date || '').localeCompare(x.date || '') || (y.created || '').localeCompare(x.created || ''));
  const ledger = `<section class="card"><div class="head"><h2 class="h">Toutes les saisies</h2><span class="lbl">${sorted.length} au total</span></div>
    ${sorted.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Type</th><th>Compte</th><th>Libellé</th><th class="n">Montant</th><th></th></tr></thead><tbody>${sorted.slice(0, lim).map((o) => {
      const t = typeOf(o), v = signed(o);
      return `<tr><td>${esc(A.dayLabel(o.date))}</td><td>${esc(t === 'charge' ? (CH[o.ccat] || 'Charge') : TL[t] || '')}</td><td>${esc(acctName(o.acct)) || '<span class="lbl">—</span>'}</td><td>${esc(o.label || '')}</td>
        <td class="n ${t === 'time' ? '' : t === 'dep' || t === 'wd' ? '' : A.cls(v)}">${t === 'time' ? A.hours(o.hours) : A.money(v, t !== 'dep' && t !== 'wd')}</td>
        <td class="n"><button class="btn ghost sm" type="button" data-act="tb-edit" data-id="${esc(o.id)}">Modifier</button><button class="btn ghost sm" type="button" data-act="op-del" data-id="${esc(o.id)}">Supprimer</button></td></tr>`; }).join('')}</tbody></table></div>
    ${sorted.length > lim ? '<button class="btn" type="button" data-act="more" style="align-self:flex-start">Voir plus</button>' : ''}` : '<p class="lbl">Résultats des comptes, payouts, charges, dépôts et retraits : tout ce qui entre et sort du business</p>'}</section>`;

  return `${A.status()}
  ${A.hero({ back: ['business', 'Business'], title: esc(b.name), sw: A.bizSw(id), sub: 'Trading · ' + esc(st[0]), nav: perSw + (per === 'y' ? yNav : A.monthNav('')),
    ...(per === 'y' ? {
      label: 'Net de ' + esc(Y) + ', après charges et impôts', value: A.money(cur.net, true), vcls: A.cls(cur.net),
      chip: yGoal && yGoal.target > 0 ? `${A.pct(cur.net / yGoal.target, false)} de l’objectif de ${A.money(yGoal.target)}` : (!ops.length ? '' : yPrev.gross || yPrev.charges ? `${A.money(cur.net - yPrev.net, true)} vs ${+Y - 1}${isCurY ? ' à la même date' : ''}` : `Rien de noté en ${+Y - 1}`),
      ccls: yGoal && yGoal.target > 0 ? (cur.net >= yGoal.target ? 'pos' : cur.net < 0 ? 'neg' : '') : (yPrev.gross || yPrev.charges ? A.cls(cur.net - yPrev.net) : '') } : {
      label: 'Net de ' + esc(A.monthName(S.month)) + ', après charges et impôts', value: A.money(cur.net, true), vcls: A.cls(cur.net),
      chip: c.goal ? `${A.pct(cur.net / c.goal, false)} de l’objectif de ${A.money(c.goal)}` : (ops.length ? `${A.money(cur.net - prevNet, true)} vs ${esc(A.monthName(A.monthAdd(S.month, -1)))}` : ''),
      ccls: c.goal ? (cur.net >= c.goal ? 'pos' : cur.net < 0 ? 'neg' : '') : A.cls(cur.net - prevNet) }),
    acts: ['<button class="btn pri" type="button" data-act="tb-new">+ Saisie</button>', '<button class="btn" type="button" data-act="tb-charge">+ Charge</button>'],
    more: [['tb-acc-new', '+ Compte'], ['tb-review', 'Bilan du mois', id], ['act-new', '+ Action'], '-', ['tb-cfg', 'Impôts, objectif et risque', id], ['biz-edit', 'Renommer ou changer le statut', id], ['goto', 'Gérer ce business', 'gerer']] })}
  ${archived ? `<p class="banner">Ce business est archivé : il n’apparaît plus dans les filtres, mais ses chiffres restent. <button class="btn sm" type="button" data-act="biz-archive" data-id="${esc(id)}" style="margin-left:8px">Réactiver</button></p>` : ''}
  ${kpis}
  <div class="row">${statement}${chart}</div>
  ${accounts}
  <div class="row">${charges}${plan}</div>
  <div class="row">${A.bizActions(id)}${A.bizNotes(id, 'Process et règles', 'Ta routine, tes règles de risque, ce qui doit rester vrai quoi qu’il arrive')}</div>
  ${A.recurCard ? A.recurCard(id) : ''}
  ${ledger}
  <section class="card" id="gerer" tabindex="-1"><div><h2 class="h">Gérer ce business</h2><p class="lbl">Créé le ${esc(A.dayLabel((b.created || '').slice(0, 10)))} · ${ops.length} saisie${ops.length > 1 ? 's' : ''} · ${list.length} compte${list.length > 1 ? 's' : ''}</p></div>
    <div class="bar"><button class="btn" type="button" data-act="biz-edit" data-id="${esc(id)}">Renommer, statut ou modèle</button><button class="btn" type="button" data-act="tb-cfg" data-id="${esc(id)}">Impôts, objectif et limites</button><button class="btn" type="button" data-act="biz-archive" data-id="${esc(id)}">${archived ? 'Réactiver' : 'Archiver'}</button><button class="btn ghost" type="button" data-act="biz-del" data-id="${esc(id)}" style="color:var(--loss)">Supprimer</button></div></section>`;
};

/* ---------- formulaires ---------- */
const bizNow = () => { const h = location.hash.replace(/^#biz-/, ''); return A.get('biz', h); };
A.changes.ttype = (el, f) => {
  const t = f.querySelector('[name=ttype]').value;
  f.querySelector('#trAmt').hidden = t === 'time'; f.querySelector('#trH').hidden = t !== 'time';
  f.querySelector('#trCat').hidden = t !== 'charge'; f.querySelector('#trAcc').hidden = t === 'time';
  f.querySelector('#trAmtL').textContent = t === 'pnl' || t === 'ppnl' ? 'Montant (€), négatif pour une perte' : 'Montant (€)';
};
function formEntry(op, type) {
  const b = op ? A.get('biz', op.biz) : bizNow(); if (!b) return;
  const list = accts(b.id);
  const o = op || { date: A.TODAY };
  const t0 = op ? typeOf(op) : type || 'pnl';
  const amt0 = op ? (t0 === 'pnl' || t0 === 'ppnl' ? signed(op) : op.amount) : '';
  A.open(op ? 'Modifier la saisie' : 'Nouvelle saisie', `
  <div class="two">${A.field('Type', `<select name="ttype" data-on="ttype">${A.options(TYPES.concat(t0 === 'in' ? [['in', 'Autre entrée']] : []), t0)}</select>`)}${A.field('Date', `<input type="date" name="date" value="${esc(o.date)}" required>`)}</div>
  ${A.field('Compte', `<select name="acct"><option value="">Aucun</option>${A.options(list.map((a) => [a.id, a.name + (a.type === 'prop' ? ' · prop firm' : ' · perso')]), o.acct || (list.length === 1 ? list[0].id : ''))}</select>`, ' id="trAcc"')}
  ${A.field('<span id="trAmtL">Montant (€)</span>', `<input name="amount" inputmode="decimal" value="${esc(amt0 === '' ? '' : A.dec(amt0))}" placeholder="0,00">`, ' id="trAmt"')}
  ${A.field('Durée (heures)', `<input name="hours" inputmode="decimal" value="${esc(A.dec(o.hours))}" placeholder="Ex. 2">`, ' id="trH"')}
  ${A.field('Catégorie', `<select name="ccat">${A.options(CHARGES, o.ccat || 'abonnement')}</select>`, ' id="trCat"')}
  ${A.field('Libellé', `<input name="label" value="${esc(o.label || '')}" placeholder="Facultatif, ex. TradingView, payout novembre" maxlength="120">`)}
  ${A.recurFields ? A.recurFields(op) : ''}`, (f) => {
    if (!f.date) return 'Choisis une date.';
    const t = f.ttype, acc = f.acct ? A.get('accounts', f.acct) : null;
    const data = { biz: b.id, date: f.date, label: f.label.trim(), acct: f.acct || '', created: o.created || A.now() };
    if (t === 'time') { const h = A.num(f.hours); if (!(h > 0)) return 'Indique une durée en heures.'; Object.assign(data, { kind: 'time', hours: Math.round(h * 100) / 100, acct: '' }); }
    else {
      const v = A.num(f.amount); if (!isFinite(v) || v === 0) return 'Indique un montant.';
      const r = Math.round(v * 100) / 100;
      if ((t === 'pnl' || t === 'dep' || t === 'wd') && (!acc || acc.type === 'prop')) return 'Choisis un de tes comptes perso.';
      if (t === 'ppnl' && (!acc || acc.type !== 'prop')) return 'Choisis un compte prop firm.';
      if (t !== 'pnl' && t !== 'ppnl' && r < 0) return 'Indique un montant positif.';
      if (t === 'pnl') Object.assign(data, { kind: r >= 0 ? 'in' : 'out', cat: 'pnl', amount: Math.abs(r) });
      else if (t === 'ppnl') Object.assign(data, { kind: 'ppnl', amount: r });
      else if (t === 'payout') Object.assign(data, { kind: 'in', cat: 'payout', amount: r });
      else if (t === 'charge') Object.assign(data, { kind: 'out', cat: 'charge', ccat: f.ccat, amount: r });
      else if (t === 'in') Object.assign(data, { kind: 'in', amount: r });
      else Object.assign(data, { kind: t, amount: r });
    }
    if (A.recurApply) { const e = A.recurApply(f, data, op); if (e) return e; }
    A.put('ops', op ? op.id : A.uid(), data);
    if (!op) A.toast('Saisie ajoutée');
  }, op ? 'Enregistrer' : 'Ajouter');
  A.changes.ttype(null, document.getElementById('dlgForm'));
}
A.changes.atype = (el, f) => { const p = f.querySelector('input[name=atype]:checked')?.value === 'prop'; f.querySelector('#acSize').hidden = !p; f.querySelector('#acSP').hidden = !p; f.querySelector('#acSA').hidden = p; };
function formAccount(a) {
  const b = a ? A.get('biz', a.biz) : bizNow(); if (!b) return;
  const v = a || { type: 'perso', status: 'actif' };
  A.open(a ? 'Modifier le compte' : 'Nouveau compte', `
  ${A.radios('atype', [['perso', 'Capital perso'], ['prop', 'Prop firm']], v.type)}
  <div class="two">${A.field('Nom du compte', `<input name="name" value="${esc(v.name || '')}" placeholder="Ex. IBKR, FTMO 100k" maxlength="60" required>`)}${A.field('Courtier ou prop firm', `<input name="firm" value="${esc(v.firm || '')}" placeholder="Facultatif" maxlength="60">`)}</div>
  ${A.field('Taille du compte (€)', `<input name="size" inputmode="decimal" value="${esc(A.dec(v.size))}" placeholder="Ex. 100 000">`, ' id="acSize"')}
  ${A.field('Statut', `<select name="pstat">${A.options(PSTAT, v.type === 'prop' ? v.status : 'challenge1')}</select>`, ' id="acSP"')}
  ${A.field('Statut', `<select name="astat">${A.options(ASTAT, v.type !== 'prop' ? v.status : 'actif')}</select>`, ' id="acSA"')}
  <p class="lbl">Le capital perso se calcule avec tes dépôts, retraits et résultats. Le prix d’un challenge se note en charge</p>`, (f) => {
    const name = f.name.trim(); if (!name) return 'Donne un nom au compte.';
    const prop = f.atype === 'prop', size = A.num(f.size);
    if (prop && !(size > 0)) return 'Indique la taille du compte prop firm.';
    A.put('accounts', a ? a.id : A.uid(), { biz: b.id, name, firm: f.firm.trim(), type: prop ? 'prop' : 'perso', size: prop ? size : 0, status: prop ? f.pstat : f.astat, created: (a && a.created) || A.now() });
    if (!a) A.toast('Compte ajouté');
  }, a ? 'Enregistrer' : 'Ajouter');
  A.changes.atype(null, document.getElementById('dlgForm'));
}
function formDelAccount(a) {
  const n = S.ops.filter((o) => o.acct === a.id).length;
  A.open('Supprimer le compte « ' + esc(a.name) + ' » ?', `<p style="margin:0">${n ? n + ' saisie' + (n > 1 ? 's restent' : ' reste') + ' dans le business, sans compte. ' : ''}C’est définitif.</p><p class="lbl">Pour le garder dans l’historique, passe-le plutôt en « Clôturé »</p>`, () => {
    A.remove('accounts', a.id, 'Compte supprimé');
  }, 'Supprimer', true);
}
function formCfg(b) {
  const c = cfg(b);
  A.open('Impôts, objectif et limites', `
  ${A.field('Part des gains à mettre de côté pour les impôts (%)', `<input name="tax" inputmode="decimal" value="${esc(A.dec(c.tax))}" placeholder="Ex. 30">`)}
  ${A.field('Objectif net par mois (€)', `<input name="goal" inputmode="decimal" value="${esc(c.goal ? A.dec(c.goal) : '')}" placeholder="Facultatif">`)}
  <div class="two">${A.field('Perte max par jour (€)', `<input name="day" inputmode="decimal" value="${esc(c.day ? A.dec(c.day) : '')}" placeholder="Facultatif">`)}${A.field('Perte max sur le mois (€)', `<input name="month" inputmode="decimal" value="${esc(c.month ? A.dec(c.month) : '')}" placeholder="Facultatif">`)}</div>
  ${A.field('Risque max par trade (% du compte)', `<input name="trade" inputmode="decimal" value="${esc(c.trade ? A.dec(c.trade) : '')}" placeholder="Facultatif, ex. 1">`)}
  <p class="lbl">Le taux est le tien : l’appli ne connaît pas ta situation fiscale. Vérifie-le avec un comptable</p>`, (f) => {
    const n = (x) => { const v = A.num(x); return isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 0; };
    const tax = A.num(f.tax); if (!isFinite(tax) || tax < 0 || tax > 100) return 'Indique un taux entre 0 et 100 %.';
    A.patch('biz', b.id, { tax: Math.round(tax * 100) / 100, goal: n(f.goal), riskDay: n(f.day), riskMonth: n(f.month), riskTrade: n(f.trade) });
    A.toast('Réglages enregistrés');
  }, 'Enregistrer');
}
function formReview(b) {
  const id = b.id + '_' + S.month, r = A.get('reviews', id) || {};
  A.open('Revue de ' + esc(A.monthLong(S.month)), `
  ${A.field('Ce qui a marché', `<textarea name="good" maxlength="2000">${esc(r.good || '')}</textarea>`)}
  ${A.field('À améliorer', `<textarea name="fix" maxlength="2000">${esc(r.fix || '')}</textarea>`)}
  ${A.field('Décisions pour le mois suivant', `<textarea name="next" maxlength="2000">${esc(r.next || '')}</textarea>`)}`, (f) => {
    if (!f.good.trim() && !f.fix.trim() && !f.next.trim()) return 'Remplis au moins un des trois champs.';
    A.put('reviews', id, { biz: b.id, month: S.month, good: f.good.trim(), fix: f.fix.trim(), next: f.next.trim(), created: r.created || A.now() });
    A.toast('Revue enregistrée');
  }, 'Enregistrer');
}
Object.assign(A.acts, {
  'tb-year': (el) => { const t = A.monthAdd(S.month, 12 * +el.dataset.d), now = A.TODAY.slice(0, 7); S.month = t > now ? now : t; A.render(); },
  'tb-new': () => formEntry(), 'tb-charge': () => formEntry(null, 'charge'),
  'tb-edit': (el, id) => A.get('ops', id) && formEntry(A.get('ops', id)),
  'tb-acc-new': () => formAccount(), 'tb-acc-edit': (el, id) => A.get('accounts', id) && formAccount(A.get('accounts', id)),
  'tb-acc-del': (el, id) => A.get('accounts', id) && formDelAccount(A.get('accounts', id)),
  'tb-cfg': (el, id) => A.get('biz', id) && formCfg(A.get('biz', id)),
  'tb-review': (el, id) => A.get('biz', id) && formReview(A.get('biz', id))
});
})();
