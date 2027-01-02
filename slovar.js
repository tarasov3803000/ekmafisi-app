/* Словарь — общий модуль экрана «Словарь» в Экмафиси и отдельного приложения «Словарь» (slovar-app/).
   Данные: весь свой словарь из закрытого хранилища, формат 2 (tools/slovar_telefon.py, 17.11.2026):
     el/slovar2.json — версия { index, stati, gzI, gzS, tablicy… }: из кэша сразу, со связью — в фоне после открытия;
       проверяется ещё при каждом возврате в приложение и раз в три часа; новое скачивается в фоне, тихо, и вступает
       со следующего открытия слова — без перезапуска и без сообщений (решение 18.11.2026, tools/vykladka.py);
     el/slovar2-i-<отп>.bin.gz — указатель поиска, готовый (ключи по порядку байтов, номера — Uint32), и строки списка;
     el/slovar2-s-<отп>.txt.gz — статьи, по одной в строке. Это основа: качается целиком, редко;
     el/slovar2-p-<отп>.bin.gz — поправка: статьи, изменённые, новые и удалённые с основы, тем же форматом в одном файле
       (маленькая, при каждой выкладке). Номера статей поправки — после основы (D.n + j); статьи основы, которые она
       заменяет или удаляет (X), поиск пропускает; место «по частоте» — между соседями основы (O).
   Оба — один раз, распаковка DecompressionStream, распакованными в свой кэш. Открытие — только чтение байтов из кэша:
   ни JSON.parse всего словаря, ни построения указателя (было 1,5 с на телефоне); статья разбирается, когда открыта.
   Поэтому и Web Worker не понадобился: разбирать в нём нечего. Замер по шагам — Slovar.zamer (в консоли при открытии).
   Поиск: греческий без ударений и по всем формам; латиница (транслитерация); русский — по словам значений вне скобок;
   греческое русскими буквами и латиницей «на слух» — по ключу звучания заголовков (fonGr / fonRu / fonLa, 12.12.2026);
   английское и итальянское русскими буквами — как слышится и по буквам (zSearch, 2.01.2027: «пикче», «пиктуре» → picture).
   Звук слова и примера: голос Azure — озвученный заранее (el/zvuk-slov/<голос>/<a>.mp4, el/zvuk-prim/<голос>/<a>.mp4),
   иначе по запросу через функцию golos (el/zvuk-zapros/<голос>/<sha16>.mp3); всё — в кэш при первом нажатии.
   Греческий прежним голосом (Athina, Matilda, Leda) с 12.12.2026 при нажатии переозвучивается Crhysa (функция golos), пока
   цикл ElevenLabs позволяет; иначе звучит прежний (azureBlob).
   Нет сети, предел месяца или отказ — голос телефона el-GR.
   Происхождение слова: el/etim.json → el/etim-<отп>.txt.gz (tools/etim_telefon.py) — свой файл и кэш; в статье — строка
   «Происхождение ›», долгое нажатие на слово — его статья (#<лемма>/etym). Экмафиси берёт то же: etimLoad, etimHtml, etimRow.
   Хост даёт: EK.remote(путь) → fetch-ответ из хранилища; переходы — onPick(lemma), onBack() и onSpisok() (печатают поверх статьи — адрес списка новым шагом); показ — api.show(lemma | null).
   Языки (27.11.2026): window.Slovar — греческий, как было; Slovar.yazyk('en') — тот же модуль для английского: свои файлы
   en/slovar2*.json, en/etim.json, свой кэш, «Недавние», вкладка и избранное. Различия — только в нормализации поиска
   (en: без регистра, ’ и ' одно, формы → лемма из указателя, I'm → I am) и в греческой грамматике (падежи, 4 формы, θα/να —
   только el); у английского — строка трёх форм неправильного глагола (f3). Формат статьи — тот же (tools/slovar_telefon.py). */
(() => {
/* один звук на всё приложение (12.12.2026, Ваше слово: «нажимаю 2-й, 3-й раз — приходят три озвучки разом»): у обоих
   языков общий проигрыватель; новое нажатие глушит прежнее (и ожидающее ответа сервера), повторное нажатие на то же,
   пока звук грузится, не считается — второй запрос не уходит; на то же, пока звучит, — с начала. Прочие проигрыватели
   Экмафиси («Неправильные глаголы», «Собери») слушают событие ek-zvuk и умолкают. */
const ZV = { tok: 0, audio: null, btn: null, key: '', gruzit: false };
function zvStop() {
  ZV.tok++; ZV.gruzit = false; ZV.key = '';
  if (ZV.audio) { ZV.audio.pause(); ZV.audio = null; }
  if (ZV.btn) { ZV.btn.classList.remove('on'); ZV.btn = null; }
  if (window.speechSynthesis) speechSynthesis.cancel();
}
document.addEventListener('ek-zvuk', e => { if (e.detail !== 'slv') zvStop(); });
const VSE = {};  /* язык → его словарь (одна копия на страницу) */
const sozdat = LANG => {
  const EL = LANG === 'el', SFX = EL ? '' : '.' + LANG;
  const YAZ = { el: { rod: 'греческого', im: 'Греческое', po: 'по-гречески, латиницей и по-русски', golos: 'athina' },
    en: { rod: 'английского', im: 'Английское', po: 'по-английски и по-русски', golos: 'leda' },
    it: { rod: 'итальянского', im: 'Итальянское', po: 'по-итальянски и по-русски', golos: '' } }[LANG] || { rod: LANG, im: LANG, po: LANG, golos: '' };
  const CACHE = EL ? 'ekmafisi-slovar-v1' : `ekmafisi-slovar-${LANG}-v1`, ZCACHE = 'ekmafisi-slovar-zvuk-v1', PTR = LANG + '/slovar2.json', RECENT = 'ekmafisi.slovar.nedavno' + SFX;
  const VKL = 'slovar-vkladka' + SFX;  /* открытая вкладка пустого поиска: n — недавние, i — избранные */
  /* у ученика с ником — свои (2.01.2027); у владельца — прежние */
  const recent2 = () => 'ekmafisi.slovar.nedavno2' + SFX + (window.EK && EK.acct && EK.uid !== EK.acct ? '.' + EK.uid : '');  /* недавние со строкой списка { l, s, b } — видны, пока словарь открывается */
  const STATEY = 'ekmafisi.slovar.statey' + SFX;  /* число статей — для строки в настройках, и пока словарь не открыт */
  const HIST_MAX = 5000;  /* история поиска на главной — вся (27.11.2026; было 30); предел — только чтобы не упереться в память браузера (~1 МБ) */
  const SKOR = 'slovar-skorost';  /* скорость голоса 0,6–1,2 ползунком (17.11.2026: по умолчанию 0,9; 25.11.2026: ползунок), общая с Экмафиси */
  const ckey = p => new URL('slovar/' + p, location.origin + '/').href;  /* ключ кэша — один на оба приложения (один адрес github.io) */
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = n => Number(n).toLocaleString('ru-RU');
  const gr = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ς/g, 'σ');
  const ru = s => s.toLowerCase().replace(/ё/g, 'е');
  const lat = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const isGr = s => /[Ͱ-Ͽἀ-῿]/.test(s), isRu = s => /[а-яё]/i.test(s);
  /* английский ключ — так же en_klyuch в tools/slovar_telefon.py: без знаков над буквами (café), строчными, ’ ‘ ʼ ` → ', пробелы — один */
  const en = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’‘ʼ`´]/g, "'").replace(/\s+/g, ' ').trim();
  const nrm = EL ? gr : en;  /* ключ слова изучаемого языка — в указателе 'g' */
  /* сокращения: I'm → i am, don't → do not, there's → there is (притяжательное 's — тоже «is»: John's → john, be — годится) */
  const SOKR = [[/\bcan't\b/g, 'can not'], [/\bwon't\b/g, 'will not'], [/\bshan't\b/g, 'shall not'], [/\bain't\b/g, 'am not'], [/n't\b/g, ' not'],
    [/'m\b/g, ' am'], [/'re\b/g, ' are'], [/'ve\b/g, ' have'], [/'ll\b/g, ' will'], [/'d\b/g, ' would'], [/\blet's\b/g, 'let us'], [/'s\b/g, ' is'], [/s'(?=\s|$)/g, 's']];
  /* итальянский (1.01.2027): апостроф отрезает артикль или предлог — l'amica, un'idea, c'è, dell'acqua; ищется каждое слово, первым — то, что после апострофа */
  const raskryt = k => LANG === 'it' ? k.replace(/(\S+)'(\S+)/g, '$2 $1').replace(/'/g, '').replace(/\s+/g, ' ').trim() : SOKR.reduce((s, [a, b]) => s.replace(a, b), k).replace(/\s+/g, ' ').trim();
  /* запрос: знаки по краям долой (диктовка ставит точку), в том числе греческие ; и · */
  const chist = q => q.replace(/^[\s.,;:!?«»"'()…·\u037e\u0387\u2019\u2018\u201c\u201d-]+|[\s.,;:!?«»"'()…·\u037e\u0387\u2019\u2018\u201c\u201d-]+$/g, '');
  /* составные формы: θα πάμε, να πάω, έχω πάει — ищется смысловая часть */
  const AUX = new Set('θα να ας δεν μην μη έχω έχεις έχει έχουμε έχετε έχουν έχουνε είχα είχες είχε είχαμε είχατε είχαν είχανε'.split(' ').map(w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ς/g, 'σ')));
  const STOP = new Set('и в во на с со к ко о об от по для из за у при до под над без про как что кто то или а но не ни же ли бы кого чего кому чему кем чем ком нибудь либо т п д др'.split(' '));
  const SRC = { opensubtitles: 'субтитры', tatoeba: 'tatoeba' };
  const readJ = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };

  /* --- данные --- */
  const enc = new TextEncoder(), dec = new TextDecoder();
  const zamer = {};  /* замер по шагам, мс от начала страницы: ptr — версия, i — указатель поиска прочитан, ready — поиск готов, s — статьи */
  const mark = k => { zamer[k] = Math.round(performance.now()); };
  let D = null, loading = null;
  async function pointer(c) {  /* версия словаря: из кэша сразу; нет — со связью (в кэш ляжет, когда оба файла скачаны) */
    const hit = await c.match(ckey(PTR));
    if (hit) return hit.json();
    if (!navigator.onLine) throw new Error('Нет сети, а словарь на этом телефоне ещё не загружался. Откройте один раз со связью.');
    const r = await EK.remote(PTR);
    if (!r.ok) throw new Error('Словарь не загрузился. Попробуйте ещё раз.');
    return r.json();
  }
  const raspak = path => path.replace(/\.gz$/, '');
  async function fayl(c, path, got) {  /* распакованный файл: из кэша; нет — со связью, распаковка потоком прямо в кэш */
    const k = ckey(raspak(path));
    let hit = await c.match(k);
    if (!hit) {
      const r = await EK.remote(path);
      if (!r.ok) throw new Error('Словарь не загрузился: ' + r.status);
      const count = new TransformStream({ transform(ch, ctl) { got && got(ch.byteLength); ctl.enqueue(ch); } });
      await c.put(k, new Response(r.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip'))));
      hit = await c.match(k);
    }
    return hit;
  }
  /* указатель поиска — как есть, байтами: заголовок JSON и части по 4 байта (tools/slovar_telefon.py, dvoichnyj) */
  function razobrat(buf, p) {
    const hl = new DataView(buf).getUint32(0, true), h = JSON.parse(dec.decode(new Uint8Array(buf, 4, hl))), base = 4 + hl;
    const u8 = n => new Uint8Array(buf, base + h.sec[n][0], h.sec[n][1]), u32 = n => new Uint32Array(buf, base + h.sec[n][0], h.sec[n][1] / 4);
    const ix = n => ({ K: u8(n + 'K'), Ko: u32(n + 'Ko'), Po: u32(n + 'Po'), P: u32(n + 'P') });
    const d = { n: h.n, zvuk: h.zvuk, zvukP: h.zvukP, golos: h.golos || YAZ.golos, ptr: p, g: ix('g'), ru: ix('ru'), la: ix('la'),
      rB: u8('rB'), rO: u32('rO'), sO: u32('sO'), s: null, sP: null, art: new Map(), pp: null };
    if (h.sec.S) Object.assign(d, { s: u8('S'), O: u32('O'), X: new Set(u32('X')) });  /* поправка: статьи — тут же */
    return d;
  }
  /* основа и поправка: из кэша, а нет — со связью; статьи основы — следом, поиск их не ждёт */
  async function otkryt(c, p, prog, zam) {  /* zam — замер открытия (фоновое обновление его не трогает) */
    const sP = fayl(c, p.stati, prog), pP = p.popravka ? fayl(c, p.popravka).then(r => r.arrayBuffer()) : null;
    const buf = await (await fayl(c, p.index, prog)).arrayBuffer(); zam && mark('i');
    const d = razobrat(buf, p);
    if (pP) d.pp = razobrat(await pP, p);
    d.sP = sP.then(r => r.arrayBuffer()).then(b => { d.s = new Uint8Array(b); zam && mark('s'); return d.s; });
    return d;
  }
  function load(onProgress) {
    if (D) return Promise.resolve(D);
    return loading || (loading = (async () => {
      const c = await caches.open(CACHE), p = await pointer(c); mark('ptr');
      let got = 0; const prog = n => { got += n; onProgress && onProgress(got / ((p.gzI + p.gzS) || 2.3e7)); };
      D = await otkryt(c, p, prog, true); mark('ready'); fonZaranee(); zGotov();
      D.sP.then(async () => {
        await c.put(ckey(PTR), new Response(JSON.stringify(p)));  /* версия — в кэш, когда все файлы там */
        console.info('slovar: открыт, мс от начала страницы', JSON.stringify(zamer));
        await uborka(c, p);
        if (navigator.onLine) { proverit(); setTimeout(() => tbVse().catch(() => {}), 1500); }  /* таблицы — в фоне: без сети они тоже нужны */
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') proverit(); });
        setInterval(() => { if (document.visibilityState === 'visible') proverit(); }, 3 * 3600e3);
      }).catch(e => console.warn('slovar: статьи', e));
      return D;
    })().catch(e => { loading = null; D = null; throw e; }));
  }
  /* новая версия словаря — в фоне, тихо: при открытии, при каждом возврате в приложение (не чаще раза в 5 минут) и раз
     в три часа. Изменилась только поправка — качается она одна (килобайты-мегабайты), основа — целиком (редко).
     Скачанное подменяет словарь сразу: следующее открытое слово и следующий поиск — уже по новой версии */
  let checking = null, checked = 0;
  function proverit(sejchas) {
    if (!D || checking || !navigator.onLine || (!sejchas && Date.now() - checked < 5 * 60e3)) return checking;
    return checking = (async () => {
      try {
        const r = await EK.remote(PTR); if (!r.ok) return;
        const n = await r.json(), p = D.ptr;
        checked = Date.now();
        if (n.index === p.index && n.stati === p.stati && (n.popravka || '') === (p.popravka || '') && String(n.tablicyF) === String(p.tablicyF)) return;
        const c = await caches.open(CACHE), d = await otkryt(c, n);
        await d.sP;
        await c.put(ckey(PTR), new Response(JSON.stringify(n)));
        if (String(n.tablicyF) !== String(p.tablicyF)) { TB.clear(); tbLoading.clear(); }
        D = d; fonZaranee(); zGotov();
        await uborka(c, n);
        tbVse().catch(() => {});
        console.info('slovar: новая версия —', n.index, n.popravka || 'без поправки', `(${n.popravkaN || 0} статей)`);
        window.dispatchEvent(new Event('slovar-novoe'));
      } catch (e) { console.warn('slovar: обновление', e); } finally { checking = null; }
    })();
  }
  /* в кэше — только нынешние файлы (и уже скачанной новой версии): прошлый словарь на телефоне не копится */
  async function uborka(c, p) {
    const hit = await c.match(ckey(PTR)), q = hit ? await hit.json().catch(() => null) : null;
    for (const r of await c.keys()) if (!nuzhen(r.url, [p, q])) c.delete(r);
  }
  const nuzhen = (url, ps) => url === ckey(PTR) || ps.some(p => p && p.index && [p.index, p.stati, p.popravka, ...(p.tablicyF || [])]
    .some(f => f && url === ckey(raspak(f)) || f && url === ckey(f) && /tablicy-/.test(f)));
  /* номер статьи: основа — 0…D.n−1, поправка — D.n + j */
  const src = i => i < D.n ? [D, i] : [D.pp, i - D.n];
  const ubrana = i => i < D.n && !!D.pp && D.pp.X.has(i);  /* статья основы, которую поправка заменила или удалила */
  const rk = i => i < D.n ? i : D.pp.O[i - D.n] - 1 + (i - D.n + 1) / (D.pp.n + 1);  /* место по частоте */
  const byRk = (a, b) => rk(a) - rk(b);
  /* строка списка: лемма, заголовок, значения — из указателя, без разбора статьи */
  function row(i) {
    const [d, j] = src(i);
    const t = dec.decode(d.rB.subarray(d.rO[j], d.rO[j + 1])), a = t.indexOf('\t'), b = t.indexOf('\t', a + 1);
    return { l: t.slice(0, a), s: t.slice(a + 1, b), z: t.slice(b + 1).split('\x1f') };
  }
  const brief = z => z.slice(0, 3).join('; ');
  function by(l) {  /* лемма → номер: заголовок всегда есть среди ключей слов языка */
    for (const i of exactAll('g', nrm(l))) if (row(i).l === l) return i;
    return undefined;
  }
  /* омонимы (15.12.2026): разные слова одного написания — разные статьи; у второго лемма с цифрой (θείος² «божественный»
     рядом с θείος «дядя»), первая лемма прежняя — избранное и история не теряются. Слово для таблиц, копирования — без цифры */
  const HOM = /[¹²³⁴⁵]$/u, HOMC = '¹²³⁴⁵';
  const baza = l => String(l || '').replace(HOM, '');
  const hom = l => { const m = HOM.exec(l || ''); return m ? HOMC.indexOf(m[0]) + 1 : D && l && by(l + '²') !== undefined ? 1 : 0; };
  const homSup = l => { const n = hom(l); return n ? `<sup class="slv-hom">${n}</sup>` : ''; };
  async function stat(i) {  /* статья целиком — разбирается при открытии; статьи ещё читаются — подождать */
    const d0 = D;
    if (d0.art.has(i)) return d0.art.get(i);
    const [d, j] = src(i), s = d.s || await d.sP;
    const x = JSON.parse(dec.decode(s.subarray(d.sO[j], d.sO[j + 1] - 1)));
    if (d0.art.size > 50) d0.art.delete(d0.art.keys().next().value);
    d0.art.set(i, x); return x;
  }
  /* самые частые k статей — с поправкой */
  function chastye(k) {
    const out = [];
    for (let i = 0; i < D.n && out.length < k; i++) if (!ubrana(i)) out.push(i);
    if (D.pp) for (let j = 0; j < D.pp.n; j++) if (D.pp.O[j] <= k) out.push(D.n + j);
    return out.sort(byRk).slice(0, k);
  }
  /* таблицы спряжения и склонения — 16 частей по слову (tools/slovar_telefon.py): разбирается только часть открытого
     слова (весь файл — 86 МБ JSON, телефону тяжело), все части — в фоне в кэш, сжатыми: без сети тоже работают */
  const TB = new Map(), tbLoading = new Map();
  /* таблицы без словаря (26.11.2026): краткой таблице в карточке слова и в «На слух» хватает версии словаря — 24 МБ статей
     ради неё не качаются. Словарь открыт — его версия; нет — версия из кэша или с сервера, одна на всё время страницы */
  let TP = null, tpLoading = null;
  const tptr = () => D ? D.ptr : TP;
  const tbPtr = () => tptr() ? Promise.resolve(tptr()) : tpLoading || (tpLoading = caches.open(CACHE).then(pointer)
    .then(p => (TP = p), e => { tpLoading = null; throw e; }));
  const tbPart = l => [...l].reduce((a, ch) => a + ch.codePointAt(0), 0) % tptr().tablicyN;  /* то же — chast_tablic в tools/slovar_telefon.py */
  const tbFile = i => tptr().tablicyF ? tptr().tablicyF[i] : `${tptr().tablicy}-${String(i).padStart(2, '0')}.json.gz`;  /* у части — свой отпечаток */
  async function tbGz(i) {  /* сжатая часть: из кэша, а нет — со связью и в кэш */
    const c = await caches.open(CACHE), k = ckey(tbFile(i));
    let hit = await c.match(k);
    if (!hit) {
      const r = await EK.remote(tbFile(i));
      if (!r.ok) throw new Error('Таблицы не загрузились: ' + r.status);
      await c.put(k, new Response(await r.blob(), { headers: { 'Content-Type': 'application/gzip' } }));
      hit = await c.match(k);
    }
    return hit;
  }
  function tablicy(l) {  /* → блоки таблиц слова или null */
    if (!tptr()) return tbPtr().then(() => tablicy(l));
    if (!(tptr().tablicyF || tptr().tablicy) || !tptr().tablicyN) return Promise.reject(new Error('нет таблиц'));
    const i = tbPart(l);
    if (TB.has(i)) return Promise.resolve(TB.get(i)[l] || null);
    if (!tbLoading.has(i)) tbLoading.set(i, tbGz(i).then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json())
      .then(o => { TB.set(i, o); tbLoading.delete(i); if (TB.size > 3) TB.delete(TB.keys().next().value); return o; },  /* в памяти — три последние части */
        e => { tbLoading.delete(i); throw e; }));
    return tbLoading.get(i).then(o => o[l] || null);
  }
  const tbSync = l => { if (!tptr()) return undefined; const i = tbPart(l); return TB.has(i) ? (TB.get(i)[l] || null) : undefined; };
  async function tbVse() { for (let i = 0; i < (tptr().tablicyN || 0); i++) await tbGz(i); }

  /* --- происхождение слова (tools/etim_telefon.py, решение 24.11.2026): el/etim.json → el/etim-<отп>.txt.gz, строки
     «лемма \t JSON». Отдельно от словаря: свой указатель, свой кэш, качается целиком один раз (≈ 1,7 МБ), без сети работает.
     Открытие — пробег по байтам за строками (лемма → [начало, конец]), статья разбирается, когда открыта.
     Новая версия — как у словаря: при первом обращении, при возврате в приложение (не чаще раза в 5 минут); подменяет сразу.
     Экмафиси зовёт etimLoad() сам, без словаря: строке «Происхождение ›» в карточке слова словарь на 24 МБ не нужен. */
  const ECACHE = EL ? 'ekmafisi-etim-v1' : `ekmafisi-etim-${LANG}-v1`, EPTR = LANG + '/etim.json';
  /* английский (23.12.2026, tools/etim_en_telefon.py) — тот же вид файла: en/etim.json → en/etim-<отп>.txt.gz (≈ 1,1 МБ); при запуске
     не качается — только когда открыли статью словаря, карточку английского слова или его происхождение.
     eNet — у языка статей о происхождении нет (указатель 404): до перезагрузки страницы не спрашиваем снова, статьи нет (null),
     строки «Происхождение ›» нет */
  let E = null, eLoading = null, eChecking = null, eChecked = 0, eListen = false, eNet = LANG === 'it';  /* итальянских статей о происхождении нет — файл не спрашиваем */
  function eRazobrat(buf, p) {
    const u8 = new Uint8Array(buf), ix = new Map(), bx = new Map();
    for (let a = 0, i = 0; i < u8.length; i++) if (u8[i] === 10) {
      let t = a; while (t < i && u8[t] !== 9) t++;
      const l = dec.decode(u8.subarray(a, t)); ix.set(l, [t + 1, i]);
      const b = gr(l); if (!bx.has(b)) bx.set(b, l);
      a = i + 1;
    }
    return { p, u8, ix, bx, art: new Map() };
  }
  async function eOtkryt(c, p) { const r = await fayl(c, p.etim); return eRazobrat(await r.arrayBuffer(), p); }
  async function eUborka(c, p) { for (const r of await c.keys()) if (r.url !== ckey(EPTR) && r.url !== ckey(raspak(p.etim))) c.delete(r); }
  function etimLoad() {
    if (E) return Promise.resolve(E);
    if (eNet) return Promise.reject(new Error('Статей о происхождении для этого языка пока нет.'));
    return eLoading || (eLoading = (async () => {
      const c = await caches.open(ECACHE), hit = await c.match(ckey(EPTR));
      let p = hit ? await hit.json() : null;
      if (!p) {
        if (!navigator.onLine) throw new Error('Статьи о происхождении ещё не загружались на этот телефон — откройте один раз со связью.');
        /* файла нет: в ?dev — ответ 404, у хранилища — ошибка подписи ссылки «Object not found» */
        const r = await EK.remote(EPTR).catch(e => { if (/not.?found|404/i.test(String((e && e.message) || '') + ' ' + ((e && e.statusCode) || ''))) return { ok: false, status: 404 }; throw e; });
        if (r.status === 400 || r.status === 404) { eNet = true; throw new Error('Статей о происхождении для этого языка пока нет.'); }
        if (!r.ok) throw new Error('Статьи о происхождении не загрузились.');
        p = await r.json();
      }
      E = await eOtkryt(c, p);
      if (!hit) await c.put(ckey(EPTR), new Response(JSON.stringify(p)));  /* указатель — в кэш, когда файл уже там */
      eUborka(c, p);
      if (!hit) eChecked = Date.now(); else if (navigator.onLine) etimCheck(true);
      if (!eListen) { eListen = true; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') etimCheck(); }); }
      return E;
    })().catch(e => { eLoading = null; E = null; throw e; }));
  }
  function etimCheck(sejchas) {
    if (!E || eChecking || !navigator.onLine || (!sejchas && Date.now() - eChecked < 5 * 60e3)) return eChecking;
    return eChecking = (async () => {
      try {
        const r = await EK.remote(EPTR); if (!r.ok) return;
        const n = await r.json(); eChecked = Date.now();
        if (n.etim === E.p.etim) return;
        const c = await caches.open(ECACHE), e = await eOtkryt(c, n);
        await c.put(ckey(EPTR), new Response(JSON.stringify(n)));
        E = e; await eUborka(c, n);
        console.info('slovar: новые статьи о происхождении —', n.etim, `(${n.n})`);
        window.dispatchEvent(new Event('etim-novoe'));
      } catch (e) { console.warn('slovar: обновление этимологии', e); } finally { eChecking = null; }
    })();
  }
  const eLemma = l => !E || !l ? null : E.ix.has(l) ? l : E.ix.has(l.normalize('NFC')) ? l.normalize('NFC') : null;
  function etimSync(l) {  /* статья или null (нет); undefined — файл ещё не открыт */
    if (!E) return eLocGet(l) || (eNet ? null : undefined);
    const k = eLemma(l); if (!k) return eLocGet(l) || null;
    if (E.art.has(k)) return E.art.get(k);
    const [a, b] = E.ix.get(k), x = JSON.parse(dec.decode(E.u8.subarray(a, b)));
    if (E.art.size > 50) E.art.delete(E.art.keys().next().value);
    E.art.set(k, x); return x;
  }
  const etim = l => etimLoad().then(() => etimSync(l), e => { if (eNet) return null; throw e; });
  /* --- статья по нажатию — через Мак (решение 8.12.2026, docs/etimologiya.md): слово своего словаря без статьи в файле —
     кнопка «Написать статью»; заявка уходит в таблицу etim_zayavki (EK.etimProsit), статью пишет служба Мака (tools/etim_mak.py),
     телефон опрашивает заявку раз в 10 с, пока экран открыт. Готовая статья — в localStorage (EZK), дальше как строка файла:
     etimSync отдаёт её, пока общий файл (со следующей выкладкой) её не включил. Ушёл с экрана — заявка помнится (EZW), опрос
     продолжится при следующем открытии слова. Через 3 минуты без движения — «Мак сейчас не на связи». */
  const EZK = 'ekmafisi.etim-zayavki', EZW = 'ekmafisi.etim-zhdu', EZ_MAX = 300, EZ_POZDNO = 180e3, EZ_SHAG = 10e3;
  let eLoc = null; const eZ = new Map(), eTm = new Map();  /* eZ — ошибка/ход по лемме на этом экране, eTm — таймеры опроса */
  const nfc = l => String(l || '').normalize('NFC');
  const eLocAll = () => eLoc || (eLoc = EL ? readJ(EZK) || {} : {});
  const eLocGet = l => (EL && l && eLocAll()[nfc(l)]) || null;
  const eLocPut = (l, x) => { const a = eLocAll(); delete a[nfc(l)]; a[nfc(l)] = x; const ks = Object.keys(a); ks.slice(0, Math.max(0, ks.length - EZ_MAX)).forEach(k => delete a[k]);
    try { localStorage.setItem(EZK, JSON.stringify(a)); } catch (e) {} };
  const eWait = () => readJ(EZW) || {};
  const eWaitSet = (l, t) => { const w = eWait(); if (t) w[nfc(l)] = t; else delete w[nfc(l)]; try { localStorage.setItem(EZW, JSON.stringify(w)); } catch (e) {} };
  const PERO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14 7l3 3"/></svg>';
  const KRUG = '<svg class="ety-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" opacity=".22"/><path d="M12 3a9 9 0 0 1 9 9"/></svg>';
  const eZonaVid = l => {
    const z = eZ.get(l) || {}, w = eWait()[nfc(l)];
    if (z.err) return `<p class="ety-net">${esc(z.err)}</p>${z.again ? `<button class="ety-zakaz" data-ez="${esc(l)}">${PERO}<span>Попробовать ещё раз</span></button>` : ''}`;
    if (w) {
      if (!eTm.has(l)) setTimeout(() => ePoll(l, true), 60);  /* слово открыли снова, заявка уже ушла — спросить сразу */
      return `<p class="ety-net ety-wait">${KRUG}<span>${Date.now() - w > EZ_POZDNO ? 'Мак сейчас не на связи — статья появится, когда он проснётся.' : 'Готовлю статью…'}</span></p>`;
    }
    if (!window.EK || !EK.uid) return '<p class="ety-net">Статьи пока нет. Заказать её можно после входа в приложение.</p>';
    if (EK.guest) return '<p class="ety-net">Статьи пока нет. Заказывать статьи могут только те, кто в списке допуска.</p>';
    return `<p class="ety-net">Статьи пока нет.</p><button class="ety-zakaz" data-ez="${esc(l)}">${PERO}<span>Написать статью (1–2 мин)</span></button>`;
  };
  const eZonaDraw = l => document.querySelectorAll('.ety-zayavka').forEach(z => { if (z.dataset.l === l) z.innerHTML = eZonaVid(l); });
  const eZonaZhiva = l => [...document.querySelectorAll('.ety-zayavka')].some(z => z.dataset.l === l && z.isConnected);
  const eZona = l => `<div class="ety-zayavka" data-l="${esc(l)}">${eZonaVid(l)}</div>`;
  function eStop(l) { clearInterval(eTm.get(l)); eTm.delete(l); }
  function eOtvet(l, r) {  /* ответ сервера по заявке: готова / не вышла / ещё пишется */
    if (r && r.status === 'gotovo' && r.statya) {
      eStop(l); eWaitSet(l, 0); eZ.delete(l); eLocPut(l, r.statya);
      window.dispatchEvent(new CustomEvent('etim-statya', { detail: { lemma: l } }));
    } else if (r && r.status === 'ne_vyshlo') {
      eStop(l); eWaitSet(l, 0); eZ.set(l, { err: 'Статью написать не вышло. Попробуйте ещё раз через час.' }); eZonaDraw(l);
    } else if (!r) {  /* заявки нет (стёрта) — снова кнопка */
      eStop(l); eWaitSet(l, 0); eZ.delete(l); eZonaDraw(l);
    } else eZonaDraw(l);
  }
  function ePoll(l, srazu) {
    const tik = async () => {
      if (!eZonaZhiva(l)) return eStop(l);  /* экран закрыт — опрос стоит, заявка помнится */
      try { eOtvet(l, await EK.etimOpros(l)); } catch (e) { eZonaDraw(l); }  /* связи нет — ждём дальше */
    };
    if (!eTm.get(l)) eTm.set(l, setInterval(tik, EZ_SHAG));
    if (srazu) tik();
  }
  async function eZakaz(l) {
    if (eWait()[nfc(l)]) return;
    eTm.set(l, 0);  /* метка «заявка уходит»: пока ответа нет, опрос не начинать (заявки на сервере ещё нет) */
    eZ.delete(l); eWaitSet(l, Date.now()); eZonaDraw(l);
    try {
      const r = await EK.etimProsit(l);
      if (r && (r.status === 'gotovo' || r.status === 'ne_vyshlo')) eOtvet(l, r); else ePoll(l);
    } catch (e) {
      const m = String((e && (e.message || e.details)) || e);
      eStop(l); eWaitSet(l, 0);
      eZ.set(l, /потолок/.test(m) ? { err: 'На сегодня заявок больше нет — завтра можно снова.' }
        : /только своим|нужен вход/.test(m) ? { err: 'Статьи заказывают только те, кто в списке допуска.' }
        : { err: /нет связи/.test(m) ? 'Нет связи — попробуйте, когда она появится.' : 'Заявка не ушла. Попробуйте ещё раз.', again: true });
      eZonaDraw(l);
    }
  }
  if (EL && !window.ekEz) {  /* один слушатель на страницу */
    window.ekEz = true;
    document.addEventListener('click', e => { const b = e.target.closest('[data-ez]'); if (b) { e.preventDefault(); eZakaz(b.dataset.ez); } });
  }

  /* слово из статьи → лемма, у которой есть своя статья: точно, иначе без ударений («στολ(ίζω)» → στολίζω) */
  const eSsylka = w => { if (!E) return null; const k = eLemma(w); return k || E.bx.get(gr(w)) || null; };

  /* вид статьи — строй страницы-образца 18.11.2026 (docs/etimologiya.md «Оформление»), цвета — общие с приложением (25.11.2026):
     карточка, слово — греческим шрифтом, подписи блоков — мелкими прописными, достоверность — цветной пилюлей,
     другая версия — плашка с полосой слева, зацепка — на --accent-soft. Пустой блок не выводится.
     Греческое слово, у которого есть своя статья, — ссылка data-ety (хозяин открывает её статью). */
  const ECONF = { 'высокая': 'hi', 'средняя': 'mid', 'спорно': 'lo' };
  /* достоверность — значком в строке слова (8.12.2026, Ваше слово: отдельной строкой пилюля разбивала статью): три столбика,
     закрашено по степени — высокая 3 зелёным, средняя 2 жёлтым, спорно 1 красным; подпись — при наведении и долгим нажатием */
  const confHtml = d => {
    if (!d) return '';
    const k = ECONF[d] || 'mid', n = { hi: 3, mid: 2, lo: 1 }[k], t = `Достоверность: ${d}`;
    const bar = (i, x, h) => `<rect x="${x}" y="${20 - h}" width="4.5" height="${h}" rx="1.4"${i < n ? '' : ' class="off"'}/>`;
    return `<span class="ety-conf ${k}" role="img" aria-label="${esc(t)}" title="${esc(t)}" data-tip="${esc(t)}"><svg viewBox="0 0 24 24" aria-hidden="true">${bar(0, 3, 7)}${bar(1, 9.75, 12)}${bar(2, 16.5, 17)}</svg></span>`;
  };
  const GRWS = /[\u0370-\u03ff\u1f00-\u1fff]+(?:\([\u0370-\u03ff\u1f00-\u1fff]+\)[\u0370-\u03ff\u1f00-\u1fff]*)?/g;  /* и «στολ(ίζω)» — одним словом */
  /* слово статьи → лемма своего словаря (Ваше слово 8.12.2026): заголовок или форма, как у слова примера (slovoLemma);
     древнее слово (с придыханием, ἀ-ῼ) — только когда оно же заголовок без знаков: ἄγγελος → άγγελος, а ἔστειλα — не к στέλνω */
  const POLI = /[\u1f00-\u1fff]/;
  const eSlovar = w => { if (!D) return null; const l = slovoLemma(w); return l && (!POLI.test(w.normalize('NFC')) || gr(l) === gr(w)) ? l : null; };
  /* слово, которого в словаре нет (τίθημι, ἔργον, νέμω), — отсылкой на живое (θέτω, έργο, νέμομαι): карта статьи e.k
     (tools/etim_ssylki.py, 8.12.2026); лемма проверена при сборке, здесь — только что она есть в открытом словаре */
  const eKarta = (k, c) => { const l = k && (k[c] || k[c.normalize('NFC')]); return l && D && by(l) !== undefined ? l : null; };
  /* английская статья (23.12.2026): латиницей в ней и латынь, и французский, и древнеанглийский — «air», «causa» там не английские.
     Ссылками — только слова семьи и источников «(English)» (enSl), и не после пометы чужого языка («лат. animal», «старофранцузское age») */
  const ENWS = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu;
  const CHUZH = /(?:(?:лат|фр|франц|греч|нем|нидерл|голл|ит|итал|исп|порт|сканд|норв|исл|кельт|ирл|гэльск|англ)\.|(?:^|[^а-яё-])(?!английск)[а-яё-]*(?:ск|цк)(?:ий|ого|ому|ое|ая|ой|ом|им|ую|ие|их)|латын[ьи]|идиш|иврит[а-я]*)\s+[„“"«]?$/i;
  const enSl = e => new Set([...(e.f || []).map(x => x[0]), ...(e.i || []).map(x => (x.match(/^en\.wiktionary: (.+) \(English\)$/) || [])[1])]
    .filter(x => x && !/^-|-$/.test(x)).map(x => x.toLowerCase()));
  function enSsylka(w, own, html) {  /* английское слово → статья словаря (нажатие) и своё происхождение (удержание) */
    const ke = eSsylka(w), kd = D ? (by(w) !== undefined ? w : slovoLemma(w)) : null, e = ke && ke !== own && ke, d = kd && kd !== own && kd;
    return e || d ? `<span class="ety-w" lang="en" data-lang="en"${d ? ` data-slv="${esc(d)}"` : ''}${e ? ` data-ety="${esc(e)}"` : ''}>${html}</span>` : html;
  }
  function enSlova(t, own, sl) {
    let h = '', at = 0;
    for (const m of t.matchAll(ENWS)) {
      const w = m[0], i = m.index;
      if (isGr(w)) { h += esc(t.slice(at, i)) + `<span lang="el">${esc(w)}</span>`; at = i + w.length; continue; }
      if (!sl.has(w.toLowerCase()) || /[-*]$/.test(t.slice(0, i)) || t[i + w.length] === '-' || CHUZH.test(t.slice(0, i))) continue;
      h += esc(t.slice(at, i)) + enSsylka(w, own, esc(w)); at = i + w.length;
    }
    return h + esc(t.slice(at));
  }
  function eSlova(t, own, k) {
    /* часть слова («κειμ-», «-ήλιος») — не ссылка: суффикс -ήλιος не слово ήλιος «солнце».
       Ссылка: data-slv — статья словаря (нажатие), data-ety — своя статья о происхождении (удержание; словарной нет — и нажатие) */
    return esc(t).replace(GRWS, (w, i, s) => {
      if (s[i - 1] === '-' || s[i + w.length] === '-') return `<span lang="el">${w}</span>`;
      const c = w.replace(/[()]/g, ''), ke = eSsylka(c), kd = eSlovar(c) || eKarta(k, c), e = ke && ke !== own && ke, d = kd && kd !== own && kd;
      return e || d ? `<span class="ety-w" lang="el"${d ? ` data-slv="${esc(d)}"` : ''}${e ? ` data-ety="${esc(e)}"` : ''}>${w}</span>` : `<span lang="el">${w}</span>`;
    });
  }
  /* подсказка при наведении мыши на слово статьи (Ваше слово 8.12.2026): слово и часть речи, до трёх значений, выжимка
     происхождения — строк пять-шесть. Только мышь: на телефоне нажатие и так открывает статью */
  let tipEl = null, tipW = null, tipT = 0;
  function tipHtml(el) {
    const d = el.dataset.slv, i = d && D ? by(d) : undefined, r = i !== undefined ? row(i) : null;
    const e = (d && etimSync(d)) || (el.dataset.ety && etimSync(el.dataset.ety)) || null;
    const s = r ? r.s : e && (e.s || el.dataset.ety), z = r ? r.z : e && e.z ? e.z.split(/;\s*/) : [];
    if (!s) return '';
    return `<div class="w"><b lang="${LANG}">${esc(s)}</b><span class="p">${e && e.p && !r ? esc(e.p) : ''}</span></div>`
      + z.slice(0, 3).map(x => `<div class="z">${esc(x)}</div>`).join('') + (e && e.g ? `<div class="g">${esc(e.g)}</div>` : '');
  }
  function tipShow(el) {
    const h = tipHtml(el); if (!h || !el.isConnected) return;
    if (!tipEl) tipEl = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'ety-tip', role: 'tooltip' }));
    tipEl.innerHTML = h; tipEl.classList.remove('hidden');
    const d = el.dataset.slv, i = d && D ? by(d) : undefined;
    if (i !== undefined) stat(i).then(x => { const p = tipW === el && x && x.p && tipEl.querySelector('.p'); if (p) p.textContent = x.p; }).catch(() => {});
    const b = el.getBoundingClientRect(), w = tipEl.offsetWidth, hh = tipEl.offsetHeight;
    tipEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left)) + 'px';
    tipEl.style.top = (b.bottom + 6 + hh < innerHeight - 8 ? b.bottom + 6 : Math.max(8, b.top - hh - 6)) + 'px';
  }
  function tipHide() { clearTimeout(tipT); tipW = null; if (tipEl) tipEl.classList.add('hidden'); }
  {
    document.addEventListener('pointerover', e => {
      if (e.pointerType !== 'mouse') return;
      let el = e.target.closest && e.target.closest('.ety-w'); if (el && (el.dataset.lang || 'el') !== LANG) el = null;  /* слово другого языка — его словарю */
      if (el === tipW) return;
      tipHide(); if (!el) return;
      tipW = el; tipT = setTimeout(() => tipW === el && tipShow(el), 300);
    });
    ['pointerdown', 'scroll', 'keydown'].forEach(ev => addEventListener(ev, tipHide, true));
  }
  function eIst(s) {  /* «en.wiktionary: στολίζω (Greek)» → ссылка на статью Викисловаря */
    const m = s.match(/^(en|el)\.wiktionary: (.+?)(?: \([^)]*\))?$/);
    if (!m) return `<li>${/^ru\.wiktionary/.test(s) ? 'ru.wiktionary — русские статьи, где упомянуто слово' : esc(s)}</li>`;
    return `<li><a href="https://${m[1]}.wiktionary.org/wiki/${encodeURIComponent(m[2])}" target="_blank" rel="noopener">${esc(s)}</a></li>`;
  }
  function etimHtml(l, e, slovo, zakaz) {  /* slovo — заголовок, когда статьи нет (слово с артиклем из словаря); zakaz — слово своего словаря: можно заказать статью */
    if (!e) return `<article class="ety"><header class="ety-shapka"><h2 lang="${LANG}">${esc(slovo || l)}</h2></header>${zakaz && EL ? eZona(l) : '<p class="ety-net">Статьи пока нет.</p>'}</article>`;
    const sl = EL ? null : enSl(e), tx = x => EL ? eSlova(x, l, e.k) : enSlova(x, l, sl);  /* слова текста — ссылками своего языка */
    const sec = (t, body) => body ? `<section><h3>${t}</h3>${body}</section>` : '';
    return `<article class="ety"><header class="ety-shapka"><div class="ety-h"><h2 lang="${LANG}"${EL ? '' : ` style="--n:${shirina(e.s || l)}"`}>${esc(e.s || l)}</h2>${confHtml(e.d)}${kopBtn(l)}</div>
        ${e.z ? `<p class="ety-znach">${e.p ? `<span class="ety-pos">${esc(e.p)}</span> ` : ''}${esc(e.z)}</p>` : ''}</header>
      ${e.r ? `<p class="ety-razbor">${tx(e.r)}</p>` : ''}
      ${e.a ? `<p class="ety-alt">${tx(e.a)}</p>` : ''}
      ${sec('Как пишется [и] и [о]', e.o && `<ul class="ety-pis">${e.o.map(([ch, vid, po]) => `<li><b>${eSlova(ch, l, e.k)}</b>${vid ? ` <span class="ety-lng">${esc(vid)}</span>` : ''}${po ? ' — ' + eSlova(po, l, e.k) : ''}</li>`).join('')}</ul>`)}
      ${sec(EL ? 'Семья в греческом' : 'Семья в английском', e.f && `<ul class="ety-fam">${e.f.map(([w, ru]) => `<li>${EL ? eSlova(w, l, e.k) : enSsylka(w, l, esc(w))}${ru ? ' — ' + esc(ru) : ''}</li>`).join('')}</ul>`)}
      ${sec('В русском, английском, латыни', e.v && `<ul class="ety-fam">${e.v.map(([w, lg, n]) => `<li><b>${esc(w)}</b> <span class="ety-lng">${esc([lg, n].filter(Boolean).join(', '))}</span></li>`).join('')}</ul>`)}
      ${sec('В церковном языке', e.c && `<p>${eSlova(e.c, l, e.k)}</p>`)}
      ${e.h ? `<aside class="ety-hook"><h3>Зацепка</h3><p>${tx(e.h)}</p></aside>` : ''}
      ${e.i ? `<details class="ety-ist"><summary>Источники</summary><ol>${e.i.map(eIst).join('')}</ol></details>` : ''}${WIKI}</article>`;
  }
  /* строка «Происхождение ›» с выжимкой — в статье словаря и в карточке слова Экмафиси */
  /* история просмотров статей о происхождении — общая с Экмафиси: тот же адрес github.io — то же хранилище, ключ ekmafisi.<id>.etym,
     строки { id, l, t, g } — g язык, у греческого его нет (app/app.js, openEtym). На сервер — очередью EK.queueLog: её отправляет Экмафиси при синхронизации
     («Словарь» синхронизацию не ведёт), а чужие устройства приходят в эту историю тоже через Экмафиси */
  const ekey = () => window.EK && EK.uid ? 'ekmafisi.' + EK.uid + '.etym' : null;
  const uuid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  function etimZapis(l) {
    const k = ekey(); if (!k || !l) return;
    const id = uuid(), at = new Date().toISOString(), log = readJ(k) || [];
    log.push(EL ? { id, l, t: at.slice(0, 16) } : { id, l, t: at.slice(0, 16), g: LANG });  /* g — язык; нет — греческий */
    try { localStorage.setItem(k, JSON.stringify(log)); } catch (e) {}
    if (EK.queueLog) EK.queueLog({ id, at, kind: 'etym', lang: LANG, lemma: l });
  }
  function etimIstoriya() {  /* [{ l, n, t }] — последние сверху */
    const seen = new Map();
    (readJ(ekey()) || []).forEach((x, i) => { if ((x.g || 'el') !== LANG) return; const s = seen.get(x.l) || { l: x.l, n: 0, t: '', i: 0 }; s.n++; if (x.t >= s.t) { s.t = x.t; s.i = i; } seen.set(x.l, s); });
    return [...seen.values()].sort((a, b) => b.t.localeCompare(a.t) || b.i - a.i);  /* время — до минуты: в одну минуту — по порядку записи */
  }
  const raz = n => n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'раза' : 'раз';
  /* под статьёй: «Происхождение ›» и «Как пишется ›» (греческий; строки нет, если в слове нечего выбирать) */
  const bezArt = w => String(w || '').replace(/^(ο|η|το|οι|τα)\s+/, '');  /* заголовок словаря — с артиклем (ο δορυφόρος): разбирается слово без него */
  /* часть речи для разбора окончаний: у существительного в словаре — «сущ.» без рода; род — по артиклю заголовка */
  const pisPos = s => { const p = s.p || '', a = (String(s.s || '').match(/^(ο|η|το)\s/) || [])[1]; return /^сущ\.?$/.test(p.trim()) && a ? 'сущ. ' + { 'ο': 'м.', 'η': 'ж.', 'το': 'ср.' }[a] : p; };
  /* под статьёй (Ваше слово 12.12.2026): разбор «как пишется» — сразу раскрыт, без заголовка и без сворачивания, от статьи
     отделён чертой; в слове нечего выбирать — ничего. «Происхождение ›» нет (вход — долгим касанием слова), «Склонение ›» нет
     (таблица — касанием слова). Корни — из статьи о происхождении: файл открылся позже — блок перерисуется (.slv-ety) */
  /* английский: «Происхождение ›» с выжимкой — видимый вход под статьёй (23.12.2026); разбора «как пишется» у него нет */
  const etyRows = (l, s, e) => { if (!EL) return etimRow(l, e); if (!(window.Pravopis && s)) return '';
    const pl = Pravopis.places(bezArt(s.s), l, pisPos(s), e && e.o);
    return pl.length ? `<div class="pv pv-art">${Pravopis.listHtml(pl)}</div>` : ''; };
  const WIKI = `<p class="slv-wiki">${LANG === 'it' ? 'частота — wordfreq' : 'Викисловарь'}</p>`;  /* подпись источника — CC BY-SA её требует (Ваше слово 12.12.2026: одним словом) */
  const etimRow = (l, e) => e && e.g ?`<button class="ety-row" data-ety="${esc(l)}"${EL ? '' : ` data-lang="${LANG}"`}><span class="k">Происхождение ›</span><span class="g">${esc(e.g)}</span></button>` : '';

  /* --- поиск: двоичный по ключам-байтам UTF-8 (порядок байтов = порядок, в котором их сложил tools/slovar_telefon.py) --- */
  function cmp(ix, j, q) {  /* ключ j против запроса q (байты) */
    const a = ix.Ko[j], n = ix.Ko[j + 1] - a, m = Math.min(n, q.length), K = ix.K;
    for (let x = 0; x < m; x++) { const d = K[a + x] - q[x]; if (d) return d; }
    return n - q.length;
  }
  function lower(ix, q) { let lo = 0, hi = ix.Ko.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cmp(ix, m, q) < 0) lo = m + 1; else hi = m; } return lo; }
  const ids = (ix, j) => ix.P.subarray(ix.Po[j], ix.Po[j + 1]);
  function exact(ix, key) { const q = enc.encode(key), j = lower(ix, q); return j < ix.Ko.length - 1 && cmp(ix, j, q) === 0 ? ids(ix, j) : null; }
  function prefix(ix, key, lim) {  /* ключи, что начинаются с key, кроме него самого → номера ключей */
    const q = enc.encode(key), out = [], N = ix.Ko.length - 1;
    for (let j = lower(ix, q); j < N && out.length < lim; j++) {
      const a = ix.Ko[j], n = ix.Ko[j + 1] - a;
      if (n < q.length) break;
      let ok = true; for (let x = 0; x < q.length; x++) if (ix.K[a + x] !== q[x]) { ok = false; break; }
      if (!ok) break;
      if (n > q.length) out.push(j);
    }
    return out;
  }
  /* точное совпадение ключа в основе и поправке → номера (без убранных); у поправки — с её порядком внутри */
  function exactAll(name, key) {
    const a = exact(D[name], key), out = [];
    if (a) for (const i of a) if (!ubrana(i)) out.push(i);
    const b = D.pp && exact(D.pp[name], key);
    if (b) for (const j of b) out.push(D.n + j);
    return out;
  }
  function prefixAll(name, key, lim, set) {  /* номера статей по ключам, что начинаются с key, — в set */
    for (const j of prefix(D[name], key, lim)) for (const i of ids(D[name], j)) if (!ubrana(i)) set.add(i);
    if (D.pp) for (const j of prefix(D.pp[name], key, lim)) for (const i of ids(D.pp[name], j)) set.add(D.n + i);
    return set;
  }
  /* английский: точное — заголовок, потом форма (went → go, children → child: формы — ключами в указателе), дальше начало слова.
     Точного нет — сокращения раскрыты и каждое слово само по себе: «I'm» → I, be; «gave up» → give up (слова → их леммы), give, up */
  function searchEn(q) {
    const k = en(q), pre = w => [...prefixAll('g', w, 600, new Set())].sort(byRk);
    let ex = exactAll('g', k);
    if (D.pp && ex.some(i => i >= D.n)) {  /* есть статьи поправки — заново: сначала заголовок, потом по частоте (как у греческого) */ const z = new Map(ex.map(i => [i, nrm(row(i).l) !== k])); ex = ex.sort((a, b) => z.get(a) - z.get(b) || byRk(a, b)); }
    if (ex.length) return [...new Set([...ex, ...pre(k)])];
    const w = raskryt(k).split(' ').map(chist).filter(Boolean);
    if (!w.length) return [];
    const hits = w.map(x => exactAll('g', x)), out = [];
    if (w.length > 1) {  /* «gave up» → give up, «went on» → go on: каждое слово — его лемма (самая частая), вместе */
      const lem = hits.map((h, j) => h.length ? nrm(row(h.reduce((a, b) => rk(b) < rk(a) ? b : a)).l) : w[j]);
      out.push(...exactAll('g', lem.join(' ')), ...exactAll('g', w.join(' ')));
    }
    hits.forEach(h => out.push(...h));
    return [...new Set([...out, ...pre(w.length > 1 ? w.join(' ') : w[0]), ...pre(w[w.length - 1])])];
  }
  /* --- поиск греческого по звучанию (Ваше слово 12.12.2026: «ипсос» → ύψος): заголовок, запрос русскими буквами и латиница
     сводятся к одному грубому ключу звучания — ι η υ ει οι → i, ω → o, αι → e, ου → u, αυ/ευ → av/af, ev/ef; μπ ντ γκ → b d g,
     γ перед ε ι η υ → «й» (γεια = «я»), θ → t, χ → h, ξ → ks, ψ → ps; двойные — одной, mb nd ng → b d g, пробелы долой.
     Указатель — из заголовков, при первом таком запросе (на D: новая версия словаря — заново) */
  const GV = 'θκξπστφχψ', GF = 'εηιυ';  /* глухие (после αυ ευ — f); гласные, перед которыми γ — «й» */
  const GM = { α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 't', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'ks', ο: 'o',
    π: 'p', ρ: 'r', σ: 's', τ: 't', υ: 'i', φ: 'f', χ: 'h', ψ: 'ps', ω: 'o' };
  const fin = s => s.replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1').replace(/mb/g, 'b').replace(/nd/g, 'd').replace(/ng/g, 'g').replace(/(.)\1+/g, '$1');
  function fonGr(w) {
    const s = w.normalize('NFD').toLowerCase().replace(/([αεοη])[̀́͂]([ιυ])/g, '$1|$2')  /* τσάι, ρολόι: ударение на первой — не двугласный */
      .replace(/[̀-̇̉-ͯ]/g, '').replace(/ς/g, 'σ');  /* знак над буквой долой, кроме ¨ (ϊ ϋ — не двугласный) */
    let o = '';
    for (let x = 0; x < s.length; x++) {
      const c = s[x], d = s[x + 2] === '̈' ? '' : s[x + 1];  /* ϊ ϋ — не двугласный */
      const dv = { 'ου': 'u', 'αι': 'e', 'ει': 'i', 'οι': 'i', 'υι': 'i', 'μπ': 'b', 'ντ': 'd', 'γκ': 'g', 'γγ': 'ng', 'γχ': 'nh', 'γξ': 'nks', 'τσ': 'ts', 'τζ': 'dz' }[c + d];
      if (dv) { o += dv; x++; continue; }
      if ((c === 'α' || c === 'ε') && d === 'υ') { const n = s[x + 2]; o += (c === 'α' ? 'a' : 'e') + (!n || GV.includes(n) || !GM[n] ? 'f' : 'v'); x++; continue; }
      if (c === 'γ' && GF.includes(s[x + 1] || '')) { o += 'i'; continue; }
      o += GM[c] || '';
    }
    return fin(o);
  }
  const RM = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'io', ж: 'z', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
    п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ts', ш: 's', щ: 's', ы: 'i', э: 'e', ю: 'iu', я: 'ia' };
  const fonRu = w => fin(w.toLowerCase().replace(/дж/g, 'dz').replace(/./g, c => RM[c] || ''));
  const fonLa = w => fin(lat(w).replace(/th/g, 't').replace(/dh/g, 'd').replace(/[ck]h/g, 'h').replace(/gh/g, 'g').replace(/ph/g, 'f')
    .replace(/ou/g, 'u').replace(/ai/g, 'e').replace(/[eoy]i/g, 'i').replace(/([ae])u(?=([tkxpsfh]|$))/g, '$1f').replace(/([ae])u/g, '$1v')
    .replace(/mp/g, 'b').replace(/nt/g, 'd').replace(/gk/g, 'g').replace(/tz/g, 'dz').replace(/x/g, 'ks').replace(/[yj]/g, 'i').replace(/[cq]/g, 'k').replace(/w/g, 'v'));
  function fonIx() {  /* { k: ключи по порядку, i: номера статей } — из лемм основы и поправки */
    if (D.fon) return D.fon;
    const lem = (d, j) => { const a = d.rO[j]; let b = a; while (d.rB[b] !== 9) b++; return dec.decode(d.rB.subarray(a, b)); };
    const p = [];
    for (let i = 0; i < D.n; i++) if (!ubrana(i)) p.push([fonGr(lem(D, i)), i]);
    if (D.pp) for (let j = 0; j < D.pp.n; j++) p.push([fonGr(lem(D.pp, j)), D.n + j]);
    p.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    return D.fon = { k: p.map(x => x[0]), i: p.map(x => x[1]) };
  }
  /* указатель звучания — заранее, в простое после открытия (≈0,3 с на Маке): первый русский запрос его не ждёт */
  function fonZaranee() { if (EL) (window.requestIdleCallback || setTimeout)(() => { if (D && !D.fon) { fonIx(); mark('fon'); } }, { timeout: 4000 }); }
  function fonSearch(k, sPre) {  /* [точные, начинаются с k] — каждые по частоте */
    if (k.length < 2) return [[], []];
    const f = fonIx(); let lo = 0, hi = f.k.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (f.k[m] < k) lo = m + 1; else hi = m; }
    const ex = [], pre = [];
    for (let j = lo; j < f.k.length && f.k[j].startsWith(k) && (sPre || f.k[j] === k) && pre.length < 600; j++) (f.k[j] === k ? ex : pre).push(f.i[j]);
    return [ex.sort(byRk), pre.sort(byRk)];
  }
  /* θ в ключе — t, а на слух её пишут и «ф» («кафизо» → καθίζω; Ваше слово 12.12.2026): точного нет — каждая f (до трёх)
     пробуется и как t; совпавшее по f — первым */
  /* γ перед ε ι η υ в ключе — «й», а на слух её пишут и «г» («фагито» → φαγητό; Ваше слово 13.12.2026): точного нет —
     g перед e i пробуется и как i */
  function fonSearchTh(k, sPre) {
    const r = fonSearchF(k, sPre);
    if (r[0].length || !/g[ei]/.test(k)) return r;
    const x = fonSearchF(fin(k.replace(/g(?=[ei])/g, 'i')), sPre);
    return [[...new Set([...r[0], ...x[0]])], [...new Set([...r[1], ...x[1]])]];
  }
  /* δ в ключе — d, а на слух её пишут и «з» («лулузи» → λουλούδι; Ваше слово 15.12.2026): так же, как f — t, z пробуется как d
     (вместе с f — до трёх мест) */
  const ZAM = { f: 't', z: 'd' };
  function fonSearchF(k, sPre) {
    const r = fonSearch(k, sPre);
    if (r[0].length) return r;
    const pos = [...k].map((c, i) => ZAM[c] ? i : -1).filter(i => i >= 0).slice(0, 3);
    for (let m = 1; m < 1 << pos.length; m++) {
      const v = [...k]; pos.forEach((p, b) => { if (m >> b & 1) v[p] = ZAM[v[p]]; });
      const x = fonSearch(v.join(''), sPre); r[0].push(...x[0]); r[1].push(...x[1]);
    }
    return [[...new Set(r[0])], [...new Set(r[1])]];
  }
  function fonFraza(q, fon, sPre) {  /* фразы нет заголовком («я су») — каждое слово само: γεια, σου */
    const r = fonSearchTh(fon(q), sPre), w = q.split(/\s+/).filter(Boolean);
    if (!r[0].length && w.length > 1) r[0] = [...new Set(w.flatMap(x => fonSearchTh(fon(x), false)[0]))];
    return r;
  }
  /* --- поиск английского и итальянского русскими буквами (Ваше слово 2.01.2027: «пикче», «пиктуре» → picture) — как слышится и как
     читается по буквам. У каждого слова до трёх ключей из «звуков»: по транскрипции статьи (амер. и брит.), по буквам; у слова без
     транскрипции — по правилам чтения, у правильной формы — от леммы (bought, worked, stories ведут к статье). Запрос сравнивается с
     ключами расстоянием правки с весами: th — с, т, ф, з — одно и то же, w — в или у, немое r, беглая ə и «у» в oʊ — почти даром,
     чужая гласная дороже, чужая согласная — дорого. Место в списке — расстояние и частота слова. Всё на телефоне, без сети:
     указатель строится из словаря в фоне после открытия, кусками, чтобы экран не замирал; новых файлов не качается */
  const ZQ = 'абвгдежзийклмнопрстуфхцчшJ', ZGL = 'аеиоу';  /* буквы запроса после zRu; J — «дж» */
  /* звук ключа: за сколько он сойдёт за букву запроса (сотые), «-» — за сколько выпадает */
  const ZV0 = {
    'θ': 'с0т0ф0з5ц15в25д25', 'ð': 'з0д0в5т5с10ф20', 'ŋ': 'н0г60', 'w': 'в0у0-60', 'h': 'х0г5-40', 'R': 'р0-10', 'р': 'р0л60-70', 'j': 'й0и5-10',
    'Y': 'й0и5е15-20', 'U': 'у0в10о20-10', 'ч': 'ч0ш25т35ц25к30J40', 'J': 'J0ж10ч30з35г35д40', 'ш': 'ш0ж20с35ч30', 'ж': 'ж0ш15з25J10', 'ц': 'ц0с25з30ч30т35',
    'б': 'б0п20', 'п': 'п0б25', 'д': 'д0т15', 'т': 'т0д30', 'г': 'г0к30', 'к': 'к0г30х35', 'в': 'в0ф15у35', 'ф': 'ф0в25', 'з': 'з0с10ц30', 'с': 'с0з20ц25',
    'л': 'л0', 'м': 'м0н50', 'н': 'н0м50', 'х': 'х0г15к30', 'D': 'т0д0', 'Z': 'з0с0', 'X': 'ц0з0ж20J20',
    'A': 'а0о25е35', 'æ': 'е0а5и40', 'ʌ': 'а0о25у30е35', 'ɒ': 'о0а10у30', 'ɜ': 'е0о0у20и25а25', 'ɪ': 'и0е20у40', 'ɛ': 'е0а30и25о40', 'u': 'у0о25и40',
    'ə': 'а5е5о5и10у15-15',
    /* буквы слова — чтение «как написано» */
    'Г': 'г0-5', a: 'а0е5о20', e: 'е0и15-20', i: 'и0а35', o: 'о0а15у20', u: 'у0а10и30', y: 'и0й0а35', c: 'к0с0ч20ц10', g: 'г0J5ж15', s: 'с0з5ш40', t: 'т0д25', x: 'х0г10ф20-15', O: 'у0о5-60', E: 'и0е5'
  };
  const ZS = Object.keys(ZV0), ZI = new Map(ZS.map((c, i) => [c, i])), ZN = ZQ.length;
  const ZT = new Uint8Array(ZS.length * ZN).fill(100), ZD = new Uint8Array(ZS.length).fill(80);  /* замена [звук][буква], выпадение звука */
  ZS.forEach((c, i) => {
    const gl = 'AæʌɒɜɪɛuəaeiouyOE'.includes(c);
    if (gl) { ZD[i] = 50; for (const q of ZGL) ZT[i * ZN + ZQ.indexOf(q)] = 45; }
    for (const m of ZV0[c].matchAll(/([а-яJ-])(\d+)/g)) if (m[1] === '-') ZD[i] = +m[2]; else ZT[i * ZN + ZQ.indexOf(m[1])] = +m[2];
  });
  const ZL = Uint8Array.from(ZQ, q => q === 'й' ? 20 : ZGL.includes(q) ? 40 : 85), ZNG = ZI.get('ŋ'), ZGq = ZQ.indexOf('г');  /* лишняя буква запроса; «г» после ŋ — даром (сингинг) */
  const sdv = s => s.replace(/(.)\1+/g, '$1');
  /* запрос русскими буквами → буквы ZQ */
  const zRu = q => sdv(q.toLowerCase().replace(/[^а-яё]/g, '').replace(/дж/g, 'J').replace(/тч/g, 'ч').replace(/тс/g, 'ц').replace(LANG === 'it' ? /дз/g : /$^/, 'з').replace(/щ/g, 'ш').replace(/ы/g, 'и').replace(/э/g, 'е')
    .replace(/ю/g, 'йу').replace(/(^|[аеиоуьъй])я/g, '$1йа').replace(/(^|[аеиоуьъй])ё/g, '$1йо').replace(/я/g, 'а').replace(/ё/g, 'о').replace(/[ьъ]/g, ''));
  /* транскрипция → звуки: /ˈpɪk.t͡ʃɚ/ → пɪкчəR */
  const IPA = { a: 'A', 'ä': 'A', 'ɐ': 'A', 'ɑ': 'A', 'æ': 'æ', 'ʌ': 'ʌ', 'ɒ': 'ɒ', 'ɔ': 'ɒ', o: 'ɒ', 'ɵ': 'ɒ', 'ɜ': 'ɜ', 'ɪ': 'ɪ', i: 'ɪ', 'ɨ': 'ɪ', 'ᵻ': 'ɪ', 'ɛ': 'ɛ', e: 'ɛ', 'ʊ': 'u', u: 'u', 'ʉ': 'u', 'ᵿ': 'u', 'ə': 'ə', 'ɘ': 'ə',
    b: 'б', p: 'п', d: 'д', t: 'т', 'ɾ': 'D', g: 'г', 'ɡ': 'г', k: 'к', c: 'к', v: 'в', f: 'ф', z: 'з', s: 'с', l: 'л', 'ɫ': 'л', m: 'м', n: 'н', 'ŋ': 'ŋ', x: 'х', h: 'h', j: 'j', w: 'w', 'ʍ': 'w', 'ʋ': 'в', 'ʃ': 'ш', 'ʒ': 'ж', 'θ': 'θ', 'ð': 'ð', 'ʎ': 'лj', 'ɲ': 'нj' };
  const nemoe = s => s.replace(/р(?![AæʌɒɜɪɛuəjY])/g, 'R');  /* r не перед гласной — может не слышаться */
  const zIpa = t => sdv(nemoe(t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zäɐ-ʯæθðŋᵻᵿ]/g, '').replace(/([^aeiou])\1+/g, '$1').replace(/ts/g, 'ц').replace(/dz/g, LANG === 'it' ? 'X' : 'дз').replace(/tʃ/g, 'ч').replace(/dʒ/g, 'J')
    .replace(/ɚ/g, 'əр').replace(/ɝ/g, 'ɜр').replace(/([aɑ])[ɪi](?![ə]?ː)/g, 'AY').replace(/([aɑ])ʊ/g, 'AU').replace(/e[ɪi]/g, 'ɛY').replace(/([ɔo])[ɪi]/g, 'ɒY').replace(/[oəɔ]ʊ/g, 'ɒU').replace(/[rɹ]/g, 'р')
    .replace(/./g, c => IPA[c] || (ZI.has(c) && !/[a-z]/.test(c) ? c : ''))));
  /* по буквам: picture → пicturе… — двойные одной, sh ch th ph ck — одним звуком, остальное — буквой со всеми её чтениями */
  const BUK = { b: 'б', d: 'д', f: 'ф', h: 'h', j: 'J', k: 'к', l: 'л', m: 'м', n: 'н', p: 'п', q: 'к', r: 'р', v: 'в', w: 'w', z: 'з' };
  const zBuk = LANG === 'it' ? w => sdv(w.replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1').replace(/h/g, 'x').replace(/z/g, 'X').replace(/qu/g, 'кw').replace(/gl/g, 'Глj').replace(/gn/g, 'Гнj').replace(/[bdfj-npqrvwz]/g, c => BUK[c]))
    : w => sdv(w.replace(/[^a-z]/g, '').replace(/oo/g, 'O').replace(/ee/g, 'E').replace(/(.)\1+/g, '$1').replace(/tch|ch/g, 'ч').replace(/sh/g, 'ш').replace(/th/g, 'θ').replace(/ph/g, 'ф').replace(/ck/g, 'к').replace(/x/g, 'кs').replace(/gh/g, 'gx').replace(/qu/g, 'кw')
      .replace(/[bdfhj-npqrvwz]/g, c => BUK[c]));
  /* чтение по правилам — слову без транскрипции; грубо: огрехи гасят веса */
  const PRAV = [[/^kn|^gn/, 'н'], [/^wr/, 'р'], [/^([^aeiouy]+)y$/, '$1AY'], [/mb$/, 'м'], [/(?:ough|augh)t/g, 'ɒт'], [/igh/g, 'AY'], [/tion/g, 'шəн'], [/sion/g, 'жəн'], [/ture$/, 'чəр'], [/ous$/, 'əс'], [/dge?(?=[^a-z]|$)/g, m => m === 'dge' ? 'J' : 'д'], [/tch|ch/g, 'ч'], [/sh/g, 'ш'], [/th/g, 'θ'], [/ph/g, 'ф'],
    [/wh/g, 'w'], [/qu/g, 'кw'], [/ck/g, 'к'], [/gh/g, ''], [/x/g, 'кс'], [/oo/g, 'u'], [/e[ea]/g, 'ɪ'], [/ey$/, 'ɪ'], [/[ae][iy]/g, 'ɛY'], [/o[iy]/g, 'ɒY'], [/ou|ow/g, 'AU'], [/a[uw]/g, 'ɒ'], [/oa/g, 'ɒU'], [/ew|ue/g, 'ju'],
    [/([a-zа-я])le$/, '$1əл'], [/a([^aeiouyA-Zɐ-ʯ])e$/, 'ɛY$1'], [/i([^aeiouyA-Zɐ-ʯ])e$/, 'AY$1'], [/o([^aeiouyA-Zɐ-ʯ])e$/, 'ɒU$1'], [/u([^aeiouyA-Zɐ-ʯ])e$/, 'ju$1'], [/c(?=[eiyɪ])/g, 'с'], [/g(?=[eiy])/g, 'J'], [/e$/, ''], [/y$/, 'ɪ'],
    [/ar(?![aeiouy])/g, 'Aр'], [/[eiu]r(?![aeiouy])/g, 'ɜр'], [/g/g, 'г'], [/c/g, 'к'], [/s/g, 'с'], [/t/g, 'т'], [/a/g, 'æ'], [/e/g, 'ɛ'], [/[iy]/g, 'ɪ'], [/o/g, 'ɒ']];
  const zPrav = LANG === 'it' ? w => sdv(w.replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1').replace(/sc(?=[ei])/g, 'ш').replace(/c(?=[ei])/g, 'ч').replace(/gh/g, 'г').replace(/gl(?=i)/g, 'лj').replace(/gn/g, 'нj').replace(/g(?=[ei])/g, 'J').replace(/g/g, 'г').replace(/[cq]h?/g, 'к')
      .replace(/h/g, '').replace(/z/g, 'X').replace(/x/g, 'кс').replace(/[a-z]/g, c => ({ a: 'A', e: 'ɛ', i: 'ɪ', o: 'ɒ', u: 'u', y: 'ɪ', s: 's', t: 'т' }[c] || BUK[c])))
    : w => sdv(nemoe(PRAV.reduce((s, [a, b]) => s.replace(a, b), w.replace(/[^a-z]/g, '').replace(/j/g, 'J').replace(/([^aeiouy])\1+/g, '$1')).replace(/[bdfhk-npqrvwz]/g, c => BUK[c])));
  /* правильная форма от леммы: stopped → stop + ed, stories → story + s; неправильная — null */
  const OKON = { s: 'Z', es: 'əZ', ed: 'əD', d: 'əD', ing: 'ɪŋ', er: 'əR', est: 'əст' };
  function zForma(w, l, zl) {
    const o = w.startsWith(l) ? w.slice(l.length) : /y$/.test(l) && w.startsWith(l.slice(0, -1) + 'i') ? w.slice(l.length) : /e$/.test(l) && w.startsWith(l.slice(0, -1)) ? w.slice(l.length - 1) : null;
    if (o === null) return null;
    const e = OKON[o] || (o[0] === l[l.length - 1] && OKON[o.slice(1)]);
    return e ? zl + e : null;
  }
  const zPauza = () => new Promise(r => setTimeout(r));
  let zStroim = null;
  async function zIx() {  /* указатель: ключи подряд байтами (B, Bo), статья (I) и надбавка (S: частота, форма, чтение по буквам) */
    const d0 = D, n = d0.n + (d0.pp ? d0.pp.n : 0); if (!d0.s) await d0.sP;
    let B = new Uint8Array(1 << 20), m = 0, t0 = performance.now(), rab = 0; const Bo = [0], I = [], S = [], zv = new Map(), lem = new Set(), bylo = new Set();
    const vdoh = async () => { const t = performance.now(); if (t - t0 > 12) { rab += t - t0; await zPauza(); t0 = performance.now(); } return D === d0; };
    const klyuch = (z, i, sht) => {
      if (z.length < 2 || z.length > 28) return;
      const u = z + '\t' + i; if (bylo.has(u)) return; bylo.add(u);
      if (m + 32 > B.length) { const b = new Uint8Array(B.length * 2); b.set(B); B = b; }
      for (const c of z) B[m++] = ZI.get(c);
      Bo.push(m); I.push(i); S.push(Math.round(sht + 15 * Math.log10(rk(i) + 20)));
    };
    const frazy = [];
    for (let i = 0; i < n; i++) {
      if (!(i & 127) && !(await vdoh())) return null;
      if (ubrana(i)) continue;
      const [d, j] = src(i), a = d.rO[j]; let b = a; while (d.rB[b] !== 9) b++;
      const l = en(dec.decode(d.rB.subarray(a, b))); lem.add(l);
      const t = dec.decode(d.s.subarray(d.sO[j], Math.min(d.sO[j + 1], d.sO[j] + 320))).match(/"s":"(?:[^"\\]|\\.)*"(?:,"r":\d+)?,"i":"([^"]+)"/);
      if (!t && /\s/.test(l)) { frazy.push([l, i]); continue; }
      const zz = t ? (t[1].match(/\/[^/]+\//g) || [t[1]]).map(zIpa) : [zPrav(l)];
      if (!zv.has(l)) zv.set(l, zz[0]);
      zz.forEach(z => { klyuch(z, i, 0); if (t && /^kn/.test(l)) klyuch('к' + z, i, 8); }); klyuch(zBuk(l), i, 8);
      if (t && rk(i) < 1500) klyuch(zPrav(l), i, 6);  /* у частых служебных в словаре слабая форма: my — /mɪ/ */
    }
    for (let x = 0; x < frazy.length; x++) {  /* выражения — из звуков своих слов: «гив ап» → give up */
      if (!(x & 127) && !(await vdoh())) return null;
      const [l, i] = frazy[x], w = l.split(' '); if (w.length > 4) continue;
      klyuch(sdv(w.map(y => zv.get(y) || zPrav(y)).join('')), i, 10);
    }
    for (const [d, sm] of [[d0, 0], [d0.pp, d0.n]]) if (d) {  /* формы: went, children, worked → своя статья */
      const g = d.g, N = g.Ko.length - 1;
      for (let j = 0; j < N; j++) {
        if (!(j & 127) && !(await vdoh())) return null;
        const w = dec.decode(g.K.subarray(g.Ko[j], g.Ko[j + 1])); if (lem.has(w) || !/^[a-zà-ÿ'-]+$/.test(w)) continue;
        for (let p = g.Po[j], k = 0; p < g.Po[j + 1] && k < 2; p++) {
          const i = g.P[p] + sm; if (ubrana(i)) continue; k++;
          const l = en(baza(row(i).l)), f = LANG === 'en' && zv.has(l) ? zForma(w, l, zv.get(l)) : null;
          if (f) klyuch(f, i, 12); else { klyuch(zPrav(w), i, 12); klyuch(zBuk(w), i, 16); }
        }
      }
    }
    if (D !== d0) return null;
    zamer.zvuk = Math.round(rab + performance.now() - t0);  /* мс работы, без пауз */
    return d0.zix = { B: B.slice(0, m), Bo: Uint32Array.from(Bo), I: Uint32Array.from(I), S: Uint16Array.from(S) };
  }
  function zGotov() {  /* строить один раз на версию словаря; готово — открытый список с русским запросом перерисуется */
    if (EL || !D || D.zix || zStroim) return;
    zStroim = zIx().catch(e => { console.warn('slovar: поиск по звучанию', e); return 0; }).then(r => { zStroim = null; if (r) window.dispatchEvent(new CustomEvent('slovar-zvuk', { detail: LANG })); else if (r === null) zGotov(); });
  }
  /* → [близкое — до трёх частых слов, почти без расхождений; всё созвучное, в том числе по началу слова] — номера статей, лучшие первыми */
  function zSearch(q) {
    const k = Uint8Array.from(zRu(q), c => ZQ.indexOf(c)), K = k.length;
    if (!D.zix) { zGotov(); return [[], []]; }
    if (K < 2) return [[], []];
    const { B, Bo, I, S } = D.zix, W = K + 1, H = new Uint16Array(W * 32), por = Math.min(15 + 12 * K, 130), por1 = 6 + 5 * K, best = new Map(), bliz = new Map();
    const luchshe = (M, i, s) => { const b = M.get(i); if (b === undefined || s < b) M.set(i, s); }, ids = M => [...M].sort((a, b) => a[1] - b[1] || byRk(a[0], b[0]));
    for (let x = 0; x < K; x++) H[x + 1] = H[x] + ZL[k[x]];
    for (let j = 0; j < I.length; j++) {
      const a = Bo[j], n = Bo[j + 1] - a;
      let pre = 999, hv = 0, y = 1;
      for (; y <= n; y++) {
        const c = B[a + y - 1], r = y * W, p = r - W, del = ZD[c], t = c * ZN;
        let mn = H[r] = H[p] + del;
        for (let x = 0; x < K; x++) {
          const u = k[x]; let v = H[p + x] + ZT[t + u]; const v2 = H[p + x + 1] + del, v3 = H[r + x] + (u === ZGq && c === ZNG ? 5 : ZL[u]);
          if (v2 < v) v = v2; if (v3 < v) v = v3;
          H[r + x + 1] = v; if (v < mn) mn = v;
        }
        if (mn > por) break;
        if (H[r + K] < pre) { pre = H[r + K]; hv = n - y; }  /* запрос кончился, слово — ещё нет: набрано начало */
      }
      let s = y > n ? H[n * W + K] : 999;
      if (s <= por1 && rk(I[j]) < 12000) luchshe(bliz, I[j], s + S[j]);
      if (K > 2 && hv) s = Math.min(s, pre + 30 + 4 * hv);
      if (s <= por + 40) luchshe(best, I[j], s + S[j]);
    }
    const out = ids(best), predel = out.length ? out[0][1] + 60 : 0;
    return [ids(bliz).slice(0, 3).map(x => x[0]), out.filter(x => x[1] <= predel).slice(0, 40).map(x => x[0])];
  }
  function search(q) {
    q = chist(q.trim()); if (!q) return [];
    if (!EL && !isRu(q)) return searchEn(q);
    if (isGr(q)) {  /* сначала точное (заголовок, затем форма — так сложено в файле), потом начало слова — всё по частоте */
      let k = gr(q);
      if (/\s/.test(k) && !exactAll('g', k).length) { const w = k.split(/\s+/).map(chist).filter(x => x && !AUX.has(x)); if (w.length) k = w[w.length - 1]; }
      let ex = exactAll('g', k);
      if (D.pp && ex.some(i => i >= D.n)) {  /* есть статьи поправки — заново: сначала заголовок, потом по частоте */
        const z = new Map(ex.map(i => [i, gr(baza(row(i).l)) !== k]));
        ex = ex.sort((a, b) => z.get(a) - z.get(b) || byRk(a, b));
      }
      return [...new Set([...ex, ...[...prefixAll('g', k, 600, new Set())].sort(byRk)])];
    }
    if (isRu(q)) {
      const words = ru(q).split(/[^а-яa-z-]+/).filter(w => w.length > 1 && !STOP.has(w));
      if (!words.length) return EL ? fonFraza(q, fonRu, true).flat() : zSearch(q)[1];
      let common = null;
      for (const w of words) {
        const s = prefixAll('ru', w, 400, new Set(exactAll('ru', w)));
        common = common ? new Set([...common].filter(i => s.has(i))) : s;
      }
      const w = words[0], whole = new RegExp('(^|[^а-яa-z])' + w.replace(/[-]/g, '\\-') + '($|[^а-яa-z])');
      const score = i => {  /* 0 — слово стоит первым в первом значении; 1 — первым в каком-то значении; 2 — целым словом; 3 — началом слова */
        const z = row(i).z; let best = 3;
        for (let j = 0; j < z.length; j++) {
          const t = ru(z[j]).replace(/\([^)]*\)/g, '').trim();
          const first = t.split(/[,;]/)[0].trim();
          if (first === w || first.startsWith(w + ' ')) return j === 0 ? 0 : 1;
          if (best > 2 && whole.test(t)) best = 2;
        }
        return best;
      };
      const sc = new Map([...(common || [])].map(i => [i, score(i)]));
      const out = [...sc.keys()].sort((a, b) => sc.get(a) - sc.get(b) || byRk(a, b));
      if (!EL) {  /* сначала значения, где запрос — слово целиком (до пяти), затем до трёх слов, что почти так звучат или пишутся, затем
          прочие значения, в конце — созвучное вольнее: недописанное русское слово («соба») ведёт к собаке, как и раньше */
        const [bl, vse] = zSearch(q);
        if (!out.length) return vse;
        const gl = out.filter(i => sc.get(i) < 2).slice(0, 5);
        return [...new Set([...gl, ...bl, ...out, ...vse])];
      }
      /* греческое русскими буквами: сначала значения, где запрос — целое слово («мама», «дом»), потом греческие слова, что так
         звучат («боро» → μπορώ), потом значения, где запрос — начало слова («бороться»); начало греческого слова — когда
         целым словом в значениях не нашлось */
      const sil = out.filter(i => sc.get(i) < 3), sl = out.filter(i => sc.get(i) === 3);
      const [fe, fp] = fonFraza(q, fonRu, !sil.length);
      return [...new Set([...sil, ...fe, ...sl, ...fp])];
    }
    const k = lat(q), ex = new Set(exactAll('la', k)), s = prefixAll('la', k, 600, new Set(ex));
    const out = [...s].sort((a, b) => ex.has(b) - ex.has(a) || byRk(a, b));
    const [fe, fp] = fonFraza(q, fonLa, !out.length);  /* латиница не по Викисловарю (ipsos, kalimera) — по звучанию */
    return [...new Set([...out, ...fe, ...fp])];
  }

  /* --- звук: Azure из хранилища (в кэш), иначе голос телефона --- */
  /* скорость голоса: Azure — playbackRate с сохранением высоты (как у фраз Экмафиси), голос телефона — rate */
  const skorost = () => { const v = +readJ(SKOR); return v >= 0.5 && v <= 1.5 ? v : 0.9; };  /* ползунок 0,6–1,2 (решение 25.11.2026) */
  const VRE = new RegExp('^' + LANG + '(-|_|$)', 'i');  /* голос телефона: у английского — сначала en-US (как Azure), потом любой en */
  const elVoice = () => { const vs = (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(v => VRE.test(v.lang));
    return (!EL && vs.find(v => /^en[-_]US/i.test(v.lang))) || vs[0]; };
  /* что сказать: два-три артикля на выбор — один, мужской, если есть (ο/η γιατρός → ο γιατρός); так же — tools/azure_golos.py skazat и функция golos */
  const ART = /^((?:ο|η|το|οι|τα)(?:\/(?:ο|η|το|οι|τα))+)\s/;
  const sayText = t => {
    t = t.normalize('NFC').replace(/\s+/g, ' ').trim();
    const m = t.match(ART);
    if (m) { const v = m[1].split('/'); t = ['ο', 'οι', 'η', 'το', 'τα'].find(a => v.includes(a)) + t.slice(m[1].length); }
    return t.replace(/\//g, ' ').replace(/\s+/g, ' ').trim();
  };
  function phoneVoice(text) {
    const v = elVoice(); if (!v) return false;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = skorost();
    speechSynthesis.speak(u); return true;
  }
  async function zaprosKey(golos, text) {  /* тот же отпечаток считает функция golos (supabase/functions/golos) */
    const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(golos + '|' + text)));
    return [...b].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
  }
  /* голоса озвучки по нажатию — те же папки, что смотрит функция golos (YAZ.est), лучший первым: el — ElevenLabs Crhysa
     (с 08.12.2026) и прежняя Matilda, прежняя Azure Athina, Google Leda; en — Google Leda (28.11.2026), Matilda — только озвученное заранее (tools/soberi_zvuk.py) */
  const ZGOLOSA = { el: ['crhysa', 'matilda', 'athina', 'leda'], en: ['matilda', 'leda'] }[LANG] || [];
  const zaprosPut = async (golos, text) => `${LANG}/zvuk-zapros/${golos}/${await zaprosKey(golos, text)}.mp3`;
  async function cached(k, get) {  /* из кэша звука; нет — get() из сети и в кэш */
    const c = await caches.open(ZCACHE);
    let r = await c.match(k);
    if (!r) {
      if (!navigator.onLine) return null;
      try { r = await get(); } catch (e) { console.warn('slovar: звук', e); return null; }
      if (!r || !r.ok) return null;
      await c.put(k, r.clone());
    }
    return r.blob();
  }
  /* прежний голос → Crhysa по нажатию (Ваше слово 12.12.2026). Примеры, уже переозвученные Crhysa на месте Athina
     (el/zvuk-prim/athina/<z>.mp4), — список el/zvuk-prim/eleven.json (tools/eleven_naslukh.py upload); прочие примеры и все
     слова (el/zvuk-slov/athina) — прежний голос: сначала функция golos со staroe (переозвучит, если цикл ElevenLabs
     позволяет), не вышло — свой прежний файл. */
  let CRHYSA = null, pereDo = 0;
  const crhysaZ = () => CRHYSA || (CRHYSA = (EL && window.EK && EK.content
    ? EK.content(`${LANG}/zvuk-prim/eleven.json`, true).then(r => r.json()).then(d => new Set(d.crhysa || []))
    : Promise.resolve(new Set())).catch(() => new Set()));
  async function vid(path) {  /* 'novyj' — пример Crhysa, 'staryj' — прежний голос, '' — прочее (английский, не пример) */
    if (!EL || !path) return '';
    if (path.includes('/zvuk-slov/')) return 'staryj';
    const z = (path.match(/\/zvuk-prim\/athina\/([0-9a-f]+)\.mp4$/) || [])[1];
    return !z ? '' : (await crhysaZ()).has(z) ? 'novyj' : 'staryj';
  }
  /* ключ кэша примера Crhysa — свой: прежний звук Athina под тем же именем файла мог остаться в кэше телефона */
  const novyjKey = path => ckey(path) + '?g=crhysa';
  async function azureBlob(text, path) {
    const v = await vid(path);
    if (path && v !== 'staryj') { const b = await cached(v === 'novyj' ? novyjKey(path) : ckey(path), () => EK.remote(path)); if (b) return b; }
    /* итальянский: только заранее озвученное Azure, иначе голос телефона — ElevenLabs и Google на него не тратятся */
    if (ZGOLOSA.length && window.EK && EK.golos && window.crypto && crypto.subtle) {
      /* уже скачанное — в кэше под голосом, которым озвучено: ищем по всем голосам языка; у греческого прежний голос
         (не Crhysa) из кэша играем, только если переозвучить не вышло */
      const c = await caches.open(ZCACHE), t = sayText(text);
      let staryj = null, staryjG = '';
      for (const g of ZGOLOSA) {
        const r = await c.match(ckey(await zaprosPut(g, t)));
        if (r) { if (!EL || g === ZGOLOSA[0]) return r.blob(); staryj = r; staryjG = g; break; }
      }
      const sprosit = navigator.onLine && (!(staryj || v === 'staryj') || Date.now() > pereDo);
      if (sprosit) try {
        const z = await EK.golos(text, LANG, v === 'staryj' && !staryj ? { staroe: true } : null);  /* { url, golos } или { net } */
        if (z && z.url && !(staryj && z.golos === staryjG)) {
          const p = z.golos ? await zaprosPut(z.golos, t) : (decodeURIComponent(z.url).match(/\/content\/([^?]+\.mp3)/) || [])[1];
          const r = await fetch(z.url);
          if (r.ok) {
            if (p) await c.put(ckey(p), r.clone());  /* ключ — по голосу из ответа, не по своему: иначе голоса перепутаются */
            return r.blob();
          }
        } else if (EL) pereDo = Date.now() + 10 * 60e3;  /* переозвучить не вышло (мал остаток) — 10 мин не спрашиваем, играем прежнее */
      } catch (e) { console.warn('slovar: звук', e); }
      if (staryj) return staryj.blob();
    }
    return v === 'staryj' ? cached(ckey(path), () => EK.remote(path)) : null;
  }
  async function play(text, path, btn) {  /* text — что сказать; path — заранее озвученный файл в хранилище или null */
    const key = LANG + '|' + (path || '') + '|' + text;
    if (ZV.key === key && ZV.gruzit) return;  /* то же ещё грузится — ждём его, второй раз не просим */
    if (ZV.key === key && ZV.audio && !ZV.audio.paused) { ZV.audio.currentTime = 0; return; }  /* то же звучит — с начала */
    zvStop();
    document.dispatchEvent(new CustomEvent('ek-zvuk', { detail: 'slv' }));
    const tok = ZV.tok;
    ZV.key = key; ZV.gruzit = true; ZV.btn = btn || null;
    btn && btn.classList.add('on');
    const done = () => { btn && btn.classList.remove('on'); if (ZV.tok === tok) { ZV.btn = null; ZV.key = ''; } };
    let b = null;
    try { b = await azureBlob(text, path); } catch (e) { console.warn('slovar: звук', e); }
    if (ZV.tok !== tok) return;  /* пока грузилось, нажали другое (или то же погасили) — этот звук не нужен */
    ZV.gruzit = false;
    if (b) {
      const a = ZV.audio = new Audio(URL.createObjectURL(b));
      a.preservesPitch = a.webkitPreservesPitch = true;
      a.defaultPlaybackRate = a.playbackRate = skorost();
      a.onended = a.onerror = () => { if (ZV.audio === a) ZV.audio = null; done(); };
      try { await a.play(); return; } catch (e) { console.warn('slovar: звук', e); if (ZV.audio === a) ZV.audio = null; }
    }
    if (!phoneVoice(text)) { done(); btn && (btn.title = `Нет голоса Azure и ${YAZ.rod} голоса на телефоне`); return; }
    setTimeout(done, 900);
  }


  /* --- вид --- */
  const CSS = `
.slv { display: grid; gap: 14px; }
.slv > *, .slv-lev > *, .slv-art > *, .slv-art li, .slv-ph > div { min-width: 0; }  /* ни одно длинное слово не делает страницу шире экрана: сетка ужимается, слово переносится */
.slv-q { width: 100%; font: var(--t-l) var(--f-ui); padding: 12px 14px; border: 1px solid var(--line); border-radius: var(--r-m); background: var(--card); color: var(--ink); }
.slv-q:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
.slv-st { font-size: var(--t-s); color: var(--muted); margin: 0; }
.slv-st:empty { display: none; }
.slv-bar { height: 4px; border-radius: 2px; background: var(--line); overflow: hidden; }
.slv-bar i { display: block; height: 100%; width: 0; background: var(--accent); transition: width .2s; }
.slv-list { display: grid; background: var(--card); border: 1px solid var(--line); border-radius: var(--r-l); overflow: hidden; }
.slv-list:empty { display: none; }
.slv-list h3 { margin: 0; padding: 10px 14px 4px; font-size: var(--t-xs); letter-spacing: .06em; text-transform: uppercase; color: var(--muted); font-weight: 700; }
.slv-list button { display: grid; gap: 1px; text-align: left; border: 0; border-top: 1px solid var(--line); background: none; color: var(--ink); padding: 10px 14px; font: inherit; cursor: pointer; }
.slv-list h3 + button { border-top: 0; }
.slv-list button:active { background: var(--accent-soft); }
.slv-list .w { font: var(--t-l)/1.25 var(--f-el); }
.slv-li-star { display: inline-block; width: .78em; height: .78em; margin-left: .35em; color: var(--accent); vertical-align: .02em; }
.slv-li-star svg { display: block; width: 100%; height: 100%; fill: currentColor; }
.slv-list .t { font-size: var(--t-s); color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.slv-list .more { text-align: center; color: var(--accent); font-weight: 600; }
.slv-art { overflow-wrap: break-word; background: var(--card); border: 1px solid var(--line); border-radius: var(--r-l); padding: 16px; display: grid; gap: 12px; }
.slv.android .slv-back { display: none; }  /* на Android — системный жест «назад» */
/* компьютер: «← к списку» («к поиску», «назад», «к фразе») не нужна — ⌘← / Alt+← (Ваше слово 12.12.2026; в Экмафиси так с 09.12 у карточки слова) */
@media (hover: hover) and (pointer: fine) { .slv .slv-bl { display: none; } }
.slv-link { border: 0; background: none; padding: 0; font: inherit; color: var(--accent); text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
.slv-back { justify-self: start; border: 0; background: none; color: var(--accent); font: 600 var(--t-s) var(--f-ui); padding: 0; cursor: pointer; }
.slv-row { display: flex; gap: 8px; align-items: center; }
.slv-etytop { display: flex; align-items: center; gap: 8px; min-height: 40px; }
/* часы истории — в строке поиска, перед шестерёнкой (Ваше слово 12.12.2026): отдельной полосой над статьёй о происхождении
   они сдвигали её вниз, на крупном шрифте — заметно */
.slv-row .slv-hist { flex: none; border: 0; background: none; color: var(--muted); padding: 8px; display: inline-flex; border-radius: var(--r-m); cursor: pointer; }
.slv-row .slv-hist:last-child { margin-right: -8px; }  /* шестерёнки нет (Экмафиси) — к краю, как она */
.slv-row .slv-hist svg { width: 22px; height: 22px; }
.slv-hh { margin: 0; font: 700 var(--t-xl)/1.2 var(--f-ui); }
.slv-art .slv-hl { border: 0; border-radius: 0; background: none; }
.slv-hl button { padding: 10px 0; }
.slv-hl button:first-child { border-top: 0; }
.slv-hl .w { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.slv-hl .w .r { font: var(--t-s) var(--f-ui); color: var(--muted); }
.slv-hl .t { white-space: normal; }
.slv-hl p { margin: 0; padding: 12px 14px; color: var(--muted); }
.slv-row .slv-q { flex: 1; min-width: 0; }
/* заголовок — всегда одна строка (решение 16.11.2026): слово с артиклями и 🔊 (значок таблиц и звезда ушли 25.11.2026). Значки — в em от строки;
   кегль слова растёт с масштабом, пока влезает, дальше его ужимает fitHead — не мельче основного текста.
   min-width: 0 и contain: inline-size — иначе слово в одну строку распирает сетку страницы шире экрана (на 375 px с шрифтом +5
   было 457–581 px), и Chrome показывает её «увеличенной». То же у строки под словом (.slv-meta) */
.slv-head { contain: inline-size; display: flex; align-items: center; gap: .3em; font: 600 var(--t-3xl)/1.15 var(--f-el); }
.slv-head h1 { flex: 0 1 auto; min-width: 0; margin: 0; font: inherit; white-space: nowrap; overflow: hidden; }
.slv-hom { font-size: .5em; line-height: 0; vertical-align: .9em; margin-left: .06em; }  /* омоним: θείος¹, θείος² */
.slv-head h1.wrap { white-space: normal; overflow-wrap: break-word; }  /* сначала по пробелу после артикля */
/* слово с таблицами — нажимается, но не подчёркивается (Ваше слово 10.12.2026; был тонкий пунктир); на экране таблиц — цветом
   (касание — назад к статье) */
.slv-head h1.slv-tb1 { cursor: pointer; padding-bottom: .14em; -webkit-tap-highlight-color: transparent; border-radius: 4px; }
.slv-head h1.slv-tb1.on { color: var(--accent); }
.slv-head h1.slv-tb1:active { background: var(--accent-soft); }
.slv-head h1 + button { margin-left: auto; }  /* значки (Е/П, 🔊) — к правому краю */
.slv-say { flex: none; width: 1.15em; height: 1.15em; border: 0; border-radius: .26em; background: var(--accent-soft); color: var(--accent); display: inline-grid; place-items: center; padding: 0; cursor: pointer; font-size: inherit; }
.slv-say svg { width: 62%; height: 62%; }
.slv-kop { flex: none; width: 1.15em; height: 1.15em; border: 0; border-radius: .26em; background: none; color: var(--muted); display: inline-grid; place-items: center; padding: 0; cursor: pointer; font-size: inherit; -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; user-select: none; }
.slv-kop svg { width: 54%; height: 54%; }
.slv-kop:active { background: var(--accent-soft); } .slv-kop.ok { color: var(--g); }
@media (hover: hover) { .slv-kop:hover { background: var(--accent-soft); } }
.ety-h { display: flex; align-items: center; gap: .3em; font-size: var(--t-3xl); }
.ety-h .slv-kop { margin-left: auto; }
.slv-say.on { background: var(--accent); color: var(--accent-ink); }
/* строка под словом — всегда одна: часть речи (цветная подложка), транскрипция, частота; не влезает — кегль не растёт */
.slv-meta { contain: inline-size; margin: -10px 0 -6px; padding: 6px 6px 6px 0; font-size: var(--t-s); color: var(--muted); display: flex; align-items: center; gap: 10px; white-space: nowrap; overflow: hidden; }
.slv-meta.fit { font-size: 14px; }
.slv-meta > * { flex: none; }
.slv-meta.cut .ipa { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.slv-meta .ipa { font-family: var(--f-el); }
.slv-meta .fr { display: inline-flex; align-items: center; gap: 4px; font-variant-numeric: tabular-nums; }
.slv-meta .fr svg { width: 1.05em; height: 1.05em; }
.slv-pos { border-radius: var(--r-s); padding: 1px 7px; font-weight: 700; background: var(--paper); color: var(--ink); }
.slv-pos[data-c=v] { background: light-dark(#dcf1e3, #173a28); color: light-dark(#1c6a3a, #86dca8); }
.slv-pos[data-c=n] { background: light-dark(#fbe1de, #42201d); color: light-dark(#a8322a, #f4a097); }
.slv-pos[data-c=a] { background: light-dark(#fbefc4, #3f3413); color: light-dark(#6e5100, #f0cd5c); }
.slv-pos[data-c=d] { background: light-dark(#dcecf7, #15334a); color: light-dark(#145a85, #7cc3ec); }
.slv-pos[data-c=p] { background: light-dark(#ece3f8, #2f2442); color: light-dark(#5b3596, #c4a8f0); }
.slv-pos[data-c=r] { background: light-dark(#d9f1ee, #13383a); color: light-dark(#11655c, #7dd8cc); }
.slv-pos[data-c=c] { background: light-dark(#e5e9ef, #273140); color: light-dark(#3f4d5e, #b6c3d3); }
.slv-pos[data-c=q] { background: light-dark(#fde6d4, #42291a); color: light-dark(#93460d, #f4b07c); }
.slv-pos[data-c=m] { background: light-dark(#e2e5fb, #23284a); color: light-dark(#33409a, #a9b4f2); }
.slv-pos[data-c=t] { background: light-dark(#efe8e1, #362d25); color: light-dark(#5e4a37, #d6c2ad); }
.slv-pos[data-c=i] { background: light-dark(#fbe1ee, #43202f); color: light-dark(#9a2b62, #f2a3c8); }
.slv-pos[data-c=pp] { background: light-dark(#ecf0d8, #2f3519); color: light-dark(#56651a, #c6d886); }
/* подсказка по долгому нажатию на значок («История просмотров», «В избранное») */
.slv-tip { position: fixed; z-index: 30; max-width: 70vw; background: var(--ink); color: var(--paper); font: 600 var(--t-s) var(--f-ui); padding: 6px 10px; border-radius: var(--r-m); pointer-events: none; box-shadow: 0 4px 16px rgb(0 0 0 / .25); }
/* греческое в статье и списке — без выделения: касание не зовёт подсказки Google (Touch to Search), как .w в Экмафиси */
.slv-art [lang="el"], .slv-art [lang="en"], .slv-list .w { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
/* греческое слово в примере и выражении — касание открывает его статью (решение 17.11.2026); без подчёркивания, нажатие — подложкой */
.slv-w { cursor: pointer; border-radius: 3px; -webkit-tap-highlight-color: transparent; }
.slv-w:active, .slv-w.on { background: var(--accent-soft); }
.slv-head button { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
/* название блока: греческое и русское одним кеглем, разным начертанием (27.11.2026; было — русское мелкое, «тулилось» к греческому);
   у глагола русское — только на широком (на телефоне не влезало, 25.11.2026); не влезает в строку — переносится целиком */
/* auto-fit, не auto-fill: пустые столбцы схлопываются — одна таблица (склонение) во всю ширину, формы в строку (Ваше слово 09.12.2026) */
.slv-tbs { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); container-type: inline-size; }
.slv-tbs h2.slv-voice { grid-column: 1 / -1; margin: 8px 0 -4px; display: flex; align-items: center; gap: .5em; }
.slv-tbs h2.slv-voice .slv-exsay { margin: 0; top: 0; font-size: var(--t-m); }
/* заголовок строки или столбца таблицы — касание читает его формы (10.12.2026); без подчёркивания, нажатие — подложкой, звучит — цветом */
.slv-tbsay { cursor: pointer; -webkit-tap-highlight-color: transparent; border-radius: 4px; }
.slv-tbsay:active { background: var(--accent-soft); }
.slv-tbsay.on { color: var(--accent); }
.slv-tb b.sk-u { font-weight: inherit; color: inherit; text-decoration: none; }  /* сдвинувшееся ударение — только цветом (12.12.2026) */
.slv-tb b.sk-u.sk-sh { color: var(--accent); }
.slv-wiki { margin: 20px 0 0; font-size: var(--t-xs, 12px); color: var(--muted); }
.ety-on .ety-shapka h2 { cursor: pointer; -webkit-tap-highlight-color: transparent; }
.pv-in { margin: 4px 0 8px; }
.pv-art { border-top: 1px solid var(--line); padding-top: 10px; }
.sk-tiprow { margin-top: 12px; }
.slv-tb { border: 1px solid var(--line); border-radius: var(--r-m); padding: 10px 12px; overflow-x: auto; }
.slv-tb h3 { margin: 0 0 6px; display: flex; flex-wrap: wrap; align-items: baseline; column-gap: .6em; font: 700 var(--t-m)/1.3 var(--f-el); }
.slv-tb h3 .ru { font: 400 var(--t-m)/1.3 var(--f-ui); color: var(--muted); }
@container (max-width: 439px) { .slv-tbg h3 .ru { display: none; } }
.slv-tbp thead th { font-weight: 600; }
.slv-fn { display: block; color: var(--accent); font: 600 var(--t-s)/1.3 var(--f-ui); margin-bottom: 2px; }
.slv-tbstr { grid-column: 1 / -1; display: grid; gap: 4px; padding: 2px 2px 0; }
.slv-tbstr p { margin: 0; font-size: var(--t-m); }
.slv-tbstr .k { color: var(--muted); }
.slv-tbstr [lang="el"] { font: var(--t-l) var(--f-el); }
.slv-tbstr small { font-size: inherit; color: var(--muted); }
/* переключатель залога Е/П — рядом с 🔊, оба в высоту строки заголовка (27.11.2026) */
.slv-zal { flex: none; width: 1.15em; height: 1.15em; border: 0; border-radius: .26em; background: var(--accent-soft); color: var(--accent); padding: 0; cursor: pointer; display: inline-grid; place-items: center; font-size: inherit; -webkit-tap-highlight-color: transparent; }
.slv-zal span { font: 700 .56em/1 var(--f-ui); }
.slv-zal:active { background: var(--accent); color: var(--accent-ink); }
/* шеврон «наверх» — когда прокрутили вниз (27.11.2026): над страницей сверху посередине, плавно к началу */
.slv-up { position: fixed; z-index: 6; top: calc(10px + env(safe-area-inset-top)); left: 50%; transform: translate(-50%, -6px); width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--accent); color: var(--accent-ink); display: grid; place-items: center; padding: 0; cursor: pointer; box-shadow: 0 3px 12px rgb(0 0 0 / .16); opacity: 0; pointer-events: none; transition: opacity .18s, transform .18s; -webkit-tap-highlight-color: transparent; }
.slv-up.on { opacity: 1; pointer-events: auto; transform: translate(-50%, 0); }
.slv-up svg { width: 22px; height: 22px; }
.slv-tb table { border-collapse: collapse; width: 100%; font: var(--t-m)/1.35 var(--f-el); }
.slv-tb th { text-align: left; font: 600 var(--t-xs) var(--f-ui); color: var(--muted); padding: 5px 8px 3px 0; white-space: nowrap; vertical-align: top; }
.slv-tb tbody th { width: 5.6em; }  /* столбец форм — на одном месте во всех блоках */
.slv-tb thead th { font-weight: 700; }
.slv-tb td { padding: 3px 8px 3px 0; vertical-align: top; }
.slv-tb small { font-size: inherit; color: var(--muted); }
.slv-tbwait { color: var(--muted); }
.slv-tbnote { grid-column: 1 / -1; margin: 0; color: var(--muted); font-size: var(--t-s); }
.slv-nota { display: grid; gap: 8px; }
.slv-nota:empty { display: none; }
.slv-note.slv-f4 { font: var(--t-l)/1.45 var(--f-el); }
/* звезда избранного — в строке под словом, справа, кеглем строки (25.11.2026); касание шире самой звезды */
.slv-star { flex: none; margin: -6px -6px -6px auto; width: calc(1.2em + 12px); height: calc(1.2em + 12px); border: 0; background: none; color: var(--muted); display: inline-grid; place-items: center; padding: 0; cursor: pointer; font-size: inherit; -webkit-tap-highlight-color: transparent; }
.slv-star svg { width: 1.2em; height: 1.2em; }
.slv-star.on { color: var(--accent); }
.slv-star.on svg { fill: currentColor; }
/* избранное — звезда в поле поиска справа (28.11.2026, вместо вкладок «История · Избранные» над списком): видна, когда есть избранные
   и поле пустое (с набранным словом справа — крестик очистки); поле ужимается под неё. Нажата — под строкой избранные, ещё раз — история */
.slv-qw { position: relative; flex: 1; min-width: 0; display: flex; }
.slv-qw.iz .slv-q { padding-right: calc(1.4em + 20px); }
.slv-izq { position: absolute; top: 50%; right: 4px; transform: translateY(-50%); width: calc(1.4em + 14px); height: calc(1.4em + 14px); font-size: var(--t-l); border: 0; border-radius: var(--r-m); background: none; color: var(--muted); display: none; place-items: center; padding: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
.slv-qw.iz .slv-izq { display: grid; }
.slv-izq svg { width: 1.15em; height: 1.15em; }
.slv-izq[aria-pressed="true"] { color: var(--accent); }
.slv-izq[aria-pressed="true"] svg { fill: currentColor; }
.slv-izq:active { background: var(--accent-soft); }
.slv-var { margin: -6px 0 0; font-size: var(--t-s); color: var(--muted); }
.slv-note { margin: 0; font-size: var(--t-s); background: var(--paper); border-radius: var(--r-m); padding: 8px 12px; }
.slv-z { margin: 0; padding-left: 24px; display: grid; gap: 12px; }
.slv-z .ru { font-size: var(--t-l); font-weight: 600; }
.slv-z .lb { font-style: italic; color: var(--muted); font-weight: 400; margin-right: 4px; }
.slv-ex { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 4px; }
.slv-ex li { padding-left: 10px; border-left: 2px solid var(--line); }
.slv-ex .e { font: var(--t-m)/1.4 var(--f-el); }
/* 🔊, звезда и «tatoeba» у примера — посередине строки, одной высоты (Ваше слово 10.12.2026; 🔊 был 1.6em и ниже строки) */
.slv-exsay { border: 0; background: var(--accent-soft); color: var(--accent); width: 1.35em; height: 1.35em; border-radius: .3em; padding: 0; margin-left: .35em; display: inline-grid; place-items: center; vertical-align: middle; position: relative; top: -.08em; cursor: pointer; font-size: var(--t-m); }
.slv-exsay svg { width: 64%; height: 64%; }
.slv-exsay.on { background: var(--accent); color: var(--accent-ink); }
.slv-exstar { border: 0; background: none; color: var(--muted); width: 1.35em; height: 1.35em; padding: 0; margin-left: .2em; display: inline-grid; place-items: center; vertical-align: middle; position: relative; top: -.08em; cursor: pointer; font-size: var(--t-m); -webkit-tap-highlight-color: transparent; }
.slv-exstar svg { width: 80%; height: 80%; }
.slv-exstar.on { color: var(--y); }
.slv-exstar.on svg { fill: currentColor; }
.slv-ex .r { display: block; color: var(--muted); font-size: var(--t-s); }
.slv-src { font-size: var(--t-xs); font-weight: 700; color: var(--muted); border: 1px solid var(--line); border-radius: 4px; padding: 0 4px; margin-left: 6px; white-space: nowrap; vertical-align: middle; position: relative; top: -.08em; }
.slv-art h2 { margin: 6px 0 0; font-size: var(--t-xs); letter-spacing: .06em; text-transform: uppercase; color: var(--muted); font-weight: 700; }
/* «Παθητική φωνή γράφομαι 🔊» — заголовок блока страдательного залога; форма — греческим кеглем строки, без прописных */
/* одна строка по общей базовой линии; подпись — плашкой акцента, над блоком — черта: видно, что ниже другой залог (Ваше слово 15.12.2026) */
.slv-art h2.slv-psh { display: flex; align-items: baseline; gap: .55em; flex-wrap: wrap; margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--line); }
.slv-psh > span:first-child { background: var(--accent-soft); color: var(--accent); border-radius: 4px; padding: .2em .55em; white-space: nowrap; }
.slv-psh .f { font: 600 var(--t-l)/1.2 var(--f-el); letter-spacing: 0; text-transform: none; color: var(--ink); }
.slv-psh .slv-link.f { color: var(--accent); text-decoration: none; }
.slv-psh .slv-exsay { margin: 0; top: 0; align-self: center; }
/* пояснение под ссылкой, когда «страдательный» — другой глагол (καθίζω → κάθομαι; 12.12.2026) */
.slv-psp { margin: 2px 0 0; font-size: var(--t-s); line-height: 1.45; color: var(--muted); }
.slv-psp [lang] { font-family: var(--f-el); color: var(--ink); }
.slv-ph { display: grid; gap: 6px; }
.slv-ph div { font-size: var(--t-s); }
.slv-ph .e { font: var(--t-m) var(--f-el); }
.slv-ph .lb { font-style: italic; color: var(--muted); }
/* памятка (app/pamyatki.js): карточка цвета заметки под значениями; примеры — как у значений */
.slv-pam { background: var(--paper); border-radius: var(--r-m); padding: 10px 14px 12px; display: grid; gap: 6px; font-size: var(--t-s); line-height: 1.45; }
.slv-art .slv-pam h2 { margin: 0; }
.slv-pam .slv-pamt { margin: 0; font: 600 var(--t-l)/1.25 var(--f-el); }
.slv-pam h3 { margin: 6px 0 0; font-size: var(--t-s); font-weight: 700; }
.slv-pam p { margin: 0; }
.slv-pam .slv-w { font-family: var(--f-el); }
.slv-pamx { padding-left: 10px; border-left: 2px solid var(--line); }
.slv-pamx .e { font: var(--t-m)/1.4 var(--f-el); }
.slv-pamx .r { display: block; color: var(--muted); }
.slv-zamb { display: grid; gap: 12px; }
.slv-zamb:empty { display: none; }
.slv-zam { margin: 0; font-size: var(--t-s); line-height: 1.5; }
.slv-zam .slv-w { font-family: var(--f-el); }
.slv-forms { font: var(--t-m)/1.5 var(--f-el); color: var(--muted); }
/* --- происхождение: та же палитра, что у всего приложения (--paper, --card, --ink, --muted, --line, --accent, --accent-soft;
   решение 25.11.2026, было — свои токены --ety-* и бумажный фон страницы-образца 18.11.2026); греческое — --f-el, текст — --f-ui */
.ety { background: var(--card); color: var(--ink); border: 1px solid var(--line); border-radius: var(--r-l); padding: 16px;
  display: grid; gap: 14px; min-width: 0; overflow-wrap: break-word; font-size: var(--t-m); line-height: 1.55; text-align: left; }
.ety p, .ety ul, .ety ol { margin: 0; }
.ety-shapka { display: grid; gap: 4px; }
.ety h2 { font: 600 var(--t-3xl)/1.15 var(--f-el); margin: 0; letter-spacing: 0; text-transform: none; color: var(--ink); }
/* английское слово длиннее строки (congratulations, крупный шрифт) — мельче, по ширине букв --n (в em, shirina), значки остаются в карточке (23.12.2026) */
.ety:has(h2[lang="en"]) { grid-template-columns: minmax(0, 1fr); }  /* длинное слово текста переносится, карточку не растягивает */
.ety-shapka:has(h2[lang="en"]) { container-type: inline-size; }
.ety-h h2[lang="en"] { font-size: min(var(--t-3xl), calc((100cqw - 112px - 4 * var(--up, 0px)) / var(--n))); min-width: 0; overflow-wrap: anywhere; }
.ety-pos { color: var(--muted); font-size: .9em; margin-right: 4px; }
.ety h3 { font: 700 var(--t-xs)/1.3 var(--f-ui); letter-spacing: .06em; text-transform: uppercase; color: var(--muted); margin: 0 0 6px; }
.ety-conf { flex: none; width: 1.15em; height: 1.15em; display: inline-grid; place-items: center; border-radius: .26em; background: color-mix(in srgb, currentColor 14%, transparent); cursor: default; -webkit-touch-callout: none; user-select: none; }
.ety-conf svg { width: 64%; height: 64%; fill: currentColor; }
.ety-conf svg .off { opacity: .28; }
.ety-conf.hi { color: var(--g); } .ety-conf.mid { color: var(--y); } .ety-conf.lo { color: var(--r); }
.ety-razbor { font-size: var(--t-l); line-height: 1.55; }
.ety-alt { font-size: .95em; background: var(--paper); border-left: 3px solid var(--line); padding: 6px 10px; border-radius: 0 8px 8px 0; }
.ety-fam { padding-left: 1.1em; columns: 2; column-gap: 24px; } .ety-fam li { break-inside: avoid; }
@media (max-width: 520px) { .ety-fam { columns: 1; } }
.ety-lng { color: var(--muted); font-size: .88em; }
.ety-pis { padding-left: 1.1em; } .ety-pis li + li { margin-top: 4px; }
.ety-hook { background: var(--accent-soft); border-radius: var(--r-m); padding: 10px 12px; }
.ety-ist { font-size: .88em; color: var(--muted); } .ety-ist summary { cursor: pointer; }
.ety-ist ol { margin: 6px 0 0; padding-left: 1.4em; overflow-wrap: anywhere; } .ety-ist p { margin-top: 6px; } .ety a { color: var(--accent); }
.ety-net { color: var(--muted); }
.ety-zakaz { display: inline-flex; align-items: center; gap: 8px; margin-top: 10px; padding: 10px 16px; border: 1px solid var(--accent); background: var(--accent-soft); color: var(--accent); border-radius: var(--r-m); font: 600 var(--t-s)/1.2 var(--f-ui); cursor: pointer; }
.ety-zakaz svg { width: 18px; height: 18px; flex: none; }
.ety-wait { display: flex; align-items: center; gap: 10px; }
.ety-spin { width: 20px; height: 20px; flex: none; color: var(--accent); animation: ety-vr 1.1s linear infinite; }
@keyframes ety-vr { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ety-spin { animation: none; } }
.ety [lang="el"], .ety-w { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
.ety-razbor [lang="el"], .ety-alt [lang="el"], .ety-hook [lang="el"], .ety p [lang="el"], .ety li [lang="el"], .ety-w { font-family: var(--f-el); }
.ety-w { color: var(--accent); cursor: pointer; border-radius: 3px; -webkit-tap-highlight-color: transparent; }
.ety-w:active, .ety-w.on { background: var(--accent-soft); }
/* компьютер: слова статей выделяются мышью — Cmd/Ctrl+C (на телефоне выделение выключено: с ним меню с поиском) */
@media (hover: hover) and (pointer: fine) { .slv-art [lang="el"], .slv-art [lang="en"], .ety [lang="el"], .ety-w { -webkit-user-select: text; user-select: text; } }
.ety-tip { position: fixed; z-index: 30; width: max-content; max-width: min(340px, calc(100vw - 16px)); background: var(--card, var(--paper)); color: var(--ink);
  border: 1px solid var(--line); border-radius: var(--r-m); padding: 8px 12px; box-shadow: 0 6px 24px rgb(0 0 0 / .16); pointer-events: none;
  font: var(--t-s)/1.4 var(--f-ui); display: grid; gap: 1px; }
.ety-tip.hidden { display: none; }
.ety-tip .w b { font: 600 var(--t-m, 1.05em)/1.3 var(--f-el); }
.ety-tip .p { color: var(--muted); margin-left: 6px; font-size: .9em; }
.ety-tip .z { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ety-tip .g { color: var(--muted); font-family: var(--f-el); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin-top: 3px; }
/* строка «Происхождение ›» с выжимкой: в статье словаря и в карточке слова Экмафиси */
.ety-row { display: grid; gap: 2px; width: 100%; text-align: left; border: 0; border-top: 1px solid var(--line); background: none; color: var(--ink); padding: 10px 0 0; font: inherit; cursor: pointer; }
.ety-row .k { color: var(--accent); font-weight: 600; font-size: var(--t-s); }
.ety-row .g { font: var(--t-s)/1.45 var(--f-el); color: var(--muted); }
.slv-art.ety-on { background: none; border: 0; padding: 0; }
.slv-w.hold, .slv-head h1.hold, .slv-list button.hold, .ety-w.hold { background: var(--accent-soft); }
/* --- широкий экран (решение 27.11.2026). Левая панель (поиск, список) на узком — как её нет (display: contents): телефон прежний.
   От 1000 px у главного словаря (opts.dve: экран «Словарь» Экмафиси, приложение «Словарь») — две панели: слева поиск и список
   (свой столбец, своя прокрутка, на месте), справа статья; «← к списку» не нужна. От 1360 px таблицы — рядом со статьёй (.slv-2).
   Времена глагола на широком — одной таблицей «лица × времена» (.slv-tbm), название времени над столбцом: греческое и русское
   одним кеглем, разным начертанием */
.slv-lev { display: contents; }
.slv-tbm { grid-column: 1 / -1; }
.slv-tbm table { width: 100%; max-width: 720px; font-size: var(--t-s); }  /* столбец — по самому длинному слову, переносы — по словам */
.slv-tbm td, .slv-tbm thead th { overflow-wrap: break-word; }
.slv-tbm thead th { white-space: normal; vertical-align: top; padding: 0 10px 6px 0; font: 700 var(--t-s)/1.3 var(--f-el); color: var(--ink); }
.slv-tbm tbody th { width: 3.6em; }
.slv-tbm td { padding: 4px 10px 4px 0; }
.slv-tbm tbody tr + tr > * { border-top: 1px solid var(--line); }
/* черта перед мн. ч. (εμείς, у повелительного εσείς) — толще и ярче: ед. и мн. видны раздельно (Ваше слово 10.12.2026) */
.slv-tb tbody tr.mn > * { border-top: 2px solid var(--muted); padding-top: 5px; }
.slv-art.slv-2 { grid-template-columns: minmax(0, 1fr) minmax(0, 620px); column-gap: 28px; align-items: start; }
.slv-art.slv-2 > .slv-osn { display: grid; gap: 12px; min-width: 0; }
.slv-art.slv-2 > .slv-osn > * { min-width: 0; }
.slv-art.slv-2 > .slv-bok { min-width: 0; display: grid; gap: 12px; }
@media (min-width: 1000px) {
  .slv.dve { grid-template-columns: 300px minmax(0, 1fr); column-gap: 28px; align-items: start; }
  .slv.dve > .slv-lev { display: grid; gap: 12px; align-content: start; grid-template-rows: auto auto auto minmax(0, 1fr); position: sticky; top: var(--slv-top, 16px); max-height: calc(100vh - var(--slv-top, 16px) - 16px); }
  .slv.dve .slv-list { overflow-y: auto; overscroll-behavior: contain; }
  .slv.dve .slv-list .t { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .slv.dve .slv-list button:hover { background: var(--paper); }
  .slv.dve .slv-list button.cur { background: var(--accent-soft); }
  .slv.dve .slv-list button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .slv.dve > .slv-art { grid-column: 2; }
  .slv.dve .slv-bl { display: none; }
  .slv.dve:has(> .slv-art.hidden)::after { content: 'Статья откроется здесь'; grid-column: 2; grid-row: 1; color: var(--muted); padding: 18px 4px; }
}
`;
  const ANDROID = /android/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.userAgent);
  const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  /* копировать слово (Ваше слово 8.12.2026: «копировать греческие слова, без гугла — только копирование»): значок у слова
     в шапке статьи словаря, статьи о происхождении и карточки слова Экмафиси; копируется лемма, без артикля. Системное
     выделение на телефоне не включаем — с ним вылезает меню с поиском; на компьютере слова выделяются мышью (CSS ниже) */
  const KOP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>';
  const KOP_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17.5 19 7"/></svg>';
  const kopBtn = (t0, kl) => { const t = baza(t0); return `<button class="${kl || 'slv-kop'}" data-kop="${esc(t)}" aria-label="Копировать ${esc(t)}" data-tip="Копировать">${KOP}</button>`; };
  /* 🔊 у строки форм глагола (8.12.2026, Ваше слово «везде»): go · went · gone, ερχόμουν · ήρθα · θα έρθω — читаются через запятую
     тем же голосом, что слово (по запросу, кэш, иначе голос телефона). kl — вид кнопки: в статье — как у примера, в карточке — gl-say */
  /* z — заранее озвученный файл трёх форм (английский неправильный глагол, ElevenLabs: только основные формы, read — reed, red, red;
     9.12.2026, docs/glagoly.md); нет — текст форм голосом по запросу */
  const fsay = (forms, kl, z) => { const t = forms.map(x => String(x || '').replace(/\s+/g, ' ').trim()).filter(x => x && x !== '—').join(', ');
    return t ? `<button class="${kl || 'slv-exsay'} fsay" data-fsay="${esc(t)}"${z ? ` data-fz="${esc(z)}"` : ''} data-lang="${LANG}" aria-label="Произнести формы" data-tip="Произнести формы">${SPK}</button>` : ''; };
  if (!window.ekKop) {  /* один слушатель на страницу (модуль создаётся на каждый язык) */
    window.ekKop = true;
    const vBufer = t => navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(t) : new Promise((ok, no) => {
      const a = document.body.appendChild(Object.assign(document.createElement('textarea'), { value: t, readOnly: true }));
      a.style.cssText = 'position:fixed;opacity:0;top:0'; a.select(); const r = document.execCommand('copy'); a.remove(); r ? ok() : no(new Error('copy')); });
    document.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-kop]'); if (!b) return;
      e.stopPropagation(); e.preventDefault();
      vBufer(b.dataset.kop).then(() => {
        if (!b.dataset.ikon) b.dataset.ikon = b.innerHTML;
        b.innerHTML = KOP_OK; b.classList.add('ok'); clearTimeout(b.kopT);
        b.kopT = setTimeout(() => { b.innerHTML = b.dataset.ikon; b.classList.remove('ok'); }, 1200);
      }, err => console.warn('копирование:', err));
    }, true);
    /* мышью выделили текст в слове-ссылке — это не нажатие: ссылка не срабатывает */
    let md = null;
    document.addEventListener('mousedown', e => { md = [e.clientX, e.clientY]; }, true);
    document.addEventListener('click', e => {
      if (!md || e.pointerType === 'touch' || Math.hypot(e.clientX - md[0], e.clientY - md[1]) < 5) return;
      const s = getSelection(); if (s && !s.isCollapsed && String(s).trim()) { e.stopPropagation(); e.preventDefault(); }
    }, true);
  }
  const tbName = s => (s.p || '').startsWith('глагол') ? 'Спряжение' : 'Склонение';
  /* спряжение (Ваше слово 27.11.2026): без повторов — длительное будущее (θα + настоящее), сослагательные (να + настоящее/аорист;
     однократное = однократное будущее без θα), перфектные (έχω/είχα/θα έχω/να έχω + инфинитив) не показываются; повелительное —
     одной таблицей (длительное и однократное — столбцами); причастие и инфинитив — строками. Данные таблиц прежние: отбор при отрисовке */
  const TB_NET = new Set(['Εξακολουθητικός μέλλοντας', 'Παρακείμενος', 'Υπερσυντέλικος', 'Συντελεσμένος μέλλοντας',
    'Υποτακτική ενεστώτα', 'Υποτακτική αορίστου', 'Υποτακτική παρακειμένου']);
  /* названия — греческие, без русских (Ваше слово 10.12.2026: «достаточно греческих»; были «длительное», «Причастие») */
  const TB_PROST = { 'Προστακτική εξακολουθητική': 'Εξακολουθητική', 'Προστακτική στιγμιαία': 'Στιγμιαία' };
  const TB_STROKA = { 'Μετοχή': 'Μετοχή', 'Απαρέμφατο': 'Απαρέμφατο' };
  const PAS = 'Παθητική φωνή';
  const LICA = ['εγώ', 'εσύ', 'αυτός', 'εμείς', 'εσείς', 'αυτοί'];
  const MN = new Set(['εμείς', 'εσείς', 'αυτοί', 'αυτές', 'αυτά']);  /* первая строка мн. ч. — черта над ней толще (10.12.2026) */
  /* залоги глагола в порядке таблиц (у -μαι страдательный первым); один залог или не глагол — [] */
  const zalogi = t => { const v = [...new Set((t || []).filter(b => b[3].length && b[2].length === 1 && b[2][0]).map(b => b[2][0]))]; return v.length > 1 ? v : []; };
  const zalBukva = v => v === PAS ? 'П' : 'Е';
  /* слово в заголовке при другом залоге (Ваше слово 10.12.2026): нажали Е/П — вместо γράφω стоит γράφομαι (настоящее, 1 л. ед. ч.
     этого залога), 🔊 читает его голосом по запросу. Залог по умолчанию (первый в таблицах) — null: слово статьи как есть */
  const zalForma = (t, vs, v) => {
    if (!t || !v || !vs.length || v === vs[0]) return null;
    const b = t.find(b => b[0] === 'Ενεστώτας' && b[2][0] === v), f = b && b[3][0] && ff0(b[3][0][1][0]);
    return f || null;
  };
  /* столбец существительного и прилагательного читается без звательного (Ваше слово 12.12.2026): «Ενικός» — им., род., вин.; строка «Κλητ.» читается сама */
  const KLIT = /^Κλητ/;
  /* артикль для чтения прилагательного (Ваше слово 12.12.2026: «с артиклями, конечно»): в таблице его нет, голос говорит
     «ο καλός, του καλού, τον καλό»; у существительного артикль уже в клетке, у звательного артикля нет */
  const ART_TB = { 'Ενικός': { 'Ονομ.': ['ο', 'η', 'το'], 'Γεν.': ['του', 'της', 'του'], 'Αιτ.': ['τον', 'την', 'το'] },
    'Πληθυντικός': { 'Ονομ.': ['οι', 'οι', 'τα'], 'Γεν.': ['των', 'των', 'των'], 'Αιτ.': ['τους', 'τις', 'τα'] } };
  const ROD_TB = { 'αρσ.': 0, 'θηλ.': 1, 'ουδ.': 2 };
  /* звательный (Ваше слово 12.12.2026): строка «Κλητ.» видна у мужского на -ος и там, где звательный — исключение;
     средний и женский (= им.), мужской на -ας, -ης, -ές… (им. без -ς) — понятно и так, строки нет */
  const ARTS = /^(ο|η|το|οι|τα|του|της|τον|την|τη|των|τους|τις)\s+/;
  const bezA = f => String(f || '').replace(ARTS, '');
  const bezUd = f => f.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
  const zvNado = (zag, cols, rows) => {
    const nom = rows.find(r => r[0] === 'Ονομ.'), voc = rows.find(r => r[0] === 'Κλητ.');
    if (!nom || !voc) return true;
    const a0 = ((ffM(nom[1][0])[0] || '').match(ARTS) || [])[1], gN = a0 === 'ο' ? 'm' : a0 === 'το' ? 'n' : 'f';
    return cols.some((c, j) => {
      const g = ROD_TB[c] !== undefined ? 'mfn'[ROD_TB[c]] : gN, ed = ROD_TB[c] !== undefined ? zag === 'Ενικός' : j === 0;
      const n = bezA(ffM(nom[1][j])[0]), v = bezA(ffM(voc[1][j])[0]);
      if (!n || !v) return false;
      if (g === 'm' && ed && /ος$/.test(bezUd(n))) return true;
      return v !== (g === 'm' && ed ? n.replace(/ς$/, '') : n);
    });
  };
  /* сдвинувшееся ударение — цветом (Ваше слово 12.12.2026: «выдели ударение цветом, не красным»); k0 — ударный слог леммы */
  const udar = (f, k0) => {
    if (!window.Sklon || k0 == null || k0 < 0) return esc(f);
    const m = f.match(ARTS), w = m ? f.slice(m[0].length) : f;
    if (/\s/.test(w) || Sklon.syls(w).k === k0) return esc(f);
    return (m ? esc(m[0]) : '') + Sklon.hl(w, k0);
  };
  /* таблица из кода (app/sklon.js) — слову без таблицы Викисловаря, в том же виде */
  const RODY_C = [['Ονομ.', 'n'], ['Γεν.', 'g'], ['Αιτ.', 'a'], ['Κλητ.', 'v']];
  function skBloki(l, pos) {
    const F = window.Sklon && EL && Sklon.formy(baza(l), pos); if (!F) return null;
    const ch = (w, a) => !w || w === '—' ? [] : w.split(', ').map(x => a ? a + ' ' + x : x);
    const N = { s: 'Ενικός', p: 'Πληθυντικός' };
    if (!F.a) {
      const gi = { m: 0, f: 1, n: 2 }[F.g]; if (gi === undefined) return null;
      return [['Κλίση', '', [N.s, N.p], RODY_C.map(([r, c]) => [r, ['s', 'p'].map(n => ch(F.f[c + n], c === 'v' ? '' : ART_TB[N[n]][r][gi]))])]];
    }
    return ['s', 'p'].map(n => [N[n], '', ['αρσ.', 'θηλ.', 'ουδ.'], RODY_C.map(([r, c]) => [r, ['m', 'f', 'n'].map(g => ch(F.f[g][c + n]))])]);
  }
  /* им. мн. ч. с артиклем — из таблиц Викисловаря, иначе из кода (app/sklon.js); нет — '' */
  async function mnCh(l, s) {
    const t = s.tb ? await tablicy(l).catch(() => null) : skBloki(l, pisPos(s));
    const b = (t || []).find(b => b[2][1] === 'Πληθυντικός'), r = b && b[3].find(r => r[0] === 'Ονομ.');
    const pl = r ? ffM(r[1][1])[0] || '' : '';
    return pl && bezA(pl) !== bezA(s.s) ? pl : '';
  }
  const skTip = (l, pos) => { const t = window.Sklon && EL && Sklon.tip(baza(l), pos); return t ? `<button class="ety-row sk-tiprow" data-sktip="${esc(Sklon.tipId(t))}"><span class="k">Тип ›</span><span class="g">${esc(Sklon.tipName(t))}</span></button>` : ''; };
  /* «Спряжение ›» у глагола (21.12.2026, Ваше слово «всё сделать»): группа по виду леммы, «Коротко» главы — на месте (Справочник — в Экмафиси) */
  const spGrupa = l => { const b = baza(l);
    if (/(ομαι|άμαι|ούμαι|ιέμαι|ώμαι)$/.test(b)) return 'группа Г (-ομαι)';
    if (/άω$/.test(b)) return 'группа Б1 (αγαπάω)';
    if (/ώ$/.test(b)) return 'группа Б1 или Б2: по 2-му лицу — -άς (Б1) или -είς (Б2)';
    if (/ω$/.test(b)) return 'группа А (ударение на основе)';
    return ''; };
  const spTip = l => EL && window.Korotko ? `<button class="ety-row sk-tiprow" data-sptip="${esc(baza(l))}"><span class="k">Спряжение ›</span><span class="g">${esc(spGrupa(l) || 'как спрягается')}</span></button>` : '';
  const sArt = (zag, col, row, c) => {
    const a = ROD_TB[col] !== undefined && ART_TB[zag] && ART_TB[zag][row] && ART_TB[zag][row][ROD_TB[col]];
    return a && c ? c.map(f => f && !f.startsWith('~') && f !== '—' && !/^(ο|η|το|οι|τα|του|της|τον|την|των|τους|τις) /.test(f) ? a + ' ' + f : f) : c;
  };
  const ffM = c => (c || []).filter(f => f && !f.startsWith('~') && f !== '—');
  const ff0 = c => (c || []).find(f => f && !f.startsWith('~') && f !== '—');
  const zalBtn = (vs, v) => vs.length > 1 ? `<button class="slv-zal" data-v="${esc(v)}" data-o="${esc(vs.find(x => x !== v))}" aria-label="Залог: ${v === PAS ? 'страдательный' : 'действительный'} — сменить" data-tip="${v === PAS ? 'Страдательный' : 'Действительный'} залог"><span>${zalBukva(v)}</span></button>` : '';
  /* zal — показать только этот залог (переключатель Е/П), null — все. Каждый блок — <section class="slv-tb" data-v="время" data-z="залог"> */
  function tbHtml(bloki, zal, setka, lem) {  /* lem — лемма: у склонения выделяется сдвинувшееся ударение */  /* setka — широкий экран: времена одного залога одной таблицей «лица × времена» */
    lem = lem && baza(lem);
    let h = '<div class="slv-tbs">', voice = null;
    const vremya = (b, z) => b[2].length === 1 && b[2][0] === z && b[3].length && !TB_NET.has(b[0]) && !TB_PROST[b[0]] && !b[3].every(r => TB_STROKA[r[0]]);
    const lk = b => b[3].map(r => r[0]).join('|'), vSetke = new Set();
    const k0 = lem && window.Sklon ? Sklon.syls(lem).k : null;
    const cell = (c, gl) => c.map(f => f.startsWith('~') ? `<small>${esc(f.slice(1))}</small>` : gl === false ? udar(f, k0) : esc(f)).join(', ');
    /* заголовок строки или столбца — касание читает его формы голосом (Ваше слово 10.12.2026; по запросу, кэш, как 🔊 форм):
       data-fsay ловит общий слушатель. Из клетки — первый вариант; формы с «~» (редкие) и прочерки не читаются */
    const ff = c => (c || []).filter(f => f && !f.startsWith('~') && f !== '—');
    const say = cs => { const t = cs.map(c => ff(c)[0]).filter(Boolean).join(', ');  /* из вариантов клетки — первый */ return t ? ` class="slv-tbsay" data-fsay="${esc(t)}" data-lang="${LANG}"` : ''; };
    const tr = (r, cells, mn, sc) => `<tr${mn ? ' class="mn"' : ''}><th${say(sc || cells)}>${esc(r)}</th>${cells.map(c => `<td>${c ? cell(c, sc ? false : undefined) : ''}</td>`).join('')}</tr>`;
    const trs = (rows, srows) => rows.map(([r, c], k) => tr(r, c, k && MN.has(r) && !MN.has(rows[k - 1][0]), srows && srows[k][1])).join('');
    /* заголовок «Κλίση» не пишется (Ваше слово 12.12.2026): таблица склонения понятна и без него; редкая форма — серым тем же кеглем */
    const sec = (zag, ru, z, inner, kl, sh) => `<section class="slv-tb${kl || ''}" data-v="${esc(zag)}" data-z="${esc(z)}">${zag === 'Κλίση' && !ru ? '' : `<h3${sh || ''}><span lang="el">${esc(zag)}</span>${ru ? `<span class="ru">${esc(ru)}</span>` : ''}</h3>`}<table lang="el">${inner}</table></section>`;
    for (let i = 0; i < bloki.length; i++) {
      let [zag, ru, cols, rows] = bloki[i];
      if (!rows.length) { h += `<p class="slv-tbnote" lang="ru">${esc(ru)}</p>`; continue; }  /* «составлено по образцу …», «таблица слова …» */
      const gl = cols.length === 1, z = gl ? cols[0] : '';
      if (gl && zal && z !== zal) continue;
      if (gl && TB_NET.has(zag)) continue;
      if (gl && z && z !== voice) {  /* 🔊 у залога — четыре основные формы этого залога (Ваше слово 10.12.2026) */
        voice = z; const f = formy4(bloki, z);
        h += `<h2 class="slv-voice"><span lang="el">${esc(voice)}</span>${f ? fsay(f.filter(Boolean).map(x => x[0])) : ''}</h2>`;
      }
      if (gl && TB_PROST[zag]) {  /* повелительное: оба вида одной таблицей — второй блок того же залога подбирается сюда */
        const pr = bloki.filter(b => TB_PROST[b[0]] && b[2][0] === z && b[3].length);
        if (pr[0] !== bloki[i]) continue;
        const lica = [...new Set(pr.flatMap(b => b[3].map(r => r[0])))].sort((a, b) => LICA.indexOf(a) - LICA.indexOf(b));
        const kol = pr.map(b => new Map(b[3].map(r => [r[0], r[1][0]])));
        h += sec('Προστακτική', '', z, `<thead><tr><th></th>${pr.map((b, j) => `<th${say(lica.map(r => kol[j].get(r)))}>${TB_PROST[b[0]]}</th>`).join('')}</tr></thead><tbody>`
          + trs(lica.map(r => [r, kol.map(m => m.get(r))])) + '</tbody>', ' slv-tbp', say(lica.map(r => kol.map(m => m.get(r))).flat()));
        continue;
      }
      if (vSetke.has(bloki[i])) continue;
      if (gl && setka && vremya(bloki[i], z)) {  /* первое время залога — вся сетка; строки лиц у всех одни и те же, иначе — блоками, как на телефоне */
        const vr = bloki.filter(b => vremya(b, z));
        if (vr.length > 1 && vr.every(b => lk(b) === lk(vr[0]))) {
          vr.forEach(b => vSetke.add(b));
          h += `<section class="slv-tb slv-tbm" data-z="${esc(z)}"><table lang="el"><thead><tr><th></th>${vr.map(b => `<th${say(b[3].map(r => r[1][0]))}>${esc(b[0])}</th>`).join('')}</tr></thead><tbody>`
            + trs(vr[0][3].map((r, k) => [r[0], vr.map(b => b[3][k][1][0])])) + '</tbody></table></section>';
          continue;
        }
      }
      if (gl && rows.every(r => TB_STROKA[r[0]])) {  /* «Причастие — …», «Инфинитив — …»; в действительном — без форм страдательного
           (Викисловарь кладёт γραμμένος и γραφτεί и туда) */
        const pb = z !== PAS && bloki.find(b => b[0] === zag && b[2][0] === PAS), pf = r => new Set(pb ? (pb[3].find(x => x[0] === r) || [, [[]]])[1][0] : []);
        const bez = (r, c) => { const p = pf(r), o = c.filter(f => !p.has(f)); return o.length ? o : c; };
        h += `<div class="slv-tbstr" data-v="${esc(zag)}" data-z="${esc(z)}">` + rows.map(([r, cells]) => `<p><span class="k" lang="el">${TB_STROKA[r]}</span> — <span lang="el">${cell(bez(r, cells[0]))}</span></p>`).join('') + '</div>';
        continue;
      }
      if (!gl && !zvNado(zag, cols, rows)) rows = rows.filter(r => !KLIT.test(r[0]));  /* звательный — по правилу zvNado */
      const srows = gl ? rows : rows.map(([r, c]) => [r, c.map((x, j) => sArt(zag, cols[j], r, x))]);  /* для чтения — с артиклем у прилагательного */
      h += sec(zag, '', z, (!gl ? `<thead><tr><th></th>${cols.map((c, j) => `<th${say(srows.filter(r => !KLIT.test(r[0])).map(r => r[1][j]))}>${esc(c)}</th>`).join('')}</tr></thead>` : '')
        + '<tbody>' + trs(rows, srows) + '</tbody>', gl ? ' slv-tbg' : '', gl ? say(rows.map(r => r[1][0])) : '');
    }
    return h + '</div>';
  }
  /* четыре формы глагола строкой, как в карточке Экмафиси: настоящее · παρατατικός · аорист · будущее, 1 л. ед. ч. (решение 25.11.2026).
     Из таблиц спряжения, залог — первый в таблице. → [[варианты]…] или null */
  const F4 = ['Ενεστώτας', 'Παρατατικός', 'Αόριστος', 'Στιγμιαίος μέλλοντας'];
  function formy4(t, v) {  /* v — залог; нет — первый в таблице */
    const b0 = t && t.find(b => b[3].length); if (!b0) return null;
    const f = F4.map(z => { const b = t.find(b => b[0] === z && b[2][0] === (v || b0[2][0])), r = b && b[3][0];
      return r ? r[1][0].filter(x => !x.startsWith('~')) : null; });
    return f[0] && (f[1] || f[2] || f[3]) ? f : null;
  }
  /* из заметки — то, что стоит в строке форм: «аор. πρόλαβα», «прош. είχα», «буд. θα πω»; «страд. аор. …» и прочее остаётся */
  function bezForm(n, f) {
    const w = new Set(f.flat().filter(Boolean).flatMap(x => x.split(/\s+/)).map(gr));
    const chasti = s => { const o = []; let d = 0, b = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { o.push(b.trim()); b = ''; } else b += ch; } o.push(b.trim()); return o.filter(Boolean); };
    const lishnyaya = p => { const m = p.match(/^(?:аор\.|аорист|прош\.(?: вр\.)?|имперф\.|буд\.)\s+(.+)$/); if (!m || /[а-яё]/i.test(m[1])) return false;
      const g = m[1].match(/[Ͱ-Ͽἀ-῿]+/g); return !!g && g.every(x => w.has(gr(x))); };
    return n.split(/;\s*/).map(seg => chasti(seg).filter(p => !lishnyaya(p)).join(', ')).filter(Boolean).join('; ');
  }
  const glagol = s => (s.p || '').startsWith('глагол');
  /* краткая таблица (Ваше слово 26.11.2026: «склонение для греческого важнее значения»): существительное и прилагательное —
     три падежа без звательного (им., род., вин.), прилагательное — по родам, ед. и мн.; глагол — четыре формы строкой.
     Для карточки слова на всех экранах и подсказки «На слух». → html или '' (таблицы нет или она другого вида) */
  const KR_PAD = { 'Ονομ.': 'им.', 'Γεν.': 'род.', 'Αιτ.': 'вин.' };
  const KR_COL = { 'Ενικός': 'ед.', 'Πληθυντικός': 'мн.', 'αρσ.': 'м.', 'θηλ.': 'ж.', 'ουδ.': 'ср.' };
  const KR_GR = { 'единственное число': 'ед.', 'множественное число': 'мн.' };
  function kratkoHtml(t) {
    if (!t) return '';
    const f = formy4(t);
    if (f) return `<p class="kr4" lang="el">${f.filter(Boolean).map(x => esc(x[0]).replace(/ /g, '\u00a0')).join(' · ')}${fsay(f.filter(Boolean).map(x => x[0]), 'gl-say')}</p>`;
    const bl = t.filter(b => b[3].some(r => r[0] === 'Ονομ.')).slice(0, 2);
    if (!bl.length) return '';
    const one = c => esc((c.find(x => !x.startsWith('~')) || c[0] || '—').replace(/^~/, ''));
    let h = '<table class="kr" lang="el">', cols0 = null;
    for (const [, ru, cols, rows] of bl) {
      const gr2 = bl.length > 1 ? KR_GR[ru] || '' : '';
      if (String(cols) !== cols0) { cols0 = String(cols); h += `<tr><th></th>${cols.map(c => `<th lang="ru">${esc(KR_COL[c] || c)}</th>`).join('')}</tr>`; }
      rows.filter(r => KR_PAD[r[0]]).forEach((r, k) => {
        h += `<tr${gr2 && !k && h.includes('<td') ? ' class="kr-gr"' : ''}><th lang="ru">${k || !gr2 ? '' : `<span>${gr2}</span> `}${KR_PAD[r[0]]}</th>${r[1].map(c => `<td>${one(c)}</td>`).join('')}</tr>`;
      });
    }
    return h + '</table>';
  }
  /* лемма → краткая таблица (обещание); языки, кроме греческого, — '' */
  const kratko = l => tablicy(l).then(kratkoHtml);
  /* заметка s.n — по частям (через «;»), решение 25.11.2026: верх статьи — только то, без чего слово употребят неверно
     (аориста нет, только мн., несклон., отлож., безл., падеж после предлога); образцы употребления («προλαβαίνω να + гл. —
     успеть сделать», «μετά από + вин.», «λέω κάτι σε κάποιον») — первыми в «Выражения»; прочая грамматика (формы, варианты,
     род, «перех.», «не путать с») — блоком «Заметки» внизу. Данные не трогаются: делится при отрисовке */
  const PIS = EL ? 'Ͱ-Ͽἀ-῿' : LANG === 'it' ? 'A-Za-zÀ-ÿ' : 'A-Za-z';  /* буквы изучаемого языка в заметке */
  const NGR = new RegExp(`[${PIS}]`), NGR0 = new RegExp(`^[${PIS}]`);
  const NVERH = /^(?:неправ\.?:?\s*)?(?:аориста нет|нет аориста|без аориста|только\s|несклон|не склон|нескл|неизм|не изм|отлож|безл\.?$|безл\.?,\s*только)/i;
  const NGRAMM = /^(?:вариант|тж\.|также|мн\.|ед\.|род\.|вин\.|им\.|ж\.|м\.|ср\.|сравн|превосх|уменьш|увелич|страд|аор|прош|буд|повел|прич|сущ|нареч|жен|муж|книжн|разг|синоним|антоним|=)/;
  const NRUGR = /^(?:ж\.|м\.|ср\.|общ|обычно (?:мн|ед)|чаще (?:мн|ед)|часто (?:мн|ед|как сущ|субст)|только|перех|неперех|непереход|переход|субстантив|(?:обычно )?с прописной|книжн|разг|вариант|устар|мн\.|ед\.)/;
  const NGRLB = /^(?:αόρ|παθ|μτχ|ενεστ|μέλλ|πληθ|θηλ|ουδ)\./;  /* греческие пометы: «αόρ. αισθάνθηκα» — форма, не выражение */
  const glubina = s => (s.match(/\(/g) || []).length - (s.match(/\)/g) || []).length;
  /* «безл. μου έρχεται» → { lb: 'безл.', el: 'μου έρχεται' }: русская помета перед греческим — подписью, как у значений */
  const PMT = new RegExp(`^([^${PIS}]*?[.:])\\s+(?=[${PIS}])`);
  const pometa = (el, ru) => { const m = el.match(PMT); return m && !/[+—«(]/.test(m[1]) ? { lb: m[1].replace(/:$/, ''), el: el.slice(m[0].length), ru } : { el, ru }; };
  function notaRazbor(s) {  /* → { verh, vyr: [{ lb?, el, ru }], ost } */
    const verh = [], vyr = [], ost = [];
    for (let seg of (s.n || '').split(/;\s*/)) {
      seg = seg.trim(); if (!seg) continue;
      if (NVERH.test(seg) || /^предлог/.test(s.p || '') && /^\+\s*(?:вин|род|им|дат)\.?(?: п\.)?$/.test(seg)) { verh.push(seg); continue; }
      const i = seg.indexOf(' — '), a = seg.slice(0, i).trim(), b = seg.slice(i + 3).trim();
      if (i > 0 && seg.indexOf(' — ', i + 3) < 0 && !glubina(a) && !/^(?:вариант|неизм|не изм)/.test(a)) {
        if (NGR.test(a) && !NGR.test(b) && !NRUGR.test(b) && !NGRLB.test(a)) { vyr.push(pometa(a, b)); continue; }  /* греческое — перевод */
        if (!NGR.test(a) && NGR0.test(b)) { vyr.push({ el: b, ru: a }); continue; }  /* «после чего — μετά + вин.» */
      }
      if (i < 0 && NGR0.test(seg) && !NGRLB.test(seg) && !seg.startsWith(s.l + ',')) { vyr.push({ el: seg, ru: '' }); continue; }  /* образец без перевода; «πολύς, πολλή, πολύ» — формы */
      const k = seg.indexOf(': ');
      if (i < 0 && k > 0 && !NGR.test(seg.slice(0, k)) && NGR0.test(seg.slice(k + 2)) && !NGRAMM.test(seg) && !glubina(seg.slice(0, k))) { vyr.push({ el: seg.slice(k + 2), ru: seg.slice(0, k) }); continue; }  /* «возраст: είναι δέκα χρονών» */
      ost.push(seg);
    }
    return { verh: verh.join('; '), vyr, ost: ost.join('; ') };
  }
  /* верх статьи: ограничения слова и строка форм глагола — παρατατικός · аорист · будущее (настоящее — в заголовке, 25.11.2026);
     t — таблицы слова, нет — без строки форм. Из заметки (верха и «Заметок») убирается то, что стоит в строке форм */
  const formyT = (s, t) => t && glagol(s) ? formy4(t) : null;
  function notaHtml(s, t, nr) {
    const f = formyT(s, t), n = nr.verh && f ? bezForm(nr.verh, f) : nr.verh;
    /* английский неправильный глагол — три формы той же плашкой, все три (go · went · gone): так их и учат */
    if (s.f3) return (n ? `<p class="slv-note">${esc(n)}</p>` : '') + `<p class="slv-note slv-f4" lang="${LANG}">${s.f3.map(esc).join(' · ')}${fsay(s.f3, null, s.f3z)}</p>`;
    return (n ? `<p class="slv-note">${esc(n)}</p>` : '') + (f ?`<p class="slv-note slv-f4" lang="el">${f.slice(1).filter(Boolean).map(x => esc(x[0]).replace(/ /g, ' ')).join(' · ')}${fsay(f.slice(1).filter(Boolean).map(x => x[0]))}</p>` : '');
  }
  /* памятка у статьи (app/pamyatki.js, 12.12.2026): χρόνος / χρονιά, πολύ / πολύς — блок под значениями, греческое нажимается, у примеров 🔊 */
  const pamStr = t => slova(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  function pamHtml(l) {
    const p = EL && window.Pamyatki && Pamyatki.dlya(l); if (!p) return '';
    return `<section class="slv-pam"><h2>Памятка</h2><p class="slv-pamt" lang="el">${esc(p.t)}</p>` + p.b.map(([k, a, b]) =>
      k === 'h' ? `<h3>${pamStr(a)}</h3>` : k === 'x' ? `<p class="slv-pamx"><span class="e" lang="el">${slova(a)}</span>${fsay([a])}<span class="r">${esc(b)}</span></p>` : `<p>${pamStr(a)}</p>`).join('') + '</section>';
  }
  function zametkiHtml(s, t, nr) {
    const f = formyT(s, t), n = nr.ost && f ? bezForm(nr.ost, f) : nr.ost;
    return n ? `<h2>Заметки</h2><p class="slv-zam">${slova(n)}</p>` : '';
  }
  /* избранные слова — общие с Экмафиси (ключ ekmafisi.<id>.izbr, строки { l, s, b }, новые сверху); на сервер — настройкой izbr
     (EK.queueSettings, отправляет Экмафиси), чужие устройства приходят через Экмафиси (app.js, onRemote) */
  /* у английского — свой список: ekmafisi.<id>.izbr-en, настройка izbr-en (27.11.2026) */
  const IZ = EL ? 'izbr' : 'izbr-' + LANG;
  const ikey = () => 'ekmafisi.' + ((window.EK && EK.uid) || 'anon') + '.' + IZ;
  const izbr = () => readJ(ikey()) || [];
  function nastrSet(name, v) {  /* список на устройстве и настройкой — на сервер (как izbr) */
    const k = 'ekmafisi.' + ((window.EK && EK.uid) || 'anon') + '.';
    try { localStorage.setItem(k + name, JSON.stringify(v)); } catch (e) {}
    const t = new Date().toISOString(), tk = k + 'settings.t', T = readJ(tk) || {};  /* отметки времени настроек Экмафиси (app.js, TKEY) */
    T[name] = { v, t }; try { localStorage.setItem(tk, JSON.stringify(T)); } catch (e) {}
    if (window.EK && EK.queueSettings && EK.uid) EK.queueSettings(name, v, t);
  }
  const zvukEstNet = new Set();  /* чего в хранилище нет — второй раз за сеанс не спрашивать */
  const izbrSet = v => { nastrSet(IZ, v); window.dispatchEvent(new CustomEvent('ekmafisi-primery', { detail: { lang: LANG } })); };  /* слово — в копилку Экмафиси (1.01.2027) */
  /* примеры со звёздочкой (Ваше слово 8.12.2026): ★ у примера статьи — фраза идёт на экран блокировки (вперемежку с набором,
     телефон берёт список функцией fraza_moi) и в «Проверку» Экмафиси (своя доля до половины, первыми — app.js, dueList).
     Список — ekmafisi.<id>.primery (у английского primery-en), строки { f, ru, l — слово, z — значение, a — звук примера, t },
     новые сверху; на сервер — настройкой, как избранное. Экмафиси узнаёт о смене событием ekmafisi-primery */
  const PR = EL ? 'primery' : 'primery-' + LANG;
  const primery = () => readJ('ekmafisi.' + ((window.EK && EK.uid) || 'anon') + '.' + PR) || [];
  const STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>';
  const starHtml = l => { const on = izbr().some(x => x.l === l), t = on ? 'Убрать из избранного' : 'В избранное';
    return `<button class="slv-star${on ? ' on' : ''}" aria-pressed="${on}" aria-label="${t}" data-tip="${t}">${STAR}</button>`; };
  const exStarHtml = (f, zi, xi, P = primery(), ps) => { const on = P.some(x => x.f === f), t = on ? 'Убрать из своих фраз' : 'На блокировку и в проверку';
    return `<button class="slv-exstar${on ? ' on' : ''}" data-z="${zi}" data-x="${xi}"${ps ? ' data-ps="1"' : ''} aria-pressed="${on}" aria-label="${t}" data-tip="${t}">${STAR}</button>`; };
  const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const FR = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="1.5" y="9" width="3" height="5.5" rx="1"/><rect x="6.5" y="5.5" width="3" height="9" rx="1"/><rect x="11.5" y="2" width="3" height="12.5" rx="1"/></svg>';
  const POS = [['глагол', 'v'], ['гл.', 'v'], ['фраз', 'v'], ['сущ', 'n'], ['выраж', 'c'], ['идиом', 'c'], ['прил', 'a'], ['нареч', 'd'], ['местоим', 'p'], ['предлог', 'r'], ['союз', 'c'], ['частица', 'q'],
    ['числит', 'm'], ['порядк', 'm'], ['артикль', 't'], ['межд', 'i'], ['прич', 'pp']];
  const posC = p => (POS.find(([k]) => p.startsWith(k)) || [, ''])[1];

  function fitMeta(m) {  /* одна строка: не влезает с крупным кеглем — обычный кегль; всё ещё нет — транскрипция с многоточием */
    if (!m) return;
    m.classList.remove('fit', 'cut');
    if (m.scrollWidth > m.clientWidth) m.classList.add('fit');
    if (m.scrollWidth > m.clientWidth) m.classList.add('cut');
  }
  /* заголовок — одна строка: слово не влезает рядом со значками — кегль меньше, но не мельче основного текста статьи;
     и тогда не влезает (очень длинное слово) — перенос, но страница шире экрана не становится */
  function fitHead(h, art) {
    const h1 = h && h.querySelector('h1'); if (!h1) return;
    h1.style.fontSize = ''; h1.classList.remove('wrap');
    if (h1.scrollWidth <= h1.clientWidth) return;
    const full = parseFloat(getComputedStyle(h1).fontSize), min = parseFloat(getComputedStyle(art).fontSize);
    let fs = Math.max(min, Math.floor(full * h1.clientWidth / h1.scrollWidth * 10) / 10);
    h1.style.fontSize = fs + 'px';
    while (h1.scrollWidth > h1.clientWidth && fs > min) { fs = Math.max(min, fs - 1); h1.style.fontSize = fs + 'px'; }
    if (h1.scrollWidth > h1.clientWidth) h1.classList.add('wrap');
  }
  /* греческие слова — каждое в <span class="slv-w">: касание открывает статью (текст уже экранирован, греческие буквы esc не трогает) */
  /* ширина английского слова жирной антиквой, в em, с запасом: m и w широкие, i и l узкие */
  const shirina = w => [...w].reduce((s, c) => s + (/[mwMW]/.test(c) ? .98 : /[iljtfr'’ .-]/.test(c) ? .42 : /[A-Z]/.test(c) ? .76 : .62), 0).toFixed(2);
  const GRW = /[\u0370-\u03ff\u1f00-\u1fff]+/g;
  /* английское слово — с апострофом внутри (don't, I'm); «&amp;» и прочие замены esc — не слова */
  const ENW = LANG === 'it' ? /&[a-z]+;|[A-Za-zÀ-ÿ]+/g : /&[a-z]+;|[A-Za-z]+(?:['’][A-Za-z]+)*/g;
  const slova = t => EL ? esc(t).replace(GRW, w => `<span class="slv-w">${w}</span>`) : esc(t).replace(ENW, w => w[0] === '&' ? w : `<span class="slv-w">${w}</span>`);
  /* слово → лемма его статьи: точное совпадение по заголовку и всем формам, как в search(). Несколько — заголовок буква
     в букву с ударением («Ο» → ο, «θα» → θα), иначе самая частая (номера идут по частоте): «μου» → εγώ, не редкое μού */
  function slovoLemma(w, pref) {  /* pref — открытая статья: слово — её форма (θείο в «Έχω θείο…» у θείος) — она, не το θείο «сера» */
    let c = D && exactAll('g', nrm(w));
    if (pref && c && c.length) { const pi = by(pref); if (pi !== undefined && c.includes(pi)) return pref; }
    if (D && !EL && !c.length) for (const x of raskryt(en(w)).split(' ')) { c = exactAll('g', x); if (c.length) break; }  /* don't → do, I'm → I */
    if (!c || !c.length) return null;
    const lw = w.normalize('NFC').toLowerCase();
    for (const i of c) { const l = row(i).l; if (l.normalize('NFC').toLowerCase() === lw) return l; }
    return row(c.reduce((a, b) => rk(b) < rk(a) ? b : a)).l;
  }
  /* iz — леммы избранного: у них в списке звезда (Ваше слово 12.12.2026 — и в найденном, и в истории; в «Избранных» — без неё) */
  const rowHtml = (r, iz) => `<button data-l="${esc(r.l)}"><span class="w" lang="${LANG}">${esc(r.s)}${homSup(r.l)}${iz && iz.has(r.l) ? `<span class="slv-li-star" role="img" aria-label="в избранном">${STAR}</span>` : ''}</span><span class="t">${esc(r.b)}</span></button>`;
  const rowOf = i => { const r = row(i); return { l: r.l, s: r.s, b: brief(r.z) }; };
  /* вид — сразу при загрузке модуля: статья о происхождении и строка «Происхождение ›» нужны Экмафиси и без экрана «Словарь» */
  const css = () => { if (!document.getElementById('slv-css')) { const st = document.createElement('style'); st.id = 'slv-css'; st.textContent = CSS; document.head.appendChild(st); } };
  css();
  function mount(root, opts) {
    css();
    /* поле без подсказок: нестандартное name/id, autocomplete/autocorrect выкл. — Chrome не подставляет прошлые вводы, клавиатура не правит */
    root.innerHTML = `<div class="slv${ANDROID ? ' android' : ''}${opts.dve ? ' dve' : ''}"><div class="slv-lev">
      <div class="slv-row"><div class="slv-qw"><input class="slv-q" type="search" name="slv-poisk-x" id="slv-poisk-${Math.random().toString(36).slice(2, 8)}" placeholder="${YAZ.im} или русское слово" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Поиск по словарю" data-lpignore="true" data-form-type="other"><button class="slv-izq" type="button" aria-pressed="false">${STAR}</button></div><button class="slv-hist" type="button" aria-label="История просмотров" data-tip="История просмотров">${CLOCK}</button></div>
      <p class="slv-st"></p><div class="slv-bar hidden"><i></i></div>
      <div class="slv-list"></div></div>
      <article class="slv-art hidden"></article></div>`;
    root.style.minWidth = '0';  /* и в сетке страницы-хозяина */
    if (opts.aside) root.querySelector('.slv-row').appendChild(opts.aside);  /* шестерёнка приложения — в строку поиска, справа */
    const $ = sel => root.querySelector(sel), q = $('.slv-q'), izq = $('.slv-izq'), qw = $('.slv-qw'), st = $('.slv-st'), list = $('.slv-list'), art = $('.slv-art');
    $('.slv-row .slv-hist').addEventListener('click', () => { if (lpDone) { lpDone = false; return; } pick('', 'hist'); });  /* история просмотров — с любого экрана словаря */
    const artY = new Map();  /* статья → прокрутка, когда ушли из неё в другую: «назад» — на то же место */
    /* клавиатура не вылезает при возврате в приложение (27.11.2026): уходя, поле поиска теряет фокус — иначе телефон, вернувшись,
       снова поднимает клавиатуру над полем, в котором остался курсор. Фокус по нажатию на поле — как прежде */
    const bezFokusa = () => { const a = document.activeElement; if (a && root.contains(a) && a.matches('input')) a.blur(); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') bezFokusa(); });
    addEventListener('pagehide', bezFokusa);
    const zal = { l: null, v: null };  /* выбранный залог таблиц этой статьи */
    let res = [], shown = 100, cur = null, curS = null, want = null, listY = 0, mode = null, wantM = null, showTok = 0, hist = false;  /* hist — открыта история просмотров */
    /* широкий экран (27.11.2026): dva — две панели (список на виду и при открытой статье), bok — таблицы рядом со статьёй,
       setka — времена глагола одной таблицей (и в окне статьи поверх страницы, когда оно шире 600 px) */
    const MQ = matchMedia('(min-width: 1000px)'), MQ2 = matchMedia('(min-width: 1360px)');
    const dva = () => !!opts.dve && MQ.matches, bok = () => dva() && MQ2.matches, setka = () => MQ.matches && (!!opts.dve || root.clientWidth >= 600);
    /* шрифт сменили, экран повернули, шрифт догрузился — заголовок и строку под ним заново */
    const refit = () => { if (cur) { fitHead(art.querySelector('.slv-head'), art); fitMeta(art.querySelector('.slv-meta')); } };
    if (window.ResizeObserver) new ResizeObserver(refit).observe($('.slv-row')); else addEventListener('resize', refit);  /* строка поиска меняется с шириной и шрифтом, но не от подбора кегля */
    if (document.fonts) document.fonts.ready.then(refit);
    /* шеврон «наверх» (27.11.2026): прокрутили ниже полутора строк экрана — сверху посередине; нажатие — плавно к началу.
       Прокручивается окно (экран «Словарь», приложение «Словарь») или окно поверх (статья из карточки слова Экмафиси, .sheet) */
    const UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
    const up = Object.assign(document.createElement('button'), { className: 'slv-up', innerHTML: UP, tabIndex: -1 });
    up.setAttribute('aria-label', 'Наверх'); root.firstElementChild.appendChild(up);
    const skrol = () => { for (let e = root.parentElement; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowY; if (o === 'auto' || o === 'scroll') return e; } return null; };
    const upCheck = () => { const sc = skrol(), y = sc ? sc.scrollTop : window.scrollY; up.classList.toggle('on', y > Math.max(300, innerHeight * .6) && root.offsetParent !== null); };
    document.addEventListener('scroll', upCheck, { passive: true, capture: true });
    function naverh(plavno) { const sc = skrol(); (sc || window).scrollTo({ top: 0, behavior: plavno ? 'smooth' : 'auto' }); }
    up.addEventListener('click', () => naverh(true));

    /* под полем — только загрузка и ошибки; число статей — в настройках (Ваше слово 27.11.2026; Slovar.opisanie) */
    const status = () => { st.textContent = ''; if (D) try { localStorage.setItem(STATEY, String(D.ptr.n || D.n)); } catch (e) {} };
    const markCur = () => list.querySelectorAll('button[data-l]').forEach(b => b.classList.toggle('cur', b.dataset.l === cur));
    const drawList = () => { drawList0(); markCur(); izPaint(); };
    /* что под пустой строкой: n — история (недавние), i — избранные; избранных нет — история */
    const vkl = () => izbr().length && (readJ(VKL) || 'n') === 'i' ? 'i' : 'n';
    function izPaint() {
      const on = !!izbr().length && !q.value.trim(), p = on && vkl() === 'i', t = p ? 'Показать историю' : 'Показать избранные';
      qw.classList.toggle('iz', on);
      izq.setAttribute('aria-pressed', String(p)); izq.setAttribute('aria-label', t); izq.dataset.tip = t;
    }
    function drawList0() {
      const val = q.value.trim(), izs = new Set(izbr().map(x => x.l)), rh = r => rowHtml(r, izs);
      if (!val) {  /* «История» — вся история поиска (открытые статьи), из памяти телефона; видна и пока словарь открывается */
        let rec = readJ(recent2()) || [];
        if (!rec.length && D) {  /* прежний список (только леммы) — один раз в новый */
          rec = ((window.EK && EK.uid !== EK.acct ? null : readJ(RECENT)) || []).map(by).filter(i => i !== undefined).map(rowOf);
          if (rec.length) try { localStorage.setItem(recent2(), JSON.stringify(rec)); } catch (e) {}
        }
        const iz = izbr(), vk = vkl();
        list.innerHTML = vk === 'i' ? `<h3>Избранные · ${num(iz.length)}</h3>` + iz.map(r => rowHtml(r)).join('')
          : rec.length ? `<h3>История · ${num(rec.length)}</h3>` + rec.map(rh).join('')
          : D ? '<h3>Самые частые</h3>' + chastye(50).map(i => rh(rowOf(i))).join('') : '';
        return;
      }
      if (!D) return;
      if (!res.length) { list.innerHTML = `<h3>Ничего не нашлось</h3>`; return; }
      list.innerHTML = res.slice(0, shown).map(i => rh(rowOf(i))).join('') + (res.length > shown ? `<button class="more" data-more="1">ещё ${num(Math.min(100, res.length - shown))} из ${num(res.length - shown)}</button>` : '');
      formNotes(val);
    }
    /* «είδα — аорист, 1 ед.» (21.12.2026): запрос — не слово статьи, а форма глагола: под первыми тремя строками — какая это форма */
    const TN = { 'Ενεστώτας': 'наст.', 'Παρατατικός': 'имперфект', 'Αόριστος': 'аорист', 'Στιγμιαίος μέλλοντας': 'буд. однокр.', 'Εξακολουθητικός μέλλοντας': 'буд. длит.', 'Προστακτική': 'повелит.', 'Προστακτική εξακολουθητική': 'повелит. длит.', 'Προστακτική στιγμιαία': 'повелит.', 'Υποτακτική': 'сослагат.', 'Παρακείμενος': 'перфект', 'Υπερσυντελικός': 'давнопрош.' };
    const LICO = { 'εγώ': '1 ед.', 'εσύ': '2 ед.', 'αυτός': '3 ед.', 'εμείς': '1 мн.', 'εσείς': '2 мн.', 'αυτοί': '3 мн.' };
    function formaNota(t, k) {
      for (const b of t || []) {
        if (!TN[b[0]]) continue;
        for (const r of b[3]) for (const col of r[1]) for (const v of col || []) {
          if (gr(String(v).replace(/^(θα|να)\s+/, '').replace(/^~/, '')) === k) return TN[b[0]] + (LICO[String(r[0]).split(/[\/\s]/)[0]] ? ', ' + LICO[String(r[0]).split(/[\/\s]/)[0]] : '');
        }
      }
      return '';
    }
    function formNotes(val) {
      if (!EL || !isGr(val) || /\s/.test(val)) return;
      const k = gr(val.trim());
      [...list.querySelectorAll('button[data-l]')].slice(0, 3).forEach(b => {
        const l = b.dataset.l; if (gr(baza(l)) === k) return;
        const put = t => { const n = formaNota(t, k), tt = b.querySelector('.t'); if (n && tt && b.isConnected && !b.querySelector('.slv-fn')) tt.insertAdjacentHTML('afterbegin', `<span class="slv-fn" lang="ru"><span lang="el">${esc(val.trim())}</span> — ${esc(n)}</span>`); };
        const t0 = tbSync(l); if (t0) put(t0); else if (t0 === undefined) tablicy(l).then(put).catch(() => {});
      });
    }
    /* искали и не нашли (8.12.2026, docs/slovar.md «Журнал ненайденного»): слово, на котором человек остановился (2,5 с без
       ввода) и которого в словаре нет, — в журнал на сервер (kind 'iskal', lemma — запрос как набран); по нему пишутся
       недостающие статьи (так пришло бы αγάπημα). Один раз за открытие страницы на запрос, от трёх букв, без цифр */
    let nnT = 0; const nnBylo = new Set();
    function nenajdeno(v) {
      clearTimeout(nnT);
      const w = v.trim().toLowerCase();
      if (w.length < 3 || w.length > 40 || /\d/.test(w) || nnBylo.has(w)) return;
      nnT = setTimeout(() => {
        if (q.value.trim().toLowerCase() !== w || res.length) return;
        nnBylo.add(w);
        if (window.EK && EK.queueLog && EK.uid) EK.queueLog({ id: uuid(), at: new Date().toISOString(), kind: 'iskal', lang: LANG, lemma: w });
      }, 2500);
    }
    const run = () => { if (!D) return; res = search(q.value); shown = 100; drawList(); if (!res.length) nenajdeno(q.value); else clearTimeout(nnT); };
    /* словарь обновился в фоне (proverit) — номера статей другие: список заново, тихо; открытая статья остаётся */
    window.addEventListener('slovar-zvuk', e => { if (e.detail === LANG && !cur && isRu(q.value)) { res = search(q.value); drawList(); if (res.length) clearTimeout(nnT); } });  /* указатель звучания достроен — дополнить выдачу */
    window.addEventListener('slovar-novoe', () => { status(); if (!cur) { if (q.value.trim()) { res = search(q.value); drawList(); } else drawList(); } });
    let t = 0;
    q.addEventListener('input', () => {
      kSpisku();  /* печатает поверх статьи — к списку, один шаг назад */
      izPaint(); clearTimeout(t); t = setTimeout(run, 120);
    });
    /* к списку — новым шагом истории (opts.onSpisok: хост пишет адрес списка, не показывая заново), не шагом назад: «назад»
       из статьи, открытой из другой статьи, вело к прежней статье, и каждая следующая буква — ещё на одну раньше (Ваше слово
       15.12.2026). Системное «назад» со списка — к статье, где начали печатать */
    function kSpisku() { if ((cur || hist) && !dva()) { cur = null; curS = null; hist = false; showTok++; art.classList.add('hidden'); list.classList.remove('hidden'); st.classList.remove('hidden'); opts.onSpisok && opts.onSpisok(); } }
    izq.addEventListener('click', () => {
      if (lpDone) { lpDone = false; return; }  /* долгим нажатием смотрели подсказку */
      try { localStorage.setItem(VKL, JSON.stringify(vkl() === 'i' ? 'n' : 'i')); } catch (e) {}
      kSpisku(); drawList(); naverh();
    });
    /* Enter — первая статья; поиск, ещё ждущий паузы ввода (120 мс), — сразу: вставили и нажали Enter без паузы */
    const enter = () => { clearTimeout(t); run(); if (res.length) { q.blur(); pick(row(res[0]).l); } };
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); enter(); } });
    /* вставка без фокуса в поле (8.12.2026, Ваше слово): ⌘V / Ctrl+V где угодно на странице словаря — буфер в строку поиска новым
       запросом; Enter вне поля (не на кнопке и не на ссылке) — поиск и первая статья. Окно поверх открыто — слушает только словарь в нём */
    const mojno = () => {
      const a = document.activeElement;
      if (a && a.matches('input, textarea, select, [contenteditable="true"]')) return false;
      if (root.offsetParent === null) return false;  /* этот словарь не на виду */
      return !!root.closest('.sheet') || !document.querySelector('.sheet:not(.hidden)');
    };
    document.addEventListener('paste', e => {
      if (e.defaultPrevented || !mojno()) return;
      const v = ((e.clipboardData && e.clipboardData.getData('text')) || '').split(/\r?\n/).map(x => x.trim()).find(Boolean);
      if (!v) return;
      e.preventDefault();
      q.value = v.slice(0, 200); q.focus({ preventScroll: true });
      q.dispatchEvent(new Event('input'));
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !mojno() || !q.value.trim()) return;
      if (document.activeElement && document.activeElement.closest('button, a, summary')) return;  /* Enter на кнопке — её нажатие */
      e.preventDefault(); enter();
    });
    /* клавиатура компьютера: ↓ из поля — в список подсказок, ↑↓ по списку, ↑ с первой — в поле, Enter — статья, Esc — в поле;
       при любой раскладке, где список виден (10.12.2026, Ваше слово; прежде — только две панели). Буква где угодно — в поиск (две панели) */
    const knopki = () => list.offsetParent === null ? [] : [...list.querySelectorAll('button[data-l]')];
    q.addEventListener('keydown', e => { if (e.key === 'ArrowDown' && !e.isComposing && !e.altKey && !e.metaKey) { const b = knopki()[0]; if (b) { e.preventDefault(); b.focus(); } } });
    list.addEventListener('keydown', e => {
      const k = knopki(), i = k.indexOf(document.activeElement); if (i < 0) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const j = i + (e.key === 'ArrowDown' ? 1 : -1); if (j < 0) q.focus(); else if (k[j]) k[j].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); q.focus(); }
    });
    document.addEventListener('keydown', e => {
      if (!dva() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === ' ') return;
      const a = document.activeElement;
      if (a && a.matches('input, textarea, select, [contenteditable="true"]')) return;
      if (root.offsetParent === null || document.querySelector('.sheet:not(.hidden)')) return;  /* экран словаря не на виду или окно поверх */
      q.focus({ preventScroll: true }); q.select();  /* набранная буква — новым запросом */
    });
    list.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.more) { shown += 100; drawList(); return; }
      pick(b.dataset.l);
    });
    const pick = (l, m) => {
      if (m === 'etym' && etimSync(l) !== null) etimZapis(l);  /* в историю — каждое открытие статьи, как в Экмафиси; статьи нет — не пишется */
      opts.onPick ? opts.onPick(l, m) : api.show(l, m);
    };

    /* долгое нажатие на значок — подсказка словом (title на телефоне не виден); отпустил — нажатие не срабатывает */
    let lp = 0, lpDone = false, tipT = 0;
    const tip = $('.slv').appendChild(Object.assign(document.createElement('div'), { className: 'slv-tip hidden', role: 'tooltip' }));
    function showTip(b) {
      tip.textContent = b.dataset.tip; tip.classList.remove('hidden');
      const r = b.getBoundingClientRect(), w = tip.offsetWidth;
      tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
      tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
      clearTimeout(tipT); tipT = setTimeout(() => tip.classList.add('hidden'), 1600);
    }
    [art, izq, $('.slv-row .slv-hist')].forEach(el => {  /* значки статьи, звезда в поле поиска, часы истории */
      el.addEventListener('pointerdown', e => {
        const b = e.target.closest('[data-tip]'); lpDone = false; clearTimeout(lp);
        if (b) lp = setTimeout(() => { lpDone = true; showTip(b); }, 450);
      });
      ['pointerup', 'pointercancel'].forEach(ev => el.addEventListener(ev, () => clearTimeout(lp)));  /* прокрутка пальцем — pointercancel */
      el.addEventListener('contextmenu', e => { if (e.target.closest('[data-tip]')) e.preventDefault(); });
    });

    /* долгое нажатие на слово (≈ 450 мс) — сразу его статья о происхождении (решение 5.11.2026, как в Экмафиси): заголовок
       статьи, греческое слово примера или выражения, строка списка; обычное нажатие — как прежде. Палец сдвинулся — не в счёт */
    let wl = null, etIzStati = false;  /* происхождение открыто долгим касанием слова статьи — слово в шапке ведёт «назад», иначе — открывает статью */
    const wLemma = el => el.matches('.slv-list button') ? el.dataset.l : el.matches('h1') ? cur : el.matches('.ety-w') ? el.dataset.ety || el.dataset.slv : slovoLemma(el.textContent, cur);
    root.addEventListener('pointerdown', e => {
      const el = e.target.closest('.slv-w, .slv-head h1, .slv-list button[data-l], .ety-w'); if (!el || e.button > 0) return;
      el.classList.add('hold');
      wl = { el, x: e.clientX, y: e.clientY, fired: false, t: setTimeout(() => {
        wl.fired = true; el.classList.remove('hold');
        const l = wLemma(el); if (l && !(l === cur && mode === 'etym')) { etIzStati = el.matches('.slv-head h1') && l === cur; pick(l, 'etym'); }
      }, 450) };
    });
    const wlCancel = () => {  /* после сработавшего — глотаем ближайший click (на телефоне его может и не быть) */
      if (!wl) return; clearTimeout(wl.t); wl.el.classList.remove('hold');
      if (!wl.fired) wl = null; else { const w0 = wl; setTimeout(() => { if (wl === w0) wl = null; }, 400); }
    };
    root.addEventListener('pointermove', e => { if (wl && !wl.fired && Math.hypot(e.clientX - wl.x, e.clientY - wl.y) > 10) wlCancel(); });
    ['pointerup', 'pointercancel'].forEach(ev => root.addEventListener(ev, wlCancel));
    root.addEventListener('click', e => { if (wl && wl.fired) { e.stopPropagation(); e.preventDefault(); wl = null; } }, true);
    root.addEventListener('contextmenu', e => { if (e.target.closest('.slv-w, .slv-head h1, .slv-list button, .ety-w')) e.preventDefault(); });

    art.addEventListener('click', e => {
      if (lpDone && e.target.closest('[data-tip]')) { lpDone = false; return; }
      if (e.target.closest('.slv-back')) { opts.onBack ? opts.onBack() : api.show(null); return; }
      if (e.target.closest('.slv-hist')) { pick('', 'hist'); return; }
      const hb = e.target.closest('.slv-hl button[data-l]'); if (hb) { hb.classList.add('on'); etIzStati = false; pick(hb.dataset.l, 'etym'); return; }
      const sw0 = e.target.closest('.ety-w[data-slv]');  /* слово статьи о происхождении → статья словаря */
      if (sw0) { e.stopPropagation(); sw0.classList.add('on'); setTimeout(() => pick(sw0.dataset.slv), 90); return; }
      const ey = e.target.closest('[data-ety]');
      if (ey) { e.stopPropagation(); ey.classList.add('on'); etIzStati = false; setTimeout(() => pick(ey.dataset.ety, 'etym'), 90); return; }  /* строка «Происхождение ›» и слова статьи */
      const pv = e.target.closest('[data-pis]');
      if (pv && curS) {  /* «Как пишется ›» — разбор раскрывается под строкой, повторное касание сворачивает (Ваше слово 12.12.2026) */
        e.stopPropagation();
        const was = pv.nextElementSibling && pv.nextElementSibling.classList.contains('pv-in') ? pv.nextElementSibling : null;
        pv.classList.toggle('open', !was);
        if (was) { was.remove(); return; }
        const draw = ee => { const pl = Pravopis.places(bezArt(curS.s), cur, pisPos(curS), ee && ee.o), old = pv.nextElementSibling;
          if (old && old.classList.contains('pv-in')) old.remove(); pv.insertAdjacentHTML('afterend', `<div class="pv pv-in">${Pravopis.listHtml(pl)}</div>`); };
        const e0 = etimSync(cur); draw(e0 || null);
        if (e0 === undefined) { const l0 = cur; etim(l0).then(ee => cur === l0 && pv.isConnected && pv.classList.contains('open') && draw(ee), () => {}); }
        return;
      }
      const sk = e.target.closest('[data-skl]');
      if (sk) { e.stopPropagation(); sk.classList.add('on'); setTimeout(() => pick(sk.dataset.skl, 'tab'), 90); return; }  /* слово-образец → его таблицы */
      const st = e.target.closest('[data-sktip]');
      if (st && window.Sklon) {  /* «Тип ›» — описание типа на месте, повторное нажатие сворачивает (Справочника здесь нет) */
        e.stopPropagation();
        const was = art.querySelector('.sk-tx');
        if (was) was.remove(); else st.insertAdjacentHTML('afterend', `<div class="sk-tx">${Sklon.tipText(st.dataset.sktip)}</div>`);
        return;
      }
      const sp = e.target.closest('[data-sptip]');
      if (sp && window.Korotko) {  /* «Спряжение ›» — «Коротко» главы на месте; в Экмафиси — и ссылка на главу */
        e.stopPropagation();
        const was = art.querySelector('.sk-tx');
        if (was) was.remove(); else {
          const g = spGrupa(sp.dataset.sptip), li = (Korotko.spr || []).map(x => `<li>${Pravopis.gk(x).replace(/\*([^*]+)\*/g, '<b>$1</b>')}</li>`).join('');
          sp.insertAdjacentHTML('afterend', `<div class="sk-tx">${g ? `<p><b>${esc(sp.dataset.sptip)}</b> — ${esc(g)}.</p>` : ''}<ul class="ar-ul">${li}</ul>${window.spravGo ? '<button class="pv-rule" data-sp="spr">Глава «Спряжение» ›</button>' : ''}</div>`);
        }
        return;
      }
      const pr = e.target.closest('.pv-rule[data-rule]');
      if (pr && window.Pravopis) {  /* «Правило ›» — текст правила на месте, повторное нажатие сворачивает (Экмафиси ведёт в Справочник, здесь его нет) */
        e.stopPropagation();
        const w = pr.closest('.pv-b'), was = w && w.querySelector('.pv-rx'), r = Pravopis.RB[pr.dataset.rule];
        if (was) was.remove(); else if (w && r) w.insertAdjacentHTML('beforeend', `<div class="pv-rx"><b>${Pravopis.gk(r.t)}</b>${Pravopis.gk(r.x)}</div>`);
        return;
      }
      const lk = e.target.closest('.slv-link'); if (lk) { pick(lk.dataset.l); return; }
      const sw = e.target.closest('.slv-w');
      if (sw) {  /* слово примера → его статья; не нашлось или это та же статья — ничего */
        const l = slovoLemma(sw.textContent, cur);
        if (l && l !== cur) { sw.classList.add('on'); setTimeout(() => pick(l), 90); }  /* подложка успевает мелькнуть */
        return;
      }
      if (mode === 'etym' && e.target.closest('.ety-shapka h2')) { etIzStati && opts.onBack ? opts.onBack() : pick(cur); return; }  /* слово в шапке происхождения — к статье */
      if (e.target.closest('.slv-head h1.slv-tb1')) {  /* слово: статья → таблицы; таблицы → назад к статье, как «← к статье» */
        if (mode === 'tab') opts.onBack ? opts.onBack() : api.show(cur); else pick(cur, 'tab');
        return;
      }
      const zb = e.target.closest('.slv-zal');
      if (zb && cur) {  /* залог: на экране таблиц — сменить на месте (к началу таблиц); в статье — сразу таблицы другого залога */
        zal.l = cur; zal.v = zb.dataset.o;
        const bk = mode === null && art.querySelector('.slv-bok'), t = bk && tbSync(cur);
        if (mode === 'tab') { article(cur, 'tab', curS); naverh(false); }
        else if (t) {  /* таблицы рядом со статьёй: и слово в заголовке — того же залога */
          bk.innerHTML = `<h2>${tbName(curS)}</h2>` + tbHtml(t, zal.v, true); zb.outerHTML = zalBtn(zalogi(t), zal.v);
          const hd = art.querySelector('.slv-head'), zf = zalForma(t, zalogi(t), zal.v) || '', say = hd.querySelector('.slv-say'), kp = hd.querySelector('.slv-kop');
          hd.querySelector('h1').textContent = zf || curS.s; zf ? say.dataset.zf = zf : delete say.dataset.zf; if (kp) kp.dataset.kop = zf || cur;
          fitHead(hd, art);
        }
        else pick(cur, 'tab');
        return;
      }
      if (!cur || !curS) return;
      const s = curS;
      const zv = e.target.closest('.slv-star');
      if (zv) {  /* в избранное / из избранного; новые сверху */
        const v = izbr().filter(x => x.l !== cur), on = !zv.classList.contains('on');
        if (on) v.unshift({ l: cur, s: s.s, b: brief(s.z.map(z => z.ru)) });
        izbrSet(v);
        art.querySelectorAll('.slv-star').forEach(b => b.outerHTML = starHtml(cur));
        drawList();  /* звезда в поле поиска и список избранных (на широком он рядом) */
        return;
      }
      if (e.target.closest('[data-fsay]')) return;  /* 🔊 форм — общий слушатель ниже */
      const b = e.target.closest('.slv-say');
      if (b) {
        if (b.dataset.zf) { play(sayText(b.dataset.zf), null, b); return; }
        const odno = () => play(sayText(s.s), s.a && D.zvuk ? D.zvuk + s.a + '.mp4' : null, b);
        if (!(EL && /^сущ/.test(s.p || ''))) { odno(); return; }
        /* существительное — ед. и мн. ч. одной фразой (Ваше слово 12.12.2026): «η συζήτηση, οι συζητήσεις»; голос — по запросу
           (функция golos, ElevenLabs v4), кэш; записанный заранее звук слова остаётся для карточки и «На слух» */
        b.classList.add('on');
        mnCh(cur, s).then(pl => pl ? play(sayText(s.s + ', ' + pl), null, b) : odno(), odno);
        return;
      }
      const xs = e.target.closest('.slv-exstar');
      if (xs) {  /* свой пример: на блокировку и в проверку / убрать; новые сверху */
        const z = (xs.dataset.ps ? s.ps.z : s.z)[+xs.dataset.z], ex = z.ex[+xs.dataset.x], on = !xs.classList.contains('on');
        const v = primery().filter(x => x.f !== ex.el);
        if (on) v.unshift({ f: ex.el, ru: ex.ru, l: s.s, z: z.ru, a: ex.a || '', t: new Date().toISOString() });
        nastrSet(PR, v);
        xs.outerHTML = exStarHtml(ex.el, xs.dataset.z, xs.dataset.x, v, !!xs.dataset.ps);
        window.dispatchEvent(new CustomEvent('ekmafisi-primery', { detail: { lang: LANG } }));
        return;
      }
      const x = e.target.closest('.slv-exsay');
      if (x) { const ex = (x.dataset.ps ? s.ps.z : s.z)[+x.dataset.z].ex[+x.dataset.x]; play(sayText(ex.el), ex.a && D.zvukP ? D.zvukP + ex.a + '.mp4' : null, x); }
    });

    /* заказанная статья пришла (eOtvet): открыта она — перерисовать */
    window.addEventListener('etim-statya', e => { if ((mode === 'etym' || mode === 'pis') && curS && cur === e.detail.lemma) article(cur, mode, curS); });

    function article(l, m, s) {
      curS = s;
      art.classList.remove('slv-2');
      art.classList.toggle('ety-on', m === 'etym' || m === 'pis');
      if (m === 'skl') m = 'tab';  /* экрана «Склонение» нет (Ваше слово 12.12.2026): таблица — на экране таблиц статьи */
      if (m === 'pis' && EL && window.Pravopis) {  /* «Как пишется» (10.12.2026, app/pravopis.js) — экраном статьи, как происхождение: «←» — к статье */
        mode = 'pis';
        const top = `<div class="slv-etytop"><button class="slv-back">← ${esc(s.s)}</button></div>`;
        const draw = e => {
          const o = e && e.o, w = bezArt(s.s), pl = Pravopis.places(w, l, pisPos(s), o), ru = (s.z[0] && s.z[0].ru || '').split(/;\s*/)[0];
          art.innerHTML = top + `<div class="pv"><div class="pv-head"><span class="pv-hw" lang="el">${Pravopis.wordHtml(w, pl)}</span><button class="slv-say" aria-label="Произнести">${SPK}</button></div>
            ${ru ? `<div class="pv-ru">${esc(ru)}</div>` : ''}${Pravopis.listHtml(pl)}${e ? etimRow(l, e) : ''}
            <p class="pv-foot">Окончание, суффикс и приставку определил код по правилам Справочника; корень — из статьи о происхождении (написана ИИ, человеком не проверена)${o ? '' : e ? '; в статье этого слова раздела «Как пишется» ещё нет — корень надо просто запомнить' : '; статьи об этом слове ещё нет — корень надо просто запомнить'}.</p></div>`;
        };
        const e0 = etimSync(l);
        draw(e0 || null);
        if (e0 === undefined) etim(l).then(e => cur === l && mode === 'pis' && draw(e), () => {});
        return;
      }
      if (m === 'etym') {  /* статья о происхождении — отдельным экраном той же статьи: «←» — к статье словаря */
        mode = 'etym';  /* «←» нет (Ваше слово 12.12.2026): касание слова в шапке — к статье словаря */
        const top = '';  /* полосы с часами нет: часы — в строке поиска (12.12.2026) */
        const draw = e => { art.innerHTML = top + etimHtml(l, e, s.s, true); };
        const e0 = etimSync(l);
        if (e0 !== undefined) draw(e0);
        else {
          art.innerHTML = top + '<p class="slv-tbwait">Открываю статьи о происхождении…</p>';
          etim(l).then(e => cur === l && mode === 'etym' && draw(e), e => { const w = art.querySelector('.slv-tbwait'); if (w) w.textContent = e.message; });
        }
        return;
      }
      const skT = !s.tb && !glagol(s) ? skBloki(l, pisPos(s)) : null;  /* таблицы Викисловаря нет — из кода (app/sklon.js) */
      const tb1 = !!(s.tb || skT), tab = m === 'tab' && tb1;
      /* слово в заголовке (решение 25.11.2026): касание — словоформы (таблицы) и обратно к статье, долгое — происхождение.
         Значка таблиц нет; что слово нажимается, видно по тонкому пунктиру под ним (на экране таблиц — цветом и сплошной чертой) */
      const h1 = `<h1 lang="${LANG}"${tb1 ? ` class="slv-tb1${tab ? ' on' : ''}" role="button" aria-label="${esc(s.s)} — ${tab ? 'к статье' : tbName(s).toLowerCase()}"` : ''}>${esc(s.s)}${homSup(l)}</h1>`;
      /* переключатель залога Е/П (27.11.2026) — у глагола с двумя залогами, когда таблицы в памяти; буква — нынешний залог:
         в статье — первый в таблицах, на экране таблиц — показанный; нажатие — таблицы другого залога */
      const tz = s.tb && glagol(s) && D.ptr.tablicyN ? tbSync(l) : null, vs = zalogi(tz);
      const side = !tab && bok() && (skT || s.tb && D.ptr.tablicyN);  /* от 1360 px — таблицы рядом со статьёй, Е/П меняет их на месте */
      if (zal.l !== l || (!tab && !side)) { zal.l = l; zal.v = null; }  /* статья — залог по умолчанию; касание слова — его таблицы */
      const v = (tab || side) && vs.includes(zal.v) ? zal.v : vs[0];
      /* «← к статье» нет (Ваше слово 12.12.2026): с экрана таблиц к статье — касанием слова */
      let h = `${tab ? '' : `<button class="slv-back slv-bl">← ${opts.backLbl || (q.value.trim() ? 'к списку' : 'к поиску')}</button>`}
        <div class="slv-head">${h1}${zalBtn(vs, v)}<button class="slv-say" aria-label="Произнести">${SPK}</button>${kopBtn(l)}</div>`;
      const zf = zalForma(tz, vs, v);
      if (zf) h = h.replace(`>${esc(s.s)}${homSup(l)}</h1>`, `>${esc(zf)}</h1>`).replace('<button class="slv-say"', `<button class="slv-say" data-zf="${esc(zf)}"`).replace(`data-kop="${esc(baza(l))}"`, `data-kop="${esc(zf)}"`);
      if (tab) {  /* таблицы — отдельным экраном той же статьи */
        mode = 'tab';
        const t = skT || (D.ptr.tablicyN ? tbSync(l) : null), tp = glagol(s) ? spTip(l) : skTip(l, pisPos(s));
        art.innerHTML = h + (t === undefined ? '<p class="slv-tbwait">Загружаю таблицы…</p>' : t ? tbHtml(t, v || null, setka(), glagol(s) ? null : l) + tp + WIKI : '<p class="slv-tbwait">Таблицы для этого слова нет.</p>');
        fitHead(art.querySelector('.slv-head'), art);
        if (t === undefined) tablicy(l).then(() => cur === l && mode === 'tab' && article(l, m, s)).catch(e => { const w = art.querySelector('.slv-tbwait'); if (w) w.textContent = navigator.onLine ? e.message : 'Таблицы ещё не загружались на этот телефон — откройте один раз со связью.'; });
        return;
      }
      mode = null;
      h += `
        <p class="slv-meta">${s.p ? `<span class="slv-pos" data-c="${posC(s.p)}">${esc(s.p)}</span>` : ''}${s.i ? `<span class="ipa">${esc(s.i)}</span>` : ''}${s.r ? `<span class="fr" title="место по частоте${s.v ? ' — вместе с ' + esc(s.v) : ''}">${FR}${num(s.r)}</span>` : ''}${starHtml(l)}</p>
        ${s.v ? `<p class="slv-var">та же лексема: <button class="slv-link" lang="${LANG}" data-l="${esc(s.v)}">${esc(s.v)}</button></p>` : ''}
        ${(s.o || []).map(o => `<p class="slv-var">также форма${o.t ? ' ' + esc(o.t) : ''} от <button class="slv-link" lang="${LANG}" data-l="${esc(o.k)}">${esc(baza(o.k))}${homSup(o.k)}</button></p>`).join('')}`;
      const t0 = s.tb && glagol(s) && D.ptr.tablicyN ? tbSync(l) : null;  /* таблицы в памяти — формы сразу; нет — встанут, когда откроются */
      const nr = notaRazbor(s);
      h += `<div class="slv-nota">${notaHtml(s, t0, nr)}</div>`;
      const PRL = primery();
      /* значения: ps — блок страдательного залога (у примеров data-ps); skryt — номера значений, ушедших в этот блок */
      const znach = (zs, ps, skryt) => '<ol class="slv-z">' + zs.map((z, zi) => skryt && skryt.includes(zi) ? '' : `<li><span class="ru">${z.lb ? `<span class="lb">${esc(z.lb)}</span>` : ''}${esc(z.ru)}</span>${z.ex ? '<ul class="slv-ex">' + z.ex.map((x, xi) =>
        `<li><span class="e" lang="${LANG}">${slova(x.el)}</span><button class="slv-exsay" data-z="${zi}" data-x="${xi}"${ps ? ' data-ps="1"' : ''} aria-label="Произнести пример">${SPK}</button>${exStarHtml(x.el, zi, xi, PRL, ps)}${SRC[x.src] ? `<span class="slv-src">${SRC[x.src]}</span>` : ''}<span class="r">${esc(x.ru)}</span></li>`).join('') + '</ul>' : ''}</li>`).join('') + '</ol>';
      const ps = s.ps;
      /* пояснение у ссылки: греческое — греческим шрифтом (καθ-, κάθισα, θα καθίσω) */
      const psGr = x => esc(x).replace(/-?[\u0370-\u03ff\u1f00-\u1fff]+-?(?:,? [\u0370-\u03ff\u1f00-\u1fff]+-?)*/g, m => `<span lang="${LANG}">${m}</span>`);
      h += znach(s.z, false, ps && ps.z ? ps.h : null);
      /* страдательный залог глагола (Ваше слово 10.12.2026, «1000 частотных»; tools/slovar_passiv.py): всегда под значениями —
         на телефоне П ведёт к таблицам, не в статью. Форма — своя статья (βρίσκομαι) — ссылкой на неё */
      if (ps) h += `<h2 class="slv-psh"><span lang="el">Παθητική φωνή</span>${ps.k ? `<button class="slv-link f" lang="${LANG}" data-l="${esc(ps.f)}">${esc(ps.f)} ›</button>`
        : `<span class="f" lang="${LANG}">${esc(ps.f)}</span>${fsay([ps.f])}`}</h2>` + (ps.p ? `<p class="slv-psp">${psGr(ps.p)}</p>` : '')
        + (ps.z ? znach(ps.z, true) : '');
      /* обратно — у отложительного (κάθομαι): глагол того же корня, что берёт «действительное» значение (καθίζω; 12.12.2026) */
      if (s.ak) h += `<h2 class="slv-psh"><span lang="el">Ενεργητική φωνή</span><button class="slv-link f" lang="${LANG}" data-l="${esc(s.ak.f)}">${esc(s.ak.f)} ›</button></h2>`
        + `<p class="slv-psp">${psGr(s.ak.p)}</p>`;
      h += pamHtml(l);  /* памятка (app/pamyatki.js) — после значений, до выражений */
      const vyr = [...nr.vyr, ...(s.f || [])];  /* образцы из заметки — первыми */
      if (vyr.length) h += '<h2>Выражения</h2><div class="slv-ph">' + vyr.map(x => `<div>${x.lb ? `<span class="lb">${esc(x.lb)}</span> ` : ''}<span class="e" lang="${LANG}">${slova(x.el)}</span>${x.ru ? ' — ' + esc(x.ru) : ''}</div>`).join('') + '</div>';
      h += `<div class="slv-zamb">${zametkiHtml(s, t0, nr)}</div>`;
      if (s.c && s.c.length && !s.tb) h += `<h2>${EL ? 'Частые формы' : 'Формы'}</h2><div class="slv-forms" lang="${LANG}">${s.c.map(esc).join(', ')}</div>`;
      const e0 = etimSync(l);  /* «Происхождение ›» с выжимкой; файл ещё открывается — строка встанет, когда откроется */
      h += `<div class="slv-ety">${etyRows(l, s, e0)}</div>` + WIKI;
      if (side) {  /* статья слева, таблицы справа; таблицы ещё не в памяти — встанут, когда откроются */
        const ts = skT || tbSync(l), gs = glagol(s);  /* у склонения — без заголовка «Склонение» (Ваше слово 12.12.2026), с «Тип ›» */
        const bokH = t => t ? (gs ? `<h2>${tbName(s)}</h2>` : '') + tbHtml(t, (vs.includes(zal.v) ? zal.v : zalogi(t)[0]) || null, true, gs ? null : l) + (gs ? spTip(l) : skTip(l, pisPos(s))) : '';
        art.classList.add('slv-2');
        art.innerHTML = `<div class="slv-osn">${h}</div><aside class="slv-bok">${ts === undefined ? '<p class="slv-tbwait">Загружаю таблицы…</p>' : bokH(ts)}</aside>`;
        if (ts === undefined) tablicy(l).then(t => { const b = cur === l && mode === null && art.querySelector('.slv-bok'); if (b) b.innerHTML = bokH(t); }).catch(() => {});
      } else art.innerHTML = h;
      if (t0 === undefined) tablicy(l).then(t => {
        if (!t || cur !== l || mode !== null) return;
        const b = art.querySelector('.slv-nota'), z = art.querySelector('.slv-zamb'), vs = zalogi(t), hd = art.querySelector('.slv-head');
        if (b) b.innerHTML = notaHtml(s, t, nr); if (z) z.innerHTML = zametkiHtml(s, t, nr);
        if (vs.length && hd && !hd.querySelector('.slv-zal')) { hd.querySelector('.slv-say').insertAdjacentHTML('beforebegin', zalBtn(vs, vs[0])); fitHead(hd, art); }
      }).catch(() => {});
      if (e0 === undefined) etim(l).then(e => { const b = cur === l && mode === null && art.querySelector('.slv-ety'); if (b) b.innerHTML = etyRows(l, s, e); }).catch(() => {});
      fitHead(art.querySelector('.slv-head'), art);  /* до отрисовки: страница ни на миг не шире экрана */
      requestAnimationFrame(() => fitMeta(art.querySelector('.slv-meta')));
      const rec = (readJ(recent2()) || []).filter(x => x.l !== l); rec.unshift({ l, s: s.s, b: brief(s.z.map(z => z.ru)) });
      try { localStorage.setItem(recent2(), JSON.stringify(rec.slice(0, HIST_MAX))); } catch (e) {}
    }

    /* история просмотров статей о происхождении (etimIstoriya): последние сверху, слово и значения, выжимка, сколько раз; поиск сверху.
       Адрес #/hist (в Экмафиси #slovar//hist); нажатие на строку — статья о происхождении */
    function istoriya() {
      const was = cur, y = window.scrollY;
      if (was) artY.set(was, y); else if (!hist) listY = y;
      showTok++; want = null; wantM = 'hist'; cur = null; curS = null; mode = 'hist'; hist = true;
      art.classList.remove('ety-on');
      art.innerHTML = `<button class="slv-back">← назад</button><h2 class="slv-hh">История просмотров</h2>
        <input class="slv-q slv-hq" type="search" placeholder="Поиск в истории" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Поиск в истории" data-lpignore="true" data-form-type="other">
        <div class="slv-list slv-hl"></div>`;
      art.classList.remove('hidden', 'slv-2'); if (!dva()) { list.classList.add('hidden'); st.classList.add('hidden'); } markCur();
      const hq = art.querySelector('.slv-hq'), box = art.querySelector('.slv-hl'), items = etimIstoriya();
      const draw = () => {
        if (!hist) return;
        const v = hq.value.trim(), g = gr(v), r = ru(v);
        const rows = items.map(x => Object.assign({ e: etimSync(x.l) || null }, x))
          .filter(x => !v || gr(x.l).includes(g) || (x.e && (gr(x.e.s || '').includes(g) || ru(x.e.z || '').includes(r))));
        box.innerHTML = rows.length ? rows.map(x => `<button data-l="${esc(x.l)}"><span class="w"><span lang="${LANG}">${esc((x.e && x.e.s) || x.l)}</span>${x.e && x.e.z ? ` <span class="r">${esc(x.e.z.split(';')[0])}</span>` : ''}</span>`
          + `<span class="t">${x.e && x.e.g ? esc(x.e.g) + ' · ' : ''}${x.n} ${raz(x.n)}</span></button>`).join('')
          : `<p>${items.length ? 'Ничего не найдено.' : 'Пока пусто: статью о происхождении открывает долгое нажатие на слово.'}</p>`;
      };
      hq.addEventListener('input', draw);
      draw();
      if (etimSync('') === undefined) etimLoad().then(draw, () => {});
      window.scrollTo(0, 0);
    }

    const perestroit = () => {  /* окно сузили или расширили через порог: панели и таблицы — заново, статья та же */
      const sp = (!!cur || hist) && !dva(); list.classList.toggle('hidden', sp); st.classList.toggle('hidden', sp);
      if (cur && curS) { article(cur, mode || undefined, curS); refit(); }
    };
    MQ.addEventListener('change', perestroit); MQ2.addEventListener('change', perestroit);
    const api = {
      show(l, m) {
        if (m === 'hist') return istoriya();
        const wasH = hist; hist = false;  /* l — статья; null — список; m — 'tab': таблицы этой статьи */
        want = l; wantM = m || null;
        const tok = ++showTok, was = cur, y = window.scrollY;
        if (!D) { if (!l) drawList(); return; }  /* словарь ещё открывается: список «Недавних» уже виден, статья — когда готов */
        let i = l ? by(l) : undefined;
        if (l && i === undefined) {  /* статьи нет — форма другого слова (δεχτεί, ссылка из истории): статья, к которой форма ведёт */
          const l2 = slovoLemma(l);
          if (l2 && l2 !== l) { l = l2; i = by(l2); }
        }
        const put = s => {
          if (tok !== showTok) return;  /* пока разбиралась, открыли другое */
          if (s) article(l, m, s);
          cur = s ? l : null; if (!s) curS = null;
          if (cur && !was && !wasH) listY = y;  /* уходим со списка в статью — запомнить прокрутку */
          if (cur && was && was !== cur) artY.set(was, y);  /* из статьи в статью (слово примера) */
          const sp = !!cur && !dva();  /* на широком список остаётся */
          art.classList.toggle('hidden', !cur); list.classList.toggle('hidden', sp); st.classList.toggle('hidden', sp); markCur();
          if (!cur) { drawList(); art.classList.remove('ety-on'); }
          if (cur) {
            refit();
            const ay = was !== cur && artY.has(cur) ? artY.get(cur) : 0; artY.delete(cur);
            window.scrollTo(0, ay);
            requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, ay)));  /* поверх прокрутки браузера после popstate — и к началу (12.12.2026: с таблиц к статье слово не уезжает) */
          }
          else if (was || wasH) {  /* назад к списку — на прежнее место; запрос в поле остаётся */
            const y = listY; window.scrollTo(0, y);
            requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y)));  /* браузер после popstate восстанавливает свою прокрутку — поверх неё */
          }
          /* список → список (повторный вызов маршрута) — прокрутку не трогаем */
        };
        if (i === undefined) put(null);
        else stat(i).then(put, e => { console.warn('slovar: статья', e); put(null); });
      },
      focus() { if (!cur && !hist && document.visibilityState === 'visible') q.focus({ preventScroll: true }); },
      ready: null
    };
    drawList();
    const bar = $('.slv-bar'), slow = setTimeout(() => { if (!D) st.textContent = 'Открываю словарь…'; }, 400);  /* из кэша — доли секунды, надпись не мелькает */
    /* поиск готов раньше, чем докачаны статьи (они идут следом, тем же счётом байтов): полоса и надпись живут, пока не скачано всё,
       и убираются по концу статей — иначе докачка статей снова зажигала полосу и она оставалась на «99 %» (Ваше слово 05.12.2026) */
    let konec = false;
    const hod = f => { if (konec) return; bar.classList.remove('hidden'); bar.firstElementChild.style.width = Math.min(100, f * 100).toFixed(0) + '%'; st.textContent = `Загружаю словарь — один раз, дальше без сети · ${Math.min(99, Math.round(f * 100))} %`; };
    const zakryt = msg => { konec = true; bar.classList.add('hidden'); if (msg) st.textContent = msg; else status(); };
    api.ready = load(hod)
      .then(d => { clearTimeout(slow); d.s ? zakryt() : d.sP.then(() => zakryt(), e => zakryt(navigator.onLine ? 'Статьи словаря не догрузились — откройте словарь ещё раз.' : 'Статьи словаря не догрузились: пропала связь. Откройте словарь ещё раз со связью.'));
        if (q.value.trim()) run(); api.show(want, wantM); if (EL) etimLoad().catch(e => console.warn('slovar: этимология', e)); })
      .catch(e => { clearTimeout(slow); zakryt(e.message || String(e)); });
    return api;
  }

  /* статья по лемме для хозяина (карточка слова Экмафиси): est — есть ли (undefined — словарь ещё не открыт), statya — сама */
  /* словаря языка нет (не выложен) или нет сети при первом открытии — статьи нет, и 5 минут сервер снова не спрашиваем */
  let netDo = 0;
  const est = l => D ? by(l) !== undefined : Date.now() < netDo ? false : undefined;
  const statya = l => Date.now() < netDo ? Promise.resolve(null)
    : load().then(() => { const i = by(l); return i === undefined ? null : stat(i); }, e => { netDo = Date.now() + 5 * 60e3; console.warn('slovar ' + LANG + ':', e.message || e); return null; });
  /* строка для настроек: «81 201 статья · ищется по-гречески, латиницей и по-русски»; словарь ни разу не открывался — '' */
  const opisanie = () => { let n = D ? D.ptr.n || D.n : 0; if (!n) try { n = +localStorage.getItem(STATEY) || 0; } catch (e) {}
    return n ? `${num(n)} ${n % 10 === 1 && n % 100 !== 11 ? 'статья' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'статьи' : 'статей'}` : ''; };  /* без «ищется по-гречески…» (Ваше слово 12.12.2026) */
  return { lang: LANG, mount, load, opisanie, search: q => (D ? search(q) : []),
    /* лемма глагола, если слово — его форма (по указателю форм словаря): «ошибка в форме глагола» ведёт в главу (app.js, vbLink) */
    formaGlagola: w => { if (!D || !EL) return ''; const k = gr(String(w)); for (const i of exactAll('g', k)) { const l = baza(row(i).l); if (/(ω|ώ|μαι)$/.test(l) && gr(l) !== k) return l; } return ''; }, get data() { return D; },
    /* слово → лемма по указателю форм; словарь не открыт — undefined, не нашлось — null (счётчик слов Экмафиси, app/slova.js) */
    lemma: w => { if (!D) return undefined; const l = slovoLemma(String(w)); return l ? baza(l) : null; }, zamer, proverit: () => proverit(true), est, statya,
    etimLoad, etim, etimSync, etimHtml, etimRow, etimZapis, etimIstoriya, etimProverit: () => etimCheck(true),
    kratko: EL ? kratko : () => Promise.resolve(''), kratkoHtml: EL ? kratkoHtml : () => '',
    /* сказать слово (карточка слова Экмафиси): артикль на выбор — один, как в статье; Azure по запросу (кэш) или голос телефона */
    skazat: (text, btn, path) => play(sayText(text), path || null, btn), SPK, kopBtn, fsay,
    /* заранее озвученный файл из хранилища (в кэш словаря) — Blob или null; «Неправильные глаголы» Экмафиси (9.12.2026) */
    fail: path => cached(ckey(path), () => EK.remote(path)).catch(() => null),
    /* звук фразы тем же голосом и кэшем, без проигрывания — «Собери» по-английски играет сам, со своей скоростью (28.11.2026) */
    zvuk: text => azureBlob(sayText(text), null),
    /* только уже озвученное — кэш или хранилище, без заказа новой озвучки («На слух» из копилки, 1.01.2027); l — слово статьи: его запись */
    zvukEst: async (text, l) => {
      const t = sayText(text), net = zvukEstNet;
      if (net.has(t)) return null;
      for (const g of ZGOLOSA) { const p = await zaprosPut(g, t), b = await cached(ckey(p), () => EK.remote(p)); if (b) return b; }
      if (l) { const s = await statya(l); if (s && s.a && D.zvuk) { const p = D.zvuk + s.a + '.mp4', b = await cached(ckey(p), () => EK.remote(p)); if (b) return b; } }
      if (navigator.onLine) net.add(t);
      return null;
    },
    /* звук примера словаря по его файлу (фраза блокировки, 12.12.2026): прежний голос — через переозвучку, как в статье */
    zvukP: (text, path) => azureBlob(sayText(text), path),
    /* ключ кэша заранее озвученного файла: у примера Crhysa — свой («На слух» Экмафиси, тот же кэш) */
    klyuch: async path => (await vid(path)) === 'novyj' ? novyjKey(path) : ckey(path) };
};
const yazyk = l => VSE[l] || (VSE[l] = sozdat(l));
window.Slovar = Object.assign(yazyk('el'), { yazyk });
/* 🔊 у строки форм (fsay) — один слушатель на страницу: в статье, карточке слова, окне «Слово», подсказке «На слух» */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-fsay]'); if (!b) return;
  e.stopPropagation(); yazyk(b.dataset.lang || 'el').skazat(b.dataset.fsay, b, b.dataset.fz);
});
})();
