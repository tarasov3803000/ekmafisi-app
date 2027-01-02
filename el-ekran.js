/* Экмафиси — экран «Неправильные глаголы» греческого (1.01.2027, docs/glagoly.md «Греческие»; данные — app/el-glagoly.js).
   Раздел по желанию: плитка на полке — только когда в настройках включено «Неправильные глаголы» (сначала выключено, Ваше слово
   1.01.2027: «Просто мне в греческом это не нужно, а кому-то вполне может понадобиться»); из «Справочника» открывается всегда.
   В «Проверку» и «На слух» ничего не даёт. #elgl — уровни (10 по 6) и список; уровень — таблицы, оттуда «Начать» — #elgo, круг:
   прошедшее и форма после να от «я», повелительное и имперфект у тех, где они неожиданны, фраза в прошедшем и фраза с να/θα. В повторении
   лицо случайное. Ошибка — карточка вернётся через три; свои сроки — GL_INT, как у английских и итальянских. */
const EGKEY = 'ekmafisi.glagoly-el';
let EG = null, eg = null, egNx = null;
const egGet = () => EG || (EG = Object.assign({ v: {}, tab: 'tr', lv: 0, on: false }, read(EGKEY) || {}));
const egSave = () => { write(EGKEY, EG); setSynced('glagoly-el', EG); };
const egBox = b => (egGet().v[b] || [0])[0];
const egOsv = () => ElGlagoly.VERBS.filter(v => egBox(v.b) >= 1).length;
const egDue = () => ElGlagoly.VERBS.map(v => v.b).filter(b => egBox(b) >= 1 && EG.v[b][1] <= glDay()).sort((a, b) => EG.v[a][1].localeCompare(EG.v[b][1]));
/* озвученное заранее: текст → файл (tools/azure_el.py); нет — голос по запросу, как у любого слова */
const elZvuk = t => { const z = (window.ElZvuk || {})[String(t).replace(/\s+/g, ' ').trim()]; return z ? `el/zvuk-prim/athina/${z}.mp4` : undefined; };
const egSay = (t, lbl) => `<button class="slv-exsay gl-say" data-elsay="${esc(t)}" aria-label="${lbl}">${Slovar.yazyk('el').SPK}</button>`;
const egPlay = (t, btn) => Slovar.yazyk('el').skazat(t, btn, elZvuk(t));
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-elsay]'); if (b) { e.stopPropagation(); egPlay(b.dataset.elsay, b); }
  else if (e.target.closest && e.target.closest('[data-elgl]')) { push('elgl'); egOpen(); } });  /* «Тренировать» в главе справочника */
const EG_VID = { p: 'прошедшее', d: 'после να, θα', i: 'повелительное', m: 'имперфект: бывало, делал' };
function egTile() {
  const n = egOsv(), d = egDue().length;
  $('glSt').textContent = n ? `освоено ${n} из ${ElGlagoly.VERBS.length}${d ? ` · повторить ${d}` : ''}` : '60 частых: είδα, να δω';
  $('glSt').classList.toggle('on', !!d);
}
const egCard = v => `<section class="card ig-v${egBox(v.b) >= 1 ? ' ok' : ''}"><h3><b lang="el">${esc(v.vid)}</b><span>${esc(v.ru)}</span>${egSay(v.tri, 'Произнести главные формы')}</h3>
  <div class="eg-t${v.d ? '' : ' eg-1'}" lang="el"><i></i><small>прошедшее ${egSay(v.shest, 'Произнести прошедшее по лицам')}</small>${v.d ? `<small>να, θα… ${egSay(v.shestd, 'Произнести форму после να по лицам')}</small>` : ''}
  ${[0, 1, 2, 3, 4, 5].map(i => `<i>${ElGlagoly.LIC[i]}</i><span>${esc(v.p[i])}</span>${v.d ? `<span>${esc(v.d[i])}</span>` : ''}`).join('')}</div>
  ${v.d ? '' : `<p class="eg-z">После να и θα — как в настоящем: <span lang="el">να ${esc(v.b)}</span></p>`}
  ${v.t ? `<p class="eg-z">Так же часто: <span lang="el">${esc(v.t[0])}, να ${esc(v.t[1])}</span></p>` : ''}
  ${v.i ? `<p class="eg-z">Повелительное: <span lang="el">${esc(v.i.join(', '))}</span></p>` : ''}
  ${v.m ? `<p class="eg-z">Имперфект: <span lang="el">${esc(v.m[0])}</span>${egSay(v.m.join(', '), 'Произнести имперфект по лицам')}</p>` : ''}
  ${[v.was, v.na].filter(Boolean).map(f => `<p class="ig-f"><span lang="el">${esc(f.a)}<b>${esc(f.f)}</b>${esc(f.b)}</span>${egSay(f.el, 'Произнести фразу')}<small>${esc(f.ru)}</small></p>`).join('')}</section>`;
function egOpen(lv) {  /* lv — номер уровня: его таблицы; нет — уровни или список */
  if (egNx !== null) { if (lv !== null && lv !== undefined) { lv = egNx; history.replaceState(history.state, '', '#elgl/' + (lv + 1)); } egNx = null; window.scrollTo(0, 0); }
  show('elgl'); G.mode = 'glagoly'; saveG(); egGet();
  const U = ElGlagoly.UR, tab = lv === null || lv === undefined, el = $('egBody');
  $('egTtl').textContent = tab ? 'Неправильные глаголы' : `Уровень ${lv + 1}`;
  if (!tab) {
    el.innerHTML = `<p class="gl-sum">Посмотрите и послушайте, потом — «Начать».</p>${U[lv].map(b => egCard(ElGlagoly.BY[b])).join('')}<button class="btn primary wide" id="egGo">Начать</button>`;
    $('egGo').onclick = () => { EG.lv = lv; egSave(); push('elgo'); egStart(lv); };
    return;
  }
  const d = egDue();
  el.innerHTML = `<div class="seg gl-tabs" role="group" aria-label="Режим"><button data-t="tr" aria-pressed="${EG.tab !== 'sp'}">Тренировка</button><button data-t="sp" aria-pressed="${EG.tab === 'sp'}">Список</button></div>`
    + (EG.tab === 'sp' ? ElGlagoly.VERBS.map(egCard).join('')
      : `<p class="gl-sum">Освоено ${egOsv()} из ${ElGlagoly.VERBS.length}</p>${d.length ? `<button class="btn primary wide" id="egPovt">Повторить · ${Math.min(d.length, 6)}${d.length > 6 ? ' из ' + d.length : ''}</button>` : ''}
        <div class="steps" id="egLv">${U.map((vs, i) => { const k = vs.filter(b => egBox(b) >= 1).length, all = k === vs.length;
          return `<button data-i="${i}" aria-pressed="${i === EG.lv}" class="${all ? 'gl-done' : ''}"><b>${i + 1}</b><span>${all ? 'Пройден' : k ? `Освоено ${k} из ${vs.length}` : 'Уровень ' + (i + 1)}</span><span class="n"></span><span class="ex" lang="el">${vs.join(', ')}</span></button>`; }).join('')}</div>
        <p class="small muted">Сначала таблицы уровня, потом круг: прошедшее, форма после να и θα, фразы. Ответ — с клавиатуры. Уровень пройден, когда все 6 глаголов прошли без ошибки.</p>`);
  el.querySelectorAll('.gl-tabs button').forEach(b => b.onclick = () => { EG.tab = b.dataset.t; egSave(); egOpen(); });
  el.querySelectorAll('#egLv button').forEach(b => b.onclick = () => { EG.lv = +b.dataset.i; egSave(); push('elgl/' + (EG.lv + 1)); egOpen(EG.lv); window.scrollTo(0, 0); });
  if ($('egPovt')) $('egPovt').onclick = () => { push('elgo'); egStart('p'); };
}
function egStart(mode) {
  show('elgo'); G.mode = 'glagoly'; saveG(); egGet();
  const p = mode === 'p', vs = p ? egDue().slice(0, 6) : ElGlagoly.UR[mode];
  if (!vs || !vs.length) return goBack('elgl');
  const V = vs.map(b => ElGlagoly.BY[b]), mesh = () => shuffle(V.slice()), lico = v => p ? shuffle(v.lica.slice())[0] : v.lica[0];
  eg = { mode, vs, i: 0, done: 0, bad: new Set(), q: [
    ...mesh().map(v => ({ k: 'p', b: v.b, n: lico(v) })), ...mesh().filter(v => v.d).map(v => ({ k: 'd', b: v.b, n: lico(v) })),
    ...mesh().filter(v => v.i).map(v => ({ k: 'i', b: v.b, n: p ? Math.random() * 2 | 0 : 0 })), ...mesh().filter(v => v.m).map(v => ({ k: 'm', b: v.b, n: lico(v) })),
    ...mesh().filter(v => v.was).map(v => ({ k: 'p', b: v.b, f: 1 })), ...mesh().filter(v => v.na).map(v => ({ k: 'd', b: v.b, f: 1 }))] };
  eg.tot = eg.q.length;
  $('egRTtl').textContent = p ? 'Повторение' : `Уровень ${mode + 1}`;
  $('egEnd').classList.add('hidden'); $('egBox').classList.remove('hidden');
  egStep();
}
const egF = (c, v) => c.f ? (c.k === 'p' ? v.was : v.na) : null;
const egPered = c => c.k === 'i' ? (c.n ? 'εσείς:' : 'εσύ:') : ElGlagoly.LIC[c.n] + (c.k === 'd' ? ' να' : '');
function egStep() {
  phNew();
  const c = eg.q[eg.i]; if (!c) return egFinish();
  const v = ElGlagoly.BY[c.b], F = egF(c, v);
  c.res = null;
  $('egCnt').textContent = `${Math.min(eg.done + 1, eg.tot)} / ${eg.tot}`;
  const inp = `<input class="gl-in" id="egIn" type="text" lang="el" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Форма глагола ${esc(v.b)}">`;
  $('egRu').textContent = F ? F.ru : `${c.k === 'i' ? (c.n ? 'вы' : 'ты') : ElGlagoly.LRU[c.n]} — ${v.ru} · ${EG_VID[c.k]}`;
  $('egEl').innerHTML = F ? `${esc(F.a)}${inp}${esc(F.b)} <span class="gl-hint">(${esc(v.b)})</span>` : `<span class="gl-hint">${esc(v.b)} →</span> ${egPered(c)} ${inp}`;
  $('egRes').classList.add('hidden'); $('egCheck').classList.remove('hidden'); $('egOn').classList.add('hidden');
  const el = $('egIn'); el.onkeydown = e => { if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); egCheck(); } };
  afterShow(() => el.focus({ preventScroll: true }));
}
function egCheck() {
  const c = eg.q[eg.i]; if (!c || c.res) return;
  const v = ElGlagoly.BY[c.b], F = egF(c, v), raw = $('egIn').value.trim();
  if (!raw) return $('egIn').focus();
  const V = F ? ElGlagoly.izFrazy(v, c.k) : ElGlagoly.verno(v, c.k, c.n), need = F ? F.f : V[0], r = ElGlagoly.sverka(raw, V), ok = r !== 'r';
  c.res = ok ? 'g' : 'r';
  if (ok) slGlagol('el', c.b);
  if (!ok) { eg.bad.add(c.b); eg.q.splice(Math.min(eg.i + 4, eg.q.length), 0, { k: c.k, b: c.b, n: c.n, f: c.f }); eg.tot++; }
  const say = F ? F.el : c.k === 'm' ? v.m.join(', ') : c.k === 'i' ? v.tri : c.k === 'd' ? v.shestd : v.shest;
  $('egEl').innerHTML = F ? `${esc(F.a)}<span class="gl-ans ${c.res}">${esc(F.f)}</span>${esc(F.b)}${egSay(F.el, 'Слушать фразу')}` : `${egPered(c)} <span class="gl-ans ${c.res}">${esc(need)}</span>${egSay(say, 'Произнести формы')}`;
  /* другой законный вариант (ήλθα вместо ήρθα) — верно, и показано, как говорят чаще */
  const ina = r === 'g' && ElGlagoly.norm(need) !== ElGlagoly.norm(raw).split(' ').pop();
  $('egRes').innerHTML = (ok ? `<span class="grade g">Верно</span>${r === 'u' ? `<span class="muted">ударение: ${esc(need)}</span>` : ina ? `<span class="muted">чаще — ${esc(need)}</span>` : ''}` : `<span class="grade r">Нужно: ${esc(need)}</span><span class="gl-you" lang="el">${esc(raw)}</span>`)
    + `<span class="gl-tri" lang="el">${esc(v.tri)}${c.k === 'm' ? `; ${esc(v.m[0])}` : ''}</span>`;
  $('egRes').classList.remove('hidden'); $('egCheck').classList.add('hidden'); $('egOn').classList.remove('hidden');
  afterShow(() => $('egOn').focus({ preventScroll: true }));
  egPlay(say, $('egEl').querySelector('.gl-say'));
}
function egFinish() {
  let clean = 0; const p = eg.mode === 'p', N = eg.vs.length, M1 = GL_INT.length - 1;
  eg.vs.forEach(b => {
    const box = egBox(b), ok = !eg.bad.has(b), nb = Math.min(box + 1, M1);
    if (ok) clean++;
    if (p && ok) EG.v[b] = [nb, glDay(GL_INT[nb])];
    else if (ok && !box || !ok && box) EG.v[b] = [1, glDay(1)];
  });
  egSave();
  $('egBox').classList.add('hidden'); $('egEnd').classList.remove('hidden'); $('egCnt').textContent = '';
  const k = eg.vs.filter(b => egBox(b) >= 1).length, nx = !p && eg.mode + 1 < ElGlagoly.UR.length;
  $('egEndTxt').textContent = p ? `Повторено ${N}: без ошибки — ${clean}.${eg.bad.size ? ' С ошибкой вернутся завтра.' : ''}`
    : k === N ? `Уровень ${eg.mode + 1} пройден.` : `Без ошибки — ${clean} из ${N}. Освоено на уровне ${k} из ${N} — ещё круг, и уровень будет пройден.`;
  $('egNext').classList.toggle('hidden', !nx); $('egRe').classList.toggle('hidden', p);
  $('egExit').onclick = () => goBack('elgl');
  $('egRe').onclick = () => egStart(eg.mode);
  $('egNext').onclick = () => { EG.lv = eg.mode + 1; egSave(); egNx = EG.lv; goBack('elgl/' + (EG.lv + 1)); };
}
function egSet() {  /* строка настроек: видна, пока учат греческий */
  $('setNepEl').classList.toggle('hidden', G.lang !== 'el');
  $('setNepEl').setAttribute('aria-checked', String(!!egGet().on));
}
function egNachalo() {  /* один раз, из app.js */
  $('egCheck').onclick = egCheck;
  $('egOn').onclick = () => { projti('el'); eg.i++; eg.done++; egStep(); };
  $('egBack').onclick = () => goBack(/^elgl\//.test(curHash()) ? 'elgl' : '');
  $('setNepEl').onclick = () => { egGet().on = !EG.on; egSave(); egSet(); glPaintTile(); };
  egGet(); setSynced('glagoly-el', EG);
}
