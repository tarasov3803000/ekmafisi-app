/* --- Слова по отдельности (2.01.2027, docs/slova.md): зелёное — слово хоть раз употреблено верно, синее — встречалось ---
   До 2.01.2027 фраза отдавала слова в счётчик только целиком: одна ошибка — и верно написанные слова рядом не засчитывались.
   Теперь каждое слово, которое сверка первой попытки признала верным, засчитывается и во фразе с ошибкой.
   Запись — журнал «слова»: на устройстве SLKEY, на сервере строка log (kind 'slova', слова — в lemma через «|»). Только добавление;
   имя записи — отпечаток «кто · фраза · когда · что написано», поэтому два устройства, посчитав одно и то же, не задвоят.
   mode: 'verno' — употреблено верно, 'vstr' — только встретилось («На слух»).
   Файл грузится раньше app.js: наверху — только определения, app.js зовётся из функций. */
const SLKEY = 'ekmafisi.slova.log';  /* [{ id, l — язык, x — текст | 'soberi' | 'glagoly', p — фраза | глагол, t, w — [леммы], v — 1: только встретилось }] */
const SLGOT = 'ekmafisi.slova.gotovo';  /* «текст/фраза» → время разобранной сверки: прошлое второй раз не считается */
const SLNAP = 'ekmafisi.soberi.napis';  /* «Собери»: шаг → [написанное, время] — последнее, с сервера */
const SL_VES = 30;  /* «Весь текст» открыт столько секунд — фразы текста встретились */

/* форма → лемма: частотный список, а чего в нём нет — словарь (его указатель форм грузится в фоне, найденное остаётся на устройстве) */
const SLF = 'ekmafisi.slova.formy';  /* { язык: { форма: лемма или 0 } } */
let slF = null;
const slT2L = {};  /* язык → форма → лемма из разметки текстов: словарь не знает, что τις — артикль, а тексты знают */
const slTeksty = lang => slT2L[lang] || (slT2L[lang] = new Map(langTexts(lang).flatMap(m => m.phrases.flatMap(p => p.words.filter(w => w.l && !isName(m, w.l)).map(w => [nsNorm(w.t), w.l])))));
const slForma = (lang, w) => { const k = nsNorm(w), a = F2L[lang] && F2L[lang].get(k) || slTeksty(lang).get(k); if (a) return a; slF = slF || read(SLF) || {}; return (slF[lang] || {})[k] || null; };
async function slFormy(lang) {  /* слова примеров копилки, которых нет в частотном списке */
  const b = blokOf(lang); await blokF2L(lang); if (!F2L[lang]) return;
  slF = slF || read(SLF) || {}; const o = slF[lang] || (slF[lang] = {}), D = Slovar.yazyk(lang);
  const nado = [...new Set((b ? b.phrases : []).filter(slPrimer).flatMap(p => p.words.map(w => w.t)))].filter(w => !F2L[lang].has(nsNorm(w)) && !slTeksty(lang).has(nsNorm(w)) && o[nsNorm(w)] === undefined);
  if (!nado.length || !(EK.DEV || navigator.onLine || D.data)) return;
  try { await D.load(); } catch (e) { return; }
  nado.forEach(w => { const l = D.lemma(w); if (l !== undefined) o[nsNorm(w)] = l || 0; });
  write(SLF, slF);
}
const slYasno = (p, lang) => !slPrimer(p) || p.words.every(w => { const k = nsNorm(w.t); return F2L[lang] && F2L[lang].has(k) || slTeksty(lang).has(k) || slF && (slF[lang] || {})[k] !== undefined; });

/* леммы слов, которые человек написал верно. d — сверка (d.ob — слова эталона, d.ver — оценка каждого), W — разметка [{ t, l }];
   вариант с другим словом или шаг без разметки — лемма по частотному списку */
function slVerno(d, W, lang) {
  if (!d || !d.ver) return [];
  const n = t => t.normalize('NFC').toLowerCase().replace(/[’‘ʼ`]/g, "'"), zan = new Set(), out = new Set();
  let at = 0;
  d.ob.forEach((w, k) => {
    const est = j => j >= at && !zan.has(j) && n(W[j].t) === n(w);
    let j = W.findIndex((_, q) => est(q)); if (j < 0) j = W.findIndex((x, q) => !zan.has(q) && n(x.t) === n(w));
    if (j >= 0) { zan.add(j); at = j + 1; }
    if (d.ver[k]) return;
    const l = j >= 0 && W[j].l || slForma(lang, w); if (l) out.add(l);
  });
  return [...out];
}
/* слова фразы для счёта: у фразы «Собери» — и разметка, и слова шага; у примера словаря — только узнанные леммы */
/* «Собери» по-итальянски идёт без разметки, у примера словаря слова — формами: леммы таких — slForma */
const slPrimer = p => !!p.lem && !(p.sb && (p.sb.it.words || []).length);
const slRazm = (p, lang) => slPrimer(p) ? p.words.map(w => ({ t: w.t, l: slForma(lang, w.t) || (p.lem.includes(w.l) ? w.l : null) })) : p.words;
const slFraza = (p, lang) => [...new Set([...(p.lem || []), ...slRazm(p, lang).map(w => w.l)])];
const slChasti = l => String(l || '').split(/\s*\+\s*/).filter(Boolean);  /* «σε + ο», «do + not» — два слова */
const slBezImen = (m, L) => [...new Set(L.flatMap(slChasti))].filter(l => !isName(m, l));

async function slDob({ lang, x, p, t, w, v }, chto) {  /* t — время сверки; chto — что написано */
  if (!w.length) return false;
  const k = [EK.uid || 'gost', lang, x, p, v ? 'v' : t ? t.slice(0, 16) : '', chto || '', w.join(',')].join('|');
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(k)))].map(b => b.toString(16).padStart(2, '0')).join('');
  const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`, L = read(SLKEY) || [];
  if (L.some(e => e.id === id)) return false;
  const at = new Date(t ? tOf({ t }) : Date.now()).toISOString();
  L.push(Object.assign({ id, l: lang, x, p, t: at.slice(0, 16), w }, v ? { v: 1 } : {})); write(SLKEY, L);
  EK.queueLog({ id, at, kind: 'slova', lang, text_id: x, phrase_id: p, mode: v ? 'vstr' : 'verno', lemma: w.join('|') });
  return true;
}
const slGotovo = (k, t) => { const G0 = read(SLGOT) || {}; G0[k] = t; write(SLGOT, G0); };

/* --- сейчас: сверка первой попытки («Обратный перевод», «Проверка») поставила не «знаю» — верные слова всё равно в счёт --- */
function slSverka(m, s, p, d, a) {
  const x = s.log.filter(e => e.p === p.id && VHOD[e.m]).pop(); if (!x) return;
  const lang = m.lang || 'el'; if (slYasno(p, lang)) slGotovo(m.id + '/' + p.id, x.t);
  if (x.c === 'g' || !a) return;  /* верную фразу целиком считает wordStats */
  slDob({ lang, x: m.id, p: p.id, t: x.t, w: slBezImen(m, slVerno(d, slRazm(p, lang), lang)) }, a).then(n => n && paintWok());
}
/* «Собери»: слова шага, написанные верно, — и при ошибке; только без опоры. Новые слова — если «Новые слова» не открывали */
function slSoberi(lang, pid, it, gloss, d, a, t, otkryval) {
  slGotovo('soberi/' + pid, t);
  const w = slBezImen({ lang }, slVerno(d, it.words || [], lang)).filter(l => !otkryval || !gloss[l]);
  return slDob({ lang, x: 'soberi', p: pid, t, w }, a).then(n => { if (n) paintWok(); return n; });
}
/* глагол тренажёра: форма написана верно — глагол употреблён; одной записи на глагол довольно */
function slGlagol(lang, b, t) { return slDob({ lang, x: 'glagoly', p: b, w: [b], ...(t ? { t } : {}) }, '').then(n => { if (n) paintWok(); return n; }); }
/* «На слух»: фраза прозвучала — её слова встретились */
function slSluh(x) {
  if (!x.m || !x.p || x.m.blok || stateOf(x.m).log.some(e => e.p === x.p.id)) return;
  slDob({ lang: x.m.lang || 'el', x: x.m.id, p: x.p.id, w: slBezImen(x.m, slFraza(x.p, x.m.lang || 'el')), v: 1 }, '').catch(() => {});
}

/* --- прошлое: в журнале слов нет, но последнее написанное по каждой фразе хранится — сверяется заново, время — той сверки ---
   Фраза вошла целиком — пересчёт не нужен. Своя отметка «не знаю» после сверки (подсмотрел) — мимо. */
function slProshFraza(m, s, p) {
  const a = s.written[p.id], k = m.id + '/' + p.id; if (!a) return null;
  const ev = s.log.filter(e => e.p === p.id && (VHOD[e.m] && e.c || e.m === 'self')), x = ev[ev.length - 1];
  if (!x || x.m === 'self' || (read(SLGOT) || {})[k] >= x.t) return null;
  const lang = m.lang || 'el', M0 = M; let d;
  if (x.c === 'g' || slYasno(p, lang)) slGotovo(k, x.t);
  if (x.c === 'g') return null;
  M = m; try { d = ckDiff(a, p); } finally { M = M0; }
  return slDob({ lang, x: m.id, p: p.id, t: x.t, w: slBezImen(m, slVerno(d, slRazm(p, lang), lang)) }, a);
}
function slProshShag(pid, L) {  /* L — отметки «Собери» */
  const nap = (read(SLNAP) || {})[pid]; if (!nap || !nap[0]) return null;
  const x = L.filter(e => e.p === pid && e.c && (e.m === 'soberi' || e.m === 'soberi-bez')).pop();
  if (!x || (read(SLGOT) || {})['soberi/' + pid] >= x.t || Math.abs(tOf(x) - Date.parse(nap[1])) > 120000) return null;  /* написанное — от другой отметки */
  const j = pid.lastIndexOf(':'), c = kopCep(pid.slice(0, j)), it = c && c.items.find(y => String(y.n) === pid.slice(j + 1));
  if (!it || !it.el) return null;  /* цепочка ещё не загружена — в другой раз */
  if (x.m === 'soberi') { slGotovo('soberi/' + pid, x.t); return null; }
  const lang = x.l || 'el', gl = { ...(c.gloss || {}) }; (x.lem || []).forEach(l => { if (l[0] === '+') delete gl[l.slice(1)]; });
  return slSoberi(lang, pid, it, gl, sbBest(nap[0], it, c.id, lang).d, nap[0], x.t, true);
}
let slIdet = false;
async function slProshloe() {
  if (slIdet) return; slIdet = true;
  try {
    for (const b of BLOK) if (b.phrases.length) await slFormy(b.lang);
    for (const m of [...LIB, ...BLOK]) {
      const s = stateOf(m), ids = Object.keys(s.written); if (!ids.length) continue;
      const lang = m.lang || 'el'; await blokF2L(lang); await nsChastoty(lang).catch(() => {});
      for (const p of m.phrases) if (s.written[p.id]) await slProshFraza(m, s, p);
    }
    const L = read(SBLKEY) || [];
    for (const l of SB_YAZ) if (L.some(x => (x.l || 'el') === l)) await blokF2L(l);
    for (const pid of Object.keys(read(SLNAP) || {})) await slProshShag(pid, L);
    /* глаголы: пройден круг без ошибки (коробка 1 и выше); время — срок следующего повторения без его промежутка */
    for (const [lang, V] of [['en', GL.v], ['it', igGet().v], ['el', egGet().v]]) for (const [b, [box, d]] of Object.entries(V || {}))
      if (box >= 1) await slGlagol(lang, b, new Date(Math.min(Date.now(), Date.parse(d + 'T12:00:00Z') - (GL_INT[box] || 1) * DAY)).toISOString());
  } catch (e) { console.warn('слова: прошлое', e); } finally { slIdet = false; }
  paintWok(); if (shown('stat')) renderStat(); if (shown('words')) renderWords();
}
let slT = 0;
const slSkoro = () => { clearTimeout(slT); slT = setTimeout(slProshloe, 2500); };

/* --- с сервера --- */
function slPrinyat(progress, log) {
  const N = read(SLNAP) || {}; let nn = false;
  progress.forEach(r => { if (r.text_id === 'soberi' && r.written && !(N[r.phrase_id] && N[r.phrase_id][1] >= r.updated_at)) { N[r.phrase_id] = [r.written, r.updated_at]; nn = true; } });
  if (nn) write(SLNAP, N);
  const nov = log.filter(r => r.kind === 'slova' && r.lemma);
  if (nov.length) {
    const by = new Map((read(SLKEY) || []).map(x => [x.id, x]));
    nov.forEach(r => by.set(r.id, Object.assign({ id: r.id, l: r.lang || 'el', x: r.text_id, p: r.phrase_id, t: r.at.slice(0, 16), w: r.lemma.split('|') }, r.mode === 'vstr' ? { v: 1 } : {})));
    write(SLKEY, [...by.values()].sort((a, b) => a.t.localeCompare(b.t)));
  }
}
/* прогресс текста сброшен — его слова до сброса не в счёт */
const slPosleSbrosa = x => { const m = LIB.find(y => y.id === x.x), r = m && stateOf(m).resetAt; return !r || x.t >= r.slice(0, 16); };
const slZapisi = lang => (read(SLKEY) || []).filter(x => x.l === lang && slPosleSbrosa(x));

/* «Встречалось»: всё, что человек видел или слышал в занятиях, — не всё, что лежит на полке. Фраза текста — если на ней занимались
   или открывали «Весь текст»; копилка — вся (фразы с блокировки, ★, свои, «Собери»); слова шагов «Собери» с новыми; статьи о происхождении */
function slVstrechi(lang) {
  const out = new Set(), vse = (m, L) => slBezImen(m, L).forEach(l => out.add(l)), ves = {};
  (read(VKEY) || []).forEach(x => { if (x.m === 'ves' && x.x) ves[x.x] = (ves[x.x] || 0) + x.s; });
  langTexts(lang).forEach(m => { const s = stateOf(m), P0 = new Set(s.log.map(x => x.p)), v = ves[m.id] >= SL_VES;
    if (v || P0.size) m.phrases.forEach(p => { if (v || P0.has(p.id)) vse(m, slFraza(p, lang)); }); });
  const b = blokOf(lang); if (b) b.phrases.forEach(p => vse(b, slFraza(p, lang)));
  (read(SBLKEY) || []).forEach(x => { if ((x.l || 'el') === lang && x.c) vse({ lang }, (x.lem || []).map(l => l.replace(/^\+/, ''))); });
  (read(EKEY) || []).forEach(x => { if ((x.g || 'el') === lang) vse({ lang }, [x.l]); });
  slZapisi(lang).forEach(x => vse({ lang }, x.w));
  Object.keys((lang === 'en' ? GL : lang === 'it' ? igGet() : egGet()).v || {}).forEach(l => out.add(l));
  return out;
}
