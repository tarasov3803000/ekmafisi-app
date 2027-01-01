/* Экмафиси — «Неправильные глаголы» итальянского, A1 (1.01.2027, docs/glagoly.md «Итальянские»): 30 самых частых, 5 уровней по 6.
   Не тройка форм, как у английского, а то, что нужно по-итальянски: шесть лиц настоящего и причастие со своим вспомогательным
   (ho fatto, sono andato / andata). Формы сверены с Викисловарём (docs/glagoly.md); фразы носителем не вычитаны.
   Строка: основа | перевод | вспомогательное | причастие | шесть лиц | фраза в настоящем | перевод | фраза в прошедшем | перевод;
   *…* — искомое. Голос — Azure Isabella заранее (tools/azure_it.py → app/it-zvuk.js). Экран — здесь же, состояние — ekmafisi.glagoly-it. */
const ItGlagoly = (() => {
  const T = `essere|быть|e|stato|sono sei è siamo siete sono|Noi *siamo* a Como.|Мы в Комо.|Ieri *sono stato* al mare.|Вчера я был на море.
avere|иметь; «у меня есть»|a|avuto|ho hai ha abbiamo avete hanno|Io *ho* una domanda.|У меня есть вопрос.|Loro *hanno avuto* una bella idea.|У них появилась хорошая мысль.
fare|делать|a|fatto|faccio fai fa facciamo fate fanno|Cosa *fai* stasera?|Что ты делаешь сегодня вечером?|Oggi noi *abbiamo fatto* un giro in centro.|Сегодня мы прогулялись по центру.
andare|идти, ехать|e|andato|vado vai va andiamo andate vanno|Loro *vanno* al mare in treno.|Они едут на море на поезде.|Maria *è andata* al forno.|Мария пошла в булочную.
stare|быть, находиться; чувствовать себя|e|stato|sto stai sta stiamo state stanno|Ciao Marco, come *stai*?|Привет, Марко, как ты?|Noi *siamo stati* a casa tutto il giorno.|Мы весь день были дома.
dare|давать|a|dato|do dai dà diamo date danno|Marco *dà* il pane ai gabbiani.|Марко даёт хлеб чайкам.|Io *ho dato* la chiave a Cecilia.|Я дал ключ Чечилии.
potere|мочь|a|potuto|posso puoi può possiamo potete possono|Scusi, *posso* entrare?|Извините, можно мне войти?|Io non *ho potuto* dormire.|Я не смог поспать.
volere|хотеть|a|voluto|voglio vuoi vuole vogliamo volete vogliono|Ragazzi, *volete* un gelato?|Ребята, хотите мороженого?|Lei *ha voluto* pagare il caffè.|Она захотела заплатить за кофе.
dovere|быть должным; «нужно»|a|dovuto|devo devi deve dobbiamo dovete devono|Io *devo* comprare il pane.|Мне нужно купить хлеб.|Noi *abbiamo dovuto* aspettare molto.|Нам пришлось долго ждать.
sapere|знать; уметь|a|saputo|so sai sa sappiamo sapete sanno|Loro *sanno* nuotare bene.|Они хорошо умеют плавать.|Io *ho saputo* la notizia ieri.|Я узнал новость вчера.
dire|говорить, сказать|a|detto|dico dici dice diciamo dite dicono|Che cosa *dice* Marco?|Что говорит Марко?|Loro *hanno detto* di no.|Они сказали «нет».
venire|приходить, приезжать|e|venuto|vengo vieni viene veniamo venite vengono|Anna, *vieni* al mare con noi?|Анна, поедешь с нами на море?|Giulia *è venuta* in macchina.|Джулия приехала на машине.
vedere|видеть|a|visto|vedo vedi vede vediamo vedete vedono|Da qui noi *vediamo* il lago.|Отсюда мы видим озеро.|Ragazzi, *avete visto* George?|Ребята, вы видели Джорджа?
prendere|брать|a|preso|prendo prendi prende prendiamo prendete prendono|Io *prendo* un caffè.|Я возьму кофе.|Loro *hanno preso* la funicolare.|Они поехали на фуникулёре.
mettere|класть; надевать|a|messo|metto metti mette mettiamo mettete mettono|Anna *mette* il pane sul tavolo.|Анна кладёт хлеб на стол.|Dove *hai messo* le chiavi?|Куда ты положил ключи?
uscire|выходить|e|uscito|esco esci esce usciamo uscite escono|Io *esco* di casa alle otto.|Я выхожу из дома в восемь.|Sara *è uscita* con il cane.|Сара вышла с собакой.
bere|пить|a|bevuto|bevo bevi beve beviamo bevete bevono|La mattina noi *beviamo* il caffè.|По утрам мы пьём кофе.|Io *ho bevuto* un bicchiere d’acqua.|Я выпил стакан воды.
leggere|читать|a|letto|leggo leggi legge leggiamo leggete leggono|I ragazzi *leggono* in spiaggia.|Ребята читают на пляже.|Noi *abbiamo letto* il menù.|Мы прочитали меню.
scrivere|писать|a|scritto|scrivo scrivi scrive scriviamo scrivete scrivono|Anna *scrive* un messaggio.|Анна пишет сообщение.|Io *ho scritto* a mia madre.|Я написал маме.
aprire|открывать|a|aperto|apro apri apre apriamo aprite aprono|Il forno *apre* alle sette.|Булочная открывается в семь.|Anna *ha aperto* la finestra.|Анна открыла окно.
chiudere|закрывать|a|chiuso|chiudo chiudi chiude chiudiamo chiudete chiudono|I negozi *chiudono* alle otto.|Магазины закрываются в восемь.|Io *ho chiuso* la porta.|Я закрыл дверь.
chiedere|спрашивать; просить|a|chiesto|chiedo chiedi chiede chiediamo chiedete chiedono|Noi *chiediamo* il conto.|Мы просим счёт.|Marco *ha chiesto* un’informazione.|Марко спросил кое-что.
rispondere|отвечать|a|risposto|rispondo rispondi risponde rispondiamo rispondete rispondono|Perché non *rispondi*?|Почему ты не отвечаешь?|Anna *ha risposto* subito.|Анна сразу ответила.
perdere|терять; опаздывать на|a|perso|perdo perdi perde perdiamo perdete perdono|Io *perdo* sempre le chiavi.|Я вечно теряю ключи.|Noi *abbiamo perso* il treno.|Мы опоздали на поезд.
rimanere|оставаться|e|rimasto|rimango rimani rimane rimaniamo rimanete rimangono|Oggi io *rimango* a casa.|Сегодня я остаюсь дома.|Maria *è rimasta* in spiaggia.|Мария осталась на пляже.
tenere|держать|a|tenuto|tengo tieni tiene teniamo tenete tengono|La bambina *tiene* il gelato in mano.|Девочка держит мороженое в руке.|Io *ho tenuto* la porta aperta.|Я придержал дверь.
scegliere|выбирать|a|scelto|scelgo scegli sceglie scegliamo scegliete scelgono|Io *scelgo* la pizza.|Я выбираю пиццу.|Loro *hanno scelto* un tavolo al sole.|Они выбрали столик на солнце.
salire|подниматься; садиться (в поезд)|e|salito|salgo sali sale saliamo salite salgono|Loro *salgono* sul treno.|Они садятся в поезд.|Maria *è salita* in montagna.|Мария поднялась в горы.
vivere|жить|a|vissuto|vivo vivi vive viviamo vivete vivono|I miei amici *vivono* in campagna.|Мои друзья живут за городом.|Io *ho vissuto* a Milano.|Я жил в Милане.
piacere|нравиться|e|piaciuto|piaccio piaci piace piacciamo piacete piacciono|Mi *piacciono* i gabbiani.|Мне нравятся чайки.|Mi *è piaciuta* la pizza.|Мне понравилась пицца.`;
  const AV = ['ho', 'hai', 'ha', 'abbiamo', 'avete', 'hanno'], ES = ['sono', 'sei', 'è', 'siamo', 'siete', 'sono'];
  const LIC = ['io', 'tu', 'lui, lei', 'noi', 'voi', 'loro'], LRU = ['я', 'ты', 'он, она', 'мы', 'вы', 'они'];
  const fr = (s, ru) => { const m = s.match(/^(.*)\*(.+)\*(.*)$/); return { it: m[1] + m[2] + m[3], a: m[1], f: m[2], b: m[3], ru }; };
  const VERBS = T.split('\n').map(s => { const [b, ru, x, pp, p, e, er, q, qr] = s.split('|');
    return { b, ru, e: x === 'e', pp, p: p.split(' '), now: fr(e, er), was: fr(q, qr), pp1: x === 'e' ? `sono ${pp}, sono ${pp.slice(0, -1)}a` : `ho ${pp}`,
      lica: b === 'piacere' ? [2, 5] : [0, 1, 2, 3, 4, 5] }; });
  const BY = Object.fromEntries(VERBS.map(v => [v.b, v])), UR = [0, 1, 2, 3, 4].map(i => VERBS.slice(i * 6, i * 6 + 6).map(v => v.b));
  /* что озвучить: шесть лиц подряд, прошедшее, обе фразы */
  const teksty = () => VERBS.flatMap(v => [v.p.join(', '), v.pp1, v.now.it, v.was.it]);
  /* сверка: регистр, знаки, апострофы — не важны; подлежащее (io, noi…) можно написать; пропущенное ударение (e вместо è, puo) — верно,
     с напоминанием. Во фразе в прошедшем род — по фразе; у «я» и «ты» без имени — оба рода */
  const norm = s => String(s || '').toLowerCase().replace(/[’‘`´]/g, "'").replace(/[.,!?;:"«»]/g, ' ').replace(/\s+/g, ' ').trim();
  const bez = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/'/g, '');
  const SUB = /^(io|tu|lui|lei|noi|voi|loro|mi|non) /;
  function sverka(otvet, verno) {  /* → 'g' верно, 'u' верно без ударения, 'r' нет */
    const a = norm(otvet), A = [a, a.replace(SUB, '')];
    if (verno.some(v => A.includes(norm(v)))) return 'g';
    return verno.some(v => A.some(x => bez(x) === bez(norm(v)))) ? 'u' : 'r';
  }
  const rod = v => { const w = v.was; if (!v.e || !/^(sono|sei|siamo|siete) /.test(w.f)) return [w.f];
    const s = w.f.slice(0, -1), mn = /^(siamo|siete)/.test(w.f); return mn ? [s + 'i', s + 'e'] : [s + 'o', s + 'a']; };
  return { VERBS, BY, UR, LIC, LRU, AV, ES, teksty, sverka, rod, norm };
})();
if (typeof window !== 'undefined') window.ItGlagoly = ItGlagoly;
if (typeof module !== 'undefined') module.exports = ItGlagoly;
