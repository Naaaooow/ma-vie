/* Ma vie — module Compétences : niveau → cible, temps de pratique, jalons */
(() => {
const A = window.App, S = A.S, esc = A.esc;
const cfg = () => A.setting('skills');
const skillName = (id) => A.get('skills', id)?.name || '—';
const mins = (list) => A.sum(list, (p) => p.minutes || 0);
const weekGoal = () => cfg().weekGoal ?? Math.round(A.sum(S.skills, (s) => s.goalH || 0) / 4.345 * 10) / 10;
A.skillWeek = () => { const ws = A.weekStart(A.TODAY); return mins(S.practice.filter((p) => p.date >= ws && p.date <= A.TODAY)) / 60; };
function streak() {
  const days = new Set(S.practice.map((p) => p.date)); let d = days.has(A.TODAY) ? A.TODAY : A.addDays(A.TODAY, -1), n = 0;
  while (days.has(d)) { n++; d = A.addDays(d, -1); }
  return n;
}
const dots = (cur, target) => `<div class="cert" role="img" aria-label="Niveau ${cur} sur 5, cible ${target}">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= cur ? 'f' : k <= target ? 'g' : ''}"></i>`).join('')}</div>`;

A.views.competences = () => {
  const skBtns = ['<button class="btn pri" type="button" data-act="sk-new">+ Compétence</button>', '<button class="btn" type="button" data-act="pr-new">Noter une séance</button>'], head = A.hero({ title: 'Compétences', acts: skBtns });
  if (!S.skills.length) return `${A.status()}${head}<div class="empty"><h2 class="h">Ajoute ta première compétence</h2><p style="margin:0;max-width:460px">Pas encore d’idée précise ? Commence par une seule : tu notes ton niveau, le niveau visé et le temps que tu veux y consacrer.</p><button class="btn pri" type="button" data-act="sk-new">+ Compétence</button></div>`;
  const m = A.TODAY.slice(0, 7), wg = weekGoal(), wk = A.skillWeek();
  const ms = S.milestones, done = ms.filter((x) => x.done).length, st = streak();
  const cards = S.skills.slice().sort((a, b) => (a.created || '').localeCompare(b.created || '')).map((s) => {
    const h = mins(S.practice.filter((p) => p.skill === s.id && (p.date || '').slice(0, 7) === m)) / 60;
    const own = ms.filter((x) => x.skill === s.id), next = own.filter((x) => !x.done).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))[0];
    return `<article class="card"><div class="head" style="align-items:baseline"><h2 class="h">${esc(s.name)}</h2><span class="lbl">${own.filter((x) => x.done).length}/${own.length} jalons</span></div>
    <div style="display:flex;flex-direction:column;gap:6px"><span class="lbl">Niveau ${s.level || 1} sur 5 · cible ${s.target || 5}</span>${dots(s.level || 1, s.target || 5)}</div>
    <div style="display:flex;flex-direction:column;gap:6px"><span class="lbl">Pratique ce mois : ${A.hours(h)}${s.goalH ? ' sur ' + A.hours(s.goalH) : ''}</span>${s.goalH ? `<div class="meter"><i style="width:${Math.min(100, h / s.goalH * 100).toFixed(0)}%"></i></div>` : ''}</div>
    <div class="note"><span class="lbl" style="font-size:12px">Prochain jalon</span><br><b>${next ? esc(next.title) : 'Aucun'}</b>${next && next.due ? `<span class="lbl"> · pour le ${esc(A.dayLabel(next.due))}</span>` : ''}</div>
    <div class="bar" style="margin-top:auto"><button class="btn sm" type="button" data-act="pr-new" data-id="${esc(s.id)}">+ Séance</button><button class="btn sm" type="button" data-act="ms-new" data-id="${esc(s.id)}">+ Jalon</button><button class="btn ghost sm" type="button" data-act="sk-edit" data-id="${esc(s.id)}">Modifier</button></div></article>`;
  }).join('');
  const weeks = []; for (let k = 7; k >= 0; k--) { const ws = A.addDays(A.weekStart(A.TODAY), -7 * k), we = A.addDays(ws, 6); weeks.push({ ws, h: mins(S.practice.filter((p) => p.date >= ws && p.date <= we)) / 60 }); }
  const maxH = Math.max(wg || 0, ...weeks.map((w) => w.h)) || 1;
  const recent = S.practice.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created || '').localeCompare(a.created || '')).slice(0, 8);
  const mlist = ms.slice().sort((a, b) => (a.done - b.done) || (a.done ? (b.doneAt || '').localeCompare(a.doneAt || '') : (a.due || '9999').localeCompare(b.due || '9999')));
  const hero = A.hero({ title: 'Compétences', label: 'Pratique cette semaine', value: A.hours(wk), chip: wg ? 'Objectif : ' + A.hours(wg) + (wk >= wg ? ' · atteint' : '') : 'Fixe un objectif dans une compétence', ccls: wg && wk >= wg ? 'pos' : '', acts: skBtns });
  return `${A.status()}${hero}
  <div class="kpis">
    ${A.kpi('Compétences suivies', String(S.skills.length), 'Ajoute-en quand tu veux')}
    ${A.kpi('Jalons atteints', done + ' / ' + ms.length, 'Toutes compétences')}
    ${A.kpi('Série de pratique', st + (st > 1 ? ' jours' : ' jour'), 'Jours d’affilée avec au moins une séance')}
  </div>
  <div class="grid3">${cards}<button class="empty" type="button" data-act="sk-new" style="background:none;cursor:pointer;font:inherit"><span class="h" style="font-size:18px">+ Ajouter une compétence</span><span class="lbl">Une à la fois, c’est très bien</span></button></div>
  <div class="row">
    <section class="card" style="flex:1 1 420px"><div><h2 class="h">Temps de pratique par semaine</h2><p class="lbl" style="margin-top:4px">8 dernières semaines${wg ? ' · pointillés : objectif ' + A.hours(wg) : ''}</p></div>
      <div>${A.bars(weeks.map((w) => ({ label: 'S' + isoWeek(w.ws), v: w.h, cur: w.ws === A.weekStart(A.TODAY), title: 'Semaine du ' + A.dayLabel(w.ws) + ' : ' + A.hours(w.h), c: wg && w.h >= wg ? 'var(--accent)' : 'var(--accent-dim)' })), { cls: 'acc', aria: 'Heures de pratique par semaine', max: maxH, goal: wg, fmt: (v) => A.kfmt(v) + ' h' })}</div></section>
    <section class="card" style="flex:1 1 380px"><div class="head"><h2 class="h">Journal de pratique</h2><button class="btn sm" type="button" data-act="pr-new">+ Séance</button></div>
      ${recent.length ? `<div class="list">${recent.map((p) => `<div class="item"><span class="lbl" style="width:64px">${esc(A.dayLabel(p.date))}</span><div class="grow"><div style="font-weight:600">${esc(skillName(p.skill))}</div>${p.note ? `<div class="lbl">${esc(p.note)}</div>` : ''}</div><b>${A.hours((p.minutes || 0) / 60)}</b><button class="btn ghost sm" type="button" data-act="pr-del" data-id="${esc(p.id)}">Supprimer</button></div>`).join('')}</div>` : '<p class="lbl">Aucune séance notée</p>'}</section>
  </div>
  <section class="card"><div class="head"><div><h2 class="h">Jalons</h2><p class="lbl" style="margin-top:4px">Les étapes concrètes à franchir · ${done} sur ${ms.length} atteints</p></div><button class="btn sm" type="button" data-act="ms-new">+ Jalon</button></div>
    ${mlist.length ? `<div class="list">${mlist.map((x) => { const late = !x.done && x.due && x.due < A.TODAY; return `<div class="item${x.done ? ' done' : ''}"><input type="checkbox" data-act="ms-toggle" data-id="${esc(x.id)}" ${x.done ? 'checked' : ''} aria-label="Atteint : ${esc(x.title)}"><div class="grow"><div class="t" style="font-weight:600">${esc(x.title)}</div><div class="lbl">${esc(skillName(x.skill))}</div></div><span class="pill ${x.done ? 'ok' : late ? 'warn' : ''}">${x.done ? 'Fait le ' + esc(A.dayLabel(x.doneAt)) : x.due ? (late ? 'En retard · ' : 'Prévu le ') + esc(A.dayLabel(x.due)) : 'Sans date'}</span><button class="btn ghost sm" type="button" data-act="ms-del" data-id="${esc(x.id)}">Supprimer</button></div>`; }).join('')}</div>` : '<p class="lbl">Ajoute une étape concrète : finir un cours, réaliser un projet, passer une certification…</p>'}</section>`;
};
function isoWeek(iso) { const d = new Date(iso + 'T00:00'); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7); }

const lvl = (name, cur) => `<select name="${name}">${A.options([1, 2, 3, 4, 5].map((n) => [String(n), n + (n === 1 ? ' · débutant' : n === 5 ? ' · expert' : '')]), String(cur))}</select>`;
function formSkill(s) {
  const v = s || { level: 1, target: 3 };
  A.open(s ? 'Modifier la compétence' : 'Nouvelle compétence', `
  ${A.field('Nom', `<input name="name" value="${esc(v.name || '')}" placeholder="Ex. Analyse technique, anglais…" maxlength="60" required>`)}
  <div class="two">${A.field('Niveau actuel', lvl('level', v.level || 1))}${A.field('Niveau visé', lvl('target', v.target || 3))}</div>
  ${A.field('Objectif de pratique par mois (heures)', `<input name="goalH" inputmode="decimal" value="${esc(A.dec(v.goalH))}" placeholder="Ex. 16">`)}
  ${s ? `<button class="btn ghost sm" type="button" data-close data-del-skill="${esc(s.id)}" style="align-self:flex-start;color:var(--loss)">Supprimer cette compétence</button>` : ''}`, (f) => {
    const name = f.name.trim(); if (!name) return 'Donne un nom à cette compétence.';
    const g = f.goalH ? A.num(f.goalH) : 0; if (f.goalH && !(g >= 0)) return 'Objectif invalide.';
    A.put('skills', s ? s.id : A.uid(), { name, level: +f.level, target: Math.max(+f.level, +f.target), goalH: g || 0, created: (s && s.created) || A.now() });
  }, s ? 'Enregistrer' : 'Ajouter');
  const del = document.querySelector('[data-del-skill]');
  if (del) del.addEventListener('click', () => setTimeout(() => formDelSkill(A.get('skills', del.dataset.delSkill)), 0));
}
function formDelSkill(s) {
  if (!s) return;
  const pr = S.practice.filter((p) => p.skill === s.id), ms = S.milestones.filter((m) => m.skill === s.id);
  A.open('Supprimer « ' + esc(s.name) + ' » ?', `<p style="margin:0">${pr.length + ms.length ? 'Supprimé avec elle : ' + [pr.length && pr.length + ' séance' + (pr.length > 1 ? 's' : ''), ms.length && ms.length + ' jalon' + (ms.length > 1 ? 's' : '')].filter(Boolean).join(', ') + '. ' : ''}C’est définitif.</p>`, () => {
    A.removeMany([['practice', pr], ['milestones', ms], ['skills', [s]]]); A.toast('Compétence supprimée');
  }, 'Supprimer définitivement', true);
}
const skillOpts = (sel) => A.options(S.skills.map((s) => [s.id, s.name]), sel);
function needSkill() { if (!S.skills.length) { A.toast('Ajoute d’abord une compétence'); formSkill(); return true; } return false; }
function formPractice(skillId) {
  if (needSkill()) return;
  A.open('Noter une séance', `<div class="two">${A.field('Compétence', `<select name="skill">${skillOpts(skillId || S.skills[0].id)}</select>`)}${A.field('Date', `<input type="date" name="date" value="${A.TODAY}">`)}</div>
  ${A.field('Durée (minutes)', '<input name="minutes" inputmode="numeric" placeholder="Ex. 45">')}
  ${A.field('Note', '<input name="note" maxlength="200" placeholder="Facultatif : ce que tu as travaillé">')}`, (f) => {
    const m = A.num(f.minutes); if (!(m > 0)) return 'Indique une durée en minutes.'; if (!f.date) return 'Choisis une date.';
    A.put('practice', A.uid(), { skill: f.skill, date: f.date, minutes: Math.round(m), note: f.note.trim(), created: A.now() }); A.toast('Séance notée');
  }, 'Ajouter');
}
function formMilestone(skillId) {
  if (needSkill()) return;
  A.open('Nouveau jalon', `${A.field('Étape à franchir', '<input name="title" maxlength="140" placeholder="Ex. Finir le module 3 du cours" required>')}
  <div class="two">${A.field('Compétence', `<select name="skill">${skillOpts(skillId || S.skills[0].id)}</select>`)}${A.field('Prévu pour le', '<input type="date" name="due">')}</div>`, (f) => {
    const t = f.title.trim(); if (!t) return 'Écris l’étape à franchir.';
    A.put('milestones', A.uid(), { title: t, skill: f.skill, due: f.due || '', done: false, doneAt: '', created: A.now() });
  }, 'Ajouter');
}
Object.assign(A.acts, {
  'sk-new': () => formSkill(),
  'sk-edit': (el, id) => A.get('skills', id) && formSkill(A.get('skills', id)),
  'pr-new': (el, id) => formPractice(id),
  'pr-del': (el, id) => A.remove('practice', id, 'Séance supprimée'),
  'ms-new': (el, id) => formMilestone(id),
  'ms-del': (el, id) => A.remove('milestones', id, 'Jalon supprimé'),
  'ms-toggle': (el, id) => A.patch('milestones', id, { done: el.checked, doneAt: el.checked ? A.TODAY : '' })
});
})();
