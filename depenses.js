/* Ma vie — module Dépenses (hors vie courante) */
(() => {
const A = window.App, S = A.S, esc = A.esc;
const DEFAULT_CATS = ['Matériel', 'Voyages', 'Formation', 'Loisirs', 'Santé', 'Cadeaux', 'Maison', 'Autres'];
const inMonth = (m) => S.expenses.filter((e) => (e.date || '').slice(0, 7) === m);
A.spentMonth = (m) => A.sum(inMonth(m), (e) => e.amount || 0);
const cats = () => [...new Set(S.expenses.map((e) => e.cat).filter(Boolean).concat(S.recur.map((r) => r.cat).filter(Boolean), Object.keys(budgets()), DEFAULT_CATS))];

/* dépenses qui reviennent chaque mois : on les note une fois, l'appli ajoute la ligne du mois toute seule le bon jour.
   L'identifiant de chaque ligne (modèle + mois) est fixe : deux appareils ouverts en même temps ne créent pas de doublon. */
const lastDay = (m) => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
const recDate = (r, m) => m + '-' + A.pad(Math.min(r.day || 1, lastDay(m)));
const recOn = (r) => !r.end;
A.runRecurring = (quiet) => {
  if (S.readOnly || !S.recur.length) return 0;
  const curM = A.TODAY.slice(0, 7); let n = 0;
  S.recur.forEach((r) => {
    if (!r.start || !(r.amount > 0) || !recOn(r)) return;
    let m = r.last ? A.monthAdd(r.last, 1) : r.start, last = r.last || null;
    while (m <= curM) {
      const d = recDate(r, m); if (d > A.TODAY) break;
      const id = r.id + '-' + m;
      if (!A.get('expenses', id)) { A.put('expenses', id, { label: r.label, amount: r.amount, date: d, cat: r.cat || 'Autres', note: r.note || '', recur: r.id, created: A.now() }); n++; }
      last = m; m = A.monthAdd(m, 1);
    }
    if (last && last !== r.last) A.patch('recur', r.id, { last });
  });
  if (n && !quiet) A.toast(n === 1 ? '1 dépense mensuelle ajoutée' : n + ' dépenses mensuelles ajoutées');
  return n;
};
const dayTxt = (d) => d === 1 ? 'le 1er du mois' : 'le ' + d + ' du mois';

/* budgets : un montant par catégorie et par mois, gardé dans les réglages */
const budgets = () => A.setting('budgets').cats || {};
function budgetCard(m) {
  const b = budgets(), list = Object.entries(b).filter(([, v]) => v > 0);
  if (!list.length) return '';
  const spent = {}; inMonth(m).forEach((e) => (spent[e.cat || 'Autres'] = (spent[e.cat || 'Autres'] || 0) + (e.amount || 0)));
  const rows = list.map(([c, max]) => ({ c, max, v: spent[c] || 0 })).sort((a, b) => b.v / b.max - a.v / a.max || a.c.localeCompare(b.c));
  const tot = A.sum(rows, (x) => x.v), totMax = A.sum(rows, (x) => x.max);
  const line = (x) => {
    const r = x.v / x.max, st = r > 1 ? 'over' : r >= 0.85 ? 'warn' : '';
    const left = x.max - x.v, txt = r > 1 ? 'dépassé de ' + A.money(-left) : left < 0.005 ? 'budget atteint' : 'reste ' + A.money(left);
    return `<li class="bud ${st}"><div class="bud-t"><span class="bud-c">${esc(x.c)}</span><span class="bud-n"><b>${A.money(x.v)}</b> / ${A.money(x.max)}</span></div>
      <div class="bud-bar"><i style="width:${Math.min(100, r * 100).toFixed(1)}%"></i></div><span class="bud-l">${txt}</span></li>`;
  };
  return `<section class="card bud-card"><div class="head"><div><h2 class="h">Budgets de ${esc(A.monthName(m))}</h2><p class="lbl" style="margin-top:4px">${A.money(tot)} dépensés sur ${A.money(totMax)} prévus</p></div>
    <button class="btn sm" type="button" data-act="exp-budgets">Modifier</button></div><ul class="buds">${rows.map(line).join('')}</ul></section>`;
}
function recurCard() {
  if (!S.recur.length) return '';
  const list = S.recur.slice().sort((a, b) => (recOn(b) - recOn(a)) || (a.day || 1) - (b.day || 1) || (a.label || '').localeCompare(b.label || ''));
  const tot = A.sum(list.filter(recOn), (r) => r.amount || 0);
  return `<section class="card"><div class="head"><div><h2 class="h">Chaque mois</h2><p class="lbl" style="margin-top:4px">${A.money(tot)} par mois, ajoutés tout seuls le bon jour</p></div>
    <button class="btn sm" type="button" data-act="exp-rec-new">+ Ajouter</button></div>
    <div class="list">${list.map((r) => `<div class="item rec${recOn(r) ? '' : ' off'}"><span class="grow"><b>${esc(r.label || '—')}</b><span class="lbl">${esc(r.cat || 'Autres')} · ${recOn(r) ? dayTxt(r.day || 1) : 'arrêtée'}</span></span>
      <span class="rec-a">${A.money(r.amount || 0)}</span>
      <details class="more"><summary class="btn sm" aria-label="Actions pour ${esc(r.label || '')}">•••</summary>${A.menu([['exp-rec-edit', 'Modifier', r.id], recOn(r) ? ['exp-rec-stop', 'Arrêter', r.id] : ['exp-rec-go', 'Reprendre', r.id], '-', ['exp-rec-del', 'Supprimer', r.id]])}</details></div>`).join('')}</div></section>`;
}

A.views.depenses = () => {
  const addBtn = '<button class="btn pri" type="button" data-act="exp-new">+ Dépense</button>', head = A.hero({ title: 'Dépenses', acts: [addBtn] });
  if (!S.expenses.length) return `${A.status()}${head}<div class="empty"><h2 class="h">Note ta première dépense</h2><p style="margin:0;max-width:460px">Tes achats et dépenses en dehors du quotidien : matériel, voyages, formations… Les courses et le loyer ne sont pas suivis ici.</p><button class="btn pri" type="button" data-act="exp-new">+ Dépense</button></div>`;
  const months = []; for (let k = -11; k <= 0; k++) months.push(A.monthAdd(S.month, k));
  const per = months.map((m) => ({ m, v: A.spentMonth(m) }));
  const y12 = A.sum(per, (x) => x.v);
  const inYear = S.expenses.filter((e) => months.includes((e.date || '').slice(0, 7)));
  const big = inYear.slice().sort((a, b) => (b.amount || 0) - (a.amount || 0))[0];
  const cur = inMonth(S.month), curSum = A.sum(cur, (e) => e.amount || 0);
  const prev = A.spentMonth(A.monthAdd(S.month, -1));
  const byCat = {}; inYear.forEach((e) => (byCat[e.cat || 'Autres'] = (byCat[e.cat || 'Autres'] || 0) + (e.amount || 0)));
  const catRows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const catMax = catRows[0]?.[1] || 1;
  const rows = cur.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created || '').localeCompare(a.created || '')).map((e) => `<tr><td>${esc(A.dayLabel(e.date))}</td><td style="font-weight:600">${esc(e.label || '—')}${e.recur ? '<small class="rec-tag">chaque mois</small>' : ''}</td><td><span class="pill">${esc(e.cat || 'Autres')}</span></td><td class="n" style="font-weight:600">${A.money(e.amount)}</td><td style="color:var(--ink2)">${esc(e.note || '')}</td><td class="n"><button class="btn ghost sm" type="button" data-act="exp-edit" data-id="${esc(e.id)}">Modifier</button><button class="btn ghost sm" type="button" data-act="exp-del" data-id="${esc(e.id)}">Supprimer</button></td></tr>`).join('');
  const hero = A.hero({ title: 'Dépenses', sub: 'Hors vie courante', nav: A.monthNav(''), label: 'Dépensé en ' + esc(A.monthName(S.month)), value: A.money(curSum), more: [['exp-rec-new', '+ Dépense mensuelle'], ['exp-budgets', 'Budgets par catégorie']],
    chip: prev || curSum ? (curSum >= prev ? '+' : '−') + A.money(Math.abs(curSum - prev)) + ' vs ' + esc(A.monthName(A.monthAdd(S.month, -1))) : '', ccls: curSum > prev ? 'neg' : curSum < prev ? 'pos' : '', acts: [addBtn] });
  return `${A.status()}${hero}
  <div class="kpis">
    ${A.kpi('Sur 12 mois', A.money(y12), A.monthShort(months[0]) + ' à ' + A.monthShort(months[11]))}
    ${A.kpi('Moyenne par mois', A.money(y12 / 12), 'Sur 12 mois')}
    ${A.kpi('Plus gros achat', big ? A.money(big.amount) : '—', big ? esc(big.label || big.cat || '') : 'Sur 12 mois')}
  </div>
  ${budgetCard(S.month)}
  <div class="row">
    <section class="card" style="flex:2 1 440px"><div><h2 class="h">Dépenses par mois</h2><p class="lbl" style="margin-top:4px">12 derniers mois, en €</p></div>
      ${A.bars(per.map((x) => ({ label: A.monthShort(x.m), v: x.v, cur: x.m === S.month, title: A.monthLong(x.m) + ' : ' + A.money(x.v) })), { cls: 'spend', aria: 'Dépenses des 12 derniers mois' })}</section>
    <section class="card" style="flex:1 1 300px"><div><h2 class="h">Par catégorie</h2><p class="lbl" style="margin-top:4px">Sur 12 mois</p></div>
      ${catRows.length ? catRows.map(([c, v]) => `<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:14px"><span style="font-weight:600">${esc(c)}</span><span class="lbl" style="font-size:14px">${A.money(v)} · ${A.pct(v / (y12 || 1), false)}</span></div><div class="meter"><i style="width:${(v / catMax * 100).toFixed(1)}%;background:var(--muted2)"></i></div></div>`).join('') : '<p class="lbl">Aucune dépense sur 12 mois</p>'}
      <p class="lbl" style="margin-top:auto">Catégories libres : tu les crées en tapant un nouveau nom</p>${Object.keys(budgets()).length ? '' : '<button class="btn sm" type="button" data-act="exp-budgets" style="align-self:flex-start">Fixer un budget par catégorie</button>'}</section>
  </div>
  <section class="card"><div class="head"><h2 class="h">Dépenses de ${esc(A.monthLong(S.month).toLowerCase())}</h2><span class="lbl">${cur.length} dépense${cur.length > 1 ? 's' : ''}</span></div>
    ${cur.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Libellé</th><th>Catégorie</th><th class="n">Montant</th><th>Note</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="lbl">Aucune dépense ce mois-ci</p>'}</section>
  ${recurCard()}`;
};

function formExp(e, rec) {
  const v = e || { date: A.TODAY, cat: '' }, src = e && e.recur ? A.get('recur', e.recur) : null;
  A.open(e ? 'Modifier la dépense' : rec ? 'Nouvelle dépense mensuelle' : 'Nouvelle dépense', `
  ${A.field('Libellé', `<input name="label" value="${esc(v.label || '')}" placeholder="${rec ? 'Ex. Abonnement logiciel' : 'Ex. Ordinateur portable'}" maxlength="120" required>`)}
  <div class="two">${A.field('Montant (€)', `<input name="amount" inputmode="decimal" value="${esc(A.dec(v.amount))}" placeholder="0,00">`)}${A.field(rec ? 'Première fois le' : 'Date', `<input type="date" name="date" value="${esc(v.date)}">`)}</div>
  ${A.field('Catégorie', `<input name="cat" list="catList" value="${esc(v.cat || '')}" placeholder="Ex. Matériel" maxlength="40"><datalist id="catList">${cats().map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`)}
  ${A.field('Note', `<input name="note" value="${esc(v.note || '')}" placeholder="Facultatif" maxlength="300">`)}
  ${e ? (src ? `<p class="lbl" style="margin:0">Elle vient de ta dépense mensuelle « ${esc(src.label || '')} » : la modifier ici ne change que ce mois-ci.</p>` : '')
    : `<label class="chk"><input type="checkbox" name="rec"${rec ? ' checked' : ''}><span>Revient chaque mois<small>L’appli l’ajoutera toute seule, le même jour chaque mois</small></span></label>`}`, (f) => {
    const amount = A.num(f.amount); if (!(amount > 0)) return 'Indique un montant positif.';
    if (!f.date) return 'Choisis une date.';
    const row = { label: f.label.trim(), amount: Math.round(amount * 100) / 100, cat: f.cat.trim() || 'Autres', note: f.note.trim() };
    if (!e && f.rec) {
      const id = A.uid();
      A.put('recur', id, { ...row, day: +f.date.slice(8, 10), start: f.date.slice(0, 7), created: A.now() }).then(() => {
        const n = A.runRecurring(true);
        A.toast(n ? 'Ajoutée, et elle reviendra chaque mois' : 'Elle sera ajoutée le ' + A.dayLabel(f.date) + ', puis chaque mois');
      });
      return;
    }
    A.put('expenses', e ? e.id : A.uid(), { ...(e ? A.strip(e) : {}), ...row, date: f.date, created: (e && e.created) || A.now() });
    if (!e) A.toast(f.date.slice(0, 7) === S.month ? 'Dépense ajoutée' : 'Dépense ajoutée en ' + A.monthLong(f.date.slice(0, 7)).toLowerCase());
  }, e ? 'Enregistrer' : 'Ajouter');
}
function formRec(r) {
  A.open('Modifier la dépense mensuelle', `
  ${A.field('Libellé', `<input name="label" value="${esc(r.label || '')}" maxlength="120" required>`)}
  <div class="two">${A.field('Montant (€)', `<input name="amount" inputmode="decimal" value="${esc(A.dec(r.amount))}">`)}${A.field('Jour du mois', `<input name="day" type="number" inputmode="numeric" min="1" max="31" value="${esc(r.day || 1)}">`)}</div>
  ${A.field('Catégorie', `<input name="cat" list="catList" value="${esc(r.cat || '')}" maxlength="40"><datalist id="catList">${cats().map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`)}
  ${A.field('Note', `<input name="note" value="${esc(r.note || '')}" placeholder="Facultatif" maxlength="300">`)}
  <p class="lbl" style="margin:0">Les mois déjà ajoutés ne changent pas : ça vaut pour les prochains.</p>`, (f) => {
    const amount = A.num(f.amount), day = Math.round(A.num(f.day));
    if (!(amount > 0)) return 'Indique un montant positif.';
    if (!(day >= 1 && day <= 31)) return 'Le jour doit être entre 1 et 31.';
    A.put('recur', r.id, { ...A.strip(r), label: f.label.trim(), amount: Math.round(amount * 100) / 100, day, cat: f.cat.trim() || 'Autres', note: f.note.trim() }).then(() => A.runRecurring());
  }, 'Enregistrer');
}
function formBudgets() {
  const b = budgets(), list = [...new Set(Object.keys(b).concat(cats()))].sort((x, y) => (b[y] > 0) - (b[x] > 0) || x.localeCompare(y));
  A.open('Budgets par catégorie', `<p class="lbl" style="margin:0">Un montant par mois. Laisse vide pour ne pas suivre une catégorie.</p>
    <div class="bud-form">${list.map((c, i) => `<label class="bud-f"><span>${esc(c)}</span><input name="b${i}" inputmode="decimal" placeholder="—" value="${b[c] > 0 ? esc(A.dec(b[c])) : ''}" aria-label="Budget ${esc(c)}"><em>€</em></label>`).join('')}</div>`, (f) => {
    const out = {};
    for (let i = 0; i < list.length; i++) { const raw = String(f['b' + i] || '').trim(); if (!raw) continue; const v = A.num(raw); if (!(v > 0)) return 'Le budget de « ' + list[i] + ' » doit être un montant positif.'; out[list[i]] = Math.round(v * 100) / 100; }
    A.put('settings', 'budgets', { cats: out });
    A.toast(Object.keys(out).length ? 'Budgets enregistrés' : 'Budgets retirés');
  }, 'Enregistrer');
}
Object.assign(A.acts, {
  'exp-new': () => formExp(),
  'exp-edit': (el, id) => A.get('expenses', id) && formExp(A.get('expenses', id)),
  'exp-del': (el, id) => A.remove('expenses', id, 'Dépense supprimée'),
  'exp-rec-new': () => formExp(null, true),
  'exp-rec-edit': (el, id) => A.get('recur', id) && formRec(A.get('recur', id)),
  'exp-rec-stop': (el, id) => { A.patch('recur', id, { end: A.TODAY.slice(0, 7) }); A.toast('Elle ne sera plus ajoutée', () => A.patch('recur', id, { end: null })); },
  'exp-rec-go': (el, id) => { const r = A.get('recur', id); if (!r) return; const prevM = A.monthAdd(A.TODAY.slice(0, 7), -1); A.patch('recur', id, { end: null, last: r.last && r.last > prevM ? r.last : prevM }).then(() => A.runRecurring()); A.toast('Elle reviendra chaque mois'); },
  'exp-rec-del': (el, id) => A.remove('recur', id, 'Dépense mensuelle supprimée · les mois déjà ajoutés restent'),
  'exp-budgets': () => formBudgets()
});
})();
