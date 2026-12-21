/* Экмафиси — «Справочник» английского (21.12.2026, Ваше слово «всё сделать по твоему списку»): 15 глав по трудности для русских,
   тем же экраном и скелетом, что у греческого (Коротко → таблицы → «Ловушки для русского» → «Скажите по-английски»).
   Адреса #sprav/en-art, en-pres, en-past, en-flow, en-fut, en-mod, en-cnd, en-pas, en-rep, en-inf, en-q, en-cnt, en-prep, en-rel, en-cmp.
   Сверено: Swan «Practical English Usage», Murphy «English Grammar in Use», Quirk и др. «A Comprehensive Grammar of the English Language» —
   по памяти модели [П], носителем не вычитано. Норма — американская (как в «Неправильных глаголах»), где отличается от британской, сказано.
   Текст пишется один раз — ИИ на лету не пишет. Вёрстка — Sprav.kit('en'). Неправильные глаголы — в своём разделе (docs/glagoly.md). */
const EnSprav = (() => {
  const { ex, ul, sec, p, link, tbl, quiz, lead, src } = Sprav.kit('en');
  const S = 'По Swan «Practical English Usage» и Murphy «English Grammar in Use».';

  /* 1 — артикли */
  function artHtml() {
    let h = lead('В русском артикля нет, поэтому его пропускают или ставят наугад. Три выбора: *a / an* (один из многих), *the* (известный, единственный) и *ничего* (общее, множественное, неисчисляемое).');
    h += sec('Схема', tbl(['', 'a / an', 'the', 'без артикля'], [
      ['когда', 'первый раз, один из многих, профессия', 'известный, единственный, названный', 'общее; мн. ч.; неисчисл.'],
      ['пример', 'I saw *a* man.', '*The* man was tall.', 'I like *music*.'],
    ]) + p('*a* — перед согласным звуком (a university [ju…], a house), *an* — перед гласным звуком (an hour [au…], an MBA). Смотрите на звук, не на букву.'));
    h += sec('a / an', ex([
      ['She is *a* teacher. He is *an* engineer.', 'Она учитель. Он инженер.', 'профессия — всегда с артиклем'],
      ['I saw *a* dog. *The* dog was black.', 'Я видел собаку. Собака была чёрная.', 'впервые — a, снова — the'],
      ['twice *a* week, 50 miles *an* hour', 'дважды в неделю, 50 миль в час', 'a = «в, за»'],
      ['What *a* surprise! Such *a* nice day!', 'Какой сюрприз! Такой приятный день!'],
    ]));
    h += sec('the', ex([
      ['*The* sun, *the* sky, *the* moon', 'солнце, небо, луна', 'единственное'],
      ['*The* best, *the* first, *the* same', 'лучший, первый, тот же', 'превосходная, порядковое'],
      ['*The* Alps, *the* Volga, *the* UK', 'Альпы, Волга, Великобритания', 'горные цепи, реки, страны «из частей»'],
      ['She plays *the* piano.', 'Она играет на пианино.', 'инструмент'],
      ['*The* French, *the* rich', 'французы, богатые', 'народ, группа'],
      ['Open *the* window, please.', 'Откройте окно.', 'то окно, о котором оба знают'],
    ]));
    h += sec('Без артикля', ex([
      ['I like *music*. *Dogs* are loyal.', 'Я люблю музыку. Собаки верны.', 'общее, мн. ч.'],
      ['I need *money* and *advice*.', 'Мне нужны деньги и совет.', 'неисчисляемое'],
      ['have *breakfast*, play *football*, speak *Greek*', 'завтракать, играть в футбол, говорить по-гречески', 'еда, спорт, язык'],
      ['go to *school*, at *home*, by *bus*', 'в школу, дома, на автобусе', 'ради цели; транспорт'],
      ['in *Paris*, on *Monday*, next *week*', 'в Париже, в понедельник, на следующей неделе'],
    ]) + p('go to *school* — учиться (цель), go to *the school* — зайти в здание. Так же: bed, work, church, prison, hospital (BrE: in hospital, AmE: in the hospital).'));
    h += sec('Ловушки для русского', ul([
      '✗ I like the music → *I like music.* Общее — без артикля: Life is beautiful, Love is blind.',
      '✗ I am teacher → *I am a teacher.* Профессия — с a.',
      '✗ I have a good news → *I have good news.* News, advice, information, money, furniture — неисчисляемые, a не ставится (глава «Исчисляемые и неисчисляемые»).',
      '✗ I go to the work → *I go to work.*',
      'После первого упоминания — the: I bought *a* car. *The* car is red.',
    ]) + link('en-cnt', 'Исчисляемые и неисчисляемые'));
    h += quiz([
      ['Он врач.', 'He is a doctor.'],
      ['Я видел человека. Человек был высоким.', 'I saw a man. The man was tall.'],
      ['Я люблю музыку.', 'I like music.'],
      ['Солнце светит.', 'The sun is shining.'],
      ['Мы ходим в школу пешком.', 'We walk to school.'],
      ['Она играет на пианино.', 'She plays the piano.'],
      ['Мне нужен совет.', 'I need some advice.', 'или I need advice'],
      ['Он лучший ученик.', 'He is the best student.'],
    ]) + src(S);
    return h;
  }

  /* 2 — Present Simple / Continuous */
  function presHtml() {
    let h = lead('Present Simple — «вообще, обычно, по расписанию». Present Continuous — «сейчас, в эти дни, меняется». Русский глагол один на оба случая («я читаю»), поэтому выбирать приходится по смыслу.');
    h += sec('Схема', tbl(['', 'Simple', 'Continuous'], [
      ['форма', 'V / V-*s* (he, she, it)', 'am / is / are + V-*ing*'],
      ['вопрос', '*Do* you work?', '*Are* you working?'],
      ['отрицание', 'I *don’t* work', 'I’m *not* working'],
      ['значит', 'привычка, факт, расписание', 'сейчас, временно, меняется'],
      ['слова', 'always, usually, every day', 'now, at the moment, today'],
    ]));
    h += sec('Примеры', ex([
      ['He *works* in a bank.', 'Он работает в банке.', 'постоянно'],
      ['He *is working* at home today.', 'Сегодня он работает дома.', 'временно'],
      ['The train *leaves* at nine.', 'Поезд отправляется в девять.', 'расписание — Simple'],
      ['It *is raining* now.', 'Сейчас идёт дождь.'],
      ['The city *is growing* fast.', 'Город быстро растёт.', 'меняется'],
      ['He *is always losing* his keys.', 'Он вечно теряет ключи.', 'always + Continuous — раздражение'],
    ]));
    h += sec('Глаголы, которые не бывают в Continuous', ex([
      ['I *know* the answer. I *understand*.', 'Я знаю ответ. Я понимаю.', 'know, understand, believe, remember'],
      ['I *want* tea. I *like* it. I *love* you.', 'Хочу чаю. Мне нравится. Я люблю тебя.', 'want, like, love, hate, need, prefer'],
      ['I *see* a bird. It *smells* good.', 'Я вижу птицу. Пахнет вкусно.', 'see, hear, smell, taste'],
      ['I *have* a car. — I’m *having* lunch.', 'У меня есть машина. — Я обедаю.', 'have «иметь» — Simple; have «есть, принимать» — можно'],
      ['I *think* it’s a good idea. — I’m *thinking* about it.', 'Я считаю… — Я об этом думаю.'],
    ]) + p('Глаголы чувств, мысли и обладания описывают состояние, а не действие: не *am knowing*, не *am wanting*.'));
    h += sec('Орфография', ex([
      ['work → works, watch → watch*es*, study → stud*ies*, go → go*es*', 'третье лицо ед.'],
      ['make → mak*ing*, run → run*ning*, lie → ly*ing*', 'пишется -ing'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ He work → *He works.* В 3-м лице -s обязательно.',
      '✗ I am work / I am knowing → *I work, I know.*',
      '✗ Do he work? → *Does he work?* После does глагол без -s: Does he *work*?',
      '«Я читаю» сейчас — *I’m reading*, вообще — *I read*. «Я живу в Москве» — I live (постоянно); «я живу у друзей» — I’m living (временно).',
      'Вопрос «Что вы делаете?» — What *are you doing*? (сейчас); «Чем вы занимаетесь?» (профессия) — What do you do?',
    ]));
    h += quiz([
      ['Он работает в банке.', 'He works in a bank.'],
      ['Сейчас идёт дождь.', 'It is raining now.'],
      ['Я не понимаю.', 'I don’t understand.'],
      ['Ты любишь кофе?', 'Do you like coffee?'],
      ['Она обычно встаёт в семь.', 'She usually gets up at seven.'],
      ['Что ты делаешь?', 'What are you doing?'],
      ['Он постоянно теряет ключи.', 'He is always losing his keys.'],
      ['Поезд отправляется в девять.', 'The train leaves at nine.'],
    ]) + src(S);
    return h;
  }

  /* 3 — Past Simple / Present Perfect */
  function pastHtml() {
    let h = lead('Past Simple — было и кончилось, время названо. Present Perfect — было, и это связано с сегодняшним днём: результат, опыт, не закончившийся период. В русском одно прошедшее на всё, в английском выбирать надо.');
    h += sec('Схема', tbl(['', 'Past Simple', 'Present Perfect', 'Perf. Continuous'], [
      ['форма', 'V-ed / 2-я форма', 'have / has + 3-я', 'have been + -ing'],
      ['значит', 'закончено, время названо', 'связь с настоящим', 'идёт до сих пор'],
      ['слова', 'yesterday, ago, in 2020, last week', 'just, already, yet, ever, never, so far', 'for, since, all day'],
    ]));
    h += sec('Past Simple', ex([
      ['I *met* her *yesterday*.', 'Я встретил её вчера.'],
      ['We *moved* here *in 2015*.', 'Мы переехали сюда в 2015 году.'],
      ['*When did* you *arrive*?', 'Когда ты приехал?', 'вопрос «когда» — всегда Simple'],
      ['She *didn’t call* me.', 'Она мне не позвонила.', 'did + V; V без -ed'],
    ]));
    h += sec('Present Perfect', ex([
      ['I *have lost* my keys.', 'Я потерял ключи (и их нет).', 'результат'],
      ['I *have been* to Paris.', 'Я бывал в Париже.', 'опыт, время не названо'],
      ['*Have* you *eaten yet*?', 'Ты уже поел?', 'yet, already, just'],
      ['He *has never been* to London.', 'Он никогда не был в Лондоне.'],
      ['I *have lived* here *for* five years.', 'Я живу здесь пять лет.', 'и до сих пор живу'],
      ['It’s the best film I *have ever seen*.', 'Лучший фильм, который я видел.'],
    ]) + p('Если названо законченное время (yesterday, in 2015, last week, ago) — только Past Simple: ✗ I have seen him yesterday.'));
    h += sec('for и since; Perfect Continuous', ex([
      ['*for* two years, *for* an hour', 'два года, час', 'for — сколько'],
      ['*since* 2020, *since* Monday', 'с 2020 года, с понедельника', 'since — с какого момента'],
      ['I *have been waiting* for him *since* morning.', 'Я жду его с утра.', 'процесс не закончен'],
      ['You look tired. — I *have been working* all day.', 'Ты устал. — Я работаю весь день.', 'следы процесса'],
      ['He *has gone* to Paris. / He *has been* to Paris.', 'Уехал в Париж (ещё там). / Бывал в Париже (вернулся).'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ I live here for five years → *I have lived here for five years.* Русское настоящее «живу пять лет» — английское Perfect.',
      '✗ I have seen him yesterday → *I saw him yesterday.*',
      '«Я был в Париже» — I *was* in Paris last year (Past Simple, год назван) и I *have been* to Paris (опыт).',
      '«Ты ел?» — *Have you eaten?* (сейчас сыт или голоден), «Что ты ел вчера?» — What *did* you eat?',
      'since + момент, for + срок: since *2020*, for *three years*.',
    ]) + link('en-flow', 'Past Continuous и Past Perfect'));
    h += quiz([
      ['Я потерял ключи (и их нет).', 'I have lost my keys.'],
      ['Я был в Париже в прошлом году.', 'I was in Paris last year.'],
      ['Я живу здесь пять лет.', 'I have lived here for five years.'],
      ['Ты уже поел?', 'Have you eaten yet?'],
      ['Я жду его с утра.', 'I have been waiting for him since morning.'],
      ['Когда ты приехал?', 'When did you arrive?'],
      ['Он никогда не был в Лондоне.', 'He has never been to London.'],
      ['Мы познакомились в 2015 году.', 'We met in 2015.'],
    ]) + src(S);
    return h;
  }

  /* 4 — Past Continuous / Past Perfect */
  function flowHtml() {
    let h = lead('Past Continuous — процесс в прошлом, на фоне которого что-то случилось. Past Perfect — действие, которое было *раньше* другого прошлого. В русском порядок рассказа не требует особых форм, в английском он выражается временем.');
    h += sec('Схема', tbl(['', 'форма', 'значит'], [
      ['Past Continuous', 'was / were + -ing', 'шло в тот момент'],
      ['Past Perfect', 'had + 3-я форма', 'раньше другого прошлого'],
      ['Past Perf. Continuous', 'had been + -ing', 'шло до того момента'],
      ['used to / would', 'used to + V; would + V', 'раньше, бывало'],
    ]));
    h += sec('Past Continuous', ex([
      ['At eight I *was cooking*.', 'В восемь я готовил.', 'момент в прошлом'],
      ['I *was walking* home when it *started* to rain.', 'Я шёл домой, когда пошёл дождь.', 'длинное — Continuous, короткое — Simple'],
      ['*While* I *was cooking*, he *was reading*.', 'Пока я готовил, он читал.', 'два процесса сразу'],
      ['When I came in, he *was sleeping*.', 'Когда я вошёл, он спал.'],
    ]));
    h += sec('Past Perfect', ex([
      ['When I arrived, the train *had left*.', 'Когда я приехал, поезд уже ушёл.', 'уход — раньше приезда'],
      ['He said he *had* already *eaten*.', 'Он сказал, что уже поел.'],
      ['I *had never seen* snow before.', 'Я никогда раньше не видел снега.'],
      ['We *had been waiting* for an hour when he called.', 'Мы ждали уже час, когда он позвонил.'],
    ]) + p('Past Perfect нужен, когда важно показать порядок: сначала А, потом Б. Когда порядок ясен из слов (after, before), можно и Past Simple: After he left, I called.'));
    h += sec('used to и would: «бывало, раньше»', ex([
      ['I *used to* live in a village.', 'Раньше я жил в деревне.', 'состояние и привычка'],
      ['We *would* swim every summer.', 'Мы, бывало, плавали каждое лето.', 'только привычка, не состояние'],
      ['She *didn’t use to* smoke.', 'Она раньше не курила.'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ When I came, he slept → *he was sleeping.* «Спал» в момент прихода — Continuous.',
      '✗ When I arrived, he left (если ушёл раньше) → *he had left.*',
      'В русском «Он сказал, что живёт здесь» — настоящее; в английском *He said he lived here* (согласование времён) — глава «Косвенная речь».',
      '✗ I was knowing → *I knew.* Глаголы состояния без Continuous.',
    ]) + link('en-rep', 'Косвенная речь'));
    h += quiz([
      ['Когда я пришёл, он спал.', 'When I came, he was sleeping.'],
      ['Когда я пришёл, он уже ушёл.', 'When I arrived, he had already left.'],
      ['Я шёл домой, когда пошёл дождь.', 'I was walking home when it started to rain.'],
      ['Пока я готовил, он читал.', 'While I was cooking, he was reading.'],
      ['Мы ждали уже час, когда он позвонил.', 'We had been waiting for an hour when he called.'],
      ['В детстве я жил в деревне.', 'I used to live in a village as a child.'],
      ['Что ты делал вчера в восемь?', 'What were you doing at eight yesterday?'],
      ['Он сказал, что уже ел.', 'He said he had already eaten.'],
    ]) + src(S);
    return h;
  }

  /* 5 — будущее */
  function futHtml() {
    let h = lead('Будущее в английском — не одна форма, а четыре, и выбор зависит от того, *когда принято решение*: сейчас (will), раньше (going to), договорено (Continuous) или по расписанию (Simple).');
    h += sec('Схема', tbl(['форма', 'когда', 'пример'], [
      ['*will* + V', 'решаю сейчас; прогноз; обещание', 'I’ll open it.'],
      ['*be going to* + V', 'решено раньше; видно по признакам', 'I’m going to learn Greek.'],
      ['*Present Continuous*', 'договорённость, время и место', 'I’m meeting Anna at six.'],
      ['*Present Simple*', 'расписание, календарь', 'The train leaves at nine.'],
    ]));
    h += sec('will', ex([
      ['It’s hot. I*’ll* open the window.', 'Жарко. Открою окно.', 'решение в момент речи'],
      ['I*’ll* call you tomorrow.', 'Позвоню завтра.', 'обещание'],
      ['I think it *will* rain.', 'Думаю, будет дождь.', 'мнение, прогноз'],
      ['*Shall* I help you?', 'Вам помочь?', 'предложение'],
    ]));
    h += sec('be going to и Present Continuous', ex([
      ['I*’m going to* learn Greek.', 'Я собираюсь выучить греческий.', 'намерение'],
      ['Look at the clouds! It*’s going to* rain.', 'Смотри на тучи! Будет дождь.', 'признаки сейчас'],
      ['I*’m meeting* Anna at six.', 'Я встречаюсь с Анной в шесть.', 'договорено'],
      ['We*’re flying* to Athens on Friday.', 'Мы летим в Афины в пятницу.', 'билеты куплены'],
    ]));
    h += sec('После when, if, as soon as — не will', ex([
      ['I’ll call you *when I arrive*.', 'Позвоню, когда приеду.', 'время: Present Simple'],
      ['*If it rains*, we’ll stay at home.', 'Если пойдёт дождь, останемся дома.'],
      ['Wait *until he comes*.', 'Подожди, пока он придёт.'],
      ['Call me *as soon as you finish*.', 'Позвони, как только закончишь.'],
    ]) + p('После when, if, as soon as, before, after, until, unless о будущем говорят в Present Simple. Will ставят в главной части: I’ll call you when I arrive.'));
    h += sec('Будущее длительное и завершённое', ex([
      ['This time tomorrow I *will be flying*.', 'Завтра в это время я буду лететь.', 'will be + -ing'],
      ['By Friday I *will have finished*.', 'К пятнице я закончу.', 'will have + 3-я'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ When I will arrive, I’ll call → *When I arrive, I’ll call.*',
      '✗ If it will rain → *If it rains.*',
      '«Я позвоню» — I’ll call (решаю сейчас); «Я собираюсь позвонить» — I’m going to call.',
      'Для договорённого русский говорит настоящим («Завтра я лечу в Афины») — по-английски *I’m flying*, не I fly.',
    ]));
    h += quiz([
      ['Я позвоню тебе, когда приеду.', 'I’ll call you when I arrive.'],
      ['Открою окно.', 'I’ll open the window.'],
      ['Я собираюсь выучить греческий.', 'I’m going to learn Greek.'],
      ['Смотри на тучи! Будет дождь.', 'Look at the clouds! It’s going to rain.'],
      ['Завтра в шесть я встречаюсь с Анной.', 'I’m meeting Anna at six tomorrow.'],
      ['Поезд отправляется в девять.', 'The train leaves at nine.'],
      ['Если пойдёт дождь, мы останемся дома.', 'If it rains, we’ll stay at home.'],
      ['К пятнице я закончу.', 'I’ll have finished by Friday.'],
    ]) + src(S);
    return h;
  }

  /* 6 — модальные */
  function modHtml() {
    let h = lead('Модальные глаголы не меняются по лицам, не берут do в вопросах и не берут to после себя (кроме ought to). Сказать «нельзя» и «не нужно» — разные вещи: mustn’t и don’t have to.');
    h += sec('Схема', tbl(['глагол', 'значит', 'пример'], [
      ['*can*', 'умею, могу, разрешено', 'I can swim.'],
      ['*could*', 'мог (вообще); вежливо', 'Could you help me?'],
      ['*may / might*', 'можно (формально); возможно', 'It might rain.'],
      ['*must*', 'должен; наверняка', 'He must be at home.'],
      ['*have to*', 'приходится, обязан извне', 'I had to leave.'],
      ['*should*', 'следует, совет', 'You should rest.'],
      ['*needn’t*', 'не нужно', 'You needn’t come.'],
    ]));
    h += sec('Разрешение, умение, просьба', ex([
      ['I *can* swim. She *can’t* drive.', 'Я умею плавать. Она не умеет водить.'],
      ['*Can* I sit here? — *May* I come in?', 'Можно здесь сесть? Можно войти?', 'may — вежливее'],
      ['*Could* you open the door, please?', 'Вы не могли бы открыть дверь?', 'could — вежливая просьба'],
      ['When I was young, I *could* run fast. Yesterday I *was able to* finish.', 'Мальчиком я быстро бегал. Вчера мне удалось закончить.', 'один случай — was able to'],
    ]));
    h += sec('Долг и запрет: must, have to, mustn’t', ex([
      ['I *must* go now.', 'Мне пора идти.', 'я сам считаю нужным'],
      ['I *have to* work on Saturday.', 'Мне приходится работать в субботу.', 'так положено'],
      ['You *mustn’t* smoke here.', 'Здесь нельзя курить.', 'запрет'],
      ['You *don’t have to* come.', 'Тебе не нужно приходить.', 'нет необходимости'],
      ['I *had to* leave early.', 'Мне пришлось уйти рано.', 'у must нет прошедшего'],
    ]));
    h += sec('Предположение и совет', ex([
      ['He *must* be at home. His light is on.', 'Он, должно быть, дома. Свет горит.', 'уверен на 90 %'],
      ['It *may* / *might* rain.', 'Может пойти дождь.', 'might — слабее'],
      ['You *should* see a doctor.', 'Вам следует показаться врачу.'],
      ['You *should have* called me.', 'Тебе надо было мне позвонить.', 'should have + 3-я — упрёк'],
      ['He *can’t* be at home. He is in Paris.', 'Он не может быть дома. Он в Париже.', 'наверняка нет'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ He cans swim / She musts → *He can swim.* Без -s и без to.',
      '✗ I must to go → *I must go.* ✗ Do I can? → *Can I…?*',
      '«Нельзя» — *mustn’t* / can’t; «не нужно» — *don’t have to* / needn’t: «Тебе не нужно» ≠ «тебе нельзя».',
      '«Мне пришлось» — *I had to*: у must прошедшего нет.',
      '«Он, должно быть, дома» — must be, не «have to be».',
    ]));
    h += quiz([
      ['Я умею плавать.', 'I can swim.'],
      ['Вы не могли бы помочь?', 'Could you help me?'],
      ['Здесь нельзя курить.', 'You mustn’t smoke here.'],
      ['Тебе не нужно приходить.', 'You don’t have to come.'],
      ['Тебе следует отдохнуть.', 'You should rest.'],
      ['Он, должно быть, дома.', 'He must be at home.'],
      ['Мне пришлось уйти.', 'I had to leave.'],
      ['Возможно, пойдёт дождь.', 'It might rain.'],
    ]) + src(S);
    return h;
  }

  /* 7 — условные */
  function cndHtml() {
    let h = lead('Условные предложения делят по реальности: 0 — всегда так, 1 — возможно, 2 — маловероятно или нереально сейчас, 3 — нереально в прошлом. В русском «бы» стоит в обеих частях, в английском — только в главной.');
    h += sec('Схема', tbl(['', 'if …', 'главная часть'], [
      ['0 · всегда', 'present', 'present'],
      ['1 · возможно', 'present', 'will + V'],
      ['2 · нереально сейчас', 'past', 'would + V'],
      ['3 · нереально в прошлом', 'past perfect', 'would have + 3-я'],
    ]) + ex([
      ['If you heat ice, it melts.', 'Если нагреть лёд, он тает.'],
      ['If it *rains*, we *will stay* at home.', 'Если пойдёт дождь, останемся дома.'],
      ['If I *had* time, I *would help*.', 'Если бы у меня было время, я бы помог.'],
      ['If I *had known*, I *would have come*.', 'Если бы я знал, я бы пришёл.'],
    ]));
    h += sec('Нюансы второго типа', ex([
      ['If I *were* you, I would agree.', 'На твоём месте я бы согласился.', 'were для всех лиц (в разговоре и was)'],
      ['If he *knew*, he *would tell* us.', 'Если бы он знал, он бы сказал.'],
      ['*Unless* you hurry, you’ll be late.', 'Если не поторопишься, опоздаешь.', 'unless = if not'],
      ['*As long as* you call, I’ll wait.', 'Пока ты звонишь, я подожду.'],
    ]));
    h += sec('Смешанное и I wish', ex([
      ['If I *had studied*, I *would have* a better job *now*.', 'Если бы я учился, у меня сейчас была бы работа получше.', 'прошлое → настоящее'],
      ['I *wish* I *had* more time.', 'Хотел бы я иметь больше времени.', 'желание о настоящем — past'],
      ['I *wish* I *had gone*.', 'Жаль, что я не пошёл.', 'сожаление о прошлом — past perfect'],
      ['I *wish* he *would stop*.', 'Хоть бы он перестал.', 'раздражение — would'],
      ['*If only* I knew!', 'Знать бы!'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ If I will have time → *If I have time.* После if будущего нет.',
      '✗ If I would have time, I would help → *If I had time, I would help.* would — только в главной части.',
      '✗ If I was known… → *If I had known…* для прошлого — had + 3-я форма.',
      'Русское «бы» не маркирует тип: «Если бы знал, пришёл бы» — английский требует *had known … would have come*.',
    ]));
    h += quiz([
      ['Если пойдёт дождь, мы останемся дома.', 'If it rains, we’ll stay at home.'],
      ['Если бы у меня было время, я бы помог.', 'If I had time, I would help.'],
      ['Если бы я был тобой, я бы согласился.', 'If I were you, I would agree.'],
      ['Если бы я знал, я бы пришёл.', 'If I had known, I would have come.'],
      ['Если нагреть лёд, он тает.', 'If you heat ice, it melts.'],
      ['Хотел бы я иметь больше времени.', 'I wish I had more time.'],
      ['Жаль, что я не пошёл.', 'I wish I had gone.'],
      ['Я не пойду, если ты не пойдёшь.', 'I won’t go unless you go.'],
    ]) + src(S);
    return h;
  }

  /* 8 — страдательный залог */
  function pasHtml() {
    let h = lead('Страдательный залог строится как be + третья форма глагола: что-то делают с предметом. Он нужен, когда неизвестно или неважно, кто делает. Русское «-ся» («дом строится») часто передаётся им же.');
    h += sec('Схема', tbl(['время', 'форма', 'пример'], [
      ['Present Simple', 'am / is / are + V3', 'It is made here.'],
      ['Past Simple', 'was / were + V3', 'It was made in 1990.'],
      ['Present Continuous', 'is being + V3', 'It is being made.'],
      ['Present Perfect', 'has / have been + V3', 'It has been made.'],
      ['Future', 'will be + V3', 'It will be made.'],
      ['с модальным', 'can / must be + V3', 'It can be made.'],
    ]));
    h += sec('Когда', ex([
      ['The letter *was written* yesterday.', 'Письмо было написано вчера.', 'кто — неважно'],
      ['The house *is being built*.', 'Дом строится.'],
      ['The keys *have been found*.', 'Ключи найдены.'],
      ['*Hamlet* was written *by Shakespeare*.', '«Гамлет» написан Шекспиром.', 'by — когда автор важен'],
      ['This bridge *will be built* next year.', 'Этот мост построят в следующем году.'],
    ]));
    h += sec('Два дополнения, get, have something done', ex([
      ['I *was given* a book. / A book *was given* to me.', 'Мне дали книгу.', 'человек в начале — чаще'],
      ['He *got fired*.', 'Его уволили.', 'get — случайное, разговорное'],
      ['I *had* my car *repaired*.', 'Мне отремонтировали машину.', 'have + вещь + V3 — «мне сделали»'],
      ['I’m *having* my hair *cut*.', 'Меня стригут (я стригусь).'],
      ['He *is said to be* rich. *It is said that* he is rich.', 'Говорят, он богат.'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ It was happened → *It happened.* Intransitive (happen, arrive, die, appear, seem, fall) в страдательный не ставят.',
      '✗ The house builds → *is being built.* Русское «-ся» — не активный глагол.',
      '«Мне сказали» — *I was told* (не «they told me» только); «спрашивают» — *I was asked*.',
      '«Мне подстригли волосы» — *I had my hair cut* (не «I cut my hair» — это «я сам подстригся»).',
    ]));
    h += quiz([
      ['Письмо было написано вчера.', 'The letter was written yesterday.'],
      ['Дом строится.', 'The house is being built.'],
      ['Мне дали книгу.', 'I was given a book.'],
      ['Ключи уже найдены.', 'The keys have been found.'],
      ['Говорят, что он богат.', 'He is said to be rich.'],
      ['Мне подстригли волосы.', 'I had my hair cut.'],
      ['Этот мост построят в следующем году.', 'This bridge will be built next year.'],
      ['Там ничего не случилось.', 'Nothing happened there.', 'случиться — не страдательный'],
    ]) + src(S);
    return h;
  }

  /* 9 — косвенная речь */
  function repHtml() {
    let h = lead('В косвенной речи после прошедшего «сказал» время сдвигается назад: «Я устал» → «сказал, что был устал». В русском сдвига нет, поэтому его по привычке забывают.');
    h += sec('Схема', tbl(['было сказано', 'становится'], [
      ['present: «I *am* tired»', 'past: he said he *was* tired'],
      ['past: «I *saw* him»', 'past perfect: he said he *had seen* him'],
      ['will → would', 'He said he *would* come.'],
      ['can → could, may → might', 'He said he *could* help.'],
      ['must → had to', 'He said he *had to* leave.'],
    ]) + p('Слова сдвигаются тоже: now → then, today → that day, tomorrow → the next day, yesterday → the day before, here → there, this → that.'));
    h += sec('Утверждение: say и tell', ex([
      ['He said (that) he *was* tired.', 'Он сказал, что устал.'],
      ['She *told me* she *would come*.', 'Она сказала мне, что придёт.', 'tell + кому'],
      ['I said I *couldn’t*.', 'Я сказал, что не могу.'],
      ['He said he *had* already *eaten*.', 'Он сказал, что уже поел.'],
    ]) + p('say (что) — без «кому»: He *said* that…; say to me. tell — всегда с «кому»: He *told me* that… ✗ He said me.'));
    h += sec('Вопрос и приказ', ex([
      ['He asked *where I lived*.', 'Он спросил, где я живу.', 'порядок как в утверждении, без do'],
      ['She asked *if / whether I liked* coffee.', 'Она спросила, люблю ли я кофе.', 'да/нет вопрос — if / whether'],
      ['Mom told me *not to be late*.', 'Мама сказала мне не опаздывать.', 'told + кому + to + V'],
      ['He asked her *to wait*.', 'Он попросил её подождать.'],
    ]));
    h += sec('Когда сдвига нет', ex([
      ['He said the Earth *is* round.', 'Он сказал, что Земля круглая.', 'вечная истина'],
      ['He *says* he *is* tired.', 'Он говорит, что устал.', 'say в настоящем — без сдвига'],
      ['She said she *lives* in Athens (and still does).', 'Она сказала, что живёт в Афинах.', 'ещё верно'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ He said that he is tired (было вчера) → *he was tired.* По-русски «сказал, что устал» — настоящее, по-английски — прошедшее.',
      '✗ He asked where do I live → *where I lived.* В косвенном вопросе нет do, порядок слов прямой.',
      '✗ He told that… / He said me… → *He told me that… / He said that…*',
      '✗ He asked if will I come → *if I would come.*',
    ]) + link('en-q', 'Вопросы и порядок слов'));
    h += quiz([
      ['Он сказал, что устал.', 'He said he was tired.'],
      ['Она сказала мне, что придёт.', 'She told me she would come.'],
      ['Он спросил, где я живу.', 'He asked where I lived.'],
      ['Она спросила, люблю ли я кофе.', 'She asked if I liked coffee.'],
      ['Мама сказала мне не опаздывать.', 'Mom told me not to be late.'],
      ['Он сказал, что уже ел.', 'He said he had already eaten.'],
      ['Он сказал, что Земля круглая.', 'He said the Earth is round.'],
      ['Я сказал, что не могу.', 'I said I couldn’t.'],
    ]) + src(S);
    return h;
  }

  /* 10 — инфинитив или -ing */
  function infHtml() {
    let h = lead('После глагола английский требует то *-ing*, то *to + глагол*. Русский всегда ставит инфинитив, поэтому это надо знать по глаголу. Помогает деление на три группы.');
    h += sec('Схема', tbl(['после', 'глаголы'], [
      ['*-ing*', 'enjoy, finish, avoid, mind, suggest, keep, miss, practise, give up, can’t help'],
      ['*to + V*', 'want, need, decide, hope, plan, promise, agree, refuse, manage, learn, afford, would like'],
      ['*оба*', 'like, love, hate, prefer, start, begin, continue (смысл тот же)'],
      ['*оба, смысл разный*', 'stop, remember, forget, try, regret'],
    ]));
    h += sec('-ing', ex([
      ['I *enjoy swimming*.', 'Я люблю (получаю удовольствие от) плавать.'],
      ['He *finished reading*.', 'Он закончил читать.'],
      ['Would you *mind opening* the window?', 'Не откроете окно?'],
      ['After a preposition: *interested in learning*, *good at swimming*, *before going*.', 'После предлога — только -ing'],
    ]));
    h += sec('to + глагол', ex([
      ['I *decided to learn* Greek.', 'Я решил учить греческий.'],
      ['She *wants to go* home.', 'Она хочет домой.'],
      ['I *want you to come*.', 'Я хочу, чтобы ты пришёл.', 'want + кто + to'],
      ['I came *to see* you.', 'Я пришёл повидаться с тобой.', 'to — цель'],
    ]));
    h += sec('Смысл разный', tbl(['', 'to + V', '-ing'], [
      ['stop', 'остановиться, чтобы…: He stopped *to smoke*.', 'перестать: He stopped *smoking*.'],
      ['remember', 'не забыть: Remember *to buy* bread.', 'помнить, что было: I remember *buying* it.'],
      ['forget', 'не сделать: Don’t forget *to call*.', 'забыть, что было: I’ll never forget *meeting* her.'],
      ['try', 'пытаться: Try *to open* it.', 'попробовать: Try *opening* the window.'],
    ]));
    h += sec('Без to', ex([
      ['I *can swim*. You *must go*.', 'после модальных'],
      ['She *made me laugh*. *Let* me *go*.', 'make / let + кто + V'],
      ['I’m *looking forward to seeing* you.', 'Жду встречи с тобой.', 'to здесь — предлог, поэтому -ing'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ I enjoy to swim → *I enjoy swimming.*',
      '✗ He finished to read → *He finished reading.*',
      '✗ I want that you come → *I want you to come.*',
      '✗ I’m looking forward to see you → *to seeing you.*',
      '✗ I’m interested to learn → *interested in learning.*',
    ]));
    h += quiz([
      ['Я люблю плавать.', 'I like swimming.', 'или I like to swim'],
      ['Он закончил читать.', 'He finished reading.'],
      ['Я решил учить греческий.', 'I decided to learn Greek.'],
      ['Я хочу, чтобы ты пришёл.', 'I want you to come.'],
      ['Он остановился, чтобы закурить.', 'He stopped to smoke.'],
      ['Он бросил курить.', 'He stopped smoking.'],
      ['Не забудь купить хлеб.', 'Don’t forget to buy bread.'],
      ['Я жду нашей встречи.', 'I’m looking forward to seeing you.'],
    ]) + src(S);
    return h;
  }

  /* 11 — вопросы и порядок слов */
  function qHtml() {
    let h = lead('Английский порядок слов жёсткий: подлежащее — обязательно, оно перед глаголом. Для вопроса и отрицания нужен вспомогательный do / does / did. В русском порядок свободен, без do.');
    h += sec('Схема', tbl(['', 'порядок', 'пример'], [
      ['утверждение', 'S + V + O', 'She likes coffee.'],
      ['вопрос да/нет', 'Do/Does/Did + S + V', '*Does* she like coffee?'],
      ['вопрос с what, where…', 'Wh + do + S + V', '*Where does* she live?'],
      ['к подлежащему', 'Who + V (без do)', '*Who* called?'],
      ['отрицание', 'S + don’t / doesn’t + V', 'She *doesn’t* like it.'],
      ['с be, can, will', 'be / can / will + S', '*Is* she here? *Can* you swim?'],
    ]));
    h += sec('Вопросы', ex([
      ['*Do* you like coffee? — Yes, I *do*.', 'Ты любишь кофе? — Да.'],
      ['*Where does* he live?', 'Где он живёт?'],
      ['*What did* you say?', 'Что ты сказал?'],
      ['*Who called* you? *What happened*?', 'Кто тебе звонил? Что случилось?', 'вопрос к подлежащему — без do'],
      ['You like coffee, *don’t you*? — He isn’t here, *is he*?', 'Ты любишь кофе, не так ли? Его нет, да?', 'вопросительный хвостик'],
    ]));
    h += sec('Косвенный вопрос — порядок как в утверждении', ex([
      ['Do you know *where he lives*?', 'Ты знаешь, где он живёт?', 'без does и без инверсии'],
      ['I wonder *if he is coming*.', 'Интересно, придёт ли он.'],
      ['Can you tell me *what time it is*?', 'Не подскажете, который час?'],
    ]));
    h += sec('Подлежащее обязательно: it и there', ex([
      ['*It is* raining. *It is* cold. *It is* five o’clock.', 'Идёт дождь. Холодно. Пять часов.', 'нет подлежащего — it'],
      ['*There is* a book on the table. *There are* two cats.', 'На столе книга. Есть две кошки.', 'there is — «имеется»'],
      ['*It is* important *to learn* grammar.', 'Важно учить грамматику.'],
    ]));
    h += sec('Отрицание и наречия', ex([
      ['I *don’t* know *anything*. / I know *nothing*.', 'Я ничего не знаю.', 'одно отрицание: ✗ don’t know nothing'],
      ['She *always* works. She is *always* late.', 'Она всегда работает. Она всегда опаздывает.', 'always — перед глаголом, после be'],
      ['I went *to school yesterday*.', 'Я вчера ходил в школу.', 'место перед временем'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ Is raining → *It is raining.* ✗ Is a book on the table → *There is a book on the table.*',
      '✗ Where he lives? → *Where does he live?* ✗ You like coffee? → *Do you like coffee?*',
      '✗ Do you know where does he live? → *where he lives.*',
      '✗ I don’t know nothing → *I don’t know anything.*',
      '«Он любит кофе. Любит ли он чай?» — Does he like tea? В вопросе после does — глагол без -s.',
    ]));
    h += quiz([
      ['Ты любишь кофе?', 'Do you like coffee?'],
      ['Где он живёт?', 'Where does he live?'],
      ['Кто тебе позвонил?', 'Who called you?'],
      ['Ты знаешь, где он живёт?', 'Do you know where he lives?'],
      ['Идёт дождь.', 'It’s raining.'],
      ['На столе лежит книга.', 'There is a book on the table.'],
      ['Я ничего не знаю.', 'I don’t know anything.'],
      ['Ты любишь кофе, правда?', 'You like coffee, don’t you?'],
    ]) + src(S);
    return h;
  }

  /* 12 — исчисляемые и неисчисляемые */
  function cntHtml() {
    let h = lead('Одни существительные можно считать (a book, two books), другие — нет (water, advice). От этого зависят артикль, число и слова «много», «мало», «немного». Русские «новости, деньги, волосы» во множественном числе — английские неисчисляемые.');
    h += sec('Схема', tbl(['', 'исчисляемые', 'неисчисляемые'], [
      ['пример', 'book, car, idea', 'water, money, advice'],
      ['a / an', 'a book', '✗ an advice → a piece of advice'],
      ['много', '*many* books', '*much* water'],
      ['мало', '*few* friends', '*little* time'],
      ['немного', '*a few* friends', '*a little* time'],
      ['меньше', '*fewer* books', '*less* water'],
    ]));
    h += sec('Неисчисляемые, что путают', ex([
      ['news, information, advice, knowledge, progress', 'новости, информация, совет, знание, прогресс'],
      ['money, furniture, luggage, equipment, traffic', 'деньги, мебель, багаж, оборудование, движение'],
      ['hair, bread, weather, work, homework, music', 'волосы, хлеб, погода, работа, домашнее задание, музыка'],
      ['The news *is* good. My hair *is* long.', 'Новости хорошие. Мои волосы длинные.', 'глагол — единственное число'],
    ]) + p('Считать — через единицу: *a piece of* advice / news / furniture, *a glass of* water, *a loaf of* bread, *a cup of* tea, *two pieces of* luggage.'));
    h += sec('some / any / no, a lot of', ex([
      ['I have *some* friends. I need *some* water.', 'У меня есть друзья. Мне нужна вода.', 'some — в утверждении'],
      ['I don’t have *any* questions. *Do* you have *any* money?', 'У меня нет вопросов. У вас есть деньги?', 'any — в вопросе и отрицании'],
      ['Would you like *some* tea?', 'Хотите чаю?', 'some — в предложении, просьбе'],
      ['I have *no* time. = I don’t have *any* time.', 'У меня нет времени.'],
      ['I have *a lot of* books / *a lot of* money.', 'У меня много книг / денег.', 'в утверждении — a lot of; much / many — в вопросах и отрицаниях'],
    ]));
    h += sec('few / little', ex([
      ['I have *few* friends. (almost none)', 'У меня мало друзей (почти нет).'],
      ['I have *a few* friends. (some)', 'У меня несколько друзей.'],
      ['I have *little* time. (almost none)', 'У меня мало времени.'],
      ['I have *a little* time. (some)', 'У меня есть немного времени.'],
      ['*How many* books? *How much* water?', 'Сколько книг? Сколько воды?'],
    ]) + p('few, little — «мало, почти нет» (с оттенком недостатка); a few, a little — «немного, но есть».'));
    h += sec('Ловушки для русского', ul([
      '✗ The news are good → *The news is good.* ✗ an advice → *a piece of advice.* ✗ informations, advices, furnitures — множественного числа нет.',
      '✗ I have few time → *little time.* ✗ I have little friends → *few friends.*',
      '✗ much books → *many books.* ✗ many money → *much money / a lot of money.*',
      '✗ Do you have some questions? → *any questions.* Но Would you like *some* tea? — предложение.',
      '«Мне нужны деньги» — *I need money*, не «moneys».',
    ]) + link('en-art', 'Артикли'));
    h += quiz([
      ['Новости хорошие.', 'The news is good.'],
      ['Мне нужен совет.', 'I need some advice.'],
      ['У меня мало времени.', 'I have little time.'],
      ['У меня мало друзей.', 'I have few friends.'],
      ['У вас много денег?', 'Do you have a lot of money?', 'или much money'],
      ['Сколько у тебя книг?', 'How many books do you have?'],
      ['Хотите чаю?', 'Would you like some tea?'],
      ['У меня нет вопросов.', 'I don’t have any questions.', 'или I have no questions'],
    ]) + src(S);
    return h;
  }

  /* 13 — предлоги и фразовые глаголы */
  function prepHtml() {
    let h = lead('Русское «в» и «на» — это английские *in, on, at, to, into*, и выбирать надо по смыслу. Плюс глаголы с постоянным предлогом и фразовые глаголы (turn off, give up), смысл которых не складывается из частей.');
    h += sec('Схема: время и место', tbl(['', 'at', 'on', 'in'], [
      ['время', 'at five, at night, at noon', 'on Monday, on May 2', 'in May, in 2026, in the morning'],
      ['место', 'at the station, at work, at home', 'on the table, on the wall, on the bus', 'in the room, in London, in a car'],
    ]));
    h += sec('Время', ex([
      ['*at* five o’clock, *at* night, *at* the weekend (BrE)', 'в пять, ночью, на выходных'],
      ['*on* Monday, *on* 2 May, *on* Monday morning', 'в понедельник, второго мая, в понедельник утром'],
      ['*in* May, *in* 2026, *in* summer, *in* the morning', 'в мае, в 2026 году, летом, утром'],
      ['*in* ten minutes', 'через десять минут'],
      ['next week, last year, every day, today, tomorrow', 'без предлога'],
    ]));
    h += sec('Место и движение', ex([
      ['He is *at* work. She is *at* home. I’m *at* the station.', 'Он на работе. Она дома. Я на вокзале.', 'at — точка'],
      ['The book is *on* the table. We live *on* Pine Street.', 'Книга на столе. Мы живём на улице Пайн.'],
      ['He is *in* the room. She lives *in* London.', 'Он в комнате. Она живёт в Лондоне.', 'in — внутри, в области'],
      ['I go *to* school. I get *to* the station. *Into* the room.', 'Иду в школу. Добираюсь до вокзала. Входит в комнату.'],
      ['I arrive *in* London, *at* the airport.', 'Приезжаю в Лондон, в аэропорт.', 'город — in, точка — at'],
      ['*by* bus, *by* car, *on* foot', 'на автобусе, на машине, пешком', 'but: on the bus'],
    ]));
    h += sec('Глагол + предлог (постоянные)', tbl(['русское', 'английское'], [
      ['слушать музыку', 'listen *to* music'],
      ['ждать автобус', 'wait *for* the bus'],
      ['смотреть на картину', 'look *at* the picture'],
      ['жениться на Анне', 'marry Anna (✗ married with)'],
      ['обсудить план', 'discuss the plan (✗ about)'],
      ['зависеть от погоды', 'depend *on* the weather'],
      ['платить за кофе', 'pay *for* coffee'],
    ]));
    h += sec('Фразовые глаголы', ex([
      ['*Turn off* the light. = *Turn* it *off*.', 'Выключи свет.', 'местоимение — между'],
      ['*Look after* the child. *Look up* a word.', 'Присматривай за ребёнком. Найди слово.'],
      ['*Give up*, *find out*, *carry on*, *set up*', 'сдаться, выяснить, продолжать, создать'],
      ['*Get up*, *take off*, *put on*', 'вставать, снимать (самолёт взлетает), надевать'],
    ]) + p('Фразовый глагол — глагол + частица, значение часто новое. С дополнением бывают два порядка: turn *the light* off / turn off *the light*, но с местоимением — только turn *it* off.'));
    h += sec('Ловушки для русского', ul([
      '✗ listen music → *listen to music.* ✗ wait the bus → *wait for the bus.*',
      '✗ discuss about → *discuss the plan.* ✗ married with → *married to / marry sb.*',
      '✗ on tomorrow, in this week → *tomorrow, this week.* Предлога перед this, next, last, every нет.',
      '«На автобусе» — *by bus* (способ) или *on the bus* (в автобусе); ✗ with bus.',
      '✗ turn off it → *turn it off.*',
    ]));
    h += quiz([
      ['В понедельник.', 'On Monday.'],
      ['В мае.', 'In May.'],
      ['В пять часов.', 'At five o’clock.'],
      ['Он на работе.', 'He is at work.'],
      ['Я еду на автобусе.', 'I go by bus.'],
      ['Я слушаю музыку.', 'I’m listening to music.'],
      ['Выключи свет.', 'Turn off the light.', 'или Turn it off'],
      ['Мы обсудили план.', 'We discussed the plan.'],
    ]) + src(S);
    return h;
  }

  /* 14 — относительные */
  function relHtml() {
    let h = lead('Английское «который» — who (о людях), which (о вещах) или that (о тех и других). Запятая зависит от смысла: если придаточное нужно, чтобы понять, о ком речь, — без запятой; если это добавка — в запятых. В русском запятые ставят всегда.');
    h += sec('Схема', tbl(['слово', 'о ком, чём', 'пример'], [
      ['*who*', 'люди', 'The man *who* called is my brother.'],
      ['*which*', 'вещи', 'The book *which* I read was good.'],
      ['*that*', 'люди и вещи (без запятой)', 'The book *that* I read…'],
      ['*whose*', 'чей', 'The girl *whose* mother is a teacher'],
      ['*where / when*', 'место / время', 'The city *where* I was born'],
    ]));
    h += sec('Без запятой: нужное', ex([
      ['The man *who called* is my brother.', 'Человек, который позвонил, — мой брат.', 'иначе непонятно, какой человек'],
      ['The book (*that*) I’m reading is interesting.', 'Книга, которую я читаю, интересная.', 'that можно опустить'],
      ['The city *where* I was born is small.', 'Город, где я родился, маленький.'],
      ['The man (*who*) I spoke to', 'Человек, с которым я говорил', 'предлог — в конце'],
    ]));
    h += sec('С запятыми: добавка', ex([
      ['My brother, *who* lives in Paris, is a doctor.', 'Мой брат, который живёт в Париже, врач.', 'брат один — это дополнение'],
      ['London, *which* is huge, is expensive.', 'Лондон, который огромен, дорог.'],
      ['He passed the exam, *which* surprised me.', 'Он сдал экзамен, что меня удивило.', 'which — ко всему сказанному'],
    ]) + p('В запятых that не употребляется: ✗ My brother, that lives in Paris. Опустить слово нельзя.'));
    h += sec('Когда можно опустить', ex([
      ['The book (that) I read — ✓', 'Книга, которую я читал', 'это дополнение — можно'],
      ['The man (who) I saw — ✓', 'Человек, которого я видел'],
      ['The man *who* called — ✗ The man called', 'подлежащее — нельзя'],
    ]));
    h += sec('Ловушки для русского', ul([
      '✗ The man which called → *who* (о людях). ✗ The book what I read → *that / which* (what — не «который»).',
      '✗ The book that I read *it* → *The book that I read.* Лишнее местоимение не нужно (по-русски и по-английски; по-гречески — в других случаях).',
      'Запятые: ✗ The man, who called, is my brother → *The man who called is my brother.* (брат — нужное уточнение).',
      '«Всё, что ты сказал» — *everything (that)* you said; «то, что» — *what*: What you said is true.',
      '«Чей» — *whose*, не «of which».',
    ]) + link('en-q', 'Вопросы и порядок слов'));
    h += quiz([
      ['Книга, которую я читаю, интересная.', 'The book I’m reading is interesting.', 'или that I’m reading'],
      ['Человек, который позвонил, мой брат.', 'The man who called is my brother.'],
      ['Мой брат, который живёт в Париже, врач.', 'My brother, who lives in Paris, is a doctor.'],
      ['Это девочка, чья мама учитель.', 'This is the girl whose mother is a teacher.'],
      ['Город, где я родился.', 'The city where I was born.'],
      ['Человек, с которым я говорил.', 'The man I spoke to.'],
      ['Он сдал экзамен, что меня удивило.', 'He passed the exam, which surprised me.'],
      ['Всё, что ты сказал.', 'Everything you said.', 'или everything that you said'],
    ]) + src(S);
    return h;
  }

  /* 15 — степени сравнения и порядок прилагательных */
  function cmpHtml() {
    let h = lead('Сравнительная степень: короткое прилагательное — *-er*, длинное — *more*. Превосходная: *-est* или *most*, с артиклем the. Прилагательное не согласуется с существительным, но стоит перед ним в определённом порядке.');
    h += sec('Схема', tbl(['', 'сравнительная', 'превосходная'], [
      ['короткие (1 слог)', 'tall → tall*er*', 'the tall*est*'],
      ['на -y', 'happy → happ*ier*', 'the happ*iest*'],
      ['с удвоением', 'big → big*ger*', 'the big*gest*'],
      ['длинные', '*more* interesting', 'the *most* interesting'],
      ['good', 'better', 'the best'],
      ['bad', 'worse', 'the worst'],
      ['far, little, much', 'further, less, more', 'the furthest, the least, the most'],
    ]));
    h += sec('Сравниваем', ex([
      ['He is tall*er than* me.', 'Он выше меня.', 'than = чем (в разговоре me, строго — than I am)'],
      ['She is *as* tall *as* I am.', 'Она такая же высокая, как я.', 'as … as'],
      ['It is *not as* big *as* London.', 'Не такой большой, как Лондон.'],
      ['This is *the most interesting* film *in* the world.', 'Самый интересный фильм в мире.', 'the most; in + место, of + группа'],
      ['*The more* you read, *the better* you understand.', 'Чем больше читаешь, тем лучше понимаешь.'],
      ['It’s getting *colder and colder*.', 'Становится всё холоднее.'],
      ['This book is *less* interesting.', 'Эта книга менее интересная.'],
    ]));
    h += sec('Порядок прилагательных', tbl(['', 'порядок'], [
      ['мнение', 'beautiful, nice'],
      ['размер', 'big, small'],
      ['возраст', 'old, new'],
      ['форма, цвет', 'round, red'],
      ['происхождение, материал', 'Greek, wooden'],
      ['назначение', 'a *sleeping* bag'],
    ]) + ex([
      ['a *beautiful big old* house', 'красивый большой старый дом'],
      ['a *small round wooden* table', 'маленький круглый деревянный стол'],
      ['two *nice Greek* friends', 'два симпатичных греческих друга'],
    ]) + p('Слов подряд — два-три; четыре и больше звучит тяжело. Прилагательные не склоняются: a good boy, good boys.'));
    h += sec('Ловушки для русского', ul([
      '✗ more better, more bigger → *better, bigger.* Или -er, или more — не оба.',
      '✗ taller that me → *taller than me.* ✗ so tall like me → *as tall as me.*',
      '✗ the most tall → *the tallest.* ✗ one of the tallest student → *students.*',
      '✗ a red big house → *a big red house.* Свободного порядка, как в русском, нет.',
      '✗ blues eyes → *blue eyes.* Прилагательное не меняется по числу.',
    ]));
    h += quiz([
      ['Он выше меня.', 'He is taller than me.'],
      ['Это самый интересный фильм.', 'This is the most interesting film.'],
      ['Она такая же высокая, как я.', 'She is as tall as I am.'],
      ['Погода лучше, чем вчера.', 'The weather is better than yesterday.'],
      ['Чем больше, тем лучше.', 'The more, the better.'],
      ['Красивый большой старый дом.', 'A beautiful big old house.'],
      ['Эта книга менее интересная.', 'This book is less interesting.'],
      ['Он самый высокий в классе.', 'He is the tallest in the class.'],
    ]) + src(S);
    return h;
  }

  const CHAPTERS = [
    ['en-pres', 'Present Simple и Continuous', 'works — is working: привычка, факт, сейчас; глаголы без -ing', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2'],
    ['en-past', 'Past Simple и Present Perfect', 'I saw — I have seen: когда названо время, а когда важен результат', 'M12 4a8 8 0 1 0 8 8M12 8v4l3 2M20 4v4h-4'],
    ['en-flow', 'Past Continuous и Past Perfect', 'was cooking, had left — на фоне чего и что раньше; used to', 'M4 12h6l3-6 3 12 2-6h2'],
    ['en-fut', 'Будущее', 'will, going to, Present Continuous, Simple — после when не will', 'M4 12h13M13 6l6 6-6 6'],
    ['en-mod', 'Модальные: can, must, should', 'can, may, must, have to, should — нельзя и не нужно разные', 'M6 5h12v8H6zM9 19h6M12 13v6'],
    ['en-cnd', 'Условные и I wish', 'if … will, if … would, if … had — три типа; unless', 'M6 5h12l-2 14H8zM9 9h6'],
    ['en-pas', 'Страдательный залог', 'is made, was built, has been found; have it done', 'M17 7H7l3-3M7 17h10l-3 3'],
    ['en-rep', 'Косвенная речь', 'He said he was tired — сдвиг времён; say и tell; вопросы', 'M5 6h14v9H9l-4 4z'],
    ['en-inf', 'Инфинитив или -ing', 'enjoy doing, decide to do, stop doing / to do', 'M5 12h4l2-5 3 10 2-5h3'],
    ['en-q', 'Вопросы и порядок слов', 'do / does / did, косвенные вопросы, it и there is', 'M9 9a3 3 0 1 1 4 3c-1 1-1 2-1 3M12 19v.01'],
    ['en-rel', 'Относительные: who, which, that', 'который, чей — запятая или нет; когда опустить', 'M5 7h6v6H5zM13 11h6v6h-6zM11 10h2'],
    ['en-art', 'Артикли a / an / the', 'a — один из многих, the — известный, нет артикля — общее', 'M5 5h14M12 5v14M8 19h8'],
    ['en-cnt', 'Исчисляемые и неисчисляемые', 'much / many, some / any, few / little; news, advice — нельзя считать', 'M5 7h14M5 12h14M5 17h8'],
    ['en-prep', 'Предлоги и фразовые глаголы', 'in / on / at, listen to, turn off — в, на, с, без', 'M4 12h16M14 6l6 6-6 6'],
    ['en-cmp', 'Степени сравнения и порядок прилагательных', 'taller, more interesting, the best; a big red house', 'M5 19h3V9H5zM11 19h3V5h-3zM17 19h3v-7h-3z'],
  ];
  const F = { 'en-art': artHtml, 'en-pres': presHtml, 'en-past': pastHtml, 'en-flow': flowHtml, 'en-fut': futHtml, 'en-mod': modHtml, 'en-cnd': cndHtml,
    'en-pas': pasHtml, 'en-rep': repHtml, 'en-inf': infHtml, 'en-q': qHtml, 'en-cnt': cntHtml, 'en-prep': prepHtml, 'en-rel': relHtml, 'en-cmp': cmpHtml };
  const chapterHtml = ch => (F[ch] || (() => ''))();
  return { CHAPTERS, chapterHtml };
})();
if (typeof window !== 'undefined') window.EnSprav = EnSprav;
if (typeof module !== 'undefined') module.exports = EnSprav;
