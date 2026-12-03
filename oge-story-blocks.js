/* Каждый ключ документа взят из выгрузки ФИПИ. Строка содержит номера
   карточек по порядку №1–5. Если у текста несколько строк, это учебные
   сочетания Mathh. Пропуск в исходном тексте обозначен прочерком. */
(function () {
  const sources = {
    tire: [
      ['02543AC0D272B52F4173642BB4BCB2EB', 'F2EFEB 4AE379 1FDDE9 0C1C4B AEDE0E'],
      ['173847B3DE55A50A4CBB2CC8AD0C1228', 'F6E670 9939C7 C8F8C2 29662A 40A221'],
      ['204C3FB3E516B3554CA5CE16CE59DE15', '16B444 D61C70 4200CB 3F6D10 291F89'],
      ['249853B4D1FAA483400400D295BFDC59', '82FAFF 3D7CF2 736242 FECD7D E0E9AB'],
      ['2F3ABC8B87798A5F49666AE7659B0512', 'F38BF0 EEAE6D B2FE7B 6F6F28 BFB595'],
      ['391C938A5230A6654C8784E16A0DEE88', '9731EF 8CD3B6 F26915 18BC88 8FEFA6'],
      ['5C0994B289DEADDC4B0C1B421E806F48', 'DD443A 4768BD 7A8BD3 B29FC0 A3C8CF'],
      ['5D186005DB0E980240E14BB02AB37514', '2D1A30 586040 3473AC D573A0 3C0EC5'],
      ['62FA9144B9E6BD6E4C2CB21991653788', 'A8A4F2 BA342C 1506BA 761268 640A4D'],
      ['82811BE767EB9EDE4EEAA49C631F318C', '42B2D2 D0C499 151198 A077D2 B2024C'],
      ['85961EF9AE82B58D47A0C24CF113B81F', '179813 FD288C 0313A6 039F7D 8D7613'],
      ['AD15E676DBF5AAC14BD241DD2A17EC03', '09FCAD 1CA6CA 6F5EF4 238193 3C3091'],
      ['BBB8C448C92D9D5F4D85CA578B3CE3FB', 'F06545 CF7B0F 0EA1B6 E1451B 2AA2FF'],
      ['BF61384336E9952249C38A14452BE6F1', '01FD9F 697817 B206B6 8BA9C6 6CF394'],
      ['C9CF715E5C2D8EE140C9F57EBCBDE3A3', '4C2597 996DFC DB9AA0 DB23FE 093049'],
      ['CE8F065858EB9F0846859F111A3B3877', '922A2F EF8F74 1394A1 FCA745 E32B27'],
      ['D31A3A8281B6982946AC361730136638', '565F8F 4A86C8 A01377 - DBE024'],
      ['D8FEF41F313C9B9145768701B9E13451', '5CBD6B 83FCC1 3AD4E4 07E40B 42A6F5'],
      ['E0271DDE44A6A539453D96E7CDAAF416', 'DF02B2 1BE266 5CC470 19C115 BEF8D1'],
      ['EAE51F3F0ACABB4140309708206C1E64', '89A022 A76E51 BA9B66 47E492 46C72B'],
    ],
    paper: [
      ['1439B3EB4320B45C400E725E0DD5BC56', '187F35 AFAB20 8972EA 637C7B EA5C1C', '9A494F 707AE8 C8C2FC A7FCE1 B8AF15', 'CC9C1C 1DFDCC 6C743F B1753A CC70B9', '4B0911 703F88 3860EB C08FA1 07E7B1'],
    ],
    bath: [
      ['4FBFFB024841A5E24AC7E5F2C3F0103B', '30DDBA CD3CFF 888F31 8A06F1 BE99C7', '74CB1E 2789BB 908015 FEDFE6 59DCD0'],
    ],
    flat: [
      ['6C2310E3294C4764A7DC718836D4D165', 'F44B78 372812 87A433 D8F287 7C9302', '77AA16 6AD85B 4BE11D A21EF0 3208D4', '44322D 3302B1 07B5C9 2622B9 098D5D', '84EFD3 77D7FA ADB415 7785CA A71FEF', 'EC9695 1771B3 DFB25A BC53D1 AA6E67', 'F1CCEA 01790D 4D7F20 6232F3 B27C34', '0B5C39 F9F909 81A137 DC13FC 4F6888', 'A28E8C ACA4F2 2A2779 7A6771 71528E'],
    ],
    plot_sosnovka: [
      ['08A14BA28AC38B3A49C3FA9DAA1064D7', 'AA5926 39BF75 E7B4FE 25B13A 88D14D', '7F9A33 A68DC9 78A35E 4761FC 14DCC2', '11E056 B8AF6E 5F0063 58B632 2041B7', 'BEE9EC 4C7E3E 6453AD E05F09 14F3EE'],
    ],
    plot_avdeevo: [
      ['56E63AA04B31902D45F0675B60BCAA07', '29F1E0 47A37D 2250F7 425E7D A92357', 'AE0305 8A64A1 B10B55 C80DB3 33DBEA'],
    ],
    plot_pribor: [
      ['5FFD8BC46AF4945146A043DEBC60B85F', 'D9D19B 37804F A62909 E5CF7F DB97BA', '20232F A93638 2670FC BA4CA1 A95345'],
    ],
    tariff: [
      ['F11B03C0C0F5A4F143C07E4B1019ADF8', '061534 ED661A 5BD1CC DFCA35 47661F', 'B86331 AF4CEB 1FE758 0F3538 800087', 'E4697C BBE7E8 11F08D 001035 077973', '936D7F 230DD7 2C48EC 1CDEF9 680B76', '9CC7A4 1A9F7F E8BE80 D80073 8DDF65', 'F83A90 0CA240 0563D8 E3AFA5 9A1C92'],
    ],
    plan: [
      ['0420D8E1695786E54006DFC4A57D76CB', 'EABF12 ACE7E1 95B15C FCA4C5 3DE30E', '1DAE55 093985 BD19A3 44E538 DAD553', 'D7DA06 E30C8F B8F7D9 211095 339932', '40373A 1DD53B 14EF59 C23492 D02C75'],
    ],
    trip: [
      ['0D3283BCCA218892454842228241D99D', 'C9CC62 47CB29 0F3619 0B1AFD EFAD85', 'AFAE7D 256E4B 00194F F5D8CA 8061BC'],
      ['14AD9DCE2D61A92947681597B879DFD0', '50AAED D73DC8 8285E0 E9A538 48ABB4', 'B54F14 4004C7 D34BA5 42D860 648B0F'],
      ['2A9B2947273188164391553E0932AEB6', '9DA1CD 279B0A 68D6B8 D46403 60CCFB', 'A595D8 815F15 C9FB8A 344753 5B5F1D'],
      ['5EDA824D1D20A79B47A3289BBE163081', '7B221C 206A24 6F6ACD 523739 15AB34', '8B1B3C 267533 0E979A 40DC6F 80B9B5'],
      ['7174DDD928ABA7D344E6B19CFA0EC2F4', '2C4E7E 9B56D2 C94E00 6B0E5B F8B12D', '956E41 81A4BF 798575 48AD41 504626'],
      ['BCA701AD39E6A5C047BB09030358E88B', '0822A3 C94FAE F5292D E64C0D FD71FF', 'E579DF 552351 37226A 26AFA2 CA483A'],
      ['BEBC057A712692CC41AD09F4375EA919', 'AC5E2C 79F189 C2D81F 68DD25 9DBB19', 'AF782F A65199 BD700B 2F442A A31790'],
      ['DC0C93D1DDE2B6C64182B9D5DC6F7DBA', '9C3565 6FEB96 9D29EC 529A49 98442B', '61901B 9F0E92 6550BA E0BBB9 EB6B6C'],
      ['E316BE5A2AAC9F2D45BB6C619F884054', '40ACC2 01BBB2 907954 68CB09 AA5417', '530943 73517C E7F5C0 50F56D F252F3'],
      ['EF15A34C793C8BFE4F0A0E6D014270ED', 'A07F51 2E50A9 5B87BC 8692FC 48DF60', 'ACD5B3 BC8ED1 022D04 5FBB18 1546F7'],
    ],
  };
  const byTask = new Map();
  const bySet = new Map();
  for (const [plot, documents] of Object.entries(sources)) {
    const set = plot + '_fipi';
    const full = [];
    for (const [document, ...rows] of documents) {
      for (const row of rows) {
        const ids = row.split(' ').map(id => id === '-' ? null : id);
        const complete = ids.every(Boolean);
        const story = { set, document, ids, complete, original: rows.length === 1,
          index: complete ? full.length : null };
        if (complete) full.push(story);
        ids.forEach(id => { if (id) byTask.set(id, story); });
      }
    }
    bySet.set(set, full);
  }
  // Связи относятся к вопросам конкретной пятёрки. Общее условие само по себе
  // не означает, что численный ответ можно перенести в следующий вопрос.
  function tableValues(record, rowNumber = 0) {
    const row = Array.from(record.prompt.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi))[rowNumber][1];
    return Array.from(row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi), m =>
      m[1].replace(/<[^>]+>/g, '').trim()).slice(1);
  }

  function paperEvidence(records) {
    const formats = records.map(r => [...new Set(r.prompt.match(/А\d/g))]);
    const notes = records.map((r, i) => {
      const [a, b] = formats[i];
      switch (r.kind) {
        case 'match': return ['Таблица размеров · ' + formats[0].join(', '), 'В №1 даны длина и ширина четырёх листов с точностью до миллиметра.'];
        case 'count': return [b + ' → ' + a, 'В №2 лист ' + b + ' последовательно делят пополам до формата ' + a + '.'];
        case 'area': return ['Площадь ' + a, 'Точную площадь получают делением площади А0 пополам. Таблица №1 даёт округлённые размеры.'];
        case 'side': return [(r.prompt.includes('ширину') ? 'Ширина ' : 'Длина ') + a, 'Размер берут из строки ' + a + ' таблицы №1 и округляют, как просит вопрос.'];
        case 'ratio': return ['Пропорции ' + a, 'Для отношения сторон используют подобие листов. Порядок деления указан в №4.'];
        case 'mass': return ['Масса пачки ' + a, 'Нужны точная площадь листа ' + a + ', число листов и масса квадратного метра из №5.'];
        case 'font': return ['Шрифт · ' + b + ' → ' + a, '№5 сравнивает высоту шрифта при переходе с ' + b + ' на ' + a + '. Она меняется в той же пропорции, что и сторона листа.'];
      }
    });
    const links = [];
    for (const n of [2,5]) {
      const common = formats[n-1].filter(f => formats[0].includes(f));
      if (common.length) links.push([[1,n], 'В №' + n + ' встречаются форматы из таблицы №1 (' + common.join(', ') + ').']);
    }
    for (const n of [3, 4]) {
      const f = formats[n-1][0];
      if (records[n-1].kind === 'side' || (records[n-1].kind === 'ratio' && formats[0].includes(f))) {
        links.push([[1,n], 'В №1 и №' + n + ' используется одна строка таблицы для ' + f + '.']);
      }
    }
    if (records[2].kind === 'area' && formats[1][0] === formats[2][0])
      links.push([[2,3], '№2 и №3 описывают деление бумаги до одного формата ' + formats[2][0] + '.']);
    if (records[4].kind === 'mass' && records[2].kind === 'area' && formats[2][0] === formats[4][0])
      links.push([[3,5], 'Площадь одного листа из №3 пригодится в №5 после перевода в квадратные метры.']);
    if (records[2].fipi === 'C8C2FC')
      links.push([[3,4], 'Для №4 берите стороны А4 до округления ширины в №3.'], [[4,5], 'В №4 и №5 используются пропорции подобных листов А-серии.']);
    if (records[2].fipi === '6C743F')
      links.push([[3,4], 'При разрезании А0 его ширина становится длиной А1. №3 и №4 измеряют один отрезок.'], [[2,5], 'В №2 лист А1 режут на части, а в №5 в пачку складывают целые листы А1.']);
    if (records[3].fipi === 'C08FA1')
      links.push([[4,5], 'Постоянное отношение сторон из №4 задаёт и масштаб между соседними форматами в №5. Для расчёта нужен точный коэффициент.']);
    return {notes, links};
  }

  function bathEvidence(records) {
    const volume = records[1].kind === 'volume';
    const mass = records[3].prompt.match(/масса которой (\d+) кг/)[1];
    const arch = records[4].fipi === 'BE99C7' ? 'ширина 50 см, высота боковой стенки 60 см' : 'ширина 60 см, высота боковой стенки 40 см';
    const install = records[2].prompt.includes('без учёта') ? 'без установки' : 'с установкой';
    const notes = [
      [records[0].kind === 'match_mass' ? 'Массы трёх печей' : 'Цены трёх печей', '№1 использует строки общей таблицы печей. В них указаны допустимый объём парной, масса и цена каждой модели.'],
      [volume ? 'Объём парной' : 'Площадь пола парной', 'В общем условии даны размеры пола 3,5 м × 2,2 м и высота парной 2 м.'],
      ['Выбор печи · ' + install, 'В №3 сначала проверяют диапазон объёма в таблице, затем сравнивают стоимость дровяной и электрической печей.'],
      ['Скидка · печь массой ' + mass + ' кг', 'В №4 массу используют, чтобы найти в общей таблице цену до скидки.'],
      ['Чертёж кожуха печи', 'У №5 свой чертёж. На рисунке 2 указаны размеры кожуха (' + arch + '). Для радиуса нужны половина ширины и высота боковой стенки.']
    ];
    const links = [
      [[1,3,4], '№1, №3 и №4 обращаются к одной таблице характеристик.'],
      [[2,3], volume ? 'Объём из №2 можно сразу сравнить с диапазонами в №3.' : 'Площадь пола из №2 нужно умножить на высоту 2 м, чтобы подобрать печь в №3.'],
      [[3,4], mass === '48' ? 'В №4 скидку считают для той же дровяной модели, которую подбирают по объёму в №3.' : 'В №4 для скидки берут другую дровяную модель массой 40 кг.']
    ];
    return {notes, links};
  }

  function tripEvidence(records, theory) {
    // В тексте сначала названы отправление и цель поездки, затем развилка и поворот шоссе.
    const places = [...new Set(Array.from(theory.matchAll(/(?:деревн[еию]|сел[аое]) ([А-ЯЁ][а-яё-]+)/g), m => m[1]))];
    const [home, end, fork, turn] = places;
    const [highway, trail] = theory.match(/скоростью (\d+) км\/ч[^.]+?(\d+) км\/ч/).slice(1);
    const start2 = records[1].prompt.includes(home) ? home : fork;
    const start3 = records[2].prompt.includes(home) ? home : fork;
    const route = start3 + ' — ' + end;
    const time = records[3].kind;
    const shopping = records[4].prompt.match(/хотят купить ([^.?!]+)[.?!]/i)[1];
    const route4 = time === 'time_road' ? home + ' — ' + turn + ' — ' + end :
      time === 'time_mixed' ? home + ' — ' + fork + ' — ' + end : home + ' — ' + end;
    const notes = [
      ['Карта · ' + home + ' — ' + end, 'В таблице №1 отмечены ' + tableValues(records[0]).join(', ') + '. Этими обозначениями удобно пользоваться в №2–4.'],
      ['Маршрут по шоссе', 'В №2 складывают отрезки шоссе на маршруте «' + start2 + ' — ' + turn + ' — ' + end + '».'],
      ['По прямой · ' + route, '№3 измеряет прямой отрезок между двумя пунктами на клетчатом плане.'],
      ['Время · ' + route4, 'В этом тексте по шоссе едут со скоростью ' + highway + ' км/ч, по прямой дороге вне шоссе — ' + trail + ' км/ч.'],
      ['Своя таблица цен', 'В №5 сравнивают стоимость покупок (' + shopping + ') по ценам четырёх магазинов. Длины дорог и время в пути для этого не нужны.']
    ];
    const links = [[[2,3], 'Концы пути в №2 и №3 совпадают. В №2 измеряют путь по двум отрезкам шоссе, в №3 — по прямой.']];
    if (time === 'time_road') links.push([[2,4], 'Для времени в №4 подходит весь путь по шоссе из №2.']);
    if (time === 'time_straight') links.push([[3,4], '№4 проходит по прямой ' + route + '. Расстояние берут из №3.']);
    if (time === 'time_mixed') links.push([[3,4], 'Прямой участок ' + route + ' в №4 уже измерен в №3. Отдельно прибавляют время первого участка по шоссе.']);
    return {notes, links};
  }

  const planRoutes = {
    'FCA4C5': ['мимо пруда через Горюново', 'Антоновка — Горюново', 'Горюново — Жилино', 'Из расстояния Жилино — Богданово вычитают отрезок №2 и получают участок Горюново — Богданово для №4.'],
    '44E538': ['через Доломино и Горюново', 'Доломино — Горюново', 'Доломино — Ванютино', 'Расстояние из №2 служит катетом для прямого участка в №3.'],
    '211095': ['через Егорку и Жилино', 'Егорка — Жилино', 'Антоновка — Егорка', 'Первый отрезок шоссе для №4 уже измерен в №2.'],
    'C23492': ['напрямик вдоль реки', 'Антоновка — Богданово', 'Ванютино — Богданово', 'Участок шоссе из №2 служит катетом в №3 и входит в путь через Ванютино в №5.']
  };
  function planEvidence(records) {
    const [via, segment, road, useRoad] = planRoutes[records[3].fipi];
    const notes = [
      ['Карта Тани', 'В таблице №1 нужно найти деревни ' + tableValues(records[0]).join(', ') + '. Вся пятёрка использует эту карту.'],
      ['Шоссе · ' + road, '№2 измеряет участок шоссе по расстояниям из описания карты.'],
      ['По прямой · ' + segment, 'В №3 прямой участок находят по отрезкам шоссе, образующим прямой угол.'],
      ['Время в пути', 'В №4 едут ' + via + '. Для шоссе даны 50 км/ч, для просёлка — 30 км/ч.'],
      ['Расход бензина', '№5 сравнивает поездку по шоссе через Ванютино с маршрутом из №4. Норма расхода по шоссе дана в самом №5.']
    ];
    const roadPeers = {FCA4C5:[2,4], '44E538':[2,3], '211095':[2,4], C23492:[2,3,5]};
    const links = [
      [roadPeers[records[3].fipi], useRoad],
      [[3,4,5], 'Длина просёлочного участка ' + segment + ' из №3 нужна и в №4, и в №5.'],
      [[4,5], 'Из №4 в №5 можно перенести километры по каждому виду дороги. Время поездки в расчёт расхода бензина не входит.']
    ];
    return {notes, links};
  }

  // Названия лоджий привязаны к конкретному плану квартиры: большая примыкает к спальне.
  const flatRooms = {
    F9F909:['гостиная'], '77D7FA':['коридор'], ACA4F2:['кладовая'], '01790D':['лоджия спальни','лоджия кухни'],
    '1771B3':['коридор'], '3302B1':['спальня'], '372812':['кухня'], '6AD85B':['санузел'],
    '2A2779':['кладовая'], '4BE11D':['санузел'], ADB415:['коридор'], '4D7F20':['лоджия спальни'],
    DFB25A:['лоджия кухни'], '07B5C9':['спальня'], '81A137':['гостиная'], '87A433':['кухня'],
    '7A6771':['санузел','кладовая'], A21EF0:['кухня','санузел'], '7785CA':['коридор','кладовая'],
    '6232F3':['спальня','лоджия спальни'], BC53D1:['лоджия кухни','кладовая'],
    '2622B9':['кухня','лоджия кухни'], DC13FC:['гостиная','кладовая'], D8F287:['кухня','кладовая']
  };
  const roomGenitive = {гостиная:'гостиной', коридор:'коридора', кладовая:'кладовой', спальня:'спальни',
    кухня:'кухни', санузел:'санузла', 'лоджия спальни':'лоджии у спальни', 'лоджия кухни':'лоджии у кухни'};

  function flatEvidence(records) {
    const named = tableValues(records[0]);
    const rooms = records.slice(1,4).map(r => flatRooms[r.fipi]);
    const [floor, area, percent] = rooms.map(group => group.map(k => roomGenitive[k]));
    const washer = records[4].kind === 'washer';
    const notes = [
      ['Помещения на плане', '№1 связывает обозначения на плане с помещениями из таблицы (' + named.join(', ') + '). Длина стороны клетки — 0,4 м.'],
      ['Покрытие пола', 'В №2 нужна площадь ' + floor.join(' и ') + '. Размер покрытия и количество штук в упаковке даны в самом вопросе.'],
      ['Площадь ' + area[0], 'В №3 измеряют помещение на том же плане квартиры, что и в №1.'],
      ['Сравнение площадей', 'В №4 сравнивают площади ' + percent.join(' и ') + '. За основу берут площадь ' + percent[1] + '.'],
      washer ? ['Таблица стиральных машин', 'В №5 выбирают ' + records[4].prompt.match(/Планируется купить ([^.]+)\./)[1] + '. Цены, подключение и доставку сравнивают по таблице из №5.']
        : ['Таблица интернет-тарифов', 'В №5 дана своя таблица тарифов для трафика ' + records[4].prompt.match(/трафик составит (\d+ Мб)/i)[1] + ' в месяц. Площади комнат в расчёт не входят.']
    ];
    const links = [];
    for (let i = 0; i < rooms.length; i++) {
      const n = i + 2;
      const names = rooms[i].filter(room => named.includes(room));
      if (names.length) links.push([[1,n], 'В №1 можно определить положение ' + names.map(k => roomGenitive[k]).join(' и ') + ' для №' + n + '.']);
      const adjacent = rooms[i].filter(room => room.startsWith('лоджия') && named.includes(room === 'лоджия спальни' ? 'спальня' : 'кухня'));
      if (adjacent.length) links.push([[1,n], 'Обозначения комнат из №1 помогают найти примыкающие лоджии для №' + n + '.']);
      for (let j = i + 1; j < rooms.length; j++) {
        const common = rooms[i].filter(room => rooms[j].includes(room));
        if (common.length) links.push([[n,j+2], 'Для №' + n + ' и №' + (j+2) + ' можно один раз найти площадь ' + common.map(k => roomGenitive[k]).join(' и ') + '.']);
      }
    }
    return {notes, links};
  }

  const gardenQuestions = {
    E7B4FE:['Периметр фундамента', 'В №3 обходят контур жилого дома по плану. Нужна длина границы.', ['жилой дом']],
    '25B13A':['Гараж и теплица', 'В №4 разность площадей относят к площади теплицы.', ['гараж','теплица']],
    '5F0063':['Расстояние до гаража', 'В №3 нужны ближайшие точки жилого дома и гаража.', ['жилой дом','гараж']],
    '58B632':['Теплица и гараж', 'В №4 разность площадей относят к площади гаража.', ['теплица','гараж']],
    '6453AD':['Площадь бани','В №3 измеряют на плане основание бани.', ['баня']],
    E05F09:['Доля застроенной площади','В №4 складывают площади дома, гаража, сарая и бани и сравнивают с площадью всего участка.', ['жилой дом','гараж','сарай','баня']],
    '78A35E':['Открытый грунт','Для №3 из площади всего огорода вычитают площадь теплицы.', ['теплица']],
    '4761FC':['Доля теплицы','№4 сравнивает площадь теплицы с площадью всего огорода.', ['теплица']],
    B10B55:['Площадь жилого дома','Для №3 измеряют основание жилого дома.', ['жилой дом']],
    C80DB3:['От дома до гаража','В №4 измеряют отрезок между ближайшими точками дома и гаража.', ['жилой дом','гараж']],
    '2250F7':['Открытый грунт','В №3 используют границы огорода и теплицы внутри него.', ['теплица']],
    '425E7D':['От ворот до сарая','Для №4 нужны ворота и ближайшая к ним точка сарая.', ['сарай']],
    '37804F':['Площадь цветника','В №2 измеряют цветник в центре участка.', ['цветник']],
    E5CF7F:['Доля сарая','Для №4 нужны площадь сарая и площадь всего участка.', ['сарай']],
    A93638:['Площадь жилого дома','В №2 измеряют основание жилого дома.', ['жилой дом']],
    BA4CA1:['От гаража до дома','В №4 измеряют отрезок между ближайшими точками гаража и дома.', ['гараж','жилой дом']]
  };
  const gardenLinks = {
    '6453AD':[[3,4], 'Площадь бани из №3 входит в сумму площадей строений в №4.'],
    '78A35E':[[3,4], 'Для №3 и №4 нужны одни и те же две площади — теплицы и всего огорода.'],
    B10B55:[[3,4], '№3 и №4 используют один контур дома. В №4 от него измеряют расстояние до гаража.'],
    A93638:[[2,4], 'В №2 и №4 нужен один и тот же дом. Для №4 понадобится положение его границы.']
  };
  const gardenNames = {plot_sosnovka:'Сосновка', plot_avdeevo:'Авдеево', plot_pribor:'СНТ «Прибор»'};
  function gardenEvidence(records) {
    const named = tableValues(records[0]);
    const notes = [['План · ' + gardenNames[records[0].plot], 'В таблице №1 указаны ' + named.join(', ') + '. На этом плане сторона клетки равна 2 м.']];
    const links = [];
    for (const r of records.slice(1,4)) {
      if (r.kind === 'paving_packs') {
        const coverage = r.prompt.includes('обе площадки') ? 'дорожки и обе площадки' :
          r.prompt.includes('между сараем и гаражом') ? 'дорожки и площадку между сараем и гаражом' :
          r.prompt.includes('перед гаражом') ? 'дорожки и площадку перед гаражом' : 'только дорожки';
        notes.push(['Плитка · ' + coverage, 'В №' + r.n + ' плиткой покрывают ' + coverage + '. Для перевода в упаковки используют фасовку из этого вопроса.']);
        if (coverage.includes('площадк') && named.includes('гараж'))
          links.push([[1,r.n], 'В №1 находят гараж, а в №' + r.n + ' учитывают площадку рядом с ним.']);
        continue;
      }
      const [label, note, objects] = gardenQuestions[r.fipi];
      notes.push([label, note]);
      const shared = objects.filter(obj => named.includes(obj));
      if (shared.length) links.push([[1,r.n], 'В таблице №1 есть ориентиры для №' + r.n + ' (' + shared.join(', ') + ').']);
      if (gardenLinks[r.fipi]) links.push(gardenLinks[r.fipi]);
    }
    const gas = tableValues(records[4], 1), electric = tableValues(records[4], 2);
    notes.push(['Таблица отопления', 'Для №5 даны расход газа ' + gas[2] + ' и мощность электрического отопления ' + electric[2] + '. Цены покупки, монтажа и энергии берут из этой же таблицы.']);
    return {notes, links};
  }

  const tariffMonths = {BBE7E8:'февраль', ED661A:'июнь', '230DD7':'июль', AF4CEB:'август', '1A9F7F':'апрель', '0CA240':'декабрь'};
  const graphMonths = {
    '061534':['июль','июнь','октябрь','август'], B86331:['август','март','ноябрь','июль'], E4697C:['март','декабрь','апрель','февраль'],
    '936D7F':['март','май','январь','июль'], '9CC7A4':['январь','май','февраль','март'], F83A90:['июль','март','февраль','май']
  };
  const tariffCounts = {
    '5BD1CC':'В №3 на графике отмечают месяцы, когда трафик превышал 3 ГБ.',
    '1FE758':'В №3 учитывают месяцы, когда оба показателя укладывались в пакеты.',
    '11F08D':'В №3 ищут месяцы с одновременным превышением обоих пакетов.',
    '2C48EC':'В №3 ищут месяцы с одной абонентской платой, без доплаты сверх пакетов.',
    E8BE80:'В №3 ищут минимум сплошной линии минут по левой шкале.',
    '0563D8':'В №3 ищут минимум пунктирной линии трафика по правой шкале.'
  };
  function tariffEvidence(records) {
    const [match, bill, count, change, comparison] = records;
    const traffic = match.prompt.includes('трафику');
    const measure = traffic ? 'трафика' : 'минут';
    const month = tariffMonths[bill.fipi];
    const mobile = comparison.kind === 'choose_mobile';
    const monthPair = change.fipi === '001035' ? ['январь','февраль'] : ['июль','август'];
    const notes = [
      [traffic ? 'График трафика' : 'График исходящих минут', 'В №1 значения из таблицы (' + tableValues(match).join(', ') + ') находят по ' + (traffic ? 'пунктирной линии и правой шкале.' : 'сплошной линии и левой шкале.')],
      ['Плата за ' + month, 'Для №2 нужны обе точки графика за ' + month + ' и условия тарифа «Стандартный» на 2019 год.'],
      [count.kind === 'minimum' ? 'Минимум за год' : 'Месяцы и лимиты тарифа', tariffCounts[count.fipi]],
      change.kind === 'traffic_percent' ? ['Трафик · ' + monthPair.join(' и '), 'В №4 сравнивают две точки пунктирной линии. За основу берут трафик за ' + monthPair[0] + '.']
        : ['Изменение абонентской платы', 'В №4 используют плату 350 рублей из общего условия и данные об изменении цены из самого вопроса. Помесячный график здесь не требуется.'],
      mobile ? ['Сравнение мобильных тарифов', 'Для №5 используют фактический расход за все 12 месяцев и отдельно рассчитывают плату по условиям нового тарифа.']
        : ['Домашний интернет', 'В №5 у провайдера «Омега» своя таблица на ' + comparison.prompt.match(/трафик составит (\d+ Мб)/i)[1] + ' в месяц. График мобильного трафика здесь не используется.']
    ];
    const links = [];
    if (graphMonths[match.fipi].includes(month)) links.push([[1,2], 'В таблице №1 встречается значение ' + measure + ' за ' + month + ', которое нужно в №2.']);
    if ((traffic && count.fipi !== 'E8BE80') || (!traffic && !['0563D8','5BD1CC'].includes(count.fipi)))
      links.push([[1,3], 'В №1 и №3 читают одну линию ' + measure + '. Для №3 проверяют график за весь год.']);
    if (change.kind === 'traffic_percent') {
      if (monthPair.includes(month)) links.push([[2,4], 'Значение трафика за ' + month + ' используется и в №2, и в №4.']);
      if (traffic && monthPair.some(m => graphMonths[match.fipi].includes(m)))
        links.push([[1,4], 'В №1 есть точка графика за ' + monthPair.filter(m => graphMonths[match.fipi].includes(m)).join(' и ') + ', нужная для №4.']);
    } else links.push([[2,4],'№2 и №4 используют базовую плату тарифа «Стандартный».']);
    if (mobile) links.push([[2,5], 'Платёж за ' + month + ' из №2 входит в годовую сумму по действующему тарифу в №5.']);
    return {notes, links};
  }

  const reviewedEvidence = new WeakMap();
  function evidence(story, records, part, plots) {
    let block = reviewedEvidence.get(story);
    if (!block) {
      const plot = records[0].plot;
      if (plot === 'trip') {
        const source = plots.trip.vars.find(source => source.v === records[0].v);
        block = tripEvidence(records, source.theory);
      } else {
        const readers = {paper:paperEvidence, bath:bathEvidence, flat:flatEvidence, plan:planEvidence, tariff:tariffEvidence,
          plot_sosnovka:gardenEvidence, plot_avdeevo:gardenEvidence, plot_pribor:gardenEvidence};
        block = readers[plot](records);
      }
      reviewedEvidence.set(story, block);
    }
    const [label, note] = block.notes[part-1];
    const connections = block.links.filter(([numbers]) => numbers.includes(part));
    return {label, reason:[note, ...connections.map(([,text]) => text)].join(' '),
      related:[...new Set(connections.flatMap(([numbers]) => numbers))].filter(n => n !== part)};
  }

  // Сначала выбираем тему, затем пятёрку в ней. Один порядок на строку
  // сохраняет выбор при перерисовке предпросмотра и до нажатия «Собрать».
  function drawOrder() {
    const themes = Array.from(bySet.values(), blocks => blocks.slice());
    const draw = list => Math.floor(Math.random() * list.length);
    const order = [];
    while (themes.length) {
      const i = draw(themes);
      const pool = themes[i];
      order.push(pool.splice(draw(pool), 1)[0]);
      if (!pool.length) themes.splice(i, 1);
    }
    return order;
  }
  window.OgeStories = { drawOrder, evidence, forTask: id => byTask.get(id), forSet: set => bySet.get(set) || [] };
})();
