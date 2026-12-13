/* Ma vie — saisies qui se répètent (abonnement TradingView, loyer d'un outil…).
   Une règle (collection « recur », kind 'bizop') garde le modèle de la saisie, la fréquence, la date de départ
   et la date de fin facultative. Les saisies sont créées une par une jusqu'à aujourd'hui, avec un identifiant fixe
   (règle + date) : relancer ne crée jamais de doublon, et une saisie supprimée à la main ne revient pas. */
(() => {
const A = window.App, S = A.S, esc = A.esc;
const EVERY = [['month', 'Chaque mois'], ['week', 'Chaque semaine'], ['year', 'Chaque année']];
const pad = (n) => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(y, m, 0).getDate();

/* n-ième date de la règle (0 = la date de départ) ; garde le jour du mois, ramené au dernier jour si besoin (31 → 30, 28…) */
function nth(r, n) {
  const [y, m, d] = r.start.split('-').map(Number);
  if (r.every === 'week') { const t = new Date(y, m - 1, d + 7 * n, 12); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; }
  const months = r.every === 'year' ? 12 * n : n, mm = m - 1 + months, yy = y + Math.floor(mm / 12), mo = (mm % 12) + 1;
  return `${yy}-${pad(mo)}-${pad(Math.min(d, lastDay(yy, mo)))}`;
}
const rules = (biz) => S.recur.filter((r) => r.kind === 'bizop' && (!biz || (r.tpl && r.tpl.biz === biz)));

/* crée les saisies dues jusqu'à aujourd'hui (et pas après la date de fin) */
let running = false;
A.recurRun = async () => {
  if (running) return; running = true;
  try {
    for (const r of rules()) {
      if (!r.start || !r.tpl) continue;
      const end = r.until && r.until < A.TODAY ? r.until : A.TODAY; let done = r.done || r.start, made = false;
      for (let n = 1; n < 600; n++) {
        const d = nth(r, n); if (d > end) break; if (d <= done) continue;
        const id = `${r.id}-${d}`;
        if (!A.get('ops', id)) await A.put('ops', id, { ...r.tpl, date: d, rec: r.id, created: A.now() });
        done = d; made = true;
      }
      if (made) await A.patch('recur', r.id, { done });
    }
  } finally { running = false; }
};

/* champs du formulaire : un interrupteur « Se répète », puis la fréquence et la date de fin */
A.recurFields = (op) => {
  const r = op && op.rec ? A.get('recur', op.rec) : null, on = !!(r && (!r.until || r.until >= op.date));
  return `<label class="rep-row"><span><b>Se répète</b><span class="lbl">Recréée automatiquement, comme un abonnement</span></span><span class="tg"><input type="checkbox" name="rep" data-on="rep"${on ? ' checked' : ''}><i></i></span></label>
  <div class="two rep-box"${on ? '' : ' hidden'}>${A.field('Fréquence', `<select name="every">${A.options(EVERY, (r && r.every) || 'month')}</select>`)}${A.field('Jusqu’au', `<input type="date" name="until" value="${esc((r && r.until) || '')}">`)}</div>
  <p class="lbl rep-box" style="margin:0"${on ? '' : ' hidden'}>Laisse « Jusqu’au » vide si ça continue sans fin. Les dates déjà passées sont ajoutées tout de suite.</p>`;
};
A.changes.rep = (el, f) => f.querySelectorAll('.rep-box').forEach((x) => { x.hidden = !el.checked; });

/* avant d'enregistrer une saisie : crée, met à jour ou arrête sa règle, et relie la saisie à la règle (data.rec) */
A.recurApply = (f, data, op) => {
  const old = op && op.rec ? A.get('recur', op.rec) : null;
  if (f.rep && f.until && f.until < data.date) return 'La date de fin doit venir après la date de la saisie.';
  const tpl = { ...data }; delete tpl.date; delete tpl.created; delete tpl.rec;
  if (f.rep) {
    const every = f.every || 'month', until = f.until || '';
    if (old) { A.put('recur', old.id, { ...A.strip(old), tpl, every, until }); data.rec = old.id; }
    else { const rid = A.uid(); A.put('recur', rid, { kind: 'bizop', tpl, every, start: data.date, done: data.date, until, created: A.now() }); data.rec = rid; }
    setTimeout(A.recurRun, 400);
  } else if (old) { if (!old.until || old.until > data.date) A.put('recur', old.id, { ...A.strip(old), until: data.date }); data.rec = old.id; }
  return '';
};

/* carte « Ce qui se répète » sur la page d'un business */
const EV = Object.fromEntries(EVERY);
A.recurCard = (biz) => {
  const list = rules(biz).filter((r) => !r.until || r.until >= A.TODAY);
  if (!list.length) return '';
  const next = (r) => { for (let n = 1; n < 600; n++) { const d = nth(r, n); if (d > A.TODAY) return d; } return ''; };
  return `<section class="card"><div><h2 class="h">Ce qui se répète</h2><p class="lbl" style="margin-top:4px">Ajouté tout seul à chaque échéance</p></div><div class="list">${list.map((r) => {
    const t = r.tpl, n = next(r), past = r.until && n > r.until;
    return `<div class="item"><div class="grow"><div style="font-weight:600">${esc(t.label || 'Saisie')}</div><div class="lbl">${esc(EV[r.every] || '')} · ${past ? 'dernière échéance passée' : 'prochaine le ' + esc(A.dayLabel(n))}${r.until ? ' · jusqu’au ' + esc(A.dayLabel(r.until)) : ' · sans fin'}</div></div>
      <b style="white-space:nowrap" class="${t.kind === 'out' ? 'neg' : ''}">${t.kind === 'out' ? '−' : ''}${A.money(t.amount || 0)}</b><button class="btn ghost sm" type="button" data-act="rec-stop" data-id="${esc(r.id)}">Arrêter</button></div>`; }).join('')}</div></section>`;
};
Object.assign(A.acts, {
  'rec-stop': (el, id) => { const r = A.get('recur', id); if (!r) return; A.put('recur', id, { ...A.strip(r), until: A.TODAY }); A.toast('Ne se répétera plus'); }
});
})();
