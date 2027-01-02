/* Экмафиси — вход, содержимое и синхронизация.
   Порядок: вход (Google через Supabase) → допуск по списку адресов → список текстов → загрузка app.js.
   Без входа или с адресом не из списка — гость (EK.guest, решение 25.11.2026): открытые тексты (library-open.json),
   словарь, «Слова»; прогресс только на устройстве, без «Собери» и озвучки по запросу.
   Всё пишется сначала на устройстве (localStorage), отправляется при изменении, подтягивается при открытии и возвращении.
   Спор двух устройств по фразе — побеждает позднее изменение; журнал сливается по id.
   Тот же файл — вход и хранилище отдельного приложения «Словарь» (slovar-app/, EKM_CONFIG.app = 'slovar'):
   там нет списка текстов и синхронизации, вместо app.js грузится EKM_CONFIG.main. */
(() => {
  const C = window.EKM_CONFIG;
  const ONLY_LEX = C.app === 'slovar';
  const $ = id => document.getElementById(id);
  const DEV = ['localhost', '127.0.0.1'].includes(location.hostname) && (new URLSearchParams(location.search).has('dev') || sessionStorage.getItem('ekmafisi.dev') === '1');
  if (DEV) sessionStorage.setItem('ekmafisi.dev', '1');
  /* ?dev&gost — проверить гостя без сервера: полка из build/content/library-open.json (28.11.2026) */
  const DEV_GOST = DEV && (new URLSearchParams(location.search).has('gost') || sessionStorage.getItem('ekmafisi.gost') === '1');
  if (DEV_GOST) sessionStorage.setItem('ekmafisi.gost', '1');
  /* профили (2.01.2027, docs/profili.md): вошедший один (EK.acct), учеников несколько; чьи занятия — говорит заголовок x-profil,
     только запросам к базе: функциям он не нужен. Заголовок стоит сам (досылка чужой очереди) — не трогать */
  const sProfilem = (u, o = {}) => {
    if (EK.uid === EK.acct || EK.guest || !String(u).includes('/rest/v1/')) return fetch(u, o);
    const h = new Headers(o.headers); if (!h.has('x-profil')) h.set('x-profil', EK.uid);
    return fetch(u, { ...o, headers: h });
  };
  const sb = DEV ? null : supabase.createClient(C.url, C.key, { global: { fetch: sProfilem }, auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
  const UKEY = 'ekmafisi.user';  /* кто вошёл на этом устройстве — чтобы без сети открыть приложение без запроса к серверу */
  const readJ = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const writeJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const iso = x => new Date(x).toISOString();  /* время сервера и устройства — к одному виду, чтобы сравнивать строками */

  const EK = window.EK = { DEV, uid: null, acct: null, email: null, profili: [], profil: null, onProfili: null, guest: false, lib: [], status: '', onRemote: null, onStatus: null };
  const K = k => 'ekmafisi.' + EK.uid + '.' + k;  /* данные каждого человека — под его id: двое на одном телефоне не смешиваются */

  function screen(id) {
    ['login', 'gate'].forEach(x => $(x).classList.toggle('hidden', x !== id));
  }
  function setStatus(s) { EK.status = s; EK.onStatus && EK.onStatus(s); }

  /* --- содержимое: тексты, словарь, звук — из закрытого хранилища по ссылке с подписью; хранится в своём кэше --- */
  const CC = 'ekmafisi-content-v1';
  const ckey = path => new URL('c/' + path, location.origin + location.pathname).href;
  async function fetchRemote(path) {
    if (DEV) return fetch((C.devContent || '../build/content/') + path, { cache: 'no-store' });
    const { data, error } = await sb.storage.from(C.bucket).createSignedUrl(path, 600);
    if (error) throw error;
    return fetch(data.signedUrl);
  }
  EK.remote = fetchRemote;  /* мимо кэша: словарь (slovar.js) держит свой кэш */
  /* fresh — сначала из сети (список текстов), иначе — из кэша (звук и словарь: имя файла меняется вместе с содержимым) */
  EK.content = async (path, fresh) => {
    const c = await caches.open(CC), k = ckey(path), hit = await c.match(k);
    if (hit && !fresh) return hit;
    const izSeti = async () => {
      const r = await fetchRemote(path);
      if (!r.ok) throw new Error(r.status);
      await c.put(k, r.clone());
      return r;
    };
    /* сеть есть, но сервер молчит (23.12.2026: пустой экран): своё с устройства — через 5 с, свежее доедет в кэш к следующему разу */
    try { return await (hit ? srok(izSeti(), 5000) : izSeti()); } catch (e) { if (hit) return hit; throw e; }
  };
  const srok = (p, ms) => Promise.race([p, new Promise((_, net) => setTimeout(() => net(new Error('сервер не ответил')), ms))]);
  async function loadLibrary() {
    const r = await EK.content(EK.guest ? 'library-open.json' : 'library.json', navigator.onLine);
    const lib = await r.json();
    /* старые версии звука и словаря — из кэша вон */
    const keep = new Set([ckey('library.json'), ckey('library-open.json'), ckey('el/slovar2-primery.json')]);  /* примеры словаря — режим «На слух» */
    /* частотный список — слова фраз с блокировки (счётчик «Освоено»), пакет «Собери»: без них запуск без сети недосчитывался слов
       (23.12.2026: телефон — 176 вместо 182) */
    ['el', 'en', 'it'].forEach(l => { keep.add(ckey(l + '/chastoty.json')); keep.add(ckey(l + '/soberi-start.json')); });
    lib.forEach(m => { keep.add(ckey(m.audio.file)); if (m.slovar) keep.add(ckey(m.slovar)); });
    caches.open(CC).then(c => c.keys().then(ks => ks.forEach(q => keep.has(q.url) || c.delete(q))));
    return lib;
  }

  /* --- очередь на отправку --- */
  const emptyOut = () => ({ p: {}, l: [], s: {} });
  const out = () => Object.assign(emptyOut(), readJ(K('outbox')) || {});
  const saveOut = o => writeJ(K('outbox'), o);
  let timer = 0;
  const later = () => { clearTimeout(timer); timer = setTimeout(sync, 1500); };
  EK.queueProgress = row => { if (EK.guest) return; const o = out(); o.p[row.text_id + '/' + row.phrase_id] = row; saveOut(o); later(); };
  EK.queueLog = row => { if (EK.guest) return; const o = out(); o.l.push(row); saveOut(o); later(); };
  EK.queueSettings = (key, v, t) => { if (EK.guest) return; const o = out(); o.s[key] = { v, t }; saveOut(o); later(); };
  EK.pending = () => { const o = out(); return Object.keys(o.p).length + o.l.length + Object.keys(o.s).length; };

  /* --- синхронизация: отправить очередь, затем подтянуть изменённое с прошлого раза --- */
  let busy = false, again = false, ownT = 0;  /* ownT — когда своё ушло на сервер: его же отклик Realtime не нужен */
  async function sync() {
    if (DEV || !EK.uid || ONLY_LEX || EK.guest) return;
    if (!navigator.onLine) { setStatus('offline'); return; }
    if (busy) { again = true; return; }
    busy = true; clearTimeout(timer);
    try {
      const o = out(), pRows = Object.values(o.p), lRows = o.l.slice(), sKeys = Object.assign({}, o.s);
      if (pRows.length) { const { error } = await sb.rpc('push_progress', { rows: pRows }); if (error) throw error; }
      if (lRows.length) { const { error } = await sb.from('log').upsert(lRows, { onConflict: 'id', ignoreDuplicates: true }); if (error) throw error; }
      if (Object.keys(sKeys).length) { const { error } = await sb.rpc('push_settings', { patch: sKeys }); if (error) throw error; }
      /* убрать отправленное; то, что добавилось за время отправки, остаётся */
      const n = out();
      pRows.forEach(r => { const k = r.text_id + '/' + r.phrase_id; if (n.p[k] && n.p[k].updated_at === r.updated_at) delete n.p[k]; });
      const sent = new Set(lRows.map(r => r.id)); n.l = n.l.filter(r => !sent.has(r.id));
      Object.keys(sKeys).forEach(k => { if (n.s[k] && n.s[k].t === sKeys[k].t) delete n.s[k]; });
      saveOut(n);
      if (pRows.length || lRows.length || Object.keys(sKeys).length) ownT = Date.now();

      const cur = Object.assign({ p: '1970-01-01T00:00:00.000Z', l: '1970-01-01T00:00:00.000Z' }, readJ(K('cursor')) || {});
      /* статистика (28.11.2026): журнал один раз — заново с начала, чтобы на устройстве были и отметки «Собери» (раньше их не хранили) */
      if (!cur.v2) { cur.l = '1970-01-01T00:00:00.000Z'; cur.v2 = 1; }
      /* слова по отдельности (2.01.2027): написанное в «Собери» раньше не хранилось на устройстве — прогресс один раз заново */
      if (!cur.v3) { cur.p = '1970-01-01T00:00:00.000Z'; cur.v3 = 1; }
      const back = t => iso(new Date(t).getTime() - 120000);  /* запас на запись, что закончилась позже соседней */
      const [pr, lg, st] = await Promise.all([
        sb.from('progress').select('lang,text_id,phrase_id,cut,color,written,updated_at,synced_at').gt('synced_at', back(cur.p)).order('synced_at').limit(10000),
        sb.from('log').select('id,at,kind,lang,text_id,phrase_id,mode,color,lemma,sec,created_at').gt('created_at', back(cur.l)).order('created_at').limit(10000),
        sb.from('settings').select('data').maybeSingle()
      ]);
      if (pr.error) throw pr.error; if (lg.error) throw lg.error; if (st.error) throw st.error;
      const P = pr.data.map(r => Object.assign(r, { updated_at: iso(r.updated_at) }));
      const L = lg.data.map(r => Object.assign(r, { at: iso(r.at) }));
      /* курсор сдвигается только после разбора (12.12.2026): ошибка в onRemote прежде теряла пришедшее навсегда — курсор уже ушёл вперёд */
      if (EK.onRemote) EK.onRemote({ progress: P, log: L, settings: (st.data && st.data.data) || {} });
      if (P.length) cur.p = iso(P[P.length - 1].synced_at);
      if (L.length) cur.l = iso(L[L.length - 1].created_at);
      writeJ(K('cursor'), cur);
      setStatus(EK.pending() ? 'pending' : 'synced');
      await chuzhie();
    } catch (e) {
      console.warn('sync', e);
      setStatus(navigator.onLine ? 'error' : 'offline');
    } finally {
      busy = false;
      if (again) { again = false; document.visibilityState === 'hidden' ? sync() : later(); }  /* свёрнуто — не ждать: вкладку вот-вот заморозят */
    }
  }
  EK.sync = sync;

  /* --- профили: список — с сервера и в запасе на устройстве, открытый — свой у каждого устройства --- */
  const PSP = () => 'ekmafisi.profili.' + EK.acct, PAK = () => 'ekmafisi.profil.' + EK.acct;
  function profilVybrat() {  /* чьи занятия открыть: того, кто был открыт последним; его нет в списке — владельца */
    EK.profili = readJ(PSP()) || [];
    const a = readJ(PAK()), p = EK.profili.find(x => x.id === a) || EK.profili.find(x => x.id === EK.acct) || null;
    EK.profil = p; EK.uid = p ? p.id : EK.acct;
  }
  EK.profiliObnovit = async () => {
    if (EK.guest || (!DEV && !navigator.onLine)) return;
    let d = readJ(PSP()) || [];
    if (!DEV) {
      const r = await sb.from('profili').select('id,nik,yaz,created_at').order('created_at');
      if (r.error) { console.warn('профили', r.error); return; }
      d = r.data.map(x => ({ id: x.id, nik: x.nik, yaz: x.yaz })).sort((a, b) => (b.id === EK.acct) - (a.id === EK.acct));
    }
    const bylo = JSON.stringify(EK.profili); writeJ(PSP(), d); EK.profili = d; EK.profil = d.find(x => x.id === EK.uid) || EK.profil;
    if (JSON.stringify(d) !== bylo && EK.onProfili) EK.onProfili();
  };
  /* открыть другого: страница заново — в памяти не остаётся ничего от прежнего; его неотправленное дошлёт chuzhie */
  EK.profilOtkryt = id => { writeJ(PAK(), id); location.replace(location.pathname); };
  EK.profilSozdat = async ({ nik, yaz, perenesti, moj, mojYaz }) => {
    if (DEV) {
      const d = readJ(PSP()) || []; if (!d.length) d.push({ id: EK.acct, nik: moj, yaz: mojYaz }); d.push({ id: 'dev-' + d.length, nik, yaz }); writeJ(PSP(), d);
    } else {
      if (!navigator.onLine) throw new Error('нужна сеть');
      if (perenesti) { await sync(); if (busy || EK.pending()) throw new Error('занятия ещё отправляются, нажмите ещё раз через несколько секунд'); }
      const { error } = await sb.rpc('profil_sozdat', { p_nik: nik, p_yaz: yaz, p_perenesti: !!perenesti, p_moj: moj, p_moj_yaz: mojYaz });
      if (error) throw error;
    }
    await EK.profiliObnovit();
  };
  EK.profilNik = async (id, nik) => {
    if (DEV) writeJ(PSP(), (readJ(PSP()) || []).map(x => x.id === id ? { ...x, nik } : x));
    else { const { error } = await sb.rpc('profil_nik', { p_id: id, p_nik: nik }); if (error) throw error; }
    await EK.profiliObnovit();
  };
  /* что осталось неотправленным у другого ученика на этом устройстве (занимался без сети) — дослать под его именем, не смешивая */
  async function chuzhie() {
    for (const { id } of EK.profili) {
      if (id === EK.uid) continue;
      const k = 'ekmafisi.' + id + '.outbox', o = Object.assign(emptyOut(), readJ(k) || {}), pr = Object.values(o.p), s = { ...o.s };
      if (typeof SVODNYE !== 'undefined') SVODNYE.forEach(x => delete s[x]);
      if (!pr.length && !o.l.length && !Object.keys(s).length) continue;
      const kak = q => q.setHeader('x-profil', id);
      for (const q of [pr.length && kak(sb.rpc('push_progress', { rows: pr })), o.l.length && kak(sb.from('log').upsert(o.l, { onConflict: 'id', ignoreDuplicates: true })),
        Object.keys(s).length && kak(sb.rpc('push_settings', { patch: s }))]) if (q) { const { error } = await q; if (error) throw error; }
      const n = Object.assign(emptyOut(), readJ(k) || {}), sent = new Set(o.l.map(r => r.id));
      pr.forEach(r => { const x = r.text_id + '/' + r.phrase_id; if (n.p[x] && n.p[x].updated_at === r.updated_at) delete n.p[x]; });
      n.l = n.l.filter(r => !sent.has(r.id)); Object.keys(s).forEach(x => { if (n.s[x] && n.s[x].t === s[x].t) delete n.s[x]; });
      writeJ(k, n);
    }
  }
  /* «Собери»: цепочки человека (таблица soberi_chains) и функция soberi — пополнить запас, «Моё тоже верно?» */
  EK.chains = async () => {
    if (DEV || EK.guest || !navigator.onLine) return null;
    const { data, error } = await sb.from('soberi_chains').select('id,lang,step,level,chain,state,created_at').eq('state', 'ready').order('created_at').limit(200);
    if (error) throw error;
    return data;
  };
  EK.chainsPo = async ids => {  /* цепочки по номеру — пройденные на другом устройстве (копилка); убранные — мимо */
    if (DEV || EK.guest) return [];
    const { data, error } = await sb.from('soberi_chains').select('id,lang,step,level,chain').in('id', ids).neq('state', 'removed').limit(200);
    if (error) throw error;
    return data;
  };
  EK.chainState = (id, state) => DEV ? Promise.resolve() : sb.from('soberi_chains').update({ state }).eq('id', id).then(({ error }) => { if (error) throw error; });
  /* озвучка по запросу (функция golos): { url } — подписанная ссылка на mp3; без сети, в ?dev и при отказе — ошибка */
  /* dop — { staroe: true }: у телефона свой файл прежним голосом — только переозвучка Crhysa, иначе ответ { net } (12.12.2026) */
  EK.golos = async (text, lang, dop) => {  /* lang — 'el' | 'en' (27.11.2026); старая функция без lang — греческий */
    if (DEV || !navigator.onLine) throw new Error('нет связи');
    if (EK.guest) throw new Error('только своим');
    const { data, error } = await sb.functions.invoke('golos', { body: { ...(lang && lang !== 'el' ? { text, lang } : { text }), ...(dop || {}) } });
    if (error) throw error;
    return data;
  };
  EK.fn = async (body) => {
    if (DEV) throw new Error('dev');
    if (EK.guest) throw new Error('только своим');
    const { data, error } = await sb.functions.invoke('soberi', { body });
    if (error) throw error;
    return data;
  };
  /* Статья о происхождении по нажатию — через Мак (8.12.2026, docs/etimologiya.md): заявка в таблице etim_zayavki.
     etimProsit(лемма) — попросить (функция etim_prosit: только вошедшим из списка допуска, 30 новых в сутки) → { status, statya, pochemu };
     etimOpros(лемма) — прочитать заявку → то же или null. status: zhdet | pishetsya | gotovo | ne_vyshlo. Пишет статью служба Мака
     (tools/etim_mak.py); в ?dev сервера нет — проверка подменяет эти две функции. */
  EK.etimProsit = async lemma => {
    if (DEV) throw new Error('dev');
    if (EK.guest || !EK.uid) throw new Error('только своим');
    if (!navigator.onLine) throw new Error('нет связи');
    const { data, error } = await sb.rpc('etim_prosit', { p_lemma: lemma });
    if (error) throw error;
    return data;
  };
  EK.etimOpros = async lemma => {
    if (DEV) throw new Error('dev');
    if (EK.guest || !EK.uid) return null;
    if (!navigator.onLine) throw new Error('нет связи');
    const { data, error } = await sb.from('etim_zayavki').select('status,statya,pochemu').eq('lemma', lemma).maybeSingle();
    if (error) throw error;
    return data;
  };
  /* Настройки → «Пользователи» (только у admin в allowed): список допуска с расходом, добавить человека, поправить имя.
     В ?dev — пример, чтобы проверить вёрстку без сервера. */
  EK.admin = false;
  const DEV_USERS = [{ email: 'antoni@example.com', note: 'Антон', added_at: '2026-11-05T21:52:55Z', signed_in_at: '2026-11-24T22:29:51Z', ai_usd: 0.13957, golos_znaki: 293, ekm: true, per: true, perUsd: .37, perSam: true },
    { email: 'drug@example.com', note: null, added_at: '2026-11-25T14:56:27Z', signed_in_at: null, ai_usd: null, golos_znaki: null, ekm: true, per: false },
    { email: 'perevod@example.com', note: 'Только переводчик', added_at: '2026-12-23T08:00:00Z', signed_in_at: null, ai_usd: null, golos_znaki: null, ekm: false, per: true, perUsd: 0 }];
  EK.users = async () => {
    if (DEV) return DEV_USERS.map(u => Object.assign({}, u));
    const [{ data, error }, per] = await Promise.all([sb.rpc('admin_users'), sb.rpc('perevod_admin', { p: {} })]);
    if (error) throw error;
    /* допуск в «Переводчик» — свой список (perevod_dopusk): он не открывает Экмафиси. per: null — список не загрузился, галочек нет */
    const m = per.error ? null : new Map(per.data.map(x => [x.email.toLowerCase(), x]));
    const list = data.map(u => {
      const e = u.email.toLowerCase(), x = m && m.get(e);
      if (x) m.delete(e);
      return Object.assign(u, { ekm: true, per: m && !!x, perUsd: x ? +x.usd : 0, perSam: !!(x && x.admin) });
    });
    return list.concat(m ? [...m.values()].map(x => ({ email: x.email, note: x.imya, added_at: x.created_at, signed_in_at: null, ai_usd: null, golos_znaki: null, ekm: false, per: true, perUsd: +x.usd, perSam: x.admin })) : []);
  };
  /* «Разрешить в переводчике»: добавить (или поправить имя) либо закрыть */
  EK.userPer = async (email, note, da) => {
    if (DEV) { const e = email.trim().toLowerCase(), u = DEV_USERS.find(x => x.email === e); if (u) u.per = da; else DEV_USERS.push({ email: e, note: note || null, added_at: new Date().toISOString(), signed_in_at: null, ai_usd: null, golos_znaki: null, ekm: false, per: da }); return; }
    const { error } = await sb.rpc('perevod_admin', { p: { chto: da ? 'dobavit' : 'ubrat', email, imya: note } });
    if (error) throw error;
  };
  EK.userPut = async (email, note) => {
    if (DEV) { const e = email.trim().toLowerCase(), u = DEV_USERS.find(x => x.email === e); if (u) u.note = note || null; else DEV_USERS.push({ email: e, note: note || null, added_at: new Date().toISOString(), signed_in_at: null, ai_usd: null, golos_znaki: null, ekm: true, per: false }); return; }
    const { error } = await sb.rpc('admin_user_put', { p_email: email, p_note: note });
    if (error) throw error;
  };
  /* удалить человека совсем: оба допуска, учётная запись и прогресс; права проверяет сервер (admin_user_del), себя не даст */
  EK.userDel = async email => {
    if (DEV) { const i = DEV_USERS.findIndex(x => x.email === email.toLowerCase()); if (i >= 0) DEV_USERS.splice(i, 1); return; }
    const { error } = await sb.rpc('admin_user_del', { p_email: email });
    if (error) throw error;
  };
  /* --- «Фразы на блокировке» (27.11.2026): история с телефона — в таблице fraza_istoriya; родная часть Android пишет её по
     ключу устройства (fraza_kluch), который ей передаёт ссылка из PWA (andrUrl). Кэш — на устройстве, под id человека.
     ?dev — пример из набора фраз (build/fraza), чтобы проверить без сервера --- */
  EK.frazaKluch = async () => {
    const k = K('fraza.kluch'), v = readJ(k);
    if (v || DEV || EK.guest || !navigator.onLine) return v || (DEV ? '00000000-0000-4000-8000-000000000000' : null);
    const { data, error } = await sb.rpc('fraza_kluch');
    if (error) { console.warn('fraza_kluch', error); return null; }
    writeJ(k, data); return data;
  };
  /* ключ блокировки другого ученика — заранее: при переключении телефон получает его в самом нажатии */
  EK.frazaKluchi = async () => {
    for (const { id } of EK.profili) {
      const k = 'ekmafisi.' + id + '.fraza.kluch'; if (DEV || id === EK.uid || readJ(k) || !navigator.onLine) continue;
      const { data, error } = await sb.rpc('fraza_kluch').setHeader('x-profil', id); if (!error) writeJ(k, data);
    }
  };
  EK.frazaIstKesh = () => (EK.uid ? readJ(K('fraza.ist')) : null) || [];
  EK.frazaIst = async () => {
    if (EK.guest) return [];
    if (DEV) {
      const s = await (await fetch('../build/fraza/slovar-el.json')).json(), t0 = Date.parse('2026-11-20T08:00:00Z');
      return s.slice(200, 260).map((x, i) => ({ id: 'dev' + i, lang: 'el', f: x.f, ru: x.ru, podpis: x.l, ist: 'slovar', zv: x.z,
        pokazov: 1 + i % 3, zvukov: i % 4 === 0 ? 2 : 0, zvezda: i % 9 === 0, pervyj: new Date(t0 + i * 36e5).toISOString(), poslednij: new Date(t0 + i * 36e5).toISOString() }));
    }
    if (!navigator.onLine) return EK.frazaIstKesh();
    const { data, error } = await sb.from('fraza_istoriya').select('id,lang,f,ru,podpis,ist,zv,pokazov,zvukov,zvezda,pervyj,poslednij').order('pervyj').limit(5000);
    if (error) { console.warn('fraza_istoriya', error); return EK.frazaIstKesh(); }
    writeJ(K('fraza.ist'), data); return data;
  };
  async function checkAdmin() {
    if (EK.uid !== EK.acct) { EK.admin = false; return; }  /* «Пользователи» — только в профиле самого владельца */
    const k = K('admin');
    EK.admin = DEV || readJ(k) === true;
    if (DEV || EK.guest || !navigator.onLine) return;
    const { data, error } = await sb.rpc('is_admin');
    if (!error) { EK.admin = data === true; writeJ(k, EK.admin); }
  }
  /* вернулся — подтянуть; ушёл — отправить. setTimeout 0: сперва обработчики app.js (кусок времени в очередь, vrFlush), потом
     отправка — прежде последний кусок минут ждал следующего открытия: свёрнутую вкладку Android замораживает раньше 1,5 с */
  document.addEventListener('visibilitychange', () => setTimeout(sync, 0));
  addEventListener('pagehide', () => setTimeout(sync, 0));
  /* открыто — раз в 30 с подтянуть с других устройств (было 2 мин, 12.12.2026); главный путь — Realtime ниже */
  setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine) sync(); }, 30000);
  /* Realtime (12.12.2026, Ваше слово: «можно сделать, чтобы быстрее»): сервер сам говорит об изменении в log, progress,
     settings этого человека (публикация supabase_realtime, RLS — только своё) → тот же sync через 0,4 с; своё эхо
     (2,5 с после своей отправки) не зовёт. Связь порвалась — клиент переподключается сам; опрос остаётся запасным */
  let rtT = 0;
  EK.realtime = () => {
    if (DEV || !sb || EK.guest || !EK.uid || ONLY_LEX || EK.rt) return;
    const go = () => { if (Date.now() - ownT < 2500) return; clearTimeout(rtT); rtT = setTimeout(sync, 400); };
    const f = 'user_id=eq.' + EK.uid;
    EK.rt = sb.channel('sync-' + EK.uid)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'log', filter: f }, go)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'progress', filter: f }, go)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settings', filter: f }, go)
      .subscribe(st => { if (st === 'SUBSCRIBED') sync(); });  /* (пере)подключился — догнать пропущенное */
  };
  addEventListener('online', () => sync());
  addEventListener('offline', () => setStatus('offline'));

  EK.signOut = async () => {
    try { await sync(); } catch (e) {}
    localStorage.removeItem(UKEY);
    if (sb) await sb.auth.signOut({ scope: 'local' }).catch(() => {});
    sessionStorage.removeItem('ekmafisi.dev'); sessionStorage.removeItem('ekmafisi.gost');
    location.replace(location.pathname);
  };

  /* --- запуск --- */
  function runApp() {
    screen('none');
    const s = document.createElement('script'); s.src = C.main || 'app.js';
    document.body.appendChild(s);
  }
  function gate(msg, withOut) {
    screen('gate'); $('gateMsg').textContent = msg;
    $('gateOut').classList.toggle('hidden', !withOut);
  }
  $('gateOut').onclick = () => EK.signOut();
  $('gateRetry').onclick = () => location.reload();
  /* вход Google — с экрана входа «Словаря» (#loginBtn) и из настроек Экмафиси (EK.signIn); вернётся сюда же с ?code= */
  EK.signIn = async () => {
    if (DEV) return;
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
    if (error) throw error;
  };
  if ($('loginBtn')) $('loginBtn').onclick = async () => {
    $('loginBtn').disabled = true;
    try { await EK.signIn(); } catch (e) { $('loginBtn').disabled = false; $('loginErr').textContent = 'Не вышло: ' + e.message; }
  };

  /* --- вход в значок айфона без пароля (01.01.2027, docs/vhod-ajfon.md): у приложения с экрана «Домой» своё хранилище, вход из
     Safari оно не видит. Страница ?vhod в браузере: вход Google, где аккаунт уже есть, → одноразовый ключ (функция vhod) →
     «Скопировать»; в значке — «Вставить вход из браузера» (EK.vhodKlyuch). Прежний вход Google не меняется --- */
  const VHOD = 'ekmafisi.vhod', KLYUCH = 'ekmafisi-vhod:';
  const vhodNado = hasCode => !ONLY_LEX && !DEV && !!$('vhod') && !navigator.standalone && (new URLSearchParams(location.search).has('vhod') || (sessionStorage.getItem(VHOD) === '1' && hasCode));
  EK.vhodIos = navigator.standalone === true;  /* значок на айфоне */
  /* один вход на все приложения (01.01.2027): в одном браузере сессия общая (один адрес github.io), а у каждого значка на айфоне
     хранилище своё. Два пути: «Скопировать вход» в значке Экмафиси → вставить в другом; и метка: при «На экран „Домой“» iOS
     (с 17.2) копирует в новый значок только cookie, поэтому вошедший в браузере держит там свежий одноразовый ключ на час */
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const KUKA = 'ekmafisi_vhod', kuka = (v, t) => { document.cookie = `${KUKA}=${v}; path=/; max-age=${t}; secure; samesite=strict`; };
  const vhodDat = async () => {
    const { data, error } = await sb.functions.invoke('vhod', { body: {} });
    if (error || !data || !data.klyuch) throw error || new Error('ключ не получен');
    return data.klyuch;
  };
  const poKlyuchu = k => sb.auth.verifyOtp({ token_hash: k, type: 'email' });
  let kukaT = 0;
  function kukaPolozhit() {
    if (DEV || !IOS || EK.vhodIos || !EK.email || EK.guest || document.visibilityState !== 'visible' || !navigator.onLine || Date.now() - kukaT < 50 * 60e3) return;
    kukaT = Date.now(); vhodDat().then(k => kuka(k, 3600)).catch(() => {});
  }
  document.addEventListener('visibilitychange', kukaPolozhit);
  async function kukaVzyat() {  /* значок открыт впервые: ключ приехал из браузера */
    const m = EK.vhodIos && navigator.onLine && document.cookie.match(/(?:^|; )ekmafisi_vhod=([\w-]{20,200})/);
    if (!m) return null;
    kuka('', 0);
    const { data } = await srok(poKlyuchu(m[1]), 8000).catch(() => ({}));
    return (data && data.session) || null;
  }
  EK.vhodTekst = async () => KLYUCH + await vhodDat();
  EK.vhodKlyuch = async text => {
    const m = String(text || '').trim().match(/^ekmafisi-vhod:([\w-]{20,200})$/);
    if (!m) throw new Error('это не ключ входа, скопируйте его в браузере ещё раз');
    const { error } = await poKlyuchu(m[1]);
    if (error) throw new Error(error.code === 'otp_expired' || /expired|invalid/i.test(error.message) ? 'ключ уже использован или устарел, возьмите новый' : error.message);
    location.replace(location.pathname);
  };
  async function vhodEkran(session) {
    ['login', 'gate'].forEach(x => $(x).classList.add('hidden')); $('vhod').classList.remove('hidden');
    sessionStorage.removeItem(VHOD); history.replaceState(history.state, '', location.pathname + '?vhod');
    const msg = (t, e) => { $('vhodMsg').textContent = t; $('vhodErr').textContent = e || ''; };
    const btn = (t, f) => { $('vhodBtn').textContent = t; $('vhodBtn').disabled = !f; $('vhodBtn').onclick = f; };
    $('vhodOut').classList.toggle('hidden', !session);
    $('vhodOut').onclick = async () => { localStorage.removeItem(UKEY); await sb.auth.signOut({ scope: 'local' }).catch(() => {}); location.reload(); };
    if (!session) {
      msg('Войдите здесь, и вход можно будет перенести в приложение на экране «Домой».');
      return btn('Войти через Google', async () => {
        $('vhodBtn').disabled = true; sessionStorage.setItem(VHOD, '1');  /* Google вернёт на адрес без ?vhod */
        try { await EK.signIn(); } catch (e) { $('vhodBtn').disabled = false; $('vhodErr').textContent = 'Не вышло: ' + e.message; }
      });
    }
    msg(`Вы вошли: ${session.user.email}. Готовлю ключ…`); btn('Скопировать вход', null);
    /* ключ — заранее: Safari даёт писать в буфер только сразу по нажатию */
    let klyuch, error; try { klyuch = await vhodDat(); } catch (e) { error = e; }
    if (!klyuch) {
      const net = error && error.context && error.context.status === 403;
      msg(`Вы вошли: ${session.user.email}.`, net ? 'Этого адреса нет в списке своих.' : 'Ключ не получен. Попробуйте ещё раз.');
      return btn('Ещё раз', () => location.reload());
    }
    msg(`Вы вошли: ${session.user.email}. Скопируйте вход и вставьте его в приложении: «Настройки», «Вставить вход из браузера».`);
    btn('Скопировать вход', async () => {
      try { await navigator.clipboard.writeText(KLYUCH + klyuch); msg('Скопировано. Откройте приложение с экрана «Домой»: «Настройки», «Вставить вход из браузера». Ключ действует один раз и не дольше часа.'); }
      catch (e) { $('vhodErr').textContent = 'Не скопировалось. Нажмите ещё раз.'; }
    });
  }

  /* гость: email — вошёл, но адреса нет в списке (null — не входил); прогресс — под общим id «gost» на этом устройстве */
  function guest(email) {
    EK.guest = true;
    return start({ id: 'gost', email: email || null });
  }
  async function start(u) {
    EK.acct = EK.uid = u.id; EK.email = u.email; kukaPolozhit();
    if (!EK.guest) { profilVybrat(); EK.profiliObnovit().catch(e => console.warn('профили', e)); }
    if (ONLY_LEX) return runApp();
    checkAdmin().catch(() => {});
    const zhdu = setTimeout(() => gate('Связь медленная, загружаю…', false), 2500);  /* не пустой экран */
    try { EK.lib = await srok(loadLibrary(), 30000); clearTimeout(zhdu); }
    catch (e) {
      clearTimeout(zhdu);
      console.warn('library', e);
      return gate(navigator.onLine ? 'Тексты не загрузились. Попробуйте ещё раз.' : 'Нет сети, а тексты на этом телефоне ещё не загружались. Откройте приложение один раз со связью.', !EK.guest || !!EK.email);
    }
    runApp();
  }

  (async () => {
    if (DEV) return DEV_GOST ? guest(null) : start({ id: 'dev', email: 'проверка без входа' });
    const known = readJ(UKEY);
    const hasCode = new URLSearchParams(location.search).has('code');
    if (!navigator.onLine && known && !hasCode) return start(known);  /* без сети — тем, кто уже входил здесь */
    const timeout = new Promise(r => setTimeout(() => r({ data: { session: null }, timeout: true }), 8000));
    const res = await Promise.race([sb.auth.getSession(), timeout]);
    if (hasCode) history.replaceState(history.state, '', location.pathname + location.hash);  /* ?code= после входа — из адреса вон */
    const session = (res.data && res.data.session) || (res.timeout ? null : await kukaVzyat());
    if (vhodNado(hasCode)) return vhodEkran(session);
    if (!session) {
      if (known && (res.timeout || !navigator.onLine)) return start(known);
      return guest(null);
    }
    const u = { id: session.user.id, email: session.user.email };
    if (!known || known.id !== u.id) {  /* первый вход этого человека здесь — допуск спросить у сервера */
      const { data: ok, error } = await sb.rpc('is_allowed');
      if (error) return gate('Сервер не ответил. Попробуйте ещё раз.', true);
      if (!ok) return guest(u.email);
    }
    writeJ(UKEY, u);
    start(u);
  })();
})();
