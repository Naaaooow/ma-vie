/* Ma vie — base de données Supabase, connexion et démarrage */
(() => {
const A = window.App, esc = A.esc;
const CFG_KEY = 'mavie-config', CACHE_KEY = 'mavie-cache:';
const SQL = `-- Ma vie : table de données privée (une ligne par élément)
create table if not exists public.docs (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  col text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, col, id)
);
alter table public.docs enable row level security;
drop policy if exists "lire mes donnees" on public.docs;
drop policy if exists "ajouter mes donnees" on public.docs;
drop policy if exists "modifier mes donnees" on public.docs;
drop policy if exists "supprimer mes donnees" on public.docs;
create policy "lire mes donnees" on public.docs for select using (auth.uid() = user_id);
create policy "ajouter mes donnees" on public.docs for insert with check (auth.uid() = user_id);
create policy "modifier mes donnees" on public.docs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "supprimer mes donnees" on public.docs for delete using (auth.uid() = user_id);
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;`;
A.SQL = SQL;

const readCfg = () => { const c = window.MAVIE_CONFIG || {}; if (c.url && c.key) return { ...c, baked: true }; try { return JSON.parse(localStorage.getItem(CFG_KEY)) || {}; } catch (e) { return {}; } };
let sb = null, user = null;
A.account = () => ({ email: user?.email || '', url: readCfg().url || '', baked: !!readCfg().baked });

/* ---------- adaptateur : même interface que la base de Claude ---------- */
const mapErr = (e) => ({ code: (e && (e.code === '42501' || /permission|policy|row-level/i.test(e.message || ''))) ? 'invalid_argument' : 'unavailable', message: e && e.message });
function makeDb(uid) {
  const data = {}, listeners = {};
  A.COLS.forEach((c) => { data[c] = new Map(); listeners[c] = []; });
  try { const o = JSON.parse(localStorage.getItem(CACHE_KEY + uid) || 'null'); if (o) A.COLS.forEach((c) => (o[c] || []).forEach(([id, d]) => data[c].set(id, d))); } catch (e) {}
  const hadCache = A.COLS.some((c) => data[c].size);
  const snap = (col, fromCache) => ({ docs: [...data[col]].map(([id, d]) => ({ id, exists: true, data: () => d })), metadata: { fromCache, hasPendingWrites: false } });
  const emit = (col, fromCache = false) => listeners[col].forEach((f) => f(snap(col, fromCache)));
  let saveT = null;
  const saveCache = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { const o = {}; A.COLS.forEach((c) => (o[c] = [...data[c]])); localStorage.setItem(CACHE_KEY + uid, JSON.stringify(o)); } catch (e) {} }, 400); };
  async function loadAll() {
    const fresh = {}; A.COLS.forEach((c) => (fresh[c] = new Map()));
    for (let from = 0; ; from += 1000) {
      const { data: rows, error } = await sb.from('docs').select('col,id,data').order('col').order('id').range(from, from + 999);
      if (error) throw mapErr(error);
      rows.forEach((r) => { if (fresh[r.col]) fresh[r.col].set(r.id, r.data); });
      if (rows.length < 1000) break;
    }
    A.COLS.forEach((c) => { data[c] = fresh[c]; emit(c, false); });
    saveCache();
    if (A.recurRun) setTimeout(A.recurRun, 0); /* saisies qui se répètent : ajoute celles qui sont dues */
  }
  const db = {
    loadAll,
    collection: (col) => ({
      doc: (id) => ({
        id,
        set: async (d) => {
          const prev = data[col].get(id); data[col].set(id, d); emit(col); saveCache();
          const { error } = await sb.from('docs').upsert({ user_id: uid, col, id, data: d, updated_at: new Date().toISOString() });
          if (error) { if (prev === undefined) data[col].delete(id); else data[col].set(id, prev); emit(col); saveCache(); throw mapErr(error); }
        },
        delete: async () => {
          const prev = data[col].get(id); data[col].delete(id); emit(col); saveCache();
          const { error } = await sb.from('docs').delete().match({ col, id });
          if (error) { if (prev !== undefined) { data[col].set(id, prev); emit(col); saveCache(); } throw mapErr(error); }
        }
      }),
      onSnapshot: (next) => { listeners[col].push(next); if (hadCache) setTimeout(() => next(snap(col, true))); return () => {}; }
    })
  };
  const onChange = (p) => {
    const r = p.eventType === 'DELETE' ? p.old : p.new;
    if (!r || !data[r.col] || r.user_id !== uid) return;
    if (p.eventType === 'DELETE') data[r.col].delete(r.id); else data[r.col].set(r.id, r.data);
    emit(r.col); saveCache();
  };
  const own = { schema: 'public', table: 'docs', filter: 'user_id=eq.' + uid };
  /* les suppressions ne se filtrent pas côté Supabase : on vérifie user_id ici */
  sb.channel('docs-' + uid).on('postgres_changes', { event: 'INSERT', ...own }, onChange).on('postgres_changes', { event: 'UPDATE', ...own }, onChange)
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'docs' }, onChange).subscribe();
  let lastLoad = Date.now();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - lastLoad > 15000) { lastLoad = Date.now(); loadAll().catch(() => {}); } });
  window.addEventListener('online', () => loadAll().then(() => { A.S.offline = false; A.render(); }).catch(() => {}));
  return db;
}

/* ---------- écrans d'accueil : configuration et connexion ---------- */
const shell = (inner) => { document.querySelector('.side').hidden = true; document.getElementById('main').innerHTML = `<div class="gate">${inner}</div>`; };
const gateForm = (id, onSubmit) => { const f = document.getElementById(id); f.addEventListener('submit', (e) => { e.preventDefault(); onSubmit(Object.fromEntries(new FormData(f)), f); }); };
const setErr = (f, msg) => { const p = f.querySelector('.err'); p.textContent = msg; };
const busy = (f, on, label) => { const b = f.querySelector('button[type=submit]'); b.disabled = on; if (label) b.textContent = label; };

function setupScreen(prefill) {
  shell(`<div class="card gatecard"><img src="icon-192.png" alt="" width="64" height="64" style="border-radius:16px"><h1 class="h">Connecte ta base de données</h1>
  <p style="margin:0">Une seule fois : tes données seront gardées dans ta propre base Supabase, gratuite et privée, et synchronisées entre ton téléphone et ton ordinateur.</p>
  <ol class="steps">
    <li>Crée un compte gratuit sur <a href="https://supabase.com" target="_blank" rel="noopener">supabase.com</a>, puis un <b>nouveau projet</b> (nom : ma-vie, région : Europe). Note le mot de passe de la base quelque part.</li>
    <li>Dans ton projet, ouvre <b>SQL Editor</b>, colle le code ci-dessous et clique sur <b>Run</b>.
      <div class="code"><pre>${esc(SQL)}</pre><button class="btn sm" type="button" id="copySql">Copier le code</button></div></li>
    <li>Ouvre <b>Project Settings → API Keys</b> (ou <b>Data API</b>) et copie l’<b>URL du projet</b> et la clé <b>publique</b> (« anon public » ou « publishable »). Ne copie jamais la clé <b>secrète</b> (« service_role » ou « secret »).</li>
    <li>Toujours dans Supabase, ouvre <b>Authentication → URL Configuration</b> et mets <b>${esc(location.origin)}</b> dans <b>Site URL</b>, pour que les liens reçus par e-mail ramènent ici.</li>
    <li>Colle l’URL et la clé ici :</li>
  </ol>
  <form id="cfgForm" class="gateform" novalidate>
    <label class="f">URL du projet<input name="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://xxxx.supabase.co" value="${esc(prefill?.url || '')}"></label>
    <label class="f">Clé publique<input name="key" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="eyJ… ou sb_publishable_…" value="${esc(prefill?.key || '')}"></label>
    <p class="err"></p><button class="btn pri" type="submit">Connecter</button>
  </form></div>`);
  document.getElementById('copySql').addEventListener('click', (e) => { navigator.clipboard?.writeText(SQL).then(() => (e.target.textContent = 'Code copié'), () => (e.target.textContent = 'Sélectionne le code et copie-le')); });
  gateForm('cfgForm', async (v, f) => {
    const url = v.url.trim().replace(/\/+$/, ''), key = v.key.trim();
    if (!/^https:\/\/[^\s/]+$/.test(url)) return setErr(f, 'L’URL doit ressembler à https://xxxx.supabase.co');
    if (key.length < 20) return setErr(f, 'La clé publique semble incomplète.');
    if (/^sb_secret_/.test(key) || roleOf(key) === 'service_role') return setErr(f, 'C’est la clé secrète : prends la clé publique (anon ou publishable).');
    busy(f, true, 'Vérification…'); setErr(f, '');
    try {
      const test = window.supabase.createClient(url, key, { auth: { persistSession: false } });
      const { error } = await test.from('docs').select('id').limit(1);
      if (error) { busy(f, false, 'Connecter'); const m = (error.code || '') + ' ' + (error.message || ''); return setErr(f, /fetch|network|load failed/i.test(m) ? 'Impossible de joindre cette adresse : vérifie l’URL et ta connexion.' : /docs|relation|schema cache|PGRST205|42P01/i.test(m) ? 'La base répond, mais la table n’existe pas : lance le code SQL de l’étape 2.' : 'Supabase refuse la connexion : vérifie la clé publique.'); }
    } catch (e) { busy(f, false, 'Connecter'); return setErr(f, 'Impossible de joindre cette adresse : vérifie l’URL et ta connexion.'); }
    try { localStorage.setItem(CFG_KEY, JSON.stringify({ url, key })); } catch (e) {}
    boot();
  });
}
function roleOf(key) { try { return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch (e) { return null; } }
const authMsg = (e) => {
  const m = (e && e.message) || '';
  if (/invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect. Pas encore de compte ? Touche « Créer un compte » juste en dessous.';
  if (/email not confirmed/i.test(m)) return 'Confirme d’abord ton adresse : ouvre le lien reçu par e-mail.';
  if (/already registered|already exists/i.test(m)) return 'Un compte existe déjà avec cet e-mail : connecte-toi.';
  if (/signups? not allowed|signup is disabled|database error saving new user|inscriptions fermees/i.test(m)) return 'Les inscriptions sont fermées : ton compte existe déjà. Connecte-toi avec ton e-mail.';
  if (/password/i.test(m) && /6|short|weak/i.test(m)) return 'Choisis un mot de passe d’au moins 6 caractères.';
  if (/rate limit/i.test(m)) return 'Trop d’essais : attends une minute avant de recommencer.';
  if (/fetch|network/i.test(m)) return 'Pas de réseau : réessaie quand tu es connecté.';
  return 'Ça n’a pas marché : ' + m;
};
function loginScreen(mode = 'in', note = '') {
  const up = mode === 'up';
  shell(`<div class="card gatecard"><img src="icon-192.png" alt="" width="64" height="64" style="border-radius:16px"><h1 class="h">${up ? 'Crée ton compte' : 'Connexion'}</h1>
  <p style="margin:0">${up ? 'Ce compte protège tes données : toi seul peux les voir.' : 'Connecte-toi pour retrouver ton dashboard. Première fois ? Touche « Créer un compte ».'}</p>${note ? `<p class="banner">${note}</p>` : ''}
  <form id="authForm" class="gateform" novalidate>
    <label class="f">E-mail<input name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" required></label>
    <label class="f">Mot de passe<input name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="6" required></label>
    <p class="err"></p><button class="btn pri" type="submit">${up ? 'Créer mon compte' : 'Se connecter'}</button>
  </form>
  <div class="bar"><button class="btn ghost sm" type="button" id="swap">${up ? 'J’ai déjà un compte' : 'Créer un compte'}</button>${up ? '' : '<button class="btn ghost sm" type="button" id="forgot">Mot de passe oublié</button>'}</div>
  ${readCfg().baked ? '' : '<button class="btn ghost sm" type="button" id="recfg" style="align-self:flex-start">Changer de base de données</button>'}</div>`);
  document.getElementById('swap').onclick = () => loginScreen(up ? 'in' : 'up');
  const rc = document.getElementById('recfg'); if (rc) rc.onclick = () => setupScreen(readCfg());
  const fg = document.getElementById('forgot');
  if (fg) fg.onclick = async () => {
    const f = document.getElementById('authForm'), email = f.email.value.trim();
    if (!email) return setErr(f, 'Écris ton e-mail, puis touche « Mot de passe oublié ».');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    setErr(f, error ? authMsg(error) : 'C’est envoyé : ouvre le lien reçu par e-mail pour choisir un nouveau mot de passe.');
  };
  gateForm('authForm', async (v, f) => {
    const email = v.email.trim(), password = v.password;
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr(f, 'Indique une adresse e-mail valide.');
    if (password.length < 6) return setErr(f, 'Le mot de passe doit faire au moins 6 caractères.');
    busy(f, true, up ? 'Création…' : 'Connexion…'); setErr(f, '');
    const { data, error } = up ? await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } }) : await sb.auth.signInWithPassword({ email, password });
    if (error) { busy(f, false, up ? 'Créer mon compte' : 'Se connecter'); return setErr(f, authMsg(error)); }
    if (!data.session) return loginScreen('in', 'Compte créé ! Ouvre l’e-mail de Supabase et touche le lien de confirmation. Si la page qui s’ouvre affiche une erreur, pas d’inquiétude : ton compte est bien confirmé. Reviens ici et connecte-toi.');
    enter(data.session.user);
  });
}
function newPasswordScreen() {
  shell(`<div class="card gatecard"><h1 class="h">Nouveau mot de passe</h1><form id="pwForm" class="gateform" novalidate>
  <label class="f">Nouveau mot de passe<input name="password" type="password" autocomplete="new-password" minlength="6" required></label><p class="err"></p><button class="btn pri" type="submit">Enregistrer</button></form></div>`);
  gateForm('pwForm', async (v, f) => {
    if ((v.password || '').length < 6) return setErr(f, 'Au moins 6 caractères.');
    const { data, error } = await sb.auth.updateUser({ password: v.password });
    if (error) return setErr(f, authMsg(error));
    enter(data.user);
  });
}
let entered = false;
function enter(u) {
  if (entered) return; entered = true; user = u;
  document.querySelector('.side').hidden = false;
  A.dbProvider = async () => makeDb(u.id);
  A.start();
}
A.signOut = async () => { try { await sb.auth.signOut(); } catch (e) {} try { Object.keys(localStorage).filter((k) => k.startsWith(CACHE_KEY)).forEach((k) => localStorage.removeItem(k)); } catch (e) {} location.reload(); };
A.resetConfig = async () => { try { localStorage.removeItem(CFG_KEY); } catch (e) {} await A.signOut(); };

async function boot() {
  if (!window.supabase || !window.supabase.createClient) { shell('<div class="card gatecard"><h1 class="h">Chargement impossible</h1><p>Un fichier de l’appli manque. Recharge la page.</p></div>'); return; }
  const c = readCfg();
  if (!c.url || !c.key) return setupScreen();
  sb = window.supabase.createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  A.callFn = (name, body) => sb.functions.invoke(name, { body: body || {} });
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === 'PASSWORD_RECOVERY') return newPasswordScreen();
    if (ev === 'SIGNED_IN' && session && !entered && !/type=recovery/.test(location.hash)) enter(session.user);
  });
  /* déjà connecté sur cet appareil : on ouvre tout de suite avec les données gardées ici,
     sans attendre que Supabase renouvelle la connexion (ce renouvellement peut rester bloqué sur iPhone) */
  const stored = /type=recovery/.test(location.hash) ? null : storedUser(c.url);
  if (stored) enter(stored);
  const slowT = setTimeout(() => {
    if (entered) return;
    shell('<div class="card gatecard"><h1 class="h">La connexion est lente</h1><p>Vérifie ta connexion internet, puis réessaie.</p><button class="btn pri" type="button" id="retryBoot">Réessayer</button></div>');
    document.getElementById('retryBoot').addEventListener('click', () => location.reload());
  }, 8000);
  const { data } = await sb.auth.getSession().catch(() => ({ data: {} }));
  clearTimeout(slowT);
  if (/type=recovery/.test(location.hash)) return;
  if (data && data.session) return enter(data.session.user);
  /* ouvert depuis l'appareil mais la connexion n'est plus valable : Supabase l'a effacée, on recharge pour afficher la connexion */
  if (entered) { if (!storedUser(c.url)) location.reload(); return; }
  loginScreen(new URLSearchParams(location.search).has('inscription') ? 'up' : 'in');
}
/* la connexion que Supabase garde sur l'appareil (lue sans attendre le réseau) */
function storedUser(url) {
  try {
    const k = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`, o = JSON.parse(localStorage.getItem(k) || 'null');
    let u = o && (o.user || (o.currentSession && o.currentSession.user));
    if (!u) { const x = JSON.parse(localStorage.getItem(k + '-user') || 'null'); u = x && (x.user || x); }
    return o && u && u.id ? u : null;
  } catch (e) { return null; }
}

const syncBar = () => { const c = getComputedStyle(document.querySelector('.side')).backgroundColor; document.querySelectorAll('meta[name=theme-color]').forEach((m) => m.setAttribute('content', c)); };
document.getElementById('themeBtn').addEventListener('click', () => setTimeout(syncBar));
if (document.documentElement.dataset.theme) syncBar();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
boot();
})();
