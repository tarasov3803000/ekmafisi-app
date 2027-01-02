/* «Ментор» — наставник внутри Экмафиси (1.01.2027, docs/tyutor.md): знакомство, показ программы на живом экране,
   план на сегодня, наблюдения, ответы на вопросы. Всё считается на устройстве из журнала занятий (app.js: minutyDni, dueList,
   wordStats, prognozDannye, S.written): без сети, без ИИ и без расходов.
   Правила голоса: советует, а не велит; одна мысль за раз; у совета есть причина; сравнивает только с собой прежним;
   пропуск — не вина; серий, очков и красных цифр нет. */
const Tyutor = (() => {
  const IMYA = 'Ментор', TKEY_ = 'ekmafisi.tutor', el = id => document.getElementById(id);
  const LVLS = { A1: 'с самого начала', A2: 'кое-что знаю', B1: 'читаю и понимаю' };
  const load = () => Object.assign({ zn: null, tury: {}, pod: {}, tiho: false, glavy: {}, vyk: null }, read(TKEY_) || {});
  let T = null;
  const t_ = () => T || (T = load());
  const save_ = () => { write(TKEY_, T); setSynced('tutor', { zn: T.zn, tury: T.tury, pod: T.pod, tiho: T.tiho, glavy: T.glavy, vyk: T.vyk }); };
  const den0 = () => dayOf(Date.now()).getTime();
  const L = () => G.lang || 'el';
  const pl = (n, a, b, c) => `${n} ${plural(n, a, b, c)}`;
  const mn = n => pl(Math.max(1, Math.round(n)), 'минута', 'минуты', 'минут');
  const mnV = n => pl(Math.max(1, Math.round(n)), 'минуту', 'минуты', 'минут');

  /* портрет: бородатый грек в медальоне, пять пятен; моргает сам, на «рад» щурится */
  const lico = (cls = '') => `<svg class="tu-l ${cls}" viewBox="0 0 64 64" aria-hidden="true">
    <circle class="l-bg" cx="32" cy="32" r="32"/>
    <path class="l-pl" d="M9 54.5C12 46 20 43 32 43s20 3 23 11.500A32 32 0 0 1 32 64 32 32 0 0 1 9 54.500z"/>
    <path class="l-sk" d="M20 23c0-8 5-12 12-12s12 4 12 12v9c0 8-5 13-12 13s-12-5-12-13z"/>
    <path class="l-vl" d="M17.500 27c-2.500-2-2.500-5-1-7-1-3.500 1-6.500 4-7.500 1-3.500 4.500-5 7.500-4 2.500-2 6-2 8 0 3.500-1 6.500.5 7.500 4 3 1 5 4 4 7.500 1.500 2 1.500 5-1 7-1-4-2.500-7-5-8-5 1.800-13 1.800-19 0-2.500 1-4 4-5 8z"/>
    <path class="l-vl" d="M17.500 27.500c1.500 1.500 2.500 4.500 4.500 5.500 2.500 1 4.500-1.600 10-1.600s7.500 2.600 10 1.600c2-1 3-4 4.500-5.500.8 5-.2 9-1.600 11.500.3 3-1.500 5-3.400 5.600-.6 3-3 4.600-5.200 4.400-1.200 1.800-2.800 2.600-4.300 2.600s-3.100-.8-4.300-2.600c-2.200.2-4.600-1.400-5.200-4.400-1.900-.6-3.700-2.600-3.400-5.600-1.400-2.500-2.400-6.500-1.600-11.500z"/>
    <path class="l-nos" d="M32 23.500v6.200"/><path class="l-rot" d="M28.300 36c2.300 1.900 5.100 1.900 7.400 0"/>
    <path class="l-br" d="M23.500 22.300c1.500-1.300 3.700-1.400 5.200-.5M35.300 21.800c1.500-.9 3.700-.8 5.200.5"/>
    <g class="l-gl"><circle cx="26.500" cy="26" r="1.700"/><circle cx="37.500" cy="26" r="1.700"/></g></svg>`;
  const OK = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>';
  const X = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  /* ---------- что Ментор знает об ученике ---------- */
  /* ошибка письма → глава «Справочника»: слово узнано по основе, разошлось окончание; падеж — по артиклю перед именем */
  const GL = {
    rod: { ch: 'skl', t: 'родительный падеж', gde: '«Существительные»' }, vin: { ch: 'skl', t: 'винительный падеж', gde: '«Существительные»' },
    adj: { ch: 'adj', t: 'окончания прилагательных', gde: '«Прилагательные»' }, art: { ch: 'art', t: 'артикль', gde: '«Артикль и местоимения»' },
    pas: { ch: 'pas', t: 'глаголы на -ομαι', gde: '«Глаголы на -ομαι»' }, spr: { ch: 'spr', t: 'формы глагола', gde: '«Спряжение»' },
    nu: { ch: 'nu', t: 'конечное -ν', gde: '«Конечное -ν»' }
  };
  const gol = w => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ');
  function oshibki(m, p, pishet) {  /* → [{ v — вид, u — написано, o — верно }] */
    if (m.lang !== 'el' || !pishet) return [];
    const U = tok(pishet), O = tok(TX(p)), R = [];
    O.forEach((o, k) => {
      if (U.some(u => sim(u, o) === 2)) return;
      const go_ = gol(o), W = (p.words || []).find(w => gol(w.t) === go_), pos = ((m.lexicon || {})[W && W.l] || {}).pos || '';
      if (/^арт/.test(pos) || (W && W.l === 'ο')) { const u = U.find(u => nuPair(u, o)); R.push({ v: u ? 'nu' : 'art', u: u || '', o, k }); return; }
      const u = U.find(u => { const a = gol(u), n = Math.max(3, Math.floor(go_.length * .5)); return a !== go_ && a.slice(0, n) === go_.slice(0, n); });
      if (!u) return;
      const pr = [O[k - 1], O[k - 2]].filter(Boolean).map(gol);
      const v = /^гл/.test(pos) ? (/μαι$/.test(gol(W.l)) ? 'pas' : 'spr') : /^прил/.test(pos) ? (pr.some(x => /^(του|τησ|των)$/.test(x)) ? 'rod' : 'adj')
        : pr.some(x => /^(του|τησ|των)$/.test(x)) ? 'rod' : pr.some(x => /^(τον|την|τη|τουσ|τισ|στον|στην|στη|στουσ|στισ)$/.test(x)) ? 'vin' : null;
      if (v) R.push({ v, u, o, k });
    });
    /* «του σκύλος»: артикль верный — одна ошибка имени; «το σκύλο του» — артикль и имя вместе — тоже одна, по имени */
    return R.filter(x => x.v !== 'art' || !R.some(y => y !== x && Math.abs(y.k - x.k) <= 2 && (y.v === 'rod' || y.v === 'vin')));
  }

  let KESH = null;
  function sost(lang = L()) {
    const t0 = den0();
    const D = minutyDni(lang), w = wordStats(lang), pd = prognozDannye(lang, w, D), min = d => ((D.get(d) || {}).all || 0) / 60;
    const dni = n => [...Array(7)].map((_, j) => min(addDays(t0, -7 * n - 6 + j - 1)));  /* семь полных дней до сегодня: n = 0; неделей раньше: n = 1 */
    const A = dni(0), B = dni(1), sum = a => a.reduce((x, y) => x + y, 0);
    let pereryv = null; for (let j = 1; j < 400; j++) if (min(addDays(t0, -j)) >= 1) { pereryv = j - 1; break; }
    /* сегодня: отметки по режимам — разные фразы */
    const sg = { check: new Set(), povt: new Set(), bt: new Set(), soberi: new Set(), ok: new Set() };
    const tx = langTexts(lang).map(m => {
      const s = stateOf(m), pv = new Set(), bt = new Set(); let t1 = 0;
      s.log.forEach(x => {
        if (!x.p || UNDO[x.m]) return; const t = tOf(x); t1 = Math.max(t1, t);
        const k = x.m === 'check' ? 'check' : x.m === 'povt' || x.m === 'skor' ? 'povt' : VHOD[x.m] ? 'bt' : x.m === 'learned' ? 'ln' : null;
        if (k === 'povt') pv.add(x.p); if (k === 'bt' || k === 'check' || k === 'ln') bt.add(x.p);
        if (t >= t0 && sg[k]) { sg[k].add(m.id + '/' + x.p); if (k === 'check' && x.c === 'g') sg.ok.add(m.id + '/' + x.p); }
      });
      const n = m.phrases.length, nov = m.phrases.filter(p => !pv.has(p.id) && !bt.has(p.id)), pis = m.phrases.filter(p => pv.has(p.id) && !bt.has(p.id) && !s.log.some(x => x.p === p.id && tOf(x) >= t0));
      return { m, s, n, nov, pis, t1, nachat: nov.length < n };
    });
    /* «Проверка» берёт и фразы вне текстов (блок копилки: словарь, «Переводчик», «Собери», свои) — их отметки тоже в счёт дня */
    const blk = langAll(lang).filter(m => m.blok).map(m => ({ m, s: stateOf(m) }));
    blk.forEach(({ m, s }) => s.log.forEach(x => { if (!x.p || tOf(x) < t0) return; const k = x.m === 'check' ? 'check' : x.m === 'povt' ? 'povt' : null; if (k) { sg[k].add(m.id + '/' + x.p); if (k === 'check' && x.c === 'g') sg.ok.add(m.id + '/' + x.p); } }));
    (read(SBLKEY) || []).forEach(x => { if ((x.l || 'el') === lang && tOf(x) >= t0 && MODE_KEY[x.m] === 'soberi') sg.soberi.add(x.p); });
    /* слабое место: ошибки письма за три недели, не меньше трёх одного вида */
    const E = {}; let vsego = 0;
    [...tx, ...blk].forEach(({ m, s }) => m.phrases.forEach(p => {
      if (!s.written[p.id] || !/[ry]/.test(s.colors[p.id] || '') || Date.parse(s.ts[p.id] || 0) < addDays(t0, -21)) return;
      oshibki(m, p, s.written[p.id]).forEach(o => { vsego++; (E[o.v] = E[o.v] || []).push(Object.assign({ p, m }, o)); });
    }));
    const sl = Object.keys(E).filter(k => E[k].length >= 3 && !(t_().glavy[GL[k].ch] > addDays(t0, -7) && t_().glavy[GL[k].ch] < t0)).sort((a, b) => E[b].length - E[a].length)[0];
    /* свой темп: минут на фразу по режиму за 28 дней; мало данных — обычный */
    const per = {}, cnt = {}; D.forEach((o, d) => { if (d >= addDays(t0, -27)) Object.keys(o.m).forEach(k => per[k] = (per[k] || 0) + o.m[k] / 60); });
    [...tx, ...blk].forEach(({ s }) => s.log.forEach(x => { const k = MODE_KEY[x.m]; if (k && tOf(x) >= addDays(t0, -27)) cnt[k] = (cnt[k] || 0) + 1; }));
    const temp = (k, d) => cnt[k] >= 20 && per[k] ? Math.min(d * 2, Math.max(d / 2, per[k] / cnt[k])) : d;
    return { lang, t0, D, w, pd, A, B, wk: sum(A), pw: sum(B), dn: A.filter(x => x >= 1).length, pereryv, sg, tx, due: dueList(lang), sl: sl && { k: sl, E: E[sl], ...GL[sl] },
      r: { check: temp('check', .6), skor: temp('skor', .8), bt: temp('bt', 1.1), soberi: 1, nasluh: 1 }, min, novichok: !tx.some(x => x.nachat) };
  }

  /* ---------- к чему это приведёт (слова Антона 1.01.2027: стимул положительный, тонкий) ----------
     Говорим о словаре уровня, не об уровне. Темп — свой, за 28 дней (prognozDannye); пока его нет — счёт по настоящим текстам:
     половина времени на новое, фраза проходит «Повторение» и «Обратный перевод», слова считаются один раз, доходит 0,8.
     Дальше 12 недель не загадываем: вместо далёкого срока — ближайший месяц; нечего обещать — молчим. */
  const lemy = (m, p) => slBezImen(m, slFraza(p, m.lang || 'el'));  /* те же слова, что у счётчика (app/slova.js) */
  const novSlov = (s, m, F) => { const N = new Set(); F.forEach(p => lemy(m, p).forEach(l => s.w.okSet.has(l) || N.add(l))); return N.size; };
  function slovVDen(s, mpd) {
    if (s.pd.dni >= 7) return s.pd.v * s.pd.k * mpd;
    const F = []; nach(s).forEach(x => x.nov.forEach(p => F.push([x.m, p]))); svezhie(s).forEach(x => x.m.phrases.forEach(p => F.push([x.m, p])));
    const n = Math.round(mpd * .5 / (s.r.skor + s.r.bt) * 30), N = new Set(); F.slice(0, n).forEach(([m, p]) => lemy(m, p).forEach(l => s.w.okSet.has(l) || N.add(l)));
    return N.size * (n > F.length ? Math.pow(n / F.length, .7) : 1) * .8 / 30;  /* текстов меньше, чем фраз за месяц, — дальше новых слов на фразу всё меньше */
  }
  function vperedi(s, mpd) {  /* { ur, ned } — словарь уровня за столько недель; { za, budet, dolya } — прибавка за месяц; null — молчим */
    const r = slovVDen(s, mpd), st = stupen(s.lang, s.w.ok); if (!(r > 0) || !st.next) return null;
    const d = (st.thr - s.w.ok) / r; if (d <= 84) return { ur: st.next, ned: Math.max(1, Math.ceil(d / 7)), thr: st.thr };
    const za = Math.floor(r * 30 / 10) * 10, budet = Math.floor((s.w.ok + za) / 10) * 10; if (za < 10) return null;
    const q = budet / st.thr; return { za, budet, ur: st.next, dolya: q >= .9 ? 'почти весь' : q >= .75 ? 'три четверти' : q >= .5 ? 'половина' : q >= .33 ? 'треть' : q >= .25 ? 'четверть' : '' };
  }
  const srok = n => n === 1 ? 'примерно за неделю' : `примерно за ${pl(n, 'неделю', 'недели', 'недель')}`;
  const vpTxt = v => v.ned ? `${srok(v.ned)} соберётся словарь уровня ${v.ur}` : (s => v.budet > v.za + 9 ? `за месяц прибавится около ${s(v.za)}, всего станет примерно ${v.budet}` : `за месяц в активном запасе будет около ${s(v.budet)}`)(n => pl(n, 'слова', 'слов', 'слов')) + (v.dolya ? `. Это ${v.dolya} ${v.dolya === 'почти весь' ? 'словарь' : 'словаря'} уровня ${v.ur}` : '');
  const vpMin = (s, mpd) => { const v = vperedi(s, mpd); return v ? `Если по ${mn(mpd)} каждый день, то ${vpTxt(v)}.` : ''; };
  /* на полке — по настоящему ходу двух последних недель, не чаще раза в неделю и только когда план сделан */
  function vpPolka(s) {
    const h = (s.wk + s.pw) / 14; if (s.pd.dni < 7 || s.dn < 4 || s.pereryv >= 2 || h < 3) return '';
    if (T.prog && T.prog !== s.t0 && T.prog > addDays(s.t0, -7)) return '';
    const v = vperedi(s, h); if (!v) return ''; if (T.prog !== s.t0) { T.prog = s.t0; write(TKEY_, T); }
    return `Если так и продолжать, ${vpTxt(v)}.`;
  }

  /* ---------- план на сегодня ---------- */
  const mpd_ = s => (read(MKEY) || {})[s.lang] || (t_().zn && t_().zn.mpd) || mpdOf(s.lang, s.pd);
  const nach = s => s.tx.filter(x => x.nachat).sort((a, b) => b.t1 - a.t1);
  const sleduyuschij = s => svezhie(s)[0] || null;
  function svezhie(s) {  /* новый текст: своего уровня, затем ближайший выше; начатые — мимо */
    const lv = LEVELS[(t_().zn && t_().zn.lvl) || (nach(s)[0] || { m: {} }).m.level || 'A1'] || 1, d = x => { const k = (LEVELS[x.m.level] || 9) - lv; return k < 0 ? 9 - k : k; };
    return s.tx.filter(x => !x.nachat && !lvOff(s.lang).includes(x.m.level)).sort((a, b) => d(a) - d(b));
  }
  function sostavit(s, mpd) {
    const R = []; let ost = mpd; const zov = (k, n, x) => { const m = Math.max(1, Math.round(n * s.r[k])); ost -= m; R.push(Object.assign({ k, n, min: m }, x)); };
    const due = s.due.length, dolgo = s.pereryv !== null && s.pereryv >= 4, nz = nach(s)[0];
    if (s.novichok) {
      const x = sleduyuschij(s); if (!x) return R;
      zov('skor', Math.min(x.n, Math.max(3, Math.min(6, Math.floor(mpd * .7 / s.r.skor)))), { id: x.m.id, nw: novSlov(s, x.m, x.m.phrases.slice(0, 6).slice(0, Math.max(3, Math.min(6, Math.floor(mpd * .7 / s.r.skor))))), why: 'Слушайте фразу и повторяйте вслух, пока она не скажется сама. Завтра попросим её письменно.' });
      return R;
    }
    /* завал: сроков больше, чем вмещают два дня, — нового не берём, очередь режем */
    const vmes = Math.max(5, Math.floor(mpd * (dolgo ? .8 : .7) / s.r.check)), zaval = due > vmes * 2;
    if (due) {
      const n = Math.min(due, dolgo ? Math.min(12, vmes) : vmes);
      zov('check', n, { iz: due, why: dolgo ? 'Самое полезное после перерыва: вернуть то, что уже было Вашим.'
        : zaval ? 'Остальное подождёт. Нового сегодня не берём, и очередь понемногу разойдётся.'
        : due > n ? 'Это столько, сколько входит в Ваше время. Остальные придут завтра.' : 'Этим фразам сегодня подошёл срок. Вспомнить их сейчас полезнее всего.' });
    }
    if (s.sl && !dolgo && (ost >= 3 || R.length === 1)) { ost -= 3; R.push({ k: 'sprav', n: 1, min: 3, ch: s.sl.ch, sl: s.sl, why: `${pl(s.sl.E.length, 'ошибка', 'ошибки', 'ошибок')} одного рода за три недели. Посмотрите одну таблицу, и станет видно почему.` }); }
    if (!zaval && !dolgo && ost >= 3) {
      const pis = nach(s).find(x => x.pis.length), nov = nz && nz.nov.length ? nz : null;
      if (pis) zov('bt', Math.min(pis.pis.length, Math.max(3, Math.floor(ost / s.r.bt))), { id: pis.m.id, i: pis.m.phrases.indexOf(pis.pis[0]), why: 'Вслух эти фразы уже прошли. Пора написать их самому, с русского.' });
      else if (nov) zov('skor', Math.min(nov.nov.length, Math.max(3, Math.floor(ost / s.r.skor))), { id: nov.m.id, nw: novSlov(s, nov.m, nov.nov.slice(0, Math.max(3, Math.floor(ost / s.r.skor)))), i: nov.m.phrases.indexOf(nov.nov[0]), why: 'Новые фразы из текста, который Вы уже начали.' });
      else { const x = sleduyuschij(s); if (x) zov('skor', Math.min(x.n, Math.max(3, Math.floor(ost / s.r.skor))), { id: x.m.id, novyj: 1, nw: novSlov(s, x.m, x.m.phrases.slice(0, Math.max(3, Math.floor(ost / s.r.skor)))), why: 'Начатое Вы уже знаете. Если есть желание, откройте новый текст; не сегодня, так завтра.' }); }
    }
    /* «Зачем он Вам» из знакомства: речь — «На слух», письмо — «Собери», «для себя» — через день то и другое */
    const zach = (t_().zn || {}).zach, sluh = zach === 'zhit' || zach === 'lyudi' || (zach !== 'ekz' && Math.round(s.t0 / DAY) % 2 === 0);
    if (ost >= 3 && !zaval && sluh) zov('nasluh', Math.min(10, ost), { why: 'Те же фразы, но ушами. Можно в дороге или на кухне.' });
    else if (ost >= 6 && SB_YAZ.includes(s.lang) && !EK.guest && !zaval) zov('soberi', Math.min(10, Math.floor(ost / s.r.soberi)), { why: 'Те же слова, но фраза новая: окончания и порядок строите сами.' });
    return R;
  }
  function plan(s) {  /* один на день: не пляшет от каждого ответа; другие минуты или язык — заново */
    const mpd = mpd_(s), P0 = t_().plan;
    if (!P0 || P0.d !== s.t0 || P0.l !== s.lang || P0.mpd !== mpd) { T.plan = { d: s.t0, l: s.lang, mpd, sh: sostavit(s, mpd).map(x => { const { sl, ...y } = x; if (sl) y.sl = { k: sl.k, n: sl.E.length, t: sl.t, gde: sl.gde }; return y; }) }; write(TKEY_, T); }
    return T.plan.sh.map(x => {
      const est = x.k === 'check' ? s.sg.check.size : x.k === 'skor' ? s.sg.povt.size : x.k === 'bt' ? s.sg.bt.size : x.k === 'soberi' ? s.sg.soberi.size : x.k === 'nasluh' ? Math.floor((((s.D.get(s.t0) || { m: {} }).m.nasluh || 0) + 20) / 60) : t_().glavy[x.ch] >= s.t0 ? 1 : 0;
      return Object.assign({}, x, { est: Math.min(est, x.n), ok: est >= x.n || (x.k === 'check' && !s.due.length) });
    });
  }
  const TXN = id => { const m = findMat(id); return m ? TTL(m) : ''; };
  const NAZ = { check: 'Проверка', skor: 'Повторение', bt: 'Обратный перевод', soberi: 'Собрать фразу', sprav: 'Справочник', nasluh: 'На слух' };
  const IKO = { check: 'chkOpen', soberi: 'sbCard', sprav: 'spCard', nasluh: 'nsOpen' };
  const iko = k => IKO[k] ? el(IKO[k]).querySelector('svg').outerHTML : document.querySelector(`.mode[data-mode="${k}"] .ib svg`).outerHTML;
  const podp = x => x.k === 'sprav' ? cap(x.sl.t) : x.k === 'nasluh' ? 'руки свободны' : x.k === 'check' ? (x.iz > x.n ? `${x.n} из ${x.iz} ${plural(x.iz, 'фразы', 'фраз', 'фраз')}` : fraz(x.n)) : x.k === 'soberi' ? `${fraz(x.n)}, ступень ${sbStep(L())}` : `${fraz(x.n)}, «${TXN(x.id)}»${x.nw >= 3 ? `, ${pl(x.nw, 'новое слово', 'новых слова', 'новых слов')}` : ''}`;
  function idti(x) {
    zakryt();
    if (x.k === 'check') return el('chkOpen').click();
    if (x.k === 'soberi') return el('sbCard').click();
    if (x.k === 'nasluh') return el('nsOpen').click();
    if (x.k === 'sprav') { t_().glavy[x.ch] = Date.now(); save_(); return spravGo([x.ch]); }
    setText(x.id); push(x.id); start(x.k, x.i || 0);
  }

  /* ---------- что он говорит ---------- */
  const chas = () => { const h = new Date().getHours(); return h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер'; };
  function rech(s, P) {  /* { a — главное, b — почему } */
    const ost = P.filter(x => !x.ok), m = ost.reduce((a, x) => a + Math.max(1, Math.round(x.min * (1 - x.est / x.n))), 0), x = ost[0];
    if (!P.length) return s.due.length ? { a: 'Сегодня можно просто послушать.', b: 'Включите «На слух»: руки свободны, а фразы повторяются.' } : { a: 'На сегодня ничего срочного.', b: 'Послушайте «На слух» или откройте любой текст по настроению.' };
    if (!x) return { a: 'На сегодня всё.', b: vpPolka(s) || (s.sg.check.size >= 5 && s.sg.ok.size >= s.sg.check.size * .8 ? `В проверке верно ${s.sg.ok.size} из ${s.sg.check.size}. Это уже держится крепко.` : 'План сделан. Дальше только в удовольствие, можно и отдохнуть.') };
    if (P.some(y => y.ok || y.est)) return { a: x.est ? `Осталось немного: ${NAZ[x.k].toLowerCase()}, ещё ${x.k === 'nasluh' ? mn(x.n - x.est) : fraz(x.n - x.est)}.` : `Готово. Теперь ${x.k === 'sprav' ? 'одна таблица в справочнике' : NAZ[x.k].toLowerCase()}.`, b: `Это ещё около ${pl(m, 'минуты', 'минут', 'минут')}.` };
    if (s.novichok) return { a: `Начнём с ${pl(x.n, 'фразы', 'фраз', 'фраз')}.`, b: `«${TXN(x.id)}», ${mn(x.min)}${x.nw >= 3 ? `, ${pl(x.nw, 'новое слово', 'новых слова', 'новых слов')}` : ''}. ${x.why}` };
    if (s.pereryv >= 4) return { a: `С возвращением. Возьмём ${fraz(x.n).replace('фраза', 'фразу')}, не больше.`, b: `Перерыв был ${pl(s.pereryv, 'день', 'дня', 'дней')}, часть забылась, так и должно быть. Слова в счётчике остались Вашими.` };
    if (x.k === 'check' && x.iz > x.n * 2) return { a: `Накопилось ${fraz(x.iz)}. Возьмите ${x.n}.`, b: x.why };
    if (x.k === 'check') return { a: `${fraz(x.n)} ${plural(x.n, 'ждёт', 'ждут', 'ждут')} в проверке.`, b: `С них и начнём, это ${mn(x.min)}. ${P[1] ? `Потом ${P[1].k === 'sprav' ? P[1].sl.t : NAZ[P[1].k].toLowerCase()}, и всё вместе займёт ${mnV(m)}.` : ''}` };
    return { a: x.k === 'sprav' ? `Сегодня одна таблица: ${x.sl.t}.` : `Сегодня ${NAZ[x.k].toLowerCase()}: ${x.k === 'nasluh' ? mn(x.n) : fraz(x.n)}.`, b: x.why };
  }
  /* темп: семь полных дней против семи прежних; меньше — без упрёка, с посильным числом */
  function tempTxt(s) {
    const a = Math.round(s.wk / 7), b = Math.round(s.pw / 7);
    if (s.pereryv >= 4) return { a: 'Неделя была пустой, и это не страшно.', b: 'Три коротких дня подряд вернут ритм вернее, чем один длинный.' };
    if (s.pw < 7 && s.wk < 7) return { a: 'Неделя только начинается.', b: 'Через несколько дней здесь будет видно Ваш ритм.' };
    if (s.pw >= 21 && s.wk < s.pw * .7) { const r = MPD.filter(x => x <= Math.max(5, a + 3)).pop() || 5;
      return { a: `Было по ${mn(b).replace('минута', 'минуте')} в день, стало по ${a}.`, b: `На прошлой неделе Вы шли хорошим ходом, сейчас чуть медленнее. Если времени меньше, поставьте ${mnV(r)}: этого хватит, чтобы ничего не забывалось.`, r }; }
    if (s.wk > s.pw * 1.25 && s.pw >= 7) return { a: `Темп вырос: в среднем ${mn(a)} в день вместо ${b}.`, b: s.dn >= 6 ? 'И почти без пропусков. Так язык и собирается.' : 'Только не за счёт сна: ровный ход важнее рывка.' };
    return { a: `Ровная неделя: ${pl(s.dn, 'день', 'дня', 'дней')} из семи, в среднем ${mn(a)}.`, b: 'Так и держится выученное: понемногу и почти каждый день.' };
  }

  /* ---------- экран «Ментор» ---------- */
  const VOPR = [
    ['С чего начать новый текст?', 'С «Повторения»: слушайте фразу и говорите вслух, пока она не пойдёт сама. На следующий день возьмите «Обратный перевод» и напишите те же фразы с русского. «Весь текст» оставьте напоследок.', 'teksty'],
    ['Почему знакомая фраза вернулась?', 'Потому что подошёл срок. Фраза приходит в «Проверку» незадолго до того, как забудется; после верного ответа следующий раз будет позже. Ошибка не отнимает слов, она только приближает встречу.', 'proverka'],
    ['Сколько заниматься в день?', 'Столько, сколько сможете и завтра. Десять минут каждый день дают больше, чем час в воскресенье. Минуты меняются здесь же, под планом.', 'den'],
    ['Когда я дойду до следующего уровня?', 'Я считаю слова: словарь уровня собирается понемногу, и под планом видно, когда это примерно будет при Вашем времени. Сам уровень шире, это ещё речь, слух и грамматика: на A1 обычно уходит 90–100 часов занятий, на A2 около 200 с самого начала.', 'den'],
    ['Как отметить, что фразу я уже знаю?', 'Нажмите шапочку рядом с фразой. Её слова войдут в счётчик, а сама фраза придёт ещё один раз, примерно через две недели, для уверенности.', 'teksty'],
    ['Что делать, если времени совсем нет?', 'Только «Проверка», хотя бы пять фраз. Она держит выученное. Или «На слух» в дороге: он считается за занятие.', 'sluh']
  ];
  let otkr = -1;
  function ekran() {
    if (t_().vyk) { el('tuBody').innerHTML = `<section class="tu-top">${lico()}<div><h1>${IMYA} выключен</h1><p>Занятия записываются как обычно. Когда включите, он будет знать и о них.</p></div></section><button class="btn primary wide" id="tuVkl">Включить</button>`; el('tuVkl').onclick = vklyuchit; return; }
    const s = sost(), P = plan(s), r = rech(s, P), nx = P.find(x => !x.ok), tm = tempTxt(s), mpd = mpd_(s), vp = vpMin(s, mpd), box = el('tuBody');
    const vsego = P.reduce((a, x) => a + x.min, 0), mx = Math.max(10, ...s.A, ...s.B), tr = TURY().filter(x => x.est()), pr = tr.filter(x => t_().tury[x.k]).length;
    const dn = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
    box.innerHTML = `
      <section class="tu-top">${lico(P.length && !nx ? 'rad' : '')}<div><p class="tu-hi">${chas()}</p><h1>${esc(r.a)}</h1><p>${esc(r.b)}</p></div></section>
      ${P.length ? `<section class="card tu-plan"><div class="st-h"><h2>На сегодня</h2><span class="small muted">${nx ? `≈ ${vsego} мин` : 'сделано'}</span></div>
        <ol>${P.map((x, i) => `<li class="${x.ok ? 'ok' : x === nx ? 'nx' : ''}"><button data-sh="${i}"><span class="ib">${x.ok ? OK : iko(x.k)}</span><span class="tx"><b>${NAZ[x.k]}</b><span>${esc(podp(x))}</span>${x === nx && !r.b.includes(x.why) ? `<small>${esc(x.why)}</small>` : ''}</span><span class="mi">${x.ok ? '' : x.est ? `${x.est}/${x.n}` : `${x.min} мин`}</span></button></li>`).join('')}</ol>
        ${nx ? `<button class="btn primary wide" id="tuGo">${P.some(x => x.ok || x.est) ? 'Продолжить' : 'Начать'}</button>` : ''}
        <div class="tu-mpd"><span class="small muted">Минут в день</span><div class="seg" role="group" aria-label="Минут в день">${MPD.map(x => `<button data-mp="${x}" aria-pressed="${x === mpd}">${x}</button>`).join('')}</div>${vp ? `<p class="tu-vp">${esc(vp)}</p>` : ''}</div></section>` : ''}
      ${s.sl ? `<section class="card tu-nab"><h2>Что я заметил</h2><p class="tu-b">Чаще всего сбивается ${esc(s.sl.t)}</p>
        <ul>${s.sl.E.slice(-3).reverse().map(e => `<li><span class="el"><s>${esc(e.u)}</s> ${esc(e.o)}</span><span class="small muted">${esc(e.p.ru)}</span></li>`).join('')}</ul>
        <button class="btn" id="tuSl">Открыть ${esc(s.sl.gde)}</button></section>` : ''}
      ${s.novichok ? '' : `<section class="card tu-ned"><div class="st-h"><h2>Ваш ход</h2><a class="small" href="#stat" id="tuStat">Вся статистика</a></div>
        <div class="tu-bars" aria-hidden="true">${s.A.map((x, j) => `<span><i class="b" style="height:${s.B[j] / mx * 100}%"></i><i class="a" style="height:${x / mx * 100}%"></i><em>${dn[new Date(addDays(s.t0, j - 7)).getDay()]}</em></span>`).join('')}</div>
        <p class="tu-leg small muted"><span><i class="a"></i>последние семь дней</span><span><i class="b"></i>неделей раньше</span></p>
        <p class="tu-b">${esc(tm.a)}</p><p class="muted">${esc(tm.b)}</p>${tm.r && tm.r !== mpd ? `<button class="btn" id="tuR">Поставить ${mnV(tm.r)}</button>` : ''}</section>`}
      <section class="card tu-tury"><div class="st-h"><h2>Показать программу</h2><span class="small muted">${pr === tr.length ? 'всё показано' : `${pr} из ${tr.length}`}</span></div>
        <div>${tr.map(x => `<button data-tu="${x.k}" class="${t_().tury[x.k] ? 'ok' : ''}"><span class="kr">${t_().tury[x.k] ? OK : ''}</span><span><b>${x.t}</b><small>${x.d}</small></span></button>`).join('')}</div></section>
      <section class="card tu-vop"><h2>Спросить</h2>${VOPR.map(([q, a, gl], i) => `<button data-q="${i}" aria-expanded="${i === otkr}">${q}<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><p class="${i === otkr ? '' : 'hidden'}">${a}${window.Instrukciya ? ` <a href="#instr/${gl}" data-in="${gl}">Подробнее</a>` : ''}</p>`).join('')}${window.Instrukciya ? '<a class="tu-in" href="#instr" data-in="">Вся инструкция</a>' : ''}</section>
      <button class="srow go tu-tih" id="tuTih" role="switch" aria-checked="${!t_().tiho}"><span>Подсказывать на полке</span><span class="sw" aria-hidden="true"><i></i></span></button>
      <button class="link small tu-vk" id="tuVyk">Выключить Ментора</button>`;
    el('tuVyk').onclick = vyklyuchit;
    box.querySelectorAll('[data-sh]').forEach(b => b.onclick = () => idti(P[+b.dataset.sh]));
    if (nx) el('tuGo').onclick = () => idti(nx);
    box.querySelectorAll('[data-mp]').forEach(b => b.onclick = () => minut(+b.dataset.mp));
    if (el('tuR')) el('tuR').onclick = () => minut(tm.r);
    if (s.sl) el('tuSl').onclick = () => idti({ k: 'sprav', ch: s.sl.ch });
    if (el('tuStat')) el('tuStat').onclick = e => { e.preventDefault(); push('stat'); applyLoc(); };
    box.querySelectorAll('[data-tu]').forEach(b => b.onclick = () => tur(b.dataset.tu));
    box.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { otkr = otkr === +b.dataset.q ? -1 : +b.dataset.q; ekran(); });
    box.querySelectorAll('[data-in]').forEach(b => b.onclick = e => { e.preventDefault(); push('instr' + (b.dataset.in ? '/' + b.dataset.in : '')); applyLoc(); });
    el('tuTih').onclick = () => { T.tiho = !T.tiho; save_(); ekran(); };
  }
  function minut(x) { write(MKEY, Object.assign(read(MKEY) || {}, { [L()]: x })); ekran(); }

  /* строка на полке: одна фраза и одна кнопка; «Не сейчас» — до завтра */
  function polka() {
    if (G.lang && !t_().zn && !T.vyk && shown('shelf')) pozdorov();
    const b = el('tuLine'), on = !!G.lang && !!t_().zn && !T.vyk && !T.tiho && T.ne !== den0();
    el('tuBtn').classList.toggle('hidden', !G.lang || !!T.vyk || (on && shown('shelf')));
    b.classList.toggle('hidden', !on); if (!on) return;
    const s = sost(), P = plan(s), r = rech(s, P), nx = P.find(x => !x.ok);
    b.innerHTML = `<button class="tu-av" aria-label="${IMYA}: открыть план">${lico(P.length && !nx ? 'rad' : '')}</button><div><p class="tu-a">${esc(r.a)}</p><p class="tu-c">${esc(r.b)}</p>
      <div class="row">${nx ? `<button class="btn primary" data-go>${P.some(x => x.ok || x.est) ? 'Продолжить' : 'Начать'}</button>` : ''}<button class="btn" data-pl>${nx ? 'Весь план' : 'Посмотреть'}</button></div></div><button class="tu-x" data-ne aria-label="Не сейчас, до завтра">${X}</button>`;
    b.querySelector('.tu-av').onclick = b.querySelector('[data-pl]').onclick = otkryt;
    if (nx) b.querySelector('[data-go]').onclick = () => idti(nx);
    b.querySelector('[data-ne]').onclick = () => { T.ne = den0(); write(TKEY_, T); polka(); };
  }
  const otkryt = () => { if (!shown('tutor')) { push('tutor'); show('tutor'); } };

  /* ---------- показ программы: настоящий экран, светится одно место ---------- */
  const tekst = () => { const s = sost(), x = nach(s)[0] || sleduyuschij(s); return x ? x.m.id : LIB[0].id; };
  const naPolku = () => { if (!shown('shelf')) goTo(''); };
  const kEkr = (h, f) => () => { if (curHash() !== h) { push(h); f ? f() : applyLoc(); } };
  const kTeks = m => () => { const id = tekst(), h = id + (m ? '-' + m : ''); if (curHash() !== h) { setText(id); if (m) { push(id); start(m, 0); } else { push(id); show('home'); } } };
  const TURY = () => [
    { k: 'polka', t: 'Полка', d: 'что где лежит', est: () => true, sh: [
      { go: naPolku, na: () => el('lastText').classList.contains('hidden') ? el('txFold') : el('lastText'), t: 'Здесь тексты', x: 'Живые ролики и сцены, по фразам. Тот, с которым Вы работали последним, всегда сверху.' },
      { na: () => el('chkOpen'), t: 'Главная кнопка дня', x: (typeof KOP_IST === 'undefined' ? 'Сюда сами собираются фразы, которые Вы уже проходили. ' : 'Сюда сами собираются все фразы: из текстов, словаря, «Переводчика», «Собери». ') + 'Когда подходит срок, они возвращаются. Мало времени? Делайте только её.' },
      { na: () => el('sbCard'), t: 'Собрать фразу', x: 'Слова даны, а окончания, артикль и порядок строите Вы. Хорошо идёт после проверки.' },
      { na: () => el('nsOpen'), t: 'На слух', x: 'Те же Ваши фразы, но ушами: фраза, перевод и снова фраза. Для дороги и кухни.' },
      { na: () => el('spCard'), t: 'Справочник', x: 'Грамматика таблицами. Искать в нём самому не придётся: если что-то сбивается, я приведу на нужную страницу.' },
      { na: () => el('slvOpen'), t: 'Словарь', x: 'Ищет и по-русски, и на слух: можно написать греческое слово русскими буквами.' },
      { na: () => el('insCard'), t: 'Инструкция', x: 'Всё то же, но подробно и по главам. Сюда можно вернуться, если что-то забылось.' },
      { na: () => [el('tuBtn'), el('tuLine').querySelector('.tu-av')].find(vid), t: 'А здесь я', x: 'Нажмите в любой день, и я скажу, чем заняться сегодня и почему именно этим.' } ] },
    { k: 'tekst', t: 'Текст и слова', d: 'четыре режима, нажатие на слово', est: () => LIB.some(m => m.lang === L()), sh: [
      { go: kTeks(), na: () => document.querySelector('.mode[data-mode="skor"]'), t: 'Сначала повторение', x: 'Слушаете фразу и говорите вслух. Первый день текста всегда отсюда.' },
      { na: () => document.querySelector('.mode[data-mode="bt"]'), t: 'Назавтра обратный перевод', x: 'По-русски написано, на языке пишете Вы. Сразу видно, что осталось в голове.' },
      { go: kTeks('skor'), na: () => document.querySelector('#sText .w:nth-of-type(2)') || el('sText'), sam: 1, t: HOVER.matches ? 'Наведите на это слово' : 'Нажмите на это слово', x: 'Так в любом тексте: слово само покажет перевод и формы.' },
      { na: () => el('sLrn'), t: 'Шапочка: «уже знаю»', x: 'Слова фразы войдут в счётчик, и режимы будут её пропускать. Передумали, нажмите ещё раз.' },
      { na: () => el('sEye'), t: 'Глаз прячет текст', x: 'Повторите фразу, не подглядывая. Так она запоминается заметно крепче.' } ] },
    { k: 'stat', t: 'Статистика', d: 'слова, минуты, прогноз', est: () => true, sh: [
      { go: naPolku, na: () => [el('wOk'), el('den')].find(vid) || el('setOpen'), t: 'Счётчик всегда на виду', x: 'В зелёной рамке освоенные слова, рядом сделанное за сегодня. Каждое верно написанное слово идёт в счёт, даже если во фразе была ошибка. Это число только растёт.' },
      { go: kEkr('stat'), na: () => el('stLvl'), t: 'Сколько до следующей ступени', x: 'Через неделю занятий здесь появится прогноз: когда и при скольких минутах в день.' },
      { na: () => el('stDni'), t: 'Минуты по дням', x: 'Четыре недели подряд. Пропуск здесь просто пустое место, за него никто не ругает.' } ] },
    { k: 'nastr', t: 'Настройки', d: 'язык, уровень, размер шрифта', est: () => true, sh: [
      { go: kEkr('settings'), na: () => [...document.querySelectorAll('#settings .srow')].find(e => vid(e) && /Язык изучения/.test(e.textContent)), t: 'Язык изучения', x: typeof vtoroy === 'undefined' ? 'Нажатие на флаг меняет язык. Какие два языка чередовать, выбирается строкой ниже.' : 'Здесь меняется язык, занятия на прежнем сохранятся. Второй язык, если он нужен, включается строкой ниже.' },
      { na: () => el('setLevelCard'), t: 'Уровень текстов', x: 'Выключенный уровень уходит с полки. Ничего не пропадает, вернуть можно всегда.' },
      { na: () => el('setBig').closest('.srow'), t: 'Размер шрифта', x: 'Растёт весь текст сразу. Если щуритесь, не терпите.' },
      { na: () => el('setTutor'), t: 'Выключить меня', x: 'Если я мешаю, выключите здесь, и я уйду совсем. Включите снова, и я буду знать всё, чем Вы занимались без меня.' } ] }
  ];
  const vid = e => !!e && !e.classList.contains('hidden') && e.getClientRects().length > 0;
  let tu = null;
  function tur(k, dalshe) {
    const t = TURY().find(x => x.k === k); if (!t) return;
    tu = { t, i: -1, dalshe }; shagT(1);
  }
  const zhdi = (f, n = 30) => new Promise(r => { const g = () => { const e = f(); if (vid(e) || n-- <= 0) r(e); else setTimeout(g, 60); }; g(); });
  async function shagT(d) {
    const me = tu; if (!me) return;
    const sh = me.t.sh; let i = me.i + d;
    while (sh[i]) {
      /* назад через смену экрана: экран шага — последний go не позже него */
      const g = sh.slice(0, i + 1).reverse().find(x => x.go); if (sh[i].go || d < 0) g && g.go();
      const e = await zhdi(sh[i].na, sh[i].go || d < 0 ? 30 : 2); if (tu !== me) return;
      if (vid(e)) { me.i = i; return svet(e, sh[i]); }
      i += d;
    }
    if (d < 0) return;
    T.tury[me.t.k] = Date.now(); save_(); const dal = TURY().filter(x => x.est() && !T.tury[x.k])[0];
    tu = null; svetOff();
    finalTura(me.t, dal);
  }
  function svetEl() {
    let b = el('tuSvet'); if (b) return b;
    b = document.createElement('div'); b.id = 'tuSvet'; b.innerHTML = '<div class="tu-dyra"></div><div class="tu-obl" role="dialog" aria-live="polite"></div>';
    document.body.appendChild(b);
    b.addEventListener('click', e => { if (e.target === b) { const o = b.querySelector('.tu-obl'); o.classList.remove('kiv'); void o.offsetWidth; o.classList.add('kiv'); } });
    return b;
  }
  let cel = null;
  function svet(e, sh) {
    const b = svetEl(), o = b.querySelector('.tu-obl'), n = tu.t.sh.length;
    cel = e; el('top').classList.remove('away');
    const fix = !!e.closest('.tbar, .dock, .nsbar');
    if (!fix) { const r = e.getBoundingClientRect(), y = scrollY + r.top - Math.max(64, (innerHeight - r.height) * .3); window.scrollTo({ top: Math.max(0, y), behavior: 'instant' }); el('top').classList.remove('away'); }
    o.innerHTML = `${lico()}<div><b>${sh.t}</b><p>${sh.x}</p><div class="row"><span class="small muted">${tu.i + 1} из ${n}</span><span class="sp"></span>${tu.i ? '<button class="link small" data-n>Назад</button>' : ''}<button class="link small" data-x>Хватит</button>${sh.sam ? '' : `<button class="btn primary" data-d>${tu.i === n - 1 ? 'Понятно' : 'Дальше'}</button>`}</div></div>`;
    b.classList.add('on'); b.classList.toggle('sam', !!sh.sam); mesto();
    o.querySelector('[data-x]').onclick = () => { tu = null; svetOff(); };
    if (o.querySelector('[data-n]')) o.querySelector('[data-n]').onclick = () => shagT(-1);
    if (sh.sam) { const me = tu; const mysh = HOVER.matches, ev = mysh ? 'mouseover' : 'click', glot = z => { z.preventDefault(); z.stopPropagation(); };
      if (mysh) e.addEventListener('click', glot, true);
      const f = () => { e.removeEventListener(ev, f); setTimeout(() => { e.removeEventListener('click', glot, true); if (tu !== me) return;
      const g = [el('wPop'), el('sGloss')].find(vid); cel = g || e; if (mysh) cel = e; b.classList.remove('sam'); o.querySelector('b').textContent = 'Вот так'; o.querySelector('p').textContent = 'Работает во всех режимах. ' + (mysh ? 'Нажатие откроет статью словаря, а там и происхождение слова.' : 'Подержите слово подольше, и откроется его происхождение.');
      o.querySelector('.row').insertAdjacentHTML('beforeend', '<button class="btn primary" data-d>Дальше</button>'); o.querySelector('[data-d]').onclick = () => shagT(1); mesto(); if (mysh) o.style.top = innerHeight - o.offsetHeight - 110 + 'px'; }, mysh ? 800 : 250); };
      e.addEventListener(ev, f);
    } else { const d = o.querySelector('[data-d]'); d.onclick = () => shagT(1); d.focus({ preventScroll: true }); }
  }
  function mesto() {
    const b = el('tuSvet'); if (!b || !b.classList.contains('on') || !cel) return;
    const r = cel.getBoundingClientRect(), p = 6, d = b.querySelector('.tu-dyra'), o = b.querySelector('.tu-obl');
    const t = Math.max(4, r.top - p), h = Math.min(innerHeight - 4, r.bottom + p) - t;
    d.style.cssText = `left:${Math.max(4, r.left - p)}px;top:${t}px;width:${Math.min(innerWidth - 8, r.width + 2 * p)}px;height:${h}px`;
    const w = Math.min(400, innerWidth - 24), oh = o.offsetHeight, niz = t + h + 12, verh = t - 12 - oh;
    o.style.width = w + 'px'; o.style.left = Math.min(innerWidth - w - 12, Math.max(12, r.left + r.width / 2 - w / 2)) + 'px';
    o.style.top = (niz + oh < innerHeight - 8 ? niz : verh > 8 ? verh : innerHeight - oh - 12) + 'px';
  }
  addEventListener('resize', mesto); addEventListener('scroll', mesto, { passive: true });
  function svetOff() { const b = el('tuSvet'); if (b) b.classList.remove('on', 'sam'); cel = null; }
  addEventListener('keydown', e => { if (e.key === 'Escape' && tu) { e.stopPropagation(); tu = null; svetOff(); } }, true);
  function finalTura(t, dal) {
    okno(`${lico('rad')}<h1>${t.t}: показано</h1><p>${dal ? `Осталось: ${TURY().filter(x => x.est() && !T.tury[x.k]).map(x => x.t.toLowerCase()).join(', ')}. Можно сейчас, можно в другой день.` : 'Теперь Вы знаете программу целиком. Остальное приходит с занятиями.'}</p>
      <div class="tu-kn"><button class="btn primary wide" data-a>${dal ? `Дальше: ${dal.t.toLowerCase()}` : 'К плану на сегодня'}</button><button class="btn wide" data-b>${dal ? 'К плану на сегодня' : 'На полку'}</button></div>`);
    const w = el('tuOkno'); w.querySelector('[data-a]').onclick = () => { zakryt(); dal ? tur(dal.k) : (naPolku(), setTimeout(otkryt, 50)); };
    w.querySelector('[data-b]').onclick = () => { zakryt(); naPolku(); if (dal) setTimeout(otkryt, 50); };
  }

  /* ---------- знакомство: один вопрос на экран, пропускается целиком ---------- */
  function okno(h) { let w = el('tuOkno'); if (!w) { w = document.createElement('div'); w.id = 'tuOkno'; w.setAttribute('role', 'dialog'); document.body.appendChild(w); } delete w.dataset.zn; w.innerHTML = `<div>${h}</div>`; w.classList.add('on'); w.scrollTop = 0; document.body.style.overflow = 'hidden'; }
  function zakryt() { const w = el('tuOkno'); if (w) w.classList.remove('on'); document.body.style.overflow = ''; }
  const PRED = 'Имя старинное. Ментором звали друга Одиссея: уплывая к Трое, тот доверил ему свой дом и маленького сына. С тех пор так называют того, кто рядом и помогает.';
  /* один раз за запуск: новичку — знакомство с вопросами, тому, кто уже занимается, — представиться и показать, что всё известно */
  let zdor = false;
  function pozdorov() { if (zdor) return; zdor = true; sost().novichok ? znakom() : predst(); }
  const itog = s => { const t = nach(s).length, d = [...Array(28)].filter((_, j) => s.min(addDays(s.t0, -j)) >= 1).length;
    return [s.w.ok ? `освоено ${pl(s.w.ok, 'слово', 'слова', 'слов')}` : '', t ? `начато ${pl(t, 'текст', 'текста', 'текстов')}` : '', d ? `за четыре недели Вы занимались ${pl(d, 'день', 'дня', 'дней')}` : ''].filter(Boolean).join(', '); };
  function predst() {
    const i = itog(sost());
    okno(`${lico('bol')}<h1>Здравствуйте. Я ${IMYA}.</h1><p>${PRED}</p><p>${i ? `Ваши занятия я уже посмотрел: ${i}. Отсюда и продолжим.` : 'Каждый день буду подсказывать, за что взяться, и покажу, что в программе к чему.'}</p>
      <div class="tu-kn"><button class="btn primary wide" data-a>Что делать сегодня</button><button class="btn wide" data-b>Показать программу, 2 минуты</button></div><div class="tu-niz"><button class="link small" data-c>Выключить Ментора</button></div>`);
    const w = el('tuOkno'), da = f => () => { T.zn = { d: Date.now(), star: 1 }; T.tiho = false; save_(); zakryt(); polka(); f(); };
    w.dataset.zn = 1; w.querySelector('[data-a]').onclick = da(() => otkryt()); w.querySelector('[data-b]').onclick = da(() => tur('polka')); w.querySelector('[data-c]').onclick = da(vyklyuchit);
  }
  /* полное отключение: ни кнопки, ни строки, ни подсказок. Журнал занятий ведёт сама программа, поэтому возвращается он со всей статистикой */
  function vyklyuchit() {
    const ok = {}; Object.keys(LANGS).forEach(l => { if (langTexts(l).length) ok[l] = wordStats(l).ok; });
    tu = null; svetOff(); T.vyk = { d: Date.now(), ok }; save_();
    if (shown('tutor')) naPolku(); polka(); nastr();
    skazat('Ментор выключен. Вернуть его можно в «Настройках».', 6000);
  }
  function vklyuchit() {
    const v = t_().vyk || { d: Date.now(), ok: {} }; T.vyk = null; T.tiho = false; T.ne = 0; T.plan = null; bylo = null;
    if (!T.zn || T.zn.sam) { T.zn = null; zdor = true; save_(); nastr(); return sost().novichok ? znakom() : predst(); }
    save_(); nastr(); polka();
    const s = sost(), d0 = dayOf(v.d).getTime(); let d = 0, m = 0; s.D.forEach((o, k) => { if (k >= d0 && o.all >= 60) { d++; m += o.all / 60; } });
    const n = Math.max(0, s.w.ok - (v.ok[s.lang] === undefined ? s.w.ok : v.ok[s.lang])), h = Math.floor(m / 60), mm = Math.round(m % 60);
    const vr = [h ? pl(h, 'час', 'часа', 'часов') : '', mm || !h ? mnV(mm) : ''].filter(Boolean).join(' '), segodnya = d0 === s.t0;
    okno(`${lico('bol')}<h1>Я снова здесь</h1><p>${segodnya ? 'Ничего не пропустил: ' + (itog(s) || 'можно начинать') + '.' : d ? `Пока меня не было, Вы занимались ${pl(d, 'день', 'дня', 'дней')}, всего ${vr}${n ? `, и освоили ещё ${pl(n, 'слово', 'слова', 'слов')}` : ''}. Всё это я уже учёл в плане.` : `Пока меня не было, занятий не было, и это не страшно${s.w.ok ? `: ${pl(s.w.ok, 'освоенное слово осталось', 'освоенных слова остались', 'освоенных слов остались')} Вашими` : ''}. Начнём с малого.`}</p>
      <div class="tu-kn"><button class="btn primary wide" data-a>Что делать сегодня</button><button class="btn wide" data-b>Закрыть</button></div>`);
    const w = el('tuOkno'); w.querySelector('[data-a]').onclick = () => { zakryt(); shown('tutor') ? ekran() : otkryt(); }; w.querySelector('[data-b]').onclick = () => { zakryt(); if (shown('tutor')) ekran(); };
  }
  function nastr() { const b = el('setTutor'); b.setAttribute('aria-checked', String(!t_().vyk)); b.onclick = e => { e.preventDefault(); T.vyk ? vklyuchit() : vyklyuchit(); }; }
  /* пришло с другого устройства (app.js, EK.onRemote): сегодняшний план и «Не сейчас» — у каждого устройства свои */
  function prinyat(v) {
    T = Object.assign(t_(), { zn: null, tury: {}, pod: {}, tiho: false, glavy: {}, vyk: null }, v || {}); write(TKEY_, T);
    const w = el('tuOkno'); if ((T.zn || T.vyk) && w && w.dataset.zn) zakryt();
    if (T.vyk) { tu = null; svetOff(); }
    nastr(); polka(); if (shown('tutor')) ekran();
  }
  /* история занятий пришла уже после приветствия новичку на новом устройстве — представиться иначе */
  function prishlo() { const w = el('tuOkno'); if (w && w.classList.contains('on') && w.dataset.zn === '0' && !t_().zn && !sost().novichok) predst(); }
  function znakom() {
    const yaz = LANGS[L()].name, O = {}; let i = 0;
    const SH = [
      () => ({ h: `Здравствуйте. Я ${IMYA}.`, p: PRED, p2: `Вот и я буду рядом, пока Вы учите ${yaz}: покажу, что здесь к чему, и каждый день подскажу, за что взяться. Три вопроса, и начнём.`, kn: [['Давайте', 1]] }),
      () => ({ h: `Как у Вас с языком?`, p: 'По ответу подберу первый текст.', f: 'lvl', v: [['A1', 'Начинаю с нуля', 'или помню только «здравствуйте»'], ['A2', 'Кое-что знаю', 'простые фразы понимаю'], ['B1', 'Читаю и понимаю', 'не хватает речи и слов']] }),
      () => ({ h: 'Зачем он Вам?', p: 'От этого зависит, что я буду предлагать чаще.', f: 'zach', v: [['zhit', 'Живу или еду туда', 'больше речи и слуха'], ['lyudi', 'Говорить с близкими', 'больше живых фраз'], ['dlya', 'Для себя', 'всего понемногу'], ['ekz', 'Экзамен', 'больше письма и грамматики']] }),
      () => ({ h: 'Сколько минут в день?', p: 'Назовите число, которое выдержите и в плохой день. Поменять можно когда угодно.', f: 'mpd', v: [[5, '5 минут', 'только проверка'], [10, '10 минут', 'проверка и немного нового'], [15, '15 минут', 'спокойный ход'], [30, '30 минут', 'быстрый ход']] }),
      () => { const s = sost(), P = sostavit(s, O.mpd), x = P[0], v = vperedi(s, O.mpd); return { h: 'Вот как мы начнём', pl: [
        ['Сегодня', x ? `«${TXN(x.id)}», ${fraz(x.n)} вслух` : 'Выберем первый текст'], ['Завтра', 'Те же фразы письменно, с русского'], ['Через неделю', 'Скажу, какой у Вас ход и на что обратить внимание'], ...(v ? [['Через месяц', v.ned ? `Если каждый день, словарь уровня ${v.ur} будет уже близко` : `Если каждый день, около ${pl(v.budet, 'слова', 'слов', 'слов')} в активном запасе${v.dolya ? `: ${v.dolya} ${v.dolya === 'почти весь' ? 'словарь' : 'словаря'} уровня ${v.ur}` : ''}`]] : [])], kn: [['Показать программу, 2 минуты', 'tur'], ['Сразу к первой фразе', 'go']] }; }
    ];
    const ris = () => {
      const q = SH[i](), last = i === SH.length - 1;
      okno(`${i && !last ? `<div class="tu-hod" aria-hidden="true">${[1, 2, 3].map(j => `<i class="${j <= i ? 'on' : ''}"></i>`).join('')}</div>` : ''}${lico(last ? 'rad' : i ? '' : 'bol')}<h1>${q.h}</h1>${q.p ? `<p>${q.p}</p>` : ''}${q.p2 ? `<p>${q.p2}</p>` : ''}
        ${q.v ? `<div class="tu-var">${q.v.map(([v, t, d]) => `<button class="card" data-v="${v}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>` : ''}
        ${q.pl ? `<ol class="tu-put">${q.pl.map(([a, b]) => `<li><b>${a}</b><span>${esc(b)}</span></li>`).join('')}</ol>` : ''}
        ${q.kn ? `<div class="tu-kn">${q.kn.map(([t, v], j) => `<button class="btn ${j ? '' : 'primary'} wide" data-k="${v}">${t}</button>`).join('')}</div>` : ''}
        <div class="tu-niz">${i && !last ? '<button class="link small" data-nz>Назад</button>' : ''}${last ? '' : '<button class="link small" data-sam>Разберусь сам</button>'}</div>`);
      const w = el('tuOkno'); w.dataset.zn = i;
      w.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { O[q.f] = q.f === 'mpd' ? +b.dataset.v : b.dataset.v; if (q.f === 'mpd' || q.f === 'lvl') { T.zn = Object.assign({ d: Date.now() }, O); } i++; ris(); });
      w.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; if (k === '1') { i++; return ris(); } konec(); k === 'tur' ? tur('polka') : idti(plan(sost())[0]); });
      if (w.querySelector('[data-nz]')) w.querySelector('[data-nz]').onclick = () => { i--; ris(); };
      if (w.querySelector('[data-sam]')) w.querySelector('[data-sam]').onclick = () => { T.zn = { d: Date.now(), sam: 1 }; T.tiho = true; save_(); zakryt(); polka(); };
    };
    const konec = () => { T.zn = Object.assign({ d: Date.now() }, O); write(MKEY, Object.assign(read(MKEY) || {}, { [L()]: O.mpd })); save_(); zakryt(); polka(); };
    ris();
  }

  /* первый раз в режиме — одна подсказка снизу, сама уходит; после показа программы и при «Разберусь сам» — нет */
  const PERV = {
    check: 'Напишите фразу и нажмите «Сверить». Ошибётесь, ничего страшного: она просто придёт снова.',
    bt: 'Пишите как помните, не подглядывая. Сверка покажет каждую букву.',
    soberi: 'Ступени идут от простых к трудным. Начните с первой, она короткая.',
    nasluh: 'Слушайте и повторяйте в паузе. Длину паузы можно поменять внизу.'
  };
  let skT = 0;
  function skazat(txt, ms = 7000) {
    let b = el('tuSkaz'); if (!b) { b = document.createElement('div'); b.id = 'tuSkaz'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
    b.innerHTML = `${lico('rad')}<p>${esc(txt)}</p><button class="link" aria-label="Закрыть">${X}</button>`; b.classList.add('on');
    clearTimeout(skT); skT = setTimeout(() => b.classList.remove('on'), ms); b.querySelector('button').onclick = () => b.classList.remove('on');
  }
  function naEkran(id) {
    const sk = el('tuSkaz'); if (sk) sk.classList.remove('on');
    el('tuBtn').classList.toggle('on', id === 'tutor'); if (id !== 'shelf') el('tuBtn').classList.toggle('hidden', !G.lang || !!t_().vyk);
    if (id === 'tutor') ekran();
    if (id === 'settings') nastr();
    if (PERV[id] && t_().zn && !T.vyk && !T.tiho && !T.pod[id] && !tu) { T.pod[id] = 1; save_(); setTimeout(() => { if (shown(id) && !tu) skazat(PERV[id]); }, 700); }
  }
  /* шаг плана сделан — одна строка, не останавливая занятия */
  let bylo = null;
  function shag() {
    if (!t_().zn || T.vyk || T.tiho || !T.plan) return;
    const P = plan(sost()), n = P.filter(x => x.ok).length;
    if (bylo && bylo.d === T.plan.d && n > bylo.n) { const nx = P.find(x => !x.ok); skazat(nx ? `${NAZ[P[n - 1].k]} на сегодня сделана. Захотите продолжить, дальше ${nx.k === 'sprav' ? 'таблица в справочнике' : NAZ[nx.k].toLowerCase()}.`.replace(/(Повторение|Обратный перевод|Справочник|На слух) на сегодня сделана/, (_, a) => a + ' на сегодня ' + (a === 'Повторение' || a === 'На слух' ? 'сделано' : 'сделан')) : 'План на сегодня сделан. Хорошо поработали.'); }
    bylo = { d: T.plan.d, n };
  }
  function start_() {
    el('tuBtn').innerHTML = lico(); el('tuBtn').onclick = () => t_().zn && !T.zn.sam ? (shown('tutor') ? goBack('') : otkryt()) : sost().novichok ? znakom() : predst();
    polka(); if (t_().zn && !T.vyk && G.lang) { plan(sost()); bylo = { d: T.plan.d, n: plan(sost()).filter(x => x.ok).length }; }
  }

  const CSS = `
.tu-l { width: 40px; height: 40px; flex: none; display: block; }
.l-bg { fill: var(--accent-soft); } .l-pl { fill: var(--accent); } .l-sk { fill: #e9bd97; } .l-vl { fill: #5b4a42; }
.l-nos, .l-br, .l-rot { fill: none; stroke: #5b4a42; stroke-width: 1.5; stroke-linecap: round; } .l-nos { stroke: #c99670; } .l-rot { stroke: #f6d3b5; stroke-width: 1.8; } .l-gl { fill: #2b211d; }
.l-gl { transform-origin: 32px 26px; animation: tuMig 5.2s infinite; } .tu-l.rad .l-gl { animation: none; transform: scaleY(.45); } .tu-l.rad .l-rot { stroke-width: 2.4; }
@keyframes tuMig { 0%, 95%, 100% { transform: none; } 97.500% { transform: scaleY(.1); } }
.tbar #tuBtn { padding: 5px; } #tuBtn .tu-l { width: 34px; height: 34px; } #tuBtn.on .tu-l { box-shadow: 0 0 0 2px var(--accent); border-radius: 50%; }
#tuLine { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: var(--s3); align-items: start; padding: var(--s2) 0 var(--s1); }
#tuLine .tu-av { border: 0; background: none; padding: 0; border-radius: 50%; } #tuLine .tu-l { width: 56px; height: 56px; }
#tuLine > div { display: grid; gap: var(--s1); } .tu-a { font: 600 var(--t-xl)/1.25 var(--f-el); text-wrap: balance; } .tu-c { color: var(--muted); font-size: var(--t-s); text-wrap: pretty; }
#tuLine .row { margin: var(--s2) -44px 0 0; } #tuLine .btn { min-height: 44px; padding: 8px 16px; } .tu-x { border: 0; background: none; color: var(--muted); width: 44px; height: 44px; margin: -8px -10px 0 -12px; display: grid; place-items: center; border-radius: var(--r-m); } .tu-x svg { width: 18px; height: 18px; }
#tuBody { display: grid; gap: var(--s4); }
.tu-top { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--s4); align-items: start; padding: var(--s2) 0; } .tu-top .tu-l { width: 84px; height: 84px; } .tu-top > div { display: grid; gap: var(--s2); }
.tu-top h1 { font-size: var(--t-2xl); line-height: 1.2; } .tu-hi { color: var(--muted); font-size: var(--t-s); } .tu-top p:last-child { color: var(--muted); }
.tu-plan ol { list-style: none; margin: 0; padding: 0; display: grid; } .tu-plan li + li { border-top: 1px solid var(--line); }
.tu-plan li button { width: 100%; border: 0; background: none; display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: var(--s3); align-items: start; text-align: left; padding: 12px 0; }
.tu-plan .ib { width: 40px; height: 40px; border-radius: var(--r-m); background: var(--paper); color: var(--muted); display: grid; place-items: center; } .tu-plan .nx .ib { background: var(--accent-soft); color: var(--accent); } .tu-plan .ok .ib { background: var(--g-soft); color: var(--g); }
.tu-plan .tx { display: grid; gap: 2px; } .tu-plan .tx b { font-weight: 600; } .tu-plan .tx > span { color: var(--muted); font-size: var(--t-s); } .tu-plan small { font-size: var(--t-s); margin-top: 4px; color: var(--ink); text-wrap: pretty; } .tu-plan .ok .tx { opacity: .6; }
.tu-plan .mi { font-size: var(--t-s); color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; padding-top: 2px; }
.tu-mpd { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); flex-wrap: wrap; } .tu-vp { flex-basis: 100%; font-size: var(--t-s); color: var(--muted); text-wrap: pretty; } .tu-mpd .seg button { min-width: 44px; min-height: 44px; }
.tu-b { font-weight: 600; text-wrap: balance; } .tu-nab ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s3); } .tu-nab li { display: grid; gap: 2px; } .tu-nab .el { font-size: var(--t-l); color: var(--g); font-weight: 600; } .tu-nab s { color: var(--r); font-weight: 400; margin-right: 6px; } .tu-nab .btn, .tu-ned .btn { justify-self: start; }
.tu-ned a { color: var(--accent); font-weight: 600; text-decoration: none; padding: 6px 0; }
.tu-bars { display: grid; grid-template-columns: repeat(7, 1fr); gap: var(--s2); height: 104px; } .tu-bars span { display: grid; grid-template: minmax(0, 1fr) 18px / 1fr 1fr; gap: 2px; align-items: end; } .tu-bars i { border-radius: 3px 3px 0 0; min-height: 2px; } .tu-bars em { grid-column: 1 / 3; text-align: center; font-style: normal; font-size: var(--t-xs); color: var(--muted); }
.tu-bars .b, .tu-leg .b { background: var(--line); } .tu-bars .a, .tu-leg .a { background: var(--accent); } .tu-leg { display: flex; flex-wrap: wrap; gap: 4px 16px; } .tu-leg i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; }
.tu-tury > div:last-child { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); } .tu-tury > div > button { display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: var(--s2); text-align: left; border: 1px solid var(--line); background: none; border-radius: var(--r-m); padding: 12px; } .tu-tury b { font-weight: 600; display: block; line-height: 1.3; } .tu-tury small { color: var(--muted); font-size: var(--t-xs); line-height: 1.35; display: block; margin-top: 2px; }
.tu-tury .kr { width: 20px; height: 20px; border: 1.5px solid var(--line); border-radius: 50%; display: grid; place-items: center; } .tu-tury .ok .kr { background: var(--g-soft); border-color: var(--g); color: var(--g); } .tu-tury .kr svg { width: 13px; height: 13px; stroke-width: 3; }
.tu-vop { gap: 0; } .tu-vop h2 { margin-bottom: var(--s2); } .tu-vop button { border: 0; border-top: 1px solid var(--line); background: none; display: flex; justify-content: space-between; align-items: center; gap: var(--s3); text-align: left; min-height: 52px; padding: 8px 0; font-weight: 500; width: 100%; } .tu-vop h2 + button { border-top: 0; } .tu-vop button svg { color: var(--muted); transition: transform .2s; } .tu-vop [aria-expanded=true] svg { transform: rotate(180deg); } .tu-vop a { color: var(--accent); font-weight: 600; } .tu-in { padding: 12px 0; border-top: 1px solid var(--line); text-decoration: none; } .tu-vop p { padding: 0 0 14px; color: var(--muted); text-wrap: pretty; }
.tu-vk { justify-self: center; color: var(--muted); min-height: 44px; }
.tu-tih { border: 1px solid var(--line) !important; border-radius: var(--r-l); background: var(--card); padding: 8px 16px; width: 100%; font: inherit; }
#tuSvet { position: fixed; inset: 0; z-index: 40; display: none; } #tuSvet.on { display: block; } #tuSvet.sam { pointer-events: none; }
.tu-dyra { position: absolute; border-radius: var(--r-l); box-shadow: 0 0 0 200vmax rgb(8 16 26 / .62), 0 0 0 2px var(--card); transition: left .32s var(--ease), top .32s var(--ease), width .32s var(--ease), height .32s var(--ease); }
.tu-obl { position: absolute; background: var(--card); border-radius: var(--r-l); padding: 14px 16px; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--s3); box-shadow: 0 10px 36px rgb(0 0 0 / .28); pointer-events: auto; transition: top .32s var(--ease), left .32s var(--ease); }
.tu-obl .tu-l { width: 46px; height: 46px; } .tu-obl b { font: 600 var(--t-l)/1.3 var(--f-el); } .tu-obl p { margin: 2px 0 8px; text-wrap: pretty; } .tu-obl .row { flex-wrap: nowrap; gap: var(--s3); margin-left: -58px; } .tu-obl .sp { flex: 1; } .tu-obl .btn { min-height: 44px; padding: 8px 18px; } .tu-obl .link { min-height: 44px; color: var(--muted); } .tu-obl.kiv { animation: tuKiv .3s; }
@keyframes tuKiv { 40% { transform: translateY(-5px); } }
#tuOkno { position: fixed; inset: 0; z-index: 45; background: var(--paper); overflow-y: auto; display: none; } #tuOkno.on { display: grid; animation: tuVh .3s var(--ease); } @keyframes tuVh { from { opacity: 0; transform: translateY(12px); } }
#tuOkno > div { width: min(100%, 440px); margin: auto; padding: calc(24px + env(safe-area-inset-top)) 20px calc(24px + env(safe-area-inset-bottom)); display: grid; gap: var(--s4); } #tuOkno .tu-l { width: 96px; height: 96px; } #tuOkno .tu-l.bol { width: 148px; height: 148px; } #tuOkno h1 { font-size: var(--t-2xl); } #tuOkno > div > p { color: var(--muted); margin-top: calc(-1 * var(--s2)); text-wrap: pretty; }
.tu-hod { display: flex; gap: 6px; } .tu-hod i { height: 4px; flex: 1; border-radius: 2px; background: var(--line); } .tu-hod .on { background: var(--accent); }
.tu-var { display: grid; gap: var(--s2); } .tu-var button { gap: 2px; text-align: left; padding: 14px 16px; } .tu-var b { font-weight: 600; } .tu-var small { color: var(--muted); font-size: var(--t-s); } .tu-var button:active { border-color: var(--accent); background: var(--accent-soft); }
.tu-put { list-style: none; margin: 0; padding: 0; display: grid; } .tu-put li { display: grid; gap: 2px; padding: 0 0 18px 26px; position: relative; } .tu-put li::before { content: ''; position: absolute; left: 0; top: 5px; width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--accent); background: var(--paper); z-index: 1; } .tu-put li:first-child::before { background: var(--accent); } .tu-put li:not(:last-child)::after { content: ''; position: absolute; left: 7px; top: 12px; bottom: -8px; width: 2px; background: var(--line); } .tu-put span { color: var(--muted); }
.tu-kn { display: grid; gap: var(--s2); } .tu-niz { display: flex; gap: var(--s5); } .tu-niz .link { min-height: 44px; color: var(--muted); }
#tuSkaz { position: fixed; left: 50%; bottom: calc(92px + env(safe-area-inset-bottom)); z-index: 30; width: min(440px, calc(100vw - 24px)); transform: translate(-50%, 24px); opacity: 0; pointer-events: none; transition: .3s var(--ease); background: var(--card); border: 1px solid var(--line); border-radius: var(--r-l); box-shadow: 0 8px 28px rgb(0 0 0 / .2); padding: 10px 6px 10px 12px; display: grid; grid-template-columns: auto minmax(0, 1fr) 44px; gap: var(--s3); align-items: center; } #tuSkaz.on { transform: translate(-50%, 0); opacity: 1; pointer-events: auto; } #tuSkaz p { font-size: var(--t-s); line-height: 1.4; } #tuSkaz button { min-height: 44px; display: grid; place-items: center; color: var(--muted); }
@media (min-width: 960px) { #tutor { max-width: 640px; } }
@media (prefers-reduced-motion: reduce) { .l-gl, #tuOkno.on, .tu-obl.kiv { animation: none; } .tu-dyra, .tu-obl, #tuSkaz { transition: none; } }
`;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  return { start: start_, polka, naEkran, shag, otkryt, znakom, tur, lico, sost, sostavit, plan, rech, tempTxt, oshibki, minut, vyklyuchit, vklyuchit, prinyat, prishlo, vperedi, vpTxt, vpMin, vpPolka };
})();
window.Tyutor = Tyutor;
