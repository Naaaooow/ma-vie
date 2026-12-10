/* Ma vie — module Dépenses (hors vie courante) */
(() => {
const A = window.App, S = A.S, esc = A.esc;
const DEFAULT_CATS = ['Matériel', 'Voyages', 'Formation', 'Loisirs', 'Santé', 'Cadeaux', 'Maison', 'Autres'];
const inMonth = (m) => S.expenses.filter((e) => (e.date || '').slice(0, 7) === m);
A.spentMonth = (m) => A.sum(inMonth(m), (e) => e.amount || 0);
const cats = () => [...new Set(S.expenses.map((e) => e.cat).filter(Boolean).concat(DEFAULT_CATS))];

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
  const rows = cur.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created || '').localeCompare(a.created || '')).map((e) => `<tr><td>${esc(A.dayLabel(e.date))}</td><td style="font-weight:600">${esc(e.label || '—')}</td><td><span class="pill">${esc(e.cat || 'Autres')}</span></td><td class="n" style="font-weight:600">${A.money(e.amount)}</td><td style="color:var(--ink2)">${esc(e.note || '')}</td><td class="n"><button class="btn ghost sm" type="button" data-act="exp-edit" data-id="${esc(e.id)}">Modifier</button><button class="btn ghost sm" type="button" data-act="exp-del" data-id="${esc(e.id)}">Supprimer</button></td></tr>`).join('');
  const hero = A.hero({ title: 'Dépenses', sub: 'Hors vie courante', nav: A.monthNav(''), label: 'Dépensé en ' + esc(A.monthName(S.month)), value: A.money(curSum),
    chip: prev || curSum ? (curSum >= prev ? '+' : '−') + A.money(Math.abs(curSum - prev)) + ' vs ' + esc(A.monthName(A.monthAdd(S.month, -1))) : '', ccls: curSum > prev ? 'neg' : curSum < prev ? 'pos' : '', acts: [addBtn] });
  return `${A.status()}${hero}
  <div class="kpis">
    ${A.kpi('Sur 12 mois', A.money(y12), A.monthShort(months[0]) + ' à ' + A.monthShort(months[11]))}
    ${A.kpi('Moyenne par mois', A.money(y12 / 12), 'Sur 12 mois')}
    ${A.kpi('Plus gros achat', big ? A.money(big.amount) : '—', big ? esc(big.label || big.cat || '') : 'Sur 12 mois')}
  </div>
  <div class="row">
    <section class="card" style="flex:2 1 440px"><div><h2 class="h">Dépenses par mois</h2><p class="lbl" style="margin-top:4px">12 derniers mois, en €</p></div>
      ${A.bars(per.map((x) => ({ label: A.monthShort(x.m), v: x.v, cur: x.m === S.month, title: A.monthLong(x.m) + ' : ' + A.money(x.v) })), { cls: 'spend', aria: 'Dépenses des 12 derniers mois' })}</section>
    <section class="card" style="flex:1 1 300px"><div><h2 class="h">Par catégorie</h2><p class="lbl" style="margin-top:4px">Sur 12 mois</p></div>
      ${catRows.length ? catRows.map(([c, v]) => `<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:14px"><span style="font-weight:600">${esc(c)}</span><span class="lbl" style="font-size:14px">${A.money(v)} · ${A.pct(v / (y12 || 1), false)}</span></div><div class="meter"><i style="width:${(v / catMax * 100).toFixed(1)}%;background:var(--muted2)"></i></div></div>`).join('') : '<p class="lbl">Aucune dépense sur 12 mois</p>'}
      <p class="lbl" style="margin-top:auto">Catégories libres : tu les crées en tapant un nouveau nom</p></section>
  </div>
  <section class="card"><div class="head"><h2 class="h">Dépenses de ${esc(A.monthLong(S.month).toLowerCase())}</h2><span class="lbl">${cur.length} dépense${cur.length > 1 ? 's' : ''}</span></div>
    ${cur.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Libellé</th><th>Catégorie</th><th class="n">Montant</th><th>Note</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="lbl">Aucune dépense ce mois-ci</p>'}</section>`;
};

function formExp(e) {
  const v = e || { date: A.TODAY, cat: '' };
  A.open(e ? 'Modifier la dépense' : 'Nouvelle dépense', `
  ${A.field('Libellé', `<input name="label" value="${esc(v.label || '')}" placeholder="Ex. Ordinateur portable" maxlength="120" required>`)}
  <div class="two">${A.field('Montant (€)', `<input name="amount" inputmode="decimal" value="${esc(A.dec(v.amount))}" placeholder="0,00">`)}${A.field('Date', `<input type="date" name="date" value="${esc(v.date)}">`)}</div>
  ${A.field('Catégorie', `<input name="cat" list="catList" value="${esc(v.cat || '')}" placeholder="Ex. Matériel" maxlength="40"><datalist id="catList">${cats().map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`)}
  ${A.field('Note', `<input name="note" value="${esc(v.note || '')}" placeholder="Facultatif" maxlength="300">`)}`, (f) => {
    const amount = A.num(f.amount); if (!(amount > 0)) return 'Indique un montant positif.';
    if (!f.date) return 'Choisis une date.';
    A.put('expenses', e ? e.id : A.uid(), { label: f.label.trim(), amount: Math.round(amount * 100) / 100, date: f.date, cat: f.cat.trim() || 'Autres', note: f.note.trim(), created: (e && e.created) || A.now() });
    if (!e) A.toast(f.date.slice(0, 7) === S.month ? 'Dépense ajoutée' : 'Dépense ajoutée en ' + A.monthLong(f.date.slice(0, 7)).toLowerCase());
  }, e ? 'Enregistrer' : 'Ajouter');
}
Object.assign(A.acts, {
  'exp-new': () => formExp(),
  'exp-edit': (el, id) => A.get('expenses', id) && formExp(A.get('expenses', id)),
  'exp-del': (el, id) => A.remove('expenses', id, 'Dépense supprimée')
});
})();
