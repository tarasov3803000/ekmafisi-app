/* Экмафиси — «Неправильные глаголы» греческого (1.01.2027, docs/glagoly.md «Греческие»): 60 частых, 10 уровней по 6.
   Формы и фразы — app/el-glagoly-d.js, его пишет tools/glagoly_el.py из таблиц Викисловаря. Учим то, чего не угадать: прошедшее
   (είδα), форму после να и θα (δω), у части — повелительное (δες) и имперфект (έλεγα). Здесь — что озвучить и сверка ответа;
   экран — app/el-ekran.js, голос — Athina заранее (tools/azure_el.py → app/el-zvuk.js). */
const ElGlagoly = (() => {
  const D = typeof module !== 'undefined' && typeof require === 'function' ? require('./el-glagoly-d.js') : window.EL_GL;
  const LIC = ['εγώ', 'εσύ', 'αυτός', 'εμείς', 'εσείς', 'αυτοί'], LRU = ['я', 'ты', 'он, она', 'мы', 'вы', 'они'];
  const fr = x => { if (!x) return null; const m = x[0].match(/^(.*)\*(.+)\*(.*)$/); return { el: m[1] + m[2] + m[3], a: m[1], f: m[2], b: m[3], ru: x[1] }; };
  const VERBS = D.map(v => ({ ...v, vid: v.vid || v.b, was: fr(v.fp), na: fr(v.fn), lica: v.l || [0, 1, 2, 3, 4, 5],
    tri: [v.b, v.p[0], v.d ? 'να ' + v.d[0] : '', v.i ? v.i[0] : ''].filter(Boolean).join(', '),
    shest: v.p.join(', '), shestd: v.d ? v.d.map(x => 'να ' + x).join(', ') : '' }));
  const BY = Object.fromEntries(VERBS.map(v => [v.b, v])), UR = Array.from({ length: VERBS.length / 6 }, (_, i) => VERBS.slice(i * 6, i * 6 + 6).map(v => v.b));
  const teksty = () => VERBS.flatMap(v => [v.tri, v.shest, v.shestd, v.m && v.m.join(', '), v.was && v.was.el, v.na && v.na.el]).filter(Boolean);
  /* что верно: вид карточки (p прошедшее, d после να/θα, i повелительное, m имперфект) и лицо; у повелительного лица два — «ты» и «вы» */
  const verno = (v, k, n) => [v[k][n], ...((v[k + 'a'] || [])[n] || [])];
  /* слово фразы → все принимаемые: лицо — то, чья это форма */
  const izFrazy = (v, k) => { const f = (k === 'p' ? v.was : v.na).f.toLowerCase(), n = v[k].findIndex((_, i) => verno(v, k, i).includes(f));
    return n < 0 ? [f] : [f, ...verno(v, k, n)]; };
  /* сверка: регистр и знаки не важны; να, θα и местоимение можно написать; ударение пропущено или не там — верно, с напоминанием */
  const norm = s => String(s || '').toLowerCase().normalize('NFC').replace(/[.,!?;:·"«»]/g, ' ').replace(/\s+/g, ' ').trim();
  const bez = s => s.normalize('NFD').replace(/\u0301/g, '').normalize('NFC').replace(/ς/g, 'σ');
  const SUB = /^(?:(?:εγώ|εγω|εσύ|εσυ|αυτός|αυτος|αυτή|αυτη|αυτό|αυτο|εμείς|εμεις|εσείς|εσεις|αυτοί|αυτοι|αυτές|αυτες|αυτά|αυτα) )?(?:(?:να|θα) )?/;
  function sverka(otvet, v) {  /* → 'g' верно, 'u' верно, но ударение, 'r' нет */
    const a = norm(otvet).replace(SUB, '');
    if (!a) return 'r';
    return v.includes(a) ? 'g' : v.some(x => bez(x) === bez(a)) ? 'u' : 'r';
  }
  return { VERBS, BY, UR, LIC, LRU, teksty, verno, izFrazy, sverka, norm };
})();
if (typeof window !== 'undefined') window.ElGlagoly = ElGlagoly;
if (typeof module !== 'undefined') module.exports = ElGlagoly;
