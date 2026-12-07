// «Ректор: битва вузов» — тестовая версия Mini App (Плешка против МГУ).
// Прогресс игрока хранится в Telegram CloudStorage, вне Telegram — в localStorage.
(function () {
  'use strict';
  var tg = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData ? window.Telegram.WebApp : null;
  if (tg) { tg.ready(); tg.expand(); try { tg.setHeaderColor('#FFF4E6'); tg.setBackgroundColor('#FFF4E6'); } catch (e) {} }
  var tgUser = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;

  // ---------- Вузы ----------
  var UNIS = {
    reu: { short:'Плешка', badge:'Пл', full:'РЭУ им. Г. В. Плеханова', color:'#FF6B1A', shadow:'#C2470A', main:'главном корпусе', rival:'msu' },
    msu: { short:'МГУ', badge:'МГУ', full:'МГУ им. М. В. Ломоносова', color:'#2F6FE4', shadow:'#1C4BA8', main:'ГЗ', rival:'reu' }
  };
  var SOON = [['Финашка', 'Финансовый университет'], ['Вышка', 'НИУ ВШЭ'], ['Бауманка', 'МГТУ им. Баумана'], ['МАИ', 'Московский авиационный']];

  var STATS = [['budget', 'Бюджет'], ['rep', 'Репутация'], ['quality', 'Качество'], ['happy', 'Довольство'], ['science', 'Наука'], ['staff', 'Кадры']];
  var STAT_NAME = {}; STATS.forEach(function (s) { STAT_NAME[s[0]] = s[1]; });

  var BUILDINGS = [
    { id:'dorm', name:'Общежитие', stat:'happy', icon:'🛏️' },
    { id:'lib', name:'Библиотека', stat:'quality', icon:'📚' },
    { id:'lab', name:'Лаборатория', stat:'science', icon:'🔬' },
    { id:'canteen', name:'Столовая', stat:'happy', icon:'🍲' },
    { id:'admission', name:'Приёмная комиссия', stat:'rep', icon:'🎓' }
  ];
  function upgradeCost(lvl) { return [0, 120, 260, 480, 800][lvl] || 0; }

  // ---------- Ситуации ----------
  // base — насколько хорош вариант сам по себе, dep — от какого показателя зависит исход,
  // need — что нужно, чтобы вариант был доступен, eff — как меняются показатели.
  var SITS = [
    { id:'heat', title:'В общаге нет отопления', tag:'Срочно', text:'Студенты пишут в чат потока, кто-то уже снимает сторис. Подрядчик обещает приехать «на днях».', opts:[
      { t:'Срочный ремонт за счёт бюджета', h:'Зависит от бюджета', base:72, dep:'budget', eff:{ budget:-8, happy:6 }, good:'Ремонт сделали за ночь. В чате потока пишут «ректор красавчик».', bad:'Денег хватило только на половину труб — греет через этаж.' },
      { t:'Переселить в другую общагу', h:'Нужна общага ур. 2', base:66, need:{ b:'dorm', lvl:2 }, dep:'happy', eff:{ happy:3 }, good:'Переехали без драмы, а кто-то даже рад новым соседям.', bad:'Переезд превратился в квест с коробками, студенты ворчат.' },
      { t:'Раздать обогреватели', h:'Дёшево, но может аукнуться', base:48, dep:'quality', eff:{ budget:-2 }, good:'Тепло и уютно, пробки выдержали.', bad:'На третьем этаже выбило пробки, общага в темноте.' },
      { t:'Свалить всё на подрядчика', h:'Зависит от репутации', base:30, dep:'rep', eff:{ rep:-4 }, good:'Подрядчик испугался огласки и приехал за час.', bad:'Сторис разлетелись, в комментах спрашивают, где ректор.' } ] },
    { id:'poach', title:'Профессора переманивает {rival}', tag:'Кадры', text:'Любимый преподаватель матана получил оффер от {rival}. Студенты уже пишут петицию «Не отдадим!».', opts:[
      { t:'Поднять зарплату', h:'Зависит от бюджета', base:70, dep:'budget', eff:{ budget:-6, staff:6 }, good:'Профессор остаётся и обещает новый спецкурс.', bad:'Прибавки не хватило — он уходит в {rival}.' },
      { t:'Дать свою лабораторию', h:'Нужна лаборатория ур. 2', base:78, need:{ b:'lab', lvl:2 }, dep:'science', eff:{ science:5, staff:4 }, good:'Своя лаборатория перевесила любые офферы.', bad:'Лаборатория оказалась складом с одним микроскопом.' },
      { t:'Поговорить по душам', h:'Зависит от репутации', base:52, dep:'rep', eff:{ staff:2 }, good:'Разговор за чаем решил всё. Остаётся.', bad:'Вежливо выслушал и всё равно ушёл.' },
      { t:'Пусть уходит', h:'Сэкономишь, но студенты расстроятся', base:22, dep:'staff', eff:{ budget:3, happy:-5, staff:-6 }, good:'Нашли замену не хуже — повезло.', bad:'Петиция собрала 3 000 подписей, и все злые.' } ] },
    { id:'canteen', title:'Очередь в столовую на 40 минут', tag:'Быт', text:'Пара длится 90 минут, перерыв 20. Студенты едят на лекциях, преподаватели недовольны.', opts:[
      { t:'Открыть вторую линию раздачи', h:'Нужна столовая ур. 2', base:76, need:{ b:'canteen', lvl:2 }, dep:'happy', eff:{ happy:6 }, good:'Очередь исчезла, а сырники стали легендой.', bad:'Вторая линия есть, а поваров нет.' },
      { t:'Поставить автоматы с едой', h:'Зависит от бюджета', base:62, dep:'budget', eff:{ budget:-5, happy:3 }, good:'Автоматы опустошают за час, но очереди нет.', bad:'Автоматы съедают купюры и не отдают шоколадки.' },
      { t:'Удлинить большой перерыв', h:'Зависит от качества', base:55, dep:'quality', eff:{ quality:-2, happy:4 }, good:'Все успевают поесть и даже поспать.', bad:'Пары заканчиваются в 21:00, все в шоке.' },
      { t:'Пусть носят ссобойки', h:'Бесплатно', base:25, dep:'rep', eff:{ happy:-4 }, good:'Внезапно стало модно — контейнеры с наклейками вуза.', bad:'Мем «ректор советует доширак» уже в каждом чате.' } ] },
    { id:'meme', title:'Мем про ректора разлетелся', tag:'Репутация', text:'В «Подслушано» вирусится мем, где тебя сравнивают с котом, который сидит на клавиатуре бюджета.', opts:[
      { t:'Ответить своим мемом', h:'Зависит от репутации', base:74, dep:'rep', eff:{ rep:5, happy:3 }, good:'Твой ответ набрал в три раза больше лайков. Ректор на волне.', bad:'Шутка не зашла. Кринж зафиксирован.' },
      { t:'Провести открытую встречу', h:'Зависит от довольства', base:64, dep:'happy', eff:{ rep:3, happy:2 }, good:'Пришли 300 человек, задали вопросы, ушли довольные.', bad:'Пришли 5 человек и один кот.' },
      { t:'Попросить удалить', h:'Рискованно', base:28, dep:'rep', eff:{ rep:-5 }, good:'Админ удалил, никто не заметил.', bad:'Эффект Стрейзанд: теперь мем видели все.' },
      { t:'Игнорировать', h:'Само пройдёт?', base:45, dep:'quality', eff:{}, good:'Через два дня все забыли.', bad:'Мем стал стикерпаком.' } ] },
    { id:'inspect', title:'Через 3 дня проверка', tag:'Срочно', text:'Пришло письмо: комиссия проверит документы, аудитории и библиотеку. Половина журналов — в бумажном хаосе.', opts:[
      { t:'Аврал: все разбирают документы', h:'Зависит от кадров', base:68, dep:'staff', eff:{ staff:-2, quality:4 }, good:'Комиссия ушла с улыбкой и пожеланием «так держать».', bad:'Половину нашли, вторую половину съел принтер.' },
      { t:'Показать обновлённую библиотеку', h:'Нужна библиотека ур. 2', base:80, need:{ b:'lib', lvl:2 }, dep:'quality', eff:{ quality:5, rep:3 }, good:'Комиссия задержалась в библиотеке на час. Восторг.', bad:'Новая библиотека, но в ней почему-то идёт ремонт.' },
      { t:'Нанять консультантов', h:'Зависит от бюджета', base:60, dep:'budget', eff:{ budget:-7, quality:3 }, good:'Консультанты знали все вопросы заранее.', bad:'Консультанты выставили счёт и пропали.' },
      { t:'Надеяться на лучшее', h:'Ну а вдруг', base:20, dep:'rep', eff:{ rep:-4 }, good:'Комиссия перепутала вуз и ушла. Чудо.', bad:'Выговор и повторная проверка через месяц.' } ] },
    { id:'grant', title:'Шанс на большой грант', tag:'Наука', text:'Фонд готов дать грант на исследования, но нужно софинансирование и сильная команда. Заявки — до пятницы.', opts:[
      { t:'Вложиться и подать заявку', h:'Зависит от науки', base:70, dep:'science', eff:{ budget:-5, science:7 }, good:'Грант ваш! Про вуз пишут в новостях.', bad:'Заявку отклонили, деньги на подготовку ушли.' },
      { t:'Собрать команду из студентов', h:'Зависит от довольства', base:58, dep:'happy', eff:{ science:4, happy:3 }, good:'Студенты сделали заявку лучше профессоров.', bad:'Половина команды ушла на сессию.' },
      { t:'Подать с партнёром — {rival}', h:'Зависит от репутации', base:62, dep:'rep', eff:{ rep:2, science:3 }, good:'Неожиданный союз сработал, грант делите пополам.', bad:'{rival} забрал всё себе. Классика.' },
      { t:'Пропустить в этот раз', h:'Без риска', base:40, dep:'budget', eff:{ budget:2 }, good:'Сэкономили силы для следующего конкурса.', bad:'Конкурент получил грант и хвастается.' } ] },
    { id:'opendoor', title:'День открытых дверей', tag:'Абитуриенты', text:'{rival} устраивает свой день открытых дверей в ту же субботу. Абитуриенты выбирают, куда ехать.', opts:[
      { t:'Сделать квест по кампусу', h:'Нужна приёмная комиссия ур. 2', base:78, need:{ b:'admission', lvl:2 }, dep:'happy', eff:{ rep:6 }, good:'Квест прошли 800 школьников. Очередь стояла до метро.', bad:'Квест оказался слишком сложным, половина заблудилась.' },
      { t:'Позвать звёздных выпускников', h:'Зависит от репутации', base:68, dep:'rep', eff:{ rep:5, budget:-3 }, good:'Выпускники собрали полный зал и устроили автограф-сессию.', bad:'Звезда опоздала на два часа.' },
      { t:'Бесплатная пицца всем', h:'Зависит от бюджета', base:56, dep:'budget', eff:{ budget:-6, happy:2 }, good:'Пицца решает. Абитуриенты в восторге.', bad:'Пиццы не хватило уже к полудню.' },
      { t:'Перенести на воскресенье', h:'Уступить конкуренту', base:30, dep:'rep', eff:{ rep:-3 }, good:'В воскресенье пришли все, кто не успел к {rival}.', bad:'В воскресенье пришли 12 человек и родители.' } ] },
    { id:'lift', title:'Сломался лифт в {main}', tag:'Быт', text:'Пары на 9-м этаже, лифт стоит. Студенты поднимаются пешком и опаздывают.', opts:[
      { t:'Вызвать аварийную службу', h:'Зависит от бюджета', base:70, dep:'budget', eff:{ budget:-4, happy:3 }, good:'Починили за два часа. Все успели на вторую пару.', bad:'Служба приехала, посмотрела и уехала за деталью.' },
      { t:'Перенести пары на нижние этажи', h:'Зависит от кадров', base:62, dep:'staff', eff:{ quality:-1, happy:3 }, good:'Расписание переделали за утро, все довольны.', bad:'Три группы оказались в одной аудитории.' },
      { t:'Объявить «день кардио»', h:'Смешно, но рискованно', base:38, dep:'rep', eff:{ happy:-2 }, good:'Неожиданно зашло, сделали челлендж в сторис.', bad:'Шутку не оценили, особенно преподаватели.' },
      { t:'Подождать до понедельника', h:'Бесплатно', base:18, dep:'happy', eff:{ happy:-5 }, good:'Лифт сам заработал. Магия.', bad:'Неделя пешком — рейтинг довольства летит вниз.' } ] },
    { id:'night', title:'Просят круглосуточную библиотеку', tag:'Сессия', text:'До сессии две недели. Студсовет просит открыть библиотеку на ночь, охрана против.', opts:[
      { t:'Открыть читальный зал 24/7', h:'Нужна библиотека ур. 2', base:80, need:{ b:'lib', lvl:2 }, dep:'quality', eff:{ quality:4, happy:5 }, good:'Ночной читальный зал стал самым популярным местом в вузе.', bad:'К трём ночи там спали все, включая охрану.' },
      { t:'Открыть до полуночи', h:'Зависит от кадров', base:66, dep:'staff', eff:{ happy:3, budget:-2 }, good:'Компромисс устроил всех.', bad:'Никто не захотел работать вечером.' },
      { t:'Сделать онлайн-библиотеку', h:'Зависит от бюджета', base:58, dep:'budget', eff:{ budget:-4, quality:3 }, good:'Доступ к учебникам 24/7 прямо с телефона.', bad:'Сайт лёг в первую же ночь.' },
      { t:'Отказать', h:'Охрана довольна', base:24, dep:'rep', eff:{ happy:-4 }, good:'Студенты пошли в коворкинг и не обиделись.', bad:'Студсовет устроил пикет с подушками.' } ] },
    { id:'blogger', title:'Блогер хочет снять ролик', tag:'Репутация', text:'Миллионник просит снять «один день из жизни студента» прямо в кампусе. Обещает показать «как есть».', opts:[
      { t:'Разрешить и устроить экскурсию', h:'Зависит от качества', base:66, dep:'quality', eff:{ rep:6 }, good:'Ролик набрал 2 млн просмотров, абитуриенты в восторге.', bad:'В кадр попала очередь в столовую. Целиком.' },
      { t:'Разрешить, но с куратором', h:'Зависит от кадров', base:60, dep:'staff', eff:{ rep:3 }, good:'Получилось красиво и без сюрпризов.', bad:'Куратор попал в кадр с недовольным лицом, теперь он мем.' },
      { t:'Предложить снять с {rival}', h:'Батл вузов', base:55, dep:'rep', eff:{ rep:4, happy:2 }, good:'Батл кампусов — и вы выиграли голосование!', bad:'Голосование выиграл {rival}.' },
      { t:'Отказать', h:'Без риска', base:35, dep:'rep', eff:{ rep:-2 }, good:'Блогер снял {rival}, но там всё было скучно.', bad:'Блогер снял ролик «Почему меня не пустили».' } ] },
    { id:'wifi', title:'Wi-Fi лежит в аудиториях', tag:'Срочно', text:'Онлайн-тест через час, а Wi-Fi в половине корпусов не работает. Айтишник в отпуске.', opts:[
      { t:'Срочно вызвать подрядчика', h:'Зависит от бюджета', base:68, dep:'budget', eff:{ budget:-5, quality:2 }, good:'Сеть подняли за 40 минут, тест прошёл.', bad:'Подрядчик перезагрузил роутер и выставил счёт.' },
      { t:'Перенести тест на завтра', h:'Зависит от кадров', base:60, dep:'staff', eff:{ happy:2 }, good:'Студенты получили ещё день на подготовку и рады.', bad:'Преподаватели возмущены: всё расписание поехало.' },
      { t:'Раздать мобильный интернет', h:'Нужна лаборатория ур. 2', base:72, need:{ b:'lab', lvl:2 }, dep:'science', eff:{ science:2, happy:3 }, good:'Модемы из лаборатории спасли тест.', bad:'Модемов хватило на одну группу.' },
      { t:'Писать тест на бумаге', h:'Олдскул', base:40, dep:'quality', eff:{ quality:-1 }, good:'Ретро-тест прошёл на ура, никто не списал.', bad:'Проверять 600 бумажных тестов будут неделю.' } ] },
    { id:'sport', title:'Сборная вуза в финале', tag:'Спорт', text:'Баскетбольная команда вышла в финал студенческой лиги против {rival}. Нужны деньги на форму и автобус для фанатов.', opts:[
      { t:'Оплатить форму и автобус', h:'Зависит от бюджета', base:70, dep:'budget', eff:{ budget:-5, happy:5, rep:2 }, good:'Победа! Трибуны пели гимн вуза.', bad:'Проиграли в овертайме, но фанаты были громче всех.' },
      { t:'Объявить сбор среди выпускников', h:'Зависит от репутации', base:64, dep:'rep', eff:{ rep:3, happy:3 }, good:'Выпускники собрали деньги за вечер и сами приехали болеть.', bad:'Собрали на форму, на автобус не хватило.' },
      { t:'Трансляция в актовом зале', h:'Зависит от довольства', base:58, dep:'happy', eff:{ happy:4 }, good:'Актовый зал битком, атмосфера как на стадионе.', bad:'Трансляция зависла на последней минуте.' },
      { t:'Пусть едут сами', h:'Бесплатно', base:22, dep:'happy', eff:{ happy:-4 }, good:'Доехали на электричке и всё равно победили.', bad:'Команда обиделась и проиграла.' } ] }
  ];

  // ---------- Состояние ----------
  var KEY = 'rector_state_v1', S = null;
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function weekKey() { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); var w1 = new Date(d.getFullYear(), 0, 4); return d.getFullYear() + '-W' + pad(1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7)); }
  function fresh(uni) {
    return { uni:uni, coins:50, rating:300, stats:{ budget:55, rep:50, quality:52, happy:45, science:48, staff:55 },
      b:{ dorm:1, lib:1, lab:1, canteen:1, admission:1 }, day:today(), solved:{}, week:weekKey(), wp:0, wsolved:0, wcoins:0, total:0, best:0 };
  }
  function normalize() {
    if (S.day !== today()) { S.day = today(); S.solved = {}; }
    if (S.week !== weekKey()) { S.week = weekKey(); S.wp = 0; S.wsolved = 0; S.wcoins = 0; }
  }
  function save() {
    var v = JSON.stringify(S);
    try { localStorage.setItem(KEY, v); } catch (e) {}
    if (tg && tg.CloudStorage) try { tg.CloudStorage.setItem(KEY, v); } catch (e) {}
  }
  function load(cb) {
    var local = null;
    try { local = localStorage.getItem(KEY); } catch (e) {}
    if (tg && tg.CloudStorage && tg.isVersionAtLeast && tg.isVersionAtLeast('6.9')) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; cb(local); } }, 2500);
      try { tg.CloudStorage.getItem(KEY, function (err, val) { if (done) return; done = true; clearTimeout(t); cb(!err && val ? val : local); }); }
      catch (e) { done = true; clearTimeout(t); cb(local); }
    } else cb(local);
  }

  // ---------- Игровая математика ----------
  function mult() { return Math.round((1 + Math.min(1, Math.max(0, S.rating) / 1000)) * 100) / 100; }
  function rankName(r) { return r < 200 ? 'Врио ректора' : r < 400 ? 'Молодой ректор' : r < 600 ? 'Опытный ректор' : r < 800 ? 'Заслуженный ректор' : 'Легендарный ректор'; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function seeded(str) { var x = 7; for (var i = 0; i < str.length; i++) x = (x * 31 + str.charCodeAt(i)) % 2147483647; return function () { x = (x * 16807) % 2147483647; return x / 2147483647; }; }
  function todaysSits() {
    var r = seeded(S.day + S.uni), pool = SITS.slice(), out = [];
    while (out.length < 4 && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    return out;
  }
  function fill(s) { var U = UNIS[S.uni]; return s.replace(/\{rival\}/g, UNIS[U.rival].short).replace(/\{main\}/g, U.main); }
  function optAvailable(o) { return !o.need || S.b[o.need.b] >= o.need.lvl; }
  function resolve(sit, o) {
    var r = Math.random(), dep = S.stats[o.dep] || 50;
    var score = Math.round(clamp(o.base + (dep - 50) * 0.45 + (r - 0.5) * 26, 3, 99));
    var good = score >= 50;
    var base = score >= 85 ? 120 : score >= 70 ? 90 : score >= 50 ? 55 : 0;
    var m = mult(), coins = Math.round(base * m);
    var dRating = Math.round((score - 50) / 2.5);
    var eff = {};
    Object.keys(o.eff).forEach(function (k) { eff[k] = o.eff[k]; });
    eff.happy = (eff.happy || 0) + (good ? 1 : -2);
    eff.rep = (eff.rep || 0) + (score >= 80 ? 2 : good ? 0 : -2);
    Object.keys(eff).forEach(function (k) { S.stats[k] = clamp(S.stats[k] + eff[k], 0, 100); if (!eff[k]) delete eff[k]; });
    var before = S.rating;
    S.rating = clamp(S.rating + dRating, 0, 1000);
    S.coins += coins;
    S.solved[sit.id] = { score:score, coins:coins };
    S.wsolved += 1; S.total += 1;
    S.wp += 10 + (good ? Math.round(score / 5) : 0);
    S.best = Math.max(S.best, score);
    save();
    return { score:score, good:good, base:base, m:m, coins:coins, before:before, after:S.rating, eff:eff, text:fill(good ? o.good : o.bad) };
  }

  // ---------- Отрисовка ----------
  var app = document.getElementById('app'), screen = 'main', ctx = {};
  function h(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function coinIcon(sz) { sz = sz || 20; return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#FFC21A"/><circle cx="10" cy="10" r="5.5" fill="none" stroke="#D98E00" stroke-width="2"/></svg>'; }
  function haptic(kind) { if (!tg || !tg.HapticFeedback) return; try { if (kind === 'ok' || kind === 'error') tg.HapticFeedback.notificationOccurred(kind === 'ok' ? 'success' : 'error'); else tg.HapticFeedback.impactOccurred('light'); } catch (e) {} }

  function header() {
    var U = UNIS[S.uni];
    return '<header class="top"><div class="who"><div class="badge" style="background:' + U.color + ';box-shadow:0 4px 0 ' + U.shadow + '">' + U.badge + '</div>' +
      '<div><div class="muted sm">Ректор ' + h(U.short === 'МГУ' ? 'МГУ' : 'Плешки') + '</div><div class="b">' + rankName(S.rating) + '</div></div></div>' +
      '<div class="wallet">' + coinIcon() + '<b>' + fmt(S.coins) + '</b><span class="mult">×' + mult().toFixed(2) + '</span></div></header>';
  }
  function tabs() {
    var T = [['main', 'Главная', '🏛️'], ['campus', 'Кампус', '🏗️'], ['rating', 'Рейтинг', '🏆'], ['profile', 'Профиль', '👤']];
    return '<nav class="tabs">' + T.map(function (t) { return '<button data-go="' + t[0] + '" class="' + (screen === t[0] ? 'on' : '') + '"><span>' + t[2] + '</span>' + t[1] + '</button>'; }).join('') + '</nav>';
  }
  function statBars() {
    return '<div class="stats">' + STATS.map(function (s) {
      var v = S.stats[s[0]], col = v < 35 ? '#E5484D' : v < 60 ? '#FFB01A' : '#2DB36B';
      return '<div class="stat"><div class="row"><span>' + s[1] + '</span><b>' + v + '</b></div><div class="bar"><i style="width:' + v + '%;background:' + col + '"></i></div></div>';
    }).join('') + '</div>';
  }

  function render() {
    normalize();
    var html = '';
    if (!S.uni) html = viewOnboarding();
    else if (screen === 'sit') html = viewSituation();
    else if (screen === 'outcome') html = viewOutcome();
    else html = header() + ({ main:viewMain, campus:viewCampus, rating:viewRating, profile:viewProfile }[screen] || viewMain)() + tabs();
    app.innerHTML = html;
    app.scrollTop = 0; window.scrollTo(0, 0);
    if (tg && tg.BackButton) { if (screen === 'sit') tg.BackButton.show(); else tg.BackButton.hide(); }
  }

  function viewOnboarding() {
    var sel = ctx.pick || 'reu';
    return '<div class="pad onb"><div class="logo">РЕКТОР<small>битва вузов</small></div>' +
      '<h1>За какой вуз будешь рубиться?</h1><p class="muted">Станешь ректором. Каждое твоё решение приносит очки всему вузу в битве недели.</p>' +
      '<div class="unis">' + Object.keys(UNIS).map(function (k) {
        var U = UNIS[k];
        return '<button class="uni ' + (sel === k ? 'on' : '') + '" data-pick="' + k + '" style="--c:' + U.color + '"><div class="badge" style="background:' + U.color + ';box-shadow:0 4px 0 ' + U.shadow + '">' + U.badge + '</div><div><b>' + U.short + '</b><div class="muted sm">' + U.full + '</div></div></button>';
      }).join('') + SOON.map(function (s) { return '<div class="uni soon"><div class="badge grey">?</div><div><b>' + s[0] + '</b><div class="muted sm">' + s[1] + ' · скоро</div></div></div>'; }).join('') + '</div>' +
      '<p class="muted sm center">Тестовый сезон: Плешка против МГУ. Сменить вуз можно будет раз в семестр.</p>' +
      '<button class="cta" data-start="' + sel + '" style="background:' + UNIS[sel].color + ';box-shadow:0 5px 0 ' + UNIS[sel].shadow + '">Стать ректором ' + (sel === 'reu' ? 'Плешки' : 'МГУ') + '</button></div>';
  }

  function viewMain() {
    var U = UNIS[S.uni], list = todaysSits(), solved = list.filter(function (s) { return S.solved[s.id]; }).length;
    return '<div class="pad">' +
      '<section class="card hero" style="--c:' + U.color + '"><div><div class="muted sm">Твой вуз</div><div class="xl">' + U.short + '</div><div class="muted sm">' + U.full + '</div></div>' +
      '<button class="btn" data-map="1" style="background:' + U.color + ';box-shadow:0 4px 0 ' + U.shadow + '">Открыть 3D-карту</button></section>' +
      statBars() +
      '<div class="sec"><h2>Ситуации дня</h2><span class="muted sm">' + solved + ' из ' + list.length + '</span></div>' +
      list.map(function (s) {
        var r = S.solved[s.id];
        return '<button class="sit ' + (r ? 'done' : '') + '" data-sit="' + s.id + '"' + (r ? ' disabled' : '') + '><div><b>' + h(fill(s.title)) + '</b><div class="muted sm">' + s.tag + (r ? ' · решено: ' + r.score + '/100' + (r.coins ? ', +' + r.coins + ' монет' : '') : ' · до конца дня') + '</div></div><span class="chev">' + (r ? '✓' : '›') + '</span></button>';
      }).join('') +
      (solved === list.length ? '<p class="muted sm center">Все ситуации на сегодня решены. Новые — завтра.</p>' : '') +
      '<section class="card derby"><div class="eyebrow">ДЕРБИ ТЕСТОВОГО СЕЗОНА</div><div class="vs"><b>Плешка</b><span>vs</span><b>МГУ</b></div>' +
      '<div class="muted sm">Твой вклад в ' + U.short + ' на этой неделе: <b>' + fmt(S.wp) + '</b> очков</div></section></div>';
  }

  function viewSituation() {
    var sit = ctx.sit;
    return '<div class="pad"><button class="back" data-go="main">‹ Назад</button>' +
      '<div class="tag">' + sit.tag + '</div><h1>' + h(fill(sit.title)) + '</h1><p>' + h(fill(sit.text)) + '</p>' + statBars() +
      '<div class="opts">' + sit.opts.map(function (o, i) {
        var ok = optAvailable(o), need = o.need ? BUILDINGS.filter(function (b) { return b.id === o.need.b; })[0] : null;
        return '<button class="opt" data-opt="' + i + '"' + (ok ? '' : ' disabled') + '><span class="L">' + 'АБВГ'[i] + '</span><div><b>' + h(fill(o.t)) + '</b><div class="muted sm">' +
          (ok ? h(o.h) + (o.need ? ' — есть' : '') : 'Нужно: ' + need.name.toLowerCase() + ' ур. ' + o.need.lvl + ' — прокачай в кампусе') + '</div></div></button>';
      }).join('') + '</div><p class="muted sm center">Монеты дают только за хороший исход. Чем выше рейтинг ректора, тем больше множитель.</p></div>';
  }

  function viewOutcome() {
    var R = ctx.res, U = UNIS[S.uni];
    var label = R.score >= 85 ? 'Блестяще!' : R.score >= 70 ? 'Отлично!' : R.score >= 50 ? 'Неплохо' : 'Провал';
    var col = R.good ? '#2DB36B' : '#E5484D';
    return '<div class="pad outcome"><div class="score" style="--c:' + col + '"><b>' + R.score + '</b><span>из 100</span></div><h1 style="color:' + col + '">' + label + '</h1><p>' + h(R.text) + '</p>' +
      '<div class="card rows">' +
      '<div class="r"><span>Монеты</span><b>' + (R.coins ? '+' + R.coins + ' ' + coinIcon(16) : '0') + '</b></div>' +
      (R.coins ? '<div class="muted sm right">' + R.base + ' × ' + R.m.toFixed(2) + ' за рейтинг</div>' : '<div class="muted sm right">За плохой исход монет нет</div>') +
      '<div class="r"><span>Рейтинг ректора</span><b style="color:' + (R.after >= R.before ? '#2DB36B' : '#E5484D') + '">' + (R.after >= R.before ? '+' : '') + (R.after - R.before) + '</b></div><div class="muted sm right">' + R.before + ' → ' + R.after + '</div>' +
      Object.keys(R.eff).map(function (k) { var v = R.eff[k]; return '<div class="r"><span>' + STAT_NAME[k] + '</span><b style="color:' + (v > 0 ? '#2DB36B' : '#E5484D') + '">' + (v > 0 ? '+' : '') + v + '</b></div>'; }).join('') +
      '</div><div class="card"><div class="eyebrow">ЗАСЧИТАНО В ' + U.short.toUpperCase() + '</div><div class="muted sm">Решение добавило очков в битву недели. Твой вклад: <b>' + fmt(S.wp) + '</b></div></div>' +
      (R.coins ? '<h2>Куда вложить ' + R.coins + ' монет?</h2><div class="two"><button class="btn alt" data-go="campus">В свой кампус</button><button class="btn" data-donate="' + R.coins + '" style="background:' + U.color + ';box-shadow:0 4px 0 ' + U.shadow + '">За ' + U.short + ' в битву</button></div>' : '') +
      '<button class="btn ghost" data-go="main">' + (R.coins ? 'Решу позже' : 'На главную') + '</button></div>';
  }

  function viewCampus() {
    var U = UNIS[S.uni];
    return '<div class="pad"><div class="sec"><h2>Кампус ' + (S.uni === 'reu' ? 'Плешки' : 'МГУ') + '</h2><button class="link" data-map="1">3D-карта ›</button></div>' +
      '<p class="muted sm">Здания поднимают показатели и открывают новые варианты решений в ситуациях.</p>' +
      BUILDINGS.map(function (b) {
        var lvl = S.b[b.id], cost = upgradeCost(lvl), max = lvl >= 5;
        return '<div class="card bld"><div class="ic">' + b.icon + '</div><div class="grow"><b>' + b.name + '</b><div class="muted sm">ур. ' + lvl + ' · +' + STAT_NAME[b.stat].toLowerCase() + '</div>' +
          '<div class="lv">' + [1, 2, 3, 4, 5].map(function (i) { return '<i class="' + (i <= lvl ? 'on' : '') + '" style="' + (i <= lvl ? 'background:' + U.color : '') + '"></i>'; }).join('') + '</div></div>' +
          (max ? '<span class="muted sm">макс.</span>' : '<button class="btn sm" data-up="' + b.id + '"' + (S.coins < cost ? ' disabled' : '') + ' style="background:' + U.color + ';box-shadow:0 3px 0 ' + U.shadow + '">' + coinIcon(14) + ' ' + cost + '</button>') + '</div>';
      }).join('') + '</div>';
  }

  function viewRating() {
    var U = UNIS[S.uni];
    return '<div class="pad"><h2>Битва недели</h2>' +
      '<section class="card derby big"><div class="vs"><div><div class="badge" style="background:#FF6B1A;box-shadow:0 4px 0 #C2470A">Пл</div><b>Плешка</b></div><span>vs</span><div><div class="badge" style="background:#2F6FE4;box-shadow:0 4px 0 #1C4BA8">МГУ</div><b>МГУ</b></div></div>' +
      '<p class="muted sm center">Общий счёт вузов и таблица ректоров появятся, когда подключим игровой сервер. Сейчас считается твой личный вклад.</p></section>' +
      '<div class="card rows"><div class="eyebrow">ТВОЙ ВКЛАД В ' + U.short.toUpperCase() + '</div>' +
      '<div class="r"><span>Очки недели</span><b>' + fmt(S.wp) + '</b></div>' +
      '<div class="r"><span>Решено ситуаций</span><b>' + S.wsolved + '</b></div>' +
      '<div class="r"><span>Монет вложено в вуз</span><b>' + fmt(S.wcoins) + '</b></div></div>' +
      '<div class="card"><div class="eyebrow">ИЗ ЧЕГО ОЧКИ ВУЗА</div><div class="muted sm">монеты, вложенные игроками · решённые ситуации · явка (сколько ректоров играли на неделе). Считается каждый ректор: даже одна решённая ситуация поднимает явку вуза.</div></div></div>';
  }

  function viewProfile() {
    var name = tgUser ? (tgUser.first_name + (tgUser.last_name ? ' ' + tgUser.last_name : '')) : 'Ректор';
    var ref = tgUser ? 'https://t.me/rector_battle_bot?start=ref_' + tgUser.id : 'https://t.me/rector_battle_bot';
    return '<div class="pad"><div class="card prof"><div class="badge big" style="background:' + UNIS[S.uni].color + ';box-shadow:0 4px 0 ' + UNIS[S.uni].shadow + '">' + h(name.charAt(0)) + '</div><div><b class="lg">' + h(name) + '</b><div class="muted sm">' + rankName(S.rating) + ' · ' + UNIS[S.uni].short + '</div></div></div>' +
      '<div class="card rows"><div class="r"><span>Рейтинг ректора</span><b>' + S.rating + ' / 1000</b></div><div class="r"><span>Множитель монет</span><b>×' + mult().toFixed(2) + '</b></div><div class="r"><span>Всего решений</span><b>' + S.total + '</b></div><div class="r"><span>Лучший исход</span><b>' + S.best + '/100</b></div></div>' +
      '<div class="card"><div class="eyebrow">ПРИГЛАСИ ДРУЗЕЙ</div><div class="muted sm">За каждого друга, который решит первую ситуацию, — +100 монет тебе и ему (начисление заработает с сервером).</div>' +
      '<div class="refbox">' + h(ref) + '</div><button class="btn" data-share="' + h(ref) + '" style="background:' + UNIS[S.uni].color + ';box-shadow:0 4px 0 ' + UNIS[S.uni].shadow + '">Позвать друга</button></div>' +
      '<button class="btn ghost" data-reset="1">Начать заново (тест)</button></div>';
  }

  // ---------- События ----------
  app.addEventListener('click', function (e) {
    var el = e.target.closest('button'); if (!el || el.disabled) return;
    var d = el.dataset;
    if (d.pick) { ctx.pick = d.pick; haptic(); render(); }
    else if (d.start) { S = fresh(d.start); save(); screen = 'main'; haptic('ok'); render(); }
    else if (d.go) { screen = d.go; haptic(); render(); }
    else if (d.map) { location.href = 'map.html?u=' + S.uni; }
    else if (d.sit) { ctx.sit = SITS.filter(function (s) { return s.id === d.sit; })[0]; screen = 'sit'; haptic(); render(); }
    else if (d.opt !== undefined) { ctx.res = resolve(ctx.sit, ctx.sit.opts[+d.opt]); screen = 'outcome'; haptic(ctx.res.good ? 'ok' : 'error'); render(); }
    else if (d.donate) { var n = Math.min(+d.donate, S.coins); S.coins -= n; S.wcoins += n; S.wp += n; save(); haptic('ok'); screen = 'rating'; render(); }
    else if (d.up) {
      var lvl = S.b[d.up], cost = upgradeCost(lvl); if (S.coins < cost) return;
      var b = BUILDINGS.filter(function (x) { return x.id === d.up; })[0];
      S.coins -= cost; S.b[d.up] = lvl + 1; S.stats[b.stat] = clamp(S.stats[b.stat] + 4, 0, 100); save(); haptic('ok'); render();
    }
    else if (d.share) {
      var url = 'https://t.me/share/url?url=' + encodeURIComponent(d.share) + '&text=' + encodeURIComponent('Стань ректором своего вуза в «Ректор: битва вузов» — Плешка против МГУ!');
      if (tg) tg.openTelegramLink(url); else window.open(url, '_blank');
    }
    else if (d.reset) {
      var doReset = function () { S = { uni:null }; save(); ctx = {}; screen = 'main'; render(); };
      if (tg && tg.showConfirm) tg.showConfirm('Сбросить прогресс и выбрать вуз заново?', function (ok) { if (ok) doReset(); });
      else doReset();
    }
  });
  if (tg && tg.BackButton) tg.BackButton.onClick(function () { screen = 'main'; render(); });

  load(function (raw) {
    try { S = raw ? JSON.parse(raw) : null; } catch (e) { S = null; }
    if (!S || !S.uni || !UNIS[S.uni]) S = { uni:null };
    if (S.uni) { var f = fresh(S.uni); Object.keys(f).forEach(function (k) { if (S[k] === undefined) S[k] = f[k]; }); }
    render();
  });
})();
