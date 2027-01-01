/* Экмафиси — «Справочник»: общее для новых глав (21.12.2026, docs/spravochnik.md «Устройство справочника»).
   1) Набор для вёрстки глав: Sprav.kit — те же классы, что у app/glagol.js и app/dvo.js (.sp-sec, .sk-t, .ar-ex, .gv-*).
   2) «Коротко» — врезка сверху каждой главы (тексты — app/korotko.js); «Из Ваших фраз» — блок примеров с цветом освоения (отбор — app.js).
   3) «Шпаргалка» — одна страница для печати: «Коротко» всех глав языка и их сводные таблицы (SUM — какие разделы глав брать).
   Тексты глав — по грамматикам Holton, Mackridge, Philippaki-Warburton и Триандафиллидиса (греческий), Swan «Practical English Usage»,
   Murphy «English Grammar in Use» (английский) — по памяти модели [П], носителем не вычитаны. ИИ на лету не пишет. */
const Sprav = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const GR = /-?[Ͱ-Ͽἀ-῿]+(?:[()'’][Ͱ-Ͽἀ-῿]*)*/g;
  const gk = s => esc(s).replace(GR, m => `<span class="el" lang="el">${m}</span>`);
  /* английское — по строчке lang="en" (в англ. главах всё латинское) */
  const LAT = /[A-Za-z][A-Za-z'’]*(?:[ -][A-Za-z][A-Za-z'’]*)*/g;
  const LATI = /[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’]*(?:[ -][A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’]*)*/g;  /* итальянское: è, più, città */
  const en = s => esc(s).replace(LAT, m => `<span class="el" lang="en">${m}</span>`);
  const itl = s => esc(s).replace(/&#39;/g, "'").replace(LATI, m => `<span class="el" lang="it">${m}</span>`);
  /* *…* — выделить */
  const mk = f => s => f(s).replace(/\*([^*]+)\*/g, '<b class="gv-b">$1</b>');
  const hl = mk(gk), hle = mk(en), hli = mk(itl);
  const HL = { en: hle, it: hli }, PL = { en, it: itl };
  const spk = () => (typeof window !== 'undefined' && window.Slovar && window.Slovar.SPK) || '';
  const say = (g, lang = 'el') => spk() ? `<button class="gl-say" data-say="${esc(g)}"${lang !== 'el' ? ` data-lang="${lang}"` : ''} aria-label="Произнести">${spk()}</button>` : '';

  /* набор для главы языка L ('el' | 'en' | 'it') */
  function kit(L) {
    const G = HL[L] || hl, g1 = PL[L] || gk, plain = s => s.replace(/\*/g, '');
    const ex = rows => `<div class="ar-ex gv-ex">${rows.map(([g, r, n]) => /^✗/.test(g)
      ? `<p><span class="gv-no el" lang="${L}">${esc(g.slice(1).trim())}</span> <small>${esc(r)}${n ? ` — <i>${g1(n)}</i>` : ''}</small></p>`
      : `<p><span class="el" lang="${L}">${G(g)}</span>${say(plain(g), L)} <small>${esc(r)}${n ? ` — <i>${g1(n)}</i>` : ''}</small></p>`).join('')}</div>`;
    const ul = items => `<ul class="ar-ul">${items.map(x => `<li>${G(x)}</li>`).join('')}</ul>`;
    const sec = (t, body) => `<section class="sp-sec"><h3>${g1(t)}</h3>${body}</section>`;
    const p = t => `<p>${G(t)}</p>`;
    const link = (sp, t) => `<button class="pv-rule" data-sp="${sp}">${g1(t)} ›</button>`;
    const fm = f => String(f).split(' / ').map(x => { const i = x.lastIndexOf('|'); return i < 0 ? esc(x) : esc(x.slice(0, i)) + `<b class="gv-e">${esc(x.slice(i + 1))}</b>`; }).join(' <small>/</small> ');
    const P6 = L === 'en' ? [['I', 'я'], ['you', 'ты, вы'], ['he / she / it', 'он, она, оно'], ['we', 'мы'], ['you', 'вы'], ['they', 'они']] : [['εγώ', 'я'], ['εσύ', 'ты'], ['αυτός', 'он, она'], ['εμείς', 'мы'], ['εσείς', 'вы'], ['αυτοί', 'они']];
    const conj = (cols, rows = P6) => `<div class="sk-sc"><table class="sk-t gv-t"><thead><tr><th></th>${cols.map(c => `<th>${g1(c[0])}</th>`).join('')}</tr></thead><tbody>`
      + rows.map((r, i) => `<tr><th scope="row" lang="${L}">${esc(r[0])}<small>${esc(r[1])}</small></th>${cols.map(c => `<td lang="${L}">${fm(c[1][i])}</td>`).join('')}</tr>`).join('') + '</tbody></table></div>';
    const tbl = (head, rows, cls = '') => `<div class="sk-sc"><table class="sk-t gv-g ${cls}"><thead><tr>${head.map(h => `<th>${G(h)}</th>`).join('')}</tr></thead><tbody>`
      + rows.map(r => `<tr>${r.map((c, i) => `<td${i ? '' : ' class="gv-k"'}>${G(c)}</td>`).join('')}</tr>`).join('') + '</tbody></table></div>';
    const quiz = (items, t = { en: 'Скажите по-английски', it: 'Скажите по-итальянски' }[L] || 'Скажите по-гречески') => `<section class="sp-sec"><h3>${t}</h3><p class="small muted">Скажите сами, потом нажмите — откроется ответ.</p><div class="ar-tr gv-qz">`
      + items.map(([ru, g, n]) => `<details><summary>${esc(ru)}</summary><span class="el" lang="${L}">${esc(g)}</span>${say(g, L)}${n ? ` <small class="muted">${g1(n)}</small>` : ''}</details>`).join('') + '</div></section>';
    const lead = t => `<p class="sp-lead">${G(t)}</p>`;
    const src = t => `<p class="small muted">${g1(t)}</p>`;
    return { esc, G, g1, ex, ul, sec, p, link, fm, conj, tbl, quiz, lead, src, say: g => say(g, L) };
  }

  /* «Коротко»: ul из массива строк */
  function shortHtml(id, lang) {
    const a = typeof Korotko !== 'undefined' && Korotko[id]; if (!a || !a.length) return '';
    const G = HL[lang] || hl;
    return `<section class="sp-short"><h3>Коротко</h3><ul>${a.map(x => `<li>${G(x)}</li>`).join('')}</ul></section>`;
  }
  /* «Из Ваших фраз»: rows — [{ t, ru, w, ok }]; w — слово, которое показать выделенным */
  function yoursHtml(rows, lang) {
    if (!rows || !rows.length) return '';
    return `<section class="sp-sec"><h3>Из Ваших фраз</h3><p class="small muted">Фразы из Ваших текстов с этой формой; цвет — освоена, видели или нет.</p><div class="sp-yr">`
      + rows.map(r => `<p class="${r.ok}"><span class="el" lang="${lang || 'el'}">${esc(r.t).replace(esc(r.w), m => `<b class="gv-b">${m}</b>`)}</span><small>${esc(r.ru)}</small></p>`).join('') + '</div></section>';
  }

  /* разделы глав, из которых «Шпаргалка» берёт первую таблицу (по началу заголовка h3) */
  const SUM = {
    spr: ['Три группы', 'Сводная таблица'], sub: ['Короткие частые формы'], pas: ['Настоящее время: четыре вида'], perf: ['Как образуется', 'Здесь аорист'],
    art: ['Я, ты, мы, вы', 'Когда какая форма'], skl: ['Мужской род', 'Женский род', 'Средний род'], adj: ['-ος, -η, -ο'],
    cmp: ['Образование', 'Неправильные'], num: ['Числа 0–10', 'Склоняются'], imp: ['Как образуется'], prl: ['Три главных'], cnd: ['Схема'], prn: ['Притяжательные'],
  };
  ['art', 'pres', 'past', 'flow', 'fut', 'mod', 'cnd', 'pas', 'rep', 'inf', 'q', 'cnt', 'prep', 'rel', 'cmp'].forEach(k => { SUM['en-' + k] = ['Схема']; });  /* у каждой английской главы — раздел «Схема» с таблицей */
  ['art', 'num', 'agg', 'prep', 'pres', 'pp', 'imp', 'fr'].forEach(k => { SUM['it-' + k] = ['Схема']; });  /* итальянские (1.01.2027) */
  /* страница «Шпаргалка»: groups — [[название, [id глав]]], titleOf(id), htmlOf(id, lang) */
  function shpHtml(groups, titleOf, htmlOf, lang) {
    const T = document.createElement('template');
    let h = `<p class="sp-lead">Одна страница на главу: «Коротко» и сводные таблицы. Нажмите PDF — получится шпаргалка на несколько листов.</p>`;
    groups.forEach(([gn, ids]) => {
      const part = ids.map(id => {
        const s = shortHtml(id, lang); let tabs = '';
        if (SUM[id]) {
          T.innerHTML = htmlOf(id);
          SUM[id].forEach(pre => { [...T.content.querySelectorAll('.sp-sec')].filter(x => ((x.querySelector('h3') || {}).textContent || '').startsWith(pre)).forEach(x => {
            const tb = x.querySelector('.sk-sc') || x.querySelector('table'); if (tb) tabs += `<h4 class="shp-h">${esc(x.querySelector('h3').textContent)}</h4>${tb.outerHTML}`; }); });
        }
        return s || tabs ? `<section class="shp-ch"><h2>${esc(titleOf(id))}</h2>${s.replace(/<h3>Коротко<\/h3>/, '')}${tabs}</section>` : '';
      }).join('');
      if (part) h += `<div class="sp-g">${esc(gn)}</div>${part}`;
    });
    return h;
  }

  const CSS = `
.sp-short { border: 1px solid var(--line); border-left: 3px solid var(--accent); background: var(--card); border-radius: var(--r-m); padding: var(--s3) var(--s4); }
.sp-short h3 { margin: 0 0 var(--s1); font: 700 var(--t-xs)/1.3 var(--f-ui); letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
.sp-short ul { margin: 0; padding-left: 1.1em; display: grid; gap: 4px; } .sp-short li { line-height: 1.45; }
.sp-yr { display: grid; gap: var(--s2); }
.sp-yr p { margin: 0; padding: 6px 10px; border-left: 3px solid var(--line); border-radius: 0 var(--r-m) var(--r-m) 0; display: grid; gap: 2px; }
.sp-yr p.ok { border-left-color: var(--g); background: var(--g-soft); } .sp-yr p.seen { border-left-color: var(--y); background: var(--y-soft); }
.sp-yr .el { font-size: var(--t-m); } .sp-yr small { color: var(--muted); }
.shp-ch { display: grid; gap: var(--s2); margin-bottom: var(--s4); } .shp-ch h2 { margin: var(--s2) 0 0; font: 700 var(--t-xl)/1.2 var(--f-ui); text-transform: none; letter-spacing: 0; color: var(--ink); }
.shp-ch .sp-short { border: 0; border-left: 3px solid var(--accent); } .shp-h { margin: var(--s2) 0 0; font: 600 var(--t-s)/1.3 var(--f-ui); color: var(--muted); }
.shp-ch .sk-sc { overflow-x: auto; }
@media print { .shp-ch { break-inside: avoid; } .shp-ch h2 { break-after: avoid; } }
`;
  if (typeof document !== 'undefined' && !document.getElementById('spk-css')) { const st = document.createElement('style'); st.id = 'spk-css'; st.textContent = CSS; document.head.appendChild(st); }
  return { kit, shortHtml, yoursHtml, shpHtml, SUM, SPK: null, esc, gk, hl };
})();
if (typeof window !== 'undefined') window.Sprav = Sprav;
if (typeof module !== 'undefined') module.exports = Sprav;
