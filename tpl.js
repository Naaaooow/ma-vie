/* Ma vie — socle des modèles de business (e-commerce, revente, freelance…).
   Chaque modèle a sa page à lui. Ses fiches (articles, biens, vidéos…) vivent dans la collection « items »
   et créent elles-mêmes leurs opérations : l'accueil, les objectifs et les rappels restent justes sans double saisie. */
(() => {
const A = window.App, S = A.S, esc = A.esc;
A.TPLS = A.TPLS || {};
const r2 = (n) => Math.round((+n || 0) * 100) / 100;
A.r2 = r2;

/* fiches d'un business */
A.itemsOf = (bizId, kind) => (S.items || []).filter((i) => i.biz === bizId && (!kind || i.kind === kind));
A.opsOf = (bizId) => S.ops.filter((o) => o.biz === bizId);
A.inMonth = (d, m) => (d || '').slice(0, 7) === (m || S.month);

/* les opérations d'une fiche : [{key, kind:'in'|'out'|'time', amount|hours, date, label, cat}] → créées, mises à jour ou retirées */
A.syncOps = (item, specs) => {
  const want = new Map();
  for (const s of specs) {
    if (!s || !s.date || !((s.kind === 'time' ? +s.hours : +s.amount) > 0)) continue;
    want.set(item.id + '-' + s.key, s);
  }
  S.ops.filter((o) => o.item === item.id && o.auto && !want.has(o.id)).forEach((o) => A.del('ops', o.id));
  want.forEach((s, id) => {
    const cur = A.get('ops', id), data = { kind: s.kind, date: s.date, biz: item.biz, label: s.label || '', cat: s.cat || '', item: item.id, auto: true, note: s.note || '', created: (cur && cur.created) || A.now() };
    if (s.kind === 'time') data.hours = r2(s.hours); else data.amount = r2(s.amount);
    if (!cur || ['kind', 'date', 'amount', 'hours', 'label', 'cat'].some((k) => (cur[k] ?? '') !== (data[k] ?? ''))) A.put('ops', id, data);
  });
};
/* opération ponctuelle avec un identifiant fixe (idempotent : appuyer deux fois ne double rien) */
A.putOp = (id, data) => A.put('ops', id, { auto: true, created: (A.get('ops', id) || {}).created || A.now(), ...data, amount: r2(data.amount) });

/* supprimer une fiche et ses opérations, avec « Annuler » */
A.removeItem = async (item, label) => {
  const ops = S.ops.filter((o) => o.item === item.id), keep = [item, ...ops].map((x) => ({ ...x }));
  await A.removeMany([['ops', ops], ['items', [item]]]);
  A.toast(label || 'Supprimé', () => keep.forEach((x) => { const { id, ...d } = x; A.put(x === keep[0] ? 'items' : 'ops', id, d); }));
};

/* formulaire décrit par des champs : {k, l, t: text|money|num|int|date|month|select|area|pct, req, ph, opts, half, hint, min} */
const show = (f, v) => v == null || v === '' ? '' : f.t === 'money' || f.t === 'num' || f.t === 'pct' ? A.dec(v) : String(v);
const input = (f, v) => {
  const req = f.req ? ' required' : '', ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
  if (f.t === 'select') return `<select name="${f.k}"${f.on ? ` data-on="${f.on}"` : ''}>${A.options(f.opts, v == null ? f.opts[0][0] : String(v))}</select>`;
  if (f.t === 'area') return `<textarea name="${f.k}" maxlength="${f.max || 1000}"${ph}>${esc(v || '')}</textarea>`;
  if (f.t === 'date' || f.t === 'month') return `<input type="${f.t}" name="${f.k}" value="${esc(v || '')}"${req}>`;
  if (f.t === 'int') return `<input name="${f.k}" inputmode="numeric" value="${esc(show(f, v))}"${ph}${req}>`;
  if (f.t === 'money' || f.t === 'num' || f.t === 'pct') return `<input name="${f.k}" inputmode="decimal" value="${esc(show(f, v))}"${ph}${req}>`;
  return `<input name="${f.k}" value="${esc(v ?? '')}" maxlength="${f.max || 120}"${ph}${req}>`;
};
const label = (f) => f.l + (f.t === 'money' ? ' (€)' : f.t === 'pct' ? ' (%)' : '');
A.fieldsHtml = (fields, v) => {
  let out = '', pend = null;
  for (const f of fields) {
    const html = A.field(esc(label(f)), input(f, v[f.k]), f.wrap ? ` id="${f.wrap}"` : '');
    if (f.half) { if (pend) { out += `<div class="two">${pend}${html}</div>`; pend = null; } else pend = html; }
    else { if (pend) { out += pend; pend = null; } out += html; }
    if (f.hint) out += `<p class="lbl" style="margin:-4px 0 0">${esc(f.hint)}</p>`;
  }
  return out + (pend || '');
};
A.readFields = (fields, f) => {
  const out = {};
  for (const x of fields) {
    let v = f[x.k];
    if (['money', 'num', 'pct', 'int'].includes(x.t)) {
      const raw = String(v ?? '').trim();
      if (!raw) { if (x.req) return { err: 'Indique : ' + x.l.toLowerCase() + '.' }; v = null; }
      else { v = A.num(raw); if (!isFinite(v) || v < (x.min ?? 0)) return { err: x.l + ' : nombre invalide.' }; v = x.t === 'int' ? Math.round(v) : r2(v); }
    } else { v = typeof v === 'string' ? v.trim() : v; if (x.req && !v) return { err: 'Indique : ' + x.l.toLowerCase() + '.' }; }
    out[x.k] = v;
  }
  return { v: out };
};
/* ouvrir un formulaire de fiche ; save(values) peut renvoyer un message d'erreur */
A.itemForm = (title, fields, v, save, btn, extra) => A.open(title, A.fieldsHtml(fields, v || {}) + (extra || ''), (f) => {
  const r = A.readFields(fields, f); if (r.err) return r.err; return save(r.v, f);
}, btn || 'Enregistrer');

/* boutons d'action à l'intérieur d'une fenêtre (ex. « Supprimer l'article ») */
document.addEventListener('click', (e) => { const b = e.target.closest('dialog [data-dlgact]'); if (!b) return; const f = A.acts[b.dataset.dlgact]; if (f) { e.preventDefault(); f(b, b.dataset.id); } });
/* éditeurs de fiches, par type : utilisés quand on touche une opération créée par une fiche */
A.ITEM_EDIT = A.ITEM_EDIT || {};
A.editItem = (it) => { const ed = A.ITEM_EDIT[it.kind]; if (ed) ed(it); };

/* squelette commun : en-tête du modèle, son contenu, puis actions, notes, journal et « Gérer » */
A.tplPage = (b, o) => {
  const P = A.bizParts, ops = A.opsOf(b.id), st = (A.BIZ_STATUS[b.status] || A.BIZ_STATUS.actif)[0], archived = b.status === 'archive', T = A.TPLS[b.tpl];
  return `${A.status()}
  ${A.hero({ back: ['business', 'Business'], title: esc(b.name), sw: P.bizSw(b.id), sub: esc(T.name) + ' · ' + esc(st), nav: o.noNav ? '' : A.monthNav(''), ...o.hero,
    acts: o.acts, more: [...(o.more || []), '-', ['op-new', '+ Opération libre'], ['time-new', '+ Temps passé'], ['act-new', '+ Action'], '-', ['biz-edit', 'Renommer, statut ou modèle', b.id], ['goto', 'Gérer ce business', 'gerer']] })}
  ${archived ? `<p class="banner">Ce business est archivé : il n’apparaît plus dans les filtres, mais ses chiffres restent. <button class="btn sm" type="button" data-act="biz-archive" data-id="${esc(b.id)}" style="margin-left:8px">Réactiver</button></p>` : ''}
  ${o.body}
  <div class="row">${A.bizActions(b.id)}${A.bizNotes(b.id)}</div>
  ${P.journal(ops)}
  ${P.gerer(b, ops)}`;
};

/* petits morceaux d'écran partagés */
A.tiles = (list) => `<div class="kpis">${list.map((t) => A.kpi(t[0], t[1], t[2] || '', t[3] || '')).join('')}</div>`;
A.card = (title, sub, body, o = {}) => `<section class="card${o.cls ? ' ' + o.cls : ''}"${o.flex ? ` style="flex:${o.flex}"` : ''}><div class="head"><div><h2 class="h">${title}</h2>${sub ? `<p class="lbl" style="margin-top:4px">${sub}</p>` : ''}</div>${o.btn || ''}</div>${body}</section>`;
A.btn = (act, label, o = {}) => `<button class="btn${o.pri ? ' pri' : ''}${o.sm === false ? '' : ' sm'}" type="button" data-act="${act}"${o.id ? ` data-id="${esc(o.id)}"` : ''}>${label}</button>`;
A.priBtn = (act, label) => `<button class="btn pri" type="button" data-act="${act}">${label}</button>`;
A.ratio = (a, b) => (b ? a / b : 0);
A.pct1 = (r) => (r == null || !isFinite(r) ? '—' : (r * 100).toFixed(r < 0.1 && r > -0.1 ? 1 : 0).replace('.', ',') + ' %');
A.days = (a, b) => Math.round((new Date((b || A.TODAY) + 'T00:00') - new Date(a + 'T00:00')) / 864e5);
A.last12 = (m) => Array.from({ length: 12 }, (_, i) => A.monthAdd(m || S.month, i - 11));
A.series = (fn, label) => A.last12().map((m) => { const v = fn(m); return { label: A.monthShort(m), v, cur: m === S.month, title: A.monthLong(m) + ' : ' + (label ? label(v) : A.money(v)) }; });
A.monthDay = (m, d) => { const last = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(); return m + '-' + A.pad(Math.min(d || 1, last)); };
A.sumOps = (ops, kind, cat, m) => A.sum(ops.filter((o) => o.kind === kind && (!cat || (Array.isArray(cat) ? cat.includes(o.cat) : o.cat === cat)) && (!m || A.inMonth(o.date, m))), (o) => o.amount || 0);
})();
