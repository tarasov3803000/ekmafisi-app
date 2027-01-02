/* Экмафиси — экран «Неправильные глаголы» итальянского (1.01.2027, docs/glagoly.md «Итальянские»; данные — app/it-glagoly.js).
   #itgl — уровни (5 по 6) и список; нажатие на уровень — его таблицы (посмотреть и послушать), оттуда «Начать» — #itgo, круг:
   на глагол два лица («мы · andare»), фраза в настоящем и фраза в прошедшем; ошибка — карточка вернётся через три. Прошёл без ошибки —
   освоен; своё повторение через 1, 3, 7, 16, 35, 70 дней (GL_INT, как у английских). Функции app.js берутся при вызове. */
const IGKEY = 'ekmafisi.glagoly-it';
let IG = null, ig = null, igNx = null;  /* igNx — «Следующий»: шаг назад, и на месте таблиц прошлого уровня — следующего */
const igGet = () => IG || (IG = Object.assign({ v: {}, tab: 'tr', lv: 0 }, read(IGKEY) || {}));
const igSave = () => { write(IGKEY, IG); setSynced('glagoly-it', IG); };
const igBox = b => (igGet().v[b] || [0])[0];
const igOsv = () => ItGlagoly.VERBS.filter(v => igBox(v.b) >= 1).length;
const igDue = () => ItGlagoly.VERBS.map(v => v.b).filter(b => igBox(b) >= 1 && IG.v[b][1] <= glDay()).sort((a, b) => IG.v[a][1].localeCompare(IG.v[b][1]));
const igSay = (t, lbl) => `<button class="slv-exsay gl-say" data-itsay="${esc(t)}" aria-label="${lbl}">${Slovar.yazyk('it').SPK}</button>`;
const igPlay = (t, btn) => Slovar.yazyk('it').skazat(t, btn, itZvuk(t));
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-itsay]'); if (b) { e.stopPropagation(); igPlay(b.dataset.itsay, b); } });
function igTile() {
  const n = igOsv(), d = igDue().length;
  $('glSt').textContent = n ? `освоено ${n} из ${ItGlagoly.VERBS.length}${d ? ` · повторить ${d}` : ''}` : '30 самых частых: настоящее и прошедшее';
  $('glSt').classList.toggle('on', !!d);
}
const igCard = v => `<section class="card ig-v${igBox(v.b) >= 1 ? ' ok' : ''}"><h3><b lang="it">${esc(v.b)}</b><span>${esc(v.ru)}</span>${igSay(v.p.join(', '), 'Произнести шесть форм')}</h3>
  <div class="ig-t" lang="it">${[0, 3, 1, 4, 2, 5].map(i => `<span><i>${ItGlagoly.LIC[i]}</i> ${esc(v.p[i])}</span>`).join('')}</div>
  <p class="ig-p"><span lang="it">${v.e ? `sono ${esc(v.pp)} / ${esc(v.pp.slice(0, -1))}a` : `ho ${esc(v.pp)}`}</span>${igSay(v.pp1, 'Произнести прошедшее')}</p>
  ${[v.now, v.was].map(f => `<p class="ig-f"><span lang="it">${esc(f.a)}<b>${esc(f.f)}</b>${esc(f.b)}</span>${igSay(f.it, 'Произнести фразу')}<small>${esc(f.ru)}</small></p>`).join('')}</section>`;
function igOpen(lv) {  /* lv — номер уровня: его таблицы; нет — уровни или список */
  if (igNx !== null) { if (lv !== null && lv !== undefined) { lv = igNx; history.replaceState(history.state, '', '#itgl/' + (lv + 1)); } igNx = null; window.scrollTo(0, 0); }
  show('itgl'); G.mode = 'glagoly'; saveG(); igGet();
  const U = ItGlagoly.UR, tab = lv === null || lv === undefined, el = $('igBody');
  $('igTtl').textContent = tab ? 'Неправильные глаголы' : `Уровень ${lv + 1}`;
  if (!tab) {
    el.innerHTML = `<p class="gl-sum">Посмотрите и послушайте, потом — «Начать».</p>${U[lv].map(b => igCard(ItGlagoly.BY[b])).join('')}<button class="btn primary wide" id="igGo">Начать</button>`;
    $('igGo').onclick = () => { push('itgo'); igStart(lv); };
    return;
  }
  const d = igDue();
  el.innerHTML = `<div class="seg gl-tabs" role="group" aria-label="Режим"><button data-t="tr" aria-pressed="${IG.tab !== 'sp'}">Тренировка</button><button data-t="sp" aria-pressed="${IG.tab === 'sp'}">Список</button></div>`
    + (IG.tab === 'sp' ? ItGlagoly.VERBS.map(igCard).join('')
      : `<p class="gl-sum">Освоено ${igOsv()} из ${ItGlagoly.VERBS.length}</p>${d.length ? `<button class="btn primary wide" id="igPovt">Повторить · ${Math.min(d.length, 6)}${d.length > 6 ? ' из ' + d.length : ''}</button>` : ''}
        <div class="steps" id="igLv">${U.map((vs, i) => { const k = vs.filter(b => igBox(b) >= 1).length, all = k === vs.length;
          return `<button data-i="${i}" aria-pressed="${i === IG.lv}" class="${all ? 'gl-done' : ''}"><b>${i + 1}</b><span>${all ? 'Пройден' : k ? `Освоено ${k} из ${vs.length}` : 'Уровень ' + (i + 1)}</span><span class="n"></span><span class="ex" lang="it">${vs.join(', ')}</span></button>`; }).join('')}</div>
        <p class="small muted">Сначала таблицы уровня, потом круг: формы по лицам, фраза в настоящем и фраза в прошедшем. Ответ — с клавиатуры. Уровень пройден, когда все 6 глаголов прошли без ошибки.</p>`);
  el.querySelectorAll('.gl-tabs button').forEach(b => b.onclick = () => { IG.tab = b.dataset.t; igSave(); igOpen(); });
  el.querySelectorAll('#igLv button').forEach(b => b.onclick = () => { IG.lv = +b.dataset.i; igSave(); push('itgl/' + (IG.lv + 1)); igOpen(IG.lv); window.scrollTo(0, 0); });
  if ($('igPovt')) $('igPovt').onclick = () => { push('itgo'); igStart('p'); };
}
function igStart(mode) {
  show('itgo'); G.mode = 'glagoly'; saveG(); igGet();
  const vs = mode === 'p' ? igDue().slice(0, 6) : ItGlagoly.UR[mode];
  if (!vs || !vs.length) return goBack('itgl');
  const lic = shuffle(vs).map(b => ({ b, l: shuffle(ItGlagoly.BY[b].lica).slice(0, 2) }));
  ig = { mode, vs, i: 0, done: 0, bad: new Set(),
    q: [...[0, 1].flatMap(n => lic.map(x => ({ k: 'l', b: x.b, n: x.l[n] }))), ...shuffle(vs).map(b => ({ k: 'now', b })), ...shuffle(vs).map(b => ({ k: 'was', b }))] };
  ig.tot = ig.q.length;
  $('igRTtl').textContent = mode === 'p' ? 'Повторение' : `Уровень ${mode + 1}`;
  $('igEnd').classList.add('hidden'); $('igBox').classList.remove('hidden');
  igStep();
}
function igStep() {
  phNew();
  const c = ig.q[ig.i]; if (!c) return igFinish();
  const v = ItGlagoly.BY[c.b], F = c.k === 'l' ? null : v[c.k];
  c.res = null;
  $('igCnt').textContent = `${Math.min(ig.done + 1, ig.tot)} / ${ig.tot}`;
  const inp = `<input class="gl-in" id="igIn" type="text" lang="it" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Форма глагола ${esc(v.b)}">`;
  $('igRu').textContent = F ? F.ru : `${ItGlagoly.LRU[c.n]} — ${v.ru}`;
  $('igIt').innerHTML = F ? `${esc(F.a)}${inp}${esc(F.b)} <span class="gl-hint">(${esc(v.b)}${c.k === 'was' ? ', прошедшее — два слова' : ''})</span>` : `<span class="gl-hint">${esc(v.b)}:</span> ${ItGlagoly.LIC[c.n]} ${inp}`;
  $('igRes').classList.add('hidden'); $('igCheck').classList.remove('hidden'); $('igOn').classList.add('hidden');
  const el = $('igIn'); el.onkeydown = e => { if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); igCheck(); } };
  afterShow(() => el.focus({ preventScroll: true }));
}
function igCheck() {
  const c = ig.q[ig.i]; if (!c || c.res) return;
  const v = ItGlagoly.BY[c.b], F = c.k === 'l' ? null : v[c.k], raw = $('igIn').value.trim();
  if (!raw) return $('igIn').focus();
  const need = F ? F.f : v.p[c.n], r = ItGlagoly.sverka(raw, c.k === 'was' ? ItGlagoly.rod(v) : [need]), ok = r !== 'r';
  c.res = ok ? 'g' : 'r';
  if (ok) slGlagol('it', c.b);
  if (!ok) { ig.bad.add(c.b); ig.q.splice(Math.min(ig.i + 4, ig.q.length), 0, { k: c.k, b: c.b, n: c.n }); ig.tot++; }
  const say = F ? F.it : v.p.join(', ');
  $('igIt').innerHTML = F ? `${esc(F.a)}<span class="gl-ans ${c.res}">${esc(F.f)}</span>${esc(F.b)}${igSay(F.it, 'Слушать фразу')}` : `${ItGlagoly.LIC[c.n]} <span class="gl-ans ${c.res}">${esc(need)}</span>${igSay(say, 'Произнести шесть форм')}`;
  $('igRes').innerHTML = (ok ? `<span class="grade g">Верно</span>${r === 'u' ? `<span class="muted">пишется с ударением: ${esc(need)}</span>` : ''}` : `<span class="grade r">Нужно: ${esc(need)}</span><span class="gl-you" lang="it">${esc(raw)}</span>`)
    + `<span class="gl-tri" lang="it">${c.k === 'was' ? `${esc(v.b)} → ${v.e ? 'essere' : 'avere'} + ${esc(v.pp)}` : v.p.map(esc).join(', ')}</span>`;
  $('igRes').classList.remove('hidden'); $('igCheck').classList.add('hidden'); $('igOn').classList.remove('hidden');
  afterShow(() => $('igOn').focus({ preventScroll: true }));
  igPlay(say, $('igIt').querySelector('.gl-say'));
}
function igFinish() {
  let clean = 0; const p = ig.mode === 'p', N = ig.vs.length, M1 = GL_INT.length - 1;
  ig.vs.forEach(b => {
    const box = igBox(b), ok = !ig.bad.has(b), nb = Math.min(box + 1, M1);
    if (ok) clean++;
    if (p && ok) IG.v[b] = [nb, glDay(GL_INT[nb])];
    else if (ok && !box || !ok && box) IG.v[b] = [1, glDay(1)];
  });
  igSave();
  $('igBox').classList.add('hidden'); $('igEnd').classList.remove('hidden'); $('igCnt').textContent = '';
  const k = ig.vs.filter(b => igBox(b) >= 1).length, nx = !p && ig.mode + 1 < ItGlagoly.UR.length;
  $('igEndTxt').textContent = p ? `Повторено ${N}: без ошибки — ${clean}.${ig.bad.size ? ' С ошибкой вернутся завтра.' : ''}`
    : k === N ? `Уровень ${ig.mode + 1} пройден.` : `Без ошибки — ${clean} из ${N}. Освоено на уровне ${k} из ${N} — ещё круг, и уровень будет пройден.`;
  $('igNext').classList.toggle('hidden', !nx); $('igRe').classList.toggle('hidden', p);
  $('igExit').onclick = () => goBack('itgl');
  $('igRe').onclick = () => igStart(ig.mode);
  $('igNext').onclick = () => { IG.lv = ig.mode + 1; igSave(); igNx = IG.lv; goBack('itgl/' + (IG.lv + 1)); };
}
function igNachalo() {  /* один раз, из app.js: кнопки круга */
  $('igCheck').onclick = igCheck;
  $('igOn').onclick = () => { projti('it'); ig.i++; ig.done++; igStep(); };
  $('igBack').onclick = () => goBack(/^itgl\//.test(curHash()) ? 'itgl' : '');
  igGet(); setSynced('glagoly-it', IG);
}
