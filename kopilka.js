/* --- Копилка (1.01.2027, docs/kopilka.md): одна на язык; «Проверка» и «На слух» берут фразы только из неё ---
   Копилка — не отдельное хранилище, а общий взгляд на источники: прогресс каждой фразы лежит там же, где лежал, ничего не
   переносится и не сбрасывается. Фраза попадает в неё, когда человек её выбрал или прошёл, а не когда она лежит на полке:
   — блок (текст): фраза пройдена хоть раз («Повторение», «Обратный перевод», шапочка);
   — выбранные: ★ у примера словаря, «Учить» в «Переводчике», своя фраза — всё в одном списке primery[-язык];
   — ★ у слова словаря — izbr[-язык]; — «Собери»: шаг, на который человек ответил; — фразы с блокировки (доля BLOK_DOLYA).
   Новый источник: дописывать фразы в primery (kopDobavit здесь, perevod_uchit на сервере) или ещё одна функция в KOP_IST.
   Одна фраза из двух источников — одна карточка: журналы складываются (kopGruppy), отвечают на неё один раз.
   Файл грузится раньше app.js: наверху — только определения, app.js зовётся из функций. */
const PRIM = { el: 'primery', en: 'primery-en', it: 'primery-it' }, IZBR = { el: 'izbr', en: 'izbr-en', it: 'izbr-it' };
const KOP_MIN = 20;  /* «На слух»: в копилке меньше — добор фразами полки, иначе новичок слушал бы одну фразу по кругу */
/* одна и та же фраза: регистр, знаки и пробелы не в счёт; вопрос — другая фраза */
const kopN = t => { const s = String(t || '').normalize('NFC').toLowerCase().replace(/[’‘ʼ`]/g, "'").trim();
  return s.replace(/[^\p{L}\p{N}']+/gu, ' ').trim() + (/[?;]["»”)]*$/.test(s) ? '?' : ''); };
const kopSha = new Map();
async function kopId(lang, f) { const k = lang + '|' + f; if (!kopSha.has(k)) kopSha.set(k, await sha16(k)); return kopSha.get(k); }

/* перевод слова — первые значения, без пометок с «~» (в них само слово) */
const kopZn = b => { const a = String(b || '').split(/;\s*/).filter(x => x && !x.includes('~')); return (a.length ? a : [String(b || '')]).slice(0, 2).join('; '); };
const KCKEY = 'ekmafisi.kop.cepochki';  /* пройденные цепочки «Собери», которых нет ни в пакете, ни на устройстве: { id: цепочка } */
const kopCep = id => sbChain(id) || (read(SBDKEY) || []).find(c => c.id === id) || (read(KCKEY) || {})[id];
/* источники сверх истории блокировки и primery (их сводит istVse): язык → [{ f, ru, vid, … }] */
const KOP_IST = {
  slovo: lang => (read('ekmafisi.' + IZBR[lang]) || []).filter(x => x.l && x.b).map(x => {
    const f = sayArt(x.s || x.l); return { f, ru: kopZn(x.b), vid: 'slovo', lem: x.l, alt: [...new Set([x.l, x.s, f.replace(/^(?:ο|η|το|οι|τα|the|an?|il|lo|la|i|gli|le)\s+|^l'/i, '')])].filter(v => v && v !== f) }; }),
  soberi: lang => {
    const B = new Map(), flags = SB.flags || {}, cep = new Map();
    (read(SBLKEY) || []).forEach(x => {
      if ((x.l || 'el') !== lang || !x.c || !(x.m === 'soberi' || x.m === 'soberi-bez')) return;
      const j = x.p.lastIndexOf(':'), id = x.p.slice(0, j), n = x.p.slice(j + 1);
      if (!cep.has(id)) cep.set(id, kopCep(id));
      const c = cep.get(id), it = c && c.items.find(y => String(y.n) === n);
      if (!it || !it.el || (flags[id] || {})[n]) return;  /* «Неверно?» и «Пропустить» — в копилку не идут */
      const r = B.get(it.el[0]) || { f: it.el[0], ru: it.ru, vid: 'soberi', sb: { it, id }, gloss: c.gloss || {}, sbp: [], t: '' };
      if (!r.sbp.includes(x.p)) r.sbp.push(x.p);
      if (x.t >= r.t) { r.t = x.t; r.c = x.c; }
      B.set(r.f, r);
    });
    /* первыми — на чём споткнулись, дальше свежие */
    return [...B.values()].sort((a, b) => 'ryg'.indexOf(a.c) - 'ryg'.indexOf(b.c) || b.t.localeCompare(a.t));
  }
};
const sayArt = s => s.replace(/^((?:ο|η|το|οι|τα)(?:\/(?:ο|η|το|οι|τα))+)\s/, (_, a) => a.split('/')[0] + ' ');
/* фразы источников → строки блока языка: та же фраза уже есть в истории или среди ★ — дополняется, а не повторяется */
async function kopStroki(rows) {
  const out = rows.map(r => ({ ...r, vid: r.zvezda ? 'zv' : 'ist' }));
  for (const lang of Object.keys(LANGS)) {
    const by = new Map(); out.forEach(r => { if ((r.lang || 'el') === lang && (!by.has(kopN(r.f)) || r.zvezda)) by.set(kopN(r.f), r); });
    for (const [vid, get] of Object.entries(KOP_IST)) {
      let n = 0;
      for (const x of get(lang)) {
        const r = by.get(kopN(x.f));
        if (r) { Object.assign(r, { sb: r.sb || x.sb, sbp: [...(r.sbp || []), ...(x.sbp || [])], gloss: r.gloss || x.gloss, alt: r.alt || x.alt, lem: r.lem || x.lem, ord: r.ord ?? n++ }); if (r.vid === 'ist') r.vid = vid; continue; }
        const q = { ...x, id: await kopId(lang, x.f), lang, podpis: '', ist: 'kop', zv: '', zvukov: 0, pokazov: 0, ord: n++ };
        out.push(q); by.set(kopN(x.f), q);
      }
    }
  }
  return out;
}

/* копилка языка: фраза → { tx — фразы текстов с отметками, bl — фраза блока, C — карточка FSRS по общему журналу, perv — первая
   своя проверка (ответ в «Собери» — ещё не проверка) } */
function kopGruppy(lang = G.lang) {
  const R = new Map(), K = new Map(), log = [], b = blokOf(lang);
  const grp = p => { const k = kopN(TX(p)); let g = R.get(k); if (!g) R.set(k, g = { k, tx: [], bl: null, als: [], perv: 0 }); return g; };
  const svoi = (m, st, C) => st.log.forEach(x => { const k = x.p && K.get(m.id + ':' + x.p); if (k !== undefined) log.push({ ...x, p: k }); });
  const perv = (g, c) => { if (c && (!g.perv || c.first < g.perv)) g.perv = c.first; };
  langTexts(lang).forEach(m => {
    const st = stateOf(m), C = cardsOf(st); if (!st.log.length) return;
    m.phrases.forEach((p, i) => { const c = C[p.id]; if (!c) return; const g = grp(p); g.tx.push({ m, p, i, last: c.last || c.first }); g.als.push(m.id + ':' + p.id); K.set(m.id + ':' + p.id, g.k); perv(g, c); });
    svoi(m, st);
  });
  if (b) {
    const st = stateOf(b), C = cardsOf(st), sb = new Map();
    b.phrases.forEach((p, i) => {
      const g = grp(p); g.als.push(b.id + ':' + p.id); K.set(b.id + ':' + p.id, g.k); perv(g, C[p.id]);
      if (!g.bl || p.star) g.bl = { m: b, p, i, mimo: skipped(st, p.id) };
      (p.sbp || []).forEach(x => sb.set(x, g.k));
    });
    svoi(b, st);
    if (sb.size) (read(SBLKEY) || []).forEach(x => { const k = (x.l || 'el') === lang && x.c && /^soberi(-bez)?$/.test(x.m) ? sb.get(x.p) : undefined; if (k !== undefined) log.push({ p: k, c: x.c, m: x.m, t: x.t }); });
  }
  const C = cardsOf({ log });
  R.forEach(g => { g.c = C[g.k]; });
  return [...R.values()];
}

/* «Проверка» на сегодня. Пройденное, чей срок подошёл, — всё. Новое из копилки — порцией: до ZV_DEN в день (больше, если фраз
   текстов подошло больше), считая начатые сегодня, поровну из каждого источника — ни выбора, ни завала.
   Фразы с блокировки, которые человек не отмечал, — BLOK_DOLYA очереди, вперемежку */
function dueList(lang = G.lang) {
  const today = dayOf(Date.now()).getTime(), tx = [], povtor = [], nov = {}, bl = { due: [], nw: [] };
  let segodnya = 0;
  const el = (x, g) => ({ id: x.m.id, i: x.i, pid: x.p.id, due: (g.c && g.c.due) || 0, als: g.als });
  kopGruppy(lang).forEach(g => {
    const pora = g.c && g.c.due && g.c.due <= today;
    if (g.tx.length) { if (pora) tx.push(el(g.tx.reduce((a, x) => x.last > a.last ? x : a), g)); return; }
    if (g.bl.mimo) return;
    const p = g.bl.p, e = el(g.bl, g);
    if (p.vid === 'ist') { if (!g.c) bl.nw.push(e); else if (pora) bl.due.push(e); return; }
    if (g.perv) { if (g.perv >= today) segodnya++; if (pora) povtor.push(e); return; }
    if (!g.c || pora) (nov[p.vid] || (nov[p.vid] = [])).push(Object.assign(e, { ord: p.ord }));
  });
  const po = (a, b) => a.due - b.due;
  tx.sort(po); povtor.sort(po); bl.due.sort(po);
  Object.values(nov).forEach(a => a.sort((x, y) => (x.ord ?? x.i) - (y.ord ?? y.i)));
  const Q = ['zv', ...Object.keys(KOP_IST)].map(v => nov[v] || []), novye = [];
  for (let n = Math.max(0, Math.max(ZV_DEN, tx.length) - segodnya), k = 0; n > 0 && Q.some(a => a.length > k); k++) for (const a of Q) if (a[k] && n > 0) { novye.push(a[k]); n--; }
  const out = [...povtor, ...novye, ...tx], n = out.length, add = [...bl.due, ...bl.nw].slice(0, Math.ceil(n * BLOK_DOLYA)), step = n / (add.length || 1);
  add.forEach((x, j) => out.splice(Math.round(step * (j + 1)) + j, 0, x));
  return out;
}

/* «На слух»: вся копилка вперемешку; hard — оставить только сложные (Set форм первой тысячи). Мало — добор фразами полки */
function kopNaSluh(lang, hard) {
  const item = (m, p) => ({ f: TX(p), ru: p.ru, podp: TTL(m), m, p });
  const god = x => !hard || nsRedkih(x.f, hard) >= NS_REDKIH, est = new Set();
  const out = kopGruppy(lang).map(g => {
    est.add(g.k);
    if (g.tx.length) return item(g.tx[0].m, g.tx[0].p);
    const p = g.bl.p, z = p.zv, x = { f: p.t, ru: p.vid === 'slovo' ? kopZn(p.ru).split(';')[0] : p.ru, podp: p.podp, vid: p.vid };
    if (z && z.m) { const m = LIB.find(y => y.id === z.m), q = m && m.phrases.find(y => y.at === z.at); if (q) return item(m, q); }
    if (z && z.u) return Object.assign(x, { z: z.u, lem: p.podp ? p.podp.split(' — ')[0].replace(/^(?:ο|η|το|οι|τα|ο\/η)\s+/, '') : '' });
    return Object.assign(x, { bez: true, slovo: p.slovo });  /* своего файла нет: уже озвученное по запросу или голос телефона */
  }).filter(god);
  if (out.length < KOP_MIN) out.push(...nsShuffle(LIB.filter(m => m.lang === lang && !lvOff(lang).includes(m.level)).flatMap(m => m.phrases.map(p => item(m, p))).filter(x => !est.has(kopN(x.f)) && god(x))).slice(0, KOP_MIN - out.length));
  return nsShuffle(out);
}

/* список primery / izbr: на устройство и в очередь на сервер (так же пишет словарь — slovar.js, nastrSet) */
function kopZapis(key, v) {
  write('ekmafisi.' + key, v);
  const T = read(TKEY) || {}, t = now(); T[key] = { v, t }; write(TKEY, T); EK.queueSettings(key, v, t);
}
/* добавить фразу в копилку — для любого источника: 'est' — уже ждёт там, 'net' — нечего, 'da' — добавлена */
function kopDobavit({ lang = G.lang || 'el', f, ru }) {
  f = String(f || '').replace(/\s+/g, ' ').trim(); ru = String(ru || '').replace(/\s+/g, ' ').trim();
  if (!f || !ru || f.length > 300 || ru.length > 300) return 'net';
  const P0 = read('ekmafisi.' + PRIM[lang]) || [];
  if (P0.some(x => kopN(x.f) === kopN(f))) return 'est';
  kopZapis(PRIM[lang], [{ f, ru, l: '', z: '', a: '', t: now() }, ...P0]);
  blokPere(); return 'da';
}
function kopUbrat(lang, f) { kopZapis(PRIM[lang], (read('ekmafisi.' + PRIM[lang]) || []).filter(x => x.f !== f)); blokPere(); }

/* пройденные цепочки «Собери» с другого устройства: сервер в запасе отдаёт только непройденные — недостающие спросить по номеру */
let kopCepAt = 0;
async function kopCepochki() {
  if (!EK.chainsPo || EK.guest || !navigator.onLine || Date.now() - kopCepAt < 600000) return false;
  kopCepAt = Date.now();
  const nado = [...new Set((read(SBLKEY) || []).map(x => x.p.slice(0, x.p.lastIndexOf(':'))))].filter(id => /^[0-9a-f]{8}-/.test(id) && !kopCep(id));
  if (!nado.length) return false;
  const K = read(KCKEY) || {}, rows = await EK.chainsPo(nado);
  rows.forEach(r => { K[r.id] = { id: r.id, step: r.step, level: r.level, gloss: r.chain.gloss, items: r.chain.items.map(({ n, ru, el, words, blocks }) => ({ n, ru, el, words, blocks })) }; });
  nado.forEach(id => { if (!K[id]) K[id] = { id, items: [] }; });  /* убранная цепочка — больше не спрашивать */
  write(KCKEY, K); return rows.length > 0;
}

/* --- экран «Своя фраза» (#svoya): вписать и перевод; ниже — добавленные руками и из «Переводчика», каждую можно убрать --- */
function renderSvoya() {
  const lang = G.lang || 'el', L = (read('ekmafisi.' + PRIM[lang]) || []).filter(x => !x.l);
  $('svF').lang = lang; $('svF').placeholder = 'Фраза ' + LANGS[lang].say;
  $('svList').classList.toggle('hidden', !L.length);
  $('svList').innerHTML = L.map((x, i) => `<div class="fr-row sv-row"><div><div class="el" lang="${lang}">${esc(x.f)}</div><div class="ru">${esc(x.ru)}</div></div><button class="link" data-sv="${i}" aria-label="Убрать: ${esc(x.f)}">Убрать</button></div>`).join('');
  $('svList').querySelectorAll('[data-sv]').forEach(b => b.onclick = () => { kopUbrat(lang, L[+b.dataset.sv].f); $('svMsg').textContent = 'Убрано из копилки.'; renderSvoya(); });
}
function kopEkran() {  /* обработчики — после app.js */
  const go = () => { push('svoya'); show('svoya'); afterShow(() => $('svF').focus({ preventScroll: true })); };
  $('cNov').onclick = $('cNov2').onclick = go;
  $('svAdd').onclick = () => {
    const r = kopDobavit({ f: $('svF').value, ru: $('svRu').value });
    $('svMsg').textContent = r === 'da' ? 'Добавлено. Фраза придёт в «Проверку» и «На слух».' : r === 'est' ? 'Эта фраза уже в копилке.' : 'Нужны и фраза, и перевод, каждая строка до 300 знаков.';
    if (r === 'da') { $('svF').value = $('svRu').value = ''; renderSvoya(); $('svF').focus({ preventScroll: true }); }
  };
}
