/* Экмафиси — логика приложения (из пробной страницы). Грузится из sync.js, когда вход проверен и список текстов есть:
   EK.lib — тексты, EK.uid — кто вошёл, EK.content(путь) — файл из закрытого хранилища (с кэшем), EK.queue* — отправка. */
const LIB = EK.lib;
const LEVELS = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
const MODE_NAME = { skor: 'Повторение', bt: 'Обратный перевод', ves: 'Весь текст', soberi: 'Собери', glagoly: 'Неправильные глаголы' };  /* ключ skor — прежнее имя «Скороговорки»: так в настройках и адресах */
/* язык материала: текст фразы — поле t (прежние греческие материалы — el), порядок форм глагола и надписи — по языку */
const LANGS = {
  el: { name: 'греческий', chip: 'ΕΛ', say: 'по-гречески', to: 'на греческий', forms: ['present', 'imperfect', 'aorist', 'future'] },
  en: { name: 'английский', chip: 'EN', say: 'по-английски', to: 'на английский', forms: ['base', 'past', 'participle'] },
  /* итальянский (1.01.2027): ключи форм те же, что у английского, в них — инфинитив · настоящее (io) · причастие: andare · vado · andato */
  it: { name: 'итальянский', chip: 'IT', say: 'по-итальянски', to: 'на итальянский', forms: ['base', 'past', 'participle'] }
};
const LG = m => LANGS[m.lang] || LANGS.el;
/* флаг языка — на полке и в настройках «Язык изучения»; нажатие — другой язык */
/* флаги — рисунками (решение В, 29.11.2026): эмодзи в Windows — буквами «GR», и рисуются системой по-разному */
const FLAG = {
  el: '<svg viewBox="0 0 27 18" aria-hidden="true"><rect width="27" height="18" fill="#fff"/><path d="M0 0h27v2H0zM0 4h27v2H0zM0 8h27v2H0zM0 12h27v2H0zM0 16h27v2H0z" fill="#0d5eaf"/><rect width="10" height="10" fill="#0d5eaf"/><path d="M4 0h2v10H4zM0 4h10v2H0z" fill="#fff"/></svg>',
  en: '<svg viewBox="0 0 60 40" aria-hidden="true"><rect width="60" height="40" fill="#012169"/><path d="M0 0l60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0l60 40M60 0L0 40" stroke="#c8102e" stroke-width="3"/><path d="M30 0v40M0 20h60" stroke="#fff" stroke-width="12"/><path d="M30 0v40M0 20h60" stroke="#c8102e" stroke-width="7"/></svg>',
  it: '<svg viewBox="0 0 27 18" aria-hidden="true"><rect width="27" height="18" fill="#fff"/><path d="M0 0h9v18H0z" fill="#008c45"/><path d="M18 0h9v18h-9z" fill="#cd212a"/></svg>'
};
document.querySelectorAll('[data-flag]').forEach(e => e.innerHTML = FLAG[e.dataset.flag]);
/* один изучаемый язык у каждого ученика (1.01.2027); второго языка нет (2.01.2027): двое учат на одном устройстве — у каждого
   свой профиль, вход по нику (docs/profili.md) */
const moiYaz = () => [G.lang].filter(Boolean);
const SLV_YAZ = ['el', 'en', 'it'];  /* языки со своим словарём (app/slovar.js: Slovar — греческий, Slovar.yazyk('en') — английский, 27.11.2026) */
const TX = p => p.t ?? p.el;
const TTL = m => m.title_t ?? m.title_el;
const AUTHOR = m => m.source.author_ru || m.source.author;
/* полка: сначала по языку (греческий, английский), внутри — по уровню; одинаковые — в порядке сборки */
const LORD = Object.keys(LANGS);
LIB.sort((a, b) => (LORD.indexOf(a.lang) - LORD.indexOf(b.lang)) || (LEVELS[a.level] || 9) - (LEVELS[b.level] || 9));
/* фразы с экрана блокировки в тренировке (Ваше слово 27.11.2026) — свой «блок» на каждый язык, не на полке (раздел «Фразы с блокировки») */
const BLOK = Object.keys(LANGS).map(lang => ({ id: 'blok-' + lang, lang, blok: true, cut: 1, level: '', title: 'Фраза с блокировки', title_t: 'Фраза с блокировки',
  source: { author: '', channel: '' }, audio: { layer: 'blok' }, phrases: [], lexicon: {}, chunks: [[]], idioms: [] }));
const blokOf = lang => BLOK.find(b => b.lang === (lang || 'el'));
const findMat = id => LIB.find(m => m.id === id) || BLOK.find(m => m.id === id);
const now = () => new Date().toISOString();
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });

/* --- хранение: сначала на устройстве, под id человека; всякое изменение — в очередь на отправку (sync.js) --- */
const SKEY = 'ekmafisi.settings';
const userKey = k => k.replace(/^ekmafisi\./, 'ekmafisi.' + EK.uid + '.');
const read = k => { try { return JSON.parse(localStorage.getItem(userKey(k)) || 'null'); } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem(userKey(k), JSON.stringify(v)); } catch (e) {} };
/* скорость — лесенка 0,8 · 1 · 1,5 · 2, везде одна */
const RATES = [0.8, 1, 1.5, 2];
let G = Object.assign({ rate: 1, last: null, mode: 'skor', theme: 'auto', btN: 3 }, read(SKEY) || {});
/* профиль впервые на этом устройстве — его язык (у владельца тоже: до профилей здесь мог остаться язык ученика) */
if (EK.profil && G.prof !== EK.profil.id) { G.prof = EK.profil.id; G.lang = EK.profil.yaz; delete G.vtor; delete G.para; try { localStorage.setItem(userKey(SKEY), JSON.stringify(G)); } catch (e) {} }
if (!RATES.includes(G.rate)) G.rate = G.rate < 1 ? 0.8 : 1;
/* настройки на сервере — по ключу { v, t }: rate, mode, theme, last, btN (фраз за раз в «Обратном переводе»); pos.<текст> — где остановился; flags — «Неверно?» */
/* язык обучения — lang; последний текст (карточка сверху полки) — свой у каждого языка: last.el, last.en */
/* lvOff.<язык> — уровни, выключенные учеником: на полке их нет (хранятся выключенные, не включённые — новый уровень появится сам) */
/* язык и режим — свои у каждого устройства (29.11.2026, Ваше слово: на телефоне Вы — греческий, ребёнок на других — английский;
   общий вход не должен перебрасывать язык) */
const G_SYNC = ['rate', 'theme', 'btN', ...Object.keys(LANGS).flatMap(l => ['last.' + l, 'lvOff.' + l])];
if (G.last) { const m0 = LIB.find(m => m.id === G.last); if (m0 && !G['last.' + m0.lang]) G['last.' + m0.lang] = G.last; delete G.last; }  /* прежний общий last */
const lastId = () => G.lang && G['last.' + G.lang];
const levelsOf = lang => [...new Set(LIB.filter(m => m.lang === lang).map(m => m.level))].sort((a, b) => (LEVELS[a] || 9) - (LEVELS[b] || 9));
const lvOff = lang => G['lvOff.' + lang] || [];
const onShelf = m => m.lang === G.lang && !lvOff(m.lang).includes(m.level);
const TKEY = 'ekmafisi.settings.t';
function setSynced(key, v) {  /* отправить ключ, если значение изменилось с прошлой отправки */
  const T = read(TKEY) || {};
  /* ключ впервые на этом устройстве — значение «давнее»: сервер, если там новее, его заменит, а не наоборот */
  if (!T[key]) { T[key] = { v, t: EPOCH }; write(TKEY, T); return; }
  if (JSON.stringify(T[key].v) === JSON.stringify(v)) return;
  T[key] = { v, t: now() }; write(TKEY, T); EK.queueSettings(key, v, T[key].t);
}
const EPOCH = '1970-01-01T00:00:00.000Z';
G_SYNC.forEach(k => setSynced(k, G[k]));
const saveG = () => { write(SKEY, G); G_SYNC.forEach(k => setSynced(k, G[k])); };
const progOf = m => {  /* прогресс прежней нарезки (cut) к новым фразам не относится — начинаем заново */
  const v = read('ekmafisi.' + m.id);
  return Object.assign({ colors: {}, written: {}, ts: {}, log: [], skorAt: 0, btAt: 0, btI: null, resetAt: '' }, v && (v.cut || 1) === (m.cut || 1) ? v : {});
};
const writeProg = (m, s) => write('ekmafisi.' + m.id, { cut: m.cut || 1, colors: s.colors, written: s.written, ts: s.ts, log: s.log, skorAt: s.skorAt, btAt: s.btAt, btI: s.btI, resetAt: s.resetAt });

let M = null, P = [], CHUNKS = [], S = null;
const save = () => { writeProg(M, S); setSynced('pos.' + M.id, { skorAt: S.skorAt, btAt: S.btAt, btI: S.btI }); };
/* фраза изменилась (цвет или написанное) — строка «человек × текст × фраза» с временем изменения */
function touch(m, s, pid) {
  s.ts[pid] = now();
  EK.queueProgress({ lang: m.lang || 'el', text_id: m.id, phrase_id: pid, cut: m.cut || 1, color: s.colors[pid] || null, written: s.written[pid] || null, updated_at: s.ts[pid] });
}
function logAdd(m, s, e) {  /* журнал: только добавление; id — чтобы два устройства не задвоили запись */
  const id = uuid(), at = now();
  s.log.push(Object.assign({ id, t: at.slice(0, 16) }, e));
  EK.queueLog({ id, at, kind: 'mark', lang: m.lang || 'el', text_id: m.id, phrase_id: e.p, mode: e.m, color: e.c || null });
}
/* «Повторение» → ✓ «пройдено»: отметка без оценки (первая проверка письмом — на следующий день) */
function passed(i) { logAdd(M, S, { p: P[i].id, c: null, m: 'povt' }); save(); }
/* «выучено» — значок на фразе: оценка «легко» (Easy), фраза один раз вернётся проверкой примерно через две недели.
   Снять — та же кнопка: в журнал «unlearn», цвет — каким был до значка */
const isLearned = (s, pid) => { let v = false; s.log.forEach(x => { if (x.p === pid && (x.m === 'learned' || x.m === 'unlearn')) v = x.m === 'learned'; }); return v; };
/* «выучено» и не проваленное с тех пор — режимы её пропускают */
const skipped = (s, pid) => isLearned(s, pid) && s.colors[pid] === 'g';
/* цвет фразы перед последней отметкой m (learned, self) — по журналу, как его ставил mark: снятие возвращает свой цвет, даже пустой */
function colorBefore(pid, m) {
  let cut = -1, col = null;
  S.log.forEach((x, k) => { if (x.p === pid && x.m === m) cut = k; });
  S.log.slice(0, cut).forEach(x => { if (x.p !== pid) return; if (['learned', 'unlearn', 'self', 'unself'].includes(x.m)) col = x.c || null; else if (x.c) col = x.c; });
  return col;
}
function toggleLearned(i) {
  const pid = P[i].id;
  if (!isLearned(S, pid)) { mark(i, 'g', 'learned'); return true; }
  mark(i, colorBefore(pid, 'learned'), 'unlearn'); return false;
}
const ICO_LRN = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9.5 12 5l10 4.5L12 14z"/><path d="M6 11.5V16c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.5"/><path d="M22 9.5V15"/></svg>';
const lrnBtn = (cls, i) => `<button class="${cls}" data-lrn="${i}" aria-pressed="${isLearned(S, P[i].id)}" aria-label="Выучено — уже знаю">${ICO_LRN}</button>`;
/* «трудно» и «не знаю» — отметки самому себе (Ваше слово, 7 ноября 2026): подсмотрел и перевёл — а сам знает, что не знает.
   Цвет y/r в журнал с режимом self, для FSRS — Hard/Again (не знаю — вернётся завтра). Нажата отметка, поставленная сегодня,
   если после неё не было другой оценки; повторное нажатие снимает (unself) — цвет каким был до неё */
const selfOf = (s, pid) => {
  let v = null, t = '';
  s.log.forEach(x => { if (x.p !== pid) return; if (x.m === 'self') { v = x.c; t = x.t; } else if (x.c || ['unself', 'learned', 'unlearn'].includes(x.m)) v = null; });
  return v && dayOf(tOf({ t })).getTime() === dayOf(Date.now()).getTime() ? v : null;
};
function toggleSelf(i, c) {
  const pid = P[i].id;
  if (selfOf(S, pid) === c) { mark(i, colorBefore(pid, 'self'), 'unself'); return; }
  if (isLearned(S, pid)) toggleLearned(i);  /* «выучено» и «не знаю» вместе не бывают */
  mark(i, c, 'self');
}
function paintMarks() {
  document.querySelectorAll('[data-lrn]').forEach(b => b.setAttribute('aria-pressed', String(isLearned(S, P[+b.dataset.lrn].id))));
  document.querySelectorAll('[data-self]').forEach(b => b.setAttribute('aria-pressed', String(selfOf(S, P[+b.dataset.self].id) === b.dataset.c)));
}
const paintLrn = paintMarks;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-lrn]'), y = e.target.closest('[data-self]'); if ((!b && !y) || !M) return;
  e.stopPropagation();
  if (b) { const on = toggleLearned(+b.dataset.lrn); click(b); buzz(on ? 14 : 6); }
  else {
    const i = +y.dataset.self; toggleSelf(i, y.dataset.c); click(y); buzz(8);
    if (shown('bt')) {  /* отметку сняли после сверки — в силе снова оценка сверки */
      bt.self[i] = true;
      if (bt.held[i] && !selfOf(S, P[i].id)) { delete bt.held[i]; mark(i, bt.res[i].g, 'bt'); }
    }
  }
  paintMarks();
  if (shown('home')) renderHome();
  if (shown('frazy')) renderFrazy();
});
/* отклик успеха (решение А): короткий «щелчок» значка и лёгкая вибрация телефона; при «меньше движения» — без щелчка */
const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
const click = el => { if (el && el.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(.78)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
const buzzGrade = gs => buzz(gs.every(g => g === 'g') ? 14 : gs.includes('r') ? [18, 70, 18] : 10);  /* сверка: всё верно — щелчок; ошибка — двойной */
function mark(i, c, mode) {  /* c — g/y/r; null — без цвета («выучено» снято, а цвета до него не было) */
  if (c) S.colors[P[i].id] = c; else delete S.colors[P[i].id];
  touch(M, S, P[i].id);
  logAdd(M, S, { p: P[i].id, c, m: mode });
  save(); paintWok();
}

/* --- звук: файл текста — из закрытого хранилища при первом открытии, дальше — из кэша устройства --- */
const audio = new Audio(); audio.preload = 'auto';
const blobs = {};
let audioReady = Promise.resolve();
function loadAudio(m) {
  const show = on => $('loading').classList.toggle('hidden', !on);
  if (m.blok) { show(false); return (audioReady = Promise.resolve()); }  /* у фраз с блокировки звук свой у каждой — blokSrc */
  if (blobs[m.id]) { audio.src = blobs[m.id]; show(false); return (audioReady = Promise.resolve()); }
  show(true); $('loading').textContent = 'Загружаю звук…';
  return (audioReady = EK.content(m.audio.file).then(r => r.blob())
    .then(b => { blobs[m.id] = URL.createObjectURL(b); if (M === m) audio.src = blobs[m.id]; show(false); })
    .catch(() => { $('loading').textContent = navigator.onLine ? 'Звук не загрузился. Откройте текст снова.' : 'Нет сети: звук этого текста ещё не загружался.'; }));
}
let stopAt = null, onEnd = null, raf = 0, seqToken = 0;
/* «▶» — и пауза: owner — кнопка или строка, что сейчас звучит; повторное нажатие на неё ставит паузу, ещё одно — продолжает с того же места */
let owner = null, paused = false, seqActive = false, heldNext = null;
/* кнопка звука — значок без слова: ▶ или, пока звучит, ⏸ */
const ICO = d => `<svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICO_PLAY = ICO('<path d="M6.5 3.2v17.6L21 12z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>');
const ICO_PAUSE = ICO('<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor"/>');
function paintOwner() {
  document.querySelectorAll('.ic.play').forEach(b => {
    const on = b === owner && (stopAt !== null || seqActive) && !paused;
    if (b.dataset.on !== String(on)) { b.dataset.on = String(on); b.querySelector('.gl').innerHTML = playInner(on); }
    if (b !== owner) ring(b, 0);
  });
}
/* кольцо вокруг кнопки звука — ход звучащей фразы (решение Б, проба 29.11.2026): доля 0…1 */
const RING_C = 201;
const ring = (b, f) => { const c = b && b.querySelector && b.querySelector('.ring circle'); if (c) c.style.strokeDashoffset = RING_C * (1 - Math.max(0, Math.min(1, f))); };
let curAt = 0;
function tick() {
  if (stopAt !== null && isFinite(stopAt) && owner) ring(owner, (audio.currentTime - curAt) / (stopAt - curAt || 1));
  if (stopAt !== null && audio.currentTime >= stopAt) {
    audio.pause(); stopAt = null; const f = onEnd; onEnd = null; f && f();
    if (!seqActive && stopAt === null) owner = null;
    paintOwner(); return;
  }
  if (stopAt !== null && !paused) raf = requestAnimationFrame(tick);
}
/* запасная остановка: rAF спит в фоне и на погасшем экране, timeupdate — нет; опоздание ≤ 0,25 с уходит в тишину после фразы */
audio.addEventListener('timeupdate', () => { if (stopAt !== null && audio.currentTime >= stopAt) { cancelAnimationFrame(raf); tick(); } });
audio.addEventListener('ended', () => { if (stopAt !== null && !tts) { stopAt = 0; cancelAnimationFrame(raf); tick(); } });  /* фраза — целый файл (пример словаря) */
function stop() {
  if (tts || ttsHeld) { tts = ttsHeld = null; speechSynthesis.cancel(); }
  seqToken++; cancelAnimationFrame(raf); audio.pause(); stopAt = null; onEnd = null;
  owner = null; paused = false; seqActive = false; heldNext = null; paintOwner();
  document.querySelectorAll('.playing').forEach(e => e.classList.remove('playing'));
}
function pause() {
  paused = true; cancelAnimationFrame(raf); audio.pause();
  if (tts) { ttsHeld = tts; tts = null; speechSynthesis.cancel(); }  /* голос телефона на паузе ненадёжен — продолжаем фразу заново */
  paintOwner();
}
function resume() {
  paused = false;
  if (heldNext) { const f = heldNext; heldNext = null; f(); }
  else if (ttsHeld) { const t = ttsHeld; ttsHeld = null; ttsSay(t.i, t.rate, t.done); }
  else if (stopAt !== null) { const pr = audio.play(); if (pr && pr.catch) pr.catch(() => {}); raf = requestAnimationFrame(tick); }
  paintOwner();
}
/* нажатие на el: звучит el — пауза; на паузе — дальше; иначе — начать заново (start) */
function toggle(el, start) {
  if (owner === el && (stopAt !== null || seqActive)) { paused ? resume() : pause(); return; }
  start();
}
function playBy(el, i, rate, done) { stop(); owner = el; playOne(i, rate, done); paintOwner(); }
/* звук текста загружен и файл открыт (есть длительность): раньше ▶ сразу после открытия нового текста, пока звук
   грузился, считал фразы сыгранными — терялась первая фраза или её начало (Ваше замечание, 25.11.2026); ждём
   загрузку, а метаданные — не дольше 1,5 с (iOS без касания может не открыть файл до play) */
function audioOpen() {
  return audioReady.then(() => audio.readyState >= 1 ? null : new Promise(r => {
    const f = () => { audio.removeEventListener('loadedmetadata', f); clearTimeout(t); r(); };
    const t = setTimeout(f, 1500); audio.addEventListener('loadedmetadata', f);
  }));
}
/* голос телефона — только запасной, когда звука нет или он не скачался (выбора голоса нет с 28.11.2026: играет то, что озвучено).
   stopAt = Infinity — «звучит» для всей машины ▶/⏸, конец — по концу реплики */
let tts = null, ttsHeld = null;
function ttsSay(i, rate, done) {
  const tok = seqToken, v = voiceOf(M.lang || 'el'), text = TX(P[i]), u = new SpeechSynthesisUtterance(text);
  u.voice = v; u.lang = v.lang; u.rate = rate;
  const me = tts = { i, rate, done, u };
  stopAt = Infinity; onEnd = done || null;
  let t = 0;
  const fin = () => {
    clearTimeout(t); if (tts !== me || tok !== seqToken) return;
    tts = null; stopAt = null; const f = onEnd; onEnd = null; f && f();
    if (!seqActive && stopAt === null) owner = null;
    paintOwner();
  };
  u.onend = u.onerror = fin;
  t = setTimeout(fin, (1500 + text.length * 90 / rate) * 2);  /* onend в Chrome на Android бывает не приходит */
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
function playOne(i, rate, done, waited) {
  cancelAnimationFrame(raf); audio.pause(); paused = false;
  if (M.blok) return blokPlay(i, rate, done);
  if (!blobs[M.id] || (audio.readyState < 1 && !waited)) {
    const tok = seqToken, m = M;
    audioOpen().then(() => {
      if (tok !== seqToken || M !== m) return;   /* пока ждали — остановили или открыли другой текст */
      if (blobs[M.id]) playOne(i, rate, done, true); else stop();   /* звук не загрузился — сообщение уже на экране */
    });
    return;
  }
  audio.defaultPlaybackRate = rate; audio.playbackRate = rate;
  audio.preservesPitch = true; audio.webkitPreservesPitch = true;
  /* фразы лежат в файле подряд, каждая с затуханием и тишиной после: at — начало фразы в файле */
  audio.currentTime = P[i].at; curAt = P[i].at;
  stopAt = P[i].at + (P[i].end - P[i].start); onEnd = done || null;
  const pr = audio.play();
  if (pr && pr.catch) pr.catch(() => {});
  raf = requestAnimationFrame(tick);
}
function playSeq(el, idx, rate, markFn) {
  stop(); const tok = seqToken; let k = 0;
  owner = el; seqActive = true;
  const next = () => {
    if (tok !== seqToken) return;
    if (paused) { heldNext = next; return; }  /* пауза пришлась на промежуток между фразами */
    document.querySelectorAll('.playing').forEach(e => e.classList.remove('playing'));
    if (k >= idx.length) { seqActive = false; owner = null; paintOwner(); return; }
    const i = idx[k++]; markFn && markFn(i);
    playOne(i, rate, () => setTimeout(next, 450));
  };
  next(); paintOwner();
}

/* --- общее --- */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* голос телефона для языка (el, en, ru) */
const voiceOf = lang => (window.speechSynthesis ? speechSynthesis.getVoices() : []).find(v => new RegExp('^' + lang + '(-|_|$)', 'i').test(v.lang));
/* выбора голоса нет (Ваше слово 28.11.2026: «Выбор не нужен»): прежний ключ «Голос: телефона» на устройстве — стереть */
try { localStorage.removeItem('ekmafisi-golos'); } catch (e) {}
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11) ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? b : c;
const RATE_LBL = r => r === 1 ? 'оригинал' : String(r).replace('.', ',') + '×';
function counts(m, colors) {
  const c = { g: 0, y: 0, r: 0 };
  m.phrases.forEach(p => { const v = colors[p.id]; if (v) c[v]++; });
  return c;
}
/* счёт по цветам — цифрой рядом с квадратиком своего цвета; пустой квадратик — без цвета */
const squaresHtml = (c, n) => `<span class="sqs">${['g', 'y', 'r'].map(k => `<span class="sq"><i class="${k}"></i>${c[k]}</span>`).join('')}<span class="sq"><i></i>${n - c.g - c.y - c.r}</span></span>`;
const tallyHtml = (c, n) => ['g', 'y', 'r'].map(k => `<span style="width:${c[k] / n * 100}%;background:var(--${k})"></span>`).join('');

/* смена экрана (решение А, docs/dizajn.md): View Transitions — старый экран уходит, новый въезжает; вглубь — справа, назад
   (домик, системное «назад», «‹ Режим») — слева; название текста переезжает с карточки полки в заголовок и обратно.
   Подмена видимости — в обратном вызове перехода (кадром позже): содержимое нового экрана рисуется сразу, пока он скрыт;
   что требует видимого экрана (фокус в поле), — через afterShow. Без поддержки или при «меньше движения» — сразу, как раньше */
const SCREENS = ['shelf', 'tutor', 'settings', 'stat', 'nasluh', 'home', 'skor', 'bt', 'ves', 'check', 'words', 'slovar', 'soberi', 'sbgo', 'fraza', 'svoya', 'frazy', 'glagoly', 'glgo', 'itgl', 'itgo', 'elgl', 'elgo', 'sprav', 'instr'];
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
let vtTo = null, navDir = 'fwd', vtEl = null;  /* vtTo — экран, на который идёт переход; vtEl — нажатая карточка текста */
const vtQ = [];
const afterShow = fn => { if (vtTo) vtQ.push(fn); else fn(); };
function swapTo(id) {
  SCREENS.forEach(x => $(x).classList.toggle('hidden', x !== id));
  window.scrollTo(0, 0); topY = 0; $('top').classList.remove('away');
  /* на полке вместо домика — флаг изучаемого языка (нажатие — другой язык) */
  /* язык и тема — только в настройках, вместо счётчиков; на полке — без домика (12.12.2026) */
  const set = id === 'settings';
  $('goHome').classList.toggle('hidden', id === 'shelf');
  $('theme').classList.toggle('hidden', !set); $('setOpen').classList.toggle('hidden', set);
  paintWok(); paintDen();
}
function show(id) {
  vrTick();  /* время — тому экрану, что был */
  stop();
  if (id !== 'skor' && sk.back) { const b = sk.back; sk.back = null; if (M && M.blok) setText(b.id, true); }
  if (id !== 'nasluh') { nsStop(); NS.wasOn = false; nsDict(null); nsPopClose(); }
  const was = vtTo || SCREENS.find(x => !$(x).classList.contains('hidden')), dir = navDir; navDir = 'fwd';
  let morph = null;
  if (vtTo) vtTo = id;  /* переход уже идёт — он и покажет последний запрошенный экран */
  else if (was && was !== id && document.startViewTransition && !CALM.matches && document.visibilityState === 'visible') {
    vtTo = id; document.documentElement.dataset.dir = dir;
    if (was === 'shelf' && id === 'home') morph = () => [(vtEl && vtEl.isConnected ? vtEl : document.querySelector(`#shelf [data-id="${M.id}"]`) || {}).querySelector?.('.t'), $('hTitle')];
    if (was === 'home' && id === 'shelf') morph = () => [$('hTitle'), M && document.querySelector(`#shelf [data-id="${M.id}"] .t`)];
    /* страховка: кадры не идут (вкладка за другим окном, слабый телефон) — экран меняется сам, без движения, не позже 350 мс */
    let done = false;
    const upd = () => { if (done) return; done = true; const to = vtTo; vtTo = null; swapTo(to); vtQ.splice(0).forEach(f => f()); };
    const vt = document.startViewTransition(upd);
    vt.ready.catch(() => {}); vt.updateCallbackDone.catch(() => {});  /* пропущенный переход (страховка, новый поверх) — не ошибка */
    setTimeout(() => { if (!done) { try { vt.skipTransition(); } catch (e) {} upd(); } }, 350);
    vt.finished.finally(() => document.querySelectorAll('#shelf .t, #hTitle').forEach(e => { e.style.viewTransitionName = ''; }));
  } else swapTo(id);
  vtEl = null;
  paintWok();
  if (kopZhdet && id !== 'check' && id !== 'skor') blokPere();
  if (id === 'shelf') renderShelf();
  if (id === 'home') renderHome();
  if (id === 'settings') renderSettings();
  if (id === 'words') renderWords();
  if (id === 'stat') { ST.lang = G.lang || 'el'; renderStat(); EK.sync(); }  /* свежие занятия с других устройств — сразу */
  if (id === 'fraza') renderFraza();
  if (id === 'svoya') { $('svMsg').textContent = ''; renderSvoya(); }
  if (id === 'nasluh') nsOpen();
  if (window.Tyutor) Tyutor.naEkran(id);
  /* общий предмет перехода — только у двух названий: старое видно в старом снимке, новое — в новом */
  if (morph) morph().forEach(e => { if (e) e.style.viewTransitionName = 'ttl'; });
  vrTick();  /* сменился режим — кусок времени в журнал сразу */
}
const shown = id => vtTo ? id === vtTo : !$(id).classList.contains('hidden');

/* --- время занятий (docs/zamysel.md, «Статистика — решено 28 ноября 2026», решение 5): строка журнала kind = 'time' —
   режим (mode), текст (text_id), активные секунды (sec). Активно — экран виден и было касание за последние 60 с или звучит
   фраза; «На слух» — пока идёт (и на погасшем экране). Пишется кусками: при смене режима или текста, уходя со страницы
   и раз в 5 минут. Список на устройстве — ekmafisi.vremya (и строки с других устройств, EK.onRemote). */
const VKEY = 'ekmafisi.vremya';
let VR = { cur: null, key: '', sec: 0, last: Date.now() }, lastTouch = Date.now();
['pointerdown', 'keydown', 'wheel'].forEach(e => addEventListener(e, () => { lastTouch = Date.now(); }, { capture: true, passive: true }));
/* «пройдено фраз» за сегодня (Ваше слово 12.12.2026): каждое «Дальше» после ответа в упражнении — «Повторение» (✓), «Обратный
   перевод» (по фразам куска), «Проверка», «Собери», «Неправильные глаголы»; оценка не важна, одна фраза дважды — два. «На слух» — нет.
   У каждого устройства своё слагаемое (ключ настроек projdeno.<устройство>): телефон и компьютер складываются, не затирая друг друга */
const PKEY = 'ekmafisi.projdeno';
const DEV = (() => { let d = localStorage.getItem('ekmafisi.dev'); if (!d) { d = uuid().slice(0, 8); localStorage.setItem('ekmafisi.dev', d); } return d; })();
const EXER = ['skor', 'bt', 'check', 'sbgo', 'glgo', 'itgo', 'elgo'];
let phT0 = Date.now();  /* когда показана текущая фраза упражнения — на одну фразу не больше 4 минут времени */
const phNew = () => { phT0 = Date.now(); };
function projdeno(l) {
  const t0 = dayOf(Date.now()).getTime(), A = read(PKEY) || {};
  return Object.values(A).reduce((a, x) => a + (x && x.d === t0 ? x[l] || 0 : 0), 0);
}
function projti(l, n = 1) {
  const t0 = dayOf(Date.now()).getTime(), A = read(PKEY) || {};
  let o = A[DEV]; if (!o || o.d !== t0) o = A[DEV] = { d: t0 };
  o[l] = (o[l] || 0) + n; write(PKEY, A); setSynced('projdeno.' + DEV, o);
  phNew(); paintDen();
  if (window.Tyutor) Tyutor.shag();
}
/* минуты за сегодня по языку: журнал времени (кусками) + ещё не записанный кусок; сумма журнала — в запасе до новой записи */
let tdBase = null;
function secToday(l) {
  const t0 = dayOf(Date.now()).getTime(), key = l + t0;
  if (!tdBase || tdBase.key !== key) tdBase = { key, s: (read(VKEY) || []).reduce((a, x) => a + (x.lang === l && x.s > 0 && x.t && tOf(x) >= t0 ? x.s : 0), 0) };
  return tdBase.s + (VR.cur && VR.cur.lang === l ? VR.sec : 0);
}
/* шапка: «40 фраз · 25 мин» — зелёным без обводки, рядом со словами в обводке; нажатие — «Статистика». В настройках не показывается */
function paintDen() {
  const b = $('den'), l = G.lang, on = !!l && !shown('settings');
  const n = on ? projdeno(l) : 0, m = on ? Math.round(secToday(l) / 60) : 0;
  const t = [n && `${n} ${plural(n, 'фраза', 'фразы', 'фраз')}`, m && fmtMin(m * 60)].filter(Boolean).join(' · ');
  /* не влезает (узкий экран, крупный шрифт, больше часа) — короче: «140 фр. · 1 ч 25» */
  const k = [n && `${n} фр.`, m && (m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч${m % 60 ? ' ' + (m % 60) : ''}`)].filter(Boolean).join(' · ');
  b.classList.toggle('hidden', !t);
  if (b.dataset.t !== t) {
    b.dataset.t = t; b.textContent = t; b.setAttribute('aria-label', 'Сегодня: ' + (n ? `пройдено ${t}` : t));
    if (t && b.scrollWidth > b.clientWidth + 1) b.textContent = k;
  }
}
$('den').onclick = () => { if (!shown('stat')) { push('stat'); show('stat'); } };
/* Ctrl+Enter (на Маке и ⌘+Enter) — главная кнопка видимого экрана (29.11.2026, Ваше слово: «Сверить» и все кнопки во всех режимах):
   «Сверить», после неё «Дальше» / «Следующая»; где «Дальше» нет («не знаю») — «Ещё раз»; в «Повторении» — ✓ «пройдено»;
   в «Весь текст» и «На слух» — ▶. В поле «Неверно?» — «Сохранить» */
addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
  const vis = b => b && !b.disabled && b.getClientRects().length > 0;
  const scr = [...document.querySelectorAll('main')].find(m => !m.classList.contains('hidden') && m.getClientRects().length);
  if (!scr) return;
  const box = e.target.closest && e.target.closest('#gFlagBox');
  const pick = box ? [box.querySelector('button')]
    : [...scr.querySelectorAll('.btn.primary'), $('sDone'), ...(['check', 'bt', 'sbgo'].includes(scr.id) ? scr.querySelectorAll('.card .btn') : []), ...scr.querySelectorAll('.ic.play')];
  const b = pick.find(x => vis(x) && scr.contains(x));
  if (b) { e.preventDefault(); b.click(); }
});
function vrState() {  /* что идёт сейчас: { lang, m — режим, x — текст } или null */
  /* (12.12.2026, Ваше слово) без единого нажатия — не больше 2 минут; пока играет звук — не больше 30 минут; на одну фразу
     упражнения — не больше 4 минут (дальше время стоит до «Дальше» или другой фразы) */
  const idle = Date.now() - lastTouch, snd = (stopAt !== null && !paused) || seqActive;
  if (shown('nasluh')) return NS.on && idle < 1800000 ? { lang: NS.lang || G.lang || 'el', m: 'nasluh', x: null } : null;
  if (document.visibilityState !== 'visible') return null;
  if (idle > (snd ? 1800000 : 120000)) return null;
  if (!snd && EXER.some(shown) && Date.now() - phT0 > 240000) return null;
  if (shown('check')) return { lang: G.lang || 'el', m: 'check', x: null };
  if (shown('sbgo')) return { lang: (go && go.lang) || G.lang || 'el', m: 'soberi', x: null };
  if (shown('elgl') || shown('elgo')) return { lang: 'el', m: 'glagoly', x: null };
  if (shown('glgo') || shown('itgl') || shown('itgo')) return { lang: shown('glgo') ? 'en' : 'it', m: 'glagoly', x: null };
  const md = ['home', 'skor', 'bt', 'ves', 'frazy'].find(shown);
  return md && M ? { lang: M.lang || 'el', m: md === 'frazy' ? 'home' : md, x: M.id } : null;  /* «Фразы» — в статистике «Список фраз», как раньше */
}
function vrFlush() {
  const c = VR.cur, s = Math.round(VR.sec); VR.sec = 0;
  if (!c || s < 3) return;
  const id = uuid(), at = now();
  EK.queueLog({ id, at, kind: 'time', lang: c.lang, text_id: c.x, mode: c.m, sec: s });
  const L = read(VKEY) || []; L.push({ id, t: at.slice(0, 16), lang: c.lang, m: c.m, x: c.x, s }); write(VKEY, L);
  tdBase = null;
}
function vrTick() {  /* прошедшее с прошлого раза — тому, что шло; сменилось — кусок в журнал */
  const t = Date.now();
  if (VR.cur) VR.sec += Math.min(t - VR.last, 65000) / 1000;  /* спящая вкладка: не больше минуты за раз */
  VR.last = t;
  const c = vrState(), key = c ? c.lang + '|' + c.m + '|' + (c.x || '') : '';
  if (key !== VR.key) { vrFlush(); VR.cur = c; VR.key = key; }
  else if (VR.sec >= 60) vrFlush();  /* кусок — минута (было 5 мин, 12.12.2026): минуты на другом устройстве — почти сразу */
  paintDen();
}
setInterval(vrTick, 5000);
document.addEventListener('visibilitychange', () => { vrTick(); if (document.visibilityState === 'hidden') vrFlush(); });
addEventListener('pagehide', () => { vrTick(); vrFlush(); });

/* --- переходы: каждый экран и окно — шаг в истории браузера, системное «назад» и «←» идут на шаг выше:
   полка ← текст (#id) ← режим (#id-skor, #id-bt) ← окно слова (значения, происхождение, история) */
const MODES = ['skor', 'bt', 'ves', 'frazy'];
const urlOf = h => h ? '#' + h : location.pathname + location.search;
const depth = () => (history.state && history.state.d) || 0;
const curHash = () => location.hash.slice(1);
let lastD = 0;  /* глубина прошлой записи: «назад» по истории — переход влево */
/* s — сколько шагов подряд в окне поверх (статья → таблицы → слово примера…): нажатие мимо окна снимает их все разом (Ваше слово 12.12.2026) */
function push(hash, sheet) {
  const pr = history.state && history.state.sheet, s = sheet && sheet.k !== 'nsd' && pr && pr.k !== 'nsd' ? (history.state.s || 1) + 1 : 1;
  history.pushState({ d: depth() + 1, sheet: sheet || null, s }, '', urlOf(hash)); lastD = depth(); navDir = 'fwd';
}
function goTo(fallback) { history.replaceState({ d: 0, sheet: null }, '', urlOf(fallback)); navDir = 'back'; applyLoc(); }
/* шаг истории не сдвинулся (запись потеряна при перезапуске окна, назад — тот же экран): кнопка не молчит, ведёт на fallback (09.12.2026) */
function backOr(n, fallback) { const from = location.href, d0 = depth(); history.go(-n); setTimeout(() => { if (location.href === from && depth() === d0) goTo(fallback); }, 400); }
function goBack(fallback) {  /* открыто ссылкой прямо сюда — шага назад в странице нет: подменяем запись на экран выше */
  if (depth() > 0) backOr(1, fallback); else goTo(fallback);
}
function goShelf() { const n = depth(); if (n > 0) backOr(n, ''); else goTo(''); }  /* на полку: все шаги назад до неё — системное «назад» потом не вернёт в занятие */
function parseHash(h) {
  if (['settings', 'stat', 'tutor', 'nasluh', 'check', 'words', 'soberi', 'sbgo', 'fraza', 'svoya', 'glagoly', 'glgo', 'itgo', 'elgo'].includes(h)) return { v: h };
  if (/^itgl(\/[1-5])?$/.test(h)) return { v: 'itgl', lv: h[5] ? +h[5] - 1 : null };
  if (/^elgl(\/([1-9]|10))?$/.test(h)) return { v: 'elgl', lv: h[5] ? +h.slice(5) - 1 : null };
  if (h === 'instr' || h.startsWith('instr/')) return { v: 'instr', gl: h.slice(6) };  /* #instr[/глава] — «Инструкция» */
  if (h === 'sprav' || h.startsWith('sprav/')) return { v: 'sprav', path: h.split('/').slice(1).filter(Boolean) };  /* #sprav[/глава[/правило]] — «Справочник» */
  if (h === 'slovar' || h.startsWith('slovar/')) {  /* #slovar/<лемма>[/tab|/etym|/pis|/skl] — статья, её таблицы или происхождение */
    const r = h.length > 7 ? decodeURIComponent(h.slice(7)) : null, m = r && r.match(/\/(tab|etym|hist|pis|skl)$/);
    return { v: 'slovar', l: m ? r.slice(0, -m[0].length) : r, m: m ? m[1] : null };
  }
  for (const v of MODES) if (h.endsWith('-' + v)) { const id = h.slice(0, -v.length - 1); if (LIB.some(m => m.id === id)) return { v, id }; }
  return LIB.some(m => m.id === h) ? { v: 'home', id: h } : { v: 'shelf' };
}
function applyLoc(force) {  /* force — первый вход: экран рисуется, даже если уже виден */
  const t = parseHash(curHash()), sh = history.state && history.state.sheet;
  if (['shelf', 'settings', 'stat', 'tutor', 'nasluh', 'words', 'fraza', 'svoya'].includes(t.v)) { if (force || !shown(t.v)) show(t.v); }
  else if (t.v === 'check') { if (force || !shown('check')) checkOpen(); }
  else if (t.v === 'slovar') { if (force || !shown('slovar')) show('slovar'); slvPokaz().show(t.l, t.m); }
  else if (t.v === 'soberi') { if (force || !shown('soberi')) soberiOpen(); }
  else if (t.v === 'sbgo') { if (force || !shown('sbgo')) sbGo(sbStep()); }
  else if (t.v === 'sprav') { if (force || !shown('sprav')) show('sprav'); spravRender(t.path); }
  else if (t.v === 'instr') { if (force || !shown('instr')) show('instr'); instrRender(t.gl); }
  else if (t.v === 'glagoly') { if (force || !shown('glagoly')) glOpen(); }
  else if (t.v === 'itgl') igOpen(t.lv);
  else if (t.v === 'itgo') { if (force || !shown('itgo')) igStart(igGet().lv); }
  else if (t.v === 'elgl') egOpen(t.lv);
  else if (t.v === 'elgo') { if (force || !shown('elgo')) egStart(egGet().lv); }
  else if (t.v === 'glgo') { if (force || !shown('glgo')) glGo(GL.lv || 0); }
  else {
    const fresh = (!M || M.id !== t.id) && !(t.v === 'skor' && sk.back && sk.back.id === t.id && shown('skor'));  /* открыта фраза с блокировки внутри «Повторения» */
    if (fresh) setText(t.id);
    if (force || fresh || !shown(t.v)) t.v === 'home' ? show('home') : t.v === 'bt' ? btOpenAt(btPos()) : t.v === 'ves' ? vesOpen() : t.v === 'frazy' ? frazyOpen() : skorOpen(S.skorAt);
  }
  const nsd = sh && sh.k === 'nsd';
  nsDict(nsd ? sh : null);
  sh && !nsd ? openSheet(sh) : closeSheet();
  navDir = 'fwd';
}
window.addEventListener('popstate', () => { navDir = depth() < lastD ? 'back' : 'fwd'; lastD = depth(); applyLoc(); });

/* --- полка --- */
const fraz = n => `${n} ${plural(n, 'фраза', 'фразы', 'фраз')}`;
const SHIR = matchMedia('(min-width: 960px)');  /* полка в два столбца — как в index.html */
SHIR.addEventListener('change', () => { if (shown('shelf')) renderShelf(); });
const CHEV_R = '<svg class="i chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
function renderShelf() {
  paintKto();
  /* язык не выбран — сначала выбор; выбран — на полке только его тексты */
  $('langPick').classList.toggle('hidden', !!G.lang);
  /* гостю итальянский не предлагается: блок и словарь его — только своим (хранилище открывает без входа el и en, 1.01.2027) */
  $('langPick').querySelector('[data-lang=it]').classList.toggle('hidden', EK.guest);
  $('langPick').querySelector('.promise').textContent = (EK.guest ? 'Греческий и английский' : 'Греческий, английский и итальянский') + ' — по живым роликам и фильмам';
  $('shelfList').classList.toggle('hidden', !G.lang);
  $('shelfSide').classList.toggle('hidden', !G.lang);
  /* текст, с которым работали последним, — на полке один раз (Ваше слово 23.12.2026): на широком экране — первой карточкой «Текстов»
     с пометкой «Продолжить», на телефоне — ведущей карточкой сверху, а в «Текстах» его нет */
  const last = G.lang && LIB.find(m => m.id === lastId() && (m.lang || 'el') === G.lang), lead = last && !SHIR.matches;
  /* карточка текста: уровень и «N из M» (выучено — зелёные) или «✓ выучен»; название, перевод, источник, полоса цветов */
  const textHtml = m => {
    const pr = progOf(m), c = counts(m, pr.colors), n = m.phrases.length, all = c.g === n, ved = m === last;
    return `<button class="card text" data-id="${m.id}">
      <span class="top"><span class="row" style="gap:6px"><span class="chip lang" title="${esc(LG(m).name)}">${esc(LG(m).chip)}</span><span class="chip">${esc(m.level)}</span>${ved ? '<span class="eyebrow">Продолжить</span>' : ''}</span><span class="meta2${all ? ' okk' : ''}">${all ? '✓ выучен' : c.g ? `${ved ? 'выучено ' : ''}${c.g} из ${n}` : fraz(n)}</span></span>
      <span class="t">${esc(TTL(m))}</span>
      <span class="tru">${esc(m.title)}</span>
      <span class="meta2 src">${esc(AUTHOR(m))}, «${esc(m.source.channel)}»</span>
      <span class="tally" aria-hidden="true">${tallyHtml(c, n)}</span>
    </button>`;
  };
  /* «Тексты» свёрнуты или раскрыты — высотой (по уровням, включённым в настройках: onShelf); на широком экране всегда раскрыты */
  const open = txOpen(), list = LIB.filter(m => onShelf(m) && m !== last);
  if (last && SHIR.matches) list.unshift(last);
  $('txFold').setAttribute('aria-expanded', String(open)); $('txWrap').classList.toggle('open', open);
  $('txN').textContent = list.length || ''; $('txFold').classList.toggle('hidden', !list.length);
  $('texts').innerHTML = list.map(textHtml).join('');
  /* ведущая карточка «Продолжить» — текст, с которым работали последним (единственный приподнятый предмет полки); нажатие — сам текст */
  $('lastText').classList.toggle('hidden', !lead);
  if (lead) {
    const c = counts(last, progOf(last).colors), n = last.phrases.length;
    $('lastText').innerHTML = `<button class="card lead" data-id="${last.id}">
      <span class="row1"><span class="eyebrow">Продолжить</span><span class="chip">${esc(last.level)}</span></span>
      <span class="t el">${esc(TTL(last))}</span><span class="tru">${esc(last.title)}</span>
      <span class="tally" aria-hidden="true">${tallyHtml(c, n)}</span>
      <span class="foot"><span>${c.g ? `выучено ${c.g} из ${n}` : fraz(n)}</span>${CHEV_R}</span></button>`;
  } else $('lastText').innerHTML = '';
  document.querySelectorAll('#texts .text, #lastText .lead').forEach(b => b.onclick = () => openText(b.dataset.id, b));
  /* плитки: значок и настоящая строка состояния (решение Б); «Проверка» без фраз на сегодня — не первой */
  $('shelfTools').classList.toggle('hidden', !G.lang);
  if (G.lang) {
    const n = dueList().length, tools = $('shelfTools'), chk = $('chkOpen');
    const begun = n || LIB.some(m => m.lang === G.lang && Object.keys(progOf(m).colors).length);
    $('chkSt').textContent = n ? `${fraz(n)} на сегодня` : begun ? 'на сегодня всё' : 'появится после первых фраз';
    $('chkSt').classList.toggle('on', !!n);
    chk.disabled = false;  /* и без фраз на сегодня: внутри — «Добавить свою фразу» */
    if (n && tools.firstElementChild !== chk) tools.prepend(chk);
    if (!n && chk.nextElementSibling !== $('slvOpen')) $('slvOpen').before(chk);  /* «Словарь» — всегда последним */
    if (SB_YAZ.includes(G.lang)) { const k = sbStep(G.lang), x = ladder(G.lang).find(y => y.k === k); $('sbSt').textContent = `ступень ${k}${x ? ' · ' + x.t.split(/[:,(]/)[0].trim() : ''}`; }
    $('nsSt').textContent = 'фразы из копилки' + (G.nsHard ? ' · сложные' : '');
    const fn = IST.filter(r => (r.lang || 'el') === G.lang).length;
    $('frSt').textContent = fn ? `показано ${fraz(fn)}` : 'история показанных';
  }
  /* «Фразы на блокировке» — история показанных на экране блокировки (27.11.2026 — и на компьютере): в Android-приложении —
     родной экран (★, 🔊), иначе — экран «Фразы · N» из истории на сервере */
  $('frazaOpen').classList.toggle('hidden', !['el', 'en'].includes(G.lang) || EK.guest);  /* итальянских фраз на блокировке нет */
  $('frazaOpen').href = isAndr() ? andrUrl('fraza/istoriya') : '#fraza';
  $('insCard').classList.toggle('hidden', !G.lang || insVidel());
  /* «Собрать фразу» (режим «Собери») — у греческого и английского (28.11.2026); «Словарь» — у греческого и английского (27.11.2026) */
  const sbOn = SB_YAZ.includes(G.lang) && !EK.guest;  /* гость: «Собери» нет (ИИ — только своим), «Словарь» есть */
  $('slvOpen').classList.toggle('hidden', !SLV_YAZ.includes(G.lang));
  $('sbCard').classList.toggle('hidden', !sbOn);
  glPaintTile();  /* «Неправильные глаголы» — у английского (9.12.2026) */
  $('spCard').classList.toggle('hidden', !['el', 'en', 'it'].includes(G.lang || 'el'));  /* «Справочник» — у греческого (10.12.2026) английского (21.12.2026), итальянского (1.01.2027) */
  $('spCard').querySelector('small').textContent = G.lang === 'en' ? 'грамматика: времена, глагол, предложение, имя' : G.lang === 'it' ? 'грамматика: имя, глагол, предложение' : 'грамматика: письмо, имя, глагол, предложение';
  /* последняя плитка без пары (у английского их семь) — во всю ширину */
  const pl = [...$('shelfTools').children].filter(x => !x.classList.contains('hidden'));
  pl.forEach((x, i) => x.classList.toggle('odna', i === pl.length - 1 && i % 2 === 0));
  /* гость: открыто своё (пересказы, своя озвучка); прочие тексты — по ролику или фильму — только своим, после входа */
  const gn = EK.guest && G.lang;
  $('guestNote').classList.toggle('hidden', !gn);
  if (gn) $('guestNote').textContent = (LIB.some(onShelf) ? 'Остальные тексты' : 'Тексты') + ' — по чужим роликам и фильмам, они открыты только своим. Войти — в настройках.';
  paintWok();
  if (window.Tyutor) Tyutor.polka();
}
/* --- ученики: вход по нику, без пароля (2.01.2027, docs/profili.md). Один ученик — строки на полке нет --- */
const ktoHtml = x => `<button class="kto-b" data-kto="${esc(x.id)}" aria-pressed="${x.id === EK.uid}" aria-label="${esc(x.nik)}, ${esc(LANGS[x.yaz].name)}${x.id === EK.uid ? ', сейчас занимается' : ''}"><i aria-hidden="true">${esc([...x.nik][0].toUpperCase())}</i><span>${esc(x.nik)}</span></button>`;
function paintKto() {
  const on = EK.profili.length > 1; $('kto').classList.toggle('hidden', !on);
  $('kto').innerHTML = on ? EK.profili.map(ktoHtml).join('') : '';
  $('kto').querySelectorAll('[data-kto]').forEach(b => b.onclick = () => ktoVoiti(b.dataset.kto));
}
function ktoVoiti(id) {
  const x = EK.profili.find(p => p.id === id); if (!x || id === EK.uid) return;
  stop(); nsStop(); vrTick(); vrFlush();  /* последние секунды — прежнему ученику */
  const g = (k => { try { return JSON.parse(localStorage.getItem('ekmafisi.' + id + '.' + k)); } catch (e) { return null; } });
  const zhdat = blokirovke((g('settings') || {}).lang || x.yaz, g('fraza.kluch'));
  setTimeout(() => EK.profilOtkryt(id), zhdat ? 500 : 0);
}
/* фраза на экране блокировки — на изучаемом языке (Ваше слово 2.01.2027): телефону говорим язык и ключ открытого ученика.
   Тихо принимает родная часть с 1.12 (сборка 12); прежняя открыла бы свой экран — ей не шлём, язык дойдёт со ссылкой «Настроить» */
function blokirovke(yaz, k) {
  if (!isAndr() || EK.guest || !((apk() || {}).vs >= 12)) return false;
  location.href = `intent://fraza/uchenik?yaz=${yaz}${k ? '&k=' + k : ''}#Intent;scheme=ekmafisi;package=pro.antontarasov.ekmafisi;end`;
  return true;
}
let yazT = 0;
/* Настройки → «Ученики»: ники и новый ученик; заводит владелец, в профиле ученика карточки нет */
function renderUcheniki() {
  const moj = !EK.guest && EK.uid === EK.acct; $('setUch').classList.toggle('hidden', !moj); if (!moj) return;
  const L = EK.profili, ya = L.find(x => x.id === EK.acct), opc = s => Object.entries(LANGS).map(([l, N]) => `<option value="${l}"${l === s ? ' selected' : ''}>${esc(cap(N.name))}</option>`).join('');
  $('uchList').innerHTML = L.map((x, i) => `<div class="uch"><input data-i="${i}" value="${esc(x.nik)}" maxlength="24" aria-label="Ник"><span class="small muted">${esc(LANGS[x.yaz].name)}</span></div>`).join('');
  $('uchList').querySelectorAll('input').forEach(n => n.onchange = async () => {
    const x = L[+n.dataset.i], v = n.value.trim(); if (!v || v === x.nik) { n.value = x.nik; return; }
    try { await EK.profilNik(x.id, v); $('uchMsg').textContent = ''; } catch (e) { n.value = x.nik; $('uchMsg').textContent = 'Ник не сохранился: ' + (e.message || e); }
  });
  $('uchOpen').textContent = L.length ? 'Добавить ещё' : 'Добавить ученика';
  if (!$('uchForm').classList.contains('hidden')) return;  /* форму заполняют — не стирать */
  $('uchYa').classList.toggle('hidden', !!ya); $('uchMoj').required = !ya;
  $('uchMojYaz').innerHTML = opc(G.lang || 'el'); $('uchYaz').innerHTML = opc(G.lang === 'en' ? 'el' : 'en');
  uchPer();
}
/* перенос предлагается, только если этим языком здесь уже занимались и сам владелец учит другой */
function uchPer() {
  const l = $('uchYaz').value, ya = EK.profili.find(x => x.id === EK.acct), m = ya ? ya.yaz : $('uchMojYaz').value, on = l !== m && langActive(l);
  $('uchPerRow').classList.toggle('hidden', !on); $('uchPer').checked = on; $('uchPerT').textContent = `Передать ученику занятия ${LANGS[l].name.slice(0, -1)}м. У Вас они тоже сохранятся`;
}
$('uchYaz').onchange = $('uchMojYaz').onchange = uchPer;
$('uchOpen').onclick = () => { $('uchForm').classList.remove('hidden'); $('uchOpen').classList.add('hidden'); ($('uchYa').classList.contains('hidden') ? $('uchNik') : $('uchMoj')).focus(); };
$('uchForm').onsubmit = async ev => {
  ev.preventDefault(); const b = $('uchGo'), nik = $('uchNik').value.trim(), moj = $('uchMoj').value.trim(), perv = !EK.profili.length;
  if (!nik || (perv && !moj)) { $('uchMsg').textContent = 'Впишите ник.'; return; }
  if (perv && nik.toLowerCase() === moj.toLowerCase()) { $('uchMsg').textContent = 'Ники должны отличаться.'; return; }
  b.disabled = true; $('uchMsg').textContent = 'Добавляю…';
  try {
    vrTick(); vrFlush();
    await EK.profilSozdat({ nik, yaz: $('uchYaz').value, perenesti: $('uchPer').checked && !$('uchPerRow').classList.contains('hidden'), moj, mojYaz: $('uchMojYaz').value });
    $('uchForm').classList.add('hidden'); $('uchOpen').classList.remove('hidden'); $('uchNik').value = $('uchMoj').value = '';
    $('uchMsg').textContent = `Готово. ${nik} входит нажатием на свой ник на главном экране.`;
    if (perv) { EK.profil = EK.profili.find(x => x.id === EK.acct); G.prof = EK.acct; if (EK.profil) G.lang = EK.profil.yaz; saveG(); blokirovke(G.lang, FK); }
    renderSettings();
  } catch (e) { $('uchMsg').textContent = 'Не вышло: ' + (e.message || e); }
  b.disabled = false;
};
/* список пришёл с сервера — учеников завели на другом устройстве. Здесь мог остаться язык ученика: владельцу вернуть свой (страница
   заново; идёт занятие — в следующий раз, при запуске) */
EK.onProfili = () => {
  if (EK.uid === EK.acct && EK.profil && G.prof !== EK.acct) {
    if (G.lang === EK.profil.yaz) { G.prof = EK.acct; saveG(); }
    else if (shown('shelf')) return location.reload();
  }
  if (shown('shelf')) paintKto(); if (shown('settings')) renderSettings();
  if (isAndr()) EK.frazaKluchi().catch(() => {});
};
const TXF = 'ekmafisi-teksty';  /* «Тексты» раскрыты или свёрнуты — как оставили, на этом устройстве */
const txOpen = () => { try { return localStorage.getItem(TXF) === '1'; } catch (e) { return false; } };
$('txFold').onclick = () => {
  const on = !txOpen(); try { localStorage.setItem(TXF, on ? '1' : '0'); } catch (e) {}
  renderShelf();
  if (on) requestAnimationFrame(() => $('txFold').scrollIntoView({ block: 'start', behavior: 'smooth' }));
};
/* число освоенных слов — в верхней строке рядом с темой, на всех экранах (26.11.2026; плитка «Слова» убрана) */
/* выросло — число перекатывается снизу вверх и рамка вспыхивает зелёным (решение А, 29.11.2026); иначе — просто новое число */
let wokN = null, wokLang = null;
function paintWok() {
  const on = !!G.lang && (!!LIB.length) && !shown('settings'), w = on ? wordStats() : null, n = w ? w.ok : 0, d = w ? wordsToday(G.lang, w) : 0;
  const b = $('wOk'), roll = b.querySelector('.roll'), up = on && roll && wokLang === G.lang && wokN !== null && n > wokN && !b.classList.contains('hidden');
  b.classList.toggle('hidden', !on || !n);  /* «0» в зелёном кольце — скрыт до первого слова (решение В) */
  /* «+N» — слова, вошедшие сегодня (до полуночи), по текущему языку */
  const plus = d ? `\u00a0+${d}` : '';  /* без точки — плюса достаточно (Ваше слово 15.12.2026) */
  if (up && !CALM.matches) {
    roll.innerHTML = `<span>${wokN}</span>`;  /* прошлый перекат не доиграл (вкладка в фоне) — начать с чистого */
    const old = roll.firstElementChild, nu = document.createElement('span'), D = { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' };
    nu.className = 'nu'; nu.textContent = n; roll.appendChild(nu);
    old.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-100%)', opacity: 0 }], D);
    nu.animate([{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }], D).finished.then(() => { if (!nu.isConnected) return; old.remove(); nu.className = ''; }, () => {});
    b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)', backgroundColor: 'var(--g-soft)' }, { transform: 'scale(1)' }], { duration: 520, easing: 'ease-out' });
    b.querySelector('.plus').textContent = plus;
  } else if (!roll || wokN !== n || b.querySelector('.plus').textContent !== plus) b.innerHTML = `<span class="roll"><span>${n}</span></span><span class="plus">${plus}</span>`;
  wokN = n; wokLang = G.lang;
  b.setAttribute('aria-label', `Освоено ${n} ${plural(n, 'слово', 'слова', 'слов')}` + (d ? `, сегодня +${d}` : ''));
}
$('wOk').onclick = () => { if (!shown('words')) { push('words'); show('words'); } };
document.querySelectorAll('#langPick [data-lang]').forEach(b => b.onclick = () => { G.lang = b.dataset.lang; saveG(); renderShelf(); blokirovke(G.lang, FK); });
/* --- настройки: всё, что не учёба — язык, тема, учётная запись, итог --- */
$('setOpen').onclick = () => { push('settings'); show('settings'); };
/* Настройки → «Пользователи» (только Антону, EK.admin): список подгружается, когда карточку раскрыли */
const dmy = t => t ? new Date(t).toLocaleDateString('ru-RU') : '';
async function renderUsers() {
  const box = $('usList');
  if (!navigator.onLine && !EK.DEV) { box.innerHTML = '<p class="small muted">Нужна сеть.</p>'; return; }
  let list;
  try { list = await EK.users(); }
  catch (e) { box.innerHTML = `<p class="small muted">Не загрузилось: ${esc(e.message || e)}</p>`; return; }
  box.innerHTML = list.map((u, i) => {
    const spent = [u.ai_usd != null && `ИИ $${(+u.ai_usd).toFixed(2).replace('.', ',')}`, u.golos_znaki != null && `озвучка ${u.golos_znaki} зн.`, u.perUsd > 0 && `переводчик $${u.perUsd.toFixed(2).replace('.', ',')}`].filter(Boolean).join(' · ');
    const sam = u.perSam || (EK.email || '').toLowerCase() === u.email.toLowerCase();  /* себя удалить нельзя — корзины нет */
    return `<div class="u"><input class="im" data-i="${i}" value="${esc(u.note || '')}" placeholder="имя" aria-label="Имя"><span class="em">${esc(u.email)}</span>
      <span class="st">с ${dmy(u.added_at)} · ${!u.ekm ? 'без Экмафиси' : u.signed_in_at ? 'входил ' + dmy(u.signed_in_at) : 'ещё не входил'}${spent ? ' · ' + spent : ''}</span>
      ${u.per == null ? '' : `<label class="gal"><input type="checkbox" data-per="${i}"${u.per ? ' checked' : ''}${u.perSam ? ' disabled' : ''}>Разрешить в переводчике</label>`}
      ${sam ? '' : `<button class="del" type="button" data-del="${i}" aria-label="Удалить: ${esc(u.note || u.email)}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button>
      <div class="dq hidden" role="group" aria-label="Удалить пользователя"><p>${u.signed_in_at ? 'Удалить вместе с прогрессом? Вернуть его будет нельзя.' : 'Удалить из списка?'}</p><button class="btn" type="button" data-net="${i}">Отмена</button><button class="btn da" type="button" data-da="${i}">Удалить</button></div>`}</div>`;
  }).join('') || '<p class="small muted">Список пуст.</p>';
  box.querySelectorAll('input.im').forEach(inp => inp.onchange = async () => {
    const u = list[+inp.dataset.i];
    try { if (u.ekm) await EK.userPut(u.email, inp.value); if (u.per) await EK.userPer(u.email, inp.value, true); u.note = inp.value.trim() || null; }
    catch (e) { inp.value = u.note || ''; alert('Имя не сохранилось: ' + (e.message || e)); }
  });
  box.querySelectorAll('[data-per]').forEach(g => g.onchange = async () => {
    const u = list[+g.dataset.per]; g.disabled = true;
    try { await EK.userPer(u.email, u.note || '', g.checked); u.per = g.checked; }
    catch (e) { g.checked = u.per; alert('Не сохранилось: ' + (e.message || e)); }
    g.disabled = false;
  });
  /* корзина → вопрос в самой строке → «Удалить»: от случайного нажатия */
  const vopros = (i, da) => {
    const b = box.querySelector(`[data-del="${i}"]`), q = b.nextElementSibling;
    box.querySelectorAll('.dq').forEach(x => x.classList.add('hidden'));
    q.classList.toggle('hidden', !da);
    (da ? q.querySelector('[data-net]') : b).focus();
  };
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => vopros(b.dataset.del, b.nextElementSibling.classList.contains('hidden')));
  box.querySelectorAll('[data-net]').forEach(b => b.onclick = () => vopros(b.dataset.net, false));
  box.querySelectorAll('[data-da]').forEach(b => b.onclick = async () => {
    const u = list[+b.dataset.da]; b.disabled = true;
    try { await EK.userDel(u.email); await renderUsers(); }
    catch (e) { b.disabled = false; alert('Не удалилось: ' + (e.message || e)); }
  });
}
$('setUsers').ontoggle = () => { if ($('setUsers').open) renderUsers(); };
$('usAdd').onsubmit = async ev => {
  ev.preventDefault();
  const email = $('usEmail').value.trim(), note = $('usNote').value.trim();
  const ekm = $('usEkm').checked, per = $('usPer').checked;
  $('usMsg').textContent = ekm || per ? '' : 'Отметьте, куда пустить.';
  if (!ekm && !per) return;
  try {
    if (ekm) await EK.userPut(email, note);
    if (per) await EK.userPer(email, note, true);
    $('usEmail').value = $('usNote').value = ''; $('usEkm').checked = true; $('usPer').checked = false;
    $('usMsg').textContent = `${email} добавлен — может входить.`;
    renderUsers();
  } catch (e) { $('usMsg').textContent = 'Не вышло: ' + (e.message || e); }
};

/* Android-приложение Экмафиси (TWA + родная часть): ссылки в его родные экраны; тема и голос — как здесь, родная часть их запоминает
   (тема — для ярлыка и уведомления, голос — для 🔊 фразы на блокировке) */
const isAndr = () => { try { return localStorage.getItem('ekmafisi.android') === '1'; } catch (e) { return false; } };
/* k — ключ устройства: по нему родная часть отправляет историю фраз на сервер (fraza_istoriya_put) */
let FK = null;
const andrUrl = path => `intent://${path}${path.includes('?') ? '&' : '?'}tema=${themeNow()}&golos=azure${G.lang ? '&yaz=' + G.lang : ''}${FK ? '&k=' + FK : ''}#Intent;scheme=ekmafisi;package=pro.antontarasov.ekmafisi;end`;
$('frazaOpen').onclick = e => { if (isAndr()) return; e.preventDefault(); if (!shown('fraza')) { push('fraza'); show('fraza'); } };
function renderSettings() {
  $('setUsers').classList.toggle('hidden', !EK.admin);
  /* «Фраза на экране блокировки» и «Обновить программу» (родная часть: фраза, значок) — только в Android-приложении */
  $('setFraza').classList.toggle('hidden', !isAndr()); $('setObnRow').classList.toggle('hidden', !isAndr());
  /* srazu=1: с 1.8 родная часть сверяется и ставит сразу, без своего экрана (ответ — всплывающей строкой); 1.7 и раньше — открывает экран обновления */
  $('setFraza').href = andrUrl('fraza'); $('setObn').href = andrUrl('fraza/obnovlenie?srazu=1');
  $('setVer').textContent = verTxt();
  /* есть новее — видно и на свёрнутом «О программе» */
  const a = isAndr() && apk(); $('setNov').textContent = a && a.ps > a.vs ? `есть ${a.posl}` : '';
  /* «Не поворачивать экран»: странице Chrome поворот не подчиняется, его держит родная часть (с 1.11, она и сообщает pov в адресе
     запуска); где запретить нельзя — в браузере, на iPhone, в прежнем APK — строки нет */
  const pov = a && a.pov; $('setPov').classList.toggle('hidden', !pov);
  $('setPov').setAttribute('aria-checked', String(pov === 'net'));
  $('setPov').href = andrUrl('fraza/povorot?net=' + (pov === 'net' ? 0 : 1));
  /* «Статистика ›» — справа ступень текущего языка */
  if (G.lang && LIB.length) { const w = wordStats(), st = stupen(G.lang, w.ok); $('setStatSum').textContent = st.cur ? `${st.cur} · ${nf(w.ok)}` : `до ${st.next} · ${nf(w.ok)}`; }
  /* число статей словаря — последней строкой «О программе» (Ваше слово 23.12.2026) */
  $('setSlv').textContent = window.Slovar && Slovar.opisanie && Slovar.opisanie() ? Slovar.opisanie() + ' словаря' : '';
  /* «Язык изучения» — один флаг, нажатие — следующий по кругу (Ваше слово 2.01.2027); итальянский — только своим (EK.guest).
     Блокировке — когда выбор остановился: каждое обращение к ней запускает Android */
  const kr = Object.keys(LANGS).filter(l => l !== 'it' || !EK.guest), sl = kr[(kr.indexOf(G.lang) + 1) % kr.length];
  $('setYaz').innerHTML = FLAG[G.lang] || 'Выбрать';
  $('setYaz').setAttribute('aria-label', `Язык изучения: ${G.lang ? LANGS[G.lang].name : 'не выбран'}. Нажмите, чтобы сменить на ${LANGS[sl].name}`);
  $('setYaz').onclick = () => { G.lang = sl; saveG(); renderSettings(); clearTimeout(yazT); yazT = setTimeout(() => blokirovke(G.lang, FK), 1200); };
  renderUcheniki();
  $('setBtN').value = G.btN || 3; $('setBtNV').textContent = G.btN || 3;
  egSet();
  closePops();
  paintBig();
  /* уровни на полке — свои у каждого языка; последний включённый не выключается (полка не бывает пустой) */
  const lv = G.lang ? levelsOf(G.lang) : [];
  $('setLevelCard').classList.toggle('hidden', lv.length < 2);
  $('setLevel').innerHTML = lv.map(l => `<button data-lv="${esc(l)}" aria-pressed="${!lvOff(G.lang).includes(l)}">${esc(l)}</button>`).join('');
  document.querySelectorAll('#setLevel button').forEach(b => b.onclick = () => {
    const off = lvOff(G.lang), l = b.dataset.lv;
    if (off.includes(l)) G['lvOff.' + G.lang] = off.filter(x => x !== l);
    else if (lv.length - off.length > 1) G['lvOff.' + G.lang] = [...off, l];
    else return;
    saveG(); renderSettings();
  });
}
$('setBtN').oninput = () => { G.btN = +$('setBtN').value; $('setBtNV').textContent = G.btN; };
$('setBtN').onchange = () => { G.btN = +$('setBtN').value; saveG(); };
/* приписка под «Обновить программу»: версия приложения и последняя ли она — по прошлой сверке родной части (адрес запуска, с 1.8) */
const apk = () => { try { return JSON.parse(localStorage.getItem('ekmafisi.apk')); } catch (e) { return null; } };
function verTxt() {
  const a = apk();
  if (!a || !a.v) return 'Версия 1.7 или раньше — обновите, и здесь будет номер';
  if (!a.ps) return `Версия ${a.v}`;
  return a.ps > a.vs ? `Версия ${a.v} — есть новее: ${a.posl}` : `Версия ${a.v} — последняя`;
}
/* крупный шрифт: +1…+5 px ко всем текстам, как в читалке (+4 и +5 — для планшета); только на этом устройстве (экраны телефона и Мака разные),
   ключ вне учётной записи — читается до входа (index.html). Ползунок — кегль меняется сразу, пока тянете */
const UP = 'ekmafisi-up';
const upNow = () => parseInt(getComputedStyle(document.documentElement).getPropertyValue('--up')) || 0;
const paintBig = () => { const u = upNow(); $('setBig').value = u; $('setBigV').textContent = u ? '+' + u : 'обычный'; };
$('setBig').oninput = () => {
  const u = +$('setBig').value;
  document.documentElement.style.setProperty('--up', u + 'px');
  try { localStorage.setItem(UP, String(u)); localStorage.removeItem('ekmafisi-big'); } catch (e) {}
  paintBig();
};
paintBig();
/* окошко с ползунком: нажатие на значение — открыть/закрыть, нажатие мимо — закрыть */
const closePops = except => document.querySelectorAll('.rng').forEach(r => { if (r === except) return; r.querySelector('.pop').classList.add('hidden'); r.querySelector('.val').setAttribute('aria-expanded', 'false'); });
document.querySelectorAll('.rng .val').forEach(b => b.onclick = () => {
  const r = b.closest('.rng'), open = r.querySelector('.pop').classList.toggle('hidden') === false;
  closePops(r); b.setAttribute('aria-expanded', String(open));
});
document.addEventListener('click', e => { if (!e.target.closest('.rng')) closePops(); });
/* значок учётной записи: адрес и «Выйти» (или «Войти через Google») — окошком под значком */

function setText(id, quiet) {  /* quiet — для «Проверки»: текст нужен, последний текст полки не трогаем */
  const m = findMat(id);
  if (M !== m) { M = m; P = m.phrases; CHUNKS = m.chunks; S = progOf(m); }
  if (!quiet) { G['last.' + (m.lang || 'el')] = m.id; saveG(); }
  loadAudio(m); loadLex(m);
}
function openText(id, el) { setText(id); push(id); vtEl = el || null; show('home'); }

/* --- текст --- */
function renderHome() {
  const c = counts(M, S.colors), n = P.length;
  $('hSrc').textContent = `${M.level} · ${AUTHOR(M)}, «${M.source.channel}»`;  /* без языка — в одну строку; язык и так один на полке */
  $('hTitle').textContent = TTL(M); $('hTitleRu').textContent = M.title;  /* оригинал крупно, перевод мелко */
  $('ytLink').classList.toggle('hidden', !M.source.url); if (M.source.url) $('ytLink').href = M.source.url;
  $('hStat').innerHTML = `${n} ${plural(n, 'фраза', 'фразы', 'фраз')}` + squaresHtml(c, n);
  $('tally').innerHTML = tallyHtml(c, n);
  paintSpeed();
  $('btSub').textContent = `Переведите фразу ${LG(M).to}, не глядя на оригинал.`;
}
/* «Фразы» — своим экраном (#<текст>-frazy), как каждый режим текста (Ваше слово 30.11.2026): строка — фраза и перевод
   (нажатие — послушать), справа шапочка с точкой «трудно» / «не знаю» и «›» — учить с этой фразы */
function frazyOpen() { show('frazy'); renderFrazy(); }
function renderFrazy() {
  /* точка — только «трудно» и «не знаю»; зелёное показывает шапочка */
  const dot = c => c === 'y' || c === 'r' ? `<span class="dot ${c}" aria-label="${c === 'y' ? 'трудно' : 'не знаю'}"></span>` : '';
  $('list').innerHTML = P.map((p, i) => `<div class="ph" data-i="${i}"><button class="ph-play"><span class="el">${esc(TX(p))}</span><span class="ru">${esc(p.ru)}</span></button><span class="ph-mk">${dot(S.colors[p.id])}${lrnBtn('ph-lrn', i)}</span><button class="ph-go" aria-label="Учить с этой фразы">›</button></div>`).join('');
  document.querySelectorAll('#list .ph').forEach(r => {
    const i = +r.dataset.i;
    r.querySelector('.ph-play').onclick = () => toggle(r, () => { playBy(r, i, G.rate, () => r.classList.remove('playing')); r.classList.add('playing'); });
    r.querySelector('.ph-go').onclick = () => start(G.mode === 'bt' ? 'bt' : 'skor', i);  /* любая фраза, не по очереди; «Обратный перевод» — с куска, где она есть */
  });
  paintSpeed(); paintOwner();
}
document.querySelectorAll('.mode[data-mode]').forEach(b => b.onclick = () => start(b.dataset.mode));
function start(mode, i) {  /* i — с какой фразы; без него — с того места, где остановились */
  if (mode === 'frazy') { push(M.id + '-frazy'); return frazyOpen(); }  /* список — не режим занятия: G.mode («›» у фразы) не трогаем */
  G.mode = mode; saveG(); push(M.id + '-' + mode);
  if (mode === 'bt') btOpenAt(i === undefined ? btPos() : i, i !== undefined);
  else if (mode === 'ves') vesOpen();
  else skorOpen(i === undefined ? S.skorAt : i);
}

/* --- Весь текст: абзацы по смыслу (chunks), без перевода; ▶ — весь текст подряд, звучащее предложение подсвечено;
   нажатие на предложение — его звук (Ваш выбор, 22.11.2026) --- */
function vesOpen() {
  show('ves');
  $('vText').innerHTML = CHUNKS.map(ch => `<p>${ch.map(i => `<span class="vs" data-i="${i}">${esc(TX(P[i]))}</span>`).join(' ')}</p>`).join('');
  $('vText').lang = M.lang || 'el';
  $('vText').querySelectorAll('.vs').forEach(e => e.onclick = () => {
    const i = +e.dataset.i;
    toggle(e, () => { playBy(e, i, G.rate, () => e.classList.remove('playing')); e.classList.add('playing'); });
  });
  paintSpeed(); paintOwner();
}
$('vPlay').onclick = () => toggle($('vPlay'), () => playSeq($('vPlay'), P.map((p, i) => i), G.rate, i => {
  const e = document.querySelector(`#vText .vs[data-i="${i}"]`);
  if (e) { e.classList.add('playing'); e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}));

$('reset').onclick = () => $('resetWrap').classList.remove('hidden');
$('resetNo').onclick = () => $('resetWrap').classList.add('hidden');
$('resetYes').onclick = () => {
  const ids = new Set([...Object.keys(S.colors), ...Object.keys(S.written)]);
  const at = now(), id = uuid();
  S = { colors: {}, written: {}, ts: S.ts, log: [], skorAt: 0, btAt: 0, btI: 0, resetAt: at };
  ids.forEach(pid => touch(M, S, pid));
  EK.queueLog({ id, at, kind: 'reset', lang: M.lang || 'el', text_id: M.id });
  save();
  $('resetWrap').classList.add('hidden'); renderHome();
};

/* --- подсказка по слову --- */
function wordsHtml(p) {  /* слова из words — в настоящем тексте фразы, со всей пунктуацией */
  let h = '', at = 0;
  p.words.forEach((w, k) => {
    const pos = TX(p).indexOf(w.t, at);
    if (pos < 0) return;
    h += esc(TX(p).slice(at, pos)) + (w.l ? `<span class="w" data-p="${esc(p.id)}" data-k="${k}" data-l="${esc(w.l)}">${esc(w.t)}</span>` : esc(w.t));
    at = pos + w.t.length;
  });
  return h + esc(TX(p).slice(at));
}
/* пометка к слову в контексте без повтора перевода: часть «X — …», где X уже есть в переводе леммы, не показывается */
function noteOf(w, L) {
  if (!w.g) return '';
  const ru = base(L.ru || '');
  return w.g.split(/;\s*/).filter(s => { const head = s.split(' — ')[0]; return !(s.includes(' — ') && /\p{Script=Greek}/u.test(head) && ru.includes(base(head))); }).join('; ');
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
/* 🔊 у строки форм (Slovar.fsay, 8.12.2026): строка «a · b · c» → кнопка; язык без своего словаря — без кнопки */
/* английский неправильный глагол — три формы голосом ElevenLabs из «Неправильных глаголов», если они загружены (9.12.2026) */
const fsayHtml = (f, lang = 'el') => { if (!f || !SLV_YAZ.includes(lang)) return ''; const p = String(f).split(' · '), v = lang === 'en' && GLD && GLD.by[p[0]];
  return Slovar.yazyk(lang).fsay(p, 'gl-say', v && v.z); };
const formsOf = (L, D) => L.forms ? LG(M).forms.map(k => (L.forms[k] || '—').replace(/ /g, '\u00a0')).join(' · ') : (D && D.dict.forms) || '';
/* выражение (idioms материала), куда входит слово k фразы p: at — [фраза, с, по] включительно, номера в p.words от 0 */
const idiomOf = (p, k) => (M.idioms || []).find(d => (d.at || []).some(([pid, a, b]) => pid === p.id && k >= a && k <= b)) || null;
const idiomRange = (p, d) => d.at.find(([pid]) => pid === p.id).slice(1);
/* артикль существительного — по помете части речи («сущ. ср.» → το; «сущ. м./ж.» → ο/η) */
const ARTS = { 'м.': 'ο', 'ж.': 'η', 'ср.': 'το' };
const artOf = pos => { const m = /^сущ\.\s*(.+)$/.exec(pos || ''); return m ? m[1].split('/').map(g => ARTS[g.trim()]).filter(Boolean).join('/') : ''; };
/* «Как пишется» (app/pravopis.js, docs/spravochnik.md): у слова с ошибкой в букве — блок «Почему эта буква» сверху карточки,
   в любой карточке греческого слова — строка «Как пишется ›» рядом с «Происхождение ›»; оба ведут к листку renderPis */
const pisAttr = (w, u) => `data-pt="${esc(w.t)}" data-pl="${esc(w.l)}"${u ? ` data-pu="${esc(u)}"` : ''}`;
const pisO = l => { const e = Slovar.etimSync(l); return e && e.o; };
function pisErr(w, L, p, k) {
  const u = p && w.l && (!M || M.lang === 'el') && PIS_U[p.id + ':' + k];
  return u ? Pravopis.errHtml(w.t, w.l, L.pos || '', pisO(w.l), u, pisAttr(w, u)) : '';
}
const pisRow = (w, L) => w.l && w.t ? Pravopis.rowHtml(w.t, w.l, L.pos || '', pisO(w.l), pisAttr(w)) : '';
/* «Склонение ›» (app/sklon.js, docs/spravochnik.md, 10.12.2026): у существительного и прилагательного, чей тип определил код */
const sklAttr = (l, pos, ru) => `data-skl="${esc(l)}" data-skp="${esc(pos || '')}" data-skr="${esc(String(ru || '').split(/[;,]\s*/)[0])}"`;
const sklRow = (w, L) => w.l && window.Sklon ? Sklon.rowHtml(w.l, L.pos || '', sklAttr(w.l, L.pos, L.ru)) : '';
function glossHtml(w, p, k) {
  const L = M.lexicon[w.l] || {}, D = LEX[w.l], d = p && idiomOf(p, k), isEl = (M.lang || 'el') === 'el';
  /* нажатое слово внутри выражения — выражение целиком над статьёй слова */
  let h = pisErr(w, L, p, k);
  h += d ? `<div class="idm"><div><span class="el">${esc(d.t)}</span> — ${esc(d.ru)}</div>${d.note ? `<div class="small muted">${esc(cap(d.note))}</div>` : ''}</div>` : '';
  /* первая строка (Ваше слово 27.11.2026): слово — существительное с артиклем — синим; нажатие — статья словаря, как
     «Происхождение ›» — статья о происхождении; справа — свой 🔊. У английского словаря нет — слово ведёт к «Значениям» */
  const head = isEl ? [artOf(L.pos), w.l].filter(Boolean).join(' ') : w.l;
  const to = isEl ? `data-slv="${esc(w.l)}"` : D && D.dict.senses.length ? `data-senses="${esc(w.l)}"` : '';
  h += `<div class="gl-head"><${to ? 'button' : 'span'} class="gl-w el" lang="${esc(M.lang || 'el')}" ${to}>${esc(head)}</${to ? 'button' : 'span'}>`
    + `<button class="gl-say" data-say="${esc(head)}" aria-label="Произнести">${Slovar.SPK}</button>${Slovar.kopBtn(w.l, 'gl-say')}</div>`;  /* копировать слово (8.12.2026) */
  h += `<div>${esc(cap(L.ru || (D && D.dict.senses[0] && D.dict.senses[0].ru) || ''))}</div>`;
  const g = noteOf(w, L);
  if (g) h += `<div class="small muted">${esc(cap(g))}</div>`;
  /* формы строкой, без названий времён: el — настоящее · παρατατικός · аорист · будущее; en — base · past · participle, только у неправильных */
  /* греческое имя (у глагола форм L.forms нет — тоже): краткая таблица — три падежа без звательного или четыре формы
     (Ваш ответ 26.11.2026, Slovar.kratko); таблицы нет — формы строкой, как было */
  const f = formsOf(L, D), note = L.note ? `<div class="small muted">${esc(cap(L.note))}</div>` : '';
  if (f && (L.forms || !isEl)) h += `<div class="el">${esc(f)}${fsayHtml(f, M && M.lang)}</div>` + note;
  else {
    if (isEl) h += `<div class="kr" data-kr="${esc(w.l)}"${f ? ` data-alt="${esc(f)}"` : ''}></div>`;
    if (f) h += note;
  }
  /* английское слово — статья своего словаря, если есть (enFill): транскрипция, три формы; слово в заголовке ведёт к «Значениям» */
  if (!isEl) h += enSlHtml(w.l, L);
  /* «Происхождение ›» с выжимкой — второй путь к статье, для тех, кто про долгое нажатие не знает (решение 5.11.2026) */
  if (!M || M.lang === 'el') h += Slovar.etimRow(w.l, Slovar.etimSync(w.l)) + pisRow(w, L) + sklRow(w, L);
  else if (M.lang === 'en') h += enEtHtml(w.l);
  return h;
}
/* нажатое слово подсвечено в предложении, пока открыта его карточка */
function pickWord(scope, el, p) {
  scope.querySelectorAll('.w.sel').forEach(x => x.classList.remove('sel')); el.classList.add('sel');
  const d = p && idiomOf(p, +el.dataset.k); if (!d) return;  /* слово выражения — подсвечено всё выражение */
  const [a, b] = idiomRange(p, d), box = el.closest('.el') || scope;
  box.querySelectorAll('.w').forEach(x => { if (+x.dataset.k >= a && +x.dataset.k <= b) x.classList.add('sel'); });
}
function sensesHtml(d) {
  let h = '<ol class="senses">' + d.senses.map(s => `<li>${s.label ? `<i>${esc(s.label)}</i> ` : ''}${esc(s.ru)}${s.ex.map(x => `<span class="ex"><span class="el">${esc(x.el)}</span> — ${esc(x.ru)}</span>`).join('')}</li>`).join('') + '</ol>';
  if (d.phrases.length) h += '<div class="phr"><span class="small muted">Выражения</span>' + d.phrases.map(x => `<div><span class="el">${esc(x.el)}</span> — ${esc(x.ru)}</div>`).join('') + '</div>';
  return h;
}

/* --- словарь и статьи о происхождении: свой файл у каждого текста (m.slovar), грузится при первом открытии текста --- */
let LEX = {};
const lexLoaded = {};
function loadLex(m) {
  if (!m.slovar || lexLoaded[m.id]) return;
  lexLoaded[m.id] = true;
  EK.content(m.slovar).then(r => r.json()).then(d => Object.assign(LEX, d || {})).catch(() => { lexLoaded[m.id] = false; });
}
const lexOf = l => { for (const m of LIB) if ((!M || m.lang === M.lang) && m.lexicon[l]) return m.lexicon[l]; return null; };
const phraseOf = l => { for (const m of [M, ...LIB].filter(x => x && (!M || x.lang === M.lang))) for (const p of m.phrases) if (p.words.some(w => w.l === l)) return p; return null; };
const EKEY = 'ekmafisi.etym', FKEY = 'ekmafisi.etymflags';
let sheetNow = null;
/* на широком экране (от 720 px) статья открывается здесь же, под фразой — в месте карточки слова; на узком — окном поверх */
const WIDE = matchMedia('(min-width: 720px)');
function inlineBox(src) {
  if (!WIDE.matches || !src || src.closest('.sheet, .wpop')) return null;  /* из всплывающей карточки (wPop) — окном поверх */
  const l = src.closest('.line'); if (l && l.querySelector('.gloss')) return l.querySelector('.gloss');
  return src.closest('.gloss') || (src.closest('#sText') ? $('sGloss') : null);
}
function showInline(box, src, fn) {
  fn(box); box.classList.remove('hidden');
  const w = src && src.closest('.w'); if (w) pickWord(w.closest('main') || document, w);
  box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
/* язык слова: у ссылок английской статьи — data-lang, у греческой его нет; у слова текста — язык текста (23.12.2026) */
const etLang = el => (el && el.dataset.lang) || (el && el.matches('.ety-w, [data-ety]') ? 'el' : (M && M.lang) || 'el');
function openEtym(l, src, lang = etLang(src)) {  /* src — откуда открыто: слово или ссылка; по нему — место статьи на широком экране */
  const log = read(EKEY) || [];
  if (SLV_YAZ.includes(lang) && Slovar.yazyk(lang).etimSync(l) !== null) {
    const id = uuid(), at = now(), x = { id, l, t: at.slice(0, 16) }; if (lang !== 'el') x.g = lang;  /* g — язык записи; нет — греческий */
    log.push(x); write(EKEY, log); EK.queueLog({ id, at, kind: 'etym', lang, lemma: l });
  }
  const box = inlineBox(src);
  if (box) return showInline(box, src, b => renderEtym(l, b, lang));
  push(curHash(), { k: 'etym', l, lang }); openSheet(history.state.sheet);
}
/* статья словаря из карточки слова (Ваше слово 27.11.2026) — окном поверх, на любом экране: тот же «Словарь», без поиска и списка;
   слово примера и «Происхождение ›» внутри — шаги истории, «назад» — на шаг выше */
/* словарь своего языка в общем месте (окно поверх, «На слух»; 28.11.2026): у каждого языка — свой ящик внутри, виден нужный */
function yazBox(root, opts) {
  const A = {};
  return (lang = 'el') => {
    const a = A[lang] || (A[lang] = (() => { const b = document.createElement('div'); b.dataset.lang = lang; root.appendChild(b); return Slovar.yazyk(lang).mount(b, opts(lang)); })());
    [...root.children].forEach(b => b.classList.toggle('hidden', b.dataset.lang !== lang));
    return a;
  };
}
const slvE = yazBox($('eSlv'), lang => ({
  backLbl: 'назад',
  onPick: (l, m) => { push(curHash(), { k: 'slv', l, m: m || null, lang }); openSheet(history.state.sheet); },
  onSpisok: () => { push(curHash(), { k: 'slv', l: null, m: null, lang }); sheetNow = history.state.sheet; },
  onBack: () => history.back()
}));
function openSheet(sh) {
  sheetNow = sh; $('etym').scrollTop = 0;
  const slv = sh.k === 'slv';
  $('eBody').classList.toggle('hidden', slv); $('eSlv').classList.toggle('hidden', !slv); $('eHist').classList.toggle('hidden', slv);
  $('etym').classList.toggle('e-slv', slv);  /* статья словаря — без шапки «Словарь» (Ваше слово 09.12.2026); не «slv»: так зовётся сетка словаря (slovar.js), окно сжималось и вставало посередине */
  if (slv) slvE(sh.lang).show(sh.l, sh.m);
  else sh.k === 'hist' ? renderHist(sh.lang) : sh.k === 'pis' ? renderPis(sh) : sh.k === 'skl' ? renderSkl(sh) : sh.k === 'senses' ? renderSenses(sh.l) : sh.k === 'word' ? renderWord(sh.l) : renderEtym(sh.l, null, sh.lang);
  $('etym').classList.remove('hidden'); document.body.style.overflow = 'hidden'; ewLater();
}
function closeSheet() { sheetNow = null; $('etym').classList.add('hidden'); document.body.style.overflow = ''; }
/* от 1000 px окно поверх — панель справа (27.11.2026): нажатие на затемнённую часть слева закрывает окно целиком —
   все его шаги разом, не «назад» на шаг (было: от таблиц — к статье; Ваше слово 12.12.2026). Записи до входа в окно нет — убираем на месте */
function sheetZakryt() {
  const n = (history.state && history.state.sheet && history.state.s) || 1, sh = sheetNow;
  history.go(-n);
  setTimeout(() => { if (sheetNow === sh && sh) { history.replaceState({ d: depth(), sheet: null, s: 1 }, '', location.href); closeSheet(); } }, 400);
}
$('etym').addEventListener('click', e => { if (e.target === $('etym') && e.clientX < $('etym').getBoundingClientRect().left) sheetZakryt(); });
/* таблицы не влезают в окно (крупный шрифт, прилагательное в три рода) — окно шире на недостающее, до полосы 160 px слева;
   влезли — снова 680 px (Ваше слово 12.12.2026). Недостача ряда — сумма по таблицам ряда: они делят ширину поровну */
const MQW = matchMedia('(min-width: 1000px)');
function ewFit() {
  const et = $('etym');
  et.style.removeProperty('--ew');
  if (et.classList.contains('hidden') || !MQW.matches) return;
  for (let i = 0; i < 4; i++) {
    const w = et.getBoundingClientRect().width, max = innerWidth - 160, ryad = new Map();
    et.querySelectorAll('.slv-tb').forEach(t => { const d = t.scrollWidth - t.clientWidth; if (d > 0) { const y = Math.round(t.getBoundingClientRect().top); ryad.set(y, (ryad.get(y) || 0) + d); } });
    const need = Math.max(0, ...ryad.values());
    if (!need || w >= max) break;
    et.style.setProperty('--ew', Math.min(max, Math.ceil(w + need + 6)) + 'px');
  }
}
let ewRaf = 0;
const ewLater = () => { cancelAnimationFrame(ewRaf); ewRaf = requestAnimationFrame(ewFit); };
new MutationObserver(ewLater).observe($('etym'), { childList: true, subtree: true });
addEventListener('resize', ewLater);
/* Esc — окно поверх закрывается, как «назад» (09.12.2026): на компьютере кнопки «← назад» у статьи словаря нет */
addEventListener('keydown', e => { if (e.key === 'Escape' && sheetNow && !e.defaultPrevented) { e.preventDefault(); history.back(); } });
/* ⌘← / ⌘→ (на Windows и Linux Alt+← / Alt+→), ⌘[ / ⌘] — назад и вперёд, как в Chrome, на всех экранах (09.12.2026).
   В поле с текстом стрелки — курсору (⌘← — в начало строки); в пустом поле — назад. В «Проверке» — сперва по пройденным фразам */
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
/* внутри занятия клавиши листают фразы, как его кнопки и свайп: «Проверка» — пройденные, «Обратный перевод» — куски,
   «Повторение» — ‹ ›, «Наслух» — фразы; с экрана уходит шеврон (или ⌘← с первой фразы «Проверки») */
const modeStep = d => shown('check') ? ckStep(d) : shown('bt') ? btGo(d) : shown('skor') ? (skStep(d), true) : shown('nasluh') ? (nsGo(d), true) : false;
addEventListener('keydown', e => {
  if (e.defaultPrevented || e.shiftKey || e.ctrlKey || (MAC ? (!e.metaKey || e.altKey) : (!e.altKey || e.metaKey))) return;
  const arrow = e.key === 'ArrowLeft' || e.key === 'ArrowRight', dir = e.key === 'ArrowLeft' || e.code === 'BracketLeft' ? -1 : e.key === 'ArrowRight' || e.code === 'BracketRight' ? 1 : 0;
  if (!dir || (!MAC && !arrow)) return;
  const f = document.activeElement;
  if (arrow && f && (f.isContentEditable || (/^(INPUT|TEXTAREA)$/.test(f.tagName) && f.value))) return;
  e.preventDefault();
  if (!sheetNow && !(history.state && history.state.sheet) && modeStep(dir)) return;
  if (dir > 0) history.forward(); else if (depth() > 0 || sheetNow) history.back(); else if (curHash()) goTo('');
});
$('eHist').onclick = () => { if (!sheetNow || sheetNow.k !== 'hist') { push(curHash(), { k: 'hist', lang: (sheetNow && sheetNow.k === 'etym' && sheetNow.lang) || 'el' }); openSheet(history.state.sheet); } };
let etymCur = null;  /* чья статья на виду: пока грузится, могли открыть другую */
function headHtml(l, D) {
  const L = lexOf(l) || {}, p = phraseOf(l), forms = formsOf(L, D);
  return `<div class="e-head"><span class="lem">${esc(l)}</span><span>${esc(cap(L.ru || D.dict.senses[0]?.ru || ''))}</span>
      ${forms ? `<span class="el muted">${esc(forms)}${fsayHtml(forms, (M && M.lang) || G.lang || 'el')}</span>` : ''}
      ${p ? `<span class="small muted"><span class="el">${esc(TX(p))}</span></span>` : ''}</div>`;
}
/* box — место под фразой (широкий экран); без него — окно поверх */
const boxOf = (box, ttl) => { if (box) return [box, `<h2>${ttl}</h2>`]; $('eTtl').textContent = ttl; return [$('eBody'), '']; };
/* английский (27.11.2026): «Значения» — статья своего словаря (Slovar.yazyk('en')), тем же видом, что у греческого словаря текста */
const enDict = s => s && { dict: { senses: s.z.map(z => ({ label: z.lb || '', ru: z.ru, ex: (z.ex || []).map(x => ({ el: x.el, ru: x.ru || '' })) })),
  phrases: (s.f || []).map(x => ({ el: x.el, ru: x.ru || '' })), forms: s.f3 ? s.f3.join(' · ') : '' } };
function renderSenses(l, inl) {
  const yaz = (M && M.lang) || G.lang || 'el';
  if (yaz !== 'el' && SLV_YAZ.includes(yaz) && !LEX[l]) {
    const [box, top] = boxOf(inl, 'Значения');
    box.innerHTML = top + `<div class="e-head"><span class="lem">${esc(l)}</span></div><p class="muted">Открываю словарь…</p>`;
    Slovar.yazyk(yaz).statya(l).then(s => { if (s) LEX[l] = enDict(s); renderSenses2(l, inl); }, () => renderSenses2(l, inl));
    return;
  }
  renderSenses2(l, inl);
}
function renderSenses2(l, inl) {
  const D = LEX[l], [box, top] = boxOf(inl, 'Значения');
  if (!D) { box.innerHTML = top + `<div class="e-head"><span class="lem">${esc(l)}</span></div><p class="muted">Статьи пока нет.</p>`; return; }
  box.innerHTML = top + headHtml(l, D) + sensesHtml(D.dict) + `<div class="e-foot"><span>Значения написаны ИИ (Claude) по Викисловарю (CC BY-SA); человеком — не проверено.</span></div>`;
}
/* статья о происхождении — общий вид с «Словарём» (app/slovar.js, etimHtml; файлы el/etim-<отп>.txt.gz, tools/etim_telefon.py, и en/etim-…, tools/etim_en_telefon.py) */
function renderEtym(l, inl, lang = (M && M.lang) || 'el') {
  const [box, top] = boxOf(inl, 'Происхождение'), q = id => box.querySelector('#' + id);
  etymCur = l;
  if (!SLV_YAZ.includes(lang)) { box.innerHTML = top + `<div class="e-head"><span class="lem">${esc(l)}</span></div><p class="muted">Статей о происхождении для этого языка пока нет.</p>`; return; }
  const S = Slovar.yazyk(lang);  /* словарь и статьи — языка слова */
  /* заказанная статья пришла (app/slovar.js, «статья по нажатию — через Мак»): открыта она — перерисовать; экран ушёл — слушатель снять */
  const onNew = ev => { if (!box.isConnected || etymCur !== l) return removeEventListener('etim-statya', onNew); if (ev.detail.lemma === l) draw(S.etimSync(l)); };
  addEventListener('etim-statya', onNew);
  const draw = e => {
    if (etymCur !== l) return;
    box.innerHTML = top + S.etimHtml(l, e, undefined, S.est(l) === true) + (e ? `<div class="e-sec"><button class="link" id="eFlag" style="justify-self:start">Неверно?</button>
      <div id="eFlagBox" class="hidden" style="display:grid;gap:8px"><textarea id="eFlagText" placeholder="Что не так — коротко"></textarea><button class="btn" id="eFlagSave">Сохранить</button></div></div>` : '');
    if (!e) return;
    const flags = read(FKEY) || {};
    if (flags[l]) { q('eFlagText').value = flags[l].text; q('eFlag').textContent = 'Отмечено: неверно — изменить'; }
    q('eFlag').onclick = () => q('eFlagBox').classList.remove('hidden');
    q('eFlagSave').onclick = () => {
      const f = read(FKEY) || {}, t = q('eFlagText').value.trim();
      if (t) f[l] = { text: t, t: new Date().toISOString().slice(0, 16) }; else delete f[l];
      write(FKEY, f); setSynced('flags', f); q('eFlagBox').classList.add('hidden'); q('eFlag').textContent = t ? 'Отмечено: неверно — изменить' : 'Неверно?';
    };
  };
  /* слова статьи ведут в словарь — для ссылок нужен открытый словарь: не открыт — откроется, статья перерисуется со ссылками */
  if (!S.data) S.load().then(() => { if (etymCur === l && S.etimSync(l) !== undefined && box.isConnected && box.querySelector('.ety')) draw(S.etimSync(l)); }, () => {});
  const e0 = S.etimSync(l);
  if (e0 !== undefined) return draw(e0);
  box.innerHTML = top + '<p class="muted">Открываю статьи о происхождении…</p>';
  S.etim(l).then(draw, err => { if (etymCur === l) box.innerHTML = top + `<p class="muted">${esc(err.message || String(err))}</p>`; });
}
/* листок «Как пишется»: слово с местами, где звучит [и], [о], [е] (и двойные согласные, γγ, ευ): буквы, часть слова, почему, правило;
   sh — { t форма, l лемма, p часть речи, r перевод, u что написал человек } */
function renderPis(sh) {
  const l = sh.l, t = sh.t, L = lexOf(l) || {}, pos = sh.p || L.pos || '', ru = sh.r || L.ru || '', e = Slovar.etimSync(l), o = e && e.o;
  const pl = Pravopis.places(t, l, pos, o, sh.u), bad = pl.some(x => x.bad);
  $('eTtl').textContent = bad ? 'Почему эта буква' : 'Как пишется';
  $('eBody').innerHTML = `<div class="pv"><div class="pv-head"><span class="pv-hw el" lang="el">${Pravopis.wordHtml(t, pl)}</span><button class="gl-say" data-say="${esc(t)}" aria-label="Произнести">${Slovar.SPK}</button></div>
    <div class="small muted">${esc(cap(ru.split(/;\s*/)[0]))}${t.toLowerCase() !== l ? ` · форма слова <span class="el" lang="el">${esc(l)}</span>` : ''}</div>
    ${Pravopis.listHtml(pl)}
    <button class="ety-row" data-slv="${esc(l)}"><span class="k">Словарь ›</span><span class="g el" lang="el">${esc(l)}</span></button>${e ? Slovar.etimRow(l, e) : ''}
    </div>`;  /* без приписки о том, кто разобрал (Ваше слово 12.12.2026) */
  if (e === undefined) Slovar.etim(l).then(() => { if (sheetNow === sh) renderPis(sh); }, () => {});  /* статьи ещё открываются — перерисовать, когда откроются */
}
/* листок «Склонение»: полная таблица слова (код, app/sklon.js) и «Тип ›» — в Справочник; sh — { l лемма, p часть речи, r перевод } */
function renderSkl(sh) {
  const l = sh.l, L = lexOf(l) || {}, pos = sh.p || L.pos || '', ru = sh.r || L.ru || '', T = window.Sklon && Sklon.tablica(l, pos);
  $('eTtl').textContent = 'Склонение';
  if (!T) { $('eBody').innerHTML = `<div class="e-head"><span class="lem">${esc(l)}</span></div><p class="muted">Таблицы склонения для этого слова нет.</p>`; return; }
  const g = Sklon.golova(l, pos);
  $('eBody').innerHTML = `<div class="sk-sheet"><div class="pv-head"><span class="pv-hw el" lang="el">${esc(g)}</span><button class="gl-say" data-say="${esc(g)}" aria-label="Произнести">${Slovar.SPK}</button></div>
    ${ru ? `<div class="small muted">${esc(cap(String(ru).split(/;\s*/)[0]))}</div>` : ''}${T.html}
    <button class="ety-row" data-sp="skl/${esc(Sklon.tipId(T.t))}"><span class="k">Тип ›</span><span class="g">${esc(Sklon.tipName(T.t))}</span></button>
    <button class="ety-row" data-slv="${esc(l)}"><span class="k">Словарь ›</span><span class="g el" lang="el">${esc(l)}</span></button>
    <p class="small muted pv-foot">Таблицу построил код по типу склонения (Справочник, «Склонение»); код сверен с таблицами Викисловаря на словах Ваших текстов и двух тысячах частотных. Ударный слог выделен, сдвинувшееся ударение — красным.</p></div>`;
}
function renderHist(lang = 'el') {  /* история одного языка — той статьи, из которой открыта */
  $('eTtl').textContent = 'История';
  const log = read(EKEY) || [], seen = {};
  log.forEach((x, i) => { if ((x.g || 'el') !== lang) return; seen[x.l] = seen[x.l] || { n: 0, t: '', i: 0 }; seen[x.l].n++; if (x.t >= seen[x.l].t) { seen[x.l].t = x.t; seen[x.l].i = i; } });
  const items = Object.keys(seen).sort((a, b) => seen[b].t.localeCompare(seen[a].t) || seen[b].i - seen[a].i);  /* время — до минуты: в одну минуту — по порядку записи */
  $('eBody').innerHTML = `<div class="hist" style="display:grid;gap:8px"><input id="hQ" type="search" placeholder="Поиск" autocomplete="off"><div id="hList"></div></div>`;
  const S = Slovar.yazyk(lang), znach = l => (lexOf(l) || {}).ru || (lang === 'el' ? '' : ((S.etimSync(l) || {}).z || '').split(/;\s*/)[0]);
  const draw = q => {
    const qq = base(q || '');
    const rows = items.filter(l => !qq || base(l).includes(qq) || base(znach(l)).includes(qq));
    $('hList').innerHTML = rows.length ? rows.map(l => `<button data-etym="${esc(l)}" data-lang="${lang}"><span><span class="el">${esc(l)}</span> <span class="muted small">${esc(znach(l))}</span></span><span class="small muted">${esc((S.etimSync(l) || {}).g || '')} · ${seen[l].n} ${plural(seen[l].n, 'раз', 'раза', 'раз')}</span></button>`).join('')
      : `<p class="muted small">${items.length ? 'Ничего не найдено.' : 'Пока пусто: откройте статью долгим нажатием на слово.'}</p>`;
  };
  $('hQ').oninput = e => draw(e.target.value); draw('');
}
/* нажатия внутри карточки и окон — одним слушателем: «Значения» и data-etym открывают своё окно */
document.addEventListener('click', e => {
  const sk = e.target.closest('[data-skl]');  /* «Склонение ›» и слова Справочника → таблицы слова в «Словаре» (Ваше слово 12.12.2026: таблица везде одна) */
  if (sk && !sk.closest('.slv')) { e.stopPropagation(); push('slovar/' + encodeURIComponent(sk.dataset.skl) + '/tab'); applyLoc(); return; }
  const pt = e.target.closest('[data-pt]');  /* «Как пишется ›» и «Почему эта буква ›» → листок */
  if (pt) { e.stopPropagation(); push(curHash(), { k: 'pis', t: pt.dataset.pt, l: pt.dataset.pl, p: pt.dataset.pp || '', r: pt.dataset.pr || '', u: pt.dataset.pu || '' }); openSheet(history.state.sheet); return; }
  const ru = e.target.closest('[data-rule]'), ch = e.target.closest('[data-ch]');  /* правило и глава «Справочника» */
  const sp = e.target.closest('[data-sp]');
  if (sp) { e.stopPropagation(); spravGo(sp.dataset.sp.split('/')); return; }
  if (ru || ch) { e.stopPropagation(); spravGo(ru ? ['orf', ru.dataset.rule] : [ch.dataset.ch]); return; }
  const v = e.target.closest('[data-slv]');
  if (v && !v.closest('.slv')) { e.stopPropagation(); push(curHash(), { k: 'slv', l: v.dataset.slv, m: null, lang: v.dataset.lang || 'el' }); openSheet(history.state.sheet); return; }
  const z = e.target.closest('[data-say]');
  if (z) {
    e.stopPropagation();
    const yz = z.closest('#sprav') ? (z.dataset.lang || 'el') : (M && M.lang) || 'el';  /* в Справочнике — язык главы (21.12.2026) */
    if (SLV_YAZ.includes(yz)) Slovar.yazyk(yz).skazat(z.dataset.say, z, yz === 'it' ? itZvuk(z.dataset.say) : undefined);  /* свой голос по запросу (кэш), нет — голос телефона */
    else { const vc = voiceOf(yz); if (vc) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(z.dataset.say); u.voice = vc; u.lang = vc.lang; speechSynthesis.speak(u); } }
    return;
  }
  const s = e.target.closest('[data-senses]');
  if (s) { const box = inlineBox(s); if (box) showInline(box, null, b => renderSenses(s.dataset.senses, b)); else { push(curHash(), { k: 'senses', l: s.dataset.senses }); openSheet(history.state.sheet); } return; }
  const a = e.target.closest('[data-etym], [data-ety]');
  if (a && !a.closest('.slv')) { e.stopPropagation(); openEtym(a.dataset.etym || a.dataset.ety, a); }
});
/* карточка слова и статья под фразой закрываются нажатием мимо них (нажатие, перерисовавшее экран, — не в счёт) */
document.addEventListener('click', e => {
  if (!e.target.isConnected || e.target.closest('.gloss, .w, .sheet')) return;
  document.querySelectorAll('.gloss:not(.hidden)').forEach(g => g.classList.add('hidden'));
  document.querySelectorAll('.w.sel').forEach(x => x.classList.remove('sel'));
});
/* долгое нажатие на слово (≈ 450 мс) — сразу статья; обычное — карточка, как прежде. Слово статьи о происхождении (.ety-w):
   нажатие — статья словаря, долгое — его происхождение (8.12.2026); внутри «Словаря» (.slv) — его собственные нажатия */
let lp = null;
const lpSlovo = t => t.closest('.w') || (!t.closest('.slv') && t.closest('.ety-w'));
document.addEventListener('pointerdown', e => {
  const w = lpSlovo(e.target); if (!w || e.button > 0) return;
  w.classList.add('hold');
  const l = w.dataset.l || w.dataset.ety || w.dataset.slv;
  lp = { w, x: e.clientX, y: e.clientY, fired: false, t: setTimeout(() => { lp.fired = true; w.classList.remove('hold'); openEtym(l, w); }, 450) };
});
const lpCancel = () => {  /* после сработавшего долгого нажатия глотаем только ближайший click: на телефоне его может и не быть */
  if (!lp) return; clearTimeout(lp.t); lp.w.classList.remove('hold');
  if (!lp.fired) lp = null; else { const cur = lp; setTimeout(() => { if (lp === cur) lp = null; }, 400); }
};
document.addEventListener('pointermove', e => { if (lp && !lp.fired && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) lpCancel(); });
document.addEventListener('pointerup', lpCancel);
document.addEventListener('pointercancel', lpCancel);
document.addEventListener('click', e => { if (lp && lp.fired) { e.stopPropagation(); e.preventDefault(); lp = null; } }, true);
document.addEventListener('contextmenu', e => { if (e.target.closest('.w, .ety-w')) e.preventDefault(); });

/* слово фразы с мышью (8.12.2026, Ваше слово: «при наводе мышкой — основное из статьи, по клику — в словарь, оттуда назад»;
   «во всех режимах, где уместно» — «Повторение», «Обратный перевод», «Проверка»): наведение — карточка слова всплывающей
   у слова (перевод, формы, происхождение), нажатие — статья «Словаря» окном поверх; «назад» в нём — на тот же экран, ничего
   не перерисовано. Без мыши (телефон) — как было: нажатие — карточка под фразой; долгое нажатие — происхождение, везде */
const HOVER = matchMedia('(hover: hover) and (pointer: fine)');
let wpT = 0, wpW = null;
const wpLater = (fn, ms) => { clearTimeout(wpT); wpT = setTimeout(fn, ms); };
const wordOf = w => { const p = P && P.find(x => x.id === w.dataset.p); return p && p.words[+w.dataset.k] ? p : null; };
const popWord = t => { const w = t.closest && t.closest('.w'); return w && w.dataset.p && !w.closest('.slv, .sheet, .wpop') ? w : null; };
function wPopHide() {
  clearTimeout(wpT); if (!wpW) return;
  wpW = null; $('wPop').classList.add('hidden');
  document.querySelectorAll('.w.sel').forEach(x => x.classList.remove('sel'));
}
function wPopShow(w) {
  const p = w.isConnected && wordOf(w); if (!p) return;
  const k = +w.dataset.k, pop = $('wPop');
  wpW = w; pop.innerHTML = glossHtml(p.words[k], p, k); pop.classList.remove('hidden'); pop.scrollTop = 0;
  pickWord(w.closest('main') || document, w, p);
  wPopPlace();
}
function wPopPlace() {  /* и при росте карточки: происхождение догружается после показа (ResizeObserver ниже) */
  const w = wpW, pop = $('wPop'); if (!w || !w.isConnected) return;
  const r = w.getBoundingClientRect(), W = pop.offsetWidth, H = pop.offsetHeight, x = Math.max(8, Math.min(r.left, innerWidth - W - 8));
  /* под словом или над ним — где окно не ляжет на кнопки экрана («Ещё раз», «Дальше»; Ваше слово 21.12.2026) и влезает */
  const btns = [...document.querySelectorAll('main .btn')].map(b => b.getBoundingClientRect()).filter(b => b.width && b.height);
  const hit = y => btns.reduce((s, b) => s + Math.max(0, Math.min(x + W, b.right) - Math.max(x, b.left)) * Math.max(0, Math.min(y + H, b.bottom) - Math.max(y, b.top)), 0);
  const fits = y => y >= 8 && y + H <= innerHeight - 8;
  const vs = [r.bottom + 6, r.top - 6 - H].map(y => ({ y, h: hit(y), f: fits(y) }));
  const best = vs.find(v => v.f && !v.h) || vs.filter(v => v.f).sort((a, b) => a.h - b.h)[0] || vs[0];
  pop.style.left = x + 'px'; pop.style.top = best.y + 'px';
}
function wDict(l) {  /* статья словаря окном поверх: экран под ним остаётся как был */
  const lang = (M && M.lang) || 'el';
  if (SLV_YAZ.includes(lang)) push(curHash(), { k: 'slv', l, m: null, lang }); else push(curHash(), { k: 'senses', l });
  openSheet(history.state.sheet);
}
document.addEventListener('mouseover', e => {
  if (!HOVER.matches) return;
  if (e.target.closest('#wPop')) return clearTimeout(wpT);
  const w = popWord(e.target);
  /* ушли со слова — карточка прячется почти сразу (120 мс — успеть перейти в саму карточку); без карточки — отменить ждущую */
  if (!w) { if (wpW) wpLater(wPopHide, 120); else clearTimeout(wpT); return; }
  if (w === wpW) return clearTimeout(wpT);
  /* карточка — только если мышь задержалась на слове (Ваше слово 21.12.2026: «малейшее наведение выводит подсказки»): первая —
     через 500 мс, смена на соседнее слово — через 250 мс; проходящая к кнопкам мышь ничего не открывает */
  wpLater(() => wPopShow(w), wpW ? 250 : 500);
});
document.addEventListener('click', e => {  /* до обработчиков режимов: с мышью нажатие на слово — словарь, не карточка */
  if (!HOVER.matches || e.defaultPrevented) return;
  const w = popWord(e.target); if (!w) return;
  e.stopPropagation(); wPopHide(); wDict(w.dataset.l);
}, true);
$('wPop').addEventListener('click', e => { if (e.target.closest('[data-slv], [data-senses], [data-etym], [data-ety]')) wPopHide(); });
addEventListener('scroll', () => wpW && wPopHide(), { passive: true });
if (window.ResizeObserver) new ResizeObserver(() => wpW && wPopPlace()).observe($('wPop'));
addEventListener('popstate', wPopHide);

/* --- скорость: лесенка 0,8 · 1 · 1,5 · 2; «<» и «>» — ступенью ниже и выше; текущая — внутри кнопки звука (и в списке фраз между стрелками) --- */
const CHEV = d => `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const CH_L = 'M15 5l-7 7 7 7', CH_R = 'M9 5l7 7-7 7';
const RATE_IN = r => (r === 1 || r === 2 ? r.toFixed(1) : String(r)).replace('.', ',');
/* скорость — «−» и «+» (Ваш ответ 30.11.2026: стрелки «‹ ›» читались как «предыдущая / следующая фраза») */
const SVG_I = (d, px) => `<svg class="i" width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const MINUS = '<path d="M6 12h12"/>', PLUS = '<path d="M6 12h12M12 6v12"/>';
document.querySelectorAll('.ic.slower').forEach(b => b.innerHTML = SVG_I(MINUS, 30));
document.querySelectorAll('.ic.faster').forEach(b => b.innerHTML = SVG_I(PLUS, 30));
document.querySelectorAll('.speed').forEach(el => el.innerHTML =
  `<button class="slower" aria-label="Медленнее">${SVG_I(MINUS, 22)}</button><b aria-live="polite"></b><button class="faster" aria-label="Быстрее">${SVG_I(PLUS, 22)}</button>`);
/* кнопка звука — залитый круг, вокруг кольцо хода фразы; скорость — подписью под кнопкой */
document.querySelectorAll('.ic.play').forEach(b => {
  b.innerHTML = `<svg class="ring" viewBox="0 0 68 68" aria-hidden="true"><circle cx="34" cy="34" r="32"/></svg><span class="gl"></span>`;
  const w = document.createElement('span'); w.className = 'playw'; b.replaceWith(w); w.append(b);
  const r = document.createElement('span'); r.className = 'rate'; w.append(r);
});
function paintSpeed() {
  const k = RATES.indexOf(G.rate);
  document.querySelectorAll('.slower').forEach(b => b.disabled = k <= 0);
  document.querySelectorAll('.faster').forEach(b => b.disabled = k >= RATES.length - 1);
  document.querySelectorAll('.speed b').forEach(e => e.textContent = RATE_IN(G.rate));
  document.querySelectorAll('.playw .rate').forEach(e => { const t = RATE_IN(G.rate) + '×'; if (e.textContent && e.textContent !== t && !CALM.matches) e.animate([{ transform: 'scale(1.25)', color: 'var(--accent)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); e.textContent = t; });
  document.querySelectorAll('.speed b').forEach(e => e.setAttribute('aria-label', 'Скорость ' + RATE_LBL(G.rate)));
}
function setRate(d) {
  const k = RATES.indexOf(G.rate) + d; if (k < 0 || k >= RATES.length) return;
  G.rate = RATES[k]; saveG(); paintSpeed();
  if (owner) audio.playbackRate = audio.defaultPlaybackRate = G.rate;  /* звучащее ускоряется на ходу */
}
document.querySelectorAll('.slower').forEach(b => b.onclick = () => setRate(-1));
document.querySelectorAll('.faster').forEach(b => b.onclick = () => setRate(1));
/* кнопка звука: значок + скорость под ним; paintOwner меняет только значок */
const playInner = on => on ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5.5" width="4" height="13" rx="1"/><rect x="13.5" y="5.5" width="4" height="13" rx="1"/></svg>'
  : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
const EYE = '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
const EYE_OFF = '<path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3 3l18 18"/>';
const eyeSvg = d => SVG_I(d, 30);
/* глаз — переключатель: открыт — текст виден (нажать — скрыть), перечёркнут — скрыт (нажать — показать) */
function paintEye(b, hidden, what) { b.innerHTML = eyeSvg(hidden ? EYE_OFF : EYE); b.setAttribute('aria-pressed', String(hidden)); b.setAttribute('aria-label', (hidden ? 'Показать ' : 'Скрыть ') + what); }
$('sDone').innerHTML = SVG_I('<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>', 30);
$('sLrn').innerHTML = ICO_LRN;

/* заголовок экрана занятия — кнопка «назад»: к тексту, на полку или к ступеням «Собери» (Ваш ответ 30.11.2026) */
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => b.dataset.back === '' ? goShelf() : goBack(b.dataset.back === 'text' ? (M ? M.id : '') : b.dataset.back));  /* «‹ Проверка» и др. с полки — на главную (09.12.2026) */
/* --- Повторение: один экран; ряд кнопок ✓ · < · ▶ · > · глаз; оценки нет — первая проверка письмом на следующий день --- */
let sk = { i: 0, hide: false };
/* следующая фраза, которую не пропускаем («выучено»); все выучены — просто следующая */
const nextIdx = (i, step) => { for (let k = 1; k <= P.length; k++) { const j = (i + k * step + P.length * 2) % P.length; if (!skipped(S, P[j].id)) return j; } return (i + step + P.length) % P.length; };
function skorOpen(i) {
  show('skor');
  sk = { i: i % P.length, hide: sk.hide };  /* скрыт текст или нет — как было на прошлой фразе */
  skorRender();
}
function skorRender() {
  phNew();
  const p = P[sk.i];
  $('sCnt').innerHTML = M.blok ? (p.star ? ZV_SVG + ' ' : '') + 'с блокировки' : `${sk.i + 1} / ${P.length}`;
  $('sText').innerHTML = wordsHtml(p);
  $('sText').classList.toggle('vh', sk.hide);
  paintEye($('sEye'), sk.hide, 'текст');
  $('sRu').textContent = p.ru;
  $('sGloss').classList.add('hidden');
  $('sLrn').dataset.lrn = sk.i; paintLrn();
  /* полоска делений: пройдено сегодня — синим, выучено — зелёным, текущая — тёмная и выше (больше 80 фраз — без полоски) */
  const t0 = dayOf(Date.now()).getTime(), seg = P.length <= 80 && !M.blok;
  const today = new Set(seg ? S.log.filter(x => x.m === 'povt' && x.t && tOf(x) >= t0).map(x => x.p) : []);
  $('sSegs').classList.toggle('hidden', !seg);
  $('sSegs').innerHTML = seg ? P.map((q, j) => `<i class="${isLearned(S, q.id) || S.colors[q.id] === 'g' ? 'g' : today.has(q.id) ? 'done' : ''}${j === sk.i ? ' cur' : ''}"></i>`).join('') : '';
  document.querySelectorAll('#sText .w').forEach(e => e.onclick = () => {
    if (sk.hide) return;
    const g = $('sGloss'); g.innerHTML = glossHtml(p.words[+e.dataset.k], p, +e.dataset.k); g.classList.remove('hidden'); pickWord($('sText'), e, p);
  });
  paintSpeed(); paintOwner();
  /* звук — только по «▶»: автозапуска нет (Ваше слово, 5 ноября 2026) */
}
$('sPlay').onclick = () => toggle($('sPlay'), () => playBy($('sPlay'), sk.i, G.rate));
/* свайп влево — следующая карточка, вправо — предыдущая; с последней — к первой и наоборот (по кругу).
   Отметки «пройдено» свайп не ставит — это ✓; «выучено» пропускаются, как и при ✓ */
function onSwipe(el, fn) {
  let st = null;
  el.addEventListener('touchstart', e => {
    const t = e.touches[0];
    st = e.touches.length === 1 && !e.target.closest('textarea, input') && t.clientX > 20 && t.clientX < innerWidth - 20 ? { x: t.clientX, y: t.clientY, t: Date.now() } : null;
  }, { passive: true });
  el.addEventListener('touchend', e => {
    if (!st) return; const t = e.changedTouches[0], dx = t.clientX - st.x, dy = t.clientY - st.y, ok = Date.now() - st.t < 800; st = null;
    if (ok && Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) fn(dx < 0 ? 1 : -1);
  }, { passive: true });
}
const slideIn = (el, d) => { el.classList.remove('sw-n', 'sw-p'); void el.offsetWidth; el.classList.add(d > 0 ? 'sw-n' : 'sw-p'); };
/* к соседней фразе (решение А): карточка уезжает в сторону жеста, новая въезжает с другой стороны */
let skBusy = false;
async function skStep(d, from = 0) {
  const c = document.querySelector('#skor .pcard');
  if (skBusy) return;
  if (sk.back) { stop(); c.style.transform = ''; return blokBack(); }  /* со фразы с блокировки свайп — назад к блоку */
  skBusy = true; stop();
  try {
    const w = c.offsetWidth, t = ms => CALM.matches ? 1 : ms;
    await c.animate([{ transform: `translateX(${from}px)`, opacity: 1 }, { transform: `translateX(${-d * w * .6}px)`, opacity: 0 }], { duration: t(140), easing: 'ease-in', fill: 'forwards' }).finished;
    sk.i = nextIdx(sk.i, d); S.skorAt = sk.i; save(); skorRender();
    c.style.transform = ''; c.getAnimations().forEach(a => a.cancel());
    await c.animate([{ transform: `translateX(${d * w * .35}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: t(260), easing: 'cubic-bezier(.2,.8,.2,1)' }).finished;
  } finally { skBusy = false; }
}
/* жест: карточка идёт за пальцем; отпустили дальше 64 px — к соседней, ближе — упруго на место. Жест — не нажатие на слово */
(() => {
  const c = document.querySelector('#skor .pcard'); let x0 = null, y0 = 0, dx = 0, moved = false;
  c.addEventListener('pointerdown', e => { if (skBusy || e.button > 0 || e.target.closest('button, textarea') || e.clientX < 20 || e.clientX > innerWidth - 20) return; x0 = e.clientX; y0 = e.clientY; dx = 0; moved = false; });
  c.addEventListener('pointermove', e => {
    if (x0 == null) return; dx = e.clientX - x0;
    if (!moved) { if (Math.abs(e.clientY - y0) > 12 && Math.abs(e.clientY - y0) > Math.abs(dx)) { x0 = null; return; } if (Math.abs(dx) > 8) { moved = true; c.setPointerCapture(e.pointerId); } }
    if (moved) { c.style.transform = `translateX(${dx}px)`; c.style.opacity = 1 - Math.min(Math.abs(dx) / 500, .4); }
  });
  const up = () => {
    if (x0 == null) return; x0 = null; c.style.opacity = '';
    if (!moved) return;
    if (Math.abs(dx) > 64) skStep(dx < 0 ? 1 : -1, dx);
    else { c.style.transform = ''; if (!CALM.matches) c.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    c.addEventListener('click', ev => ev.stopPropagation(), { capture: true, once: true });
  };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
})();
function btGo(d) {  /* к соседнему куску: свайп, ⌘← / ⌘→; по кругу, «выучено» целиком — мимо */
  const K = btPieces(); let c = bt.c;
  for (let k = 0; k < K.length; k++) { c = (c + d + K.length) % K.length; if (!K[c].every(i => skipped(S, P[i].id))) break; }
  S.btI = K[c][0]; S.btAt = Math.max(0, CHUNKS.findIndex(ch => ch.includes(S.btI))); save();
  btOpen(c, true); slideIn(document.querySelector('#bt .card'), d);
  return true;
}
onSwipe($('bt'), btGo);
$('sPrev').onclick = () => skStep(-1); $('sNext').onclick = () => skStep(1);
/* клавиши «Повторения» (широкий экран): пробел — слушать, ← → — фразы, ↑ — выучено, Enter — пройдено */
addEventListener('keydown', e => {
  if (!shown('skor') || sheetNow || e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))) return;
  const k = { ' ': () => $('sPlay').click(), ArrowLeft: () => skStep(-1), ArrowRight: () => skStep(1), ArrowUp: () => $('sLrn').click(), Enter: () => $('sDone').click() }[e.key];
  if (k && !((e.key === ' ' || e.key === 'Enter') && e.target.closest && e.target.closest('button, a'))) { e.preventDefault(); k(); }
});
$('sEye').onclick = () => { sk.hide = !sk.hide; $('sText').classList.toggle('vh', sk.hide); paintEye($('sEye'), sk.hide, 'текст'); if (sk.hide) $('sGloss').classList.add('hidden'); };
$('sDone').onclick = () => {
  stop(); passed(sk.i); projti(M.lang || 'el');
  if (sk.back) return blokBack();  /* фраза с блокировки пройдена — назад к блоку, к следующей его фразе */
  S.skorAt = nextIdx(sk.i, 1); save();
  sk.i = S.skorAt;
  if (blokTurn()) return;
  skorRender(); window.scrollTo(0, 0);
  if (!CALM.matches) document.querySelector('#skor .pcard').animate([{ transform: 'translateX(35%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
};

/* --- Обратный перевод: один экран — шаг 2 (поле на каждую фразу), шаг 3 — сверка; шага 1 (читать оригинал) нет — сразу русский и пустое поле (Ваше слово, 28.11.2026) ---
   Поле сразу высотой во весь будущий ввод: под ним невидимый двойник с оригиналом (или с написанным, если оно длиннее).
   Справа у фразы столбец: «выучено» · «трудно» · «не знаю». Глаз — один, в ряду звука, на все фразы куска: «или-или» —
   виден оригинал — поля нет, скрыт — поле с написанным (Ваше слово, 7 ноября 2026). Под фразами — звук, ниже — кнопки шага.
   Оценку ставит сверка, по первой попытке; «Ещё раз» её не меняет; «трудно»/«не знаю», нажатые в этом куске, сверка не перебивает.
   Фразы с «выучено» полей не получают. */
let bt = { c: 0, step: 2, hid: {}, tries: 0, res: {}, self: {}, held: {} };  /* held — оценка сверки, уступившая своей отметке */
/* куски по настройке «фраз за раз» (1–3): кусок текста (по смыслу) режется ровно, не больше N фраз, через свою границу не переходит */
let btK = [], btKey = '';
function btPieces() {
  const n = G.btN || 3, key = M.id + ':' + n;
  if (btKey !== key) {
    btK = []; btKey = key;
    CHUNKS.forEach(ch => {
      const parts = Math.ceil(ch.length / n), b = Math.floor(ch.length / parts), x = ch.length % parts;
      for (let k = 0, at = 0; k < parts; k++) { const len = b + (k < x ? 1 : 0); btK.push(ch.slice(at, at + len)); at += len; }
    });
  }
  return btK;
}
/* где остановился — номер фразы (btI): не зависит от «фраз за раз»; прежний btAt — номер куска текста, его держим для старых версий */
const btPos = () => S.btI ?? ((CHUNKS[S.btAt] || CHUNKS[0])[0]);
function btOpenAt(i, exact) { const c = btPieces().findIndex(k => k.includes(i)); btOpen(Math.max(0, c), exact); }
const btCur = () => btPieces()[bt.c];
const btIdx = () => btCur().filter(i => !skipped(S, P[i].id));
const GRADE_LBL = { g: 'знаю', y: 'с трудом', r: 'не знаю' };
const ICO_HARD = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 7v6"/><path d="M12 16.8v.2"/></svg>';
const ICO_DUNNO = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.4-2.7 4"/><path d="M12 17.2v.1"/></svg>';
const marksHtml = i => `<div class="marks">${lrnBtn('mk', i)}<button class="mk y" data-self="${i}" data-c="y" aria-pressed="false" aria-label="Трудно — пусть вернётся пораньше">${ICO_HARD}</button><button class="mk r" data-self="${i}" data-c="r" aria-pressed="false" aria-label="Не знаю — пусть вернётся завтра">${ICO_DUNNO}</button></div>`;
/* пройденные куски (09.12.2026): вернулись — свайпом, ⌘← / ⌘→, «Далее» — кусок как оставили (написанное, сверка, оценка);
   оценка — по первой попытке, повторно не ставится (tries). Пока экран открыт; вошли заново — с чистого */
let btWas = { key: '', m: {} };
function btOpen(c, exact) {  /* exact — открыт «›» у фразы: кусок с ней, даже если вся она «выучено» */
  phNew();
  const was = shown('bt');
  show('bt');
  const K = btPieces();
  if (!was || btWas.key !== btKey) btWas = { key: btKey, m: {} };
  else if (document.querySelector('#bLines .line')) { const v = {}; document.querySelectorAll('#bLines textarea').forEach(t => v[t.dataset.i] = t.value); btWas.m[bt.c] = { bt: { ...bt }, v }; }
  c = c % K.length;
  if (!exact) for (let k = 0; k < K.length && K[c].every(i => skipped(S, P[i].id)); k++) c = (c + 1) % K.length;
  const w = btWas.m[c];
  bt = w ? { ...w.bt } : { c, step: 2, hid: {}, tries: 0, res: {}, self: {}, held: {} };
  if (!w) btIdx().forEach(i => bt.hid[i] = true);
  $('bCnt').textContent = `${c + 1} / ${K.length}`;
  $('bLines').innerHTML = K[c].map(i => `<div class="line has-mk" data-i="${i}"><div class="slot"></div><span class="ru-line">${esc(P[i].ru)}</span>${marksHtml(i)}<div class="gloss hidden"></div></div>`).join('');
  btRender(w && w.v); window.scrollTo(0, 0); afterShow(btFocus);
  if (!w && !btIdx().length) $('bCheck').click();  /* весь кусок «выучено» — сверять нечего */
}
/* верное из сверки — со словами, на которые можно нажать (карточка слова, статья) */
const PIS_U = {};  /* «фраза:слово» → как человек написал слово с ошибкой в букве: карточка слова показывает «Почему эта буква» (app/pravopis.js) */
function origTap(d, p) {
  let at = 0;
  Object.keys(PIS_U).forEach(x => { if (x.startsWith(p.id + ':')) delete PIS_U[x]; });
  return d.os.map((h, k) => {
    const j = p.words.findIndex((w, q) => q >= at && w.t.replace(/[’‘ʼ`]/g, "'") === d.ob[k]);  /* английский: сверка видит ’ как ' */
    const pr = d.pu ? esc(d.pu[k].pre) : '', sf = d.pu ? esc(d.pu[k].suf) : '';
    if (j < 0) return pr + h + sf;
    at = j + 1;
    if (d.uo && d.uo[k] && h.includes('class="cx')) PIS_U[p.id + ':' + j] = d.uo[k];
    return pr + (p.words[j].l ? `<span class="w" data-p="${esc(p.id)}" data-k="${j}" data-l="${esc(p.words[j].l)}">${h}</span>` : h) + sf;
  }).join(' ');
}
function btRender(keep) {  /* keep — что оставить в полях при «Ещё раз»; иначе в полях остаётся написанное */
  const live = new Set(btIdx()), cur = {};
  document.querySelectorAll('#bLines textarea').forEach(t => cur[t.dataset.i] = t.value);
  document.querySelectorAll('#bLines .line').forEach(l => {
    const i = +l.dataset.i, p = P[i], slot = l.querySelector('.slot'), hid = !!bt.hid[i];
    l.querySelector('.gloss').classList.add('hidden');
    if (!live.has(i)) slot.innerHTML = `<span class="el known">${wordsHtml(p)}</span>`;
    else if (bt.step === 2) {
      slot.innerHTML = `<span class="el${hid ? ' hidden' : ''}">${wordsHtml(p)}</span><div class="ta${hid ? '' : ' hidden'}"><div class="ta-g" aria-hidden="true"></div><textarea data-i="${i}" id="in-${i}" lang="${esc(M.lang || 'el')}" rows="1" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="${esc(p.ru)}"></textarea></div>`;
      const t = slot.querySelector('textarea'), v = keep ? keep[i] : cur[i]; if (v) t.value = v;
      taFit(t);
    } else {
      const r = bt.res[i];
      slot.innerHTML = `<div class="cmp">${r.a ? `<span class="el you">${r.d.u}</span>` : ''}<span class="el">${r.a ? origTap(r.d, p) : `<span class="miss">${wordsHtml(p)}</span>`}</span><span class="grade ${r.g}">${GRADE_LBL[r.g]}</span></div>${r.a && r.g !== 'g' ? vbLink(r.a, TX(p), M.lang) : ''}`;
    }
    /* оригинал: слово — карточка (долгое нажатие — статья), мимо слов — звук фразы */
    const el = slot.querySelector('.el:not(.you)');
    if (el) el.onclick = ev => {
      const w = ev.target.closest('.w');
      if (w) { const g = l.querySelector('.gloss'); g.innerHTML = glossHtml(p.words[+w.dataset.k], p, +w.dataset.k); g.classList.remove('hidden'); pickWord($('bLines'), w, p); return; }
      toggle(l, () => { playBy(l, i, G.rate, () => l.classList.remove('playing')); l.classList.add('playing'); });
    };
  });
  paintMarks();
  const all = btCur().filter(i => live.has(i));
  paintEye($('bEye'), all.length > 0 && all.every(i => bt.hid[i]), 'оригинал');
  $('bEye').disabled = bt.step === 3 || !all.length;
  $('bCheck').classList.toggle('hidden', bt.step !== 2);
  $('bS3').classList.toggle('hidden', bt.step !== 3);
  $('bOn').textContent = bt.c + 1 < btPieces().length ? 'Далее' : 'Готово';
  paintSpeed(); paintOwner();
}
const btFocus = () => { const t = [...document.querySelectorAll('#bLines .ta:not(.hidden) textarea')].find(x => !x.value); if (t) t.focus({ preventScroll: true }); };
/* высота поля — по двойнику: оригинал или написанное, что длиннее; пробел в конце держит строку под курсором после переноса */
function taFit(t) { const o = TX(P[+t.dataset.i]), v = t.value; t.previousElementSibling.textContent = (v.length > o.length ? v : o) + ' '; }
$('bLines').addEventListener('input', e => { if (e.target.matches('.ta textarea')) taFit(e.target); });
/* глаз в ряду звука — все фразы куска сразу (есть видимый оригинал — скрыть все, иначе показать все) */
$('bEye').onclick = () => {
  const all = btIdx(), on = !all.every(i => bt.hid[i]);
  all.forEach(i => bt.hid[i] = on); btRender(); if (on) btFocus();
};
$('bPlay').onclick = () => toggle($('bPlay'), () => playSeq($('bPlay'), btCur(), G.rate, i => { const l = document.querySelector(`#bLines .line[data-i="${i}"]`); l && l.classList.add('playing'); }));
$('bCheck').onclick = () => {
  const first = bt.tries === 0;
  stop();
  btIdx().forEach(i => {
    const t = $('in-' + i), a = t ? t.value.trim() : '';
    const d = a ? diffN(a, TX(P[i]), M.lang) : null;
    bt.res[i] = { a, d, g: d ? d.g : 'r' };
    if (first) {  /* оценка — по первой попытке: цвет, написанное, журнал; своя отметка в этом куске — главнее */
      slProshFraza(M, S, P[i]);  /* написанное сейчас затрёт прежнее — его слова сначала в счёт (app/slova.js) */
      if (a) S.written[P[i].id] = a;
      if (bt.self[i] && selfOf(S, P[i].id)) bt.held[i] = true; else { mark(i, bt.res[i].g, 'bt'); slSverka(M, S, P[i], d, a); }
    }
  });
  bt.tries++; save();
  bt.step = 3; btRender(); window.scrollTo(0, 0);
  const gs = btIdx().map(i => bt.res[i].g); if (gs.length) buzzGrade(gs);
};
/* «Ещё раз»: поля фраз с ошибками пустеют, верные («знаю») остаются заполненными */
$('bAgain').onclick = () => {
  stop();
  const keep = {}; btIdx().forEach(i => { if (bt.res[i].g === 'g') keep[i] = bt.res[i].a; });
  bt.step = 2; bt.hid = {}; btIdx().forEach(i => bt.hid[i] = true); btRender(keep); window.scrollTo(0, 0); btFocus();
};
/* «Далее» — всегда: идти дальше, не выучив фразу, — выбор человека */
$('bOn').onclick = () => {
  const K = btPieces(), last = bt.c + 1 >= K.length;
  projti(M.lang || 'el', (K[bt.c] || [0]).length);  /* кусок — 1–3 фразы: пройдено столько фраз */
  S.btI = K[(bt.c + 1) % K.length][0];
  S.btAt = Math.max(0, CHUNKS.findIndex(ch => ch.includes(S.btI))); save();
  last ? goBack(M.id) : btOpenAt(S.btI);
};

/* сверка написанного: слова сводятся с оригиналом (одинаковые — и похожие, если совпадает хотя бы половина букв),
   в похожих выделяются только ошибочные буквы; ударение — отдельной пометкой, регистр не в счёт */
const tok = s => s.match(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu) || [];
/* английский: слово с апострофом — одно (don't, bug's), ’ и ' — одно и то же; для сверки слово раскладывается на части:
   сокращение — на полную форму (I'm = I am, don't = do not, can't = can not = cannot), британское — на американское (colour = color) */
const tokEn = s => s.replace(/[’‘ʼ`]/g, "'").match(/[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*/gu) || [];
const EN_WHOLE = { "can't": 'can not', cannot: 'can not', "won't": 'will not', "shan't": 'shall not', "ain't": 'is not', "let's": 'let us', "y'all": 'you all', outta: 'out of', gonna: 'going to', wanna: 'want to', gotta: 'got to' };
const EN_IS = new Set(['he', 'she', 'it', 'that', 'there', 'here', 'what', 'who', 'where', 'how', 'when', 'this']);  /* 's после них — is; у прочих — притяжательное */
const EN_TAIL = { "n't": ' not', "'m": ' am', "'re": ' are', "'ve": ' have', "'ll": ' will', "'d": ' would' };
const EN_BR = { colour: 'color', colours: 'colors', favourite: 'favorite', favourites: 'favorites', neighbour: 'neighbor', neighbours: 'neighbors', honour: 'honor', centre: 'center', theatre: 'theater', metre: 'meter', litre: 'liter', grey: 'gray', mum: 'mom', mummy: 'mommy', travelling: 'traveling', travelled: 'traveled', realise: 'realize', organise: 'organize', practise: 'practice', programme: 'program', jewellery: 'jewelry', pyjamas: 'pajamas', cheque: 'check', tyre: 'tire', aeroplane: 'airplane' };
function partsEn(w) {
  let x = w.toLowerCase();
  if (EN_WHOLE[x]) return EN_WHOLE[x].split(' ');
  for (const k in EN_TAIL) if (x.endsWith(k) && x.length > k.length) return (x.slice(0, -k.length) + EN_TAIL[k]).split(' ').map(y => EN_BR[y] || y);
  if (x.endsWith("'s") && EN_IS.has(x.slice(0, -2))) return [x.slice(0, -2), 'is'];
  return [EN_BR[x] || x];
}
const base = w => w.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ς/g, 'σ');  /* без ударений и регистра — для карточки слова и статьи */
const gl =w => w.normalize('NFD').match(/\P{M}\p{M}*/gu) || [];  /* буква со своими знаками */
const gb = g => g[0].toLowerCase().replace(/ς/g, 'σ');
const gm = g => g.slice(1).split('').sort().join('');
function lev(A, B) {  /* таблица расстояний правки по буквам (без знаков) */
  const D = Array.from({ length: A.length + 1 }, (_, i) => [i, ...new Array(B.length).fill(0)]);
  for (let j = 1; j <= B.length; j++) D[0][j] = j;
  for (let i = 1; i <= A.length; i++) for (let j = 1; j <= B.length; j++)
    D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
  return D;
}
function charDiff(u, o) {  /* слово человека и верное → разметка букв в обоих */
  const a = gl(u), b = gl(o), A = a.map(gb), B = b.map(gb), D = lev(A, B);
  const ca = new Array(a.length).fill(''), cb = new Array(b.length).fill('');
  let i = a.length, j = b.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1)) {
      if (A[i - 1] !== B[j - 1]) ca[i - 1] = cb[j - 1] = 'cx';
      else if (gm(a[i - 1]) !== gm(b[j - 1])) ca[i - 1] = cb[j - 1] = 'ca';
      i--; j--;
    } else if (i > 0 && D[i][j] === D[i - 1][j] + 1) ca[--i] = 'cx';
    else cb[--j] = 'cx';
  }
  const html = (g, c) => g.map((x, k) => c[k] ? `<span class="${c[k]}">${esc(x.normalize('NFC'))}</span>` : esc(x.normalize('NFC'))).join('');
  return [html(a, ca), html(b, cb)];
}
/* в верном слово с ошибкой выделяется целиком, подложкой (Ваше слово, 28.11.2026): красной — ошибка в буквах, жёлтой — только ударение;
   в своём — по-прежнему по буквам */
const whole = (h, w) => h.includes('class="cx') ? `<span class="cx cw">${esc(w)}</span>` : h.includes('class="ca') ? `<span class="ca cw">${esc(w)}</span>` : h;
/* растянутое междометие (10.12.2026): «Ahhh» = «Ah», «Ωχχχ» = «Ωχ» — три и больше одинаковых букв подряд считаются одной */
const clp = w => gl(w).map(gb).join('').replace(/(.)\1{2,}/gu, '$1');
const stretched = (u, o) => clp(u) === clp(o) && gl(u).map(gb).join('') !== gl(o).map(gb).join('');
/* слово чужого письма (10.12.2026, Ваше слово: «прощать ошибки в других языках», «στο waiting room»): в греческом — латиница,
   в английском — греческие и русские буквы. Такое слово эталона не проверяется: верно, как бы ни было написано, и даже пропущенное */
const foreign = (w, lang) => lang === 'en' || lang === 'it' ? /[\u0370-\u03ff\u1f00-\u1fff\u0400-\u04ff]/.test(w) : /[A-Za-z]/.test(w) && !/[\u0370-\u03ff\u1f00-\u1fff]/.test(w);
/* два законных ударения (10.12.2026, Ваше слово: «καύσιμου и καυσίμου — два варианта»): такое слово — верно и без жёлтой пометки.
   Пары — по одной, сверенные: καύσιμο как существительное — καυσίμου (норма), как прилагательное καύσιμος — καύσιμου, в речи — оба */
const ACC_VAR = [['καύσιμου', 'καυσίμου'], ['καύσιμων', 'καυσίμων']];
const accVar = (u, o) => { const a = u.toLowerCase().normalize('NFC'), b = o.toLowerCase().normalize('NFC');
  return a !== b && ACC_VAR.some(([x, y]) => (a === x && b === y) || (a === y && b === x)); };
function sim(u, o) {  /* 2 — то же слово (без ударений), иначе доля совпавших букв, если не меньше половины */
  const A = gl(u).map(gb), B = gl(o).map(gb);
  if (A.join('') === B.join('') || clp(u) === clp(o)) return 2;
  const v = 1 - lev(A, B)[A.length][B.length] / Math.max(A.length, B.length);
  return v >= .5 ? v : -1;
}
/* служебные слова длиннее трёх букв: ошибка в них — «не знаю», одна буква меняет слово (στον / στην); короче четырёх — служебные все */
const FUNC = new Set(['στον', 'στην', 'στουσ', 'στισ', 'στων', 'αυτοσ', 'αυτη', 'αυτο', 'αυτου', 'αυτησ', 'αυτον', 'αυτην', 'αυτοι', 'αυτεσ', 'αυτα', 'αυτων', 'αυτουσ',
  'εμεισ', 'εσεισ', 'εμενα', 'εσενα', 'ενασ', 'εναν', 'ενοσ', 'μιασ', 'μιαν', 'τουσ', 'προσ', 'χωρισ', 'μεχρι', 'κατα', 'μετα', 'παρα', 'αντι', 'οποιοσ', 'οποια', 'οποιο', 'ποιοσ', 'ποια', 'ποιο',
  'this', 'that', 'these', 'those', 'them', 'they', 'their', 'theirs', 'your', 'yours', 'with', 'from', 'into', 'onto', 'over', 'about', 'what', 'which', 'whom', 'whose']);
/* конечное -ν (12.12.2026, Ваше слово: «στη κοινότητα» было «не знаю»): την/τη, στην/στη, δεν/δε, μην/μη — одно слово, ν — только
   правописание (правило d-nu «Справочника»), падеж и род верны. Написано по правилу перед следующим словом эталона — верно, даже если
   эталон иначе; против правила — «с трудом», не «не знаю». δεν, μην с ν — верно и перед прочими согласными (δεν θα — живое письмо).
   αυτή/αυτήν — отдельно (avtiOk): αυτή — ещё и именительный падеж */
const NU = new Set(['την', 'στην', 'δεν', 'μην']);
const nuB = w => gl(w).map(gb).join('');
const nuPair = (u, o) => { const a = nuB(u), b = nuB(o); return a !== b && (NU.has(a) ? a.slice(0, -1) === b : NU.has(b) && b.slice(0, -1) === a); };
function nuOk(u, next) {  /* слово человека стоит по правилу перед next (следующее слово эталона) */
  const a = nuB(u), n = next ? nuB(next) : '';
  const keep = !n || /^[αεηιουω]/.test(n) || /^(κ|π|τ|ξ|ψ|μπ|ντ|γκ|τσ|τζ)/.test(n);
  return a.endsWith('ν') ? keep || a === 'δεν' || a === 'μην' : !keep;
}
/* αυτή / αυτήν (30.12.2026, Ваше слово: «αυτήν τη συζήτηση» было «не знаю» при эталоне «αυτή τη συζήτηση»): в винительном верно и то и другое
   (правило — с ν, без ν тоже пишут), в именительном (αυτή η συζήτηση) αυτήν — ошибка, как была. Падежа у слов эталона в сверке нет
   (и в разметке он не везде), поэтому винительный — по самому эталону: αυτήν; αυτή перед τη / την; после предлога; последним словом после στη(ν) +
   слово (στην ντουλάπα αυτή). Не ясно — строго, как именительный. B — слова эталона, k — номер слова */
const AVTI_PR = new Set(['σε', 'σ', 'με', 'για', 'γι', 'από', 'απ', 'προς', 'χωρίς', 'κατά'].map(nuB));
function avtiOk(u, B, k) {
  const a = nuB(u), b = nuB(B[k].w), at = j => B[j] ? nuB(B[j].w) : '';
  if (!(a === 'αυτην' && b === 'αυτη') && !(a === 'αυτη' && b === 'αυτην')) return false;
  return b === 'αυτην' || /^την?$/.test(at(k + 1)) || AVTI_PR.has(at(k - 1)) || (!B[k + 1] && /^στην?$/.test(at(k - 2)));
}
/* оценка слова: 0 — верно (ошибки только в ударениях — тоже верно), 1 — одна буква в смысловом слове длиннее трёх букв, 2 — иначе */
function wordGrade(u, o) {
  const A = gl(u).map(gb), B = gl(o).map(gb), d = lev(A, B)[A.length][B.length];
  if (!d) return 0;
  return d === 1 && B.length > 3 && !FUNC.has(B.join('')) ? 1 : 2;
}
/* ссылка на главу у ошибки в форме глагола (21.12.2026, как «Порядок слов ›»): слово эталона — форма глагола (по словарю), написано
   похожее, но другое; глава — по форме: -ομαι → «Глаголы на -ομαι», после να → «Сослагательное», έχω + -ει → «Перфект», иначе «Спряжение» */
const VB_CH = { spr: 'Спряжение', sub: 'Сослагательное', pas: 'Глаголы на -ομαι', perf: 'Перфект' };
function vbLink(user, ref, lang) {
  if (lang !== 'el' || !user || !ref || !window.Slovar || !Slovar.formaGlagola) return '';
  const U = tok(user), O = tok(ref), seen = new Set();
  O.forEach((o, k) => {
    if (U.some(u => sim(u, o) === 2)) return;
    const u = U.find(u => { const v = sim(u, o); return v > 0 && v < 2; }); if (!u) return;
    const l = Slovar.formaGlagola(o); if (!l) return;
    const pw = O[k - 1] ? O[k - 1].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() : '';
    seen.add(/(ομαι|άμαι|ούμαι|ιέμαι|ώμαι)$/.test(l) ? 'pas' : pw === 'να' ? 'sub' : /^εχ(ω|εισ|ει|ουμε|ετε|ουν)$/.test(pw.replace(/ς/g, 'σ')) && /ει$/.test(o.normalize('NFD').replace(/[̀-ͯ]/g, '')) ? 'perf' : 'spr');
  });
  return seen.size ? `<p class="muted">${[...seen].map(c => `<button class="pv-rule" data-sp="${c}">${VB_CH[c]} ›</button>`).join(' ')}</p>` : '';
}
/* сверка письма → { u, o — разметка своего и верного; g — оценка фразы: g «знаю», y «с трудом», r «не знаю» }
   «не знаю» — пропущенное слово, своё вместо верного, лишнее, две и больше ошибки в слове, ошибка в служебном слове */
function diff(user, orig, lang) {
  /* слова раскладываются на части (у греческого часть — само слово); части сводятся с оригиналом; слово, все части которого
     совпали, — верное; слово из одной части против слова из одной части — с разметкой букв; иначе — целиком лишнее/пропущенное */
  const split = s => lang === 'en' ? tokEn(s).map(w => ({ w, parts: partsEn(w) })) : tok(s).map(w => ({ w, parts: [w] }));
  const A = split(user), B = split(orig);
  const pa = A.flatMap((x, k) => x.parts.map(p => ({ p, k }))), pb = B.flatMap((x, k) => x.parts.map(p => ({ p, k })));
  const n = pa.length, m = pb.length;
  const S = Array.from({ length: n }, (_, i) => pb.map(y => sim(pa[i].p, y.p)));
  const T = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    T[i][j] = Math.max(T[i + 1][j], T[i][j + 1], S[i][j] > 0 ? T[i + 1][j + 1] + S[i][j] : -1);
  const ma = new Array(n).fill(null), mb = new Array(m).fill(null);
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (S[i][j] > 0 && T[i][j] === T[i + 1][j + 1] + S[i][j]) { ma[i] = j; mb[j] = i; i++; j++; }
    else if (T[i][j] === T[i + 1][j]) i++;
    else j++;
  }
  const U = A.map(x => `<span class="bad">${esc(x.w)}</span>`), O = B.map(x => `<span class="miss">${esc(x.w)}</span>`), UO = new Array(B.length).fill('');  /* UO — что человек написал на месте слова эталона (для «Как пишется») */
  const okU = new Array(A.length).fill(false), gw = new Array(B.length).fill(2), uw = new Array(A.length).fill(2);
  const own = (P, k) => P.map((x, q) => x.k === k ? q : -1).filter(q => q >= 0);
  B.forEach((x, k) => {
    const qs = own(pb, k), q0 = mb[qs[0]], ka0 = q0 !== null ? pa[q0].k : -1;
    if (qs.length === 1 && q0 !== null && A[ka0].parts.length === 1) {  /* слово против слова — по буквам (ударение — пометкой) */
      if ((lang === 'en' && pa[q0].p === pb[qs[0]].p) || stretched(A[ka0].w, x.w) || accVar(A[ka0].w, x.w) || foreign(x.w, lang)) { U[ka0] = esc(A[ka0].w); O[k] = esc(x.w); gw[k] = 0; }  /* colour = color, I = i; Ahhh = Ah; чужое письмо */
      else if (lang !== 'en' && nuPair(A[ka0].w, x.w) && nuOk(A[ka0].w, B[k + 1] && B[k + 1].w)) { U[ka0] = esc(A[ka0].w); O[k] = esc(x.w); gw[k] = 0; }  /* τη θάλασσα при эталоне την θάλασσα — по правилу */
      else if (lang !== 'en' && avtiOk(A[ka0].w, B, k)) { U[ka0] = esc(A[ka0].w); O[k] = esc(x.w); gw[k] = 0; }  /* αυτήν τη = αυτή τη */
      else { [U[ka0], O[k]] = charDiff(A[ka0].w, x.w); O[k] = whole(O[k], x.w); gw[k] = lang !== 'en' && nuPair(A[ka0].w, x.w) ? 1 : wordGrade(A[ka0].w, x.w); UO[k] = A[ka0].w; }
      okU[ka0] = true; uw[ka0] = gw[k];
    } else if (qs.every(q => mb[q] !== null && pa[mb[q]].p === pb[q].p)) {  /* все части совпали — верно, как бы ни было записано (I'm = I am) */
      O[k] = esc(x.w); gw[k] = 0;
      qs.forEach(q => { const ka = pa[mb[q]].k; okU[ka] = true; uw[ka] = 0; if (own(pa, ka).every(r => ma[r] !== null && pa[r].p === pb[ma[r]].p)) U[ka] = esc(A[ka].w); });
    } else {  /* сокращение без апострофа (doesnt) — по буквам: выделяется только недостающий апостроф */
      const bare = w => w.toLowerCase().replace(/'/g, '');
      const ka = qs.map(q => mb[q]).filter(r => r !== null).map(r => pa[r].k).find(t => bare(A[t].w) === bare(x.w));
      if (ka !== undefined) { [U[ka], O[k]] = charDiff(A[ka].w, x.w); O[k] = whole(O[k], x.w); gw[k] = wordGrade(A[ka].w, x.w); okU[ka] = true; uw[ka] = gw[k]; }
    }
  });
  /* имя собственное эталона (10.12.2026, Ваше слово: «описка в имени не должна учитываться»): слово с большой буквы не в начале
     предложения; в начале — если его формы нет в частотном списке языка (5000 лемм, все формы; список ещё не загружен — не имя).
     Ошибка в имени не в счёт: оба слова — как написаны, без пометок; несведённое имя — не пропуск, а несведённое своё слово
     с большой буквы при нём — не лишнее */
  if (!nsChast[lang]) nsChastoty(lang).catch(() => {});
  const nameB = (() => { const src = lang === 'en' ? orig.replace(/[’‘ʼ`]/g, "'") : orig, F = nsChast[lang]; let pos = 0;
    return B.map(x => {
      const at = src.indexOf(x.w, pos), pre = at < 0 ? null : src.slice(0, at); if (at >= 0) pos = at + x.w.length;
      if (pre === null || [...x.w].length < 2 || !/^\p{Lu}/u.test(x.w)) return false;
      return !pre.trim() || /[.!?;;…:«»"“”—–]\s*$/.test(pre) ? !!F && !F.has(nsNorm(x.w)) : true;
    }); })();
  const ver = gw.slice();  /* слова эталона, написанные верно, — в счётчик (app/slova.js); до прощения имён: пропущенное имя не написано */
  B.forEach((x, k) => {
    if (!nameB[k] || !gw[k]) return;
    gw[k] = 0; O[k] = esc(x.w); UO[k] = '';
    const q = mb[own(pb, k)[0]];
    if (q !== null && q !== undefined) { const t = pa[q].k; U[t] = esc(A[t].w); uw[t] = 0; okU[t] = true; }
  });
  if (nameB.some((v, k) => v && mb[own(pb, k)[0]] == null)) A.forEach((x, k) => { if (!okU[k] && /^\p{Lu}/u.test(x.w)) { okU[k] = true; uw[k] = 0; U[k] = esc(x.w); } });
  /* часть слова-сокращения, сведённая с верным словом, — не лишнее */
  pa.forEach((x, q) => { if (ma[q] !== null) okU[x.k] = true; });
  /* чужое письмо: несведённое слово эталона — не пропуск; своё слово чужого письма при таком эталоне — не лишнее */
  const fB = B.map(x => foreign(x.w, lang));
  B.forEach((x, k) => { if (fB[k] && gw[k]) { gw[k] = 0; O[k] = esc(x.w); } });
  if (fB.some(Boolean)) A.forEach((x, k) => { if (!okU[k] && foreign(x.w, lang)) { okU[k] = true; uw[k] = 0; U[k] = esc(x.w); } });
  /* знаки препинания эталона — в показ (29.11.2026, Ваше слово: «в русском запятые есть, а в сверке английский без запятых»);
     сверка их не видит, а показ теряли: между словами — до пробела к прошлому слову, после — к следующему */
  const pu = B.map(() => ({ pre: '', suf: '' }));
  { const src = lang === 'en' ? orig.replace(/[’‘ʼ`]/g, "'") : orig; let pos = 0, last = -1;
    B.forEach((x, k) => {
      const at = src.indexOf(x.w, pos); if (at < 0) return;
      const gap = src.slice(pos, at), sp = gap.search(/\s/);
      if (last >= 0 && sp >= 0) { pu[last].suf = gap.slice(0, sp); pu[k].pre = gap.slice(sp).trim(); } else if (last < 0) pu[k].pre = gap.trim(); else pu[last].suf = gap;
      pos = at + x.w.length; last = k;
    });
    if (last >= 0) pu[last].suf = src.slice(pos).trim(); }
  const worst = Math.max(0, ...gw, ...okU.map(v => v ? 0 : 2));
  /* um — своя строка с пропущенными словами на их местах (20.12.2026, «Собери» с одним эталоном: пропуск виден в синей строке,
     когда белая — эталон в другом порядке) */
  const ins = A.map(() => []), ins0 = []; let lastA = -1;
  B.forEach((x, k) => {
    const q = mb[own(pb, k)[0]];
    if (q !== null && q !== undefined) lastA = Math.max(lastA, pa[q].k);
    else if (gw[k] === 2 && O[k].includes('class="miss"')) (lastA < 0 ? ins0 : ins[lastA]).push(O[k]);
  });
  const um = [...ins0, ...U.flatMap((h, k) => [h, ...ins[k]])].join(' ');
  /* uw — своё слово: 0 верно, 1–2 с ошибкой, 2 и не сведено — лишнее (extra); miss — сколько верных слов не написано */
  return { u: U.join(' '), um, o: O.map((h, k) => esc(pu[k].pre) + h + esc(pu[k].suf)).join(' '), os: O, uo: UO, pu, ver, ob: B.map(x => x.w), g: ['g', 'y', 'r'][worst], words: A.map((x, k) => ({ w: x.w, e: uw[k], extra: !okU[k] })), miss: gw.filter((v, k) => v === 2 && !O[k].startsWith('<span class="cx') && O[k].includes('class="miss"')).length, err: worst ? (U.join('').match(/class="(cx|bad)"/g) || []).length + (O.join('').match(/class="miss"/g) || []).length : 0 };
}
/* числа: «2» в эталоне — и «two» / «δύο» в ответе, и наоборот (29.11.2026, Ваше слово: «пишу цифры словами — пишет ошибку»).
   Сверка идёт и с вариантами эталона, где число записано иначе; берётся лучший. У греческого 1, 3, 4, 13, 14 — по родам */
const NUMW = {
  it: (() => {
    const W = 'zero uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove'.split(' ');
    const T = { 2: 'venti', 3: 'trenta', 4: 'quaranta', 5: 'cinquanta', 6: 'sessanta', 7: 'settanta', 8: 'ottanta', 9: 'novanta' }, o = {};
    for (let n = 0; n <= 100; n++) { const t = T[n / 10 | 0], e = n % 10;
      o[n] = n < 20 ? [W[n]] : n === 100 ? ['cento'] : !e ? [t] : [(e === 1 || e === 8 ? t.slice(0, -1) : t) + (e === 3 ? 'tré' : W[e])]; }
    return o;
  })(),
  en: (() => {
    const W = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
    const T = { 2: 'twenty', 3: 'thirty', 4: 'forty', 5: 'fifty', 6: 'sixty', 7: 'seventy', 8: 'eighty', 9: 'ninety' }, o = {};
    for (let n = 0; n <= 100; n++) o[n] = n <= 20 ? [W[n]] : n === 100 ? ['a hundred', 'one hundred'] : n % 10 ? [`${T[n / 10 | 0]}-${W[n % 10]}`, `${T[n / 10 | 0]} ${W[n % 10]}`] : [T[n / 10]];
    return o;
  })(),
  el: { 0: ['μηδέν'], 1: ['ένα', 'ένας', 'έναν', 'μία', 'μια'], 2: ['δύο', 'δυο'], 3: ['τρία', 'τρεις'], 4: ['τέσσερα', 'τέσσερις'], 5: ['πέντε'], 6: ['έξι'],
    7: ['εφτά', 'επτά'], 8: ['οχτώ', 'οκτώ'], 9: ['εννιά', 'εννέα'], 10: ['δέκα'], 11: ['έντεκα'], 12: ['δώδεκα'], 13: ['δεκατρία', 'δεκατρείς'],
    14: ['δεκατέσσερα', 'δεκατέσσερις'], 15: ['δεκαπέντε'], 16: ['δεκαέξι', 'δεκάξι'], 17: ['δεκαεφτά', 'δεκαεπτά'], 18: ['δεκαοχτώ', 'δεκαοκτώ'],
    19: ['δεκαεννιά', 'δεκαεννέα'], 20: ['είκοσι'], 30: ['τριάντα'], 40: ['σαράντα'], 50: ['πενήντα'], 60: ['εξήντα'], 70: ['εβδομήντα'],
    80: ['ογδόντα'], 90: ['ενενήντα'], 100: ['εκατό'] }
};
function numVariants(o, lang) {
  const N = NUMW[lang] || NUMW.el, w2n = {};
  Object.entries(N).forEach(([n, ws]) => ws.forEach(w => { if (!w.includes(' ')) w2n[w.normalize('NFC').toLowerCase()] = n; }));
  const out = new Set([o]);
  /* цифры → слова: каждое число — каждой формой (не больше 12 вариантов) */
  let vs = [o];
  (o.match(/\d+/g) || []).forEach(d => { const ws = N[+d]; if (ws) vs = vs.flatMap(v => ws.map(w => v.replace(new RegExp(`(^|[^\\d])${d}(?!\\d)`), `$1${w}`))).slice(0, 12); });
  vs.forEach(v => out.add(v));
  /* слова → цифры */
  out.add(o.replace(/[\p{L}-]+/gu, t => w2n[t.normalize('NFC').toLowerCase()] ?? t));
  return [...out];
}
function diffN(a, o, lang) {
  let best = null;
  numVariants(o, lang).forEach((v, k) => { const d = diff(a, v, lang), sc = 'gyr'.indexOf(d.g) * 1000 + d.err + k * .01; if (!best || sc < best.sc) best = { d, sc }; });
  return best.d;
}
/* --- FSRS (FSRS-5, веса по умолчанию): состояние фразы пересчитывается из журнала — схема базы не меняется ---
   Оценка: сверка письма (bt, check; прежние bt-письмо, bt-голос) — не знаю → Again, с трудом → Hard, знаю → Good; «выучено» → Easy;
   свои отметки (self) — «трудно» → Hard, «не знаю» → Again.
   ✓ «пройдено» в «Повторении» (и прежняя «Скороговорка») оценки не ставит: новая фраза получает срок — следующий день.
   Освоена — стабильность ≥ 21 дня. */
const FW = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const F_DECAY = -0.5, F_FACTOR = 19 / 81, MASTER = 21, DAY = 864e5;
const RATING = { r: 1, y: 2, g: 3 };
const clampD = d => Math.min(10, Math.max(1, d));
const d0 = g => clampD(FW[4] - Math.exp(FW[5] * (g - 1)) + 1);
const tOf = x => Date.parse(x.t + (x.t.length === 16 ? ':00Z' : ''));
const dayOf = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d; };
const addDays = (ms, n) => { const d = dayOf(ms); d.setDate(d.getDate() + n); return d.getTime(); };
function fsrsStep(c, g, t) {
  if (c.s === null) { c.s = FW[g - 1]; c.d = d0(g); }
  else {
    const days = (t - c.last) / DAY;
    if (dayOf(t).getTime() === dayOf(c.last).getTime()) c.s = c.s * Math.exp(FW[17] * (g - 3 + FW[18]));  /* в тот же день */
    else {
      const R = Math.pow(1 + F_FACTOR * days / c.s, F_DECAY);
      c.s = g === 1
        ? Math.min(c.s, FW[11] * Math.pow(c.d, -FW[12]) * (Math.pow(c.s + 1, FW[13]) - 1) * Math.exp(FW[14] * (1 - R)))
        : c.s * (1 + Math.exp(FW[8]) * (11 - c.d) * Math.pow(c.s, -FW[9]) * (Math.exp(FW[10] * (1 - R)) - 1) * (g === 2 ? FW[15] : 1) * (g === 4 ? FW[16] : 1));
    }
    const dd = c.d + (-FW[6] * (g - 3)) * (10 - c.d) / 9;
    c.d = clampD(FW[7] * d0(4) + (1 - FW[7]) * dd);
  }
  c.last = t; c.reps++;
  c.due = addDays(t, g === 1 ? 1 : Math.max(1, Math.round(c.s)));  /* удержание 0,9: интервал = стабильность */
}
/* карточки текста: { фраза: { s, d, last, due, reps } } — по журналу, «unlearn» снимает последнее «выучено», «unself» — последнее «трудно»/«не знаю» */
const UNDO = { unlearn: 'learned', unself: 'self', unchk: 'check' };  /* снятая отметка в расчёт не идёт */
function evOf(s) {  /* журнал по времени и номера снятых отметок */
  const ev = s.log.filter(x => x.p && x.t).slice().sort((a, b) => a.t.localeCompare(b.t));
  const drop = new Set();
  ev.forEach((x, k) => { const u = UNDO[x.m]; if (u) { for (let j = k - 1; j >= 0; j--) if (ev[j].p === x.p && ev[j].m === u && !drop.has(j)) { drop.add(j); break; } } });
  return { ev, drop };
}
function cardsOf(s) {
  const { ev, drop } = evOf(s);
  const C = {};
  ev.forEach((x, k) => {
    if (drop.has(k) || UNDO[x.m]) return;
    const t = tOf(x); if (!t) return;
    const c = C[x.p] || (C[x.p] = { s: null, d: null, last: 0, due: 0, reps: 0, first: t });  /* first — первая встреча (новые ★ за день, dueList) */
    if (x.m === 'learned') fsrsStep(c, 4, t);
    else if (x.m === 'povt' || x.m === 'skor') { if (c.s === null && !c.due) c.due = addDays(t, 1); }
    else if (RATING[x.c]) fsrsStep(c, RATING[x.c], t);
  });
  return C;
}
const stateOf = m => (M === m ? S : progOf(m));
const langTexts = (lang = G.lang) => LIB.filter(m => m.lang === lang);
/* тексты и фразы с блокировки языка — для счётчика слов: освоенная фраза с блокировки отдаёт слова так же, как фраза текста */
const langAll = (lang = G.lang) => [...langTexts(lang), ...BLOK.filter(b => b.lang === lang)];
/* очередь «Проверки» (dueList) — из копилки: app/kopilka.js */
/* --- счётчик «освоено» (docs/zamysel.md, «Статистика — решено 28 ноября 2026», пересмотр): фраза отдаёт слова сразу —
   шапочкой «выучено» или зелёной сверкой письма (Обратный перевод; Проверка — та же сверка); с 12.12.2026 не выпадает
   (красная сверка и «не знаю» — только для повторения; прежде снимали слова). Жёлтая не трогает. «Собери» — шаг, пройденный зелёным без опоры (soberi-bez), отдаёт леммы шага
   (it.blocks), красный снимает. Имена и названия не считаются. MASTER (21 день) — только для FSRS и очерёдности. */
const VHOD = { bt: 1, 'bt-письмо': 1, 'bt-голос': 1, check: 1 };
function osvOf(s) {  /* фраза → [[время, 1 — вошла | 0 — выпала], …] по журналу текста */
  const { ev, drop } = evOf(s), R = {};
  ev.forEach((x, k) => {
    if (drop.has(k) || UNDO[x.m]) return;
    const v = x.m === 'learned' ? 1 : VHOD[x.m] ? (x.c === 'g' ? 1 : x.c === 'r' ? 0 : null) : x.m === 'self' && x.c === 'r' ? 0 : null;
    if (v !== null) (R[x.p] || (R[x.p] = [])).push([tOf(x), v]);
  });
  return R;
}
const osvNow = tl => !!tl && tl[tl.length - 1][1] === 1;
/* имя или название: «имя» в словаре текста; без пометки — лемма с заглавной (I — не имя; у греческого заглавная — всегда) */
const isName = (m, l) => { const pos = ((m.lexicon || {})[l] || {}).pos || ''; if (/^имя|собств/.test(pos)) return true; return l !== 'I' && l[0] !== l[0].toLowerCase() && (m.lang === 'el' || !pos); };
/* «Собери»: отметки шагов — на этом устройстве (ekmafisi.soberi.log) и с сервера; леммы шага — из отметки или из цепочки */
const SBLKEY = 'ekmafisi.soberi.log';
const sbChain = id => Object.values(SBSTART).flat().find(c => c.id === id) || (SBC.find(r => r.id === id) || {}).chain;
/* новые слова шага (gloss, с переводом) в счётчик не идут — и когда слова взяты из цепочки (12.12.2026: телефон считал их по
   отметкам с Мака — +23 за день против +2), и в уже записанных отметках (дозаполненных из цепочки).
   Кроме шага, где «Новые слова» до сверки не открывали (Ваше слово 12.12.2026): тогда они в отметке с «+» (lemma «a|b|+c») —
   и идут в счёт. Отметки до этой правки не знают, открывали ли, — их новые слова не считаются */
function sbLemRaw(x) {  /* слова отметки с пометкой «+» у новых, отданных без подсмотра */
  const i = x.p.lastIndexOf(':'), c = sbChain(x.p.slice(0, i)), gl = (c && c.gloss) || {};
  if (x.lem) return x.lem.filter(b => b[0] === '+' || !gl[b]);
  const it = c && c.items.find(y => String(y.n) === x.p.slice(i + 1));
  return it ? (it.blocks || []).filter(b => !gl[b]) : [];
}
const sbLem = x => sbLemRaw(x).map(b => b.replace(/^\+/, ''));
/* t — «на это время» (по умолчанию — сейчас): для «+N за сегодня» — на полночь */
function wordStats(lang = G.lang, t = Infinity) {
  const ok = new Set(), seen = new Set(), first = new Map(), ph = [];  /* first — лемма → когда впервые вошла; ph — входы фраз (для доли дошедших) */
  const upTo = tl => tl && tl.filter(e => e[0] <= t);
  const take = (lems, tl, m) => {
    /* счётчик только растёт (Ваше слово 12.12.2026: «если набрал — то набрал»): фраза, хоть раз вошедшая, слова не отдаёт обратно;
       красная сверка и «не знаю» по-прежнему возвращают фразу в повторение (FSRS), но число не уменьшают */
    const a = upTo(tl), on = !!(a && a.some(e => e[1] === 1)), t0 = a && (a.find(e => e[1] === 1) || [])[0];
    slBezImen(m, lems).forEach(l => {
      if (on) ok.add(l);
      if (t0 && (!first.has(l) || first.get(l) > t0)) first.set(l, t0);
    });
  };
  langAll(lang).forEach(m => {
    const s = stateOf(m), R = osvOf(s);
    m.phrases.forEach(p => { if (R[p.id]) { take(slFraza(p, lang), R[p.id], m); ph.push({ s, p: p.id, tl: R[p.id] }); } });
  });
  if (SB_YAZ.includes(lang)) {  /* отметки «Собери» своего языка; старые, без языка, — греческие */
    /* каждая зелёная отметка «без опоры» отдаёт свои слова (12.12.2026): прежде шаг брал слова одной своей отметки, а шаг с тем же
       номером бывает переписан (start-И1:6 — две разные фразы), и Мак с телефоном выбирали разные отметки — 111 против 112.
       Счётчик только растёт, поэтому красная отметка слов не отнимает и в счёт не нужна */
    (read(SBLKEY) || []).forEach(x => {
      if ((x.l || 'el') !== lang || !(x.c === 'g' && x.m === 'soberi-bez')) return;
      take(sbLem(x), [[tOf(x), 1]], { lang });
    });
  }
  /* слова по отдельности (2.01.2027, Ваше слово: зелёные — «те, что однажды хотя бы правильно употребил»): и из фраз с ошибкой */
  slZapisi(lang).forEach(x => { if (!x.v) take(x.w, [[tOf(x), 1]], { lang }); });
  if (t === Infinity) { slVstrechi(lang).forEach(l => seen.add(l)); ok.forEach(l => seen.add(l)); }  /* «синие — всё, что встречалось» */
  return { ok: ok.size, okSet: ok, seen, first, ph };
}
/* «+N» — слова, вошедшие в счётчик сегодня (их не было на полночь) */
function wordsToday(lang = G.lang, w = wordStats(lang)) {
  const mid = wordStats(lang, dayOf(Date.now()).getTime() - 1).okSet;
  let n = 0; w.okSet.forEach(l => { if (!mid.has(l)) n++; });
  return n;
}

/* --- Фразы с экрана блокировки в тренировке (Ваше слово 27.11.2026) ---
   История с телефона (EK.frazaIst, таблица fraza_istoriya) → свой блок на каждый язык (BLOK, id «blok-<язык>», на полке
   его нет). Порядок тренировки: со звёздочкой (★ в шторке — «хорошая, хочу запомнить»), потом со 🔊, потом прочие
   вразброс (порядок вразброс — постоянный, по отпечатку фразы). Прогресс, журнал и FSRS — обычные, как у текстов:
   освоенная фраза (стабильность ≥ 21 дня) отдаёт слова в счётчик освоенных.
   «Повторение» блока: 10 % от числа его фраз — после каждых n / k пройденных ✓ одна фраза с блокировки (новая или
   подошедшая по сроку); ✓ на ней — назад к блоку. «Проверка»: 10 % очереди (dueList).
   Слова: у фраз текстов — разметка текста (леммы и значения); у примеров словаря — форма → лемма по частотному
   списку (первая тысяча) и слово статьи; прочие слова — формой (статья словаря находит её сама), в счётчик не идут. */
const BLOK_DOLYA = 0.1;
const ZV_DEN = 10;  /* новых ★ в «Проверке» за день, когда фраз текстов меньше (Ваше слово 21.12.2026) */
let IST = [];
const fnv = t => { let h = 2166136261; for (const c of t) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
/* фразы блока, которым пора: подошедшие по сроку, потом новые (без карточки) — в порядке тренировки; «выучено» — мимо */
function blokOchered(b, check) {
  const today = dayOf(Date.now()).getTime(), s = stateOf(b), C = cardsOf(s), due = [], nw = [];
  b.phrases.forEach((p, i) => {
    if (skipped(s, p.id) || (p.vid !== 'zv' && p.vid !== 'ist')) return;  /* в «Повторение» — только ★ и фразы с блокировки, как раньше */
    const c = C[p.id];
    if (!c) nw.push(i); else if (c.due && c.due <= today) due.push({ i, due: c.due });
  });
  return [...due.sort((x, y) => x.due - y.due).map(x => x.i), ...nw].filter(i => !check || !blokSeen.has(b.phrases[i].id));
}
const blokSeen = new Set();  /* показанные в этом заходе — второй раз не подсовывать */
function blokTurn() {  /* пора ли после этой ✓ фразы блока показать фразу с блокировки; да — показать */
  if (M.blok) return false;
  const b = blokOf(M.lang); if (!b || !b.phrases.length) return false;
  sk.n = (sk.n || 0) + 1;
  const k = Math.max(1, Math.round(P.length * BLOK_DOLYA)), step = Math.max(1, Math.floor(P.length / k));
  if (sk.n % step) return false;
  const i = blokOchered(b).find(j => !blokSeen.has(b.phrases[j].id)); if (i === undefined) return false;
  blokSeen.add(b.phrases[i].id);
  sk.back = { id: M.id, i: sk.i }; setText(b.id, true);
  sk.i = i; skorRender(); window.scrollTo(0, 0); slideIn(document.querySelector('#skor .pcard'), 1);
  return true;
}
function blokBack() {
  const bk = sk.back; sk.back = null; setText(bk.id, true);
  sk.i = bk.i; skorRender(); window.scrollTo(0, 0); slideIn(document.querySelector('#skor .pcard'), 1);
}
/* звук фразы с блокировки: пример словаря — свой файл (el/zvuk-prim/<голос>/<sha8>.mp4), фраза текста — отрезок файла текста */
async function blokSrc(p) {
  const z = p.zv;
  if (!z) {  /* своего файла нет («Собери», слово, «Переводчик», своя фраза) — голос «Собери»: озвученное по нажатию, с кэшем */
    const lang = (M && M.lang) || 'el', k = 'zt:' + lang + ':' + p.t;
    if (!blobs[k]) { const b = !window.Slovar ? null : await (lang === 'it' ? Slovar.yazyk('it').zvukP(p.t, itZvuk(p.t) || null) : Slovar.yazyk(lang).zvuk(p.t)).catch(() => null); if (!b) return null; blobs[k] = URL.createObjectURL(b); }
    return { url: blobs[k], at: 0, dl: null };
  }
  if (z.m) {
    const m = LIB.find(x => x.id === z.m); if (!m) return null;
    if (!blobs[m.id]) blobs[m.id] = URL.createObjectURL(await (await EK.content(m.audio.file)).blob());
    return { url: blobs[m.id], at: z.at, dl: z.dl };
  }
  /* пример словаря по-гречески — как в статье «Словаря»: прежний голос переозвучивается Crhysa при нажатии (12.12.2026) */
  if (M && (M.lang || 'el') === 'el' && window.Slovar && Slovar.yazyk) {
    const b = await Slovar.yazyk('el').zvukP(p.t, z.u).catch(() => null);
    if (b) { if (blobs['zv:' + z.u]) URL.revokeObjectURL(blobs['zv:' + z.u]); return { url: blobs['zv:' + z.u] = URL.createObjectURL(b), at: 0, dl: null }; }
  }
  return { url: await nsBlob({ z: z.u }), at: 0, dl: null };
}
function blokPlay(i, rate, done) {
  const tok = seqToken, m = M;
  blokSrc(P[i]).then(src => {
    if (tok !== seqToken || M !== m) return;
    if (!src) { if (voiceOf(m.lang || 'el')) ttsSay(i, rate, done); else stop(); return; }  /* звука нет — голосом телефона */
    const go = () => {
      if (tok !== seqToken || M !== m) return;
      audio.defaultPlaybackRate = audio.playbackRate = rate; audio.preservesPitch = audio.webkitPreservesPitch = true;
      audio.currentTime = src.at; stopAt = src.dl === null ? Infinity : src.at + src.dl; onEnd = done || null;
      const pr = audio.play(); if (pr && pr.catch) pr.catch(() => {});
      raf = requestAnimationFrame(tick); paintOwner();
    };
    if (audio.src !== src.url) { audio.src = src.url; audio.addEventListener('loadedmetadata', go, { once: true }); }
    else audio.readyState >= 1 ? go() : audio.addEventListener('loadedmetadata', go, { once: true });
  }).catch(e => { console.warn('фраза с блокировки: звук', e); if (tok !== seqToken) return; if (voiceOf(m.lang || 'el')) ttsSay(i, rate, done); else stop(); });
}
/* строки истории → фразы блоков */
const F2L = {};  /* язык → форма (без ударений) → лемма, первая тысяча частотного списка */
async function blokF2L(lang) {
  if (F2L[lang]) return F2L[lang];
  const mp = new Map();
  /* не загрузился — пустой не запоминать: при появлении сети спросится снова (bezSeti) */
  try { (await (await EK.content(lang + '/chastoty.json', navigator.onLine)).json()).lemmas.forEach(x => [x.lemma, ...(x.forms || [])].forEach(f => mp.has(nsNorm(f)) || mp.set(nsNorm(f), x.lemma))); } catch (e) { console.warn('частотный список', lang, e); return mp; }
  return (F2L[lang] = mp);
}
/* свои примеры из словаря (★ у примера статьи, Ваше слово 8.12.2026; app/slovar.js, настройки primery / primery-en) — к истории
   с телефона: фраза уже там (отпечаток — как у телефона, Istoriya.id: SHA-1 «язык|фраза», 16 знаков) — та же строка со ★;
   нет — новой строкой «из словаря», тоже со ★. Снятая ★ из словаря строку истории не трогает (★ шторки — своя) */
/* PRIM — app/kopilka.js */
const sha16 = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
let ISTV = [];  /* история с телефона и свои примеры вместе: блоки и экран «Фразы · N» */
async function istVse(rows) {
  const out = rows.map(r => ({ ...r })), byId = new Map(out.map(r => [r.id, r]));
  for (const [lang, k] of Object.entries(PRIM)) for (const x of read('ekmafisi.' + k) || []) {
    const id = await sha16(lang + '|' + x.f), r = byId.get(id);
    if (r) { r.zvezda = true; r.moj = true; continue; }
    const t = x.t || EPOCH, n = { id, lang, f: x.f, ru: x.ru, podpis: x.z ? `${x.l} — ${x.z}` : x.l, ist: 'slovar', zv: x.a || '',
      pokazov: 0, zvukov: 0, zvezda: true, moj: true, pervyj: t, poslednij: t };
    out.push(n); byId.set(id, n);
  }
  return out;
}
let kopSeq = 0;  /* пересборки не перемешиваются: пишет последняя */
let kopVer = 0;  /* растёт с каждой пересборкой копилки */
async function blokBuild(rows) {
  const tok = ++kopSeq;
  rows = ISTV = await istVse(rows);
  rows = await kopStroki(rows);  /* слова со ★ и «Собери» — app/kopilka.js */
  const src = new Map();  /* текст фразы → фраза и её текст (на полке) */
  LIB.forEach(m => m.phrases.forEach(p => src.set((m.lang || 'el') + '|' + TX(p), { m, p })));
  for (const b of BLOK) {
    const rs = rows.filter(r => (r.lang || 'el') === b.lang);
    const ord = r => r.zvezda ? 0 : r.ist === 'kop' ? 3 : r.zvukov > 0 ? 1 : 2;
    rs.sort((x, y) => ord(x) - ord(y) || (ord(x) < 2 ? String(y.poslednij).localeCompare(String(x.poslednij)) : fnv(x.id) - fnv(y.id)));
    const f2l = rs.length ? await blokF2L(b.lang) : new Map();
    if (tok !== kopSeq) return;
    b.lexicon = {};
    b.phrases = rs.map(r => {
      const p = { id: 'b' + r.id, t: r.f, ru: r.ru, at: 0, start: 0, end: 0, star: !!r.zvezda, podp: r.podpis || '', vid: r.vid, ord: r.vid === 'zv' ? undefined : r.ord, sb: r.sb, sbp: r.sbp, alt: r.alt, slovo: r.lem };
      const o = src.get(b.lang + '|' + r.f);
      if (o) {  /* фраза текста: разметка и звук — того текста */
        p.words = o.p.words; p.zv = { m: o.m.id, at: o.p.at, dl: o.p.end - o.p.start }; p.golos = o.m.audio.layer === 'golos';
        o.p.words.forEach(w => { if (w.l && o.m.lexicon[w.l]) b.lexicon[w.l] = o.m.lexicon[w.l]; });
      } else if (r.ist === 'kop') {  /* шаг «Собери» — со своей разметкой; слово со ★ — одной леммой */
        const it = r.sb && r.sb.it, w = it && (it.words || []).length ? it.words : null;
        p.words = w ? w.map(x => ({ t: x.t, l: x.l })) : (r.f.match(/[\p{L}’']+/gu) || []).map(t => ({ t, l: f2l.get(nsNorm(t)) || t.toLowerCase() }));
        if (r.lem) { const q = p.words[p.words.length - 1]; if (q) q.l = r.lem; }
        p.lem = it ? (it.blocks || []) : [r.lem];
        Object.entries(r.gloss || {}).forEach(([l, ru]) => { if (it && (it.blocks || []).includes(l) && !b.lexicon[l]) b.lexicon[l] = { ru }; });
        if (r.lem && !b.lexicon[r.lem]) b.lexicon[r.lem] = { ru: r.ru };
        p.zv = null; p.golos = true;
      } else {  /* пример словаря: слова — формами, леммы — что знает частотный список, и слово статьи */
        const head = (r.podpis || '').split(' — ')[0].replace(/^(?:ο|η|το|οι|τα|ο\/η)\s+/, '').trim();
        p.words = (r.f.match(/[\p{L}’']+/gu) || []).map(t => ({ t, l: f2l.get(nsNorm(t)) || t.toLowerCase() }));
        p.lem = [...new Set([head, ...p.words.map(w => f2l.get(nsNorm(w.t))).filter(Boolean)].filter(Boolean))];
        if (head && !b.lexicon[head]) b.lexicon[head] = { ru: (r.podpis || '').split(' — ').slice(1).join(' — ') };
        p.zv = r.ist !== 'teksty' && r.zv ? { u: `${b.lang}/zvuk-prim/athina/${r.zv}.mp4` } : null; p.golos = true;
      }
      return p;
    });
    if (M === b) P = b.phrases;
  }
  kopVer++;
}
async function blokLoad() {
  IST = EK.frazaIstKesh(); await blokBuild(IST);
  if (shown('check') && !ck.k && !ck.res && !($('cIn') && $('cIn').value)) checkOpen();  /* открыто прямо на «Проверке» — очередь собрана до копилки */
  try { IST = await EK.frazaIst(); if (shown('check') || shown('skor')) kopZhdet = true; else await blokBuild(IST); } catch (e) { console.warn('фразы с блокировки', e); }
  if (shown('shelf')) renderShelf(); if (shown('fraza')) renderFraza(); paintWok();
}
/* ★ у примера в словаре поставили или сняли (здесь или на другом устройстве) — пересобрать блоки фраз с блокировки */
/* пересобрать копилку; идёт «Проверка» или «Повторение» — после них: под открытой карточкой список не меняется */
let kopZhdet = false;
const blokPere = () => shown('check') || shown('skor') ? (kopZhdet = true, Promise.resolve()) : (kopZhdet = false, blokBuild(IST)).then(() => { if (shown('shelf')) renderShelf(); if (shown('fraza')) renderFraza(); paintWok(); });
window.addEventListener('ekmafisi-primery', blokPere);
let kopT = 0;
const kopSkoro = () => { clearTimeout(kopT); kopT = setTimeout(blokPere, 1500); };  /* шаги «Собери» идут подряд — пересборка одна */

/* --- экран «Фразы · N» (плитка «Фразы на блокировке» вне Android-приложения; там — родной экран с ★ и 🔊) --- */
/* значки — рисунками, не эмодзи (Ваше слово 30.11.2026): ★ — контур звезды, залитый жёлтым; 🔊 — динамик словаря (Slovar.SPK) */
const ZV_SVG = '<svg class="zv" viewBox="0 0 24 24" aria-label="со звёздочкой"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/></svg>';
const FRS = 'ekmafisi-fraza-novye';  /* порядок: старые сверху (как на телефоне) или новые — на этом устройстве */
function renderFraza() {
  const novye = (() => { try { return localStorage.getItem(FRS) === '1'; } catch (e) { return false; } })();
  const rows = ISTV.filter(r => (r.lang || 'el') === (G.lang || 'el')).slice().sort((a, b) => String(a.poslednij).localeCompare(String(b.poslednij)) * (novye ? -1 : 1));
  const b = blokOf(G.lang), st = b ? stateOf(b) : null, C = st ? cardsOf(st) : {}, O = st ? osvOf(st) : {};
  $('frN').textContent = `Фразы · ${rows.length}`;
  $('frSub').textContent = novye ? 'Новые сверху' : 'Старые сверху';
  $('frSort').setAttribute('aria-label', novye ? 'Старые сверху' : 'Новые сверху');
  const dt = t => t ? new Date(t).toLocaleString('ru-RU', { day: 'numeric', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '';
  $('frList').innerHTML = rows.length ? rows.map(r => {
    const c = C['b' + r.id], sost = osvNow(O['b' + r.id]) ? ' · освоена' : c ? ' · в тренировке' : '';
    return `<div class="fr-row"><div class="el">${r.zvezda ? ZV_SVG + ' ' : ''}${esc(r.f)}</div><div class="ru">${esc(r.ru)}</div>
      <div class="small muted"><span class="fl-in">${FLAG[r.lang] || ''}</span>${dt(r.poslednij)}${r.pokazov > 1 ? ` · показана ${r.pokazov} ${plural(r.pokazov, 'раз', 'раза', 'раз')}` : ''}${r.zvukov ? ` · <span class="nw">${Slovar.SPK} ${r.zvukov}</span>` : ''}${r.moj && !r.pokazov ? r.podpis ? ' · из словаря, ещё не показана' : ' · добавлена Вами' : ''}${sost}</div></div>`;
  }).join('') : `<p class="muted">Пока пусто. Фразы приходят с телефона: Android-приложение Экмафиси, «Фраза на экране блокировки» — после первого открытия плитки «Фразы на блокировке» на телефоне.</p>`;
  if (!novye) requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));  /* старые сверху — открыть у свежих */
}
$('frSort').onclick = () => { try { localStorage.setItem(FRS, localStorage.getItem(FRS) === '1' ? '0' : '1'); } catch (e) {} renderFraza(); };

/* --- «Проверка · N»: русский → поле → «Сверить»; оценка и кнопки — как в «Обратном переводе» --- */
let ck = { q: [], k: 0, tries: 0, res: null };
$('chkOpen').onclick = () => { push('check'); checkOpen(); };
function checkOpen() { moiYaz().forEach(l => nsChastoty(l).catch(() => {}));  /* частотный список — сверке, узнать имя в начале предложения */
  show('check'); ck = { q: dueList(), k: 0, tries: 0, res: null, was: [], max: 0 }; checkRender(); }
function checkRender() {
  const done = ck.k >= ck.q.length;
  $('cDone').classList.toggle('hidden', !done); $('cNov2').classList.toggle('hidden', !done);
  document.querySelector('#check .card').classList.toggle('hidden', done);
  $('cCnt').textContent = done ? '' : `${ck.k + 1} / ${ck.q.length}`;
  if (done) return;
  const it = ck.q[ck.k]; setText(it.id, true);
  if (!P[it.i] || P[it.i].id !== it.pid) it.i = P.findIndex(p => p.id === it.pid);  /* список пересобран — фраза по имени, не по месту */
  if (it.i < 0) { ck.q.splice(ck.k, 1); ck.was.splice(ck.k, 1); return checkRender(); }
  const p = P[it.i];
  /* подписи «Переведите фразу на …» и название текста убраны (10.12.2026, Ваше слово: место и внимание) */
  $('cRu').textContent = p.ru;
  const res = ck.res;
  if (!res) {
    $('cSlot').innerHTML = taHtml('cIn', M.lang || 'el', p.ru);
    if (ck.keep) $('cIn').value = ck.keep;
    taFitTo($('cIn'), TX(p)); taFocus('cIn');
  } else $('cSlot').innerHTML = `<div class="cmp">${res.a ? `<span class="el you">${res.d.u}</span>` : ''}<span class="el">${res.a ? (res.fixed ? res.d.o : origTap(res.d, p)) : `<span class="miss">${wordsHtml(p)}</span>`}</span><span class="grade ${res.g}">${GRADE_LBL[res.g]}</span></div>${res.a && res.g !== 'g' ? vbLink(res.a, TX(p), M.lang) : ''}`;
  wPopHide(); $('cGloss').classList.add('hidden');
  $('cJudge').classList.toggle('hidden', !(res && res.note)); $('cJudge').textContent = (res && res.note) || '';
  $('cCheck').classList.toggle('hidden', !!res);
  $('cPlayRow').classList.toggle('hidden', !res);
  $('cS3').classList.toggle('hidden', !res);
  if (res) $('cOn').classList.toggle('hidden', res.g === 'r');
  $('cMine').classList.toggle('hidden', !(res && res.a && res.g !== 'g' && !res.judged));
  $('cMine').disabled = false; $('cMine').textContent = 'Моё верно';
  paintOwner(); paintSpeed();
  if (res) seeLast(['cS3', 'cMine', 'cJudge']);
}
/* поле ответа — сразу по размеру будущего текста (10.12.2026, Ваше слово: «чтобы руками не двигать», на любом масштабе):
   двойник под полем держит высоту эталона или написанного, что длиннее; растёт вместе с текстом */
/* после сверки — последнее видимое из кнопок ответа над нижним рядом звука (при крупном масштабе оно уходило под ряд) */
const seeLast = ids => afterShow(() => { const b = ids.map($).filter(x => !x.classList.contains('hidden')).pop(); if (b) b.scrollIntoView({ block: 'nearest' }); });
const taHtml = (id, lang, label) => `<div class="ta"><div class="ta-g" aria-hidden="true"></div><textarea id="${id}" lang="${esc(lang)}" rows="1" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="${esc(label)}"></textarea></div>`;
/* новая фраза — курсор сразу в поле ввода, во всех режимах (Ваше слово 12.12.2026): поле рисуется заново на каждой
   карточке; экран ещё въезжает — фокус после смены (afterShow) */
const taFocus = id => afterShow(() => { const t = $(id); if (t) t.focus({ preventScroll: true }); });
function taFitTo(t, o) { t.dataset.o = o; const v = t.value; t.previousElementSibling.textContent = (v.length > o.length ? v : o) + ' '; }
document.addEventListener('input', e => { const t = e.target; if (t.matches('.ta textarea[data-o]')) taFitTo(t, t.dataset.o); });
/* принятые «Моё верно» в «Проверке» — по фразе ({ 'текст:фраза': [варианты] }), на всех устройствах (настройка mine): сверка берёт и их */
const MINEKEY = 'ekmafisi.mine';
const ckMine = (m, p) => { const A = read(MINEKEY) || {}, q = ck.q[ck.k]; return [...new Set([m.id + ':' + p.id, ...((q && q.als) || [])].flatMap(k => A[k] || []))]; };  /* als — та же фраза из других источников */
function ckDiff(a, p) {  /* сверка с эталоном и с принятыми своими вариантами — лучший результат */
  let best = diffN(a, TX(p), M.lang);
  if (p.sb) { const s = sbBest(a, p.sb.it, p.sb.id, M.lang).d; if ('gyr'.indexOf(s.g) < 'gyr'.indexOf(best.g)) best = s; }  /* фраза «Собери» — с её вариантами */
  (p.alt || []).forEach(v => { const d = diffN(a, v, M.lang); if (d.g === 'g' && best.g !== 'g') best = { ...diff(TX(p), TX(p), M.lang), u: d.u }; });  /* слово без артикля — верно, а показать с артиклем */
  ckMine(M, p).forEach(v => { const d = diff(a, v, M.lang); if ('gyr'.indexOf(d.g) < 'gyr'.indexOf(best.g)) best = d; });
  return best;
}
$('cCheck').onclick = () => {
  const it = ck.q[ck.k], p = P[it.i], a = $('cIn').value.trim();
  const d = a ? ckDiff(a, p) : null;
  ck.res = { a, d, g: d ? d.g : 'r' };
  if (!ck.tries) { slProshFraza(M, S, p); if (a) S.written[p.id] = a; mark(it.i, ck.res.g, 'check'); slSverka(M, S, p, d, a); }  /* оценка — по первой попытке */
  ck.tries++; ck.keep = null; checkRender(); buzzGrade([ck.res.g]);
};
/* «Моё верно»: сверка не узнала верное (другое слово, другой порядок, вольный перевод). С 10.12.2026 (Ваше слово: ребёнок
   нажимал на всё подряд; «соглашаться только на осмысленные исправления») — решает ИИ, как «Моё тоже верно?» в «Собери»:
   верно — оценка сверки снимается (unchk), ставится «знаю», вариант запоминается для этой фразы; неверно — оценка остаётся,
   сверка показывается против Вашего же ответа с исправленными ошибками (fixed) и коротким объяснением. Опечатка — всегда ошибка */
async function judge(lang, ru, answer, variants) {
  return EK.fn({ action: 'judge', lang, ru, answer, variants });
}
const judgeErr = () => EK.DEV ? 'В режиме проверки без входа ИИ не спрашиваем.' : navigator.onLine ? 'Не вышло спросить — попробуйте позже.' : 'Нет сети — проверить «Моё верно» можно со связью.';
$('cMine').onclick = async () => {
  const it = ck.q[ck.k], p = P[it.i], res = ck.res, m = M;
  $('cMine').disabled = true; $('cMine').textContent = 'Проверяю…';
  let r;
  try { r = await judge(m.lang || 'el', p.ru, res.a, [TX(p), ...(p.alt || []), ...(p.sb ? p.sb.it.el.slice(1) : []), ...ckMine(m, p)]); }
  catch (e) { $('cMine').disabled = false; $('cMine').textContent = 'Моё верно'; $('cJudge').classList.remove('hidden'); $('cJudge').textContent = judgeErr(); return; }
  if (ck.res !== res || M !== m) return;  /* ушли к другой фразе, пока ждали */
  if (r.ok) {
    const all = read(MINEKEY) || {}, k = m.id + ':' + p.id; all[k] = [...new Set([...(all[k] || []), res.a])]; write(MINEKEY, all); setSynced('mine', all);
    if (ck.tries <= 1) { logAdd(M, S, { p: p.id, c: null, m: 'unchk' }); mark(it.i, 'g', 'check'); }
    ck.res = { ...res, d: diff(res.a, res.a, M.lang), g: 'g', judged: 1, note: 'Верно. ' + (r.note || '') };
  } else {
    const fx = (r.fixed || '').trim(), d = fx && fx !== res.a ? diff(res.a, fx, M.lang) : res.d;
    ck.res = { ...res, d, fixed: d !== res.d ? fx : '', judged: 1, note: 'Неверно. ' + (r.note || '') };
  }
  checkRender();
};
$('cAgain').onclick = () => { stop(); ck.keep = ck.res.g === 'g' ? ck.res.a : ''; ck.res = null; checkRender(); window.scrollTo(0, 0); };
$('cOn').onclick = () => { if (ck.res) projti(M.lang || 'el'); ckStep(1, true); };
/* к пройденной фразе и обратно (⌘← / ⌘→, 09.12.2026: «Следующая» нажата случайно): фраза — как её оставили (сверка, оценка);
   оценка ставится по первой попытке, повторно не ставится (tries). Дальше пройденного — только «Следующая» */
function ckStep(dir, btn) {
  phNew();
  const to = ck.k + dir;
  if (to < 0 || to > ck.q.length || (!btn && to > ck.max)) return false;
  stop();
  ck.was[ck.k] = { res: ck.res, tries: ck.tries, keep: ck.res ? null : ($('cIn') ? $('cIn').value : ck.keep) };
  const w = ck.was[to] || { res: null, tries: 0, keep: null };
  ck.k = to; ck.res = w.res; ck.tries = w.tries; ck.keep = w.keep; ck.max = Math.max(ck.max, to);
  checkRender(); window.scrollTo(0, 0); return true;
}
$('cPlay').onclick = () => toggle($('cPlay'), () => playBy($('cPlay'), ck.q[ck.k].i, G.rate));
/* «Проверка»: слова верного после сверки — те же слова, что в других режимах (8.12.2026): на телефоне нажатие — карточка
   под фразой, слово в её заголовке — «Словарь»; с мышью — общая подсказка ниже (wPop) */
$('cSlot').addEventListener('click', e => {
  const w = e.target.closest('.el:not(.you) .w'); if (!w || HOVER.matches) return;
  const p = P[ck.q[ck.k].i], k = +w.dataset.k, g = $('cGloss');
  g.innerHTML = glossHtml(p.words[k], p, k); g.classList.remove('hidden'); pickWord($('cSlot'), w, p);
});

/* --- «Словарь»: весь свой словарь, общий модуль с приложением «Словарь» (app/slovar.js); #slovar — поиск, #slovar/<лемма> — статья --- */
/* у каждого языка — свой словарь (Slovar.yazyk, 27.11.2026) в своём ящике внутри #slvBox: виден словарь языка полки,
   поиск и открытая статья другого языка остаются на месте до возвращения к нему. Адрес #slovar/<лемма> — у языка полки */
const SLV = {};
const slvLang = () => SLV_YAZ.includes(G.lang) ? G.lang : 'el';
const slv = (lang = slvLang()) => SLV[lang] || (SLV[lang] = (() => {
  const box = document.createElement('div'); box.dataset.lang = lang; $('slvBox').appendChild(box);
  const api = Slovar.yazyk(lang).mount(box, {
    dve: true,  /* от 1000 px — две панели: список слева, статья справа (27.11.2026) */
    onPick: (l, m) => { push('slovar/' + encodeURIComponent(l) + (m ? '/' + m : '')); api.show(l, m); },
    onSpisok: () => push('slovar'),
    onBack: () => goBack('slovar')
  });
  return api;
})());
function slvPokaz() {
  const lang = slvLang(), api = slv(lang);
  [...$('slvBox').children].forEach(b => b.classList.toggle('hidden', b.dataset.lang !== lang));
  return api;
}
$('slvOpen').onclick = () => { const a = slvPokaz(); push('slovar'); show('slovar'); a.show(null); afterShow(() => a.focus()); a.ready.then(() => shown('slovar') && afterShow(() => a.focus())); };

/* --- «Слова»: сверху — сколько освоено; ниже первая тысяча частотных лемм языка (material/<lang>/chastoty) --- */
let FREQ = {};
function renderWords() {
  const w = wordStats(), lang = G.lang || 'el';
  langTexts().forEach(loadLex);  /* значения и происхождение — из словарей всех текстов языка */
  $('wN').textContent = `Освоено ${w.ok} ${plural(w.ok, 'слово', 'слова', 'слов')}`;
  /* та же полоса ступени, что во вкладке «Статистика», и прогноз при минутах, выбранных там (Ваше слово 28.11.2026) */
  const pd = prognozDannye(lang, w, minutyDni(lang)), pt = prognozTxt(lang, w, pd, mpdOf(lang, pd));
  $('wLvl').innerHTML = lvlHtml(lang, w) + (pt ? `<p class="st-prog">${esc(pt)}</p>` : '');
  const draw = list => {
    const top = list.slice(0, 1000), okTop = top.filter(x => w.okSet.has(x.lemma)).length;
    $('wTop').textContent = `из первой тысячи — ${Math.round(okTop / 10)} %` + (okTop && okTop < 10 ? ` (${okTop})` : '');
    $('wGrid').innerHTML = top.map(x => `<button class="${w.okSet.has(x.lemma) ? 'ok' : w.seen.has(x.lemma) ? 'seen' : ''}" data-word="${esc(x.lemma)}">${esc(x.lemma)}</button>`).join('');
  };
  if (FREQ[lang]) return draw(FREQ[lang]);
  $('wTop').textContent = ''; $('wGrid').innerHTML = ''; $('wLoad').classList.remove('hidden');
  EK.content(lang + '/chastoty.json', navigator.onLine).then(r => r.json()).then(d => { FREQ[lang] = d.lemmas; $('wLoad').classList.add('hidden'); if (shown('words')) draw(d.lemmas); })
    .catch(() => { $('wLoad').textContent = 'Частотного списка для этого языка пока нет.'; });
}
/* --- «Статистика» (docs/zamysel.md, «Статистика — решено 28 ноября 2026» с пересмотром): по каждому языку отдельно ---
   Ступени — размер словаря по Milton & Alexiou (X-Lex), «словарь уровня A2» на нижней границе полосы уровня. */
const STUPENI = { en: [500, 1500, 2750, 3250, 3750, 4500], el: [750, 1850, 2750, 3600, 4150, 5000] }, CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
function stupen(lang, ok) {  /* cur — достигнутая (или null), next и thr — следующая и её порог (null — все пройдены) */
  const T = STUPENI[lang] || STUPENI.el; let i = 0;
  while (i < T.length && ok >= T[i]) i++;
  return { cur: i ? CEFR[i - 1] : null, next: i < T.length ? CEFR[i] : null, thr: i < T.length ? T[i] : null };
}
const nf = n => Math.round(n).toLocaleString('ru-RU');
const fmtMin = s => { const m = Math.round(s / 60); return m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч${m % 60 ? ' ' + (m % 60) + ' мин' : ''}`; };
/* минуты по дням: день (полночь, мс) → { all, m: { режим: секунды } }. Время из журнала (kind time); до первой его записи
   по языку — оценка по промежуткам отметок: промежуток короче 5 мин — целиком, начало занятия — 1 мин */
const MODE_KEY = { povt: 'skor', skor: 'skor', bt: 'bt', 'bt-письмо': 'bt', 'bt-голос': 'bt', check: 'check', soberi: 'soberi', 'soberi-bez': 'soberi', 'soberi-flag': 'soberi', 'soberi-skip': 'soberi' };
function minutyDni(lang) {
  const D = new Map(), add = (t, m, s) => { const d = dayOf(t).getTime(); let o = D.get(d); if (!o) D.set(d, o = { all: 0, m: {} }); o.all += s; o.m[m] = (o.m[m] || 0) + s; };
  const V = (read(VKEY) || []).filter(x => x.lang === lang && x.s > 0);
  const cut = V.reduce((a, x) => Math.min(a, tOf(x) - x.s * 1000), Infinity);
  V.forEach(x => add(tOf(x), x.m, x.s));
  const ev = [];
  langAll(lang).forEach(m => stateOf(m).log.forEach(x => { if (x.t && x.m) ev.push([tOf(x), x.m]); }));
  (read(SBLKEY) || []).forEach(x => x.t && (x.l || 'el') === lang && ev.push([tOf(x), x.m]));  /* «Собери» — и английский (28.11) */
  ev.sort((a, b) => a[0] - b[0]);
  let prev = null, pm = 'home';
  ev.forEach(([t, m]) => {
    if (t >= cut) return;
    const near = prev !== null && t - prev < 300000 && dayOf(t).getTime() === dayOf(prev).getTime();
    const k = MODE_KEY[m] || (near ? pm : 'home');  /* шапочка, «трудно» — тому режиму, где нажаты; без него — списку фраз */
    add(t, k, near ? (t - prev) / 1000 : 60);
    prev = t; pm = k;
  });
  return D;
}
/* прогноз (пересмотр решения 4): темп v — новые слова счётчика за 28 дней на минуту занятий; k — доля фраз, переживших
   первую «Проверку» после входа (пока таких меньше 20 — 0,8); срок = остаток / (v · k · минут в день), до месяца */
function prognozDannye(lang, w, D) {
  const from = addDays(Date.now(), -27);
  let sec = 0, dni = 0; D.forEach((o, d) => { if (d >= from) { sec += o.all; if (o.all >= 60) dni++; } });
  let nw = 0; w.first.forEach(t => { if (t >= from) nw++; });
  let all = 0, surv = 0;
  w.ph.forEach(({ s, p, tl }) => {
    const t0 = (tl.find(e => e[1] === 1) || [])[0]; if (!t0) return;
    const c = s.log.find(x => x.p === p && x.m === 'check' && x.c && tOf(x) > t0); if (!c) return;
    all++; if (c.c !== 'r') surv++;
  });
  const min = sec / 60;
  return { min, dni, avg: min / 28, v: min ? nw / min : 0, k: all >= 20 ? Math.max(0.3, surv / all) : 0.8 };
}
const MES = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
function prognozTxt(lang, w, pd, mpd) {
  const st = stupen(lang, w.ok); if (!st.next) return '';
  if (pd.dni < 7) return `${st.next} — прогноз после недели занятий`;
  if (!pd.v) return `${st.next} — прогноз, когда в счётчик войдут новые слова`;
  const days = (st.thr - w.ok) / (pd.v * pd.k * mpd);
  if (days > 365 * 5) return `${st.next} — больше чем через 5 лет при ${mpd} мин в день`;
  const d = new Date(Date.now() + days * DAY), n = new Date();
  const kog = d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() ? 'в этом месяце' : `в ${MES[d.getMonth()]}${d.getFullYear() !== n.getFullYear() ? ' ' + d.getFullYear() : ''}`;
  return `${st.next} — ≈ ${kog} при ${mpd} мин в день`;
}
/* ступень: «Словарь уровня A1 · 600 из 1 500» (ниже A1 — «до A1 · 263 из 500») и полоса до следующей ступени */
function lvlHtml(lang, w) {
  const st = stupen(lang, w.ok);
  const head = st.cur ? `Словарь уровня ${st.cur}` : `До ${st.next}`;
  const of = st.thr ? `${nf(w.ok)} из ${nf(st.thr)}` : nf(w.ok);
  /* «Встречалось — 294 (39 % из A1)» (Ваше слово 28.11.2026): доля — от ступени, до которой встреченных ещё не хватает */
  const n = w.seen.size, sv = stupen(lang, n);
  const seen = n ? `<p class="small muted st-seen">Встречалось — ${nf(n)}${sv.thr ? ` (${Math.round(n / sv.thr * 100)} % из ${sv.next})` : ''}</p>` : '';
  return `<div class="st-h"><b>${head}</b><span>${of}</span></div><div class="lvbar" role="img" aria-label="${esc(head + ': ' + of)}"><span style="width:${st.thr ? Math.min(100, w.ok / st.thr * 100) : 100}%"></span></div>${seen}`;
}
const MPD = [5, 10, 15, 20, 30];
let ST = { lang: 'el' };
/* минут в день для прогноза — выбор во вкладке «Статистика», по языку, на этом устройстве; не выбрано — ближайшее к среднему за 28 дней */
const MKEY = 'ekmafisi.stat.minut';
const mpdOf = (lang, pd) => (read(MKEY) || {})[lang] || MPD.reduce((a, x) => Math.abs(x - pd.avg) < Math.abs(a - pd.avg) ? x : a, MPD[0]);
const langActive = lang => minutyDni(lang).size > 0;
function renderStat() {
  const lang = ST.lang, w = wordStats(lang), D = minutyDni(lang), pd = prognozDannye(lang, w, D);
  /* 1. ступень и прогноз; минуты в день — по умолчанию ближайшее к среднему за 28 дней */
  const mpd = mpdOf(lang, pd), st = stupen(lang, w.ok), avgR = Math.round(pd.avg);
  $('stLvl').innerHTML = lvlHtml(lang, w) + (st.next ? `<p class="st-prog" id="stProg">${esc(prognozTxt(lang, w, pd, mpd))}</p>
    ${pd.dni >= 7 && pd.v ? `<div class="seg st-mpd" role="group" aria-label="Минут в день">${MPD.map(x => `<button data-mpd="${x}" aria-pressed="${x === mpd}">${x}</button>`).join('')}</div>
    <p class="small muted">минут в день; сейчас в среднем ${avgR < 1 ? 'меньше минуты' : avgR + ' мин'}</p>` : ''}` : '<p class="st-prog">Все ступени пройдены</p>');
  $('stLvl').querySelectorAll('[data-mpd]').forEach(b => b.onclick = () => { write(MKEY, Object.assign(read(MKEY) || {}, { [lang]: +b.dataset.mpd })); renderStat(); });
  /* 2. сегодня: минуты всегда, «+N слов» и «повторено M фраз» — если больше нуля */
  const today = dayOf(Date.now()).getTime(), plus = wordsToday(lang, w), rep = new Set();
  langAll(lang).forEach(m => { const s = stateOf(m), before = new Set(); s.log.forEach(x => { if (!x.p || !x.t || UNDO[x.m] || x.m === 'learned') return; if (tOf(x) < today) before.add(x.p); else if (before.has(x.p)) rep.add(m.id + '/' + x.p); }); });
  const tdSec = (D.get(today) || { all: 0 }).all;
  const pr = projdeno(lang);  /* «пройдено N фраз» — нажатия «Дальше» за день (12.12.2026) */
  $('stDay').innerHTML = `<h2>Сегодня</h2>` + (tdSec >= 30 || plus || rep.size || pr ? `<p class="st-big">${[fmtMin(tdSec), pr && `пройдено ${nf(pr)} ${plural(pr, 'фраза', 'фразы', 'фраз')}`, plus && `+${nf(plus)} ${plural(plus, 'слово', 'слова', 'слов')}`, rep.size && `повторено ${nf(rep.size)} ${plural(rep.size, 'фраза', 'фразы', 'фраз')}`].filter(Boolean).join(' · ')}</p>`
    : '<p class="empty">Сегодня ещё не занимались — время появится здесь само.</p>');
  /* 3. по дням: столбики минут за 28 дней, под ними — за неделю */
  const days = [...Array(28)].map((_, j) => addDays(today, j - 27)), sec = days.map(d => (D.get(d) || { all: 0 }).all), mx = Math.max(60, ...sec);
  const wk = sec.slice(-7).reduce((a, x) => a + x, 0);
  const dm = d => new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
  const any = sec.some(x => x >= 30);
  $('stDni').innerHTML = !any ? '<h2>По дням</h2><p class="empty">Здесь будут минуты по дням — за четыре недели, после первых занятий.</p>' : `<div class="st-h"><h2>По дням</h2><span class="small muted">за неделю ${fmtMin(wk)}</span></div>
    <div class="st-dni" aria-hidden="true">${sec.map((s, j) => `<i class="${s < 30 ? 'z' : ''}" style="height:${s < 30 ? 2 : Math.max(6, s / mx * 100)}%" title="${dm(days[j])}: ${fmtMin(s)}"></i>`).join('')}</div>
    <div class="st-dax small muted"><span>${dm(days[0])}</span><span>сегодня</span></div>`;
  /* 4. по режимам: минуты за 28 дней и своё число; без минут — не показываются */
  const from = addDays(today, -27), per = {}, cnt = { povt: new Set(), bt: new Set() };
  D.forEach((o, d) => { if (d >= from) Object.keys(o.m).forEach(k => { per[k] = (per[k] || 0) + o.m[k]; }); });
  langAll(lang).forEach(m => stateOf(m).log.forEach(x => { if (!x.t || tOf(x) < from) return; if (x.m === 'povt' || x.m === 'skor') cnt.povt.add(m.id + '/' + x.p); if (VHOD[x.m] && x.m !== 'check' && x.c) cnt.bt.add(m.id + '/' + x.p); }));
  const fr = n => `${nf(n)} ${plural(n, 'фраза', 'фразы', 'фраз')}`, due = dueList(lang).length;
  const R = [
    ['skor', 'Повторение', `пройдено ${fr(cnt.povt.size)}`], ['bt', 'Обратный перевод', `проверено ${fr(cnt.bt.size)}`],
    ['check', 'Проверка', due ? `ждёт сегодня ${nf(due)}` : 'сегодня всё'], ['soberi', 'Собери', sbStep(lang) === SB_MIX ? 'смесь падежей' : `ступень ${sbStep(lang)} · ${sbLevel(lang)}`],
    ['nasluh', 'На слух', ''], ['ves', 'Весь текст', ''], ['home', 'Список фраз', '']
  ].filter(r => (per[r[0]] || 0) >= 30);
  $('stRezh').classList.toggle('hidden', !R.length);
  $('stRezh').innerHTML = `<div class="st-h"><h2>По режимам</h2><span class="small muted">28 дней</span></div>` + R.map(([k, n, x]) => `<div class="st-row"><span>${n}</span><span class="muted">${fmtMin(per[k])}${x ? ' · ' + x : ''}</span></div>`).join('');
}
$('setStat').onclick = e => { e.preventDefault(); if (!shown('stat')) { push('stat'); show('stat'); } };

const POS_RU = { NOUN: 'существительное', VERB: 'глагол', ADJ: 'прилагательное', ADV: 'наречие', PRON: 'местоимение', DET: 'артикль, определитель', ADP: 'предлог', CCONJ: 'союз', SCONJ: 'союз', NUM: 'числительное', PART: 'частица', INTJ: 'междометие', AUX: 'вспомогательный глагол', PROPN: 'имя собственное' };
function renderWord(l) {
  const x = (FREQ[G.lang || 'el'] || []).find(y => y.lemma === l) || { lemma: l };
  const L = lexOf(l) || {}, D = LEX[l], p = phraseOf(l), w = wordStats();
  $('eTtl').textContent = 'Слово';
  const st = w.okSet.has(l) ? 'освоено' : w.seen.has(l) ? 'встречалось' : 'пока не встречалось';
  $('eBody').innerHTML = `<div class="e-head"><span class="lem">${esc(x.slovo || l)}</span>
      ${L.ru || D ? `<span>${esc(cap(L.ru || D.dict.senses[0]?.ru || ''))}</span>` : ''}
      <span class="small muted">${x.rank ? `№ ${x.rank} по частоте · ` : ''}${esc(POS_RU[x.pos] || '')}${x.pos ? ' · ' : ''}${st}</span>
      ${(G.lang || 'el') === 'el' ? `<div class="kr" data-kr="${esc(l)}"${x.forms ? ` data-alt="${esc(x.forms.join(' · '))}"` : ''}></div>`
        : x.forms ? `<span class="el muted">${esc(x.forms.join(' · '))}${fsayHtml(x.forms.join(' · '), G.lang)}</span>` : ''}
      ${p ? `<span class="small muted"><span class="el">${esc(TX(p))}</span><br>${esc(p.ru)}</span>` : ''}</div>
    ${D && D.dict.senses.length ? `<div class="gl-links"><button class="link" data-senses="${esc(l)}">Значения</button></div>` : (G.lang || 'el') !== 'el' ? enSlHtml(l, { ru: L.ru, forms: x.forms }) : ''}
    ${(G.lang || 'el') === 'el' ? Slovar.etimRow(l, Slovar.etimSync(l)) : G.lang === 'en' ? enEtHtml(l) : ''}`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-word]'); if (b) { push(curHash(), { k: 'word', l: b.dataset.word }); openSheet(history.state.sheet); } });

/* --- «Собери» (docs/soberi.md): цепочки по 8 шагов, каждый шаг меняет одну вещь; ответ письмом, сверка с вариантами ---
   Источник цепочек: первый пакет (content el/soberi-start.json) и запас человека (soberi_chains, функция soberi).
   Оценка: верно с первой попытки — «знаю»; со второй, после подсказки, — «с трудом»; иначе — «не знаю» (шаг повторяется в конце цепочки).
   Строка progress: text_id «soberi», phrase_id «цепочка:шаг»; отметка в log с режимом soberi. Настройки — ключ soberi.
   Языки (28.11.2026): греческий и английский — своя лестница (docs/grammatika.md), свой первый пакет (<язык>/soberi-start.json),
   своя выбранная ступень (SB.step — греческий, SB.steps[язык] — прочие); цепочки и отметки — с языком.
   Уровень фразы (9.12.2026, docs/soberi.md «Уровень фразы: A1 · A2 · B1»): у каждого языка свой, SB.level[язык]; по умолчанию —
   греческий A1, английский A2. Ступень — какая грамматика, уровень — в какой фразе. Запас, «Повторить пройденную» и счётчик — по
   уровню; цепочка без пометки уровня — уровня языка по умолчанию. Слова опоры вне списка человека (chain.gloss) — с переводом, всегда. */
const SB_YAZ = ['el', 'en', 'it'];
const LADDER_EL = [
  { k: 'И1', t: 'имена: именительный и винительный, ед. ч.', ex: 'ο μεγάλος σκύλος → τον μεγάλο σκύλο' },
  { k: 'Г1', t: 'глаголы группы А (-ω), четыре формы', ex: 'γράφω, έγραφα, έγραψα, θα γράψω' },
  { k: 'И2', t: 'имена: им. и вин., мн. ч.', ex: 'οι / τους / τις / τα' },
  { k: 'Г2', t: 'глаголы группы Β (-άω / -ώ)', ex: 'μιλάω, μιλούσα, μίλησα, θα μιλήσω' },
  { k: 'И3', t: 'имена: родительный падеж', ex: 'του / της / των' },
  { k: 'Г3', t: 'глаголы группы Γ (-ομαι, -άμαι)', ex: 'ντύνομαι, ντυνόμουν, ντύθηκα, θα ντυθώ' },
  { k: 'И4', t: 'имена: трудные типы', ex: '-ης / -ας, ж. р. на -ος, πολύς, -ύς' },
  { k: 'Г4', t: 'слабые местоимения и повелительное', ex: 'το έφαγα · δώσ’ το μου' },
  /* блоки «ИС» (10.12.2026, docs/soberi.md): 4 блока по 20 фраз, вин. и род., ед. и мн. вперемешку, слова новые и не повторяются.
     ИС = имена, смесь; на экране расшифровано — «смесь имён», в заголовке и на главной «смесь падежей» (Ваше слово 12.12.2026: «не разобрался») */
  { k: 'ИС', t: 'смесь имён: вин. и род., ед. и мн. ч. вперемешку', ex: 'τον μεγάλο σκύλο · των μικρών παιδιών' }
];
/* английский (28.11.2026, docs/grammatika.md): порядок — курс Р. Сафина (таблицы do, be, have, have been), поверх — упор Антона:
   порядок слов в вопросе (П), времена (Т, Д, В4), неправильные глаголы (Н), глагольное управление (У, Г1); семь тем сверх Сафина —
   И2, С5, С4, Ср1, Пр1, Кр1, П5 (Ваше «все семь» 28.11) */
const LADDER_EN = [
  { k: 'Т1', t: 'таблица do: простые времена — вопрос и отрицание', ex: 'Do you like salad? · He doesn’t eat · I will buy' },
  { k: 'Н1', t: 'неправильные глаголы: вторая форма и did', ex: 'drank · bought · Did Dad drink…?' },
  { k: 'П2', t: 'вопрос со словом; вопрос к подлежащему', ex: 'Where does your dog sleep? · Who ate my cake?' },
  { k: 'И1', t: 'инфинитив: want to, need to, have to', ex: 'I want to eat · Do you need to go?' },
  { k: 'Т2', t: 'таблица be: am / is / are, was / were, will be', ex: 'I am tired · Were you at home?' },
  { k: 'Д1', t: '-ing: сейчас против обычно', ex: 'is sleeping now · usually sleeps' },
  { k: 'М1', t: 'местоимения: I – me – my – mine', ex: 'I see him · his dog · it’s mine' },
  { k: 'С2', t: 'предлоги места и времени', ex: 'in bed · at midnight · on Mondays · to the bank' },
  { k: 'У1', t: 'глагол + предлог: значение и управление', ex: 'look at / for / after · wait for · listen to' },
  { k: 'И2', t: 'герундий или инфинитив после глагола', ex: 'enjoy cooking · want to cook · stop smoking' },
  { k: 'С1', t: 'артикли a / the / без артикля', ex: 'a dog · the lemon on the table · dogs' },
  { k: 'С5', t: 'притяжательное ’s и порядок прилагательных', ex: 'my dad’s car · a big red box' },
  { k: 'С3', t: 'there is / there are', ex: 'There is a dog · Are there any lemons?' },
  { k: 'С4', t: 'much / many, some / any, a few / a little', ex: 'many lemons · much tea · some / any' },
  { k: 'Ср1', t: 'сравнение: -er, more, the most, as … as', ex: 'bigger · the biggest · as big as' },
  { k: 'Т3', t: 'present perfect: результат и опыт', ex: 'I have eaten · Have you ever seen…?' },
  { k: 'Пр1', t: 'used to — «раньше бывало»', ex: 'I used to drink coffee' },
  { k: 'Т3п', t: 'past perfect: had + 3-я форма', ex: 'When I came, he had eaten' },
  { k: 'З1', t: 'пассивный залог', ex: 'The cake was eaten · It is made in Japan' },
  { k: 'Т4', t: 'perfect continuous: have been + -ing', ex: 'I have been waiting for an hour' },
  { k: 'В4', t: 'итоги по таблицам: времена вперемешку', ex: 'usually · now · yesterday · tomorrow · never' },
  { k: 'Кр1', t: 'согласование времён и косвенная речь', ex: 'He said he was tired' },
  { k: 'Мд1', t: 'модальные: can, must, should, may, would', ex: 'You should go · Can you help me?' },
  { k: 'Мд2', t: 'модальные о прошлом: should have', ex: 'You should have called' },
  { k: 'Ус1', t: 'условия для будущего: if + настоящее', ex: 'If it rains, I will stay home' },
  { k: 'Г1', t: 'get: значения', ex: 'get up · get tired · get home' },
  { k: 'У2', t: 'фразовые глаголы и место дополнения', ex: 'turn on the radio · turn it off' },
  { k: 'П4', t: 'вопросы с отрицанием', ex: 'Don’t you like tea? · Isn’t it big?' },
  { k: 'П5', t: 'краткие ответы и хвостики', ex: 'Yes, I do · It’s big, isn’t it?' },
  { k: 'П3', t: 'косвенный вопрос: прямой порядок', ex: 'Do you know where my dog sleeps?' }
];
/* итальянский (1.01.2027): четыре ступени A1, в каждой один готовый блок из 20 фраз (tools/soberi_it.py); у ИИ новых не просит */
const LADDER_IT = [
  { k: 'Н1', t: 'настоящее: обычные глаголы', ex: 'lavoriamo · capisco · apri' },
  { k: 'Н2', t: 'настоящее: неправильные, «могу», «нужно»; предлоги', ex: 'vado dal dentista · devo passare in banca' },
  { k: 'Ф1', t: '«есть», «нравится», отрицание и вопрос', ex: 'non c’è niente · mi piacciono · quanto costano?' },
  { k: 'П1', t: 'прошедшее: passato prossimo', ex: 'ho comprato · sono tornata · si sono sposati' }
];
const LADDERS = { el: LADDER_EL, en: LADDER_EN, it: LADDER_IT };
const sbLang = () => SB_YAZ.includes(G.lang) ? G.lang : 'el';
const ladder = (l = sbLang()) => LADDERS[l] || LADDER_EL;
const SBKEY = 'ekmafisi.soberi', SBCKEY = 'ekmafisi.soberi.chains';
let SB = Object.assign({ step: 'И1', steps: {}, level: {}, opora: true, played: [], flags: {}, mine: {} }, read(SBKEY) || {});
const SB_LV_DEF = { el: 'A1', en: 'A2', it: 'A1' };
const sbLvs = (l = sbLang()) => l === 'el' ? ['A1', 'A2', 'B1', 'B2'] : l === 'it' ? ['A1'] : ['A1', 'A2', 'B1'];  /* B2 — только греческий и только готовые блоки (23.12.2026) */
const SB_LV_TXT = { A1: 'короткие фразы из Ваших слов', A2: 'длиннее, с «когда», «где», «с кем»; + 1 000 частых слов', B1: 'с придаточными; + 3 000 частых слов', B2: 'длинная мысль целиком: условия, причины, пересказ' };
const sbLevel = (l = sbLang()) => { const v = (SB.level || {})[l]; return sbLvs(l).includes(v) ? v : SB_LV_DEF[l] || 'A1'; };
const sbSetLevel = (v, l = sbLang()) => { (SB.level = SB.level || {})[l] = v; saveSB(); };
const sbLv = (c, l) => c.level || SB_LV_DEF[l] || 'A1';  /* цепочка без пометки — уровня языка по умолчанию */
/* выбранная ступень языка: греческая — прежний ключ step, прочие — steps[язык]; первый раз — первая ступень лестницы */
const sbStep = (l = sbLang()) => { const k = l === 'el' ? SB.step : (SB.steps || {})[l]; return ladder(l).some(x => x.k === k) ? k : ladder(l)[0].k; };
const sbSetStep = (k, l = sbLang()) => { if (l === 'el') SB.step = k; else (SB.steps = SB.steps || {})[l] = k; saveSB(); };
const saveSB = () => { write(SBKEY, SB); setSynced('soberi', SB); };
setSynced('soberi', SB);
const SBSTART = {};  /* первый пакет по языку */
let SBC = (read(SBCKEY) || []).map(r => Object.assign({ lang: 'el' }, r));  /* запас с сервера: [{ id, lang, step, chain }] */
async function sbLoad(l = sbLang(), force) {  /* force — перечитать пакет из сети; прежний остаётся, пока новый не пришёл */
  if (!SBSTART[l] || force) try { SBSTART[l] = (await (await EK.content(l + '/soberi-start.json', navigator.onLine)).json()).chains; } catch (e) { console.warn('пакет «Собери»', l, e); }  /* пустой не запоминать — спросится снова */
  try { const rows = await EK.chains(); if (rows) { SBC = rows.filter(r => SB_YAZ.includes(r.lang)).map(r => ({ id: r.id, lang: r.lang, step: r.step, level: r.level, chain: Object.assign({}, r.chain, { id: r.id, step: r.step, level: r.level || SB_LV_DEF[r.lang] }) })); write(SBCKEY, SBC); } } catch (e) { console.warn('chains', e); }
}
/* блоки «ИС» от уровня фразы не зависят; виден первый непройденный (следующий открывается, когда пройден предыдущий).
   Блоки ступеней и уровней (10.12.2026, docs/soberi.md «Блоки на всех ступенях и уровнях»): 20 отдельных фраз, поле chain.block;
   как только у ступени и уровня (греческий) есть блок, прежние цепочки (без block) — legacy: идут в запасе после блоков и помечены «прежняя»
   (Ваше 10.12: «старые тоже оставь, пометь как-то» — вместо скрытия) */
const SB_MIX = 'ИС';
const sbAllOf = (step, l) => [...(SBSTART[l] || []).filter(c => c.step === step), ...SBC.filter(x => x.lang === l && x.step === step).map(x => x.chain)];
const sbHasBlocks = (step, l = sbLang(), lv = sbLevel(l)) => (l === 'el' || l === 'it') && step !== SB_MIX && sbAllOf(step, l).some(c => c.block && sbLv(c, l) === lv);
const sbStock = (step, l = sbLang(), lv = sbLevel(l)) => {
  const r = sbAllOf(step, l).filter(c => !SB.played.includes(c.id) && (step === SB_MIX || sbLv(c, l) === lv));
  if (step === SB_MIX) return r.filter(c => c.block).sort((a, b) => (a.block || 0) - (b.block || 0));
  if (sbHasBlocks(step, l, lv)) return [...r.filter(c => c.block).sort((a, b) => a.block - b.block), ...r.filter(c => !c.block)];  /* блоки по порядку, потом прежние цепочки */
  return r;
};
/* пополнить запас ступени в фоне: слова — из зелёных и жёлтых фраз текстов языка, первый шаг — фраза из текста */
let sbAsked = {};
function sbRefill(step, l = sbLang(), lv = sbLevel(l)) {
  const key = l + ':' + step + ':' + lv;
  if (!SBSTART[l]) return;  /* пакет не загрузился — запас неизвестен, у ИИ не просить */
  if (l === 'it' || step === SB_MIX || lv === 'B2' || EK.DEV || !navigator.onLine || sbAsked[key] || (l === 'el' && sbHasBlocks(step, l, lv) ? sbStock(step, l, lv).some(c => c.block) : sbStock(step, l, lv).length >= 2)) return;
  sbAsked[key] = true;
  /* греческий — блок (20 фраз): номер следующего и слова прежних блоков этой ступени и уровня, чтобы не повторялись */
  const blocks = l === 'el' ? [...sbAllOf(step, l), ...(read(SBDKEY) || []).filter(c => c.lang === l && c.step === step)].filter(c => c.block && sbLv(c, l) === lv) : [];
  const block = l === 'el' ? Math.max(0, ...blocks.map(c => c.block)) + 1 : undefined;
  const exclude = l === 'el' ? [...new Set(blocks.flatMap(c => c.items.flatMap(it => it.blocks || [])))] : undefined;
  const words = {}, phrases = [];
  LIB.filter(m => m.lang === l).forEach(m => {
    const st = stateOf(m);
    m.phrases.forEach(p => {
      const c = st.colors[p.id]; if (c !== 'g' && c !== 'y') return;
      phrases.push({ id: m.id + ':' + p.id, t: TX(p), ru: p.ru });
      p.words.forEach(w => { if (w.l && !words[w.l]) { const L = m.lexicon[w.l] || {}; words[w.l] = { l: w.l, ru: L.ru || '', pos: L.pos || '' }; } });
    });
  });
  EK.fn({ action: 'refill', lang: l, step, level: lv, block, exclude, words: Object.values(words), phrases: phrases.slice(-60) })
    .then(() => sbLoad(l)).catch(e => { console.warn('refill', e); setTimeout(() => { sbAsked[key] = false; }, 600000); });
}
$('sbCard').onclick = () => { push('soberi'); soberiOpen(); };
async function soberiOpen() {
  if (EK.guest) return show('shelf');  /* «Собери» — ИИ, только своим */
  show('soberi'); G.mode = 'soberi'; saveG();
  renderSteps(); await sbLoad(); if (shown('soberi')) renderSteps();
}
/* число справа: блоков осталось; «+N» — прежние цепочки (идут после блоков) */
const sbCnt = (step, l) => { const st = sbStock(step, l), nb = st.filter(c => c.block).length; return sbHasBlocks(step, l) && st.length > nb ? `${nb} + ${st.length - nb}` : st.length; };
function renderSteps() {
  const l = sbLang(), cur = sbStep(l), ok = !!SBSTART[l], lv = sbLevel(l);
  $('sbLevel').innerHTML = sbLvs(l).map(v => `<button data-lv="${v}" aria-pressed="${v === lv}">${v}</button>`).join('');
  $('sbLvTxt').textContent = l === 'it' ? 'короткие бытовые фразы' : SB_LV_TXT[lv];
  document.querySelectorAll('#sbLevel button').forEach(b => b.onclick = () => { sbSetLevel(b.dataset.lv, l); renderSteps(); });
  $('sbSteps').innerHTML = ladder(l).map(x => `<button data-step="${x.k}" aria-pressed="${x.k === cur}"><b>${x.k}</b><span>${esc(x.t)}</span><span class="n">${ok ? sbCnt(x.k, l) : ''}</span><span class="ex" lang="${l}">${esc(x.ex)}</span></button>`).join('');
  const nb = l === 'el' || l === 'it' ? ladder(l).filter(x => x.k !== SB_MIX && sbHasBlocks(x.k, l, lv)).length : 0, nst = ladder(l).filter(x => x.k !== SB_MIX).length;
  $('sbStock').textContent = !ok ? (navigator.onLine ? 'Загружаю цепочки…' : 'Цепочки загрузятся со связью.') : !nb ? `Число справа — сколько готовых цепочек уровня ${lv} в запасе.` : l === 'it' ? 'Число справа — сколько блоков по 20 фраз осталось. Пройденный блок можно повторить.' : nb === nst ? `Число справа — сколько блоков по 20 фраз уровня ${lv} осталось; «+ N» — прежние цепочки, они идут после блоков.` : `Число справа — сколько блоков по 20 фраз или готовых цепочек уровня ${lv} осталось; «+ N» — прежние цепочки, они идут после блоков.`;
  document.querySelectorAll('#sbSteps button').forEach(b => b.onclick = () => { sbSetStep(b.dataset.step, l); push('sbgo'); sbGo(b.dataset.step); });
}
/* --- шаг --- */
let go = null;
const shuffle = a => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [r[i], r[j]] = [r[j], r[i]]; } return r; };
/* пройденные цепочки — на устройстве (последние 40): сервер отдаёт только непройденные, а повторить хочется сразу
   (28.11.2026, Ваше слово: «прошли с ребёнком на 50 % — хотим тут же повторить») */
const SBDKEY = 'ekmafisi.soberi.done';
const sbDone = (step, l, lv = sbLevel(l)) => {
  const own = (read(SBDKEY) || []).filter(c => c.lang === l && c.step === step && (step === SB_MIX || sbLv(c, l) === lv)).reverse(), seen = new Set(own.map(c => c.id));
  const st = (SBSTART[l] || []).filter(c => c.step === step && (step === SB_MIX || sbLv(c, l) === lv) && SB.played.includes(c.id) && !seen.has(c.id));
  return [...own, ...st.sort((a, b) => SB.played.indexOf(b.id) - SB.played.indexOf(a.id))];
};
async function sbGo(step, again = null) {
  show('sbgo'); G.mode = 'soberi'; saveG();
  const l = sbLang();
  if (!SBSTART[l]) await sbLoad(l);
  /* после обновления программы (и любого перезахода) — тот же блок и та же фраза, где остановились (Ваше слово 12.12.2026):
     место — на устройстве (GOKEY), пишется на каждой карточке, стирается, когда блок пройден */
  const sv = again ? null : read(GOKEY);
  const svChain = sv && sv.lang === l && sv.step === step
    ? sbStock(step, l).find(c => c.id === sv.id) || sbChain(sv.id) || (read(SBDKEY) || []).find(c => c.id === sv.id) : null;
  const chain = again || svChain || sbStock(step, l)[0];
  const lv = again || svChain ? sbLv(again || svChain, l) : sbLevel(l), isBlk = !!(chain && chain.block) || sbHasBlocks(step, l, lv), old1 = !!(chain && !chain.block && step !== SB_MIX && sbHasBlocks(step, l, lv));
  const ttl = step === SB_MIX ? `Собери · смесь падежей · блок ${chain ? chain.block : '—'} из 4` : isBlk ? `Собери · ${step} · ${lv}${chain ? (old1 ? ' · прежняя цепочка' : ' · блок ' + chain.block) : ''}` : `Собери · ${step} · ${lv}`;
  $('gTtl').textContent = ttl;
  $('gEnd').classList.add('hidden');
  document.querySelector('#sbgo .card').classList.toggle('hidden', !chain);
  if (!chain) {
    $('gEnd').classList.remove('hidden'); $('gMore').classList.add('hidden');
    const old = sbDone(step, l)[0];
    $('gRe').classList.toggle('hidden', !old); $('gRe').textContent = 'Повторить пройденную'; $('gRe').onclick = () => sbGo(step, old);
    if (!SBSTART[l]) { $('gEndTxt').textContent = 'Цепочки не загрузились — нужна связь.'; go = null; return; }  /* со связью откроется сама (bezSeti) */
    if (step === SB_MIX || lv === 'B2' || l === 'it') {  /* блоки не заказываются у ИИ: либо все пройдены, либо ещё не выложены */
      $('gEndTxt').textContent = (SBSTART[l] || []).some(c => c.step === step && (step === SB_MIX || sbLv(c, l) === lv)) ? (l === 'it' ? 'Блок этой ступени пройден.' + (old ? ' Можно повторить его или выбрать другую ступень.' : '') : 'Все блоки пройдены.' + (old ? ' Можно повторить любой.' : '')) : 'Блоки этой ступени ещё готовятся.';
      go = null; return;
    }
    const wd = isBlk ? 'Блоки' : 'Цепочки', wd1 = isBlk ? 'блок' : 'цепочку';
    $('gEndTxt').textContent = (navigator.onLine ? `Готовлю занятие… ${wd} этой ступени кончились, новые придут через минуту-другую.` : `${wd} этой ступени кончились. Новые готовятся со связью.`) + (old ? ' А пока можно повторить пройденную.' : '');
    /* ждём цепочку: генерация с проверкой — 1,5–3 минуты; спрашиваем каждые 30 с до 5 минут, потом честно говорим, что не вышло,
       и следующий заход просит заново (29.11.2026: И1 по-английски висела на «минуту-другую» без конца) */
    sbRefill(step, l);
    const t0 = Date.now(), wait = () => setTimeout(async () => {
      if (!shown('sbgo') || go !== null || $('gTtl').textContent !== ttl) return;
      await sbLoad(l).catch(() => {});
      if (!shown('sbgo') || go !== null) return;
      if (sbStock(step, l).length) return sbGo(step);
      if (Date.now() - t0 < 300000) return wait();
      sbAsked[l + ':' + step + ':' + lv] = false;
      $('gEndTxt').textContent = `Пока не вышло приготовить ${wd1} этой ступени. Можно выбрать другую ступень или зайти сюда позже.` + (old ? ' А пока — повторить пройденную.' : '');
    }, 30000);
    wait();
    go = null; return;
  }
  sbRefill(step, l);
  const flagged = SB.flags[chain.id] || {};
  go = { chain, step, lang: l, q: chain.items.map((_, k) => k).filter(k => !flagged[chain.items[k].n]), k: 0, tries: 0, res: null, grades: {}, again: new Set(), opora: new Set() };
  if (svChain && chain === svChain && Array.isArray(sv.q) && sv.k > 0 && sv.k < sv.q.length && sv.q.every(k => chain.items[k]))
    Object.assign(go, { q: sv.q, k: sv.k, grades: sv.grades || {}, again: new Set(sv.ag || []) });
  goRender();
}
const GOKEY = 'ekmafisi.soberi.mesto';
const sbEt = (it, r) => r && r.judged ? r.v : it.el[0];  /* эталон на экране и для ▶: el[0]; после «Моё верно» — ответ ИИ */
function goRender() {
  const it = go.chain.items[go.q[go.k]];
  write(GOKEY, { id: go.chain.id, lang: go.lang, step: go.step, q: go.q, k: go.k, grades: go.grades, ag: [...go.again] });
  $('gCnt').textContent = `${go.k + 1} / ${go.q.length}`;
  $('gRu').textContent = it.ru;
  /* слово вне списка человека (частотное уровня A2 / B1, блоки «ИС») — новое, с переводом: отдельным подписанным рядом и видно всегда
     (упражнение тренирует формы, не вспоминание слов). «Опора» — остальные слова шага; прятать нечего — ссылки нет
     (10.12.2026, Ваше: «написано „без опоры“ — и всё равно её показывает, только по-другому») */
  /* «Новые слова» (Ваше слово 12.12.2026): заголовок сворачивает список, по умолчанию свёрнут; слово — статья «Словаря»;
     перевода в списке нет — слова через « · », перевод — в статье (Ваше слово 12.12.2026);
     существительное — с артиклем (заголовок статьи словаря, когда он открыт). «Показать опору» убрана — опоры нет */
  const gl = go.chain.gloss || {}, nw = (it.blocks || []).filter(b => gl[b]);
  if (nwAt.go !== go || nwAt.k !== go.k) { nwOpen = nwSeen = false; nwAt = { go, k: go.k }; phNew(); }  /* новая карточка — снова свёрнуты, открытость прошлой не переносится (Ваше слово 12.12.2026) */
  $('gNew').innerHTML = `<button class="nw-h" id="gNewH" aria-expanded="${nwOpen}">Новые слова</button><div class="nw-list${nwOpen ? '' : ' hidden'}">`
    + shuffle(nw).map(b => `<button class="nw" data-slv="${esc(b)}"${go.lang === 'it' ? ' data-lang="it"' : ''}><span class="el" lang="${go.lang === 'it' ? 'it' : 'el'}">${esc(b)}</span></button>`).join('<span class="nw-sep"> · </span>') + '</div>';
  $('gNew').classList.toggle('hidden', !nw.length);
  if (go.lang !== 'it' && window.Slovar && Slovar.statya) nw.forEach(b => Slovar.statya(b).then(s => {
    const w = s && /^(ο|η|το)(\/(ο|η|το))*\s/.test(s.s || '') && $('gNew').querySelector(`.nw[data-slv="${CSS.escape(b)}"] .el`);
    if (w) w.textContent = s.s;
  }, () => {}));
  $('gBlocks').classList.add('hidden');
  /* сверка — как в «Проверке» (10.12.2026, Ваше слово: «вместо словесных наставлений — сразу, с первого раза, правильный
     результат и исправление ошибок»): своё с разметкой букв, под ним ближайший верный вариант, оценка. Прежде первая ошибка
     давала только подчёркивание и намёк («Исправьте сами: окончание»), образец — со второй попытки */
  const r = go.res, final = !!r;
  if (!r) {
    $('gSlot').innerHTML = taHtml('gIn', go.lang, it.ru);
    if (go.keep) $('gIn').value = go.keep;
    taFitTo($('gIn'), it.el.reduce((a, b) => b.length > a.length ? b : a, '')); taFocus('gIn');
  } else {
    const g = go.grades[go.q[go.k]] || r.g;
    /* один эталон (20.12.2026, Ваше: «эталон должен быть эталоном», «один раз написал, он тебе даёт правильно, ты на него
       ориентируешься»): белая строка — всегда el[0]. Сверка по-прежнему с ближайшим (порядок слов не ошибка), её пометки — в Вашей
       синей строке; разметка пропущенного в белой — только когда ближайший и есть el[0]. Прежде белой шёл ближайший вариант
       и менялся вслед за ответом, а серая «Эталон: …» — при верном другом порядке. После «Моё верно» — как было: ответ ИИ */
    const et = sbEt(it, r);
    $('gSlot').innerHTML = `<div class="cmp">${r.a ? `<span class="el you">${r.v === et || !r.d.um ? r.d.u : r.d.um}</span>` : ''}<span class="el">${!r.a ? `<span class="miss">${esc(et)}</span>` : r.v === et ? r.d.o : esc(et)}</span><span class="grade ${g}">${GRADE_LBL[g]}</span></div>`
      + (r.g === 'g' && !r.judged && r.alt && go.lang === 'el' && window.Poryadok ? '<p class="muted"><button class="pv-rule" data-sp="por">Порядок слов ›</button></p>' : '')
      + (r.a && r.g !== 'g' && !r.judged ? vbLink(r.a, et, go.lang) : '');  /* без надписи «тоже верно» (Ваше слово 12.12) */
  }
  $('gCheck').classList.toggle('hidden', !!r);
  $('gPlayRow').classList.toggle('hidden', !final);
  $('gNoVoice').classList.toggle('hidden', !(final && go.lang === 'el' && !navigator.onLine && !elVoice()));  /* оба языка — свой голос по запросу (12.12.2026); без сети — голос телефона, нет и его — пометка */
  $('gS3').classList.toggle('hidden', !r);
  $('gOn').classList.toggle('hidden', !final || r.g === 'r');  /* «не знаю» — только «Ещё раз» */
  $('gMine').classList.toggle('hidden', !(r && r.g !== 'g' && r.a && !r.judged));
  $('gMine').disabled = false;
  $('gJudge').classList.toggle('hidden', !(r && r.note)); $('gJudge').textContent = (r && r.note) || '';
  $('gFlagBox').classList.add('hidden');
  $('gFlag').textContent = 'Неверно?';
  $('gSkip').classList.toggle('hidden', !!final);
  paintSpeed(); paintOwner();
  if (r) seeLast(['gS3', 'gNav', 'gJudge']);
}
/* Порядок слов в греческом свободный («Πάντα φεύγει η τέλεια στιγμή» = «Η τέλεια στιγμή πάντα φεύγει», 7 ноября 2026).
   Эталон el[0] режется по разметке words на части: именная группа (предлог, указательное, артикль, прилагательные,
   существительное, слабое притяжательное после него), глагол с δεν/μην/θα/να и слабыми местоимениями, наречие (наречие
   перед прилагательным, наречием или предлогом — с ними), прочее по слову. Части переставляются во все порядки.
   Не переставляем: запятую и второе предложение, союз, больше одного глагола, больше 6 частей. Две именные группы без предлога
   меняются местами, только если артикли у них разные (το σκυλί … το παιδί — кто кого, по форме не понять); личное местоимение
   (εγώ, εσύ, εμένα…) падеж видно по форме — оно меняется с любой группой.
   Вопрос (12.12.2026, Ваше «я в принципе про подход»: «Γιατί πάντα πληρώνω τον λογαριασμό εγώ;» было «не знаю») переставляется
   так же; вопросительное слово (с предлогом перед ним: «Με τι»; τι/ποιος/πόσος — с существительным за ним: «Τι ώρα») стоит первым. */
const sbPlain = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ς/g, 'σ');
const SB_WEAK = new Set(['μου', 'σου', 'του', 'τησ', 'μασ', 'σασ', 'τουσ', 'με', 'σε', 'τον', 'την', 'τη', 'το', 'τα', 'τισ', 'τεσ', 'των']);
/* слабое в винительном (το, τον, την, τα, τις, με, σε) — дополнение глагола, не притяжательное: «Το φάρμακο το ψάχνω» (20.12.2026: было
   «Ψάχνω μια ώρα το φάρμακο το»); μας, σας, τους без падежа в разметке — притяжательное, как прежде */
const sbVin = w => /вин/.test(w.g || '') || (!/род/.test(w.g || '') && ['το', 'τον', 'την', 'τη', 'τα', 'τισ', 'τεσ', 'με', 'σε'].includes(sbPlain(w.t)));
const SB_ADVPR = new Set(['μετα', 'πριν', 'μεσα', 'εξω', 'κοντα', 'μακρια', 'πανω', 'κατω', 'διπλα', 'μπροστα', 'πισω', 'απεναντι', 'γυρω', 'εκτοσ', 'μαζι', 'αντι', 'χωρια', 'ισα']);
const SB_PT = new Set(['δεν', 'δε', 'μην', 'μη', 'θα', 'να']), SB_STOP = new Set(['και', 'αλλα', 'που', 'οτι', 'οταν', 'γιατι', 'αν', 'πωσ', 'ποτε', 'τι', 'ποιοσ', 'ομωσ', 'η']);
function sbKind(w) {
  const g = w.g || '', l = sbPlain(w.l || '');
  if (/^предл/.test(g) || /\+/.test(w.l || '')) return 'prep';
  if (/^артикль/.test(g)) return 'art';
  if (/^частиц|^част\./.test(g) || SB_PT.has(l)) return 'pt';
  if (/союз|вопр|относ/.test(g) || (SB_STOP.has(l) && !/^артикль/.test(g))) return 'stop';
  /* слабое местоимение и без пометы «слаб.» (20.12.2026, Ваш скрин: «με τους φίλους μας» размечено «мест., род. ед.» — μας
     уходило в конец, «…τον διάσημο ναό μας» принималось за верное): у местоимения форма μου/μας/τον… — всегда слабая */
  if (/слаб/.test(g) || (/^мест/.test(g) && SB_WEAK.has(sbPlain(w.t)))) return 'cl';
  if (/^сущ|^имя/.test(g)) return 'n';  /* имя — как существительное: «από τη Βιέννη» — одна группа (20.12.2026: было «γύρισαν Βιέννη από τη») */
  if (/^прил|указ|^числ|притяж/.test(g) || l === 'καθε') return 'adj';  /* κάθε μέρα — одна группа (12.12.2026: «ψάχνετε κάθε σε όλο το σπίτι μέρα») */
  if (/^нареч/.test(g)) return 'adv';
  if (/^гл|наст|аор|буд|παρατ|повел|сосл/.test(g)) return 'v';
  return 'x';
}
const SB_ORD = new Map();
const SB_QW = new Set(['γιατι', 'που', 'ποτε', 'πωσ', 'μηπωσ', 'τι', 'ποιοσ', 'ποια', 'ποιο', 'ποιοι', 'ποιεσ', 'ποιον', 'ποιουσ', 'ποιου', 'ποιασ', 'ποιων',
  'ποσο', 'ποση', 'ποσα', 'ποσοι', 'ποσεσ', 'ποσουσ', 'ποσων']);
const SB_PRON = { 'εγω': 'им', 'εσυ': 'им', 'εμεισ': 'им', 'εσεισ': 'им', 'εμενα': 'вин', 'εσενα': 'вин', 'σενα': 'вин', 'εμασ': 'вин', 'εσασ': 'вин' };
/* перестановки — от каждого эталона, не только от el[0] (10.12.2026: «…δείχνουν τις παλιές ταινίες στα παιδιά…» не принималось —
   разметка words описывает el[0] без τις, а вариант с артиклем не переставлялся). Разметка для другого эталона — из words el[0]:
   слово в слово; лишний артикль перед словом вставляется (падеж и число — от следующего слова), недостающий — пропускается;
   другое слово на том же месте (κυνηγά — κυνηγάει, το σκυλί — ο σκύλος) берёт разметку слова эталона; иначе вариант не переставляется */
const SB_ART = new Set(['ο', 'η', 'το', 'οι', 'τα', 'τον', 'την', 'τη', 'του', 'τησ', 'των', 'τουσ', 'τισ']);
const SB_ARTN = new Set([...SB_ART, 'ενασ', 'ενα', 'εναν', 'ενοσ', 'μια', 'μιασ', 'καθε']);  // κάθε Κυριακή — на месте «τις Κυριακές»
const SB_PREP = new Set(['σε', 'με', 'για', 'απο', 'προσ', 'χωρισ', 'μεχρι', 'ωσ', 'κατα', 'παρα', 'αντι', 'δια', 'υπερ']);
const sbRod = t => SB_ARTN.has(t) ? 'art' : (SB_PREP.has(t) || /^στ(ο|ον|η|ην|α|ουσ|ισ|ου|ησ|ων)$/.test(t)) ? 'prep' : 'w';  // род слова для подмены в sbWordsFor
function sbWordsFor(src, W) {
  if (W.some(w => tok(w.t).length !== 1)) return null;
  const T = tok(src), out = []; let j = 0;
  for (let i = 0; i < T.length; i++) {
    const t = sbPlain(T[i]), more = (T.length - i) - (W.length - j);  /* >0 — в варианте слов больше, <0 — меньше */
    if (j < W.length && t === sbPlain(W[j].t)) { out.push({ ...W[j], t: T[i] }); j++; continue; }
    if (more < 0 && sbKind(W[j]) === 'art') { j++; i--; continue; }  /* нет артикля эталона */
    if (more > 0 && j < W.length && SB_ART.has(t) && !/\+/.test(W[j].l || '') && ['n', 'adj'].includes(sbKind(W[j]))) {  /* τους перед глаголом — местоимение, не артикль */ out.push({ t: T[i], l: 'ο', g: 'артикль, ' + String(W[j].g || '').split(',').slice(1).join(',').trim() }); continue; }
    if (!more && j < W.length && sbRod(t) === sbRod(sbPlain(W[j].t)) && !W.some(w => sbPlain(w.t) === t) && !T.some(x => sbPlain(x) === sbPlain(W[j].t))) { out.push({ ...W[j], t: T[i] }); j++; continue; }  /* другое слово на том же месте: κυνηγά — κυνηγάει, ο — ένας, για — με; артикль — только на месте артикля, предлог — предлога (20.12.2026: του на месте στο становилось предлогом — «στην πέμπτη του έκδοση βιβλίου») */
    return null;
  }
  return j === W.length ? out : null;
}
function sbOrders(it, lang = 'el') {
  if (lang !== 'el') return [];  /* английский: порядок слов строгий — он и тренируется (П1–П3); варианты — в el цепочки */
  const all = new Set();
  (it.el || []).forEach((src, k) => { const W = k ? sbWordsFor(src, it.words || []) : (it.words || []); if (W) sbOrders1(src, W).forEach(x => all.add(x)); });
  return [...all];
}
function sbOrders1(src, W0) {
  const key = src + '|' + JSON.stringify(W0);
  if (SB_ORD.has(key)) return SB_ORD.get(key);
  const out = [];
  SB_ORD.set(key, out);
  if (W0.length < 2 || /[.!…;;,·:]/.test(src.replace(/[.!…;;]+\s*$/, '')) || tok(src).length !== W0.flatMap(w => tok(w.t)).length) return out;
  // вопрос: вопросительное слово (с предлогом перед ним) остаётся первым, у τι/ποιος/πόσος — и существительное за ним
  let h = 0;
  if (/[;;]\s*$/.test(src)) {
    const K0 = W0.map(sbKind), i = K0[0] === 'prep' ? 1 : 0, q = i < W0.length ? sbPlain(W0[i].t) : '';
    if (SB_QW.has(q)) { h = i + 1; if (/^(τι|ποι|ποσ)/.test(q)) while (h < W0.length && (K0[h] === 'n' || K0[h] === 'adj')) h++; }
  }
  const H = W0.slice(0, h).map(w => w.t), W = W0.slice(h);
  if (W.length < 2) return out;
  const K = W.map(sbKind);
  /* указательное перед артиклем — часть группы: «αυτά τα μούτρα», «αυτού του είδους» (20.12.2026: было «τα μούτρα με», «δεν θέλω αυτού του
     είδους» врозь) */
  K.forEach((k, j) => { if (k === 'x' && /^(αυτ|εκειν|τουτ)/.test(sbPlain(W[j].t)) && K[j + 1] === 'art') K[j] = 'adj'; });
  if (K.includes('stop') || K.filter(k => k === 'v').length !== 1) return out;
  const grp = new Array(W.length).fill(-1); let ng = 0;
  // именные группы: предлог, артикль, прилагательное, существительное подряд; новое начало — артикль или предлог после существительного
  for (let i = 0; i < W.length; i++) {
    const nom = k => k === 'prep' || k === 'art' || k === 'adj' || k === 'n';
    if (!nom(K[i])) continue;
    const g = ng++; let seenN = false;
    for (; i < W.length && (nom(K[i]) || (K[i] === 'adv' && !seenN && K[i + 1] === 'adj')); i++) {  // τον πολύ σοβαρό διευθυντή
      // после существительного новая группа — с артикля или предлога; родительный (τα κλαδιά του δέντρου) остаётся при нём
      if (seenN && (K[i] === 'art' || K[i] === 'prep') && !(K[i] === 'art' && /род\.\s*(ед|мн)/.test(W[i].g || ''))) break;
      grp[i] = g; if (K[i] === 'n') seenN = true;
    }
    if (i < W.length && seenN && K[i] === 'cl' && !sbVin(W[i])) grp[i++] = g;  // ο σκύλος μου; «Το φάρμακο το ψάχνω» — το при глаголе
    if (i < W.length && !seenN && K[i] === 'adv' && K[i - 1] === 'prep') grp[i++] = g;  // από πάνω
    else if (i < W.length && !seenN && K[i] === 'x' && K[i - 1] === 'prep' && /^мест/.test(W[i].g || '')) grp[i++] = g;  // σε σένα, από εμένα
    i--;
  }
  // глагол с частицами и слабыми местоимениями до и после
  const v = K.indexOf('v'), gv = ng++; grp[v] = gv;
  for (let j = v - 1; j >= 0 && grp[j] < 0 && (K[j] === 'pt' || K[j] === 'cl'); j--) grp[j] = gv;
  for (let j = v + 1; j < W.length && grp[j] < 0 && K[j] === 'cl'; j++) grp[j] = gv;
  if (K.some((k, j) => (k === 'pt' || k === 'cl') && grp[j] < 0)) return out;  // частица не у глагола — не трогаем
  // наречие перед прилагательным, наречием или предлогом — с ним; остальное — по слову
  for (let j = W.length - 1; j >= 0; j--) if (grp[j] < 0) grp[j] = K[j] === 'adv' && j + 1 < W.length && (['adj', 'adv', 'prep'].includes(K[j + 1])
    || (sbPlain(W[j].t) === 'μονο' && ['art', 'n'].includes(K[j + 1]))) ? grp[j + 1] : ng++;  // μόνο τις συνταγές — при своём слове (20.12.2026)
  const parts = []; grp.forEach((g, j) => { if (j && grp[j - 1] === g) parts[parts.length - 1].push(j); else parts.push([j]); });
  if (parts.length < 2 || parts.length > 6 || new Set(grp).size !== parts.length) return out;
  // именные части без предлога: ключ — артикль; две без артикля или с одинаковым артиклем меняться местами не могут
  const nomKey = p => {
    const pr = p.length === 1 && (SB_PRON[sbPlain(W[p[0]].t)] || ((W[p[0]].g || '').match(/личн\.,\s*(им|вин)/) || [])[1]);
    if (pr) return 'pr-' + pr;  // εγώ … τον λογαριασμό — падеж местоимения виден по форме
    const j0 = p.find(j => K[j] !== 'adv') ?? p[0], k0 = K[j0];  // «μόνο η Άννα» — ключ по артиклю за наречием
    if (k0 === 'prep' || !p.some(j => K[j] === 'n' || K[j] === 'adj' || K[j] === 'x')) return undefined; return k0 === 'art' ? sbPlain(W[j0].t) : null; };
  const keys = parts.map(nomKey), proper = j => /собств|^имя/.test(W[j].g || '');
  const end = (src.match(/[.!…;;]+\s*$/) || [''])[0].trim();
  const perm = (rest, acc) => {
    if (!rest.length) {
      for (let a = 0; a < acc.length; a++) for (let b = a + 1; b < acc.length; b++) {
        const ka = keys[acc[a]], kb = keys[acc[b]];
        if (acc[a] > acc[b] && ka !== undefined && kb !== undefined && (ka === null || kb === null || ka === kb)) return;
      }
      if (acc.every((p, k) => p === k)) return;
      /* наречие места и времени вплотную перед предлогом — уже другой предлог: «μετά» + «από τη θάλασσα» = «после моря» (20.12.2026);
         можно, только если так стояло в эталоне */
      for (let k = 0; k + 1 < acc.length; k++) {
        const pa = parts[acc[k]], pb = parts[acc[k + 1]], la = pa[pa.length - 1];
        if (K[la] === 'adv' && SB_ADVPR.has(sbPlain(W[la].t)) && K[pb[0]] === 'prep' && pb[0] !== la + 1) return;
      }
      const ws = acc.flatMap(p => parts[p]).map((j, k) => {
        let t = W[j].t;
        if (j === 0 && !h && !proper(j)) t = t.charAt(0).toLowerCase() + t.slice(1);
        return k === 0 && !h ? t.charAt(0).toUpperCase() + t.slice(1) : t;
      });
      out.push([...H, ...ws].join(' ') + end);
      return;
    }
    rest.forEach((p, k) => perm(rest.filter((_, q) => q !== k), [...acc, p]));
  };
  perm(parts.map((_, k) => k), []);
  return out;
}
/* μου за прилагательным (15.12.2026, Ваше «похоже это не ошибка»: «τις ιταλικές μου ζώνες» было «не знаю» при эталоне
   «τις ιταλικές ζώνες μου»). В группе «артикль (или στο, στην…) + прилагательные + существительное» слабое притяжательное
   стоит и за существительным, и за первым прилагательным — вариант строится в обе стороны. Артикль род. п. (τις ζώνες
   του πατέρα) не трогаем: по разметке это артикль, не местоимение */
const SB_POSS = new Set(['μου', 'σου', 'του', 'τησ', 'μασ', 'σασ', 'τουσ']);
function sbClit(v, W) {
  const M = new Map(); (W || []).forEach(w => { const p = sbPlain(w.t); if (!M.has(p)) M.set(p, w); });
  const T = v.split(' '), P = T.map(t => sbPlain(t.replace(/[^\p{L}\p{N}]+$/u, ''))), K = P.map(p => M.has(p) ? sbKind(M.get(p)) : null);
  const head = j => K[j] === 'art' || (K[j] === 'prep' && /\+/.test(M.get(P[j]).l || ''));
  const cut = t => { const s = (t.match(/[^\p{L}\p{N}]+$/u) || [''])[0]; return [t.slice(0, t.length - s.length), s]; };
  const out = [];
  for (let i = 2; i < T.length; i++) {
    if (!SB_POSS.has(P[i]) || K[i] === 'art' || K[i] === 'n' || K[i] === 'adj') continue;
    const [c, s] = cut(T[i]);
    if (K[i - 1] === 'n') {  // τις ιταλικές ζώνες μου → τις ιταλικές μου ζώνες
      let j = i - 2; while (j >= 0 && K[j] === 'adj') j--;
      if (j < i - 2 && j >= 0 && head(j)) {
        const a = [...T.slice(0, j + 2), c, ...T.slice(j + 2, i)]; a[a.length - 1] += s;
        out.push([...a, ...T.slice(i + 1)].join(' '));
      }
    } else if (K[i - 1] === 'adj' && head(i - 2)) {  // τις ιταλικές μου ζώνες → τις ιταλικές ζώνες μου
      let m = i + 1; while (m < T.length && K[m] === 'adj') m++;
      if (m < T.length && K[m] === 'n') {
        const [nn, ns] = cut(T[m]);
        out.push([...T.slice(0, i), ...T.slice(i + 1, m), nn, c + ns, ...T.slice(m + 1)].join(' '));
      }
    }
  }
  return out;
}
/* сверка с ближайшим: эталоны, их перестановки и признанные «Моё тоже верно?»; меньше оценка, потом меньше ошибок, при равенстве — эталон.
   Английский: 's после существительного — и is, и has (Dad's going to = Dad is going to; my dog's eaten = has eaten); сверка
   раскладывает 's как притяжательное, поэтому ответ пробуется и с is / has — совпало так, верно и написанное */
function sbBest(a, it, cid, lang = go.lang) {
  const mine = ((SB.mine || {})[cid] || {})[it.n] || [];
  const base = [...it.el, ...mine, ...sbOrders(it, lang)];
  const cand = [...new Set([...base, ...(lang === 'el' ? base.flatMap(v => sbClit(v, it.words)) : [])])];
  const as = lang === 'en' && /\w['’]s\b/.test(a) ? [a, a.replace(/(\w)['’]s\b/g, '$1 is'), a.replace(/(\w)['’]s\b/g, '$1 has')] : [a];
  let best = null;
  as.forEach((x, k) => cand.forEach(v => { const d = diff(x, v, lang), sc = 'gyr'.indexOf(d.g) * 1000 + d.err + k * .1; if (!best || sc < best.sc) best = { d, v, sc, k }; }));
  if (best.k && best.d.g === 'g') best.d = diff(a, a, lang);  /* показать своё как есть */
  best.alt = !it.el.includes(best.v);
  return best;
}
let nwOpen = false, nwSeen = false, nwAt = {};  /* nwSeen — «Новые слова» на этой карточке хоть раз открывали */  /* «Новые слова» свёрнуты на каждой новой карточке; внутри карточки (проверка, «ещё раз») — как оставил человек (Ваше слово 12.12.2026) */
$('gNew').addEventListener('click', e => {
  if (!e.target.closest('#gNewH')) return;
  nwOpen = !nwOpen; if (nwOpen) nwSeen = true; $('gNewH').setAttribute('aria-expanded', String(nwOpen)); $('gNew').querySelector('.nw-list').classList.toggle('hidden', !nwOpen);
});
$('gCheck').onclick = () => {
  const k = go.q[go.k], it = go.chain.items[k], a = $('gIn').value.trim();
  const b = a ? sbBest(a, it, go.chain.id) : { d: diff('', it.el[0], go.lang), v: it.el[0] };
  go.tries++;
  go.res = { a, d: b.d, v: b.v, alt: !!b.alt, g: a ? b.d.g : 'r' };
  /* оценка — по первой попытке: верно — «знаю», иначе — «не знаю» (ошибка в окончании или артикле — то, что тренируется);
     после образца «Ещё раз» — переписать верно, оценка не меняется */
  if (go.tries === 1) {
    const novaya = !go.grades[k], L0 = read(SBLKEY) || []; if (novaya) slProshShag(go.chain.id + ':' + it.n, L0);
    sbMark(k, go.res.g === 'g' ? 'g' : 'r', a);
    if (novaya && a && !go.opora.has(k)) slSoberi(go.lang, go.chain.id + ':' + it.n, it, go.chain.gloss || {}, b.d, a, now(), nwSeen);  /* верные слова — и при ошибке */
  }
  goRender(); buzzGrade([go.res.g]);
};
function sbMark(k, c, a) {
  if (go.grades[k]) return;  /* повтор «не знаю» в конце цепочки оценку не меняет */
  go.grades[k] = c;
  const it = go.chain.items[k], pid = go.chain.id + ':' + it.n, at = now(), id = uuid();
  const gl = go.chain.gloss || {}, lem = (it.blocks || []).filter(b => !gl[b]);
  /* «Новые слова» до сверки не открывали — и они отданы без подсказки: в счётчик, с «+» (Ваше слово 12.12.2026) */
  if (!nwSeen) (it.blocks || []).filter(b => gl[b]).forEach(b => lem.push('+' + b));
  /* без опоры (опора на этом шаге ни разу не показывалась) — soberi-bez: зелёный отдаёт леммы шага в счётчик освоенных */
  const mode = go.opora.has(k) ? 'soberi' : 'soberi-bez';
  EK.queueProgress({ lang: go.lang, text_id: 'soberi', phrase_id: pid, cut: 1, color: c, written: a || null, updated_at: at });
  /* слова шага — и в журнал на сервер (поле lemma, через «|», 12.12.2026): другое устройство берёт их оттуда, а не ищет цепочку —
     пройденную цепочку сервер больше не отдаёт, новый блок там ещё не загружен, и слова пропадали из счётчика */
  EK.queueLog({ id, at, kind: 'mark', lang: go.lang, text_id: 'soberi', phrase_id: pid, mode, color: c, lemma: lem.join('|') || null });
  /* новые слова (gloss), подсмотренные в «Новых словах», в освоенные не идут */
  const L = read(SBLKEY) || []; L.push({ id, l: go.lang, p: pid, c, m: mode, t: at.slice(0, 16), lem }); write(SBLKEY, L); kopSkoro();
  paintWok();
}
$('gAgain').onclick = () => {
  stop(); sbHush();
  go.keep = ''; go.res = null; goRender(); window.scrollTo(0, 0);
};
$('gOn').onclick = () => {
  sbHush();
  if (go.res) projti(go.lang);  /* без ответа (отмечена «Неверно?» до сверки) — не пройдена */
  const k = go.q[go.k];
  if (go.grades[k] === 'r' && !go.again.has(k)) { go.again.add(k); go.q.push(k); }  /* «не знаю» — ещё раз в конце цепочки */
  go.k++; go.tries = 0; go.res = null; go.keep = '';
  if (go.k >= go.q.length) return sbEnd();
  goRender(); window.scrollTo(0, 0);
};
function sbEnd() {
  write(GOKEY, null);
  SB.played = [...SB.played.filter(id => id !== go.chain.id), go.chain.id].slice(-500); saveSB();
  write(SBDKEY, [...(read(SBDKEY) || []).filter(c => c.id !== go.chain.id), Object.assign({}, go.chain, { lang: go.lang, step: go.step, level: sbLv(go.chain, go.lang) })].slice(-40));
  if (!/^(start-|blk-)/.test(String(go.chain.id))) EK.chainState(go.chain.id, 'played').catch(() => {});
  document.querySelector('#sbgo .card').classList.add('hidden');
  const c = Object.values(go.grades), n = x => c.filter(y => y === x).length;
  $('gEndTxt').textContent = `${go.chain.block ? 'Блок' : 'Цепочка'} пройден${go.chain.block ? '' : 'а'}: знаю — ${n('g')}, с трудом — ${n('y')}, не знаю — ${n('r')}.`;
  $('gMore').classList.remove('hidden'); $('gEnd').classList.remove('hidden');
  const ch = go.chain, st = go.step;
  $('gRe').classList.remove('hidden'); $('gRe').textContent = 'Ещё раз эту'; $('gRe').onclick = () => sbGo(st, ch);
  sbRefill(go.step, go.lang);
}
$('gMore').onclick = () => sbGo(sbStep());
$('gExit').onclick = () => goBack('');
/* «Неверно?» — пометка; шаг уходит из запаса, текст — в журнал и настройки */
$('gFlag').onclick = () => $('gFlagBox').classList.toggle('hidden');
$('gFlagSave').onclick = () => {
  const it = go.chain.items[go.q[go.k]], t = $('gFlagText').value.trim(); if (!t) return;
  (SB.flags[go.chain.id] = SB.flags[go.chain.id] || {})[it.n] = { text: t, t: now().slice(0, 16), ru: it.ru, el: it.el[0] };
  saveSB();
  EK.queueLog({ id: uuid(), at: now(), kind: 'mark', lang: go.lang, text_id: 'soberi', phrase_id: go.chain.id + ':' + it.n, mode: 'soberi-flag', color: null });
  $('gFlagText').value = ''; $('gFlagBox').classList.add('hidden');
  go.q = go.q.filter((k, j) => j <= go.k || go.chain.items[k].n !== it.n);
  $('gOn').classList.remove('hidden'); $('gFlag').textContent = 'Отмечено';
  if (!go.res) $('gOn').onclick();
};
/* «Пропустить» (28.11.2026, Ваше слово): шаг без пользы — почти тот же, что прошлый («пил чай» → «пил кофе»). Без оценки,
   в счётчик не идёт; уходит из запаса, как «Неверно?», только без текста; в журнал — soberi-skip (видно, какие шаги пропускают) */
$('gSkip').onclick = () => {
  sbHush();
  const it = go.chain.items[go.q[go.k]];
  (SB.flags[go.chain.id] = SB.flags[go.chain.id] || {})[it.n] = { skip: 1, t: now().slice(0, 16), ru: it.ru, el: it.el[0] };
  saveSB();
  EK.queueLog({ id: uuid(), at: now(), kind: 'mark', lang: go.lang, text_id: 'soberi', phrase_id: go.chain.id + ':' + it.n, mode: 'soberi-skip', color: null });
  go.q = go.q.filter((k, j) => j <= go.k || go.chain.items[k].n !== it.n);
  go.k++; go.tries = 0; go.res = null; go.keep = '';
  if (go.k >= go.q.length) return sbEnd();
  goRender(); window.scrollTo(0, 0);
};
/* «Моё тоже верно?» — суждение ИИ (Sonnet) по кнопке; верно — оценка «знаю» поверх, вариант запоминается в цепочке на этом устройстве */
$('gMine').onclick = async () => {
  const k = go.q[go.k], it = go.chain.items[k], res = go.res, g0 = go;
  $('gMine').disabled = true; $('gJudge').classList.remove('hidden'); $('gJudge').textContent = 'Проверяю…';
  const mine = ((SB.mine || {})[go.chain.id] || {})[it.n] || [];
  let r;
  try { r = await judge(go.lang, it.ru, res.a, [...it.el, ...mine]); }
  catch (e) { $('gMine').disabled = false; $('gJudge').textContent = judgeErr(); return; }
  if (go !== g0 || go.res !== res) return;  /* ушли к другому шагу, пока ждали */
  if (r.ok) {  /* признанный вариант запоминается в настройках (синхронно на всех устройствах) — сверка примет его и в следующий раз */
    const m = ((SB.mine = SB.mine || {})[go.chain.id] = SB.mine[go.chain.id] || {});
    m[it.n] = [...new Set([...(m[it.n] || []), res.a])]; saveSB();
    if (go.tries <= 1) { go.grades[k] = null; sbMark(k, 'g', res.a); }
    go.res = { ...res, d: diff(res.a, res.a, go.lang), v: res.a, alt: false, g: 'g', judged: 1, note: 'Верно. ' + (r.note || '') };
  } else {  /* неверно: сверка — против своего же ответа с исправленными ошибками */
    const fx = (r.fixed || '').trim(), d = fx && fx !== res.a ? diff(res.a, fx, go.lang) : res.d;
    go.res = { ...res, d, v: fx || res.v, judged: 1, note: 'Неверно. ' + (r.note || '') };
  }
  goRender();
};
/* голос — как озвучка по нажатию (функция golos, кэш звука словаря — Slovar.yazyk(язык).zvuk): греческий с 12.12.2026 —
   ElevenLabs Crhysa (было — голос телефона el-GR; Ваше «особенно в „Собери“»), английский (28.11.2026) — Google Leda;
   нет сети или звука — голос телефона; скорость — та же лесенка */
const elVoice = () => (window.speechSynthesis ? speechSynthesis.getVoices() : []).find(v => /^el(-|_|$)/i.test(v.lang));
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => { if (shown('sbgo') && go && go.res) goRender(); };
let sbAudio = null, sbTok = 0, sbGruzit = false;  /* sbTok — ответ, пришедший после «тише» или другого звука, не играет (12.12.2026) */
function sbHush() {
  sbTok++; sbGruzit = false;
  if (sbAudio) sbAudio.pause();
  sbAudio = null; $('gPlay').classList.remove('on');
  if (window.speechSynthesis) speechSynthesis.cancel();
}
/* один звук на приложение: другой проигрыватель (статья «Словаря», «Неправильные глаголы») начал — «Собери» умолкает */
document.addEventListener('ek-zvuk', e => { if (e.detail !== 'sb' && (sbAudio || sbGruzit)) sbHush(); });
function sbPhone(text, lang) {
  const v = voiceOf(lang); if (!v) return false;
  const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = G.rate;
  speechSynthesis.speak(u); return true;
}
$('gPlay').onclick = async () => {
  if (!go.res) return;
  if (sbGruzit) return;  /* звук ещё грузится — повторное нажатие не шлёт второй запрос */
  if (sbAudio || (window.speechSynthesis && speechSynthesis.speaking)) return sbHush();
  const text = sbEt(go.chain.items[go.q[go.k]], go.res);
  document.dispatchEvent(new CustomEvent('ek-zvuk', { detail: 'sb' }));
  const btn = $('gPlay'); btn.classList.add('on');
  const tok = ++sbTok; sbGruzit = true;
  let b = null;
  try { b = go.lang === 'it' ? await Slovar.yazyk('it').zvukP(text, itZvuk(text) || null) : await Slovar.yazyk(go.lang).zvuk(text); } catch (e) { console.warn('soberi: звук', e); }
  if (tok !== sbTok) return;  /* пока грузилось, погасили или начали другой звук */
  sbGruzit = false;
  if (!go || !go.res || sbEt(go.chain.items[go.q[go.k]], go.res) !== text) return btn.classList.remove('on');
  if (!b) { btn.classList.remove('on'); sbPhone(text, go.lang); return; }
  const a = sbAudio = new Audio(URL.createObjectURL(b));
  a.preservesPitch = a.webkitPreservesPitch = true;
  a.defaultPlaybackRate = a.playbackRate = G.rate;
  a.onended = a.onerror = () => { if (sbAudio === a) sbAudio = null; btn.classList.remove('on'); };
  a.play().catch(() => { sbAudio = null; btn.classList.remove('on'); sbPhone(text, go.lang); });
};

/* --- «Справочник» греческого (10.12.2026, docs/spravochnik.md): главы добавляются понемногу, первая — «Орфография» (app/pravopis.js).
   Адрес #sprav[/глава[/правило]]; правила, к которым ведут объяснения «Как пишется». Раздел открывается по желанию —
   программа в него не ведёт. Примеры из Ваших слов — первыми, с цветом освоения --- */
let SP_PATH = [], PV_IDX = null, SK_IDX = null;
function spravGo(path) { push('sprav' + (path.length ? '/' + path.join('/') : '')); applyLoc(); }
function spravYours(id) {  /* слова из Ваших текстов, где работает правило id: освоенные первыми */
  if (!PV_IDX) {
    PV_IDX = {}; const st = wordStats('el'), seen = new Set();
    langAll('el').forEach(m => (m.phrases || []).forEach(p => (p.words || []).forEach(w => {
      if (!w.l || !w.t) return;
      const L = (m.lexicon || {})[w.l] || {}, key = w.t.toLowerCase() + '|' + w.l;
      Pravopis.places(w.t, w.l, L.pos || '', pisO(w.l)).forEach(q => {
        const kk = key + '|' + q.rule; if (!q.rule || seen.has(kk)) return; seen.add(kk);
        (PV_IDX[q.rule] || (PV_IDX[q.rule] = [])).push({ t: w.t, l: w.l, pos: L.pos || '', ru: String(L.ru || '').split(/[;,]\s*/)[0], ok: st.okSet.has(w.l) ? 'ok' : st.seen.has(w.l) ? 'seen' : '' });
      });
    })));
    const rank = x => x.ok === 'ok' ? 0 : x.ok === 'seen' ? 1 : 2;
    Object.values(PV_IDX).forEach(a => a.sort((x, y) => rank(x) - rank(y)));
  }
  return (PV_IDX[id] || []).slice(0, 8);
}
/* слова Ваших текстов по типам склонения (главы «Склонение»): освоенные первыми */
function sklYours(id) {
  if (!SK_IDX) {
    SK_IDX = {}; const st = wordStats('el'), seen = new Set();
    langAll('el').forEach(m => Object.entries(m.lexicon || {}).forEach(([l, L]) => {
      if (seen.has(l)) return; const t = Sklon.tip(l, L.pos || ''); if (!t) return; seen.add(l);
      (SK_IDX[Sklon.tipId(t)] || (SK_IDX[Sklon.tipId(t)] = [])).push({ l, pos: L.pos || '', ru: String(L.ru || '').split(/[;,]\s*/)[0], ok: st.okSet.has(l) ? 'ok' : st.seen.has(l) ? 'seen' : '' });
    }));
    const rank = x => x.ok === 'ok' ? 0 : x.ok === 'seen' ? 1 : 2;
    Object.values(SK_IDX).forEach(a => a.sort((x, y) => rank(x) - rank(y)));
  }
  return (SK_IDX[id] || []).slice(0, 12);
}
/* итальянские фразы справочника, глаголов и «Собери», озвученные заранее (Azure Isabella; tools/azure_it.py → app/it-zvuk.js) */
const itZvuk = t => { const z = (window.ItZvuk || {})[String(t).replace(/’/g, "'").replace(/\s+/g, ' ').trim()]; return z ? `it/zvuk-prim/isabella/${z}.mp4` : undefined; };
/* главы — группами (21.12.2026): письмо, имя, глагол, предложение; порядок внутри — от частого к редкому. Английские — с префиксом en- */
const SP_GROUPS = [['Письмо', ['orf', 'nu', 'pri', 'suf']], ['Имя', ['art', 'use', 'skl', 'adj', 'cmp', 'prn', 'num', 'prl']], ['Глагол', ['spr', 'sub', 'imp', 'ger', 'pas', 'perf', 'cnd', 'nep']], ['Предложение', ['por', 'dvo', 'bez', 'rel']]];
const SP_GROUPS_EN = [['Времена', ['en-pres', 'en-past', 'en-flow', 'en-fut']], ['Глагол', ['en-mod', 'en-cnd', 'en-pas', 'en-rep', 'en-inf']], ['Предложение', ['en-q', 'en-rel']], ['Имя', ['en-art', 'en-cnt', 'en-prep', 'en-cmp']]];
const SP_GROUPS_IT = [['Имя', ['it-art', 'it-num', 'it-agg', 'it-prep']], ['Глагол', ['it-pres', 'it-pp', 'it-imp']], ['Предложение', ['it-fr']]];
const SP_MODS = ['Sklon', 'Poryadok', 'KonNu', 'Glagol', 'Dvo', 'GrImya', 'GrSint', 'EnSprav', 'ItSprav'];
const spAll = () => Pravopis.CHAPTERS.concat(...SP_MODS.map(k => window[k] ? window[k].CHAPTERS : []));
/* HTML главы по её коду (без «Коротко» и «Из Ваших фраз») */
function spChapterHtml(ch, id) {
  const W = window;
  if (ch === 'por') return Poryadok.chapterHtml();
  if (ch === 'nu') return KonNu.chapterHtml();
  if (ch === 'dvo') return Dvo.chapterHtml();
  if (ch === 'art' || ch === 'skl' || ch === 'adj') return id ? Sklon.typeHtml(id, sklYours(id)) : Sklon.chapterHtml(ch);
  const m = ['Glagol', 'GrImya', 'GrSint', 'EnSprav', 'ItSprav'].find(k => W[k] && W[k].CHAPTERS.some(x => x[0] === ch));
  if (m) return W[m].chapterHtml(ch);
  return id ? (ch === 'pri' || ch === 'suf' ? Pravopis.prefixHtml(id) : Pravopis.ruleHtml(id, spravYours(id))) : Pravopis.chapterHtml(ch);
}
/* «Из Ваших фраз» (21.12.2026): фразы Ваших текстов, где есть нужная форма, — освоенные первыми. Отбор — по пометке слова words[].g и лемме */
const NEPL = () => new Set((window.Glagol ? Glagol.NEP : []).map(x => x[0]));
const YF = {
  spr: w => /наст\.|аорист|прош\.|будущ/.test(w.g || ''), sub: w => /(^|\s)να\s?\+|^να\s/.test(w.g || ''), imp: w => /повелит/.test(w.g || ''),
  perf: w => /перфект/.test(w.g || ''), pas: w => /(ομαι|άμαι)$/.test(w.l || ''), ger: w => /(οντας|ώντας)$/i.test(w.t || ''),
  cnd: w => /^(αν|θα|να)\s?\+/.test(w.g || '') && /αν|θα/.test(w.g || ''), cmp: w => /сравн|πιο/.test(w.g || ''), prn: w => /притяж|слабая форма: (мой|твой|наш|ваш|его|её|их)/.test(w.g || ''),
  nep: w => NEPL().has(w.l),
};
const YF_C = {};
function frYours(id) {
  const f = YF[id]; if (!f) return [];
  if (YF_C[id]) return YF_C[id];
  const out = [], seen = new Set();
  langAll('el').forEach(m => {
    const R = osvOf(stateOf(m));
    (m.phrases || []).forEach(p => {
      if (!p.t || !p.ru || seen.has(p.t)) return;
      const w = (p.words || []).find(x => x.t && f(x)); if (!w) return; seen.add(p.t);
      const tl = R[p.id]; out.push({ t: p.t, ru: p.ru, w: w.t, ok: tl && tl.some(e => e[1] === 1) ? 'ok' : tl ? 'seen' : '' });
    });
  });
  const rank = x => x.ok === 'ok' ? 0 : x.ok === 'seen' ? 1 : 2;
  out.sort((a, b) => rank(a) - rank(b) || a.t.length - b.t.length);
  return YF_C[id] = out.slice(0, 8);
}
let SP_BACK = null;  /* вернуть вид после печати; на случай, если afterprint не пришёл, — при следующем показе главы */
function spravRender(path) {
  if (SP_BACK) SP_BACK();
  SP_PATH = path || [];
  if (SP_PATH[0] === 'skl' && /^a-/.test(SP_PATH[1] || '')) SP_PATH = ['adj', SP_PATH[1]];  /* прилагательные — своя глава (прежние ссылки skl/a-…) */
  const [ch, id] = SP_PATH, W = window, C = spAll(), L = ch ? (ch.match(/^(en|it)-/) || [0, 'el'])[1] : ['en', 'it'].includes(G.lang) ? G.lang : 'el', isEl = L === 'el', GRP = { en: SP_GROUPS_EN, it: SP_GROUPS_IT }[L] || SP_GROUPS, c = /^((en|it)-)?shp$/.test(ch || '') ? ['shp', 'Шпаргалка'] : C.find(x => x[0] === ch);
  let ttl = 'Справочник', h;
  const tile = ([k, t, sub, d]) => `<button class="card tile sp-ch" data-ch="${k}"><span class="ib"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></span><span><b>${t}</b><small>${Pravopis.esc(sub)}</small></span></button>`;
  const groups = GRP.map(([g, ks]) => [g, ks.filter(k => C.some(x => x[0] === k))]).filter(x => x[1].length);
  const shpT = isEl ? 'shp' : L + '-shp';
  if (!ch || !c) {
    const used = new Set(), shp = [shpT, 'Шпаргалка', !isEl ? 'всё «Коротко» и сводные таблицы — на нескольких листах' : 'все «Коротко» и сводные таблицы глав — на нескольких листах', 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6'];
    h = `<p class="sp-lead">${{ en: 'Английская грамматика по главам', it: 'Итальянская грамматика, уровень A1' }[L] || 'Греческая грамматика по главам'}. Раздел открывается по желанию; каждую главу можно сохранить в PDF.</p>`
      + `<div class="sp-tiles">${tile(shp)}</div>`
      + groups.map(([g, ks]) => { const T = ks.map(k => C.find(x => x[0] === k)).filter(Boolean); T.forEach(x => used.add(x[0])); return T.length ? `<div class="sp-g">${g}</div><div class="sp-tiles">${T.map(tile).join('')}</div>` : ''; }).join('')
      + `<div class="sp-tiles">${C.filter(x => !used.has(x[0]) && ((x[0].match(/^(en|it)-/) || [0, 'el'])[1]) === L).map(tile).join('')}</div>`;
  }
  else if (ch === shpT) {
    ttl = 'Шпаргалка';
    const gs = groups;
    h = Sprav.shpHtml(gs, k => C.find(x => x[0] === k)[1], k => spChapterHtml(k), L);
  }
  else {
    ttl = c[1]; h = spChapterHtml(ch, id);
    if (!id) {
      const y = Sprav.yoursHtml(frYours(ch), L), at = h.lastIndexOf('<section class="sp-sec"><h3>Скажите');
      h = Sprav.shortHtml(ch, L) + (y ? (at < 0 ? h + y : h.slice(0, at) + y + h.slice(at)) : h);
    }
  }
  if (ch && c) h = `<div class="sp-tools"><button class="sp-pdf" id="spPdf"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></svg>PDF</button></div>` + h;
  $('spTtl').textContent = ttl; $('spBody').innerHTML = h; window.scrollTo(0, 0);
}
/* «PDF» (21.12.2026): печать страницы главы — в окне печати «Сохранить как PDF» (Android, Mac, iPhone — везде). На время печати:
   светлая тема, раскрыты ответы, скрыто всё, кроме главы (стили печати — в index.html, body.sp-print) */
function spravPdf() {
  const root = document.documentElement, th = root.getAttribute('data-theme'), t0 = document.title, shut = [];
  document.querySelectorAll('#spBody details:not([open])').forEach(d => { d.open = true; shut.push(d); });
  root.setAttribute('data-theme', 'light'); document.body.classList.add('sp-print');
  document.title = 'Экмафиси — ' + $('spTtl').textContent + (SP_PATH[1] ? ' · ' + ($('spBody').querySelector('h2') || {}).textContent : '');
  const back = SP_BACK = () => { SP_BACK = null; window.removeEventListener('afterprint', back); document.body.classList.remove('sp-print'); document.title = t0;
    th == null ? root.removeAttribute('data-theme') : root.setAttribute('data-theme', th); shut.forEach(d => { d.open = false; }); };
  window.addEventListener('afterprint', back);
  setTimeout(() => window.print(), 50);
}
$('spBody').addEventListener('click', e => { if (e.target.closest('#spPdf')) spravPdf(); });
$('spBack').onclick = () => SP_PATH.length ? goBack('sprav' + (SP_PATH.length > 1 ? '/' + SP_PATH[0] : '')) : goShelf();
$('spCard').onclick = () => spravGo([]);

/* --- «Инструкция» (1.01.2027, docs/instrukciya.md; текст — app/instrukciya.js). На полке — карточкой, пока не открывали
   на этом устройстве; всегда — в настройках. Картинки — на изучаемом языке --- */
const INSK = 'ekmafisi-instrukciya';
const insVidel = () => { try { return localStorage.getItem(INSK) === '1'; } catch (e) { return true; } };
let inGl = '';
function instrGo(k) { push('instr' + (k ? '/' + k : '')); applyLoc(); }
function instrRender(k) {
  try { localStorage.setItem(INSK, '1'); } catch (e) {}
  const r = Instrukciya.html(k, G.lang || 'el'); inGl = Instrukciya.glavy.includes(k) ? k : '';
  $('inTtl').textContent = r.ttl; $('inBody').innerHTML = r.h; window.scrollTo(0, 0);
}
$('inBody').addEventListener('click', e => {
  const g = e.target.closest('[data-gl]'), a = e.target.closest('[data-adr]'), r = e.target.closest('[data-rolik]');
  if (g) instrGo(g.dataset.gl);
  else if (a) { push(a.dataset.adr); applyLoc(); }
  else if (r) r.outerHTML = `<div class="in-rolik"><iframe src="https://www.youtube-nocookie.com/embed/${r.dataset.rolik}?autoplay=1&rel=0" title="Как заниматься с Экмафиси" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
});
/* картинка не загрузилась (нет сети) — без пустой рамки */
$('inBody').addEventListener('error', e => { const f = e.target.closest && e.target.closest('.in-k'); if (f) f.remove(); }, true);
$('inBack').onclick = () => goBack(inGl ? 'instr' : 'settings');
$('insCard').onclick = $('setIns').onclick = $('setInsT').onclick = () => instrGo('');

/* --- «Неправильные глаголы» английского (9.12.2026, docs/glagoly.md; данные — tools/glagoly_en.py → en/slovar2-glagoly.json).
   Список (193, американская норма): по алфавиту, вразброс, по образцу; 🔊 — три формы голосом ElevenLabs (основные; read — reed, red, red).
   Тренировка — ввод с клавиатуры: 8 уровней по 12. Круг уровня — 12 карточек «форма» (читать · go → [went] · [gone]: вторая и
   третья, «стишком», Ваше слово 9.12; верна одна из двух — ошибка), потом 12 «во фразе» — только вторая (русская фраза целиком,
   в английской пропуск; present perfect ребёнок не проходил); ошибка — карточка вернётся через три. Глагол прошёл круг без
   ошибки — освоен (коробка 1). Своё повторение (не FSRS текстов): освоенные возвращаются через 1, 3, 7, 16, 35, 70 дней —
   «форма» (обе), потом «во фразе», с новой фразой; ошибка — снова через день. Фраза — с наименьшим числом слов, которых нет в пройденных блоках,
   из равных — давно не бывшая. Состояние — на устройстве и настройкой glagoly на сервер (как soberi) */
const GLKEY = 'ekmafisi.glagoly', GL_INT = [0, 1, 3, 7, 16, 35, 70];
let GL = Object.assign({ v: {}, u: {}, tab: 'tr', sort: 'a', lv: 0 }, read(GLKEY) || {});
const saveGL = () => { write(GLKEY, GL); setSynced('glagoly', GL); };
setSynced('glagoly', GL);
let GLD = null, glLoading = null;
function glLoad() {
  if (GLD) return Promise.resolve(GLD);
  return glLoading || (glLoading = EK.content('en/slovar2-glagoly.json', navigator.onLine).then(r => r.json()).then(d => {
    d.by = Object.fromEntries(d.verbs.map(v => [v.b, v])); return GLD = d;
  }).catch(e => { glLoading = null; throw e; }));
}
const glDay = (plus = 0) => { const d = new Date(); d.setDate(d.getDate() + plus); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const glBox = b => (GL.v[b] || [0])[0];
const glVse = () => GLD ? GLD.urovni.flat() : [];
const glOsv = () => glVse().filter(b => glBox(b) >= 1).length;
const glDue = () => glVse().filter(b => glBox(b) >= 1 && GL.v[b][1] <= glDay()).sort((a, b) => GL.v[a][1].localeCompare(GL.v[b][1]));
const glNorm = s => String(s || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[.,!?;:"«»]/g, ' ').replace(/\s+/g, ' ').trim();
function glPaintTile() {
  $('glCard').classList.toggle('hidden', !(['en', 'it'].includes(G.lang) || G.lang === 'el' && egGet().on));  /* греческие — по желанию, переключатель в настройках (1.01.2027) */
  if (G.lang === 'el') return egTile();  /* app/el-ekran.js */
  if (G.lang === 'it') return igTile();  /* итальянские — свой экран, app/it-ekran.js (1.01.2027) */
  if (G.lang !== 'en') return;
  if (!GLD) { $('glSt').textContent = '8 уровней по 12'; glLoad().then(glPaintTile, () => {}); return; }
  const n = glOsv(), d = glDue().length;
  $('glSt').textContent = n ? `освоено ${n} из ${glVse().length}${d ? ` · повторить ${d}` : ''}` : '8 уровней по 12';
  $('glSt').classList.toggle('on', !!d);
}
igNachalo(); egNachalo();
$('glCard').onclick = () => { if (G.lang === 'it') { push('itgl'); return igOpen(); } if (G.lang === 'el') { push('elgl'); return egOpen(); } push('glagoly'); glOpen(); };
let glAudio = null, glTok = 0, glKey = '', glGruzit = false;  /* один звук: последнее нажатие главное (12.12.2026) */
function glStop() {
  glTok++; glGruzit = false; glKey = '';
  if (glAudio) { glAudio.pause(); glAudio = null; }
  document.querySelectorAll('.gl-say.on').forEach(x => x.classList.remove('on'));
}
document.addEventListener('ek-zvuk', e => { if (e.detail !== 'gl') glStop(); });
async function glPlay(src, btn) {  /* src — { z: путь файла трёх форм } или { t: текст фразы } */
  const key = src.z || src.t;
  if (glKey === key && glGruzit) return;  /* то же ещё грузится — второй раз не просим */
  if (glKey === key && glAudio && !glAudio.paused) { glAudio.currentTime = 0; return; }  /* то же звучит — с начала */
  glStop();
  document.dispatchEvent(new CustomEvent('ek-zvuk', { detail: 'gl' }));
  if (window.speechSynthesis) speechSynthesis.cancel();
  const tok = glTok; glKey = key; glGruzit = true;
  btn && btn.classList.add('on');
  const off = () => btn && btn.classList.remove('on');
  let b = null;
  try { b = src.z ? await Slovar.yazyk('en').fail(src.z) : await Slovar.yazyk('en').zvuk(src.t); } catch (e) { console.warn('glagoly: звук', e); }
  if (tok !== glTok) return;  /* пока грузилось, нажали другое */
  glGruzit = false;
  if (!b) { off(); glKey = ''; if (src.t) sbPhone(src.t, 'en'); return; }
  const a = glAudio = new Audio(URL.createObjectURL(b));
  a.preservesPitch = a.webkitPreservesPitch = true;
  if (src.t) a.defaultPlaybackRate = a.playbackRate = G.rate;
  a.onended = a.onerror = () => { if (glAudio === a) glAudio = null; off(); };
  a.play().catch(off);
}
const glSayBtn = (src, lbl) => `<button class="slv-exsay gl-say" ${src.z ? `data-glz="${esc(src.z)}"` : `data-glt="${esc(src.t)}"`} aria-label="${lbl}">${Slovar.yazyk('en').SPK}</button>`;
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-glz], [data-glt]'); if (!b) return;
  e.stopPropagation(); glPlay(b.dataset.glz ? { z: b.dataset.glz } : { t: b.dataset.glt }, b);
});
async function glOpen() {
  show('glagoly'); G.mode = 'glagoly'; saveG();
  glRender();
  if (!GLD) { $('glSum').textContent = 'Загружаю глаголы…'; try { await glLoad(); } catch (e) { $('glSum').textContent = navigator.onLine ? 'Не вышло загрузить глаголы — попробуйте позже.' : 'Глаголы ещё не загружались на это устройство — откройте один раз со связью.'; return; } if (shown('glagoly')) glRender(); }
}
function glRender() {
  document.querySelectorAll('#glTabs button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.t === GL.tab); b.onclick = () => { GL.tab = b.dataset.t; saveGL(); glRender(); }; });
  $('glTr').classList.toggle('hidden', GL.tab !== 'tr'); $('glSp').classList.toggle('hidden', GL.tab !== 'sp');
  if (!GLD) return;
  if (GL.tab === 'sp') return glList();
  const n = glOsv(), d = glDue(), U = GLD.urovni;
  $('glSum').textContent = `Освоено ${n} из ${glVse().length}`;
  $('glPovt').classList.toggle('hidden', !d.length);
  $('glPovt').textContent = `Повторить · ${Math.min(d.length, 12)}${d.length > 12 ? ' из ' + d.length : ''}`;
  $('glPovt').onclick = () => { push('glgo'); glGo('p'); };
  const cur = Math.min(GL.lv, U.length - 1);
  $('glLv').innerHTML = U.map((vs, i) => { const k = vs.filter(b => glBox(b) >= 1).length;
    return `<button data-i="${i}" aria-pressed="${i === cur}" class="${k === vs.length ? 'gl-done' : ''}"><b>${i + 1}</b><span>${k === vs.length ? 'Пройден' : k ? `Освоено ${k} из ${vs.length}` : 'Уровень ' + (i + 1)}</span><span class="n">${k && k < vs.length ? `${k}/${vs.length}` : ''}</span><span class="ex" lang="en">${vs.map(esc).join(', ')}</span></button>`; }).join('');
  document.querySelectorAll('#glLv button').forEach(b => b.onclick = () => { GL.lv = +b.dataset.i; saveGL(); push('glgo'); glGo(+b.dataset.i); });
}
function glList() {
  document.querySelectorAll('#glSort button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.s === GL.sort); b.onclick = () => { GL.sort = b.dataset.s; saveGL(); glList(); }; });
  const row = v => `<div class="gl-row${glBox(v.b) >= 1 ? ' ok' : ''}"><span class="gl-f"><b>${esc(v.b)}</b> <i>·</i> ${v.p.map(esc).join('/')} <i>·</i> ${v.pp.map(esc).join('/')}</span>${v.z ? glSayBtn({ z: v.z }, 'Произнести формы') : '<span></span>'}<span class="gl-r" lang="ru">${esc(v.ru)}</span></div>`;
  const V = GLD.verbs;
  if (GL.sort === 'g') $('glList').innerHTML = GLD.obrazcy.map(o => { const vs = V.filter(v => v.g === o.g); return vs.length ? `<h3 lang="ru">${esc(o.t)}<span lang="en">${esc(o.e)}</span></h3>` + vs.map(row).join('') : ''; }).join('');
  else $('glList').innerHTML = (GL.sort === 'r' ? shuffle(V) : V).map(row).join('');
}
/* --- круг --- */
let gk = null;
function glKnown() {  /* леммы пройденных блоков (встречались в занятиях) и освоенные — для отбора фраз */
  try { const w = wordStats('en'); return new Set([...w.seen, ...w.ok].map(x => String(x).toLowerCase())); } catch (e) { return new Set(); }
}
function glFraza(b) {
  const F = (GLD.frazy[b] || []); if (!F.length) return null;
  const u = GL.u[b] || [], miss = f => f.l.filter(l => !gk.known.has(l) && !GLD.by[l]).length;
  const best = F.map((f, i) => ({ i, m: gk.known.size ? miss(f) : 0, r: u.includes(i) ? u.indexOf(i) + 1 : 0 }))
    .sort((a, c) => a.m - c.m || a.r - c.r || Math.random() - .5)[0];
  GL.u[b] = [...u.filter(i => i !== best.i), best.i].slice(-Math.max(1, F.length - 1));
  return best.i;
}
async function glGo(mode) {  /* mode — номер уровня или 'p' (повторение) */
  show('glgo'); G.mode = 'glagoly'; saveG();
  if (!GLD) try { await glLoad(); } catch (e) { return goBack('glagoly'); }
  const vs = mode === 'p' ? glDue().slice(0, 12) : GLD.urovni[mode];
  if (!vs || !vs.length) return goBack('glagoly');
  gk = { mode, vs, known: glKnown(), q: [], i: 0, bad: new Set(), done: 0, tot: 0 };
  gk.q.push(...shuffle(vs).map(b => ({ k: 'f', b })));  /* «форма» — и в повторении: третья форма иначе не повторялась бы */
  gk.q.push(...shuffle(vs).map(b => ({ k: 'p', b, f: glFraza(b) })));
  gk.tot = gk.q.length; saveGL();
  $('glTtl').textContent = mode === 'p' ? 'Повторение' : `Уровень ${mode + 1}`;
  $('glEnd').classList.add('hidden'); $('glBox').classList.remove('hidden');
  glCard();
}
function glCard() {
  phNew();
  const c = gk.q[gk.i]; if (!c) return glFinish();
  const v = GLD.by[c.b], F = c.k === 'p' && c.f !== null && c.f !== undefined ? GLD.frazy[c.b][c.f] : null;
  c.res = null;
  $('glCnt').textContent = `${Math.min(gk.done + 1, gk.tot)} / ${gk.tot}`;
  const inp = (id, lbl, ph, key) => `<input class="gl-in" id="${id}" type="text" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="${key}"${ph ? ` placeholder="${ph}"` : ''} aria-label="${lbl} глагола ${esc(v.b)}">`;
  $('glEn').classList.toggle('gl-3f', !F);
  if (F) { $('glRu').textContent = F.ru; $('glEn').innerHTML = `${esc(F.en.slice(0, F.a))}${inp('glIn', 'Вторая форма', '', 'done')}${esc(F.en.slice(F.a + F.f.length))} <span class="gl-hint">(${esc(v.b)})</span>`; }
  else { $('glRu').textContent = v.ru; $('glEn').innerHTML = `<span class="gl-b">${esc(v.b)}</span><span class="gl-pair">${inp('glIn', 'Вторая форма', '2-я форма', 'next')}<i>·</i>${inp('glIn2', 'Третья форма', '3-я форма', 'done')}</span>`; }
  $('glRes').classList.add('hidden'); $('glRes').innerHTML = '';
  $('glCheck').classList.remove('hidden'); $('glOn').classList.add('hidden');
  const el = $('glIn'), el2 = $('glIn2');
  /* Enter в первом поле «формы» — ко второму (если в первом не набраны обе формы через пробел), во втором — сверить */
  el.onkeydown = e => { if (e.key !== 'Enter' || e.ctrlKey || e.metaKey) return; e.preventDefault();
    if (el2 && !el2.value.trim() && glNorm(el.value).split(' ').length < 2) el2.focus(); else glCheck(); };
  if (el2) el2.onkeydown = e => { if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); glCheck(); } };
  afterShow(() => el.focus({ preventScroll: true }));
}
function glCheck() {
  const c = gk.q[gk.i]; if (!c || c.res) return;
  const v = GLD.by[c.b], F = c.k === 'p' && c.f !== null && c.f !== undefined ? GLD.frazy[c.b][c.f] : null;
  const raw = $('glIn').value, raw2 = $('glIn2') ? $('glIn2').value : '';
  let a = glNorm(raw), a2 = glNorm(raw2);
  if (!F && a && !a2) {  /* обе формы набраны в первом поле: «went gone», «went - gone», «go went gone» */
    const t = glNorm(raw.replace(/[–—-]/g, ' ')).split(' ');
    if (t[0] === glNorm(v.b) && (t.length > 2 || !v.p.some(x => glNorm(x) === t[0]))) t.shift();  /* read read read — основа и форма совпадают */
    if (t.length > 1) { a2 = t.pop(); a = t.join(' '); }
  }
  if (!a) return $('glIn').focus();
  if (!F && !a2) return $('glIn2').focus();
  const ok = F ? [F.f, ...(v.b === 'be' ? [] : v.p)] : [...v.p, v.p.join('/'), v.p.join(' ')];
  const ok1 = ok.some(x => glNorm(x) === a), ok2 = F ? true : [...v.pp, v.pp.join('/'), v.pp.join(' ')].some(x => glNorm(x) === a2);
  const good = ok1 && ok2;  /* «форма»: верна одна из двух — ошибка (стишок учится целиком), какая — видно по цвету */
  c.res = good ? 'g' : 'r';
  if (good) slGlagol('en', c.b);
  if (!good) { gk.bad.add(c.b); gk.q.splice(Math.min(gk.i + 4, gk.q.length), 0, { k: c.k, b: c.b, f: c.f }); gk.tot++; }
  const need = F ? F.f : `${v.p.join('/')} · ${v.pp.join('/')}`;
  const tri = `${esc(v.b)} · ${v.p.map(esc).join('/')} · ${v.pp.map(esc).join('/')}`;
  if (F) $('glEn').innerHTML = `${esc(F.en.slice(0, F.a))}<span class="gl-ans ${c.res}">${esc(F.en.slice(F.a, F.a + F.f.length))}</span>${esc(F.en.slice(F.a + F.f.length))}${glSayBtn({ t: F.en }, 'Слушать фразу')}`;
  else $('glEn').innerHTML = `<span class="gl-b">${esc(v.b)}</span><span class="gl-pair"><span class="gl-ans ${ok1 ? 'g' : 'r'}">${v.p.map(esc).join('/')}</span><i>·</i><span class="gl-ans ${ok2 ? 'g' : 'r'}">${v.pp.map(esc).join('/')}</span></span>`;
  const you = F ? raw.trim() : `${raw.trim()}${raw2.trim() ? ' · ' + raw2.trim() : ''}`;
  $('glRes').innerHTML = (good ? '<span class="grade g">Верно</span>' : `<span class="grade r">Нужно: ${esc(need)}</span><span class="gl-you" lang="en">${esc(you)}</span>`)
    + `<span class="gl-tri" lang="en">${tri}</span>${v.z ? glSayBtn({ z: v.z }, 'Произнести формы') : ''}`;
  $('glRes').classList.remove('hidden');
  $('glCheck').classList.add('hidden'); $('glOn').classList.remove('hidden');
  afterShow(() => $('glOn').focus({ preventScroll: true }));
  /* звук: «форма» — три формы (ElevenLabs), «во фразе» — фраза */
  const btn = F ? $('glEn').querySelector('.gl-say') : $('glRes').querySelector('.gl-say');
  if (F) glPlay({ t: F.en }, btn); else if (v.z) glPlay({ z: v.z }, btn);
}
$('glCheck').onclick = glCheck;
$('glOn').onclick = () => { projti('en'); gk.i++; gk.done++; glCard(); };
$('glOn').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('glOn').click(); } };
function glFinish() {
  const d1 = glDay(1), p = gk.mode === 'p';
  let clean = 0;
  gk.vs.forEach(b => {
    const box = glBox(b), ok = !gk.bad.has(b);
    if (ok) clean++;
    if (p) GL.v[b] = ok ? [Math.min(box + 1, GL_INT.length - 1), glDay(GL_INT[Math.min(box + 1, GL_INT.length - 1)])] : [1, d1];
    else if (ok && box === 0) GL.v[b] = [1, d1];
    else if (!ok && box >= 1) GL.v[b] = [1, d1];
  });
  saveGL();
  $('glBox').classList.add('hidden'); $('glEnd').classList.remove('hidden');
  $('glCnt').textContent = '';
  const U = GLD.urovni, lvDone = !p && U[gk.mode].every(b => glBox(b) >= 1);
  $('glEndTxt').textContent = p ? `Повторено ${gk.vs.length}: без ошибки — ${clean}.${gk.bad.size ? ' С ошибкой вернутся завтра.' : ''}`
    : lvDone ? `Уровень ${gk.mode + 1} пройден: все 12 глаголов без ошибки.` : `Без ошибки — ${clean} из 12. Освоено на уровне ${U[gk.mode].filter(b => glBox(b) >= 1).length} из 12 — ещё круг, и уровень будет пройден.`;
  const nx = !p && gk.mode + 1 < U.length;
  $('glNext').classList.toggle('hidden', !nx);
  $('glRe').classList.toggle('hidden', p);
  $('glExit').onclick = () => goBack('glagoly');
  $('glRe').onclick = () => glGo(gk.mode);
  $('glNext').onclick = () => { GL.lv = gk.mode + 1; saveGL(); glGo(gk.mode + 1); };
  afterShow(() => (nx && lvDone ? $('glNext') : !p ? $('glRe') : $('glExit')).focus({ preventScroll: true }));
}

/* --- краткая таблица слова (Slovar.kratko, Ваш ответ 26.11.2026): <div class="kr" data-kr="лемма" [data-head="заголовок"]
   [data-alt="что показать, если таблицы нет"]> заполняется сам, как только появился в странице — в карточке слова текстов,
   в окне слова экрана «Слова», в подсказке «На слух». Таблицы — части по слову (≈ 0,5 МБ), без всего словаря --- */
function krFill(el) {
  el.dataset.krd = '1';
  const alt = () => { if (el.dataset.alt) el.innerHTML = `<span class="${el.dataset.head ? '' : 'el muted'}">${esc(el.dataset.alt)}${el.dataset.head ? '' : fsayHtml(el.dataset.alt, 'el')}</span>`; };
  Slovar.kratko(el.dataset.kr).then(h => {
    if (!h) return alt();
    el.innerHTML = (el.dataset.head ? `<span class="lem" lang="el">${esc(el.dataset.head)}</span>` : '') + h;
    krFit(el);
  }, alt);
}
/* таблица шире своего места (крупный шрифт, прилагательное в три рода) — не вбок, а построчно вниз (Ваше слово 27.11.2026):
   строка на столбец — «ед. м.  τελευταίος · τελευταίου · τελευταίο»; ширина вернулась — снова таблица */
function krFit(el) {
  const v = el.querySelector('.kr-v'); if (v) v.outerHTML = el._kr;
  const t = el.querySelector('table.kr'); if (!t) return;
  el._kr = t.outerHTML;
  if (t.offsetWidth <= el.clientWidth + 1) return;
  const rows = [...t.rows], cols = [...rows[0].cells].slice(1).map(c => c.textContent), out = [];
  let grp = '', lines = null;
  const flush = () => { if (lines) cols.forEach((c, j) => out.push(`<p><b lang="ru">${esc([grp, c].filter(Boolean).join(' '))}</b> ${lines[j].map(esc).join(' · ')}</p>`)); lines = null; };
  rows.slice(1).forEach(r => {
    if (r.cells.length - 1 !== cols.length) return;
    const g = r.cells[0].querySelector('span');
    if (g || !lines) { flush(); grp = g ? g.textContent : grp; lines = cols.map(() => []); }
    [...r.cells].slice(1).forEach((c, j) => lines[j].push(c.textContent));
  });
  flush();
  t.outerHTML = `<div class="kr-v" lang="el">${out.join('')}</div>`;
}
addEventListener('resize', () => document.querySelectorAll('[data-krd]').forEach(krFit));
new MutationObserver(() => {
  document.querySelectorAll('[data-kr]:not([data-krd])').forEach(krFill);
  document.querySelectorAll('[data-ensl]:not([data-ensld])').forEach(enFill);
  document.querySelectorAll('[data-enet]:not([data-enetd])').forEach(enEtFill);
}).observe(document.body, { childList: true, subtree: true });
/* --- английское слово (27.11.2026): <div data-ensl="лемма" data-ru="0|1" data-f3="0|1"> — статья своего словаря
   (Slovar.yazyk('en').statya), если есть: значения (когда в lexicon текста перевода нет, data-ru="0"), транскрипция, три формы
   неправильного глагола (когда их нет в lexicon, data-f3="0") и «Значения» — вся статья. Статьи или словаря нет — пусто:
   карточка как была, из lexicon. Словарь открывается при первом слове (≈ 1–3 МБ на 5 000 статей), дальше из кэша */
const enSlHtml = (l, L, lang = (M && M.lang) || G.lang || 'en') => `<div class="ensl" data-ensl="${esc(l)}" data-yaz="${esc(lang)}" data-ru="${L && L.ru ? 1 : 0}" data-f3="${L && L.forms ? 1 : 0}"></div>`;
/* «Происхождение ›» английского слова (23.12.2026): <div data-enet="лемма"> — строка с выжимкой, как у греческого; файл статей
   (≈ 1,1 МБ) качается при первой такой карточке, не при запуске. Статьи нет, нет сети — пусто */
const enEtHtml = l => { const S = Slovar.yazyk('en'), e = S.etimSync(l); return e ? S.etimRow(l, e) : e === null ? '' : `<div class="ensl" data-enet="${esc(l)}"></div>`; };
function enEtFill(el) {
  el.dataset.enetd = '1';
  const S = Slovar.yazyk('en'), l = el.dataset.enet;
  S.etim(l).then(e => { if (el.isConnected) el.innerHTML = S.etimRow(l, e); }, () => {});
}
function enFill(el) {
  el.dataset.ensld = '1';
  const yaz = el.dataset.yaz || 'en';
  Slovar.yazyk(yaz).statya(el.dataset.ensl).then(s => {
    if (!s || !el.isConnected) return;
    const h = [];
    if (el.dataset.ru === '0' && s.z.length) h.push(`<div>${esc(cap(s.z.slice(0, 3).map(z => z.ru).join('; ')))}</div>`);
    if (s.i) h.push(`<div class="small muted" lang="${esc(yaz)}">${esc(s.i)}</div>`);
    if (s.f3 && el.dataset.f3 === '0') h.push(`<div class="el">${esc(s.f3.join(' · '))}${fsayHtml(s.f3.join(' · '), yaz)}</div>`);
    /* слово в заголовке карточки — вся статья словаря окном поверх, как у греческого (28.11.2026); в окне «Слово»
       заголовка-кнопки нет — ссылкой «Значения» */
    const hw = el.parentElement.querySelector('.gl-w');
    if (hw) hw.outerHTML = `<button class="gl-w el" lang="${esc(yaz)}" data-slv="${esc(s.l)}" data-lang="${esc(yaz)}">${hw.innerHTML}</button>`;
    else if (!el.parentElement.querySelector(`[data-senses="${CSS.escape(el.dataset.ensl)}"]`)) h.push(`<div class="gl-links"><button class="link" data-senses="${esc(s.l)}">Значения</button></div>`);
    el.innerHTML = h.join('');
  }, () => {});
}

/* --- «На слух» (Ваше задание 26.11.2026): фраза на языке → 1 с → по-русски → 1 с → снова на языке → пауза (G.nsPause, 10–120 с) → следующая.
   На экране — фраза и перевод крупно, звучащая строка подсвечена. Фразы — из копилки, выбора источника нет (1.01.2027,
   app/kopilka.js, kopNaSluh): звук — отрезок файла текста, пример словаря или уже озвученное по запросу; нет — голос телефона.
   Новой озвучки режим не заказывает. Русский — Azure ru-RU-DmitryNeural, озвучен заранее (tools/azure_golos.py russkij →
   el/slovar2-ru.json, el/zvuk-prim/ru-dmitry/); не озвучен — голос телефона ru-RU; нет и его — пауза по длине перевода.
   Порядок — вперемешку; экран не гаснет, пока звучит (Wake Lock). Прогресс и цвета не трогает.
   «Только сложные» (G.nsHard, Ваша просьба 26.11): во фразе не меньше трёх слов вне первой тысячи частотного списка
   языка (<язык>/chastoty.json, все формы; ударения не в счёт). Доля: словарь ≈ 21 %, греческие тексты ≈ 40 %, английские ≈ 27 %. */
const NS_REDKIH = 3;
const nsNorm = w => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ');
const nsChast = {};  /* язык → Set форм первой тысячи */
async function nsChastoty(lang) {
  if (!nsChast[lang]) {
    const d = await (await EK.content(lang + '/chastoty.json', navigator.onLine)).json();
    nsChast[lang] = new Set(d.lemmas.flatMap(x => [x.lemma, ...(x.forms || [])]).map(nsNorm));
  }
  return nsChast[lang];
}
const nsRedkih = (t, S) => (t.match(/\p{L}+/gu) || []).filter(w => !S.has(nsNorm(w))).length;
const NS = { list: null, src: null, k: 0, tok: 0, on: false, a: new Audio(), wake: null, ru: undefined, urls: new Map() };
NS.a.preload = 'auto';
/* паузы: после фразы 1 с, после перевода 1 с, после повтора — настройкой 10–120 с, шаг 10 (G.nsPause; Ваше слово 26.11.2026:
   «если повторяешь по несколько раз — нужно много времени») */
const nsPause = () => Math.min(120, Math.max(10, +G.nsPause || 10));
const NS_RATES = [1, 0.9, 0.8];  /* скорость речи на языке (G.nsRate); перевод — всегда 1,0 */
const nsRate = () => NS_RATES.includes(+G.nsRate) ? +G.nsRate : 1;
const nsSleep = (ms, tok) => new Promise((ok, no) => setTimeout(() => tok === NS.tok ? ok() : no('stop'), ms));
const nsShuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const nsZvKey = p => new URL('slovar/' + p, location.origin + '/').href;  /* кэш звука словаря — общий с экраном «Словарь» (slovar.js) */
async function nsRuIndex() {  /* указатель русской озвучки; нет файла или сети — undefined → null, голос телефона */
  if (NS.ru === undefined) NS.ru = await EK.content('el/slovar2-ru.json', navigator.onLine).then(r => r.ok ? r.json() : null).catch(() => null);
  return NS.ru;
}
async function nsList() {  /* копилка целиком или только сложные фразы */
  nsRuIndex();
  const lang = G.lang || 'el';
  let S = null;
  if (G.nsHard) try { S = await nsChastoty(lang); } catch (e) { console.warn('на слух: частоты', e); }  /* без частотного списка — все */
  return kopNaSluh(lang, S);
}
async function nsBlob(x) {  /* звук фразы: файл примера словаря или файл текста целиком (отрезок — в nsSay) */
  if (x.m) {
    if (!blobs[x.m.id]) blobs[x.m.id] = URL.createObjectURL(await (await EK.content(x.m.audio.file)).blob());
    return blobs[x.m.id];
  }
  if (NS.urls.has(x.z)) return NS.urls.get(x.z);
  /* пример, переозвученный Crhysa на месте Athina, — свой ключ кэша (Slovar.klyuch): прежний звук под тем же именем мог остаться */
  const S = window.Slovar && Slovar.yazyk && x.z.startsWith('el/') ? Slovar.yazyk('el') : null;
  const c = await caches.open('ekmafisi-slovar-zvuk-v1'), k = S && S.klyuch ? await S.klyuch(x.z) : nsZvKey(x.z);
  let r = await c.match(k);
  if (!r) { r = await EK.remote(x.z); if (!r.ok) throw new Error(r.status); await c.put(k, r.clone()); }
  const url = URL.createObjectURL(await r.blob());
  NS.urls.set(x.z, url);
  if (NS.urls.size > 12) { const [z0, u0] = NS.urls.entries().next().value; NS.urls.delete(z0); URL.revokeObjectURL(u0); }  /* держим последние — память телефона */
  return url;
}
async function nsBez(x, tok) {  /* фраза без своего файла: озвученное раньше (кэш, хранилище) или голос телефона; нет ни того ни другого — дальше */
  const lang = G.lang || 'el', k = lang + '|' + x.f;
  let url = NS.urls.get(k);
  if (!url) { const S = Slovar.yazyk(lang), z = lang === 'it' && itZvuk(x.f), b = await (z ? S.fail(z) : S.zvukEst(x.f, x.slovo)).catch(() => null);
    if (b) NS.urls.set(k, url = URL.createObjectURL(b)); }
  if (tok !== NS.tok) throw 'stop';
  if (url) return nsSay({ url }, tok);
  if (!voiceOf(lang)) throw 'nema';
  return nsPhone(x.f, lang, nsRate(), tok);
}
function nsSay(x, tok) {  /* фраза на языке: целый файл примера или отрезок файла текста [at, at + длительность] */
  if (x.bez) return nsBez(x, tok);
  if (!x.url && !x.ru0) return nsSay({ ...x, ru0: 1 }, tok).catch(e => {  /* запись не скачалась (нет сети) — голос телефона, нет и его — следующая фраза */
    if (e === 'stop' || tok !== NS.tok) throw 'stop';
    console.warn('на слух: звук', e); if (!voiceOf(G.lang || 'el')) throw 'nema';
    return nsPhone(x.f, G.lang || 'el', nsRate(), tok);
  });
  return (x.url ? Promise.resolve(x.url) : nsBlob(x)).then(url => new Promise((ok, no) => {
    if (tok !== NS.tok) return no('stop');
    const a = NS.a, rate = x.rate || nsRate();
    if (a.src !== url) a.src = url;
    a.defaultPlaybackRate = a.playbackRate = rate; a.preservesPitch = a.webkitPreservesPitch = true;
    const end = x.p ? x.p.at + (x.p.end - x.p.start) : null;
    let t = 0;
    const fin = () => { clearTimeout(t); a.onended = a.ontimeupdate = null; a.pause(); tok === NS.tok ? ok() : no('stop'); };
    a.onended = fin;
    if (end !== null) a.ontimeupdate = () => { if (a.currentTime >= end) fin(); };
    const go = () => {
      const pr = a.play(); if (pr && pr.catch) pr.catch(() => fin());
      /* запас: timeupdate редок (≈ 4 раза в секунду), rAF спит на погасшем экране */
      if (end !== null) t = setTimeout(fin, ((end - x.p.at) / rate) * 1000 + 300);
    };
    if (x.p) { const seek = () => { a.currentTime = x.p.at; go(); }; a.readyState >= 1 ? seek() : a.addEventListener('loadedmetadata', seek, { once: true }); }
    else { a.currentTime = 0; go(); }
  }));
}
const ruVoice = () => (window.speechSynthesis ? speechSynthesis.getVoices() : []).find(v => /^ru(-|_|$)/i.test(v.lang));
async function nsRu(text, tok) {
  const ri = await nsRuIndex(), z = ri && ri.i[text.split(/\s+/).join(' ').trim()];
  if (tok !== NS.tok) throw 'stop';
  if (z) {
    try { return await nsSay({ z: `el/zvuk-prim/${z.includes('/') ? z : ri.g + '/' + z}.mp4`, rate: 1, ru0: 1 }, tok); }  /* «папка/sha8» — свой голос поверх Dmitry (ru-brian, tools/eleven_rolik.py) */
    catch (e) { if (e === 'stop') throw e; console.warn('на слух: русский', e); }  /* не скачался — голосом телефона */
  }
  return nsRuPhone(text, tok);
}
const nsRuPhone = (text, tok) => nsPhone(text, 'ru', 1, tok);
function nsPhone(text, lang, rate, tok) {  /* голосом телефона; onend в Chrome на Android бывает не приходит — страховка по длине */
  return new Promise((ok, no) => {
    const fin = () => { clearTimeout(t); tok === NS.tok ? ok() : no('stop'); };
    const v = voiceOf(lang), est = 600 + text.length * 75 / rate;
    let t = setTimeout(fin, v ? est * 2 + 2000 : est);
    if (!v) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = rate;
    u.onend = u.onerror = fin;
    speechSynthesis.speak(u);
  });
}
/* фраза — словами: у фраз текстов слово знает свою лемму (words), у фраз словаря — только форму: статья ищется по форме,
   как в поиске «Словаря». Словарь — греческий; у английского слова не нажимаются */
const NS_GRW = /[\u0370-\u03ff\u1f00-\u1fff]+/g, NS_ENW = /[A-Za-z]+(?:['’][A-Za-z]+)*/g, NS_ITW = /[A-Za-zÀ-ÿ]+/g;  /* итальянский: артикль с апострофом — своё слово (l'amica) */
function nsFHtml(x) {
  const lang = G.lang || 'el';
  if (!SLV_YAZ.includes(lang)) return esc(x.f);
  if (lang !== 'el') {  /* английский (28.11.2026): слово фразы текста — его лемма из words; фразы словаря — форма, статья по поиску */
    const RW = lang === 'it' ? NS_ITW : NS_ENW, sp = (t, l) => `<span class="nsw" data-l="${esc(l)}" lang="${esc(lang)}">${esc(t)}</span>`;
    if (!x.p) return esc(x.f).replace(RW, w => sp(w, w));
    let h = '', at = 0;
    x.p.words.forEach(w => {
      const pos = x.f.indexOf(w.t, at); if (pos < 0) return;
      h += esc(x.f.slice(at, pos)) + (w.l && /[A-Za-zÀ-ÿ]/.test(w.t) ? sp(w.t, w.l) : esc(w.t));
      at = pos + w.t.length;
    });
    return h + esc(x.f.slice(at));
  }
  const sp = (t, l) => `<span class="nsw" data-l="${esc(l)}">${esc(t)}</span>`;
  if (!x.p) return esc(x.f).replace(NS_GRW, w => sp(w, w));
  let h = '', at = 0;
  x.p.words.forEach(w => {
    const pos = x.f.indexOf(w.t, at); if (pos < 0) return;
    h += esc(x.f.slice(at, pos)) + (w.l && NS_GRW.test(w.t) ? sp(w.t, w.l) : esc(w.t)); NS_GRW.lastIndex = 0;
    at = pos + w.t.length;
  });
  return h + esc(x.f.slice(at));
}
/* подсказка снизу (Ваш ответ 26.11.2026): у фразы словаря — не значение (оно и так в переводе), а склонение слова статьи —
   три падежа без звательного, у глагола — четыре формы; таблицы нет — «слово — значение», как было. У фразы текста — название */
function nsHintHtml(x) {
  if (x.lem && (G.lang || 'el') === 'el') return `<div class="kr" data-kr="${esc(x.lem)}" data-head="${esc(x.podp.split(' — ')[0])}" data-alt="${esc(x.podp)}"></div>`;
  return `<span>${esc(x.podp || '')}</span>`;
}
function nsPaint() {
  const x = NS.list && NS.list[NS.k], k = x ? NS.list.length + ':' + NS.k + ':' + x.f : '';
  if ($('nsF').dataset.k !== k) {  /* та же фраза — не перерисовывать: подсветка слова и таблица остаются */
    $('nsF').dataset.k = k;
    $('nsF').innerHTML = x ? nsFHtml(x) : ''; $('nsRu').textContent = x ? x.ru : ''; $('nsPodp').innerHTML = x ? nsHintHtml(x) : '';
  }
  $('nsF').lang = G.lang || 'el';
  $('nsPlay').innerHTML = (NS.on ? ICO_PAUSE : ICO_PLAY).replace(/40/g, '34');
  $('nsPlay').setAttribute('aria-label', NS.on ? 'Пауза' : 'Слушать');
  nsBar();
}
const nsMark = w => { $('nsF').classList.toggle('on', w === 'f'); $('nsRu').classList.toggle('on', w === 'ru'); };
async function nsWake(on) {
  try {
    if (on && !NS.wake && navigator.wakeLock) { NS.wake = await navigator.wakeLock.request('screen'); NS.wake.onrelease = () => { NS.wake = null; }; }
    if (!on && NS.wake) { await NS.wake.release(); NS.wake = null; }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && NS.on) nsWake(true); });
async function nsLoop() {
  const tok = ++NS.tok; NS.on = true; nsPaint(); nsWake(true); $('nsMsg').textContent = '';
  try {
    while (tok === NS.tok) {
      const x = NS.list[NS.k]; nsPaint();
      nsMark('f');
      try { await nsSay(x, tok); NS.nemyh = 0; slSluh(x); }
      catch (e) {  /* ни записи, ни голоса — следующая; так у всех подряд — сказать */
        if (e !== 'nema' || (NS.nemyh = (NS.nemyh || 0) + 1) >= NS.list.length) throw e;
        nsMark(''); NS.k = (NS.k + 1) % NS.list.length; continue;
      }
      nsMark(''); await nsSleep(1000, tok);
      nsMark('ru'); await nsRu(x.ru, tok); nsMark(''); await nsSleep(1000, tok);
      nsMark('f'); await nsSay(x, tok); nsMark(''); await nsSleep(nsPause() * 1000, tok);
      NS.k = (NS.k + 1) % NS.list.length;
    }
  } catch (e) {
    if (e === 'stop') return;
    console.warn('на слух:', e);
    $('nsMsg').textContent = navigator.onLine ? 'Звук не загрузился — нажмите ▶ ещё раз.' : 'Нет сети: звук этой фразы ещё не загружался.';
    nsStop();
  }
}
function nsStop() {
  NS.tok++; NS.on = false; NS.a.pause();
  if (window.speechSynthesis) speechSynthesis.cancel();
  nsWake(false); nsMark(''); if (shown('nasluh')) nsPaint();
}
async function nsNabor() {
  const tok = NS.nab = (NS.nab || 0) + 1;
  nsStop(); NS.k = 0; NS.list = null; nsPaint();
  $('nsMsg').textContent = 'Загружаю…';
  try { const l = await nsList(); if (tok !== NS.nab) return; NS.list = l; NS.ver = kopVer; }
  catch (e) { console.warn('на слух:', e); $('nsMsg').textContent = navigator.onLine ? 'Фразы не загрузились.' : 'Нет сети: фразы ещё не загружались.'; return; }
  $('nsMsg').textContent = NS.list.length ? '' : G.nsHard ? 'Сложных фраз пока нет.' : 'Фраз пока нет.';
  nsPaint();
}
function nsOpen() {
  if (!NS.list || NS.lang !== G.lang || NS.ver !== kopVer) { NS.lang = G.lang; nsNabor(); } else nsPaint();  /* kopVer — в копилке новое */
}
$('nsOpen').onclick = () => { push('nasluh'); show('nasluh'); };
$('nsPlay').onclick = () => { if (NS.on) nsStop(); else if (NS.list && NS.list.length) nsLoop(); };
function nsGo(d) {  /* следующая (+1) или предыдущая (−1) фраза; играло — играет дальше с неё */
  if (!NS.list || !NS.list.length) return;
  const was = NS.on; nsStop(); NS.k = (NS.k + d + NS.list.length) % NS.list.length; nsPaint(); if (was) nsLoop();
}
$('nsNext').onclick = () => nsGo(1);

/* нижняя строка (Ваше слово 26.11.2026): скорость · сложность · пауза — значок со значением; нажатие — окошко
   выбора над строкой, нажатие мимо — закрыть */
const NB = {
  rate: { t: 'Скорость речи на языке', v: () => nsRate().toFixed(1).replace('.', ',') + '×',
    o: () => NS_RATES.map(r => [r, r.toFixed(1).replace('.', ',')]), cur: () => nsRate(), set: v => { G.nsRate = v; } },
  hard: { t: 'Только сложные', v: () => 'сложные',
    o: () => [[false, 'обычные'], [true, 'только сложные']], cur: () => !!G.nsHard, set: v => { if (v === !!G.nsHard) return; G.nsHard = v; nsNabor(); } },
  pause: { t: 'Пауза после повтора', v: () => nsPause() + ' с' }
};
function nsBar() {
  document.querySelectorAll('.nsbar .nb').forEach(b => { b.querySelector('b').textContent = NB[b.dataset.nb].v(); });
  document.querySelector('.nsbar [data-nb="hard"]').setAttribute('aria-pressed', String(!!G.nsHard));
}
function nsPopClose() { $('nsPop').classList.add('hidden'); document.querySelectorAll('.nsbar .nb').forEach(b => b.setAttribute('aria-expanded', 'false')); }
function nsPopOpen(b) {
  const k = b.dataset.nb, d = NB[k], pop = $('nsPop'), was = b.getAttribute('aria-expanded') === 'true';
  nsPopClose(); if (was) return;
  b.setAttribute('aria-expanded', 'true');
  pop.setAttribute('aria-label', d.t);
  if (k === 'pause') {
    pop.innerHTML = `<h3>${d.t}</h3><div class="pv"><input type="range" min="10" max="120" step="10" value="${nsPause()}" aria-label="${d.t}"><b></b></div>`;
    const r = pop.querySelector('input'), out = pop.querySelector('b');
    const put = () => { G.nsPause = +r.value; out.textContent = r.value + ' с'; nsBar(); };
    r.oninput = put; r.onchange = () => { put(); saveG(); }; put();
  } else {
    pop.innerHTML = `<h3>${d.t}</h3><div class="seg" role="group">${d.o().map(([v, t], i) => `<button data-i="${i}" aria-pressed="${v === d.cur()}"${d.off && d.off(v) ? ' disabled' : ''}>${t}</button>`).join('')}</div>`;
    pop.querySelectorAll('button').forEach(x => x.onclick = () => { d.set(d.o()[+x.dataset.i][0]); saveG(); nsBar(); nsPopClose(); });
  }
  pop.classList.remove('hidden');
  const r = b.getBoundingClientRect(), w = pop.offsetWidth;
  pop.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
}
/* «сложные» — просто переключатель, без окошка (Ваше слово 27.11.2026): нажал — гора синяя, только сложные; ещё раз — все */
document.querySelectorAll('.nsbar .nb').forEach(b => b.onclick = e => {
  e.stopPropagation();
  if (b.dataset.nb !== 'hard') return nsPopOpen(b);
  nsPopClose(); NB.hard.set(!G.nsHard); saveG(); nsBar();
});
document.addEventListener('click', e => { if (!e.target.closest('#nsPop, .nsbar')) nsPopClose(); });

/* слово фразы (Ваше слово 26.11.2026): нажать — статья словаря в этом же окне (фраза уезжает вверх, перевод уходит, ниже —
   статья целиком), подержать — происхождение тем же путём; второе нажатие в любом месте фразы — назад к исходному виду.
   Каждое открытие — шаг истории (sheet { k: 'nsd' }): системное «назад» и «← к фразе» идут на шаг выше. Пока открыт словарь,
   звук стоит; вернулись — играет дальше, если играл */
const nsDictApi = yazBox($('nsDict'), lang => ({
  backLbl: 'к фразе',
  onPick: (l, m) => { push('nasluh', { k: 'nsd', l, m: m || null, lang }); nsDictApi(lang).show(l, m); },
  onSpisok: () => push('nasluh', { k: 'nsd', l: null, m: null, lang }),
  onBack: () => history.back()
}));
function nsDictOpen(l, m) {
  if (!$('nasluh').classList.contains('dict')) NS.d0 = depth();
  const lang = G.lang || 'el';
  const S = Slovar.yazyk(lang);
  if (lang !== 'el' && m === 'etym' && S.etimSync(l) === null) m = null;  /* у английского слова статьи о происхождении нет — долгое касание = статья словаря */
  if (m === 'etym' && S.etimSync(l)) S.etimZapis(l);
  push('nasluh', { k: 'nsd', l, m: m || null, lang }); nsDict(history.state.sheet);
}
function nsDictClose() {
  const n = depth() - (NS.d0 ?? depth());
  if (n > 0) history.go(-n);
  else { history.replaceState({ d: depth(), sheet: null }, '', location.href); nsDict(null); }
}
function nsDict(sh) {
  const box = $('nasluh'), on = !!sh && shown('nasluh');
  if (on) {
    if (!box.classList.contains('dict')) { NS.wasOn = NS.on; nsStop(); nsPopClose(); }
    box.classList.add('dict'); $('nsDict').classList.remove('hidden');
    nsDictApi(sh.lang).show(sh.l, sh.m);
    $('nsF').querySelectorAll('.nsw').forEach(w => w.classList.toggle('sel', w.dataset.l === sh.l));
  } else if (box.classList.contains('dict')) {
    box.classList.remove('dict'); $('nsDict').classList.add('hidden');
    $('nsF').querySelectorAll('.nsw.sel').forEach(w => w.classList.remove('sel'));
    window.scrollTo(0, 0);
    if (NS.wasOn && shown('nasluh')) { NS.wasOn = false; nsLoop(); }
  }
  NS.wasOn = on ? NS.wasOn : false;
}
/* касания фразы: долгое на слове — происхождение; сдвиг пальца вбок — свайп (влево — следующая, вправо — предыдущая) */
let nsT = null;
$('nsCard').addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  const w = !$('nasluh').classList.contains('dict') && e.target.closest('.nsw');
  if (w) w.classList.add('hold');
  nsT = { x: e.clientX, y: e.clientY, w, fired: false, swipe: false, t: w ? setTimeout(() => {
    nsT.fired = true; w.classList.remove('hold'); nsDictOpen(w.dataset.l, 'etym');
  }, 450) : 0 };
});
$('nsCard').addEventListener('pointermove', e => {
  if (!nsT || nsT.fired) return;
  if (Math.hypot(e.clientX - nsT.x, e.clientY - nsT.y) > 10) { clearTimeout(nsT.t); if (nsT.w) nsT.w.classList.remove('hold'); }
});
const nsUp = e => {
  if (!nsT) return;
  clearTimeout(nsT.t); if (nsT.w) nsT.w.classList.remove('hold');
  const dx = e.clientX - nsT.x, dy = e.clientY - nsT.y;
  if (!nsT.fired && e.type === 'pointerup' && Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy) && !$('nasluh').classList.contains('dict')) {
    nsT.swipe = true; nsGo(dx < 0 ? 1 : -1);
  }
  const t0 = nsT; setTimeout(() => { if (nsT === t0) nsT = null; }, 350);  /* ближайший click — глотаем, если это был свайп или долгое */
};
$('nsCard').addEventListener('pointerup', nsUp);
$('nsCard').addEventListener('pointercancel', nsUp);
$('nsCard').addEventListener('contextmenu', e => { if (e.target.closest('.nsw')) e.preventDefault(); });
$('nsF').addEventListener('click', e => {
  if (nsT && (nsT.fired || nsT.swipe)) { nsT = null; return; }
  if ($('nasluh').classList.contains('dict')) { nsDictClose(); return; }
  const w = e.target.closest('.nsw'); if (w) nsDictOpen(w.dataset.l, null);
});

/* --- тема: светлая · тёмная (26.11.2026 — без «как в системе»; не выбрана — пока как в системе, первое нажатие выбирает) --- */
const THEMES = { light: 'светлая', dark: 'тёмная' };
const themeNow = () => THEMES[G.theme] ? G.theme : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
function paintTheme() {
  const t = themeNow();
  document.documentElement.dataset.theme = t;
  const svg = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  $('theme').innerHTML = svg({
    light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    dark: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'
  }[t]);
  $('theme').setAttribute('aria-label', 'Тема: ' + THEMES[t]);
  /* строка состояния (Chrome, установленная PWA) — цвета фона выбранной темы, а не только системной */
  const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
  document.querySelectorAll('meta[name="theme-color"]').forEach(x => { x.content = paper; x.removeAttribute('media'); });
  if (shown('settings')) renderSettings();
}
$('theme').onclick = () => { G.theme = themeNow() === 'dark' ? 'light' : 'dark'; saveG(); paintTheme(); };
paintTheme();

/* --- подтянутое с сервера: по фразе — позднее изменение; журнал — по id; настройки — по ключу --- */
EK.onRemote = ({ progress, log, settings }) => {
  const byId = Object.fromEntries([...LIB, ...BLOK].map(m => [m.id, m]));
  const touched = {};
  const progFor = id => touched[id] || (touched[id] = byId[id] === M ? S : progOf(byId[id]));
  progress.forEach(r => {
    const m = byId[r.text_id]; if (!m || (r.cut || 1) !== (m.cut || 1)) return;
    const s = progFor(r.text_id);
    if (s.ts[r.phrase_id] && s.ts[r.phrase_id] >= r.updated_at) return;
    s.ts[r.phrase_id] = r.updated_at;
    if (r.color) s.colors[r.phrase_id] = r.color; else delete s.colors[r.phrase_id];
    if (r.written) s.written[r.phrase_id] = r.written; else delete s.written[r.phrase_id];
  });
  const elog = read(EKEY) || [], eseen = new Set(elog.map(x => x.id).filter(Boolean));
  let eadd = false, prim = false;  /* prim — источники копилки изменились: пересобрать */
  const vlog = read(VKEY) || [], vseen = new Set(vlog.map(x => x.id)), slog = read(SBLKEY) || [], sseen = new Set(slog.map(x => x.id));
  let vadd = false, sadd = false;
  log.forEach(r => {
    if (r.kind === 'etym') { if (!eseen.has(r.id)) { elog.push({ id: r.id, l: r.lemma, t: r.at.slice(0, 16), ...(r.lang && r.lang !== 'el' ? { g: r.lang } : {}) }); eadd = true; } return; }
    /* время занятий и отметки «Собери» — свои списки на устройстве (статистика, счётчик) */
    if (r.kind === 'time') { if (!vseen.has(r.id) && r.sec > 0) { vlog.push({ id: r.id, t: r.at.slice(0, 16), lang: r.lang || 'el', m: r.mode, x: r.text_id || null, s: r.sec }); vadd = true; } return; }
    if (r.kind === 'mark' && r.text_id === 'soberi') {
      const lem = r.lemma ? r.lemma.split('|') : null;
      if (!sseen.has(r.id)) { slog.push(Object.assign({ id: r.id, l: r.lang || 'el', p: r.phrase_id, c: r.color, m: r.mode, t: r.at.slice(0, 16) }, lem ? { lem } : {})); sadd = true; }
      else if (lem) { const x = slog.find(y => y.id === r.id); if (x && !x.lem) { x.lem = lem; sadd = true; } }
      return;
    }
    const m = byId[r.text_id]; if (!m) return;
    const s = progFor(r.text_id);
    if (r.kind === 'reset') {  /* сброс на другом устройстве: всё, что раньше него, — вон */
      if (!s.resetAt || s.resetAt < r.at) {
        s.resetAt = r.at; s.log = s.log.filter(x => (x.t || '') >= r.at.slice(0, 16));
        Object.keys(s.ts).forEach(pid => { if (s.ts[pid] < r.at) { delete s.colors[pid]; delete s.written[pid]; } });
      }
      return;
    }
    if (r.kind !== 'mark' || (s.resetAt && r.at < s.resetAt) || s.log.some(x => x.id === r.id)) return;
    s.log.push({ id: r.id, p: r.phrase_id, c: r.color, m: r.mode, t: r.at.slice(0, 16) });
  });
  slPrinyat(progress, log); slSkoro();
  if (eadd) { elog.sort((a, b) => a.t.localeCompare(b.t)); write(EKEY, elog); }
  if (vadd) { vlog.sort((a, b) => a.t.localeCompare(b.t)); write(VKEY, vlog); tdBase = null; }
  if (sadd) { slog.sort((a, b) => a.t.localeCompare(b.t)); write(SBLKEY, slog); sbLemLoad(); prim = true; }
  const T = read(TKEY) || {};
  Object.keys(settings).forEach(k => {
    const r = settings[k]; if (!r) return;
    /* «пройдено» других устройств — всегда как на сервере (12.12.2026): ключ, пришедший старой оболочке, был помечен полученным,
       но не применён, и новая его уже не брала — Мак не видел 18 фраз «до выкладки», телефон — ничего, кроме своих */
    if (k.startsWith('projdeno.')) { if (k !== 'projdeno.' + DEV) { const A = read(PKEY) || {}; if (JSON.stringify(A[k.slice(9)]) !== JSON.stringify(r.v)) { A[k.slice(9)] = r.v; write(PKEY, A); } } T[k] = r; return; }
    if (T[k] && T[k].t >= r.t) return;
    T[k] = r;
    if (G_SYNC.includes(k)) G[k] = r.v;
    else if (k === 'flags') write(FKEY, r.v || {});
    else if (k === 'mine') write(MINEKEY, r.v || {});  /* принятые «Моё верно» «Проверки» (10.12.2026) */
    else if (k === 'soberi') { SB = Object.assign(SB, r.v || {}); write(SBKEY, SB); }
    else if (k === 'tutor') { if (window.Tyutor) Tyutor.prinyat(r.v); }
    else if (k === 'glagoly') { GL = Object.assign(GL, r.v || {}); write(GLKEY, GL); }
    else if (k === 'glagoly-it') { IG = Object.assign(igGet(), r.v || {}); write(IGKEY, IG); }
    else if (k === 'glagoly-el') { EG = Object.assign(egGet(), r.v || {}); write(EGKEY, EG); glPaintTile(); if (shown('settings')) egSet(); }
    else if (k === 'izbr') { write('ekmafisi.izbr', r.v || []); prim = true; }  /* → ekmafisi.<id>.izbr, избранные слова словаря (app/slovar.js) */
    else if (k === 'izbr-en' || k === 'izbr-it') { write('ekmafisi.' + k, r.v || []); prim = true; }  /* английский словарь — свой список (27.11.2026) */
    else if (Object.values(PRIM).includes(k)) { write('ekmafisi.' + k, r.v || []); prim = true; }  /* ★ у примеров словаря (8.12.2026) */
    else if (k.startsWith('pos.') && byId[k.slice(4)]) Object.assign(progFor(k.slice(4)), r.v || {});
    else delete T[k];  /* ключ этой оболочке незнаком — не помечать полученным: новая оболочка применит его сама (12.12.2026) */
  });
  write(TKEY, T); write(SKEY, G);
  if (prim) blokPere();
  Object.keys(touched).forEach(id => { touched[id].log.sort((a, b) => a.t.localeCompare(b.t)); writeProg(byId[id], touched[id]); });
  /* перерисовать то, что видно и не мешает занятию: полку и экран текста */
  paintTheme(); paintSpeed(); paintWok(); paintDen();
  if (shown('shelf')) renderShelf();
  else if (shown('home')) renderHome();
  else if (shown('frazy')) renderFrazy();
  else if (shown('stat')) renderStat();
  if (window.Tyutor) Tyutor.prishlo();
};

/* --- кто вошёл и состояние отправки --- */
const SYNC_LBL = { synced: () => 'сохранено на сервере', pending: () => 'ждёт отправки', offline: () => 'без сети — хранится здесь', error: () => 'не отправилось — повторю' };
EK.onStatus = st => { $('acctSync').textContent = EK.guest ? 'прогресс хранится только на этом устройстве' : SYNC_LBL[st] ? cap(SYNC_LBL[st]()) : ''; };
/* гость: не входил — «Войти через Google»; вошёл, но адреса нет в списке — адрес и «Выйти» */
$('acctWho').textContent = !EK.guest ? EK.email || '' : EK.email ? `${EK.email} — адреса нет в списке своих` : 'Без входа';
$('signOut').textContent = EK.guest && !EK.email ? 'Войти через Google' : 'Выйти';
$('signOut').onclick = () => {
  if (!(EK.guest && !EK.email)) return EK.signOut();
  $('signOut').disabled = true;
  EK.signIn().catch(e => { $('signOut').disabled = false; $('signInErr').textContent = 'Не вышло: ' + e.message; });
};
/* значок на айфоне не видит вход из Safari: вставить одноразовый ключ со страницы ?vhod (sync.js, 01.01.2027). Буфер не дали
   или в нём не то — поле для вставки руками */
if (EK.vhodIos && EK.guest && !EK.email) {
  const nado = async t => {
    $('vhodIn').disabled = true; $('signInErr').textContent = '';
    try { await EK.vhodKlyuch(t); } catch (e) { $('vhodIn').disabled = false; $('vhodPole').classList.remove('hidden'); $('signInErr').textContent = 'Не вышло: ' + e.message; }
  };
  $('vhodIn').classList.remove('hidden');
  $('vhodIn').onclick = async () => {
    let t; try { t = await navigator.clipboard.readText(); } catch (e) { $('vhodPole').classList.remove('hidden'); $('vhodPole').focus(); return; }
    nado(t);
  };
  $('vhodPole').oninput = () => { if (/^\s*ekmafisi-vhod:[\w-]{20,}\s*$/.test($('vhodPole').value)) nado($('vhodPole').value); };
}
/* вошёл в значке на айфоне: у других значков хранилище своё — скопировать им одноразовый ключ (sync.js, 01.01.2027) */
if (EK.vhodIos && EK.email && !EK.guest) {
  const b = $('vhodDat'), gotovo = () => { b.textContent = 'Скопировано, вставьте в другом приложении'; zapas = null; };
  let zapas = null;
  b.classList.remove('hidden');
  b.onclick = async () => {
    $('signInErr').textContent = '';
    const p = zapas ? Promise.resolve(zapas) : EK.vhodTekst();
    try {  /* Safari даёт писать в буфер только в самом нажатии: отдаём обещание, а не готовый текст */
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': p.then(t => new Blob([t], { type: 'text/plain' })) })]); gotovo();
    } catch (e) {
      try { zapas = await p; b.textContent = 'Нажмите ещё раз, чтобы скопировать'; }
      catch (e2) { $('signInErr').textContent = 'Не вышло. Проверьте связь и нажмите ещё раз.'; }
    }
  };
}
EK.onStatus(EK.status || (navigator.onLine ? '' : 'offline'));

/* --- верхняя строка: на всех экранах; прокрутка вниз — уезжает, вверх — возвращается --- */
let topY = 0;
$('top').classList.remove('hidden'); document.body.classList.add('has-top');
addEventListener('scroll', () => {
  const y = scrollY, d = y - topY;
  if (Math.abs(d) < 8 && y > 0) return;  /* дрожь пальца — не в счёт */
  $('top').classList.toggle('away', d > 0 && y > 60);
  topY = y;
}, { passive: true });
/* домик — на полку: шаги истории назад до неё (системное «назад» потом не вернёт в занятие) */
$('goHome').onclick = goShelf;

/* --- вход: ссылка прямо на текст или режим (#id, #id-skor) — достраиваем шаги назад: полка ← текст ← режим --- */
if (!history.state || history.state.d === undefined) {
  const h0 = curHash(), t = parseHash(h0);
  history.replaceState({ d: 0, sheet: null }, '', urlOf(''));
  if (t.v !== 'shelf') push(t.id !== undefined ? t.id : h0);  /* экран без текста (#check, #slovar/…, #settings) — сам он, не пустой шаг (09.12.2026) */
  if (MODES.includes(t.v)) push(t.id + '-' + t.v);
}
lastD = depth();
applyLoc(true);
if (window.Tyutor) Tyutor.start();
EK.sync();
if (EK.realtime) EK.realtime();  /* изменения с других устройств — сразу (12.12.2026) */
blokLoad();  /* копилка: из кэша сразу, с сервера — следом */
kopEkran();
kopCepochki().then(d => { if (d) blokPere(); }).catch(e => console.warn('копилка: цепочки', e));
/* слова отметок «Собери» с других устройств — из шагов цепочек: без загруженных цепочек языка они не шли в счётчик
   (29.11.2026: телефон — 203 слова английского, Мак, где занимался ребёнок, — 216) */
/* 12.12.2026: и когда цепочки загружены, но шага в них нет (новый блок выложен после запуска; Мак открыт с утра) — перечитать
   пакет из сети, не чаще раза в 10 мин на язык; найденные слова — в саму отметку, чтобы не искать снова */
let sbLemAt = {};
function sbLemLoad() {
  if (EK.guest) return;
  const L = read(SBLKEY) || [];
  /* слова отметки — без новых слов шага (gloss): дозаполненное 12.12 до этой правки их несло (Мак 138, телефон 112) — вычищается;
     пустой список — тоже ответ (все слова шага новые), такая отметка больше не ищется */
  const fill = () => { let n = 0; L.forEach(x => { const c = sbChain(x.p.slice(0, x.p.lastIndexOf(':'))); if (!c) return;
    const lm = sbLemRaw(x); if (!x.lem || lm.length !== x.lem.length) { x.lem = lm; n++; } }); if (n) write(SBLKEY, L); };
  if (Object.keys(SBSTART).length) fill();
  /* цепочки языка грузятся всегда, когда есть его отметки (без них не отсеять gloss); перечитать — когда шага нет */
  SB_YAZ.filter(l => L.some(x => (x.l || 'el') === l) && (!SBSTART[l] || (L.some(x => (x.l || 'el') === l && !x.lem) && Date.now() - (sbLemAt[l] || 0) > 600000))).forEach(l => {
    sbLemAt[l] = Date.now();
    sbLoad(l, !!SBSTART[l]).then(() => { fill(); kopSkoro(); paintWok(); if (shown('stat')) renderStat(); if (shown('settings')) renderSettings(); });
  });
}
sbLemLoad();
/* запуск без сети: чего не хватило (частотный список, пакет «Собери») — дозагрузить, когда сеть появилась или к приложению вернулись */
async function bezSeti() {
  if (!navigator.onLine || EK.guest) return;
  if (BLOK.some(b => b.phrases.length && !F2L[b.lang])) blokLoad();
  sbLemLoad();
  if ((shown('soberi') || (shown('sbgo') && !go)) && !SBSTART[sbLang()]) {
    await sbLoad();
    if (shown('soberi')) renderSteps(); else if (shown('sbgo') && !go && SBSTART[sbLang()]) sbGo(sbStep());
  }
}
addEventListener('online', bezSeti);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') bezSeti(); });
if (isAndr() && !EK.guest) EK.frazaKluchi().catch(() => {});
if (isAndr() && !EK.guest) EK.frazaKluch().then(k => { FK = k; if (shown('shelf')) renderShelf(); if (shown('settings')) renderSettings(); });
/* статьи о происхождении — в фоне: строка «Происхождение ›» в карточке слова и долгое нажатие без ожидания (≈ 1,7 МБ один раз) */
if (LIB.some(m => (m.lang || 'el') === 'el')) setTimeout(() => Slovar.etimLoad().catch(e => console.warn('этимология:', e)), 1500);  /* подтянуть с сервера то, что изменилось на других устройствах */

