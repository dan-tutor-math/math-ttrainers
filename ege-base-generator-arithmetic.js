/* Собственные задачи на числовые зависимости, проценты, движение и вероятность. */
(function () {
  'use strict';
  const { register } = window.EGE_BASE_GENERATORS;
  const R = String.raw;
  const fmt = (n) => String(Math.round(n * 1e8) / 1e8).replace('.', ',');
  const T = (n) => fmt(n).replace(',', '{,}');
  const M = (s) => `$${s}$`;
  const L = (s) => `$$${s}$$`;
  const choose = (r, a) => a[r(0, a.length - 1)];
  function task(model, values, text, answer, steps, extra = {}) {
    return { args: { model, values }, text, answer: fmt(answer), steps, ...extra };
  }
  function divStep(a, b, answer) {
    return L(`${T(a)}:${T(b)}=${T(answer)}`);
  }
  function costStep(a, b, answer) {
    return L(R`${T(a)}\cdot ${T(b)}=${T(answer)}`);
  }
  function roundTask(a, b, how, text, steps = []) {
    const answer = how === 'ceil' ? Math.ceil(a / b) : Math.floor(a / b);
    steps.push(L(R`\dfrac{${T(a)}}{${T(b)}}`));
    if (how === 'ceil')
      steps.push(
        `Проверим вместимость: ${M(`${answer - 1}\\cdot ${T(b)}=${T((answer - 1) * b)}<${T(a)}`)}. Значит, ${answer - 1} не хватит и нужно ${answer}.`,
      );
    else
      steps.push(
        `При ${answer} получится ${M(`${answer}\\cdot ${T(b)}=${T(answer * b)}`)}, а при ${answer + 1} — ${M(`${answer + 1}\\cdot ${T(b)}=${T((answer + 1) * b)}>${T(a)}`)}. Максимум равен ${answer}.`,
      );
    return task(how, [a, b], text, answer, steps);
  }
  function bind(n, items) {
    for (const [id, build] of Object.entries(items)) register(n, id, build);
  }
  bind(1, {
    'units--18163aa6af': (r) => {
      const a = r(3, 14),
        b = r(5, 20),
        minute = r(0, 59),
        time = (h) => `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      return task(
        'overnight',
        [a, b],
        `По расписанию поезд из Самары в Москву отправляется в ${time(a)}, а прибывает в ${time(b)} следующего дня (время московское). Сколько часов поезд находится в пути?`,
        24 - a + b,
        [
          `Минуты отправления и прибытия совпадают. От ${time(a)} до ${time(a)} следующего дня — 24 часа, затем учитываем разность часов прибытия и отправления.`,
          L(`24-${a}+${b}=${24 - a + b}`),
        ],
      );
    },
    'units--78f690c291': (r) => {
      const speed = r(25, 70) * 2;
      return task(
        'divide',
        [speed, 1.6],
        `Спидометр мотоцикла размечен в милях в час. Какую скорость он покажет, если мотоцикл движется со скоростью ${speed} км/ч? Считайте, что 1 миля равна 1,6 км.`,
        speed / 1.6,
        ['Разделим скорость в километрах в час на число километров в одной миле.', divStep(speed, 1.6, speed / 1.6)],
      );
    },
    'units--61a331263a': (r) => {
      const speed = r(15, 70),
        km = speed * 1.609;
      return task(
        'roundProduct',
        [speed, 1.609],
        `Спидометр автомобиля показывает ${speed} миль в час. Переведите скорость в километры в час, считая, что 1 миля равна 1609 м. Округлите ответ до целого.`,
        Math.round(km),
        [
          '1609 м = 1,609 км.',
          costStep(speed, 1.609, km),
          `После округления до целого получаем ${Math.round(km)} км/ч.`,
        ],
      );
    },
    'units--86824ea29f': (r) => {
      const feet = r(56, 86) * 500;
      return task(
        'product',
        [feet, 0.305],
        `Высота полёта самолёта составляет ${feet} футов. Выразите её в метрах. Считайте, что один фут равен 30,5 см.`,
        feet * 0.305,
        ['30,5 см = 0,305 м.', costStep(feet, 0.305, feet * 0.305)],
      );
    },
    'units--0e143f4c51': (r) => {
      const t = r(8, 18) * 5,
        k = r(12, 30);
      // Выбираем пару времени и пути в целых метрах.
      const time = t * 9,
        distance = t * k * 2.5;
      return task(
        'runner',
        [distance, time],
        `Спортсмен пробежал ${fmt(distance)} м за ${time} секунд. Найдите его среднюю скорость в километрах в час.`,
        (distance / time) * 3.6,
        [
          `Скорость в метрах в секунду найдём делением пути на время.`,
          L(R`\dfrac{${T(distance)}}{${time}}`),
          `1 м/с = 3,6 км/ч.`,
          L(R`\dfrac{${T(distance)}}{${time}}\cdot 3{,}6=${T((distance / time) * 3.6)}`),
        ],
      );
    },
    'whole--40c9f8a116': (r) => {
      const a = r(80, 240),
        b = r(8, 25),
        c = choose(r, [30, 35, 40, 45]);
      return roundTask(
        a + b,
        c,
        'ceil',
        `В лагере ${a} детей и ${b} взрослых. В автобусе можно перевозить не более ${c} пассажиров. Сколько таких автобусов как минимум понадобится, чтобы перевезти всех за один раз?`,
        [`Всего человек ${M(`${a}+${b}=${a + b}`)}.`],
      );
    },
    'whole--98ee4ac071': (r) => {
      const square = r(18, 65),
        grams = r(12, 26) * 10,
        can = r(2, 5);
      return roundTask(
        square * grams,
        1000 * can,
        'ceil',
        `Для окраски одного квадратного метра потолка расходуется ${grams} г краски. Какое наименьшее количество банок по ${can} кг нужно приобрести для потолка площадью ${square} кв. м?`,
        [`На весь потолок нужно ${M(`${square}\\cdot ${grams}=${square * grams}`)} г краски. В банке ${can * 1000} г.`],
      );
    },
    'whole--515a939201': (r) => {
      const p = r(5, 15) * 10,
        count = r(4, 14),
        cash = p * count + r(1, p - 1),
        a = count % 2 ? count : count - 1;
      return task(
        'oddFloor',
        [cash, p],
        `Одна роза стоит ${p} рублей. У покупателя есть ${cash} рублей. Из какого наибольшего нечётного числа роз он может составить букет?`,
        a,
        [
          `На эти деньги можно купить максимум ${count} роз, так как ${M(`${p}\\cdot ${count}=${p * count}\\le ${cash}<${p * (count + 1)}`)}.`,
          `${count} — ${count % 2 ? 'нечётное' : 'чётное'} число. Наибольшее допустимое нечётное число — ${a}.`,
        ],
      );
    },
    'whole--1a17e3c5f3': (r) => {
      const a = r(15, 70),
        b = r(3, 8);
      return roundTask(
        a,
        b,
        'ceil',
        `В туристическом походе участвуют ${a} человек. Каждая палатка рассчитана на ${b} человек. Какое наименьшее количество палаток нужно взять?`,
      );
    },
    'whole--72270bdd4f': (r) => {
      const a = r(28, 150),
        b = r(2, 4);
      return roundTask(
        a,
        b,
        'ceil',
        `В общежитие заселяются ${a} студентов. В каждой комнате можно разместить не более ${b} человек. Сколько комнат потребуется как минимум?`,
      );
    },
    'whole--58b8752b0d': (r) => {
      const a = r(6, 23) * 100,
        b = r(2, 7),
        c = choose(r, [250, 500]);
      return roundTask(
        a * b,
        c,
        'ceil',
        `Офис расходует по ${a} листов бумаги в неделю. Бумага продаётся пачками по ${c} листов. Сколько пачек как минимум хватит на ${b} недель?`,
        [`Общий расход ${M(`${a}\\cdot ${b}=${a * b}`)} листов.`],
      );
    },
    'whole--3c1dd5fc06': (r) => {
      const a = r(25, 80) * 10,
        b = r(12, 35),
        c = r(4, 9) * 10;
      return roundTask(
        a + b,
        c,
        'ceil',
        `На борту судна могут находиться ${a} пассажиров и ${b} членов экипажа. Одна спасательная шлюпка вмещает ${c} человек. Сколько шлюпок должно быть на судне как минимум?`,
        [`Всего человек ${M(`${a}+${b}=${a + b}`)}.`],
      );
    },
    'whole--7c1d85f78d': (r) => {
      const seconds = r(6, 23),
        minutes = r(4, 15);
      return roundTask(
        minutes * 60,
        seconds,
        'floor',
        `Принтер печатает одну страницу за ${seconds} секунд. Какое наибольшее число страниц он успеет напечатать за ${minutes} минут?`,
        [`В ${minutes} минутах ${minutes * 60} секунд.`],
      );
    },
    'whole--861700c963': (r) => {
      const a = r(6, 15),
        b = r(5, 25),
        c = choose(r, [8, 10, 12, 15]);
      return roundTask(
        a * b,
        c,
        'ceil',
        `Для маринада на литр воды требуется ${a} г лимонной кислоты. Кислота продаётся пакетиками по ${c} г. Сколько пакетиков нужно купить для приготовления ${b} л маринада?`,
        [`Всего понадобится ${M(`${a}\\cdot ${b}=${a * b}`)} г кислоты.`],
      );
    },
    'whole--8ca084c347': (r) => {
      const a = r(30, 90),
        b = r(3, 10),
        c = choose(r, [25, 40, 50, 100]);
      return roundTask(
        a * b,
        c,
        'ceil',
        `На семинаре расходуется ${a} пакетиков чая ежедневно. Семинар продлится ${b} дней. В упаковке ${c} пакетиков. Сколько упаковок нужно купить как минимум?`,
        [`За все дни расход составит ${M(`${a}\\cdot ${b}=${a * b}`)} пакетиков.`],
      );
    },
    'whole--125e00af12': (r) => {
      const p = r(32, 95),
        a = r(3, 12) * p + r(1, p - 1);
      return roundTask(
        a,
        p,
        'floor',
        `Одна пачка печенья стоит ${p} рублей. Сколько пачек максимум можно купить на ${a} рублей?`,
      );
    },
    'whole--2a6f1c30b5': (r) => {
      const p = r(14, 48),
        a = r(3, 15) * p + r(1, p - 1);
      return roundTask(
        a,
        p,
        'floor',
        `Сырок стоит ${p} рублей. Какое наибольшее количество таких сырков можно приобрести на ${a} рублей?`,
      );
    },
    'whole--80f2368fed': (r) => {
      const a = r(29, 100),
        b = r(4, 9);
      return roundTask(
        a,
        b,
        'ceil',
        `Для ремонта требуется ${a} рулонов обоев. Одной пачки клея хватает на ${b} рулонов. Какое наименьшее число пачек клея потребуется?`,
      );
    },
    'whole--fd4f7d9014': (r) => {
      const a = r(70, 180),
        b = r(3, 12),
        c = r(4, 9) * 10;
      return roundTask(
        a * b * c,
        1000,
        'ceil',
        `В лагере ${a} участников. Каждому на день выделяют ${c} г сахара. Сколько килограммовых упаковок сахара понадобится как минимум на ${b} дней?`,
        [L(R`${a}\cdot ${b}=${a * b}`), 'Это число человеко-дней.', costStep(a * b, c, a * b * c)],
      );
    },
    'money--629afddcc9': (r) => {
      const n = r(10, 25),
        a = 2 * r(1, 5) + 1,
        b = a + 2 * r(1, 4),
        p = r(5, 13) * 10,
        count = (n - 2) * a + 2 * b;
      return task(
        'bouquets',
        [n, a, b, p],
        `На праздник ученики покупают цветы для ${n} учителей, включая директора и классного руководителя. Каждому из остальных учителей дарят по ${a} роз, директору и классному руководителю — по ${b}. Одна роза стоит ${p} рублей. Сколько рублей нужно заплатить за все цветы?`,
        count * p,
        [
          costStep(n - 2, a, (n - 2) * a),
          costStep(2, b, 2 * b),
          L(`${(n - 2) * a}+${2 * b}=${count}`),
          costStep(count, p, count * p),
        ],
      );
    },
    'money--b50a827bbc': (r) => {
      const p = r(50, 80),
        l = r(15, 45),
        cash = Math.ceil((p * l) / 500) * 500 + 500;
      return task(
        'changeDivide',
        [cash, cash - l * p, p],
        `Клиент АЗС передал кассиру ${cash} рублей и получил ${cash - l * p} рублей сдачи. Литр топлива стоит ${p} рублей. Сколько литров было залито в бак?`,
        l,
        [L(`${cash}-${cash - l * p}=${l * p}`), divStep(l * p, p, l)],
      );
    },
    'money--56971edc96': (r) => {
      const save = r(3, 8) * 100,
        after = r(2, 6) * 100,
        before = save + after,
        cost = r(4, 16) * save + r(0, save - 1),
        answer = Math.floor(cost / save) + 1;
      return task(
        'strictPayback',
        [cost, before, after],
        `Установка счётчиков воды стоит ${cost} рублей. Раньше семья платила за воду ${before} рублей в месяц, а после установки — ${after} рублей. Через какое наименьшее число месяцев экономия превысит стоимость установки?`,
        answer,
        [
          L(`${before}-${after}=${save}`),
          `Экономия за ${answer - 1} месяцев равна ${save * (answer - 1)} руб., этого недостаточно.`,
          costStep(save, answer, save * answer),
        ],
      );
    },
    'money--1ad99ae294': (r) => {
      const old = r(350, 1500) / 10,
        used = r(15, 56) / 10,
        price = r(110, 220) + r(1, 9) / 10;
      return task(
        'meter',
        [old, old + used, price],
        `В начале месяца счётчик горячей воды показывал ${fmt(old)} куб. м, а в конце — ${fmt(old + used)} куб. м. Стоимость кубического метра — ${fmt(price)} рубля. Сколько рублей нужно заплатить за горячую воду?`,
        used * price,
        [L(`${T(old + used)}-${T(old)}=${T(used)}`), costStep(used, price, used * price)],
      );
    },
    'money--51c5270c4e': (r) => {
      const cost = r(8, 28) / 10,
        minutes = r(6, 39),
        after = r(15, 60),
        before = after + cost * minutes;
      return task(
        'changeDivide',
        [before, after, cost],
        `До разговора на счёте телефона было ${fmt(before)} руб., а после разговора осталось ${after} руб. Одна минута разговора стоит ${fmt(cost)} руб. Разговор длился целое число минут. Сколько минут он длился?`,
        minutes,
        [L(`${T(before)}-${after}=${T(cost * minutes)}`), divStep(cost * minutes, cost, minutes)],
      );
    },
    'money--1b54414ebc': (r) => {
      const distance = r(25, 90) * 100,
        rate = r(5, 12),
        price = r(48, 80),
        litres = (distance / 100) * rate;
      return task(
        'fuel',
        [distance, rate, price],
        `За месяц водитель проехал ${distance} км. Расход топлива — ${rate} л на 100 км, цена одного литра — ${price} руб. Сколько рублей потрачено на топливо?`,
        litres * price,
        [
          L(`${distance}:100=${distance / 100}`),
          costStep(distance / 100, rate, litres),
          costStep(litres, price, litres * price),
        ],
      );
    },
    'money--38f082ec54': (r) => {
      const p = r(48, 80),
        l = r(5, 25),
        cash = Math.ceil((p * l) / 500) * 500;
      return task(
        'purchaseChange',
        [cash, p, l, 0],
        `Водитель заправил ${l} л бензина по ${p} рублей за литр и передал кассиру ${cash} рублей. Сколько рублей сдачи он получит?`,
        cash - p * l,
        [costStep(p, l, p * l), L(`${cash}-${p * l}=${cash - p * l}`)],
      );
    },
    'money--8f1b1564ca': (r) => {
      const p = r(480, 780) / 10,
        l = r(6, 20),
        water = r(25, 65),
        cash = Math.ceil((p * l + water) / 500) * 500;
      return task(
        'purchaseChange',
        [cash, p, l, water],
        `На заправке литр бензина стоит ${fmt(p)} рубля. Водитель приобрёл ${l} л бензина и воду за ${water} рублей. Сколько рублей сдачи он получит с ${cash} рублей?`,
        cash - p * l - water,
        [
          costStep(p, l, p * l),
          L(`${T(p * l)}+${water}=${T(p * l + water)}`),
          L(`${cash}-${T(p * l + water)}=${T(cash - p * l - water)}`),
        ],
      );
    },
    'money--fcccb61846': (r) => {
      const p = r(25, 65) * 10,
        l = r(11, 19) / 10,
        cash = Math.ceil((p * l) / 500) * 500;
      return task(
        'purchaseChange',
        [cash, p, l, 0],
        `Килограмм клубники стоит ${p} рублей. Покупатель взял ${Math.floor(l)} кг ${Math.round((l % 1) * 1000)} г клубники и передал продавцу ${cash} рублей. Сколько рублей сдачи должен получить покупатель?`,
        cash - p * l,
        [`Масса покупки ${fmt(l)} кг.`, costStep(p, l, p * l), L(`${cash}-${T(p * l)}=${T(cash - p * l)}`)],
      );
    },
    'money--87990f76ec': (r) => foundation(r, 'камня', 'тонн', 'щебня', 'тонн'),
    'money--3bd1189706': (r) => foundation(r, 'пеноблоков', 'куб. м', 'щебня', 'тонн'),
    'money--66b088ec57': (r) => {
      const p = r(30, 75),
        b = r(8, 30),
        a = b + p,
        c = b + 2 * p;
      return task(
        'bottle',
        [a, c],
        `Квас на розлив продают в бутылках. Цена самой бутылки не зависит от объёма. Один литр кваса с бутылкой стоит ${a} рублей, два литра с бутылкой — ${c} рублей. Сколько стоит бутылка объёмом три литра, полностью наполненная квасом?`,
        b + 3 * p,
        [
          `Разность цен — цена одного литра кваса.`,
          L(`${c}-${a}=${p}`),
          `Стоимость бутылки:`,
          L(`${a}-${p}=${b}`),
          L(R`${b}+3\cdot ${p}=${b + 3 * p}`),
        ],
      );
    },
    'money--d71a2aa190': (r) => receipt(r, 'пакетика сока', 'пакетик сока'),
    'money--e71994394d': (r) => receipt(r, 'пачки печенья', 'пачка печенья'),
    'money--08c27ed860': (r) => {
      const n = r(3, 9),
        p = r(25, 95),
        cash = Math.ceil((n * p) / 100) * 100;
      return task(
        'receipt',
        [cash, cash - n * p, 0, n],
        `Покупатель оплатил ${n} одинаковых молочных ломтиков. С ${cash} рублей он получил ${cash - n * p} рублей сдачи. Какова цена одного ломтика в рублях?`,
        p,
        [L(`${cash}-${cash - n * p}=${n * p}`), divStep(n * p, n, p)],
      );
    },
    'money--4901158629': (r) => {
      const price = r(25, 70),
        paid = r(5, 23),
        cash = paid * price + r(0, price - 1),
        gift = Math.floor(paid / 2);
      return task(
        'gift',
        [cash, price],
        `Шоколадка стоит ${price} рублей. По акции за каждые две оплаченные шоколадки магазин даёт одну дополнительную в подарок. Какое наибольшее число шоколадок можно получить на ${cash} рублей?`,
        paid + gift,
        [
          `Можно оплатить ${paid} шоколадок, так как на следующую денег не хватает.`,
          L(`${paid}:2=${T(paid / 2)}`),
          `Полных пар ${gift}, значит столько же шоколадок получим в подарок.`,
          L(`${paid}+${gift}=${paid + gift}`),
        ],
      );
    },
    'money--2f24633429': (r) => economy(r, 'номеров журнала', 'Номер журнала', 'полугодовой подписки'),
    'money--49ac530590': (r) => economy(r, 'поездок', 'Билет на одну поездку', 'месячного проездного'),
    'proportion--d98044b326': (r) => download(r),
    'proportion--024c73bbb9': (r) => {
      const t = 2 * r(2, 42),
        first = 3 * t,
        second = (3 * t) / 2;
      return task(
        'jointWork',
        [first, second],
        `Первый мастер выполнит заказ за ${first} ч, второй — за ${second} ч. За сколько часов они выполнят этот заказ, работая вместе?`,
        t,
        [
          L(R`\dfrac{1}{${first}}+\dfrac{1}{${second}}=\dfrac{1}{${t}}`),
          `Вместе за час выполняют ${M(R`\dfrac{1}{${t}}`)} заказа.`,
          L(R`1:\dfrac{1}{${t}}=${t}`),
        ],
      );
    },
    'proportion--92e73d8d56': (r) => {
      const n = r(4, 12) * 2,
        d1 = 2 * r(1, 2),
        d2 = 2 * r(3, 4),
        m = r(2, n - 2);
      const group1 = m + 2,
        group2 = n + 2; // Два независимых циркулянтных графа с допустимыми чётными степенями.
      const a = Math.min(d1, 2 * Math.floor((group1 - 1) / 2)),
        b = Math.min(d2, 2 * Math.floor((group2 - 1) / 2));
      return task(
        'handshakes',
        [group1, a, group2, b],
        `В международной встрече участвовали ${group1 + group2} стран. Ровно ${group1} из них заключили договоры каждая с ${a} другими странами, а каждая из остальных — с ${b} странами. Сколько двусторонних договоров было заключено?`,
        (group1 * a + group2 * b) / 2,
        [
          costStep(group1, a, group1 * a),
          costStep(group2, b, group2 * b),
          L(`${group1 * a}+${group2 * b}=${group1 * a + group2 * b}`),
          `Каждый договор посчитан дважды, по одному разу для каждой страны.`,
          divStep(group1 * a + group2 * b, 2, (group1 * a + group2 * b) / 2),
        ],
      );
    },
    'proportion--5bbea933c4': (r) => {
      const cuts = r(4, 25),
        boards = r(5, 19);
      return task(
        'difference',
        [cuts + boards, cuts],
        `Несколько досок распилили, сделав ${cuts} поперечных распилов (каждый раз распиливали одну доску или её часть). В результате получили ${cuts + boards} кусков. Сколько досок было первоначально?`,
        boards,
        ['Каждый распил увеличивает число кусков ровно на один.', L(`${cuts + boards}-${cuts}=${boards}`)],
      );
    },
    'proportion--4f275dc304': (r) => {
      const sum = r(8, 36),
        k = r(2, 9);
      return task(
        'productIncrease',
        [sum, k],
        `Если каждый из двух множителей увеличить на 1, их произведение возрастёт на ${sum + 1}. На сколько возрастёт исходное произведение, если оба множителя увеличить на ${k}?`,
        k * sum + k * k,
        [
          `Обозначим исходные множители ${M('a')} и ${M('b')}.`,
          L(R`(a+1)(b+1)-ab=a+b+1=${sum + 1}`),
          L(`a+b=${sum}`),
          L(R`(a+${k})(b+${k})-ab=${k}(a+b)+${k * k}`),
          L(R`${k}\cdot ${sum}+${k * k}=${k * sum + k * k}`),
        ],
      );
    },
    'proportion--6a051736d2': (r) => {
      const total = r(3, 15) * 100,
        p = r(8, 30),
        part = (total * p) / 100;
      return task(
        'wholePercent',
        [part, p],
        `На олимпиаде ${part} учеников получили дипломы, что составляет ${p}% всех участников. Сколько всего человек участвовало в олимпиаде?`,
        total,
        [divStep(part, p, total / 100), costStep(total / 100, 100, total)],
      );
    },
    'proportion--e7c69ff984': (r) => {
      const n = r(4, 7),
        a = r(11, 22),
        b = a + r(1, 4),
        x = b * (n + 1) - a * n;
      return task(
        'meanAdded',
        [n, a, b],
        `Среднее арифметическое ${n} различных натуральных чисел равно ${a}. После добавления ещё одного числа среднее арифметическое стало равно ${b}. Найдите добавленное число.`,
        x,
        [costStep(n, a, n * a), costStep(n + 1, b, (n + 1) * b), L(`${(n + 1) * b}-${n * a}=${x}`)],
      );
    },
    'proportion--6360f5fd42': (r) => {
      const a = r(25, 70) * 100,
        d = r(5, 20) * 100,
        n = r(4, 13),
        last = a + (n - 1) * d,
        total = ((a + last) * n) / 2;
      return task(
        'progression',
        [a, d, n],
        `За первый метр колодца рабочим заплатят ${a} руб., а за каждый следующий метр — на ${d} руб. больше, чем за предыдущий. Сколько рублей они получат за колодец глубиной ${n} м?`,
        total,
        [
          `Платежи образуют арифметическую прогрессию. Последний метр стоит`,
          L(R`${a}+(${n}-1)\cdot ${d}=${last}`),
          L(R`\dfrac{${a}+${last}}{2}\cdot ${n}=${total}`),
        ],
      );
    },
    'proportion--94aa19289a': (r) => {
      const k = r(2, 42),
        remaining = 8 * k,
        initial = 27 * k;
      return task(
        'thirds',
        [remaining],
        `На столе лежали тетради. Первый ученик взял треть всех тетрадей. Затем второй взял треть оставшихся, а третий — треть того, что осталось после второго. В конце на столе осталось ${remaining} тетрадей. Сколько было первоначально?`,
        initial,
        [
          `После каждого ученика остаётся ${M(R`\dfrac{2}{3}`)} имевшихся до него тетрадей. Восстановим количество в обратном порядке.`,
          L(R`${remaining}:\dfrac{2}{3}=${12 * k}`),
          L(R`${12 * k}:\dfrac{2}{3}=${18 * k}`),
          L(R`${18 * k}:\dfrac{2}{3}=${initial}`),
        ],
      );
    },
  });
  function foundation(r, material1, units1, material2, units2) {
    const a = r(3, 11),
      b = r(5, 15),
      c = r(4, 10),
      d = r(18, 55),
      p = r(12, 30) * 100,
      q = r(6, 15) * 100,
      t = r(18, 40) * 10;
    const first = a * p + b * t,
      second = c * q + d * t;
    return task(
      'foundation',
      [a, b, c, d, p, q, t],
      `Для первого варианта фундамента нужно ${a} ${units1} ${material1} и ${b} мешков цемента. Для второго — ${c} ${units2} ${material2} и ${d} мешков цемента. Цена единицы первого материала ${p} руб., второго — ${q} руб., мешка цемента — ${t} руб. Сколько рублей стоят материалы для самого дешёвого варианта?`,
      Math.min(first, second),
      [
        costStep(a, p, a * p),
        costStep(b, t, b * t),
        L(`${a * p}+${b * t}=${first}`),
        costStep(c, q, c * q),
        costStep(d, t, d * t),
        L(`${c * q}+${d * t}=${second}`),
        `Сравниваем стоимости и выбираем ${Math.min(first, second)} руб.`,
      ],
    );
  }
  function receipt(r, item, singular) {
    const a = r(40, 120),
      b = r(50, 120),
      n = r(2, 4),
      p = r(25, 70),
      total = a + b + n * p;
    return task(
      'receipt',
      [total, a, b, n],
      `В магазине купили пирожное за ${a} руб., упаковку конфет за ${b} руб. и ${n} экземпляра товара «${singular}». Общая стоимость покупки — ${total} руб. Сколько рублей стоит один экземпляр этого товара?`,
      p,
      [L(`${a}+${b}=${a + b}`), L(`${total}-${a + b}=${n * p}`), divStep(n * p, n, p)],
    );
  }
  function economy(r, items, one, pass) {
    const p = r(25, 70),
      n = r(20, 50),
      saving = r(5, 12) * p,
      c = n * p - saving;
    return task(
      'economy',
      [p, n, c],
      `${one} стоит ${p} рублей. Плата за ${pass} составляет ${c} рублей. За этот период было ${n} ${items}. На сколько рублей покупка абонемента дешевле разовых покупок?`,
      saving,
      [costStep(p, n, p * n), L(`${p * n}-${c}=${saving}`)],
    );
  }
  function download(r) {
    const speed = r(3, 18),
      a = r(5, 18),
      b = r(20, 50);
    return task(
      'download',
      [speed * a, a, speed * b],
      `Файл объёмом ${speed * a} Мбайт скачался за ${a} с. За сколько секунд скачается файл объёмом ${speed * b} Мбайт при той же скорости загрузки?`,
      b,
      [divStep(speed * a, a, speed), divStep(speed * b, speed, b)],
    );
  }

  function percentPart(amount, p) {
    return (amount * p) / 100;
  }
  function percentSteps(amount, p) {
    return [L(R`${T(amount)}\cdot \dfrac{${p}}{100}=${T(percentPart(amount, p))}`)];
  }
  function pctChange(r, delta, context, question, mult = 1, scale = 20) {
    const p = Math.abs(delta),
      initial = r(12, 75) * scale,
      part = percentPart(initial, p),
      changed = initial + Math.sign(delta) * part;
    const result = changed * mult;
    const steps = [
      'Вычислим размер изменения цены.',
      ...percentSteps(initial, p),
      L(`${initial}${delta < 0 ? '-' : '+'}${T(part)}=${T(changed)}`),
    ];
    if (mult !== 1) steps.push(costStep(changed, mult, result));
    return task('percentChange', [initial, delta, mult], context(initial, p, mult) + ' ' + question, result, steps);
  }
  function twice(r, sign) {
    const price = r(3, 18) * 100,
      first = choose(r, [5, 10, 15, 20, 25, 30]),
      second = choose(r, [5, 10, 15, 20, 25, 30]);
    const a = (price * (100 + sign * first)) / 100,
      b = (a * (100 + sign * second)) / 100;
    return task(
      'twicePercent',
      [price, sign * first, sign * second],
      sign > 0
        ? `Килограмм винограда стоил ${price} руб. Затем его цена выросла на ${first}%, а через неделю — ещё на ${second}%. Сколько рублей теперь стоит килограмм винограда?`
        : `Кофеварка стоила ${price} руб. Во время распродажи цену снизили на ${first}%, затем ещё на ${second}%. Сколько рублей стала стоить кофеварка?`,
      b,
      [
        ...percentSteps(price, first),
        L(`${price}${sign > 0 ? '+' : '-'}${T(percentPart(price, first))}=${T(a)}`),
        `Второй процент считаем от изменившейся цены.`,
        ...percentSteps(a, second),
        L(`${T(a)}${sign > 0 ? '+' : '-'}${T(percentPart(a, second))}=${T(b)}`),
      ],
    );
  }
  function original(r, sign, what, question, p = null) {
    const initial = r(15, 100) * 100,
      percent = p || choose(r, [5, 8, 10, 12, 15, 18, 20, 25, 30]),
      changed = (initial * (100 + sign * percent)) / 100;
    return task('originalPercent', [changed, sign * percent], what(changed, percent) + ' ' + question, initial, [
      `После изменения цена составляет ${100 + sign * percent}% прежней.`,
      divStep(changed, 100 + sign * percent, initial / 100),
      costStep(initial / 100, 100, initial),
    ]);
  }
  function countFromPart(r, context) {
    const total = r(3, 15) * 100,
      p = r(12, 65),
      part = percentPart(total, p);
    return task('wholePercent', [part, p], context(part, p), total, [
      divStep(part, p, total / 100),
      costStep(total / 100, 100, total),
    ]);
  }
  function partFromWhole(r, context, complement = false) {
    const amount = r(5, 60) * 100,
      p = r(10, 80),
      chosen = complement ? 100 - p : p,
      part = percentPart(amount, chosen);
    const steps = [];
    if (complement) steps.push(L(`100-${p}=${chosen}`));
    steps.push(...percentSteps(amount, chosen));
    return task('percentPart', [amount, chosen], context(amount, p), part, steps);
  }
  function ratioPart(r, context, percent = false) {
    const pieces = choose(r, [5, 8, 10, 20, 25]),
      a = r(1, pieces - 1),
      b = pieces - a,
      k = r(3, 17),
      total = (a + b) * k,
      part = b * k;
    const steps = [L(`${a}+${b}=${a + b}`)];
    if (percent) {
      steps.push(L(R`\dfrac{${b}}{${a + b}}\cdot100=${(100 * b) / (a + b)}`));
      return task('ratioPercent', [a, b], context(a, b, total), (100 * b) / (a + b), steps);
    }
    steps.push(divStep(total, a + b, k), costStep(k, b, part));
    return task('ratioPart', [a, b, total], context(a, b, total), part, steps);
  }
  function relativePercent(r, sign, context) {
    const a = r(10, 100) * 20,
      p = r(4, 45),
      b = (a * (100 + sign * p)) / 100;
    return task('relativePercent', [a, b], context(a, b), p, [
      L(`${Math.max(a, b)}-${Math.min(a, b)}=${T(Math.abs(a - b))}`),
      L(R`\dfrac{${T(Math.abs(a - b))}}{${a}}\cdot 100=${p}`),
    ]);
  }
  function schoolRatio(r, whole) {
    const p = r(52, 65),
      a = r(3, 12) * 100,
      b = (a * (2 * p - 100)) / 100;
    return task(
      whole ? 'schoolTotal' : 'schoolPart',
      [p, b],
      whole
        ? `Девочки составляют ${p}% учащихся школы, и их на ${b} больше, чем мальчиков. Сколько всего учеников в школе?`
        : `Мальчики составляют ${p}% всех учеников школы, и их на ${b} больше, чем девочек. Сколько мальчиков в школе?`,
      whole ? a : (a * p) / 100,
      [
        L(`100-${p}=${100 - p}`),
        L(`${p}-${100 - p}=${2 * p - 100}`),
        `Разности в ${2 * p - 100}% соответствует ${b} человек.`,
        divStep(b, 2 * p - 100, a / 100),
        costStep(a / 100, whole ? 100 : p, whole ? a : (a * p) / 100),
      ],
    );
  }
  bind(15, {
    'change--43273aba2e': (r) => twice(r, 1),
    'change--e60715a42f': (r) => twice(r, -1),
    'change--f02505f0f4': (r) =>
      pctChange(
        r,
        r(5, 15),
        (a, p) => `Абонентская плата за телефон равна ${a} руб. в месяц. С января она повысится на ${p}%.`,
        'Сколько рублей будет составлять новая ежемесячная плата?',
      ),
    'change--7299ed4039': (r) =>
      pctChange(
        r,
        -13,
        (a, p) => `Начисленная заработная плата сотрудника составляет ${a} рублей. Налог на доходы составляет ${p}%.`,
        'Сколько рублей он получит после удержания налога?',
        1,
        1000,
      ),
    'change--ad3dc89d00': (r) => {
      const a = r(10, 70) * 20,
        p = choose(r, [20, 30, 40, 50, 60, 70, 75]),
        b = (a * (100 - p)) / 100;
      return task(
        'secondDiscount',
        [a, p],
        `Джемпер стоит ${a} рублей. При покупке двух джемперов магазин предоставляет скидку ${p}% на второй. Сколько рублей нужно заплатить за два джемпера?`,
        a + b,
        [...percentSteps(a, p), L(`${a}-${T(percentPart(a, p))}=${T(b)}`), L(`${a}+${T(b)}=${T(a + b)}`)],
      );
    },
    'change--6785a383bd': (r) =>
      pctChange(
        r,
        -r(5, 30),
        (a, p, k) => `Комплект полотенец стоил ${a} рублей. Теперь на него действует скидка ${p}%.`,
        'Сколько рублей стоят три таких комплекта со скидкой?',
        3,
      ),
    'change--d496262ad7': (r) => {
      const a = r(12, 55),
        n = r(10, 30),
        p = choose(r, [5, 10, 15, 20, 25]),
        cost = a * n,
        final = (cost * (100 - p)) / 100;
      return task(
        'bulkDiscount',
        [a, n, p],
        `Тетрадь стоит ${a} руб. При покупке более 8 тетрадей магазин даёт скидку ${p}% на всю покупку. Сколько рублей нужно заплатить за ${n} тетрадей?`,
        final,
        [costStep(a, n, cost), ...percentSteps(cost, p), L(`${cost}-${T(percentPart(cost, p))}=${T(final)}`)],
      );
    },
    'change--1b32ff6cbc': (r) =>
      pctChange(
        r,
        r(5, 17),
        (a, p) => `На банковский вклад в размере ${a} рублей начисляют ${p}% годовых. Других операций по счёту нет.`,
        'Сколько рублей будет на счёте через один год?',
      ),
    'change--fea10c01e8': (r) =>
      pctChange(
        r,
        -r(5, 25),
        (a, p) => `Пачка сливочного масла стоит ${a} рублей. Для пенсионеров действует скидка ${p}%.`,
        'Какова цена одной пачки масла со скидкой в рублях?',
      ),
    'change--0709899cde': (r) =>
      pctChange(
        r,
        r(5, 20),
        (a, p) => `Письменный стол стоит ${a} рублей, а за его сборку магазин берёт ещё ${p}% первоначальной цены.`,
        'Сколько рублей стоит стол со сборкой?',
      ),
    'change--addc33ab4f': (r) =>
      pctChange(
        r,
        -r(5, 25),
        (a, p) => `Книга стоит ${a} рублей. Покупатель с дисконтной картой получает скидку ${p}%.`,
        'Сколько рублей стоит книга для обладателя такой карты?',
      ),
    'change--9ec1ffebbf': (r) =>
      pctChange(
        r,
        r(5, 30),
        (a, p) => `Килограмм фруктов стоил ${a} рублей, в этом месяце цена выросла на ${p}%.`,
        'Сколько рублей теперь стоит килограмм фруктов?',
      ),
    'change--d73e99be9e': (r) =>
      pctChange(
        r,
        r(10, 40),
        (a, p, k) => `Магазин закупает игрушки по ${a} руб. за штуку и продаёт их с наценкой ${p}%.`,
        'Сколько рублей надо заплатить за четыре игрушки?',
        4,
      ),
    'original--d12466f634': (r) =>
      original(
        r,
        -1,
        (a, p) => `После удержания налога на доходы (${p}%) сотрудник получил ${a} рублей.`,
        'Какова начисленная заработная плата в рублях?',
        13,
      ),
    'original--31f0b34b71': (r) =>
      original(
        r,
        1,
        (a, p) => `После подорожания на ${p}% чайник стоит ${a} рублей.`,
        'Сколько рублей он стоил до подорожания?',
      ),
    'original--bfc2670990': (r) =>
      original(
        r,
        -1,
        (a, p) => `После скидки ${p}% настольная лампа стала стоить ${a} рублей.`,
        'Какова была её цена до скидки в рублях?',
      ),
    'original--edd1a64416': (r) =>
      countFromPart(
        r,
        (a, p) =>
          `${a} выпускников района решили поступать в технические вузы, что составляет ${p}% всех выпускников. Сколько всего выпускников в районе?`,
      ),
    'original--64fabb9002': (r) =>
      countFromPart(
        r,
        (a, p) =>
          `Французский язык изучают ${a} учащихся школы. Это ${p}% всех учащихся. Сколько всего учеников в школе?`,
      ),
    'part--b1cb462be1': (r) =>
      partFromWhole(
        r,
        (a, p) =>
          `Государству принадлежат ${p}% акций предприятия, остальные — частным акционерам. Прибыль, распределяемая пропорционально долям, составила ${a} млн рублей. Сколько миллионов рублей получат частные акционеры?`,
        true,
      ),
    'part--b52977a20d': (r) =>
      partFromWhole(
        r,
        (a, p) =>
          `Бюджет города составляет ${a} млн рублей. На благоустройство выделено ${p}% бюджета. Сколько миллионов рублей выделено на благоустройство?`,
      ),
    'part--e673dc01f1': (r) =>
      partFromWhole(
        r,
        (a, p) =>
          `Из ${a} выпускников города ${p}% верно решили первую задачу. Сколько выпускников решили её правильно?`,
      ),
    'part--3d37472f3f': (r) =>
      partFromWhole(
        r,
        (a, p) => `В посёлке ${a} жителей, из них ${p}% — пенсионеры. Сколько пенсионеров живёт в посёлке?`,
      ),
    'part--cbe7879831': (r) => {
      const d = choose(r, [2, 4, 5, 8, 10, 20, 25]),
        a = r(1, d - 1);
      return task(
        'fractionPercent',
        [a, d],
        `${M(R`\dfrac{${a}}{${d}}`)} всех отдыхающих в санатории — дети. Сколько процентов всех отдыхающих составляют дети?`,
        (100 * a) / d,
        [L(R`\dfrac{${a}}{${d}}\cdot 100=${T((100 * a) / d)}`)],
      );
    },
    'ratio--90996e2716': (r) => {
      const a = r(2, 7),
        b = a + r(1, 5),
        k = r(7, 22),
        total = (a + b) * k;
      return task(
        'ratioPart',
        [a, b, total],
        `На выборах председателя совета голоса за двух кандидатов распределились в отношении ${a}:${b}. Всего проголосовали ${total} человек. Сколько голосов получил победитель?`,
        b * k,
        [L(`${a}+${b}=${a + b}`), divStep(total, a + b, k), costStep(k, b, b * k)],
      );
    },
    'ratio--8ca38cf53e': (r) => {
      const a = r(2, 9),
        b = a + r(1, 6),
        k = r(4, 20),
        diff = (b - a) * k;
      return task(
        'ratioDifference',
        [a, b, diff],
        `Длины двух рек относятся как ${a}:${b}. Более длинная река длиннее другой на ${diff} км. Найдите её длину в километрах.`,
        b * k,
        [L(`${b}-${a}=${b - a}`), divStep(diff, b - a, k), costStep(k, b, b * k)],
      );
    },
    'ratio--d1a205b3d0': (r) =>
      ratioPart(
        r,
        (a, b, total) =>
          `Зерновые и овощные культуры занимают площади в отношении ${a}:${b} соответственно. Общая площадь ${total} га. Сколько гектаров занимают овощные культуры?`,
      ),
    'ratio--51818b158b': (r) => {
      const pieces = choose(r, [5, 8, 10, 20, 25]),
        a = r(1, Math.floor((pieces - 1) / 2)),
        b = pieces - a;
      return task(
        'ratioPercent',
        [a, b],
        `За двух кандидатов на выборах отдали голоса в отношении ${a}:${b}. Сколько процентов голосов получил победитель?`,
        (100 * b) / (a + b),
        [L(`${a}+${b}=${a + b}`), L(R`\dfrac{${b}}{${a + b}}\cdot100=${(100 * b) / (a + b)}`)],
      );
    },
    'ratio--14d88df0ee': (r) =>
      ratioPart(
        r,
        (a, b) =>
          `Число хвойных и лиственных деревьев в сквере находится в отношении ${a}:${b} соответственно. Других деревьев нет. Сколько процентов деревьев являются лиственными?`,
        true,
      ),
    'ratio--fabfb079c5': (r) =>
      ratioPart(
        r,
        (a, b) =>
          `При приготовлении фарша говядину и свинину смешали в отношении ${a}:${b} по массе соответственно. Сколько процентов фарша составляет свинина?`,
        true,
      ),
    'ratio--bd912fd238': (r) =>
      ratioPart(
        r,
        (a, b, total) =>
          `Государство и частные акционеры владеют долями предприятия в отношении ${a}:${b}. Между ними распределяют ${total} млн рублей прибыли пропорционально долям. Сколько миллионов рублей получат частные акционеры?`,
      ),
    'ratio--30ac79e9e1': (r) => {
      const a = r(4, 9),
        b = r(2, 5),
        c = r(1, 3),
        k = r(3, 20),
        total = (a + b + c) * k;
      return task(
        'threeRatio',
        [a, b, c, b * k],
        `Чайную смесь готовят из листового чая, мяты и жасмина в отношении ${a}:${b}:${c} по массе. Для заказа использовали ${b * k} г мяты. Какова масса всей смеси в граммах?`,
        total,
        [divStep(b * k, b, k), L(`${a}+${b}+${c}=${a + b + c}`), costStep(k, a + b + c, total)],
      );
    },
    'ratio--80d2b6d87f': (r) => schoolRatio(r, false),
    'ratio--02e06acfa8': (r) => schoolRatio(r, true),
    'difference--c5982e3cbb': (r) =>
      relativePercent(
        r,
        1,
        (a, b) =>
          `В начале года абонентская база оператора насчитывала ${a} тыс. человек, а в конце — ${fmt(b)} тыс. На сколько процентов увеличилось число абонентов?`,
      ),
    'difference--1eeb20d498': (r) =>
      relativePercent(
        r,
        -1,
        (a, b) =>
          `Товар стоит ${a} руб., пенсионер заплатил за него ${fmt(b)} руб. Сколько процентов составляет предоставленная скидка?`,
      ),
    'difference--c0b7463055': (r) =>
      relativePercent(
        r,
        -1,
        (a, b) =>
          `Мобильный телефон стоил ${a} рублей. Сейчас его цена составляет ${fmt(b)} рублей. На сколько процентов снизилась цена?`,
      ),
    'difference--55866424ed': (r) =>
      relativePercent(
        r,
        -1,
        (a, b) =>
          `Футболка стоила ${a} рублей. После распродажи её цена равна ${fmt(b)} рублей. На сколько процентов снизилась цена?`,
      ),
    'difference--84168f301e': (r) => {
      const p = r(35, 95);
      return task(
        'complementPercent',
        [p],
        `Количество ДТП весной составило ${fmt(p / 100)} от количества ДТП зимой. На сколько процентов количество ДТП уменьшилось?`,
        100 - p,
        [`Весеннее количество составляет ${p}% зимнего.`, L(`100-${p}=${100 - p}`)],
      );
    },
    'difference--951f875237': (r) => {
      const d = choose(
        r,
        [
          2, 2.5, 3.125, 4, 5, 6.25, 8, 10, 12.5, 16, 20, 25, 31.25, 40, 50, 62.5, 80, 100, 125, 1.25, 1.6, 1.28,
          1.5625, 1.953125, 2.048, 2.56, 3.2, 4.096, 5.12, 6.4, 12.8, 32, 64,
        ],
      );
      return task(
        'timesDecrease',
        [d],
        `Число заболевших за месяц уменьшилось в ${fmt(d)} раз. На сколько процентов уменьшилось число заболевших?`,
        100 - 100 / d,
        [L(R`\dfrac{100}{${T(d)}}=${T(100 / d)}`), L(`100-${T(100 / d)}=${T(100 - 100 / d)}`)],
      );
    },
    'difference--e933a26a7a': (r) => {
      const p = r(30, 95);
      return task(
        'complementPercent',
        [p],
        `После уценки телевизора его цена составила ${fmt(p / 100)} первоначальной цены. На сколько процентов цена уменьшилась?`,
        100 - p,
        [`Новая цена равна ${p}% старой.`, L(`100-${p}=${100 - p}`)],
      );
    },
    'difference--2b5dc3752c': (r) => {
      const a = r(5, 15) * 100,
        p = r(5, 25),
        b = (a * (100 + p)) / 100;
      return task(
        'relativePercent',
        [a, b],
        `В прошлом учебном году в школе было ${a} учеников, сейчас их ${b}. На сколько процентов выросло число учащихся?`,
        p,
        [L(`${b}-${a}=${b - a}`), L(R`\dfrac{${b - a}}{${a}}\cdot100=${p}`)],
      );
    },
  });

  function fractionProb(yes, total, text, steps = []) {
    const answer = yes / total;
    return task('probability', [yes, total], text, answer, [
      ...steps,
      `Благоприятных исходов ${yes}, всего равновозможных исходов ${total}.`,
      L(R`P=\dfrac{${yes}}{${total}}=${T(answer)}`),
    ]);
  }
  function splitCounts(r) {
    const total = choose(r, [20, 25, 40, 50, 100]),
      a = r(2, total - 5),
      b = r(2, total - a - 2);
    return [a, b, total - a - b, total];
  }
  function ratioProb(r, context, larger = false) {
    const ratios = new Map();
    for (const total of [4, 5, 8, 10, 16, 20, 25, 32, 40, 50, 64, 80, 100, 125, 160, 200, 250, 320, 400]) {
      for (const small of [1, 2, 4, 5, 8, 10, 16, 20, 25, 32, 40, 50, 64, 80, 100, 125, 160, 200]) {
        if (2 * small <= total && total <= 101 * small) ratios.set((total - small) / small, [small, total]);
      }
    }
    const [small, total] = choose(r, [...ratios.values()]);
    const k = (total - small) / small;
    return fractionProb(larger ? total - small : small, total, context(k === 1 ? 1 : fmt(k)), [
      `Примем меньшее количество за ${small} частей. Найдём число частей для большего количества.`,
      costStep(small, k, total - small),
      L(`${small}+${total - small}=${total}`),
    ]);
  }
  function quality(r, context, badWanted = false) {
    const total = r(3, 24) * 100,
      bad = (r(1, 35) * total) / 100,
      yes = badWanted ? bad : total - bad;
    return fractionProb(yes, total, context(total, bad), badWanted ? [] : [L(`${total}-${bad}=${yes}`)]);
  }
  function complement(r, context) {
    const p = r(2, 98) / 100;
    return task('complement', [p], context(fmt(p)), 1 - p, [
      'События противоположные, в сумме их вероятности равны 1.',
      L(`1-${T(p)}=${T(1 - p)}`),
    ]);
  }
  function sumProb(r, context) {
    const p = r(5, 45) / 100,
      q = r(5, 45) / 100;
    return task('sumProbability', [p, q], context(fmt(p), fmt(q)), p + q, [
      'События несовместные: одновременно произойти они не могут. Поэтому складываем вероятности.',
      L(`${T(p)}+${T(q)}=${T(p + q)}`),
    ]);
  }
  function eventPair(r, context, type, p = null) {
    const chance = p === null ? r(8, 92) / 100 : p,
      not = 1 - chance;
    const v = type === 'both' ? chance * chance : type === 'one' ? 2 * chance * not : 1 - not * not;
    const steps = ['События независимы. Вероятности двух конкретных независимых исходов перемножаются.'];
    if (type === 'both') steps.push(costStep(chance, chance, v));
    else if (type === 'one')
      steps.push(
        L(`1-${T(chance)}=${T(not)}`),
        `Ровно один успех возможен в двух порядках.`,
        L(R`2\cdot ${T(chance)}\cdot ${T(not)}=${T(v)}`),
      );
    else
      steps.push(
        `Противоположное событие — ни одного успеха.`,
        L(`1-${T(chance)}=${T(not)}`),
        costStep(not, not, not * not),
        L(`1-${T(not * not)}=${T(v)}`),
      );
    return task('independentPair', [chance, type], context(fmt(chance)), v, steps);
  }
  function examTopics(r, a, b) {
    return sumProb(
      r,
      (p, q) =>
        `На экзамене по геометрии ученик отвечает на один случайно выбранный вопрос. Вероятность вопроса по теме «${a}» равна ${p}, по теме «${b}» — ${q}. Вопросов, одновременно относящихся к обеим темам, нет. Какова вероятность вопроса по одной из этих тем?`,
    );
  }
  function coin(r, type) {
    const p = r(20, 80) / 100;
    return eventPair(
      r,
      (chance) =>
        `Монету подбрасывают дважды независимо. Вероятность выпадения орла при каждом броске равна ${chance}. Найдите вероятность того, что орёл выпадет ${type === 'both' ? 'оба раза' : type === 'one' ? 'ровно один раз' : 'хотя бы один раз'}.`,
      type,
      p,
    );
  }
  function grade(r, type) {
    return eventPair(
      r,
      (p) =>
        `На запись в первый класс независимо друг от друга пришли двое детей. Вероятность того, что каждый пришедший ребёнок — мальчик, равна ${p}. Найдите вероятность того, что ${type === 'both' ? 'оба ребёнка — мальчики' : type === 'one' ? 'пришли мальчик и девочка' : 'среди пришедших хотя бы один мальчик'}.`,
      type,
    );
  }
  function football(r, type) {
    const club = choose(r, [
      'Молния',
      'Ракета',
      'Орбита',
      'Вымпел',
      'Метеор',
      'Факел',
      'Звезда',
      'Буря',
      'Волна',
      'Ветер',
      'Маяк',
      'Восход',
      'Космос',
      'Меридиан',
      'Спектр',
      'Стрела',
      'Олимп',
      'Импульс',
      'Сокол',
      'Кристалл',
    ]);
    const games = r(1, 9);
    return eventPair(
      r,
      () =>
        `Команда «${club}» участвует в турнире. Перед матчами номер ${games} и ${games + 1} судья справедливой жеребьёвкой независимо определяет, какая команда начнёт игру с мячом. Найдите вероятность того, что «${club}» начнёт с мячом ${type === 'both' ? 'оба матча' : type === 'one' ? 'ровно один матч' : 'хотя бы один матч'}.`,
      type,
      0.5,
    );
  }
  bind(5, {
    'count--f9df0d4610': (r) => {
      const [a, b, c, t] = splitCounts(r);
      return fractionProb(
        a,
        t,
        `В пенале ${a} твёрдых, ${b} мягких и ${c} карандашей средней твёрдости. Достают один карандаш случайным образом. Какова вероятность, что он твёрдый?`,
        [L(`${a}+${b}+${c}=${t}`)],
      );
    },
    'count--2ef3e9859e': (r) => {
      const [a, b, c, t] = splitCounts(r);
      return fractionProb(
        b,
        t,
        `На блюде одинаковые с виду пирожки: ${a} с картофелем, ${b} с капустой, ${c} с яблоками. Ученик выбирает один наугад. Найдите вероятность того, что он с капустой.`,
        [L(`${a}+${b}+${c}=${t}`)],
      );
    },
    'count--a8fd7f6d30': (r) =>
      ratioProb(
        r,
        (k) =>
          `На ферме содержат кур и гусей. Кур ${k === 1 ? 'столько же, сколько' : `в ${k} раз больше, чем`} гусей. Найдите вероятность того, что случайно выбранная птица — гусь.`,
      ),
    'count--828c1b0a8f': (r) => {
      const t = choose(r, [8, 10, 16, 20, 25, 40]),
        a = r(2, t - 2);
      return fractionProb(
        a,
        t,
        `Из ${t} туристов по жребию выбирают ${a} человек для похода за водой. Какова вероятность того, что туристка Вера окажется среди выбранных?`,
      );
    },
    'count--5d851b3f58': (r) =>
      ratioProb(
        r,
        (k) =>
          `В коробке только пакетики зелёного и чёрного чая. Пакетиков с чёрным чаем ${k === 1 ? 'столько же, сколько' : `в ${k} раз больше, чем`} с зелёным. Какова вероятность, что случайный пакетик окажется с зелёным чаем?`,
      ),
    'count--c74f9ab549': (r) =>
      ratioProb(
        r,
        (k) =>
          `В непрозрачном мешке только белые и чёрные шары. Чёрных ${k === 1 ? 'столько же, сколько' : `в ${k} раз больше, чем`} белых. Наугад выбирают один шар. Какова вероятность выбрать чёрный?`,
        true,
      ),
    'count--fa7e360be7': (r) =>
      quality(
        r,
        (t, b) =>
          `Из ${t} новых батареек в среднем ${b} разряжены. Найдите вероятность, что случайно выбранная батарейка заряжена.`,
      ),
    'count--ac7bb50b12': (r) => {
      const candidates = [];
      for (let d = 5; d <= 100; d++) {
        const yes = Math.floor(999 / d) - Math.floor(99 / d);
        if (yes % 9 === 0) candidates.push(d);
      }
      const d = choose(r, candidates),
        yes = Math.floor(999 / d) - Math.floor(99 / d);
      return fractionProb(
        yes,
        900,
        `Случайным образом выбирают одно трёхзначное натуральное число. Найдите вероятность, что оно делится на ${d}.`,
        [
          `Трёхзначные числа от 100 до 999, всего ${M('999-100+1=900')}.`,
          `Чисел, кратных ${d}, в этом диапазоне ${M(`${Math.floor(999 / d)}-${Math.floor(99 / d)}=${yes}`)}.`,
        ],
      );
    },
    'count--a27dc7e493': (r) => {
      const t = choose(r, [40, 50, 80, 100]),
        days = choose(r, [3, 4, 5]),
        a = r(5, 12),
        first = t - (days - 1) * a;
      if (first < 1)
        return fractionProb(
          10,
          40,
          `Конкурс проводится 4 дня, выступают 40 участников. В первый день выступают 10 человек, остальных распределили поровну между тремя днями. Порядок выступлений определён жребием. Какова вероятность выступления выбранного конкурсанта во второй день?`,
        );
      const day = r(2, days);
      return fractionProb(
        a,
        t,
        `На конкурсе ${t} участников, конкурс длится ${days} дней. В первый день выступают ${first} человек, остальные распределены поровну между другими днями. Порядок определён жребием. Какова вероятность выступления выбранного участника в день номер ${day}?`,
        [L(`${t}-${first}=${t - first}`), divStep(t - first, days - 1, a)],
      );
    },
    'count--55bcb7211f': (r) => {
      const t = choose(r, [40, 50, 80, 100]),
        a = r(5, t / 2 - 5),
        b = t / 2 - a;
      return fractionProb(
        b,
        t,
        `На конференции запланировано ${t} докладов на четыре дня. В первые два дня выступают по ${a} докладчиков, в остальные два — поровну. Порядок определяется жребием. Какова вероятность, что доклад профессора будет на третий день?`,
        [L(`${t}-2\\cdot ${a}=${2 * b}`), divStep(2 * b, 2, b)],
      );
    },
    'count--839b663242': (r) => {
      const [a, b, c, t] = splitCounts(r);
      return fractionProb(
        c,
        t,
        `На первенстве выступают ${a} гимнасток из Венгрии, ${b} из Италии, остальные — из Франции. Всего ${t} участниц. Очерёдность определяют жребием. Какова вероятность, что первой выступит гимнастка из Франции?`,
        [L(`${t}-${a}-${b}=${c}`)],
      );
    },
    'count--8c1233f8ca': (r) => {
      const groups = choose(r, [2, 4, 5, 8, 10, 20]),
        n = r(2, 6),
        wanted = r(1, groups);
      return fractionProb(
        n,
        groups * n,
        `В турнире участвуют ${groups * n} команд. Их случайно распределяют на ${groups} равных групп по ${n} команд, вытягивая карточки с номерами групп. Найдите вероятность того, что выбранная команда попадёт в группу ${wanted}.`,
      );
    },
    'count--dfddbeed22': (r) =>
      quality(
        r,
        (t, b) =>
          `В среднем из ${t} мониторов ${b} неисправны. Какова вероятность, что случайно выбранный монитор исправен?`,
      ),
    'count--28a4b186a9': (r) =>
      quality(
        r,
        (t, b) =>
          `Из ${t} пакетов молока в среднем ${b} имеют повреждённую упаковку и протекают. Какова вероятность, что случайно выбранный пакет не протекает?`,
      ),
    'count--ac44b928fb': (r) =>
      quality(
        r,
        (t, b) =>
          `Из ${t} саженцев крыжовника в среднем ${b} не приживаются. Какова вероятность приживания случайно выбранного саженца?`,
      ),
    'count--cc8a4da863': (r) =>
      quality(
        r,
        (t, b) =>
          `В среднем из ${t} семян фасоли не прорастают ${b}. Найдите вероятность прорастания случайно выбранного семени.`,
      ),
    'count--193bf8ce41': (r) =>
      quality(
        r,
        (t, b) =>
          `Из ${t} черенков роз в среднем ${b} не укореняются. Найдите вероятность, что случайно выбранный черенок укоренится.`,
      ),
    'count--0494ea0ea7': (r) =>
      quality(
        r,
        (t, b) =>
          `Из партии в ${t} чистых компакт-дисков в среднем ${b} непригодны для записи. Найдите вероятность, что случайно выбранный диск пригоден для записи.`,
      ),
    'count--db91d13171': (r) =>
      quality(
        r,
        (t, b) =>
          `Из ${t} карт памяти в среднем ${b} не работают. Найдите вероятность исправности случайно выбранной карты.`,
      ),
    'count--be8a780149': (r) =>
      quality(
        r,
        (t, b) =>
          `В среднем из ${t} новых клавиатур ${b} неисправны. Какова вероятность того, что случайная клавиатура исправна?`,
      ),
    'count--a364dcce6a': (r) =>
      quality(
        r,
        (t, b) =>
          `Из ${t} сумок в среднем ${b} имеют дефект. Какова вероятность обнаружить дефект у случайно выбранной сумки?`,
        true,
      ),
    'count--a25527b9d4': (r) =>
      quality(
        r,
        (t, b) =>
          `Из ${t} сумок фабрики в среднем ${b} имеют скрытый дефект. Какова вероятность, что случайная сумка его не имеет?`,
      ),
    'count--adde1009c6': (r) => {
      const t = choose(r, [4, 5, 8, 10, 16, 20, 25]),
        name = choose(r, ['Саша', 'Коля', 'Аня', 'Вера', 'Лена', 'Маша']);
      return fractionProb(
        t - 1,
        t,
        `${t} игроков проводят равновероятную жеребьёвку, кто начнёт игру. Какова вероятность того, что первым будет не ${name}?`,
      );
    },
    'count--1702664456': (r) =>
      quality(
        r,
        (t, b) =>
          `Из ${t} луковиц тюльпанов в среднем ${b} не прорастают. Найдите вероятность прорастания случайно выбранной луковицы.`,
      ),
    'count--58b02567f2': (r) => {
      const [a, b, c, t] = splitCounts(r);
      return fractionProb(
        a,
        t,
        `В соревнованиях по метанию диска участвуют ${a} спортсменов из Греции, ${b} из Болгарии и ${c} из Сербии. Порядок определяется жребием. Какова вероятность, что последним выступит спортсмен из Греции?`,
        [L(`${a}+${b}+${c}=${t}`)],
      );
    },
    'count--6d9ee0bb6b': (r) => {
      const [a, b, c, t] = splitCounts(r),
        pos = r(1, t);
      return fractionProb(
        b,
        t,
        `На семинаре выступают ${a} учёных из Франции, ${b} из России и ${c} из Испании. Каждый делает один доклад. Порядок определён жребием. Какова вероятность, что доклад под номером ${pos} сделает учёный из России?`,
        [L(`${a}+${b}+${c}=${t}`)],
      );
    },
    'count--5b7d556d0d': (r) =>
      quality(
        r,
        (t, b) =>
          `В среднем из ${t} насосов для сада ${b} подтекают. Найдите вероятность, что случайно выбранный насос подтекает.`,
        true,
      ),
    'count--d6432c9a4c': (r) =>
      quality(
        r,
        (t, b) =>
          `Из ${t} садовых насосов в среднем ${b} подтекают. Какова вероятность, что случайный насос не подтекает?`,
      ),
    'count--9b10c7c7dc': (r) => {
      const [a, b, c, t] = splitCounts(r);
      return fractionProb(
        c,
        t,
        `На олимпиаде ${t} участников. В первой аудитории разместят ${a}, во второй — ${b}, остальных — в резервной. Места распределяют случайно. Какова вероятность, что участник попадёт в резервную аудиторию?`,
        [L(`${t}-${a}-${b}=${c}`)],
      );
    },
    'count--c8be7a3940': (r) => {
      const t = choose(r, [4, 5, 8, 10, 16, 20, 25]),
        name = choose(r, ['Коровка', 'Белочка', 'Ирис', 'Мишка', 'Ласточка']);
      return fractionProb(
        1,
        t,
        `В кармане лежат ${t} разных конфет, среди них одна конфета «${name}». Доставая ключи, ребёнок случайно выронил одну конфету. Какова вероятность, что это была конфета «${name}»?`,
      );
    },
    'count--a77ae569e6': (r) => {
      const total = r(10, 30) * 10,
        a = (r(1, 3) * total) / 10,
        b = (r(1, 3) * total) / 10;
      return fractionProb(
        a + b,
        total,
        `В самолёте ${total} мест. Из них ${a} рядом с запасными выходами и ${b} за разделительными перегородками, все остальные неудобны пассажиру высокого роста. Найдите вероятность, что при равновероятном случайном распределении пассажир получит удобное место.`,
        [L(`${a}+${b}=${a + b}`)],
      );
    },
    'count--bf2559512f': (r) => {
      const [a, b, c, t] = splitCounts(r);
      return fractionProb(
        b,
        t,
        `Свободны ${a} чёрных, ${b} жёлтых и ${c} белых машин такси. Диспетчер случайно выбирает одну из машин для заказа. Найдите вероятность приезда жёлтой машины.`,
        [L(`${a}+${b}+${c}=${t}`)],
      );
    },
    'count--5a7d0f695b': (r) => {
      const total = choose(r, [20, 25, 40, 50, 100]),
        a = r(2, total - 2);
      return fractionProb(
        total - a,
        total,
        `У таксопарка ${total} машин, ${a} чёрных, остальные жёлтые. Одну свободную машину выбирают наугад. Какова вероятность приезда жёлтой машины?`,
        [L(`${total}-${a}=${total - a}`)],
      );
    },
    'count--4339bbf0f0': (r) => {
      const total = choose(r, [20, 25, 40, 50, 100]),
        a = r(2, total - 2);
      return fractionProb(
        total - a,
        total,
        `В шкафу ${total} чашек, из них ${a} с рисунком из красных цветов, остальные с синими цветами. Выбирают чашку случайным образом. Какова вероятность рисунка с синими цветами?`,
        [L(`${total}-${a}=${total - a}`)],
      );
    },
    'count--0355039dbb': (r) => {
      const total = choose(r, [20, 25, 40, 50, 100]),
        a = r(2, total - 2);
      return fractionProb(
        a,
        total,
        `В списке ${total} экзаменационных билетов по географии. В ${a} из них есть вопрос по теме «Страны Азии». Какова вероятность вытянуть такой билет?`,
      );
    },
    'count--a81acdd17f': (r) => {
      const total = choose(r, [20, 25, 40, 50, 100]),
        a = r(2, total - 2);
      return fractionProb(
        total - a,
        total,
        `На экзамене ${total} билетов, ученик подготовил все, кроме ${a}. Какова вероятность, что ему достанется выученный билет?`,
        [L(`${total}-${a}=${total - a}`)],
      );
    },
    'complement--2a26a95393': (r) =>
      complement(
        r,
        (p) =>
          `Вероятность того, что новая ручка пишет плохо или не пишет, равна ${p}. Какова вероятность, что она пишет хорошо?`,
      ),
    'complement--487800f6aa': (r) =>
      complement(
        r,
        (p) =>
          `Вероятность разбить экран телефона при падении на твёрдый пол равна ${p}. Найдите вероятность того, что экран при таком падении останется целым.`,
      ),
    'sum--cd97aaac3e': (r) => examTopics(r, 'Параллельные прямые', 'Треугольники'),
    'sum--01c3644c51': (r) =>
      sumProb(
        r,
        (p, q) =>
          `В кафе к заказу случайно добавляют один бесплатный десерт. Вероятность получить печенье равна ${p}, а эклер — ${q}. Найдите вероятность того, что посетителю принесут печенье или эклер.`,
      ),
    'sum--96604c28a7': (r) => examTopics(r, 'Внешний угол', 'Тригонометрия'),
    'sum--bdde8a422f': (r) => examTopics(r, 'Вписанная окружность', 'Тригонометрия'),
    'sum--10bcda3a45': (r) => examTopics(r, 'Тригонометрия', 'Вписанная окружность'),
    'sum--3536f8b226': (r) => examTopics(r, 'Внешний угол', 'Вписанная окружность'),
    'sum--5c217bed9b': (r) => examTopics(r, 'Тригонометрия', 'Внешний угол'),
    'sum--6b95be9628': (r) => examTopics(r, 'Вписанная окружность', 'Внешний угол'),
    'sum--f5c5156ddf': (r) => examTopics(r, 'Внешние углы', 'Тригонометрические функции'),
    'independent--0d5a66709c': (r) => grade(r, 'both'),
    'independent--8799499a72': (r) => grade(r, 'one'),
    'independent--7cc35c99d1': (r) => grade(r, 'atLeast'),
    'independent--de511b62a2': (r) =>
      eventPair(
        r,
        (p) =>
          `В магазине установлены два платёжных терминала. Каждый неисправен с вероятностью ${p} независимо от другого. Найдите вероятность того, что оба неисправны.`,
        'both',
      ),
    'independent--787183b32a': (r) => coin(r, 'both'),
    'independent--e6ce5dbed0': (r) => coin(r, 'one'),
    'independent--8355bf0dc8': (r) => coin(r, 'atLeast'),
    'independent--82c656ed05': (r) =>
      eventPair(
        r,
        (p) =>
          `Вероятность неисправности одной батарейки равна ${p}. В упаковке две батарейки, состояние каждой не зависит от состояния другой. Какова вероятность, что обе неисправны?`,
        'both',
      ),
    'independent--51f57dcab5': (r) => football(r, 'both'),
    'independent--bd78ae1369': (r) => football(r, 'one'),
    'independent--1dc8a66fa0': (r) => football(r, 'atLeast'),
    'independent--23352fbe0f': (r) =>
      eventPair(
        r,
        (p) =>
          `В помещении две одинаковые лампы. Вероятность перегорания каждой за год равна ${p}, перегорания независимы. Найдите вероятность, что за год перегорят обе.`,
        'both',
      ),
  });

  function delayed(r, findSpeed) {
    const v = r(45, 80),
      w = r(50, 90),
      delay = r(1, 3),
      t = r(2, 5),
      first = v * (delay + t),
      second = w * t,
      D = first + second;
    return findSpeed
      ? task(
          'delayedSpeed',
          [D, w, delay, first],
          `Из города А в город Б выехал автомобиль. Через ${delay} ч из Б навстречу ему выехал второй автомобиль со скоростью ${w} км/ч. Расстояние между городами ${D} км, место встречи находится в ${first} км от А. Найдите скорость первого автомобиля в км/ч.`,
          v,
          [
            L(`${D}-${first}=${second}`),
            divStep(second, w, t),
            L(`${t}+${delay}=${t + delay}`),
            divStep(first, t + delay, v),
          ],
        )
      : task(
          'delayedPlace',
          [D, v, w, delay],
          `Расстояние между городами А и Б равно ${D} км. Из А со скоростью ${v} км/ч выехал автомобиль, через ${delay} ч из Б навстречу ему выехал автомобиль со скоростью ${w} км/ч. На каком расстоянии от А они встретятся? Ответ дайте в километрах.`,
          first,
          [
            costStep(v, delay, v * delay),
            L(`${D}-${v * delay}=${D - v * delay}`),
            L(`${v}+${w}=${v + w}`),
            divStep(D - v * delay, v + w, t),
            L(`${t}+${delay}=${t + delay}`),
            costStep(v, t + delay, first),
          ],
        );
  }
  function constantSpeed(r, who, verb, base) {
    const rate = r(base, base + 12),
      a = r(3, 8) * 6,
      b = r(2, 10) * 6;
    const d = (rate * a) / 60,
      result = (rate * b) / 60;
    return task(
      'constantSpeed',
      [d, a, b],
      `За ${a} мин ${who} ${verb} ${fmt(d)} км. Какое расстояние в километрах он преодолеет за ${b} мин при той же скорости?`,
      result,
      [
        `За одну минуту преодолевает ${M(R`\dfrac{${T(d)}}{${a}}`)} км.`,
        L(R`\dfrac{${T(d)}}{${a}}\cdot ${b}=${T(result)}`),
      ],
    );
  }
  function average(r, kind) {
    let speeds, times, distances, text, answer;
    if (kind === 'return') {
      const k = r(6, 24),
        a = choose(r, [2, 3]) * k,
        b = 6 * k;
      speeds = [a, b];
      times = [b / a, 1];
      distances = [b, b];
      text = `Путешественник ехал в соседний город со скоростью ${a} км/ч, а обратно — по тому же маршруту со скоростью ${b} км/ч. Найдите среднюю скорость за весь путь в км/ч.`;
    } else if (kind === 'equal') {
      const k = r(9, 24);
      const option = r(0, 1);
      speeds = option ? [3 * k, 4 * k, 6 * k] : [2 * k, 3 * k, 6 * k];
      times = option ? [4, 3, 2] : [3, 2, 1];
      distances = speeds.map((v, i) => v * times[i]);
      text = `Первую треть пути автомобиль ехал со скоростью ${speeds[0]} км/ч, вторую — ${speeds[1]} км/ч, последнюю — ${speeds[2]} км/ч. Найдите среднюю скорость на всём пути в км/ч.`;
    } else {
      const v = r(50, 85),
        d = r(2, 7);
      times = [r(1, 4), r(1, 4), r(1, 4)];
      speeds = [v - d * times[1], v + d * times[0], v];
      distances = speeds.map((v, i) => v * times[i]);
      text =
        kind === 'time'
          ? `На первом участке автомобиль ехал ${times[0]} ч со скоростью ${speeds[0]} км/ч, на втором — ${times[1]} ч со скоростью ${speeds[1]} км/ч, на третьем — ${times[2]} ч со скоростью ${speeds[2]} км/ч. Найдите среднюю скорость на всём пути в км/ч.`
          : `На первом участке автомобиль проехал ${distances[0]} км со скоростью ${speeds[0]} км/ч, на втором — ${distances[1]} км со скоростью ${speeds[1]} км/ч, на третьем — ${distances[2]} км со скоростью ${speeds[2]} км/ч. Найдите среднюю скорость в км/ч.`;
    }
    const path = distances.reduce((x, y) => x + y, 0),
      time = times.reduce((x, y) => x + y, 0);
    answer = path / time;
    const steps = ['Средняя скорость — весь путь, делённый на всё время.'];
    if (kind === 'return' || kind === 'equal')
      steps.push(
        `Так как длины участков равны, примем длину каждого участка за ${distances[0]} км. От выбора единицы пути средняя скорость не зависит.`,
      );
    speeds.forEach((v, i) =>
      steps.push(kind === 'time' ? costStep(v, times[i], distances[i]) : divStep(distances[i], v, times[i])),
    );
    steps.push(L(`${distances.join('+')}=${path}`), L(`${times.join('+')}=${time}`), divStep(path, time, answer));
    return task('averageSpeed', [distances, speeds], text, answer, steps);
  }
  function alloy(r, two) {
    const low = r(1, 4) * 5,
      high = low + r(5, 10) * 5,
      mid = low + 5;
    // Массы подбираются с целым отношением частей по балансу вещества.
    const firstMass = (high - mid) * r(2, 6),
      secondMass = (firstMass * (mid - low)) / (high - mid);
    if (two) {
      const a = secondMass,
        b = firstMass;
      return task(
        'alloyDifference',
        [a, high, low, mid],
        `Первый сплав содержит ${high}% никеля, второй — ${low}%. Их смешали и получили сплав с содержанием никеля ${mid}%. Масса первого сплава ${a} кг. На сколько килограммов масса первого сплава меньше массы второго?`,
        b - a,
        [
          `Обозначим массу второго сплава через ${M('x')} кг. При смешивании масса никеля сохраняется.`,
          L(R`${a}\cdot ${T(high / 100)}+${T(low / 100)}x=${T(mid / 100)}(${a}+x)`),
          L(R`${T((a * (high - mid)) / 100)}=${T((mid - low) / 100)}x`),
          divStep((a * (high - mid)) / 100, (mid - low) / 100, b),
          L(`${b}-${a}=${b - a}`),
        ],
      );
    }
    const a = firstMass,
      b = secondMass;
    return task(
      'alloyTotal',
      [a, low, high, mid],
      `Первый сплав содержит ${low}% меди, второй — ${high}%. При смешивании получили сплав с содержанием меди ${mid}%. Масса первого сплава равна ${a} кг. Найдите массу смеси в килограммах.`,
      a + b,
      [
        `Обозначим массу второго сплава через ${M('x')} кг. Запишем равенство масс меди.`,
        L(R`${a}\cdot ${T(low / 100)}+${T(high / 100)}x=${T(mid / 100)}(${a}+x)`),
        L(R`${T((high - mid) / 100)}x=${T((a * (mid - low)) / 100)}`),
        divStep((a * (mid - low)) / 100, (high - mid) / 100, b),
        L(`${a}+${b}=${a + b}`),
      ],
    );
  }
  bind(20, {
    'motion--f91d624eb8': (r) => {
      const a = r(45, 75),
        b = r(55, 95),
        t = r(2, 7),
        D = (a + b) * t;
      return task(
        'meeting',
        [D, a, b],
        `Автомобили одновременно выехали навстречу друг другу из двух городов на расстоянии ${D} км. Скорости автомобилей ${a} и ${b} км/ч. Через сколько часов они встретятся?`,
        t,
        [L(`${a}+${b}=${a + b}`), divStep(D, a + b, t)],
      );
    },
    'motion--480b1251aa': (r) => delayed(r, false),
    'motion--569c6feec7': (r) => delayed(r, true),
    'motion--3bef71e724': (r) => {
      const a = r(45, 85),
        b = r(45, 90),
        t = r(2, 7),
        D = (a + b) * t;
      return task(
        'meetSpeed',
        [D, b * t, t],
        `Из городов А и Б одновременно навстречу друг другу выехали два автомобиля. Расстояние между городами ${D} км. Через ${t} ч они встретились в ${b * t} км от Б. Найдите скорость автомобиля из А в км/ч.`,
        a,
        [L(`${D}-${b * t}=${a * t}`), divStep(a * t, t, a)],
      );
    },
    'motion--7bdbb4b95c': (r) => {
      const a = choose(r, [10, 12, 15]),
        b = choose(r, [18, 20, 24]),
        d = choose(r, [3, 6, 9, 12]),
        diff = (d / a) * 60 - (d / b) * 60;
      return task(
        'bikeDelay',
        [2 * d, a, b],
        `Из двух посёлков, расстояние между которыми ${2 * d} км, навстречу друг другу выехали велосипедисты. Первый ехал со скоростью ${a} км/ч, второй со скоростью ${b} км/ч. Они встретились ровно на середине пути. На сколько минут позже первого выехал второй?`,
        diff,
        [
          divStep(2 * d, 2, d),
          L(R`\dfrac{${d}}{${a}}\cdot 60=${T((d / a) * 60)}`),
          L(R`\dfrac{${d}}{${b}}\cdot 60=${T((d / b) * 60)}`),
          L(`${T((d / a) * 60)}-${T((d / b) * 60)}=${T(diff)}`),
        ],
      );
    },
    'motion--749387c432': (r) => {
      const v = r(12, 23),
        c = r(2, 5),
        k = r(1, 3),
        d = (v + c) * (v - c) * k,
        stop = r(1, 4),
        time = (v - c) * k + (v + c) * k + stop;
      return task(
        'riverRound',
        [v, c, stop, time],
        `Теплоход со скоростью ${v} км/ч в стоячей воде пошёл по течению реки, сделал стоянку ${stop} ч и вернулся обратно. Скорость течения ${c} км/ч. Весь рейс занял ${time} ч. Сколько километров прошёл теплоход за рейс?`,
        2 * d,
        [
          L(`${v}+${c}=${v + c}`),
          L(`${v}-${c}=${v - c}`),
          L(`${time}-${stop}=${time - stop}`),
          `Пусть расстояние в одну сторону равно ${M('x')} км.`,
          L(R`\dfrac{x}{${v + c}}+\dfrac{x}{${v - c}}=${time - stop}`),
          L(R`(${v - c}+${v + c})x=${time - stop}\cdot ${v + c}\cdot ${v - c}`),
          L(`x=${d}`),
          costStep(d, 2, 2 * d),
        ],
      );
    },
    'motion--2357943daa': (r) => {
      const a = r(3, 5),
        b = a + r(1, 4),
        k = r(1, 4),
        distance = ((a + b) * k) / 2,
        place = a * k;
      return task(
        'walkMeet',
        [distance, a, b],
        `Два туриста одновременно вышли из одного дома по дороге к беседке в ${fmt(distance)} км. Один идёт со скоростью ${a} км/ч, второй — ${b} км/ч. Достигнув беседки, второй сразу идёт обратно с той же скоростью. На каком расстоянии от дома они встретятся? Ответ в километрах.`,
        place,
        [
          `До встречи суммарный путь обоих равен удвоенному расстоянию до беседки.`,
          costStep(distance, 2, 2 * distance),
          L(`${a}+${b}=${a + b}`),
          divStep(2 * distance, a + b, k),
          costStep(a, k, place),
        ],
      );
    },
    'motion--4d67d7b344': (r) => {
      const a = r(3, 6),
        d = r(6, 12),
        b = a + d,
        t = r(2, 5),
        D = (a + b) * t;
      return task(
        'walkBike',
        [D, t, d],
        `Пешеход и велосипедист одновременно отправились навстречу друг другу из посёлков с расстоянием ${D} км. Они встретились через ${t} ч. Велосипедист двигался на ${d} км/ч быстрее пешехода. Какова скорость пешехода в км/ч?`,
        a,
        [divStep(D, t, a + b), L(`${a + b}-${d}=${2 * a}`), divStep(2 * a, 2, a)],
      );
    },
    'motion--b08ddbc24e': (r) => constantSpeed(r, 'автобус', 'проехал', 40),
    'motion--41e242fbc8': (r) => constantSpeed(r, 'автомобиль', 'проехал', 55),
    'motion--b0e1a4b96e': (r) => constantSpeed(r, 'велосипедист', 'проехал', 10),
    'motion--cfe9d42522': (r) => constantSpeed(r, 'мотоциклист', 'проехал', 40),
    'motion--a9b4a6f411': (r) => {
      const a = r(3, 6),
        t = r(2, 6) * 15,
        other = r(2, 8) * 15;
      return task(
        'constantSpeed',
        [(a * t) / 60, t, other],
        `Пешеход за ${t} мин прошёл ${fmt((a * t) / 60)} км. Сколько километров он пройдёт за ${other} мин с той же скоростью?`,
        (a * other) / 60,
        [L(R`\dfrac{${T((a * t) / 60)}}{${t}}\cdot ${other}=${T((a * other) / 60)}`)],
      );
    },
    'motion--bbbb2f03e5': (r) => download(r),
    'motion--dc3eb3bf6a': (r) => {
      const v = r(9, 18),
        c = r(1, 3),
        k = r(1, 3),
        d = (v * v - c * c) * k,
        delta = 2 * c * k;
      return task(
        'boatSpeed',
        [d, delta, c],
        `Моторная лодка прошла против течения ${d} км и вернулась обратно. На обратный путь она затратила на ${delta} ч меньше. Скорость течения ${c} км/ч. Найдите скорость лодки в неподвижной воде в км/ч.`,
        v,
        [
          `Собственную скорость обозначим ${M('x')}, где ${M(`x>${c}`)}. Скорость против течения ${M(`x-${c}`)}, по течению — ${M(`x+${c}`)}.`,
          L(R`\dfrac{${d}}{x-${c}}-\dfrac{${d}}{x+${c}}=${delta}`),
          L(R`\dfrac{${2 * c * d}}{x^2-${c * c}}=${delta}`),
          L(`x^2-${c * c}=${v * v - c * c}`),
          L(`x^2=${v * v}`),
          `Берём положительный корень, больший скорости течения.`,
          L(`x=${v}`),
        ],
      );
    },
    'motion--82db920273': (r) => {
      const a = r(2, 5),
        delta = r(1, 4),
        up = r(2, 6),
        down = r(1, 4),
        D = a * up + (a + delta) * down;
      return task(
        'touristDown',
        [D, up + down, down, delta],
        `Турист преодолел ${D} км за ${up + down} ч. На спуск он затратил ${down} ч, остальное время — на подъём. Скорость на спуске на ${delta} км/ч больше, чем на подъёме. Найдите скорость на спуске в км/ч.`,
        a + delta,
        [
          `На подъём ушло ${up} ч. Если бы турист весь путь двигался со скоростью подъёма, путь был бы меньше на ${delta} км за каждый час спуска.`,
          costStep(delta, down, delta * down),
          L(`${D}-${delta * down}=${a * (up + down)}`),
          divStep(a * (up + down), up + down, a),
          L(`${a}+${delta}=${a + delta}`),
        ],
      );
    },
    'motion--ad576f156f': (r) => average(r, 'return'),
    'motion--60f967195e': (r) => average(r, 'equal'),
    'motion--5c7de13948': (r) => average(r, 'time'),
    'motion--b5fd09ea02': (r) => average(r, 'distance'),
    'mixtures--ea24670b8e': (r) => {
      const a = r(2, 9),
        p = 2 * r(5, 25),
        water = a;
      return task(
        'mixture',
        [a, p, water, 0],
        `В ёмкость с ${a} кг ${p}%-го раствора добавили ${water} кг чистой воды. Какой процент вещества содержит получившийся раствор?`,
        p / 2,
        [
          ...percentSteps(a, p),
          L(`${a}+${water}=${a + water}`),
          L(R`\dfrac{${T((a * p) / 100)}}{${a + water}}\cdot 100=${p / 2}`),
        ],
      );
    },
    'mixtures--a2b7673637': (r) => {
      const p = r(5, 35),
        q = r(p + 1, 60);
      return task(
        'mixture',
        [1, p, 1, q],
        `Смешали равные массы ${p}%-го и ${q}%-го растворов одного вещества. Какова концентрация смеси в процентах?`,
        (p + q) / 2,
        [
          `Примем массу каждого раствора за 1 кг.`,
          ...percentSteps(1, p),
          ...percentSteps(1, q),
          L(R`\dfrac{${T(p / 100)}+${T(q / 100)}}{2}\cdot100=${T((p + q) / 2)}`),
        ],
      );
    },
    'mixtures--c9de90a137': (r) => {
      const k = r(1, 6),
        a = 2 * k,
        b = 3 * k,
        p = r(5, 35),
        q = r(5, 50);
      return task(
        'mixture',
        [a, p, b, q],
        `Смешали ${a} кг ${p}%-го раствора и ${b} кг ${q}%-го раствора одного вещества. Найдите концентрацию полученного раствора в процентах.`,
        (a * p + b * q) / (a + b),
        [
          ...percentSteps(a, p),
          ...percentSteps(b, q),
          L(`${T((a * p) / 100)}+${T((b * q) / 100)}=${T((a * p + b * q) / 100)}`),
          L(`${a}+${b}=${a + b}`),
          L(R`\dfrac{${T((a * p + b * q) / 100)}}{${a + b}}\cdot 100=${T((a * p + b * q) / (a + b))}`),
        ],
      );
    },
    'mixtures--9011105eb4': (r) => alloy(r, true),
    'mixtures--2bcc0b8dbe': (r) => alloy(r, false),
    'work--e92ab8913f': (r) => {
      const a = r(12, 20),
        b = 2 * a,
        time = r(1, 4),
        questions = b * time,
        diff = time * 60;
      return task(
        'testWork',
        [a, b, diff],
        `Два школьника решают одинаковый тест. Первый отвечает за час на ${a} вопросов, второй — на ${b}. Они начали одновременно, а первый закончил на ${diff} мин позже второго. Сколько вопросов в тесте?`,
        questions,
        [
          `Второй работает вдвое быстрее первого, поэтому его время вдвое меньше. Разность времён равна времени работы второго.`,
          divStep(diff, 60, time),
          costStep(b, time, questions),
        ],
      );
    },
    'work--3cd62de929': (r) => {
      const a = choose(r, [1.25, 1.5, 2]),
        b = choose(r, [1.25, 1.5, 2]),
        time = r(2, 6) * 4,
        total = time * (1 + a + b);
      return task(
        'painters',
        [total, a, b],
        `Один маляр выполнил бы заказ за ${fmt(total)} ч. Вместе с ним работают ещё два маляра, производительности которых в ${fmt(a)} и ${fmt(b)} раза больше его производительности. За сколько часов втроём они выполнят заказ?`,
        time,
        [
          `Примем производительность первого за единицу. Общая производительность в его единицах равна`,
          L(`1+${T(a)}+${T(b)}=${T(1 + a + b)}`),
          divStep(total, 1 + a + b, time),
        ],
      );
    },
    'work--a7bd32b8b4': (r) => {
      const k = r(3, 42),
        a = 2 * k,
        b = 3 * k,
        c = 6 * k;
      return task(
        'threeWork',
        [a, b, c],
        `Первый насос наполняет ёмкость за ${a} мин, второй — за ${b} мин, третий — за ${c} мин. За сколько минут они наполнят её совместно?`,
        k,
        [
          `За минуту насосы наполняют соответственно ${M(R`\dfrac1{${a}},\dfrac1{${b}},\dfrac1{${c}}`)} ёмкости.`,
          L(R`\dfrac1{${a}}+\dfrac1{${b}}+\dfrac1{${c}}=\dfrac{3+2+1}{${6 * k}}=\dfrac1{${k}}`),
          L(R`1:\dfrac1{${k}}=${k}`),
        ],
      );
    },
  });

  function formulaTask(model, values, description, formula, question, answer, steps) {
    return task(model, values, `${description} ${M(formula)}. ${question}`, answer, [
      'Подставим данные из условия в формулу.',
      ...steps,
    ]);
  }
  const formula = (model, values, description, rule, question, answer, expression) =>
    formulaTask(model, values, description, rule, question, answer, [L(expression)]);
  function well(r, company) {
    const a = r(30, 80) * 100,
      b = r(20, 65) * 100,
      n = r(4, 17);
    return formula(
      'well',
      [a, b, n],
      `В фирме «${company}» стоимость колодца из бетонных колец рассчитывается по формуле`,
      `C=${a}+${b}n`,
      `Здесь ${M('n')} — количество колец, ${M('C')} — стоимость в рублях. Найдите стоимость колодца из ${n} колец.`,
      a + b * n,
      R`C=${a}+${b}\cdot ${n}=${a + b * n}`,
    );
  }
  function triple(r) {
    const t = choose(r, [
        [3, 4, 5],
        [5, 12, 13],
        [7, 24, 25],
        [8, 15, 17],
        [9, 40, 41],
        [12, 35, 37],
        [20, 21, 29],
      ]),
      k = r(1, 10);
    return t.map((x) => x * k);
  }
  function median(r, bisector) {
    const [x, y, z] = triple(r),
      a = z,
      b = z,
      c = 2 * x;
    return bisector
      ? formula(
          'bisector',
          [a, b, c],
          `Биссектриса треугольника, проведённая к стороне ${M('c')}, находится по формуле`,
          R`l_c=\dfrac{\sqrt{ab((a+b)^2-c^2)}}{a+b}`,
          `Найдите её длину, если ${M(`a=${a}, b=${b}, c=${c}`)}.`,
          y,
          R`l_c=\dfrac{\sqrt{${a}\cdot ${b}\cdot ((${a}+${b})^2-${c}^2)}}{${a}+${b}}=\dfrac{${2 * a * y}}{${2 * a}}=${y}`,
        )
      : formula(
          'median',
          [a, b, c],
          `Медиана треугольника, проведённая к стороне ${M('c')}, вычисляется по формуле`,
          R`m_c=\dfrac{\sqrt{2a^2+2b^2-c^2}}2`,
          `Найдите медиану, если ${M(`a=${a}, b=${b}, c=${c}`)}.`,
          y,
          R`m_c=\dfrac{\sqrt{2\cdot ${a}^2+2\cdot ${b}^2-${c}^2}}2=\dfrac{\sqrt{${4 * y * y}}}{2}=${y}`,
        );
  }
  function kinetic(r) {
    const m = r(2, 30),
      v = r(2, 15);
    return formula(
      'kinetic',
      [m, v],
      `Кинетическая энергия тела ${M('E')} (Дж) вычисляется по формуле`,
      R`E=\dfrac{mv^2}{2}`,
      `где ${M('m')} — масса в кг, ${M('v')} — скорость в м/с. Найдите энергию тела массой ${m} кг, движущегося со скоростью ${v} м/с.`,
      (m * v * v) / 2,
      R`E=\dfrac{${m}\cdot ${v}^2}{2}=\dfrac{${m * v * v}}2=${T((m * v * v) / 2)}`,
    );
  }
  function planarSine(r, kind, unknown) {
    const denominator = choose(r, [2, 4, 5, 8, 10]),
      numerator = r(1, denominator - 1),
      s = numerator / denominator,
      a = denominator * r(2, 7),
      b = kind === 'rectangle' ? a : r(3, 14),
      S = (a * b * s) / 2;
    if (kind === 'rectangle')
      return formula(
        'sineArea',
        [a, a, s],
        `Площадь прямоугольника через диагональ ${M('d')} и угол ${M(R`\alpha`)} между диагоналями вычисляется по формуле`,
        R`S=\dfrac{d^2\sin\alpha}{2}`,
        `Вычислите площадь, если ${M(`d=${a}`)} и ${M(R`\sin\alpha=\dfrac{${numerator}}{${denominator}}`)}.`,
        S,
        R`S=\dfrac{${a}^2\cdot ${T(s)}}{2}=${T(S)}`,
      );
    const first = kind === 'triangle' ? 'b' : 'd_1',
      second = kind === 'triangle' ? 'c' : 'd_2';
    const desc =
      kind === 'triangle'
        ? 'Площадь треугольника через две стороны и угол между ними находится по формуле'
        : 'Площадь выпуклого четырёхугольника через его диагонали и угол между ними находится по формуле';
    const rule = R`S=\dfrac{${first}${second}\sin\alpha}{2}`,
      sin = M(R`\sin\alpha=\dfrac{${numerator}}{${denominator}}`);
    if (unknown === 'sin')
      return formula(
        'sineFromArea',
        [a, b, S],
        desc,
        rule,
        `Найдите ${M(R`\sin\alpha`)}, если ${M(`${first}=${a}, ${second}=${b}, S=${T(S)}`)}.`,
        s,
        R`\sin\alpha=\dfrac{2S}{${first}${second}}=\dfrac{2\cdot ${T(S)}}{${a}\cdot ${b}}=${T(s)}`,
      );
    if (unknown === 'side')
      return formula(
        'sideFromArea',
        [a, s, S],
        desc,
        rule,
        `Найдите ${M(second)}, если ${M(`${first}=${a},S=${T(S)}`)} и ${sin}.`,
        b,
        R`${second}=\dfrac{2S}{${first}\sin\alpha}=\dfrac{2\cdot ${T(S)}}{${a}\cdot ${T(s)}}=${b}`,
      );
    return formula(
      'sineArea',
      [a, b, s],
      desc,
      rule,
      `Найдите площадь, если ${M(`${first}=${a},${second}=${b}`)} и ${sin}.`,
      S,
      R`S=\dfrac{${a}\cdot ${b}\cdot ${T(s)}}2=${T(S)}`,
    );
  }
  function inradius(r, unknown) {
    const [a, b, c] = triple(r),
      radius = (a + b - c) / 2,
      desc = 'В прямоугольном треугольнике радиус вписанной окружности выражается через катеты и гипотенузу формулой',
      rule = R`r=\dfrac{a+b-c}{2}`;
    return unknown
      ? formula(
          'hypFromR',
          [a, b, radius],
          desc,
          rule,
          `где ${M('a,b')} — катеты, ${M('c')} — гипотенуза. Найдите гипотенузу, если ${M(`a=${a},b=${b},r=${radius}`)}.`,
          c,
          R`c=a+b-2r=${a}+${b}-2\cdot ${radius}=${c}`,
        )
      : formula(
          'inradius',
          [a, b, c],
          desc,
          rule,
          `где ${M('a,b')} — катеты, ${M('c')} — гипотенуза. Найдите радиус, если ${M(`a=${a},b=${b},c=${c}`)}.`,
          radius,
          R`r=\dfrac{${a}+${b}-${c}}2=${radius}`,
        );
  }
  function circumSine(r, side) {
    const d = choose(r, [2, 4, 5, 8, 10]),
      n = r(1, d - 1),
      s = n / d,
      R = d * r(2, 8),
      a = 2 * R * s,
      desc = 'Радиус окружности, описанной около треугольника, можно вычислить по формуле',
      rule = String.raw`R=\dfrac{a}{2\sin\alpha}`;
    return side
      ? formula(
          'circumSide',
          [R, s],
          desc,
          rule,
          `где ${M('a')} — сторона, ${M(String.raw`\alpha`)} — противолежащий угол. Найдите сторону, если ${M(`R=${R}`)} и ${M(String.raw`\sin\alpha=\dfrac{${n}}{${d}}`)}.`,
          a,
          String.raw`a=2R\sin\alpha=2\cdot ${R}\cdot ${T(s)}=${a}`,
        )
      : formula(
          'circumRadius',
          [a, s],
          desc,
          rule,
          `где ${M('a')} — сторона, ${M(String.raw`\alpha`)} — противолежащий угол. Найдите радиус, если ${M(`a=${a}`)} и ${M(String.raw`\sin\alpha=\dfrac{${n}}{${d}}`)}.`,
          R,
          String.raw`R=\dfrac{${a}}{2\cdot ${T(s)}}=${R}`,
        );
  }
  function circumArea(r, unknown) {
    const [a, b, c] = triple(r),
      Rr = c / 2,
      S = (a * b) / 2,
      desc = 'Площадь треугольника находится через стороны и радиус описанной окружности по формуле',
      rule = R`S=\dfrac{abc}{4R}`;
    return unknown
      ? formula(
          'circumAreaSide',
          [a, c, Rr, S],
          desc,
          rule,
          `Найдите сторону ${M('b')}, если ${M(`a=${a},c=${c},R=${T(Rr)},S=${T(S)}`)}.`,
          b,
          R`b=\dfrac{4RS}{ac}=\dfrac{4\cdot ${T(Rr)}\cdot ${T(S)}}{${a}\cdot ${c}}=${b}`,
        )
      : formula(
          'circumArea',
          [a, b, c, Rr],
          desc,
          rule,
          `Найдите площадь, если ${M(`a=${a},b=${b},c=${c},R=${T(Rr)}`)}.`,
          S,
          R`S=\dfrac{${a}\cdot ${b}\cdot ${c}}{4\cdot ${T(Rr)}}=${T(S)}`,
        );
  }
  function lawSines(r, unknownSide) {
    const d = choose(r, [4, 5, 8, 10]),
      a1 = r(1, d - 1),
      b1 = r(1, d - 1),
      k = r(3, 10),
      a = a1 * k,
      b = b1 * k,
      sa = a1 / d,
      sb = b1 / d,
      desc = 'Теорема синусов для двух сторон треугольника и противолежащих им углов записывается так',
      rule = R`\dfrac{a}{\sin\alpha}=\dfrac{b}{\sin\beta}`;
    return unknownSide
      ? formula(
          'sineLawSide',
          [b, sa, sb],
          desc,
          rule,
          `Найдите ${M('a')}, если ${M(R`b=${b},\sin\alpha=\dfrac{${a1}}{${d}},\sin\beta=\dfrac{${b1}}{${d}}`)}.`,
          a,
          R`a=\dfrac{b\sin\alpha}{\sin\beta}=\dfrac{${b}\cdot ${T(sa)}}{${T(sb)}}=${a}`,
        )
      : formula(
          'sineLawSin',
          [a, b, sb],
          desc,
          rule,
          `Найдите ${M(R`\sin\alpha`)}, если ${M(R`a=${a},b=${b},\sin\beta=\dfrac{${b1}}{${d}}`)}.`,
          sa,
          R`\sin\alpha=\dfrac{a\sin\beta}{b}=\dfrac{${a}\cdot ${T(sb)}}{${b}}=${T(sa)}`,
        );
  }
  function lawCosines(r, angle) {
    const a = choose(r, [5, 10, 20, 25]),
      b = a,
      c = r(1, 2 * a - 1),
      n = a * a + b * b - c * c,
      d = 2 * a * b,
      answer = n / d;
    return formula(
      'cosineLaw',
      [a, b, c],
      `Теорему косинусов для угла ${M(angle)} между сторонами ${M('a')} и ${M('b')} треугольника можно записать в виде`,
      R`\cos ${angle}=\dfrac{a^2+b^2-c^2}{2ab}`,
      `Вычислите косинус угла, если ${M(`a=${a},b=${b},c=${c}`)}.`,
      answer,
      R`\cos ${angle}=\dfrac{${a}^2+${b}^2-${c}^2}{2\cdot ${a}\cdot ${b}}=\dfrac{${n}}{${d}}=${T(answer)}`,
    );
  }
  function capacitor(r) {
    const c = (r(1, 9) * 2) / 10000,
      u = r(3, 30),
      answer = (c * u * u) / 2;
    return formula(
      'capacitor',
      [c, u],
      `Энергия заряженного конденсатора ${M('W')} (в джоулях) вычисляется по формуле`,
      R`W=\dfrac{CU^2}{2}`,
      `где ${M('C')} — ёмкость в фарадах, ${M('U')} — напряжение в вольтах. Найдите энергию, если ${M(`C=${T(c)}`)} Ф, ${M(`U=${u}`)} В.`,
      answer,
      R`W=\dfrac{${T(c)}\cdot ${u}^2}{2}=${T(answer)}`,
    );
  }
  function acceleration(r) {
    const w = r(2, 16),
      radius = r(2, 16) / 2;
    return formula(
      'angularAcceleration',
      [w, radius],
      `Центростремительное ускорение тела ${M('a')} рассчитывается по формуле`,
      R`a=\omega^2R`,
      `где ${M(R`\omega`)} — угловая скорость в ${M(R`\text{с}^{-1}`)}, ${M('R')} — радиус траектории в метрах. Найдите ускорение в ${M(R`\text{м/с}^2`)}, если ${M(R`\omega=${w}`)} и ${M(`R=${T(radius)}`)}.`,
      w * w * radius,
      R`a=${w}^2\cdot ${T(radius)}=${T(w * w * radius)}`,
    );
  }
  function divisors(r) {
    const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29];
    let a, b, c;
    do {
      a = choose(r, primes);
      b = choose(r, primes);
      c = choose(r, primes);
    } while (a === b || a === c || b === c);
    const n = a * b * c,
      answer = (a + 1) * (b + 1) * (c + 1);
    return formula(
      'divisors',
      [a, b, c],
      `Сумма всех положительных делителей числа, являющегося произведением трёх различных простых чисел ${M('p_1,p_2,p_3')}, равна`,
      R`(p_1+1)(p_2+1)(p_3+1)`,
      `Найдите сумму делителей числа ${M(R`${n}=${a}\cdot ${b}\cdot ${c}`)}.`,
      answer,
      R`(${a}+1)(${b}+1)(${c}+1)=${a + 1}\cdot ${b + 1}\cdot ${c + 1}=${answer}`,
    );
  }
  bind(4, {
    'substitution--dc8c8da6a7': (r) => well(r, 'Родник'),
    'substitution--cf4149b4b1': (r) => well(r, 'Чистая вода'),
    'substitution--3fb2d55810': (r) => {
      const a = r(10, 25) * 10,
        b = r(10, 25),
        t = r(6, 35);
      return formula(
        'taxiFormula',
        [a, b, t],
        `Первые 5 минут поездки на такси стоят ${a} руб. Если поездка длится не менее 5 минут, стоимость рассчитывают по формуле`,
        `C=${a}+${b}(t-5)`,
        `Где ${M('t')} — число минут поездки. Рассчитайте стоимость поездки продолжительностью ${t} мин.`,
        a + b * (t - 5),
        R`C=${a}+${b}\cdot (${t}-5)=${a + b * (t - 5)}`,
      );
    },
    'substitution--d5a0c3a72c': (r) => median(r, true),
    'substitution--8795183215': (r) => median(r, false),
    'substitution--b62645b830': (r) => {
      const a = r(2, 12) * 10000,
        p = r(5, 15),
        n = choose(r, [2, 3]),
        answer = a * (1 + p / 100) ** n;
      return formula(
        'deposit',
        [a, p, n],
        `Итоговую сумму вклада без пополнения можно найти по формуле`,
        R`S=A\left(1+\dfrac p{100}\right)^n`,
        `где ${M('A')} — начальная сумма в рублях, ${M('p')} — годовая ставка в процентах, ${M('n')} — количество лет. Найдите итоговую сумму при ${M(`A=${a},p=${p},n=${n}`)}. Ответ в рублях.`,
        answer,
        R`S=${a}\left(1+\dfrac{${p}}{100}\right)^{${n}}=${a}\cdot ${T(1 + p / 100)}^{${n}}=${T(answer)}`,
      );
    },
    'substitution--9e51a26ffa': kinetic,
    'substitution--09b44fd06d': kinetic,
    'substitution--9447fccbf1': (r) => {
      const c = r(3, 15) * 100,
        m = r(2, 10),
        t1 = r(280, 320),
        delta = r(4, 30),
        t2 = t1 + delta;
      return formula(
        'heat',
        [c, m, t1, t2],
        `Количество теплоты (Дж), переданное телу при нагревании, выражается формулой`,
        R`Q=cm(t_2-t_1)`,
        `где ${M('c')} — удельная теплоёмкость в Дж/(кг·К), ${M('m')} — масса в кг, ${M('t_1,t_2')} — температуры в кельвинах. Найдите количество теплоты при ${M(`c=${c},m=${m},t_1=${t1},t_2=${t2}`)}.`,
        c * m * delta,
        R`Q=${c}\cdot ${m}\cdot (${t2}-${t1})=${c * m * delta}`,
      );
    },
    'substitution--776deaf0f6': (r) => {
      const res = r(2, 15),
        u = res * r(2, 6);
      return formula(
        'electricPower',
        [u, res],
        `Мощность постоянного тока ${M('P')} (Вт) рассчитывается по формуле`,
        R`P=\dfrac{U^2}{R}`,
        `где ${M('U')} — напряжение в вольтах, ${M('R')} — сопротивление в омах. Найдите мощность при ${u} В и ${res} Ом.`,
        (u * u) / res,
        R`P=\dfrac{${u}^2}{${res}}=${(u * u) / res}`,
      );
    },
    'substitution--ee025df408': (r) => {
      const c = r(-10, 30) * 5,
        f = (c * 9) / 5 + 32;
      return formula(
        'fahrenheitC',
        [f],
        `Температуру из градусов Фаренгейта в градусы Цельсия переводят по формуле`,
        R`t_C=\dfrac59(t_F-32)`,
        `Найдите температуру по шкале Цельсия, если по шкале Фаренгейта она равна ${f} градусам.`,
        c,
        R`t_C=\dfrac59\cdot (${f}-32)=${c}`,
      );
    },
    'substitution--d86006ed1f': (r) => {
      const c = r(-30, 60),
        f = c * 1.8 + 32;
      return formula(
        'celsiusF',
        [c],
        `Температуру из градусов Цельсия в градусы Фаренгейта переводят по формуле`,
        R`t_F=1{,}8t_C+32`,
        `Найдите температуру по шкале Фаренгейта, если ${M(`t_C=${c}`)}.`,
        f,
        R`t_F=1{,}8\cdot (${c})+32=${T(f)}`,
      );
    },
    'substitution--2661b4981b': (r) => {
      const a = r(2, 12),
        b = r(3, 15),
        c = r(4, 18),
        s = a * b + a * c + b * c;
      return formula(
        'boxSurface',
        [a, b, c],
        `Площадь поверхности прямоугольного параллелепипеда вычисляется по формуле`,
        R`S=2(ab+ac+bc)`,
        `где ${M('a,b,c')} — длины его рёбер. Найдите площадь при ${M(`a=${a},b=${b},c=${c}`)}.`,
        2 * s,
        R`S=2(${a}\cdot ${b}+${a}\cdot ${c}+${b}\cdot ${c})=2\cdot ${s}=${2 * s}`,
      );
    },
    'substitution--5610d86dbf': (r) => planarSine(r, 'rectangle'),
    'substitution--605a3a340a': (r) => {
      const a = r(3, 10),
        b = a + r(1, 9),
        h = r(2, 14);
      return formula(
        'trapezoidArea',
        [a, b, h],
        `Площадь трапеции находится по формуле`,
        R`S=\dfrac{a+b}{2}h`,
        `где ${M('a,b')} — основания, ${M('h')} — высота. Найдите площадь при ${M(`a=${a},b=${b},h=${h}`)}.`,
        ((a + b) * h) / 2,
        R`S=\dfrac{${a}+${b}}2\cdot ${h}=${T(((a + b) * h) / 2)}`,
      );
    },
    'substitution--dc55d8bc71': (r) => planarSine(r, 'triangle'),
    'substitution--59b361133d': (r) => planarSine(r, 'quadrilateral'),
    'substitution--4273a0faaa': (r) => {
      const l = r(45, 80),
        n = r(5, 30) * 100;
      return formula(
        'stepsDistance',
        [n, l],
        `Пройденное расстояние ${M('s')} можно оценить по формуле`,
        R`s=nl`,
        `где ${M('l')} — длина шага, ${M('n')} — число шагов. Найдите расстояние в метрах при длине шага ${l} см и количестве шагов ${n}.`,
        (n * l) / 100,
        R`s=${n}\cdot ${T(l / 100)}=${(n * l) / 100}`,
      );
    },
    'substitution--58cf362a1a': (r) => inradius(r, false),
    'substitution--35dd5b0517': (r) => circumSine(r, false),
    'substitution--1c844454c0': (r) => circumArea(r, false),
    'substitution--af23108853': (r) => {
      const k = r(1, 42),
        v = 1.4 * k,
        h = 0.1 * k * k;
      return formula(
        'fallSpeed',
        [9.8, h],
        `Скорость падения камня с высоты ${M('h')} без начальной скорости рассчитывается по формуле`,
        R`v=\sqrt{2gh}`,
        `Считайте ${M('g=9{,}8')} м/с². Найдите скорость удара о землю (м/с), если высота падения ${fmt(h)} м.`,
        v,
        R`v=\sqrt{2\cdot 9{,}8\cdot ${T(h)}}=\sqrt{${T(v * v)}}=${T(v)}`,
      );
    },
    'substitution--4a1228aa62': (r) => {
      const total = choose(r, [12, 15, 24, 30, 60, 75]),
        a = r(2, total - 5),
        b = r(2, total - a - 1),
        c = total - a - b;
      return formula(
        'harmonic',
        [a, b, c],
        `Среднее гармоническое трёх положительных чисел вычисляется по формуле`,
        R`H=\dfrac{3}{\frac1a+\frac1b+\frac1c}`,
        `Найдите среднее гармоническое чисел ${M(R`\dfrac1{${a}},\dfrac1{${b}},\dfrac1{${c}}`)}.`,
        3 / total,
        R`H=\dfrac3{${a}+${b}+${c}}=\dfrac3{${total}}=${T(3 / total)}`,
      );
    },
    'substitution--0b5deb45ec': (r) => {
      const a = r(2, 7),
        b = r(2, 7),
        c = r(2, 7);
      return formula(
        'geometric',
        [a ** 3, b ** 3, c ** 3],
        `Среднее геометрическое трёх положительных чисел вычисляется по формуле`,
        R`G=\sqrt[3]{abc}`,
        `Найдите среднее геометрическое чисел ${a ** 3}, ${b ** 3} и ${c ** 3}.`,
        a * b * c,
        R`G=\sqrt[3]{${a ** 3}\cdot ${b ** 3}\cdot ${c ** 3}}=\sqrt[3]{${(a * b * c) ** 3}}=${a * b * c}`,
      );
    },
    'substitution--f9d4775b78': (r) => {
      const k = r(2, 42);
      return formula(
        'quadraticMean',
        [k, k * k * 2, 3 * k],
        `Среднее квадратичное трёх чисел вычисляется по формуле`,
        R`q=\sqrt{\dfrac{a^2+b^2+c^2}{3}}`,
        `Вычислите среднее квадратичное чисел ${M(R`${k},${k}\sqrt2,${3 * k}`)}.`,
        2 * k,
        R`q=\sqrt{\dfrac{${k}^2+(${k}\sqrt2)^2+${3 * k}^2}{3}}=\sqrt{${4 * k * k}}=${2 * k}`,
      );
    },
    'substitution--84d4c34be3': acceleration,
    'substitution--0c9d8f0571': acceleration,
    'substitution--6fcaf5b1cd': (r) => {
      const [a, b, c] = triple(r),
        p = (a + b + c) / 2,
        S = (a * b) / 2;
      return formula(
        'heron',
        [a, b, c],
        `Площадь треугольника вычисляется по формуле Герона`,
        R`S=\sqrt{p(p-a)(p-b)(p-c)}`,
        `где ${M(R`p=\dfrac{a+b+c}2`)} — полупериметр. Найдите площадь треугольника со сторонами ${a}, ${b}, ${c}.`,
        S,
        R`p=\dfrac{${a}+${b}+${c}}2=${p},\quad S=\sqrt{${p}\cdot ${p - a}\cdot ${p - b}\cdot ${p - c}}=\sqrt{${S * S}}=${S}`,
      );
    },
    'substitution--6038c2b166': (r) => {
      const res = r(2, 14),
        u = res * r(2, 5),
        t = r(3, 25);
      return formula(
        'electricWork',
        [u, t, res],
        `Работа постоянного тока в джоулях находится по формуле`,
        R`A=\dfrac{U^2t}{R}`,
        `где ${M('U')} — напряжение в В, ${M('t')} — время в с, ${M('R')} — сопротивление в Ом. Найдите работу при ${M(`U=${u},t=${t},R=${res}`)}.`,
        (u * u * t) / res,
        R`A=\dfrac{${u}^2\cdot ${t}}{${res}}=${(u * u * t) / res}`,
      );
    },
    'substitution--6fc50a9610': capacitor,
    'substitution--e9dee6465a': capacitor,
    'substitution--3fff78cc64': (r) => {
      const v = r(145, 155) * 10,
        t = r(3, 25) / 10;
      return formula(
        'echo',
        [v, t],
        `Для измерения глубины моря эхолотом используют формулу`,
        R`h=\dfrac{vt}{2}`,
        `где ${M('h')} — глубина в метрах, ${M('v')} — скорость звука в воде в м/с, ${M('t')} — время между отправкой и приёмом эха в секундах. Найдите глубину при ${M(`v=${v},t=${T(t)}`)}.`,
        (v * t) / 2,
        R`h=\dfrac{${v}\cdot ${T(t)}}2=${T((v * t) / 2)}`,
      );
    },
    'unknown--13bab9b0d6': (r) => {
      const k = r(2, 12) * 10,
        x = r(1, 15) / 10,
        f = k * x;
      return formula(
        'divide',
        [f, k],
        `Закон Гука записывается в виде`,
        R`F=kx`,
        `где ${M('F')} — сила растяжения (Н), ${M('k')} — жёсткость пружины (Н/м), ${M('x')} — удлинение (м). Найдите удлинение, если ${M(`F=${T(f)},k=${k}`)}.`,
        x,
        R`x=\dfrac Fk=\dfrac{${T(f)}}{${k}}=${T(x)}`,
      );
    },
    'unknown--4be541b714': (r) => {
      const a = r(2, 20),
        m = r(5, 30),
        f = a * m;
      return formula(
        'divide',
        [f, a],
        `Второй закон Ньютона выражается формулой`,
        R`F=ma`,
        `где ${M('F')} — сила в ньютонах, ${M('m')} — масса в кг, ${M('a')} — ускорение в м/с². Найдите массу, если ${M(`F=${f},a=${a}`)}.`,
        m,
        R`m=\dfrac Fa=\dfrac{${f}}{${a}}=${m}`,
      );
    },
    'unknown--0f8c6dc23e': (r) => {
      const i = r(2, 10),
        res = r(3, 25),
        p = i * i * res;
      return formula(
        'resistance',
        [p, i],
        `Мощность постоянного тока вычисляется по формуле`,
        R`P=I^2R`,
        `где ${M('P')} — мощность в ваттах, ${M('I')} — сила тока в амперах, ${M('R')} — сопротивление в омах. Найдите сопротивление при ${M(`P=${p},I=${i}`)}.`,
        res,
        R`R=\dfrac P{I^2}=\dfrac{${p}}{${i}^2}=${res}`,
      );
    },
    'unknown--687dac066f': (r) => {
      const a = r(2, 15),
        b = r(3, 10),
        c = r(4, 14) / 2,
        V = a * b * c;
      return formula(
        'boxEdge',
        [V, b, c],
        `Объём прямоугольного параллелепипеда вычисляется по формуле`,
        R`V=abc`,
        `где ${M('a,b,c')} — длины его рёбер. Найдите ${M('a')}, если ${M(`V=${T(V)},b=${b},c=${T(c)}`)}.`,
        a,
        R`a=\dfrac V{bc}=\dfrac{${T(V)}}{${b}\cdot ${T(c)}}=${a}`,
      );
    },
    'unknown--50eb74da13': (r) => planarSine(r, 'triangle', 'sin'),
    'unknown--1798e7e46b': (r) => {
      const [a, b, c] = triple(r),
        S = (a * b) / 2,
        radius = (a + b - c) / 2;
      return formula(
        'inradiusSide',
        [a, c, S, radius],
        `Площадь треугольника выражается через стороны и радиус вписанной окружности по формуле`,
        R`S=\dfrac{(a+b+c)r}{2}`,
        `Найдите сторону ${M('b')}, если ${M(`a=${a},c=${c},S=${S},r=${radius}`)}.`,
        b,
        R`b=\dfrac{2S}{r}-a-c=\dfrac{2\cdot ${S}}{${radius}}-${a}-${c}=${b}`,
      );
    },
    'unknown--f99df1e4b5': (r) => planarSine(r, 'quadrilateral', 'side'),
    'unknown--bdb70b9b9e': (r) => {
      const m = r(2, 20),
        h = r(3, 15),
        g = 9.8,
        E = m * h * g;
      return formula(
        'potentialMass',
        [E, h, g],
        `Потенциальная энергия тела относительно выбранного уровня вычисляется по формуле`,
        R`E=mgh`,
        `где ${M('m')} — масса в кг, ${M('h')} — высота в м, ${M('g')} — ускорение свободного падения. Найдите массу, если ${M(`E=${T(E)}`)} Дж, ${M(`h=${h}`)} м, ${M('g=9{,}8')} м/с².`,
        m,
        R`m=\dfrac E{gh}=\dfrac{${T(E)}}{9{,}8\cdot ${h}}=${m}`,
      );
    },
    'unknown--c71c4aba14': (r) => inradius(r, true),
    'unknown--d72f821195': (r) => circumSine(r, true),
    'unknown--3a28648de7': (r) => circumArea(r, true),
    'unknown--1aed71c8b9': (r) => {
      const n = r(3, 30);
      return formula(
        'polygonSides',
        [n - 2],
        `Сумма внутренних углов выпуклого многоугольника в радианах равна`,
        R`\Sigma=(n-2)\pi`,
        `где ${M('n')} — количество углов. Найдите ${M('n')}, если ${M(R`\Sigma=${n - 2}\pi`)}.`,
        n,
        R`n-2=\dfrac{${n - 2}\pi}{\pi}=${n - 2},\quad n=${n}`,
      );
    },
    'unknown--d78730858e': (r) => lawSines(r, false),
    'unknown--2759a9bec6': (r) => lawSines(r, false),
    'unknown--1165a68cd6': (r) => lawSines(r, true),
    'unknown--2e996317d6': (r) => lawCosines(r, R`\alpha`),
    'unknown--69943acbba': (r) => lawCosines(r, R`\gamma`),
    'unknown--3ad498aec9': (r) => lawCosines(r, R`\gamma`),
    'divisors--b87857a004': divisors,
    'divisors--f29da3f410': divisors,
  });
})();
