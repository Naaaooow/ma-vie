/* Ma vie — module Vie perso : habitudes, sport, sommeil et énergie, objectifs */
(() => {
const A = window.App, S = A.S, esc = A.esc;
const BLOCKS = [['hab', 'Habitudes du jour'], ['sport', 'Sport'], ['sleep', 'Sommeil et énergie'], ['goals', 'Objectifs perso']];
const vis = () => Object.assign({ hab: true, sport: true, sleep: true, goals: true }, A.setting('perso').vis || {});
const day = (iso) => A.get('days', iso) || {};
const last7 = () => { const r = []; for (let k = 6; k >= 0; k--) r.push(A.addDays(A.TODAY, -k)); return r; };
const habits = () => S.habits.slice().sort((a, b) => (a.created || '').localeCompare(b.created || ''));
function streakOf(hid) { let d = day(A.TODAY).habits?.[hid] ? A.TODAY : A.addDays(A.TODAY, -1), n = 0; while (day(d).habits?.[hid]) { n++; d = A.addDays(d, -1); } return n; }
A.habitWeek = () => { const hs = habits(), ds = last7(); return { done: A.sum(hs, (h) => ds.filter((d) => day(d).habits?.[h.id]).length), total: hs.length * 7 }; };
const wd = (iso) => new Date(iso + 'T00:00').toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
const CHECK = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.5l2.5 2.5L11 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

A.views['vie-perso'] = () => {
  const v = vis(), ds = last7(), hs = habits(), custom = A.ui('custom', '0') === '1';
  const hw = A.habitWeek();
  const ws = A.weekStart(A.TODAY), sportW = S.sport.filter((x) => x.date >= ws && x.date <= A.TODAY);
  const notes = ds.map((d) => day(d)).filter((x) => x.sleep), sleepAvg = notes.length ? A.sum(notes, (x) => x.sleep) / notes.length : null;
  const goals = S.goals.slice().sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const openGoals = goals.filter((g) => !(g.steps || []).length || (g.steps || []).some((s) => !s.done));
  const head = A.head('', 'Vie perso', `<button class="btn" type="button" data-act="ui" data-k="custom" data-v="${custom ? '0' : '1'}" aria-expanded="${custom}">Personnaliser</button><button class="btn" type="button" data-act="day-note">Noter ma journée</button><button class="btn pri" type="button" data-act="hab-new">+ Habitude</button>`);
  const panel = custom ? `<section class="card accent"><div><h2 class="h">Ce que tu suis</h2><p class="lbl" style="margin-top:4px">Active ou retire chaque bloc. D’autres pourront s’ajouter plus tard : humeur, journal, lecture, alimentation…</p></div>
    <div class="two">${BLOCKS.map(([k, l]) => `<label style="display:flex;gap:10px;align-items:center;min-height:44px;font-weight:500"><input type="checkbox" data-act="vis-toggle" data-id="${k}" ${v[k] ? 'checked' : ''}>${l}</label>`).join('')}</div>
    <button class="btn pri" type="button" data-act="ui" data-k="custom" data-v="0" style="align-self:flex-start">Terminé</button></section>` : '';
  const k = [];
  if (v.hab) k.push(A.kpi('Habitudes tenues', hw.done + ' / ' + hw.total, 'Sur les 7 derniers jours'));
  if (v.sport) k.push(A.kpi('Séances de sport', String(sportW.length), 'Cette semaine · ' + A.hours(A.sum(sportW, (x) => x.minutes || 0) / 60)));
  if (v.sleep) k.push(A.kpi('Sommeil moyen', sleepAvg ? sleepAvg.toFixed(1).replace('.', ',') + ' / 5' : '—', 'Note sur 7 jours'));
  if (v.goals) k.push(A.kpi('Objectifs en cours', String(openGoals.length), openGoals.find((g) => g.due) ? 'Prochaine date : ' + A.dayLabel(openGoals.find((g) => g.due).due) : 'Ajoute une date à tes objectifs'));
  const habBlock = `<section class="card" style="flex:3 1 480px"><div class="head"><div><h2 class="h">Habitudes</h2><p class="lbl" style="margin-top:4px">7 derniers jours · touche un rond pour cocher · série = jours tenus d’affilée</p></div><button class="btn sm" type="button" data-act="hab-new">+ Habitude</button></div>
    ${hs.length ? `<div class="scroll"><div class="hgrid" style="min-width:420px"><span></span>${ds.map((d) => `<span class="d">${esc(wd(d))}<br>${+d.slice(8)}</span>`).join('')}<span class="d">Série</span>
    ${hs.map((h) => `<button class="btn ghost sm" type="button" data-act="hab-edit" data-id="${esc(h.id)}" style="justify-content:flex-start;color:var(--ink);font-size:14px;padding:0 4px;white-space:normal;text-align:left">${esc(h.name)}</button>${ds.map((d) => { const on = !!day(d).habits?.[h.id]; return `<button class="hb${on ? ' on' : ''}" type="button" data-act="hab-tick" data-id="${esc(h.id)}" data-d="${d}" aria-pressed="${on}" aria-label="${esc(h.name)}, ${esc(A.dayLabel(d))}">${on ? CHECK : ''}</button>`; }).join('')}<b style="text-align:right">${streakOf(h.id)} j</b>`).join('')}</div></div>` : '<p class="lbl">Ajoute une habitude à suivre chaque jour : sport, lecture, coucher avant minuit…</p>'}</section>`;
  const goalBlock = `<section class="card" style="flex:2 1 320px"><div class="head"><h2 class="h">Objectifs perso</h2><button class="btn sm" type="button" data-act="goal-new">+ Objectif</button></div>
    ${goals.length ? goals.map((g) => { const st = g.steps || [], d = st.filter((x) => x.done).length; return `<div style="display:flex;flex-direction:column;gap:8px;padding-bottom:12px;border-bottom:1px solid var(--rule)"><div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><b>${esc(g.title)}</b><span class="lbl">${g.due ? esc(A.dayLabel(g.due)) : ''}</span></div>
      ${st.length ? `<div class="meter"><i style="width:${(d / st.length * 100).toFixed(0)}%"></i></div><div class="list">${st.map((s, i) => `<label class="item${s.done ? ' done' : ''}" style="min-height:40px"><input type="checkbox" data-act="step-toggle" data-id="${esc(g.id)}" data-i="${i}" ${s.done ? 'checked' : ''}><span class="t grow">${esc(s.t)}</span></label>`).join('')}</div><p class="lbl">${d} étape${d > 1 ? 's' : ''} sur ${st.length}</p>` : ''}
      <div class="bar"><button class="btn ghost sm" type="button" data-act="goal-edit" data-id="${esc(g.id)}">Modifier</button><button class="btn ghost sm" type="button" data-act="goal-del" data-id="${esc(g.id)}">Supprimer</button></div></div>`; }).join('') : '<p class="lbl">Un objectif avec une date et quelques étapes : courir 10 km, lire 12 livres…</p>'}</section>`;
  const recentSport = S.sport.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created || '').localeCompare(a.created || '')).slice(0, 8);
  const sportBlock = `<section class="card" style="flex:1 1 340px"><div class="head"><h2 class="h">Séances de sport</h2><button class="btn sm" type="button" data-act="sport-new">+ Séance</button></div>
    ${recentSport.length ? `<div class="list">${recentSport.map((x) => `<div class="item"><span class="lbl" style="width:60px">${esc(A.dayLabel(x.date))}</span><div class="grow"><b>${esc(x.type)}</b>${x.note ? `<div class="lbl">${esc(x.note)}</div>` : ''}</div><span>${A.hours((x.minutes || 0) / 60)}</span><button class="btn ghost sm" type="button" data-act="sport-del" data-id="${esc(x.id)}">Supprimer</button></div>`).join('')}</div>` : '<p class="lbl">Aucune séance notée</p>'}</section>`;
  const sleepBlock = `<section class="card" style="flex:1 1 420px"><div class="head"><div><h2 class="h">Sommeil et énergie</h2><p class="lbl" style="margin-top:4px">Notés de 1 à 5 chaque jour</p></div><div class="legend2"><span><i style="background:var(--accent)"></i>Sommeil</span><span><i style="background:var(--loss-bar)"></i>Énergie</span></div></div>
    <div class="chart" role="img" aria-label="Sommeil et énergie des 7 derniers jours" style="height:170px">${ds.map((d) => { const x = day(d); return `<div class="col" title="${esc(A.dayLabel(d))} : sommeil ${x.sleep || '—'}, énergie ${x.energy || '—'}"><div class="up" style="flex-grow:1;gap:4px"><i style="height:${(x.sleep || 0) * 20}%;max-width:14px;background:var(--accent)"></i><i style="height:${(x.energy || 0) * 20}%;max-width:14px;background:var(--loss-bar)"></i></div><small>${esc(wd(d))}</small></div>`; }).join('')}</div>
    <button class="btn sm" type="button" data-act="day-note" style="align-self:flex-start">Noter ma journée</button></section>`;
  const row1 = [v.hab && habBlock, v.goals && goalBlock].filter(Boolean), row2 = [v.sport && sportBlock, v.sleep && sleepBlock].filter(Boolean);
  return `${A.status()}${head}${panel}${k.length ? `<div class="kpis">${k.join('')}</div>` : ''}
  ${row1.length ? `<div class="row">${row1.join('')}</div>` : ''}${row2.length ? `<div class="row">${row2.join('')}</div>` : ''}
  ${!k.length ? '<div class="empty"><p style="margin:0">Tous les blocs sont masqués</p><button class="btn" type="button" data-act="ui" data-k="custom" data-v="1">Personnaliser</button></div>' : ''}`;
};

function formHabit(h) {
  A.open(h ? 'Modifier l’habitude' : 'Nouvelle habitude', `${A.field('Habitude', `<input name="name" value="${esc(h ? h.name : '')}" maxlength="50" placeholder="Ex. Sport, lecture, coucher avant minuit" required>`)}
  ${h ? `<button class="btn ghost sm" type="button" data-close data-del-hab="${esc(h.id)}" style="align-self:flex-start;color:var(--loss)">Supprimer cette habitude</button>` : ''}`, (f) => {
    const name = f.name.trim(); if (!name) return 'Donne un nom à cette habitude.';
    A.put('habits', h ? h.id : A.uid(), { name, created: (h && h.created) || A.now() });
  }, h ? 'Enregistrer' : 'Ajouter');
  const del = document.querySelector('[data-del-hab]');
  if (del) del.addEventListener('click', () => A.remove('habits', del.dataset.delHab, 'Habitude supprimée'));
}
function formDay() {
  const x = day(A.TODAY);
  const scale = (name, cur) => A.radios(name, [1, 2, 3, 4, 5].map((n) => [String(n), String(n)]), cur ? String(cur) : '');
  A.open('Noter ma journée', `${A.field('Date', `<input type="date" name="date" value="${A.TODAY}" data-on="dayload">`)}
  <div class="f lbl" style="font-weight:500">Sommeil (1 = très mauvais, 5 = excellent)</div>${scale('sleep', x.sleep)}
  <div class="f lbl" style="font-weight:500">Énergie</div>${scale('energy', x.energy)}
  ${A.field('Note du jour', `<input name="note" value="${esc(x.note || '')}" maxlength="300" placeholder="Facultatif">`)}`, (f) => {
    if (!f.date) return 'Choisis une date.';
    const cur = day(f.date); const d = A.get('days', f.date) ? A.strip(A.get('days', f.date)) : { habits: {} };
    A.put('days', f.date, { ...d, sleep: f.sleep ? +f.sleep : (cur.sleep || 0), energy: f.energy ? +f.energy : (cur.energy || 0), note: f.note.trim() });
    A.toast('Journée notée');
  });
}
A.changes.dayload = (el, f) => { const x = day(el.value); ['sleep', 'energy'].forEach((n) => f.querySelectorAll(`input[name=${n}]`).forEach((r) => (r.checked = +r.value === x[n]))); f.querySelector('[name=note]').value = x.note || ''; };
function formSport() {
  A.open('Nouvelle séance de sport', `<div class="two">${A.field('Date', `<input type="date" name="date" value="${A.TODAY}">`)}${A.field('Type', `<input name="type" list="spList" maxlength="40" placeholder="Ex. Course, musculation" required><datalist id="spList">${[...new Set(S.sport.map((x) => x.type).concat(['Course', 'Musculation', 'Vélo', 'Natation', 'Marche', 'Football', 'Yoga']))].map((t) => `<option value="${esc(t)}">`).join('')}</datalist>`)}</div>
  ${A.field('Durée (minutes)', '<input name="minutes" inputmode="numeric" placeholder="Ex. 40">')}${A.field('Note', '<input name="note" maxlength="200" placeholder="Facultatif">')}`, (f) => {
    const m = A.num(f.minutes); if (!f.type.trim()) return 'Indique le type de séance.'; if (!(m > 0)) return 'Indique une durée en minutes.';
    A.put('sport', A.uid(), { date: f.date || A.TODAY, type: f.type.trim(), minutes: Math.round(m), note: f.note.trim(), created: A.now() }); A.toast('Séance ajoutée');
  }, 'Ajouter');
}
function formGoal(g) {
  const v = g || {};
  A.open(g ? 'Modifier l’objectif' : 'Nouvel objectif', `${A.field('Objectif', `<input name="title" value="${esc(v.title || '')}" maxlength="100" placeholder="Ex. Courir 10 km" required>`)}
  ${A.field('Pour le', `<input type="date" name="due" value="${esc(v.due || '')}">`)}
  ${A.field('Étapes (une par ligne)', `<textarea name="steps" maxlength="1500" placeholder="Courir 3 km sans pause&#10;Courir 6 km&#10;Courir 10 km">${esc((v.steps || []).map((s) => s.t).join('\n'))}</textarea>`)}`, (f) => {
    const t = f.title.trim(); if (!t) return 'Écris ton objectif.';
    const old = v.steps || [];
    const steps = f.steps.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => ({ t: x, done: !!old.find((o) => o.t === x && o.done) }));
    A.put('goals', g ? g.id : A.uid(), { title: t, due: f.due || '', steps, created: v.created || A.now() });
  }, g ? 'Enregistrer' : 'Ajouter');
}
const busy = new Set();
Object.assign(A.acts, {
  'hab-new': () => formHabit(),
  'hab-edit': (el, id) => A.get('habits', id) && formHabit(A.get('habits', id)),
  'hab-tick': async (el, id) => {
    const d = el.dataset.d; if (busy.has(d)) return; busy.add(d);
    const cur = A.get('days', d) ? A.strip(A.get('days', d)) : {}; const h = { ...(cur.habits || {}) };
    if (h[id]) delete h[id]; else h[id] = true;
    try { await A.put('days', d, { ...cur, habits: h }); } finally { busy.delete(d); }
  },
  'vis-toggle': (el, id) => { const v = vis(); A.put('settings', 'perso', { ...A.setting('perso'), vis: { ...v, [id]: el.checked } }); },
  'day-note': () => formDay(),
  'sport-new': () => formSport(),
  'sport-del': (el, id) => A.remove('sport', id, 'Séance supprimée'),
  'goal-new': () => formGoal(),
  'goal-edit': (el, id) => A.get('goals', id) && formGoal(A.get('goals', id)),
  'goal-del': (el, id) => A.remove('goals', id, 'Objectif supprimé'),
  'step-toggle': (el, id) => { const g = A.get('goals', id); if (!g) return; const steps = (g.steps || []).map((s, i) => (i === +el.dataset.i ? { ...s, done: el.checked } : s)); A.patch('goals', id, { steps }); }
});
})();
