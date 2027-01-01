/* Экмафиси — «Справочник» итальянского, уровень A1 (1.01.2027, Ваше слово «справочник запускай в работу»): 8 глав, тем же экраном и
   скелетом, что у греческого и английского (Коротко → Схема → примеры → «Ловушки для русского» → «Скажите по-итальянски»).
   Адреса #sprav/it-art, it-num, it-agg, it-prep, it-pres, it-fr, it-pp, it-imp. Примеры — по возможности из блоков («Комо», «Булочная»,
   «День на острове»). Формы глаголов сверены с таблицами Викисловаря, правила — с Викиучебником и Википедией (docs/spravochnik.md,
   «Итальянский»); носителем не вычитано. Текст пишется один раз — ИИ на лету не пишет. Вёрстка — Sprav.kit('it').
   Голос примеров — заранее озвученное Azure (app/it-zvuk.js, tools/azure_it.py), нет записи — голос телефона. */
const ItSprav = (() => {
  const { ex, ul, sec, p, link, conj, tbl, quiz, lead, src } = Sprav.kit('it');
  const S = 'Формы сверены с Викисловарём, правила — с итальянскими статьями Википедии и Викиучебником; носителем не вычитано.';

  /* 1 — артикли */
  function artHtml() {
    let h = lead('Артикль стоит почти при каждом существительном. Он показывает род и число, а форма зависит ещё и от *первых звуков следующего слова*.');
    h += sec('Схема', tbl(['перед чем', 'этот, известный', 'мн. ч.', 'один, какой-то'], [
      ['м. р., обычный согласный', '*il* lago', '*i* laghi', '*un* lago'],
      ['м. р., s + согласный, z, gn, ps, x, y', '*lo* zaino', '*gli* zaini', '*uno* zaino'],
      ['м. р., гласный', '*l’*amico', '*gli* amici', '*un* amico'],
      ['ж. р., согласный', '*la* casa', '*le* case', '*una* casa'],
      ['ж. р., гласный', '*l’*isola', '*le* isole', '*un’*isola'],
    ]) + p('Апостроф у *un* — только в женском роде: un’amica (подруга), но un amico (друг).'));
    h += sec('il, lo, la, l’ — то, о чём оба знают', ex([
      ['*Il* lago di Como è molto bello.', 'Озеро Комо очень красивое.'],
      ['Adesso suono *il* campanello.', 'Сейчас я позвоню в дверь.'],
      ['Qui abbiamo *la* chiave.', 'Вот у нас ключ.'],
      ['Mi piace *la* natura.', 'Мне нравится природа.', 'общее — тоже с артиклем'],
      ['Dove sono *gli* zaini?', 'Где рюкзаки?'],
    ]));
    h += sec('un, uno, una, un’ — один из многих', ex([
      ['Facciamo *un* giro.', 'Давай прогуляемся.'],
      ['Ho *una* domanda.', 'У меня есть вопрос.'],
      ['È *un’*isola spagnola.', 'Это испанский остров.'],
      ['Compro *uno* zaino.', 'Я покупаю рюкзак.'],
    ]));
    h += sec('Немного: del, della', ex([
      ['Prendo *del* pane.', 'Я возьму хлеба.', 'di + il: сколько-то'],
      ['Vorrei *dell’*acqua.', 'Я бы хотел воды.'],
      ['Devo comprare *un po’ di* pane.', 'Мне нужно купить немного хлеба.', 'то же самое, разговорно'],
    ]));
    h += sec('Ловушки для русского', ul([
      'Смотрите на слово *сразу после* артикля: *lo* zaino, но *il* nuovo zaino; *l’*amico, но *il* mio amico.',
      'С днями недели артикль значит «по»: *il* sabato — по субботам; sabato — в эту субботу.',
      'Родня в единственном числе с «мой» — без артикля: *mia* madre, *mio* fratello. Остальное — с ним: *la mia* macchina.',
      'Профессия после *sono* — без артикля: Sono medico. Либо faccio *il* medico.',
    ]));
    h += quiz([
      ['Дом и озеро', 'La casa e il lago'],
      ['Друг и подруга (какие-то)', 'Un amico e un’amica'],
      ['Рюкзаки', 'Gli zaini'],
      ['У меня есть вопрос.', 'Ho una domanda.'],
      ['Мне нравится море.', 'Mi piace il mare.'],
      ['Это красивый остров.', 'È una bella isola.', 'перед bella — согласный, поэтому una'],
    ]) + src(S);
    return h;
  }

  /* 2 — род и множественное число */
  function numHtml() {
    let h = lead('Родов два: мужской и женский. Множественное число — это смена последней гласной, а не прибавка в конце.');
    h += sec('Схема', tbl(['род', 'ед. ч.', 'мн. ч.'], [
      ['м. р. на *-o*', 'il passo', 'i pass*i*'],
      ['ж. р. на *-a*', 'la cosa', 'le cos*e*'],
      ['оба рода на *-e*', 'il mese, la chiave', 'i mes*i*, le chiav*i*'],
      ['на ударную гласную и на согласный', 'la città, il bar', 'le città, i bar'],
    ]) + p('Слово на -e может быть любого рода: il pane (м. р.), la stazione (ж. р.). Слова на *-zione* и *-tà* — женские.'));
    h += sec('Примеры', ex([
      ['Ci sono i gabbian*i*.', 'Тут чайки.', 'gabbiano'],
      ['È una delle nostre cos*e* preferite.', 'Это одна из наших любимых вещей.', 'cosa'],
      ['Mi metto le scarp*e* e le calz*e*.', 'Я надеваю кроссовки и носки.'],
      ['Due *caffè*, per favore.', 'Два кофе, пожалуйста.', 'не меняется'],
    ]));
    h += sec('Буквы c и g', tbl(['что происходит', 'ед. ч.', 'мн. ч.'], [
      ['*-ca, -ga*: звук прежний, пишется h', 'amica', 'ami*che*'],
      ['*-go*: обычно с h', 'lago', 'la*ghi*'],
      ['*-co*: бывает и так, и так', 'parco, amico', 'par*chi*, ami*ci*'],
      ['*-io* без ударения на i', 'figlio', 'figl*i*'],
    ]));
    h += sec('Запомнить', tbl(['слово', 'ед. ч.', 'мн. ч.'], [
      ['палец', 'il dito', 'le dita'],
      ['яйцо', 'l’uovo', 'le uova'],
      ['человек, мужчина', 'l’uomo', 'gli uomini'],
      ['рука', 'la mano', 'le mani'],
      ['проблема', 'il problema', 'i problemi'],
    ]));
    h += sec('Ловушки для русского', ul([
      'Род часто не совпадает с русским: *il* mare — море, *la* macchina — машина, *il* sole — солнце, *la* domanda — вопрос.',
      '*La* mano — женский род, хотя на -o; *il* problema — мужской, хотя на -a.',
      '*La* foto, *la* moto, *l’*auto — женские (сокращения), мн. ч. не меняется: le foto.',
      '*La gente* — люди, но глагол в единственном числе: la gente *è* simpatica.',
    ]));
    h += quiz([
      ['две чайки', 'due gabbiani'],
      ['ключи', 'le chiavi'],
      ['два города', 'due città'],
      ['подруги', 'le amiche'],
      ['пальцы', 'le dita'],
      ['озёра', 'i laghi'],
    ]) + src(S);
    return h;
  }

  /* 3 — прилагательные и притяжательные */
  function aggHtml() {
    let h = lead('Прилагательное меняется вместе с существительным, как в русском. Стоит оно чаще *после* него.');
    h += sec('Схема', tbl(['', 'ед. ч.', 'мн. ч.'], [
      ['м. р. на *-o*', 'car*o*', 'car*i*'],
      ['ж. р. на *-a*', 'car*a*', 'car*e*'],
      ['оба рода на *-e*', 'important*e*', 'important*i*'],
    ]));
    h += sec('Примеры', ex([
      ['C’è una fila molto *lunga*.', 'Там очень длинная очередь.', 'fila — ж. р.'],
      ['Questa panchina è *perfetta*.', 'Эта скамейка идеальна.'],
      ['I grissini sono ancora *caldi*.', 'Гриссини ещё тёплые.'],
      ['È una cosa molto *importante*.', 'Это очень важная вещь.'],
    ]));
    h += sec('Что ставят впереди', p('Короткие частые слова обычно стоят перед существительным: *bello, buono, brutto, grande, piccolo, nuovo, vecchio*.')
      + ex([
        ['È una *bella* idea.', 'Это хорошая мысль.'],
        ['un *bel* posto, un *bell’*albero, una *bella* casa', 'красивое место, красивое дерево, красивый дом', 'bello перед существительным меняется, как артикль'],
        ['una *buona* pizza, un *buon* caffè', 'вкусная пицца, вкусный кофе'],
      ]));
    h += sec('Мой, твой, наш', tbl(['чей', 'м. р.', 'ж. р.', 'м. р. мн.', 'ж. р. мн.'], [
      ['мой', 'il mio', 'la mia', 'i miei', 'le mie'],
      ['твой', 'il tuo', 'la tua', 'i tuoi', 'le tue'],
      ['его, её, Ваш', 'il suo', 'la sua', 'i suoi', 'le sue'],
      ['наш', 'il nostro', 'la nostra', 'i nostri', 'le nostre'],
      ['ваш', 'il vostro', 'la vostra', 'i vostri', 'le vostre'],
      ['их', 'il loro', 'la loro', 'i loro', 'le loro'],
    ]) + ex([
      ['Vado a cercare *la mia* macchina.', 'Иду искать свою машину.'],
      ['*Mia* sorella abita a Roma.', 'Моя сестра живёт в Риме.', 'родня в ед. ч. — без артикля'],
      ['*I miei* amici sono qui.', 'Мои друзья здесь.'],
    ]));
    h += sec('Ловушки для русского', ul([
      '*Suo, sua* — по роду вещи, а не хозяина: *la sua* macchina — и его, и её машина.',
      '*Loro* не меняется и артикль сохраняет даже с роднёй: *la loro* madre.',
      '*Molto* «очень» не меняется: molto lunga. *Molto* «много» меняется: molt*a* fame, molt*e* cose.',
      'Цвета *blu, rosa, viola* не меняются: le scarpe blu.',
    ]));
    h += quiz([
      ['Длинная очередь', 'Una fila lunga'],
      ['Мои друзья', 'I miei amici'],
      ['Моя мать', 'Mia madre', 'о маме ласково: la mia mamma'],
      ['Его машина', 'La sua macchina'],
      ['Скамейки красивые.', 'Le panchine sono belle.'],
      ['Это хорошая мысль.', 'È una bella idea.'],
    ]) + src(S);
    return h;
  }

  /* 4 — предлоги */
  function prepHtml() {
    let h = lead('Пять предлогов сливаются с артиклем в одно слово: *a, da, di, in, su*. Остальные (*per, tra*) пишутся отдельно, *con* — тоже почти всегда.');
    h += sec('Схема', tbl(['', 'il', 'lo', 'l’', 'la', 'i', 'gli', 'le'], [
      ['a', 'al', 'allo', 'all’', 'alla', 'ai', 'agli', 'alle'],
      ['da', 'dal', 'dallo', 'dall’', 'dalla', 'dai', 'dagli', 'dalle'],
      ['di', 'del', 'dello', 'dell’', 'della', 'dei', 'degli', 'delle'],
      ['in', 'nel', 'nello', 'nell’', 'nella', 'nei', 'negli', 'nelle'],
      ['su', 'sul', 'sullo', 'sull’', 'sulla', 'sui', 'sugli', 'sulle'],
    ]));
    h += sec('Что значат', tbl(['предлог', 'значение', 'пример'], [
      ['a', 'в, на (точка); кому; во сколько', 'a Como, alle otto'],
      ['in', 'в, внутри; на транспорте', 'in Italia, in macchina'],
      ['di', 'чей, из чего, какой', 'la casa di Cecilia'],
      ['da', 'от, из; у кого; с какого времени', 'dal forno, da Marco'],
      ['su', 'на, о', 'sul lago'],
      ['con', 'с (вместе)', 'con noi'],
      ['per', 'для, чтобы, через', 'per te'],
      ['tra, fra', 'между; через (о времени)', 'tra le dita, tra un’ora'],
    ]));
    h += sec('Куда и где: a или in', p('Итальянцу всё равно, «где» или «куда»: sono *a* Roma и vado *a* Roma. Выбор зависит от места.') + tbl(['a', 'in'], [
      ['город: *a* Como', 'страна, область: *in* Italia'],
      ['*a* casa, *a* scuola, *a* letto', '*in* centro, *in* ufficio, *in* campagna'],
      ['*al* mare, *al* bar, *al* ristorante', '*in* montagna, *in* spiaggia, *in* piscina'],
      ['*al* forno, *al* supermercato, *al* cinema', '*in* banca, *in* farmacia, *in* pizzeria'],
      ['*a* piedi', '*in* macchina, *in* treno, *in* autobus'],
    ]) + ex([
      ['Siamo *a* Como.', 'Мы в Комо.'],
      ['Andiamo *al* forno.', 'Идём в булочную.'],
      ['Ti piace vivere *in* campagna?', 'Тебе нравится жить за городом?'],
      ['Oggi volevo andare *in* spiaggia.', 'Сегодня я хотел пойти на пляж.'],
      ['Vado *da* Marco.', 'Я иду к Марко.', 'к человеку — da'],
    ]));
    h += sec('Слитные формы в деле', ex([
      ['Passeggiamo *sul* lungolago.', 'Гуляем по набережной.', 'su + il'],
      ['Siamo *nell’*ufficio.', 'Мы в офисе.', 'in + l’'],
      ['I grissini sono appena usciti *dal* forno.', 'Гриссини только что из печи.', 'da + il'],
      ['la stazione *della* funicolare', 'станция фуникулёра', 'di + la'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ in Roma → *a Roma*. Город — всегда a.',
      '«Мне нужно *в* торговый центр» — devo andare *in un* centro commerciale: с un не сливается.',
      'Время — с артиклем: *alle* otto (в восемь), но *all’*una (в час), *a* mezzogiorno (в полдень).',
      '✗ il libro Marco → *il libro di Marco*: принадлежность только через di.',
    ]));
    h += quiz([
      ['Мы в Риме.', 'Siamo a Roma.'],
      ['Я живу в Италии.', 'Vivo in Italia.'],
      ['Идём в бар.', 'Andiamo al bar.'],
      ['Ключ в машине.', 'La chiave è nella macchina.', 'можно и in macchina'],
      ['В восемь часов', 'Alle otto'],
      ['Я иду к врачу.', 'Vado dal medico.'],
    ]) + src(S);
    return h;
  }

  /* 5 — настоящее время */
  const P6 = [['io', 'я'], ['tu', 'ты'], ['lui / lei', 'он, она, Вы'], ['noi', 'мы'], ['voi', 'вы'], ['loro', 'они']];
  function presHtml() {
    let h = lead('Окончание само показывает лицо, поэтому *io, tu, noi* обычно не говорят: *parlo* — «я говорю».');
    h += sec('Схема', conj([
      ['parlare', ['parl|o', 'parl|i', 'parl|a', 'parl|iamo', 'parl|ate', 'parl|ano']],
      ['prendere', ['prend|o', 'prend|i', 'prend|e', 'prend|iamo', 'prend|ete', 'prend|ono']],
    ], P6) + conj([
      ['aprire', ['apr|o', 'apr|i', 'apr|e', 'apr|iamo', 'apr|ite', 'apr|ono']],
      ['finire', ['fin|isco', 'fin|isci', 'fin|isce', 'fin|iamo', 'fin|ite', 'fin|iscono']],
    ], P6) + p('У многих глаголов на -ire перед окончанием встаёт *-isc-*: finire, capire, preferire, pulire. Его нет у noi и voi. Без него: aprire, dormire, partire, sentire.'));
    h += sec('Примеры', ex([
      ['*Parliamo* sempre lentamente.', 'Мы всегда говорим медленно.'],
      ['*Prendo* un pezzo di pizza.', 'Я возьму кусок пиццы.'],
      ['*Abbasso* il finestrino.', 'Я опускаю окно.'],
      ['Non *capisco*.', 'Я не понимаю.'],
    ]));
    h += sec('Самые нужные неправильные', conj([
      ['essere', ['sono', 'sei', 'è', 'siamo', 'siete', 'sono']],
      ['avere', ['ho', 'hai', 'ha', 'abbiamo', 'avete', 'hanno']],
      ['andare', ['vado', 'vai', 'va', 'andiamo', 'andate', 'vanno']],
      ['fare', ['faccio', 'fai', 'fa', 'facciamo', 'fate', 'fanno']],
    ], P6) + conj([
      ['potere', ['posso', 'puoi', 'può', 'possiamo', 'potete', 'possono']],
      ['volere', ['voglio', 'vuoi', 'vuole', 'vogliamo', 'volete', 'vogliono']],
      ['dovere', ['devo', 'devi', 'deve', 'dobbiamo', 'dovete', 'devono']],
      ['stare', ['sto', 'stai', 'sta', 'stiamo', 'state', 'stanno']],
    ], P6) + ex([
      ['*Devo* andare al forno.', 'Мне нужно в булочную.', 'после potere, volere, dovere — инфинитив'],
      ['*Ho* fame.', 'Я хочу есть.', 'буквально «имею голод»'],
    ]));
    h += sec('Возвратные: mi, ti, si', conj([
      ['alzarsi', ['mi alz|o', 'ti alz|i', 'si alz|a', 'ci alz|iamo', 'vi alz|ate', 'si alz|ano']],
    ], P6) + ex([
      ['*Mi metto* la maglietta.', 'Я надеваю футболку.', 'mettersi'],
      ['Come *si chiamano* queste?', 'Как они называются?', 'chiamarsi'],
      ['Non *mi ricordo*.', 'Я не помню.', 'ricordarsi'],
    ]));
    h += sec('Прямо сейчас: sto + -ando, -endo', ex([
      ['*Sto andando* a prendere una macchina.', 'Я сейчас иду за машиной.'],
      ['*Sto aspettando*.', 'Я жду.'],
    ]) + p('-are → *-ando*, -ere и -ire → *-endo*. Обычное настоящее тоже годится: Aspetto — «жду».'));
    h += sec('Ловушки для русского', ul([
      '«Я врач» — глагол обязателен: *sono* medico.',
      'Вежливое «Вы» — *Lei* и форма «он, она»: *Vuole* una borsina? Несколько человек — *voi*.',
      'В форме «они» ударение на корне, не на окончании: *pàrlano, prèndono*.',
      '*-care, -gare* перед i получают h: cerco — cer*chi*, pago — pa*ghi*.',
    ]));
    h += quiz([
      ['Мы говорим медленно.', 'Parliamo lentamente.'],
      ['Я не понимаю.', 'Non capisco.'],
      ['Они идут домой.', 'Vanno a casa.'],
      ['Ты можешь взять машину.', 'Puoi prendere la macchina.'],
      ['Я хочу есть.', 'Ho fame.'],
      ['Как тебя зовут?', 'Come ti chiami?'],
      ['Они берут кофе.', 'Prendono un caffè.'],
    ]) + src(S);
    return h;
  }

  /* 6 — простые фразы: c'è, mi piace, не, вопрос */
  function frHtml() {
    let h = lead('Четыре конструкции, без которых не обойтись: «есть, имеется», «мне нравится», «не» и вопрос.');
    h += sec('Схема', tbl(['что сказать', 'одно', 'несколько'], [
      ['есть, имеется', '*c’è* un bar', '*ci sono* due bar'],
      ['нет, не имеется', '*non c’è* la fila', '*non ci sono* nuvole'],
      ['мне нравится', '*mi piace* il verde', '*mi piacciono* i gabbiani'],
    ]));
    h += sec('C’è, ci sono', ex([
      ['Oggi *non c’è* la fila.', 'Сегодня нет очереди.'],
      ['*Ci sono* i gabbiani.', 'Тут чайки.'],
      ['*C’è* un supermercato qui vicino?', 'Здесь рядом есть супермаркет?'],
    ]) + p('*È* — «это, он есть»: È un bar. *C’è* — «там есть»: C’è un bar.'));
    h += sec('Mi piace, mi piacciono', p('Глагол согласуется с тем, *что* нравится, а не с «мне».') + ex([
      ['*Mi piace* stare qui.', 'Мне нравится здесь быть.', 'с глаголом — всегда piace'],
      ['Ti *piacciono* i grissini?', 'Тебе нравятся гриссини?'],
      ['A Brody *piace* molto nuotare.', 'Броди очень любит плавать.'],
      ['*Non mi manca* la città.', 'Я не скучаю по городу.', 'mancare — так же: «мне не хватает»'],
    ]) + tbl(['кому', '', 'кому', ''], [
      ['мне', 'mi', 'нам', 'ci'], ['тебе', 'ti', 'вам', 'vi'], ['ему', 'gli', 'им', 'gli'], ['ей, Вам', 'le', 'Марко', 'a Marco'],
    ]));
    h += sec('Не', p('*Non* ставится прямо перед глаголом. Отрицание двойное, как в русском.') + ex([
      ['*Non* so.', 'Я не знаю.'],
      ['*Non* vedo *niente*.', 'Я ничего не вижу.'],
      ['*Non* c’è *nessuno*.', 'Никого нет.'],
      ['*Non* mangio *mai* la pizza.', 'Я никогда не ем пиццу.'],
    ]));
    h += sec('Вопрос', p('Порядок слов тот же — меняется только голос. С вопросительным словом оно стоит первым.') + tbl(['слово', 'значит', 'пример'], [
      ['chi', 'кто', 'Chi è?'],
      ['che, cosa, che cosa', 'что', 'Cosa vuoi assaggiare?'],
      ['dove', 'где, куда', 'Dov’è George?'],
      ['quando', 'когда', 'Quando arrivi?'],
      ['come', 'как', 'Come ti chiami?'],
      ['perché', 'почему; потому что', 'Perché no?'],
      ['quanto', 'сколько', 'Quanto costa?'],
      ['quale', 'какой, который', 'Quale vuoi?'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ A me piace i gabbiani → *Mi piacciono i gabbiani*.',
      '«У меня есть» — не c’è, а *ho*: Ho una domanda.',
      'Если *niente, nessuno, mai* стоят первыми, non не нужно: *Nessuno* parla.',
      '*Gli piace* — ему, *le piace* — ей.',
    ]));
    h += quiz([
      ['Здесь есть бар?', 'C’è un bar qui?'],
      ['Очереди нет.', 'Non c’è la fila.'],
      ['Мне нравятся чайки.', 'Mi piacciono i gabbiani.'],
      ['Мне нравится плавать.', 'Mi piace nuotare.'],
      ['Я ничего не знаю.', 'Non so niente.'],
      ['Сколько это стоит?', 'Quanto costa?'],
      ['У меня есть вопрос.', 'Ho una domanda.'],
    ]) + src(S);
    return h;
  }

  /* 7 — passato prossimo */
  function ppHtml() {
    let h = lead('Главное прошедшее время в разговоре: «сделал, пришёл, видел». Состоит из двух слов: *avere* или *essere* и причастие.');
    h += sec('Схема', conj([
      ['с avere', ['ho parlat|o', 'hai parlat|o', 'ha parlat|o', 'abbiamo parlat|o', 'avete parlat|o', 'hanno parlat|o']],
      ['с essere', ['sono andat|o / sono andat|a', 'sei andat|o / sei andat|a', 'è andat|o / è andat|a', 'siamo andat|i / siamo andat|e', 'siete andat|i / siete andat|e', 'sono andat|i / sono andat|e']],
    ], P6));
    h += sec('Причастие', tbl(['глагол', 'причастие', 'пример'], [
      ['*-are*', '-ato', 'comprare → comprato'],
      ['*-ere*', '-uto', 'avere → avuto'],
      ['*-ire*', '-ito', 'finire → finito'],
    ]) + p('Частые неправильные: fare → *fatto*, vedere → *visto*, prendere → *preso*, mettere → *messo*, dire → *detto*, decidere → *deciso*, essere → *stato*, venire → *venuto*, aprire → *aperto*, chiudere → *chiuso*.'));
    h += sec('Avere — у большинства', ex([
      ['*Ho parcheggiato* la macchina.', 'Я припарковал машину.'],
      ['*Avete visto* George?', 'Вы видели Джорджа?'],
      ['*Ho pranzato* a casa.', 'Я пообедал дома.'],
      ['Assaggiamo quello che *abbiamo comprato*.', 'Попробуем то, что мы купили.'],
    ]));
    h += sec('Essere — движение, перемена, возвратные', p('andare, venire, arrivare, partire, tornare, entrare, uscire, salire, scendere, restare, nascere, morire, diventare, essere, stare, piacere — и все на *-si*.') + ex([
      ['*Siamo* quasi *arrivati*.', 'Мы почти пришли.'],
      ['*Sono* finalmente *tornato* a casa.', 'Я наконец вернулся домой.', 'говорит мужчина'],
      ['*Sono tornata* a casa.', 'Я вернулась домой.', 'говорит женщина'],
      ['I grissini *sono* appena *usciti* dal forno.', 'Гриссини только что из печи.'],
      ['*Mi sono alzata* presto.', 'Я рано встала.'],
    ]));
    h += sec('Согласование', ul([
      'С *essere* причастие меняется, как прилагательное: lui è andat*o*, lei è andat*a*, loro sono andat*i*, le ragazze sono andat*e*.',
      'С *avere* — не меняется: Maria ha comprat*o* il pane.',
      'Исключение: перед avere стоит *lo, la, li, le* — тогда согласуется: la macchina… dove l’ho mess*a*.',
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ Ho andato → *Sono andato*.',
      '«Я был» — *sono stato*, «я была» — *sono stata*.',
      '*Non* — перед первым словом: *non* ho visto. *Già, appena, ancora, mai* — между: non ho *mai* visto.',
      'Много ходить и плавать — с avere: ho camminato, ho nuotato.',
    ]) + link('it-imp', 'А «делал, бывало» — imperfetto'));
    h += quiz([
      ['Я купил хлеб.', 'Ho comprato il pane.'],
      ['Она пошла домой.', 'È andata a casa.'],
      ['Мы видели озеро.', 'Abbiamo visto il lago.'],
      ['Они приехали (мужчины).', 'Sono arrivati.'],
      ['Что ты сделал?', 'Che cosa hai fatto?'],
      ['Я был в Риме.', 'Sono stato a Roma.', 'женщина: sono stata'],
      ['Я никогда не видел чаек.', 'Non ho mai visto i gabbiani.'],
    ]) + src(S);
    return h;
  }

  /* 8 — imperfetto и будущее: только узнать */
  function impHtml() {
    let h = lead('Эти два времени на A1 достаточно *узнавать* в тексте. Говорить можно и без них: прошлое — passato prossimo, будущее — настоящим временем.');
    h += sec('Схема', conj([
      ['imperfetto: parlare', ['parla|vo', 'parla|vi', 'parla|va', 'parla|vamo', 'parla|vate', 'parla|vano']],
      ['imperfetto: essere', ['ero', 'eri', 'era', 'eravamo', 'eravate', 'erano']],
    ], P6) + conj([
      ['futuro: parlare', ['parle|rò', 'parle|rai', 'parle|rà', 'parle|remo', 'parle|rete', 'parle|ranno']],
      ['futuro: essere', ['sarò', 'sarai', 'sarà', 'saremo', 'sarete', 'saranno']],
    ], P6));
    h += sec('Imperfetto: примета — звук v', p('Фон, привычка, описание: «делал, бывало, было».') + ex([
      ['Prima *abitavo* in città.', 'Раньше я жила в городе.'],
      ['Oggi *volevo* andare in spiaggia.', 'Сегодня я хотел пойти на пляж.'],
      ['*Era* una bella giornata.', 'Был прекрасный день.'],
      ['*C’era* molta gente.', 'Было много народу.'],
    ]));
    h += sec('Futuro: примета — r и ударный конец', ex([
      ['Credo che *andrò* a mangiare qualcosa.', 'Думаю, пойду чего-нибудь поем.', 'andare → andrò'],
      ['Non so se lo *farò*.', 'Не знаю, сделаю ли я это.', 'fare → farò'],
      ['Domani *vado* al mare.', 'Завтра я еду на море.', 'настоящее вместо будущего — обычно'],
    ]));
    h += sec('Вежливое «хотел бы»', p('*Vorrei* — «я хотел бы». Это уже третье наклонение, но слово нужно с первого дня.') + ex([
      ['*Vorrei* un caffè, per favore.', 'Мне кофе, пожалуйста.'],
      ['*Vorrei* assaggiare i grissini.', 'Я бы попробовала гриссини.'],
    ]));
    h += sec('Imperfetto или passato prossimo', tbl(['', 'imperfetto', 'passato prossimo'], [
      ['вопрос', 'что делал? как было?', 'что сделал? что случилось?'],
      ['пример', '*Mangiavo* la pizza.', '*Ho mangiato* la pizza.'],
      ['перевод', 'Я ел пиццу.', 'Я съел пиццу.'],
    ]));
    h += sec('Ловушки для русского', ul([
      'Русские виды помогают, но не всегда: «Ты читал эту книгу?» — *Hai letto* questo libro? (результат, а не фон).',
      '*Ero* — я был (фон), *sono stato* — я побывал: Sono stato a Roma due volte.',
    ]) + link('it-pp', 'Passato prossimo'));
    h += quiz([
      ['Раньше я жил в Риме.', 'Prima abitavo a Roma.'],
      ['Был прекрасный день.', 'Era una bella giornata.'],
      ['Мне кофе, пожалуйста.', 'Vorrei un caffè, per favore.'],
      ['Завтра я еду на море.', 'Domani vado al mare.'],
    ]) + src(S);
    return h;
  }

  const CHAPTERS = [
    ['it-art', 'Артикли', 'il, lo, la, l’ — un, uno, una, un’: смотрим на первые звуки слова', 'M5 5h14M12 5v14M8 19h8'],
    ['it-num', 'Род и множественное число', 'passo — passi, cosa — cose, chiave — chiavi; la città — le città', 'M5 7h14M5 12h14M5 17h8'],
    ['it-agg', 'Прилагательные; мой, твой', 'caro, cara, cari, care; il mio, la mia — но mia madre', 'M5 19h3V9H5zM11 19h3V5h-3zM17 19h3v-7h-3z'],
    ['it-prep', 'Предлоги', 'al, del, nel, sul, dal; a Roma — in Italia', 'M4 12h16M14 6l6 6-6 6'],
    ['it-pres', 'Настоящее время', 'parlo, prendo, apro, finisco; sono, ho, vado; mi chiamo', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2'],
    ['it-pp', 'Прошедшее: passato prossimo', 'ho fatto, sono andato, sono andata — avere или essere', 'M12 4a8 8 0 1 0 8 8M12 8v4l3 2M20 4v4h-4'],
    ['it-imp', 'Узнать: imperfetto и будущее', 'volevo, era — фон; farò, andrò — будущее; vorrei', 'M4 12h6l3-6 3 12 2-6h2'],
    ['it-fr', 'Есть, нравится, не, вопрос', 'c’è, ci sono; mi piace, mi piacciono; non … niente; dove, quanto', 'M9 9a3 3 0 1 1 4 3c-1 1-1 2-1 3M12 19v.01'],
  ];
  const F = { 'it-art': artHtml, 'it-num': numHtml, 'it-agg': aggHtml, 'it-prep': prepHtml, 'it-pres': presHtml, 'it-pp': ppHtml, 'it-imp': impHtml, 'it-fr': frHtml };
  const chapterHtml = ch => (F[ch] || (() => ''))();
  return { CHAPTERS, chapterHtml };
})();
if (typeof window !== 'undefined') window.ItSprav = ItSprav;
if (typeof module !== 'undefined') module.exports = ItSprav;
