/* Собрано из открытого банка ФИПИ скриптом fipi-pilot/tools/ege_base/export.py. */
window.EGE_BASE_FIPI.tasks[16] = {
 "sections": [
  {
   "id": "powers",
   "title": "Степени"
  },
  {
   "id": "roots",
   "title": "Корни"
  },
  {
   "id": "logs",
   "title": "Логарифмы"
  },
  {
   "id": "trig",
   "title": "Тригонометрия"
  }
 ],
 "groups": [
  {
   "id": "powers--e0e5f1fdaa",
   "title": "Возведение степени в степень",
   "section": "powers"
  },
  {
   "id": "powers--0e66b49d04",
   "title": "Вычисления со скобками и степенями (формула на рисунке)",
   "section": "powers"
  },
  {
   "id": "powers--3c064396fa",
   "title": "Произведение степеней",
   "section": "powers"
  },
  {
   "id": "powers--b1c428cd7c",
   "title": "Стандартный вид числа — деление",
   "section": "powers"
  },
  {
   "id": "powers--2b04a60e2c",
   "title": "Стандартный вид числа — умножение",
   "section": "powers"
  },
  {
   "id": "powers--1180037d58",
   "title": "Частное степеней с одинаковыми основаниями и произведением",
   "section": "powers"
  },
  {
   "id": "powers--76d26d1d02",
   "title": "Частное степеней с разными основаниями",
   "section": "powers"
  },
  {
   "id": "powers--65c501b17c",
   "title": "Частное степеней с разными основаниями и произведением",
   "section": "powers"
  },
  {
   "id": "roots--421bed994c",
   "title": "Корень и степень",
   "section": "roots"
  },
  {
   "id": "roots--32eef58dcd",
   "title": "Корни — формула разности квадратов",
   "section": "roots"
  },
  {
   "id": "roots--5c6aaa595c",
   "title": "Произведение квадратных корней",
   "section": "roots"
  },
  {
   "id": "roots--89887c7650",
   "title": "Сумма и разность выражений с корнями",
   "section": "roots"
  },
  {
   "id": "roots--7f99b09cc4",
   "title": "Частное квадратных корней",
   "section": "roots"
  },
  {
   "id": "logs--48bbf84651",
   "title": "Вычисление логарифма",
   "section": "logs"
  },
  {
   "id": "logs--6f132def33",
   "title": "Логарифм логарифма",
   "section": "logs"
  },
  {
   "id": "logs--236ba03f89",
   "title": "Разность логарифмов",
   "section": "logs"
  },
  {
   "id": "logs--0f372f3073",
   "title": "Степень с логарифмом в показателе",
   "section": "logs"
  },
  {
   "id": "logs--6e82e0fc45",
   "title": "Сумма логарифмов",
   "section": "logs"
  },
  {
   "id": "trig--c52439c0c7",
   "title": "Косинус — значение функции",
   "section": "trig"
  },
  {
   "id": "trig--1acbc23f9e",
   "title": "Синус и косинус — выражение с несколькими действиями",
   "section": "trig"
  },
  {
   "id": "trig--66a5fc75bd",
   "title": "Синус — значение функции",
   "section": "trig"
  },
  {
   "id": "trig--a44f415400",
   "title": "Тангенс — значение функции",
   "section": "trig"
  }
 ],
 "protos": [
  {
   "id": "16.fipi.0016AF",
   "fipi": "0016AF",
   "group": "powers--b1c428cd7c",
   "answer": "300",
   "text": "<p>Найдите значение выражения $\\dfrac{2{,}1 \\cdot {10}^{2}}{7 \\cdot {10}^{-1}}\\,$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{21}{10} \\cdot 100 = 210$.",
    "$7 \\cdot \\frac{1}{10} = \\frac{7}{10}$.",
    "$\\frac{1}{\\frac{7}{10}} = \\frac{10}{7}$.",
    "$210 \\cdot \\frac{10}{7} = 300$."
   ]
  },
  {
   "id": "16.fipi.004F58",
   "fipi": "004F58",
   "group": "powers--e0e5f1fdaa",
   "answer": "9",
   "text": "<p>Найдите значение выражения $\\dfrac{{({3}^{-4})}^{2}}{{3}^{-10}}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{81}\\right)^{2} = \\frac{1}{6561}$.",
    "$\\frac{1}{\\frac{1}{59049}} = 59049$.",
    "$\\frac{1}{6561} \\cdot 59049 = 9$."
   ]
  },
  {
   "id": "16.fipi.010A54",
   "fipi": "010A54",
   "group": "powers--1180037d58",
   "answer": "6",
   "text": "<p>Найдите значение выражения ${6}^{-4} \\cdot \\dfrac{{6}^{3}}{{6}^{-2}}$.</p>",
   "steps": [
    "$6^{3} = 216$.",
    "$\\frac{1}{\\frac{1}{36}} = 36$.",
    "$216 \\cdot 36 = 7776$.",
    "$\\frac{1}{1296} \\cdot 7776 = 6$."
   ]
  },
  {
   "id": "16.fipi.0124E0",
   "fipi": "0124E0",
   "group": "trig--1acbc23f9e",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\operatorname{tg} 42^\\circ \\cdot \\operatorname{ctg} 42^\\circ$. </p>",
   "steps": [
    "$42 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{7 \\cdot \\pi}{30}$.",
    "$\\tan{\\left(\\frac{7 \\cdot \\pi}{30} \\right)} = \\frac{9 + \\sqrt{5} - \\sqrt{30 - 6 \\cdot \\sqrt{5}}}{\\sqrt{3} + \\sqrt{15} + \\sqrt{2} \\cdot \\sqrt{5 - \\sqrt{5}}}$.",
    "$\\cot{\\left(\\frac{7 \\cdot \\pi}{30} \\right)} = \\frac{7 + \\sqrt{30 - 6 \\cdot \\sqrt{5}} - \\sqrt{5}}{\\sqrt{3} + \\sqrt{15} + \\sqrt{2} \\cdot \\sqrt{5 - \\sqrt{5}}}$.",
    "$\\frac{9 + \\sqrt{5} - \\sqrt{30 - 6 \\cdot \\sqrt{5}}}{\\sqrt{3} + \\sqrt{15} + \\sqrt{2} \\cdot \\sqrt{5 - \\sqrt{5}}} \\cdot \\frac{7 + \\sqrt{30 - 6 \\cdot \\sqrt{5}} - \\sqrt{5}}{\\sqrt{3} + \\sqrt{15} + \\sqrt{2} \\cdot \\sqrt{5 - \\sqrt{5}}} = 1$."
   ]
  },
  {
   "id": "16.fipi.017880",
   "fipi": "017880",
   "group": "trig--c52439c0c7",
   "answer": "21",
   "text": "<p>Найдите значение выражения $14\\sqrt{3}\\cos 750^\\circ$.</p>",
   "steps": [
    "$750 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{25 \\cdot \\pi}{6}$.",
    "$\\cos{\\left(\\frac{25 \\cdot \\pi}{6} \\right)} = \\frac{\\sqrt{3}}{2}$.",
    "$14 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{2} = 21$."
   ]
  },
  {
   "id": "16.fipi.01AC18",
   "fipi": "01AC18",
   "group": "powers--1180037d58",
   "answer": "25",
   "text": "<p>Найдите значение выражения $\\dfrac{{5}^{-6} \\cdot {5}^{3}}{{5}^{-5}}\\,$.</p>",
   "steps": [
    "$5^{3} = 125$.",
    "$\\frac{1}{15625} \\cdot 125 = \\frac{1}{125}$.",
    "$\\frac{1}{\\frac{1}{3125}} = 3125$.",
    "$\\frac{1}{125} \\cdot 3125 = 25$."
   ]
  },
  {
   "id": "16.fipi.01C1D8",
   "fipi": "01C1D8",
   "group": "powers--e0e5f1fdaa",
   "answer": "160",
   "text": "<p>Найдите значение выражения ${(0{,}01)}^{2} \\cdot {10}^{5}:{4}^{-2}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{100}\\right)^{2} = \\frac{1}{10000}$.",
    "$10^{5} = 100000$.",
    "$\\frac{1}{10000} \\cdot 100000 = 10$.",
    "$\\frac{1}{\\frac{1}{16}} = 16$.",
    "$10 \\cdot 16 = 160$."
   ]
  },
  {
   "id": "16.fipi.02B74A",
   "fipi": "02B74A",
   "group": "roots--7f99b09cc4",
   "answer": "21",
   "text": "<p>Найдите значение выражения  $\\dfrac{7}{3}\\sqrt{27} \\cdot \\sqrt{3}$.</p>",
   "steps": [
    "$7 \\cdot \\frac{1}{3} = \\frac{7}{3}$.",
    "$\\sqrt{27} = 3 \\cdot \\sqrt{3}$.",
    "$\\frac{7 \\cdot 3 \\cdot \\sqrt{3}}{3} = 7 \\cdot \\sqrt{3}$.",
    "$7 \\cdot \\sqrt{3} \\cdot \\sqrt{3} = 21$."
   ]
  },
  {
   "id": "16.fipi.02C079",
   "fipi": "02C079",
   "group": "powers--65c501b17c",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\dfrac{{18}^{11}}{{3}^{12} \\cdot {6}^{10}}$.</p>",
   "steps": [
    "$18^{11} = 64268410079232$.",
    "$3^{12} = 531441$.",
    "$6^{10} = 60466176$.",
    "$531441 \\cdot 60466176 = 32134205039616$.",
    "$64268410079232 \\cdot \\frac{1}{32134205039616} = 2$."
   ]
  },
  {
   "id": "16.fipi.03602D",
   "fipi": "03602D",
   "group": "logs--6e82e0fc45",
   "answer": "2",
   "text": "<p>Найдите значение выражения  $\\log_{5} 2{,}5 + \\log_{5} 10$.</p>",
   "steps": [
    "$\\log_{5}\\left(\\frac{5}{2}\\right) = 1 - \\frac{\\ln\\left(2\\right)}{\\ln\\left(5\\right)}$.",
    "$\\log_{5}\\left(10\\right) = \\frac{\\ln\\left(10\\right)}{\\ln\\left(5\\right)}$.",
    "$\\left(1 - \\frac{\\ln\\left(2\\right)}{\\ln\\left(5\\right)}\\right) + \\frac{\\ln\\left(10\\right)}{\\ln\\left(5\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.038B98",
   "fipi": "038B98",
   "group": "powers--76d26d1d02",
   "answer": "216",
   "text": "<p>Найдите значение выражения  $\\dfrac{{36}^{5}}{{6}^{7}}$.</p>",
   "steps": [
    "$36^{5} = 60466176$.",
    "$6^{7} = 279936$.",
    "$60466176 \\cdot \\frac{1}{279936} = 216$."
   ]
  },
  {
   "id": "16.fipi.03B2A6",
   "fipi": "03B2A6",
   "group": "roots--32eef58dcd",
   "answer": "8",
   "text": "<p>Найдите значение выражения  $(3\\sqrt{2} - \\sqrt{10})(3\\sqrt{2} + \\sqrt{10})$.</p>",
   "steps": [
    "$3 \\cdot \\sqrt{2} - \\sqrt{10} = - \\sqrt{10} + 3 \\cdot \\sqrt{2}$.",
    "$3 \\cdot \\sqrt{2} + \\sqrt{10} = \\sqrt{10} + 3 \\cdot \\sqrt{2}$.",
    "$\\left(- \\sqrt{10} + 3 \\cdot \\sqrt{2}\\right) \\cdot \\left(\\sqrt{10} + 3 \\cdot \\sqrt{2}\\right) = 8$."
   ]
  },
  {
   "id": "16.fipi.03C0DA",
   "fipi": "03C0DA",
   "group": "trig--c52439c0c7",
   "answer": "30",
   "text": "<p>Найдите значение выражения  $20\\sqrt{3}\\cos 390^\\circ$.</p>",
   "steps": [
    "$390 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{13 \\cdot \\pi}{6}$.",
    "$\\cos{\\left(\\frac{13 \\cdot \\pi}{6} \\right)} = \\frac{\\sqrt{3}}{2}$.",
    "$20 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{2} = 30$."
   ]
  },
  {
   "id": "16.fipi.04D2D0",
   "fipi": "04D2D0",
   "group": "roots--32eef58dcd",
   "answer": "6",
   "text": "<p>Найдите значение выражения $(2\\sqrt{5} - \\sqrt{14})(2\\sqrt{5} + \\sqrt{14})$.</p>",
   "steps": [
    "$2 \\cdot \\sqrt{5} - \\sqrt{14} = - \\sqrt{14} + 2 \\cdot \\sqrt{5}$.",
    "$2 \\cdot \\sqrt{5} + \\sqrt{14} = \\sqrt{14} + 2 \\cdot \\sqrt{5}$.",
    "$\\left(- \\sqrt{14} + 2 \\cdot \\sqrt{5}\\right) \\cdot \\left(\\sqrt{14} + 2 \\cdot \\sqrt{5}\\right) = 6$."
   ]
  },
  {
   "id": "16.fipi.05471B",
   "fipi": "05471B",
   "group": "powers--65c501b17c",
   "answer": "500",
   "text": "<p>Найдите значение выражения $\\dfrac{{10}^{11} \\cdot {5}^{10}}{{50}^{9}}$.</p>",
   "steps": [
    "$10^{11} = 100000000000$.",
    "$5^{10} = 9765625$.",
    "$100000000000 \\cdot 9765625 = 976562500000000000$.",
    "$50^{9} = 1953125000000000$.",
    "$976562500000000000 \\cdot \\frac{1}{1953125000000000} = 500$."
   ]
  },
  {
   "id": "16.fipi.055A4A",
   "fipi": "055A4A",
   "group": "powers--3c064396fa",
   "answer": "90",
   "text": "<p>Найдите значение выражения $2 \\cdot {3}^{3} + 4 \\cdot {3}^{2}$.</p>",
   "steps": [
    "$3^{3} = 27$.",
    "$2 \\cdot 27 = 54$.",
    "$3^{2} = 9$.",
    "$4 \\cdot 9 = 36$.",
    "$54 + 36 = 90$."
   ]
  },
  {
   "id": "16.fipi.057496",
   "fipi": "057496",
   "group": "roots--7f99b09cc4",
   "answer": "35",
   "text": "<p>Найдите значение выражения $\\dfrac{7\\sqrt{50}}{\\sqrt{2}}$. </p>",
   "steps": [
    "$\\sqrt{50} = 5 \\cdot \\sqrt{2}$.",
    "$7 \\cdot 5 \\cdot \\sqrt{2} = 35 \\cdot \\sqrt{2}$.",
    "$\\frac{1}{\\sqrt{2}} = \\frac{\\sqrt{2}}{2}$.",
    "$35 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{2} = 35$."
   ]
  },
  {
   "id": "16.fipi.05C350",
   "fipi": "05C350",
   "group": "powers--2b04a60e2c",
   "answer": "7980",
   "text": "<p>Найдите значение выражения $7 \\cdot {10}^{3} + 9 \\cdot {10}^{2} + 8 \\cdot {10}^{1}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$7 \\cdot 1000 = 7000$.",
    "$10^{2} = 100$.",
    "$9 \\cdot 100 = 900$.",
    "$7000 + 900 = 7900$.",
    "$10^{1} = 10$.",
    "$8 \\cdot 10 = 80$.",
    "$7900 + 80 = 7980$."
   ]
  },
  {
   "id": "16.fipi.05C763",
   "fipi": "05C763",
   "group": "powers--65c501b17c",
   "answer": "80",
   "text": "<p>Найдите значение выражения $\\dfrac{{4}^{14} \\cdot {5}^{13}}{{20}^{12}}$.</p>",
   "steps": [
    "$4^{14} = 268435456$.",
    "$5^{13} = 1220703125$.",
    "$268435456 \\cdot 1220703125 = 327680000000000000$.",
    "$20^{12} = 4096000000000000$.",
    "$327680000000000000 \\cdot \\frac{1}{4096000000000000} = 80$."
   ]
  },
  {
   "id": "16.fipi.063332",
   "fipi": "063332",
   "group": "trig--1acbc23f9e",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\operatorname{tg} 54^\\circ \\cdot \\operatorname{ctg} 54^\\circ$.</p>",
   "steps": [
    "$54 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{3 \\cdot \\pi}{10}$.",
    "$\\tan{\\left(\\frac{3 \\cdot \\pi}{10} \\right)} = \\frac{\\sqrt{25 + 10 \\cdot \\sqrt{5}}}{5}$.",
    "$\\cot{\\left(\\frac{3 \\cdot \\pi}{10} \\right)} = \\sqrt{5 - 2 \\cdot \\sqrt{5}}$.",
    "$\\frac{\\sqrt{25 + 10 \\cdot \\sqrt{5}}}{5} \\cdot \\sqrt{5 - 2 \\cdot \\sqrt{5}} = 1$."
   ]
  },
  {
   "id": "16.fipi.080474",
   "fipi": "080474",
   "group": "powers--0e66b49d04",
   "answer": "14",
   "text": "<p>Найдите значение выражения <div class=\"ege-fig\"><img src=\"ege-base-fipi-img/080474_1.png\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></div></p>",
   "steps": [
    "√343·√8/√14 = √196"
   ]
  },
  {
   "id": "16.fipi.081684",
   "fipi": "081684",
   "group": "powers--2b04a60e2c",
   "answer": "0,54",
   "text": "<p>Найдите значение выражения $(3 \\cdot {10}^{2}) \\cdot (1{,}8 \\cdot {10}^{-3})$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$3 \\cdot 100 = 300$.",
    "$\\frac{9}{5} \\cdot \\frac{1}{1000} = \\frac{9}{5000}$.",
    "$300 \\cdot \\frac{9}{5000} = \\frac{27}{50}$.",
    "$\\frac{27}{50} = 0{,}54$."
   ]
  },
  {
   "id": "16.fipi.092C40",
   "fipi": "092C40",
   "group": "roots--89887c7650",
   "answer": "6",
   "text": "<p>Найдите значение выражения $(\\sqrt{24} - \\sqrt{6}) \\cdot \\sqrt{6}$.</p>",
   "steps": [
    "$\\sqrt{24} = 2 \\cdot \\sqrt{6}$.",
    "$2 \\cdot \\sqrt{6} - \\sqrt{6} = \\sqrt{6}$.",
    "$\\sqrt{6} \\cdot \\sqrt{6} = 6$."
   ]
  },
  {
   "id": "16.fipi.094B43",
   "fipi": "094B43",
   "group": "logs--236ba03f89",
   "answer": "2",
   "text": "<p>Найдите значение выражения  $\\log_{2} 16 - \\log_{2} 4$.</p>",
   "steps": [
    "$\\log_{2}\\left(16\\right) = 4$.",
    "$\\log_{2}\\left(4\\right) = 2$.",
    "$\\left(-1\\right) \\cdot 2 = -2$.",
    "$4 - 2 = 2$."
   ]
  },
  {
   "id": "16.fipi.0A0136",
   "fipi": "0A0136",
   "group": "powers--e0e5f1fdaa",
   "answer": "9100",
   "text": "<p>Найдите значение выражения  ${(-10)}^{4} + {(-10)}^{3} + {(-10)}^{2}$.</p>",
   "steps": [
    "$\\left(-10\\right)^{4} = 10000$.",
    "$\\left(-10\\right)^{3} = -1000$.",
    "$10000 - 1000 = 9000$.",
    "$\\left(-10\\right)^{2} = 100$.",
    "$9000 + 100 = 9100$."
   ]
  },
  {
   "id": "16.fipi.0A0486",
   "fipi": "0A0486",
   "group": "roots--7f99b09cc4",
   "answer": "24",
   "text": "<p>Найдите значение выражения  $\\dfrac{8}{3}\\sqrt{27} \\cdot \\sqrt{3}$.</p>",
   "steps": [
    "$8 \\cdot \\frac{1}{3} = \\frac{8}{3}$.",
    "$\\sqrt{27} = 3 \\cdot \\sqrt{3}$.",
    "$\\frac{8 \\cdot 3 \\cdot \\sqrt{3}}{3} = 8 \\cdot \\sqrt{3}$.",
    "$8 \\cdot \\sqrt{3} \\cdot \\sqrt{3} = 24$."
   ]
  },
  {
   "id": "16.fipi.0A3D9C",
   "fipi": "0A3D9C",
   "group": "powers--76d26d1d02",
   "answer": "8",
   "text": "<p>Найдите значение выражения $\\dfrac{{8}^{5}}{{2}^{8}}:{4}^{2}$.</p>",
   "steps": [
    "$8^{5} = 32768$.",
    "$2^{8} = 256$.",
    "$32768 \\cdot \\frac{1}{256} = 128$.",
    "$4^{2} = 16$.",
    "$128 \\cdot \\frac{1}{16} = 8$."
   ]
  },
  {
   "id": "16.fipi.0A4BBC",
   "fipi": "0A4BBC",
   "group": "roots--32eef58dcd",
   "answer": "13",
   "text": "<p>Найдите значение выражения $(3\\sqrt{2} - \\sqrt{5})(3\\sqrt{2} + \\sqrt{5})$.</p>",
   "steps": [
    "$3 \\cdot \\sqrt{2} - \\sqrt{5} = - \\sqrt{5} + 3 \\cdot \\sqrt{2}$.",
    "$3 \\cdot \\sqrt{2} + \\sqrt{5} = \\sqrt{5} + 3 \\cdot \\sqrt{2}$.",
    "$\\left(- \\sqrt{5} + 3 \\cdot \\sqrt{2}\\right) \\cdot \\left(\\sqrt{5} + 3 \\cdot \\sqrt{2}\\right) = 13$."
   ]
  },
  {
   "id": "16.fipi.0A5277",
   "fipi": "0A5277",
   "group": "powers--2b04a60e2c",
   "answer": "0,584",
   "text": "<p>Найдите значение выражения $4 \\cdot {10}^{-3} + 5 \\cdot {10}^{-1} + 8 \\cdot {10}^{-2}$.</p>",
   "steps": [
    "$4 \\cdot \\frac{1}{1000} = \\frac{1}{250}$.",
    "$5 \\cdot \\frac{1}{10} = \\frac{1}{2}$.",
    "$\\frac{1}{250} + \\frac{1}{2} = \\frac{63}{125}$.",
    "$8 \\cdot \\frac{1}{100} = \\frac{2}{25}$.",
    "$\\frac{63}{125} + \\frac{2}{25} = \\frac{73}{125}$.",
    "$\\frac{73}{125} = 0{,}584$."
   ]
  },
  {
   "id": "16.fipi.0AB31C",
   "fipi": "0AB31C",
   "group": "powers--2b04a60e2c",
   "answer": "350,4",
   "text": "<p>Найдите значение выражения  $4 \\cdot {10}^{- 1} + 5 \\cdot {10}^{1} + 3 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$4 \\cdot \\frac{1}{10} = \\frac{2}{5}$.",
    "$10^{1} = 10$.",
    "$5 \\cdot 10 = 50$.",
    "$\\frac{2}{5} + 50 = \\frac{252}{5}$.",
    "$10^{2} = 100$.",
    "$3 \\cdot 100 = 300$.",
    "$\\frac{252}{5} + 300 = \\frac{1752}{5}$.",
    "$\\frac{1752}{5} = 350{,}4$."
   ]
  },
  {
   "id": "16.fipi.0B1B69",
   "fipi": "0B1B69",
   "group": "roots--32eef58dcd",
   "answer": "8",
   "text": "<p>Найдите значение выражения $(\\sqrt{11} - \\sqrt{3})(\\sqrt{11} + \\sqrt{3})$.</p>",
   "steps": [
    "$\\sqrt{11} + \\sqrt{3} = \\sqrt{3} + \\sqrt{11}$.",
    "$\\left(\\sqrt{11} - \\sqrt{3}\\right) \\cdot \\left(\\sqrt{3} + \\sqrt{11}\\right) = 8$."
   ]
  },
  {
   "id": "16.fipi.0B312C",
   "fipi": "0B312C",
   "group": "powers--2b04a60e2c",
   "answer": "0,0088",
   "text": "<p>Найдите значение выражения $(4 \\cdot {10}^{-6}) \\cdot (2{,}2 \\cdot {10}^{3})$.</p>",
   "steps": [
    "$4 \\cdot \\frac{1}{1000000} = \\frac{1}{250000}$.",
    "$10^{3} = 1000$.",
    "$\\frac{11}{5} \\cdot 1000 = 2200$.",
    "$\\frac{1}{250000} \\cdot 2200 = \\frac{11}{1250}$.",
    "$\\frac{11}{1250} = 0{,}0088$."
   ]
  },
  {
   "id": "16.fipi.0B7C16",
   "fipi": "0B7C16",
   "group": "roots--32eef58dcd",
   "answer": "175",
   "text": "<p>Найдите значение выражения $(4\\sqrt{11} - 1)(4\\sqrt{11} + 1)\\,$.</p>",
   "steps": [
    "$4 \\cdot \\sqrt{11} - 1 = -1 + 4 \\cdot \\sqrt{11}$.",
    "$4 \\cdot \\sqrt{11} + 1 = 1 + 4 \\cdot \\sqrt{11}$.",
    "$\\left(-1 + 4 \\cdot \\sqrt{11}\\right) \\cdot \\left(1 + 4 \\cdot \\sqrt{11}\\right) = 175$."
   ]
  },
  {
   "id": "16.fipi.0B7CFF",
   "fipi": "0B7CFF",
   "group": "roots--32eef58dcd",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $(\\sqrt{13} - 2\\sqrt{3})(\\sqrt{13} + 2\\sqrt{3})$.</p>",
   "steps": [
    "$\\left(\\sqrt{13} - 2 \\cdot \\sqrt{3}\\right) \\cdot \\left(\\sqrt{13} + 2 \\cdot \\sqrt{3}\\right) = 1$."
   ]
  },
  {
   "id": "16.fipi.0C38DA",
   "fipi": "0C38DA",
   "group": "roots--5c6aaa595c",
   "answer": "8",
   "text": "<p>Найдите значение выражения $\\sqrt{10} \\cdot \\sqrt{6{,}4}$. </p>",
   "steps": [
    "$\\sqrt{\\frac{32}{5}} = \\frac{4 \\cdot \\sqrt{10}}{5}$.",
    "$\\sqrt{10} \\cdot \\frac{4 \\cdot \\sqrt{10}}{5} = 8$."
   ]
  },
  {
   "id": "16.fipi.0CAAEE",
   "fipi": "0CAAEE",
   "group": "powers--2b04a60e2c",
   "answer": "250",
   "text": "<p>Найдите значение выражения $38 \\cdot 10 - 1{,}3 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$38 \\cdot 10 = 380$.",
    "$10^{2} = 100$.",
    "$\\left(- \\frac{13}{10}\\right) \\cdot 100 = -130$.",
    "$380 - 130 = 250$."
   ]
  },
  {
   "id": "16.fipi.0D3EBC",
   "fipi": "0D3EBC",
   "group": "roots--5c6aaa595c",
   "answer": "12",
   "text": "<p>Найдите значение выражения $\\sqrt{24} \\cdot \\sqrt{6}$.</p> <p> </p>",
   "steps": [
    "$\\sqrt{24} = 2 \\cdot \\sqrt{6}$.",
    "$2 \\cdot \\sqrt{6} \\cdot \\sqrt{6} = 12$."
   ]
  },
  {
   "id": "16.fipi.0D418C",
   "fipi": "0D418C",
   "group": "roots--89887c7650",
   "answer": "10",
   "text": "<p>Найдите значение выражения $(\\sqrt{45} - \\sqrt{5}) \\cdot \\sqrt{5}$. </p>",
   "steps": [
    "$\\sqrt{45} = 3 \\cdot \\sqrt{5}$.",
    "$3 \\cdot \\sqrt{5} - \\sqrt{5} = 2 \\cdot \\sqrt{5}$.",
    "$2 \\cdot \\sqrt{5} \\cdot \\sqrt{5} = 10$."
   ]
  },
  {
   "id": "16.fipi.0E8BA9",
   "fipi": "0E8BA9",
   "group": "logs--6e82e0fc45",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{10} 8 + \\log_{10} 125$.</p> <p> </p>",
   "steps": [
    "$\\log_{10}\\left(8\\right) = \\frac{3 \\cdot \\ln\\left(2\\right)}{\\ln\\left(10\\right)}$.",
    "$\\log_{10}\\left(125\\right) = \\frac{3 \\cdot \\ln\\left(5\\right)}{\\ln\\left(10\\right)}$.",
    "$\\frac{3 \\cdot \\ln\\left(2\\right)}{\\ln\\left(10\\right)} + \\frac{3 \\cdot \\ln\\left(5\\right)}{\\ln\\left(10\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.0EB2E5",
   "fipi": "0EB2E5",
   "group": "powers--2b04a60e2c",
   "answer": "2,2",
   "text": "<p>Найдите значение выражения $(2 \\cdot {10}^{2}) \\cdot (1{,}1 \\cdot {10}^{-2})$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$2 \\cdot 100 = 200$.",
    "$\\frac{11}{10} \\cdot \\frac{1}{100} = \\frac{11}{1000}$.",
    "$200 \\cdot \\frac{11}{1000} = \\frac{11}{5}$.",
    "$\\frac{11}{5} = 2{,}2$."
   ]
  },
  {
   "id": "16.fipi.0ECC3E",
   "fipi": "0ECC3E",
   "group": "powers--1180037d58",
   "answer": "4",
   "text": "<p>Найдите значение выражения ${2}^{6} \\cdot \\dfrac{{2}^{-2}}{{2}^{2}}$. </p>",
   "steps": [
    "$2^{6} = 64$.",
    "$2^{2} = 4$.",
    "$\\frac{1}{4} \\cdot \\frac{1}{4} = \\frac{1}{16}$.",
    "$64 \\cdot \\frac{1}{16} = 4$."
   ]
  },
  {
   "id": "16.fipi.0F5860",
   "fipi": "0F5860",
   "group": "powers--1180037d58",
   "answer": "49",
   "text": "<p>Найдите значение выражения $\\dfrac{{7}^{-9} \\cdot {7}^{3}}{{7}^{-8}}$. </p>",
   "steps": [
    "$7^{3} = 343$.",
    "$\\frac{1}{40353607} \\cdot 343 = \\frac{1}{117649}$.",
    "$\\frac{1}{\\frac{1}{5764801}} = 5764801$.",
    "$\\frac{1}{117649} \\cdot 5764801 = 49$."
   ]
  },
  {
   "id": "16.fipi.0F8123",
   "fipi": "0F8123",
   "group": "powers--0e66b49d04",
   "answer": "0,25",
   "text": "<p>Найдите значение выражения <div class=\"ege-fig\"><img src=\"ege-base-fipi-img/0F8123_1.png\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></div>.</p>",
   "steps": [
    "20/(4√5)² = $\\dfrac{20}{80}$"
   ]
  },
  {
   "id": "16.fipi.0F8386",
   "fipi": "0F8386",
   "group": "powers--2b04a60e2c",
   "answer": "370,8",
   "text": "<p>Найдите значение выражения  $7 \\cdot {10}^{1} + 3 \\cdot {10}^{2} + 8 \\cdot {10}^{- 1}$.</p>",
   "steps": [
    "$10^{1} = 10$.",
    "$7 \\cdot 10 = 70$.",
    "$10^{2} = 100$.",
    "$3 \\cdot 100 = 300$.",
    "$70 + 300 = 370$.",
    "$8 \\cdot \\frac{1}{10} = \\frac{4}{5}$.",
    "$370 + \\frac{4}{5} = \\frac{1854}{5}$.",
    "$\\frac{1854}{5} = 370{,}8$."
   ]
  },
  {
   "id": "16.fipi.0FABAB",
   "fipi": "0FABAB",
   "group": "logs--6f132def33",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\log_{2} (\\log_{4} 16)$.</p>\n<p> </p>",
   "steps": [
    "$\\log_{4}\\left(16\\right) = 2$.",
    "$\\log_{2}\\left(2\\right) = 1$."
   ]
  },
  {
   "id": "16.fipi.0FD38A",
   "fipi": "0FD38A",
   "group": "powers--b1c428cd7c",
   "answer": "300",
   "text": "<p>Найдите значение выражения $\\dfrac{2{,}4 \\cdot {10}^{2}}{8 \\cdot {10}^{-1}}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{12}{5} \\cdot 100 = 240$.",
    "$8 \\cdot \\frac{1}{10} = \\frac{4}{5}$.",
    "$\\frac{1}{\\frac{4}{5}} = \\frac{5}{4}$.",
    "$240 \\cdot \\frac{5}{4} = 300$."
   ]
  },
  {
   "id": "16.fipi.0FF084",
   "fipi": "0FF084",
   "group": "roots--7f99b09cc4",
   "answer": "9",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{162}}{\\sqrt{2}}$.</p>",
   "steps": [
    "$\\sqrt{162} = 9 \\cdot \\sqrt{2}$.",
    "$\\frac{1}{\\sqrt{2}} = \\frac{\\sqrt{2}}{2}$.",
    "$9 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{2} = 9$."
   ]
  },
  {
   "id": "16.fipi.108685",
   "fipi": "108685",
   "group": "powers--76d26d1d02",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\dfrac{{8}^{3}}{{4}^{3}}:{2}^{2}$.</p>",
   "steps": [
    "$8^{3} = 512$.",
    "$4^{3} = 64$.",
    "$512 \\cdot \\frac{1}{64} = 8$.",
    "$2^{2} = 4$.",
    "$8 \\cdot \\frac{1}{4} = 2$."
   ]
  },
  {
   "id": "16.fipi.10AC2B",
   "fipi": "10AC2B",
   "group": "roots--7f99b09cc4",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{2 \\cdot 55}}{\\sqrt{22 \\cdot 5}}$.</p>",
   "steps": [
    "$2 \\cdot 55 = 110$.",
    "$22 \\cdot 5 = 110$.",
    "$\\frac{1}{\\sqrt{110}} = \\frac{\\sqrt{110}}{110}$.",
    "$\\sqrt{110} \\cdot \\frac{\\sqrt{110}}{110} = 1$."
   ]
  },
  {
   "id": "16.fipi.111D6D",
   "fipi": "111D6D",
   "group": "roots--421bed994c",
   "answer": "4,5",
   "text": "<p>Найдите значение выражения $\\dfrac{54}{{(2\\sqrt{3})}^{2}}$.</p>",
   "steps": [
    "$\\left(2 \\cdot \\sqrt{3}\\right)^{2} = 12$.",
    "$54 \\cdot \\frac{1}{12} = \\frac{9}{2}$.",
    "$\\frac{9}{2} = 4{,}5$."
   ]
  },
  {
   "id": "16.fipi.113822",
   "fipi": "113822",
   "group": "powers--1180037d58",
   "answer": "4",
   "text": "<p>Найдите значение выражения ${4}^{-3} \\cdot \\dfrac{{4}^{6}}{{4}^{2}}\\,$.</p>",
   "steps": [
    "$4^{6} = 4096$.",
    "$4^{2} = 16$.",
    "$4096 \\cdot \\frac{1}{16} = 256$.",
    "$\\frac{1}{64} \\cdot 256 = 4$."
   ]
  },
  {
   "id": "16.fipi.116188",
   "fipi": "116188",
   "group": "trig--c52439c0c7",
   "answer": "0,1",
   "text": "<p>Найдите $\\cos \\alpha$, если $\\sin \\alpha = \\dfrac{3\\sqrt{11}}{10}$ и $0^\\circ\\lt\\alpha \\lt90^\\circ$.</p>",
   "steps": [
    "По условию $\\sin\\alpha = \\frac{3 \\sqrt{11}}{10}$, а угол лежит между $0^\\circ$ и $90^\\circ$.",
    "По основному тождеству $(\\cos\\alpha)^2 = 1 - \\left(\\frac{3 \\sqrt{11}}{10}\\right)^2 = \\frac{1}{100}$.",
    "С учётом знака в указанном интервале $\\cos\\alpha = 0{,}1$."
   ]
  },
  {
   "id": "16.fipi.121F0E",
   "fipi": "121F0E",
   "group": "logs--6e82e0fc45",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{2} (\\log_{3} 9 + 6)$. </p>",
   "steps": [
    "$\\log_{3}\\left(9\\right) = 2$.",
    "$2 + 6 = 8$.",
    "$\\log_{2}\\left(8\\right) = 3$."
   ]
  },
  {
   "id": "16.fipi.122504",
   "fipi": "122504",
   "group": "powers--65c501b17c",
   "answer": "28",
   "text": "<p>Найдите значение выражения $\\dfrac{{14}^{9}}{{2}^{7} \\cdot {7}^{8}}$.</p>",
   "steps": [
    "$14^{9} = 20661046784$.",
    "$2^{7} = 128$.",
    "$7^{8} = 5764801$.",
    "$128 \\cdot 5764801 = 737894528$.",
    "$20661046784 \\cdot \\frac{1}{737894528} = 28$."
   ]
  },
  {
   "id": "16.fipi.129451",
   "fipi": "129451",
   "group": "trig--a44f415400",
   "answer": "-0,6",
   "text": "<p>Найдите $\\operatorname{tg} \\alpha$, если $\\cos \\alpha = - \\dfrac{5}{\\sqrt{34}}$ и $90^\\circ\\lt\\alpha \\lt180^\\circ$.</p>",
   "steps": [
    "По условию $\\cos\\alpha = - \\frac{5 \\sqrt{34}}{34}$, а угол лежит между $90^\\circ$ и $180^\\circ$.",
    "$(\\sin\\alpha)^2 = 1 - \\left(- \\frac{5 \\sqrt{34}}{34}\\right)^2 = \\frac{9}{34}$.",
    "По знаку в указанной четверти $\\sin\\alpha = \\frac{3 \\sqrt{34}}{34}$.",
    "Подставляем числитель и знаменатель: $\\operatorname{tg}\\alpha = \\dfrac{\\frac{3 \\sqrt{34}}{34}}{- \\frac{5 \\sqrt{34}}{34}}$.",
    "С учётом знака в указанном интервале $\\operatorname{tg}\\alpha = -0{,}6$."
   ]
  },
  {
   "id": "16.fipi.12B2C8",
   "fipi": "12B2C8",
   "group": "trig--66a5fc75bd",
   "answer": "0,4",
   "text": "<p>Найдите $\\sin \\alpha$, если $\\cos \\alpha = - \\dfrac{\\sqrt{21}}{5}$ и $90^\\circ\\lt\\alpha \\lt180^\\circ$.</p>",
   "steps": [
    "По условию $\\cos\\alpha = - \\frac{\\sqrt{21}}{5}$, а угол лежит между $90^\\circ$ и $180^\\circ$.",
    "По основному тождеству $(\\sin\\alpha)^2 = 1 - \\left(- \\frac{\\sqrt{21}}{5}\\right)^2 = \\frac{4}{25}$.",
    "С учётом знака в указанном интервале $\\sin\\alpha = 0{,}4$."
   ]
  },
  {
   "id": "16.fipi.13494A",
   "fipi": "13494A",
   "group": "logs--6e82e0fc45",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{6} 4{,}5 + \\log_{6} 48$.</p>",
   "steps": [
    "$\\log_{6}\\left(\\frac{9}{2}\\right) = \\ln\\left(\\left(\\frac{9}{2}\\right)^{\\frac{1}{\\ln\\left(6\\right)}}\\right)$.",
    "$\\log_{6}\\left(48\\right) = \\frac{\\ln\\left(48\\right)}{\\ln\\left(6\\right)}$.",
    "$\\ln\\left(\\left(\\frac{9}{2}\\right)^{\\frac{1}{\\ln\\left(6\\right)}}\\right) + \\frac{\\ln\\left(48\\right)}{\\ln\\left(6\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.1391A1",
   "fipi": "1391A1",
   "group": "powers--2b04a60e2c",
   "answer": "7230",
   "text": "<p>Найдите значение выражения $7 \\cdot {10}^{3} + 2 \\cdot {10}^{2} + 3 \\cdot {10}^{1}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$7 \\cdot 1000 = 7000$.",
    "$10^{2} = 100$.",
    "$2 \\cdot 100 = 200$.",
    "$7000 + 200 = 7200$.",
    "$10^{1} = 10$.",
    "$3 \\cdot 10 = 30$.",
    "$7200 + 30 = 7230$."
   ]
  },
  {
   "id": "16.fipi.13B72D",
   "fipi": "13B72D",
   "group": "roots--7f99b09cc4",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{7 \\cdot 22}}{\\sqrt{11 \\cdot 14}}$.</p>",
   "steps": [
    "$7 \\cdot 22 = 154$.",
    "$11 \\cdot 14 = 154$.",
    "$\\frac{1}{\\sqrt{154}} = \\frac{\\sqrt{154}}{154}$.",
    "$\\sqrt{154} \\cdot \\frac{\\sqrt{154}}{154} = 1$."
   ]
  },
  {
   "id": "16.fipi.14A5B6",
   "fipi": "14A5B6",
   "group": "powers--65c501b17c",
   "answer": "24",
   "text": "<p>Найдите значение выражения $\\dfrac{{2}^{11} \\cdot {6}^{10}}{{12}^{9}}$.</p>",
   "steps": [
    "$2^{11} = 2048$.",
    "$6^{10} = 60466176$.",
    "$2048 \\cdot 60466176 = 123834728448$.",
    "$12^{9} = 5159780352$.",
    "$123834728448 \\cdot \\frac{1}{5159780352} = 24$."
   ]
  },
  {
   "id": "16.fipi.14F2D9",
   "fipi": "14F2D9",
   "group": "logs--6e82e0fc45",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{4} 2 + \\log_{4} 32$.</p>",
   "steps": [
    "$\\log_{4}\\left(2\\right) = \\frac{1}{2}$.",
    "$\\log_{4}\\left(32\\right) = \\frac{5}{2}$.",
    "$\\frac{1}{2} + \\frac{5}{2} = 3$."
   ]
  },
  {
   "id": "16.fipi.150E21",
   "fipi": "150E21",
   "group": "roots--7f99b09cc4",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{245}}{7\\sqrt{5}}$.</p>",
   "steps": [
    "$\\sqrt{245} = 7 \\cdot \\sqrt{5}$.",
    "$\\frac{1}{7 \\cdot \\sqrt{5}} = \\frac{\\sqrt{5}}{35}$.",
    "$7 \\cdot \\sqrt{5} \\cdot \\frac{\\sqrt{5}}{35} = 1$."
   ]
  },
  {
   "id": "16.fipi.15571A",
   "fipi": "15571A",
   "group": "powers--65c501b17c",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\dfrac{{2}^{4} \\cdot {6}^{6}}{{12}^{5}}$.</p>",
   "steps": [
    "$2^{4} = 16$.",
    "$6^{6} = 46656$.",
    "$16 \\cdot 46656 = 746496$.",
    "$12^{5} = 248832$.",
    "$746496 \\cdot \\frac{1}{248832} = 3$."
   ]
  },
  {
   "id": "16.fipi.16230C",
   "fipi": "16230C",
   "group": "powers--2b04a60e2c",
   "answer": "9880",
   "text": "<p>Найдите значение выражения $9{,}5 \\cdot {10}^{3} + 3{,}8 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{19}{2} \\cdot 1000 = 9500$.",
    "$10^{2} = 100$.",
    "$\\frac{19}{5} \\cdot 100 = 380$.",
    "$9500 + 380 = 9880$."
   ]
  },
  {
   "id": "16.fipi.1627D0",
   "fipi": "1627D0",
   "group": "logs--48bbf84651",
   "answer": "10",
   "text": "<p>Найдите значение выражения $\\log_{\\sqrt{2}} {2}^{5}$. </p>",
   "steps": [
    "$2^{5} = 32$.",
    "$\\log_{\\sqrt{2}}\\left(32\\right) = 10$."
   ]
  },
  {
   "id": "16.fipi.166736",
   "fipi": "166736",
   "group": "powers--1180037d58",
   "answer": "9",
   "text": "<p>Найдите значение выражения $\\dfrac{{3}^{-5} \\cdot {3}^{9}}{{3}^{2}}$.</p>",
   "steps": [
    "$3^{9} = 19683$.",
    "$\\frac{1}{243} \\cdot 19683 = 81$.",
    "$3^{2} = 9$.",
    "$81 \\cdot \\frac{1}{9} = 9$."
   ]
  },
  {
   "id": "16.fipi.174EAE",
   "fipi": "174EAE",
   "group": "logs--236ba03f89",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{3} 351 - \\log_{3} 13$. </p>",
   "steps": [
    "$\\log_{3}\\left(351\\right) = \\frac{\\ln\\left(351\\right)}{\\ln\\left(3\\right)}$.",
    "$\\log_{3}\\left(13\\right) = \\frac{\\ln\\left(13\\right)}{\\ln\\left(3\\right)}$.",
    "$\\frac{\\ln\\left(351\\right)}{\\ln\\left(3\\right)} - \\frac{\\ln\\left(13\\right)}{\\ln\\left(3\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.175E1B",
   "fipi": "175E1B",
   "group": "powers--65c501b17c",
   "answer": "108",
   "text": "<p>Найдите значение выражения $\\dfrac{{6}^{20} \\cdot {3}^{19}}{{18}^{18}}$.</p>",
   "steps": [
    "$6^{20} = 3656158440062976$.",
    "$3^{19} = 1162261467$.",
    "$3656158440062976 \\cdot 1162261467 = 4249412072132026058145792$.",
    "$18^{18} = 39346408075296537575424$.",
    "$4249412072132026058145792 \\cdot \\frac{1}{39346408075296537575424} = 108$."
   ]
  },
  {
   "id": "16.fipi.1883CE",
   "fipi": "1883CE",
   "group": "logs--236ba03f89",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{5} 150 - \\log_{5} 6$.</p>",
   "steps": [
    "$\\log_{5}\\left(150\\right) = \\frac{\\ln\\left(150\\right)}{\\ln\\left(5\\right)}$.",
    "$\\log_{5}\\left(6\\right) = \\frac{\\ln\\left(6\\right)}{\\ln\\left(5\\right)}$.",
    "$\\frac{\\ln\\left(150\\right)}{\\ln\\left(5\\right)} - \\frac{\\ln\\left(6\\right)}{\\ln\\left(5\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.188CF8",
   "fipi": "188CF8",
   "group": "powers--2b04a60e2c",
   "answer": "0,092",
   "text": "<p>Найдите значение выражения $(4 \\cdot {10}^{5}) \\cdot (2{,}3 \\cdot {10}^{-7})$.</p>",
   "steps": [
    "$10^{5} = 100000$.",
    "$4 \\cdot 100000 = 400000$.",
    "$\\frac{23}{10} \\cdot \\frac{1}{10000000} = \\frac{23}{100000000}$.",
    "$400000 \\cdot \\frac{23}{100000000} = \\frac{23}{250}$.",
    "$\\frac{23}{250} = 0{,}092$."
   ]
  },
  {
   "id": "16.fipi.194682",
   "fipi": "194682",
   "group": "powers--2b04a60e2c",
   "answer": "30,24",
   "text": "<p>Найдите значение выражения  $3 \\cdot {10}^{1} + 4 \\cdot {10}^{- 2} + 2 \\cdot {10}^{- 1}$.</p>",
   "steps": [
    "$10^{1} = 10$.",
    "$3 \\cdot 10 = 30$.",
    "$4 \\cdot \\frac{1}{100} = \\frac{1}{25}$.",
    "$30 + \\frac{1}{25} = \\frac{751}{25}$.",
    "$2 \\cdot \\frac{1}{10} = \\frac{1}{5}$.",
    "$\\frac{751}{25} + \\frac{1}{5} = \\frac{756}{25}$.",
    "$\\frac{756}{25} = 30{,}24$."
   ]
  },
  {
   "id": "16.fipi.1A6637",
   "fipi": "1A6637",
   "group": "powers--e0e5f1fdaa",
   "answer": "10090",
   "text": "<p>Найдите значение выражения  ${(-10)}^{4} + {(-10)}^{2} + {(-10)}^{1}$.</p>",
   "steps": [
    "$\\left(-10\\right)^{4} = 10000$.",
    "$\\left(-10\\right)^{2} = 100$.",
    "$10000 + 100 = 10100$.",
    "$\\left(-10\\right)^{1} = -10$.",
    "$10100 - 10 = 10090$."
   ]
  },
  {
   "id": "16.fipi.1A7F76",
   "fipi": "1A7F76",
   "group": "powers--b1c428cd7c",
   "answer": "300",
   "text": "<p>Найдите значение выражения $\\dfrac{1{,}5 \\cdot {10}^{2}}{5 \\cdot {10}^{-1}}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{3}{2} \\cdot 100 = 150$.",
    "$5 \\cdot \\frac{1}{10} = \\frac{1}{2}$.",
    "$\\frac{1}{\\frac{1}{2}} = 2$.",
    "$150 \\cdot 2 = 300$."
   ]
  },
  {
   "id": "16.fipi.1C2CB9",
   "fipi": "1C2CB9",
   "group": "logs--6e82e0fc45",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{2} (\\log_{3} 9 + 2)$. </p> <p> </p>",
   "steps": [
    "$\\log_{3}\\left(9\\right) = 2$.",
    "$2 + 2 = 4$.",
    "$\\log_{2}\\left(4\\right) = 2$."
   ]
  },
  {
   "id": "16.fipi.1C3FF6",
   "fipi": "1C3FF6",
   "group": "trig--a44f415400",
   "answer": "-150",
   "text": "<p>Найдите значение выражения  $-50\\sqrt{3}\\operatorname{tg} 420^\\circ$.</p>",
   "steps": [
    "$420 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{7 \\cdot \\pi}{3}$.",
    "$\\tan{\\left(\\frac{7 \\cdot \\pi}{3} \\right)} = \\sqrt{3}$.",
    "$- 50 \\cdot \\sqrt{3} \\cdot \\sqrt{3} = -150$."
   ]
  },
  {
   "id": "16.fipi.1C5EAB",
   "fipi": "1C5EAB",
   "group": "roots--421bed994c",
   "answer": "1,5",
   "text": "<p>Найдите значение выражения $\\dfrac{36}{{\\left(2\\sqrt{6}\\right)}^{2}}$.</p>",
   "steps": [
    "$\\left(2 \\cdot \\sqrt{6}\\right)^{2} = 24$.",
    "$36 \\cdot \\frac{1}{24} = \\frac{3}{2}$.",
    "$\\frac{3}{2} = 1{,}5$."
   ]
  },
  {
   "id": "16.fipi.1C616C",
   "fipi": "1C616C",
   "group": "powers--e0e5f1fdaa",
   "answer": "25",
   "text": "<p>Найдите значение выражения $\\dfrac{{({5}^{-4})}^{2}}{{5}^{-10}}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{625}\\right)^{2} = \\frac{1}{390625}$.",
    "$\\frac{1}{\\frac{1}{9765625}} = 9765625$.",
    "$\\frac{1}{390625} \\cdot 9765625 = 25$."
   ]
  },
  {
   "id": "16.fipi.1C6587",
   "fipi": "1C6587",
   "group": "powers--e0e5f1fdaa",
   "answer": "80",
   "text": "<p>Найдите значение выражения ${(0{,}1)}^{3} \\cdot {10}^{4}\\, :{2}^{-3}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{10}\\right)^{3} = \\frac{1}{1000}$.",
    "$10^{4} = 10000$.",
    "$\\frac{1}{1000} \\cdot 10000 = 10$.",
    "$\\frac{1}{\\frac{1}{8}} = 8$.",
    "$10 \\cdot 8 = 80$."
   ]
  },
  {
   "id": "16.fipi.1CA948",
   "fipi": "1CA948",
   "group": "powers--e0e5f1fdaa",
   "answer": "-899",
   "text": "<p>Найдите значение выражения  ${(-10)}^{3} + {(-10)}^{2} + {(-10)}^{0}$.</p>",
   "steps": [
    "$\\left(-10\\right)^{3} = -1000$.",
    "$\\left(-10\\right)^{2} = 100$.",
    "$-1000 + 100 = -900$.",
    "$\\left(-10\\right)^{0} = 1$.",
    "$-900 + 1 = -899$."
   ]
  },
  {
   "id": "16.fipi.1CBCA7",
   "fipi": "1CBCA7",
   "group": "roots--7f99b09cc4",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{7 \\cdot 33}}{\\sqrt{11 \\cdot 21}}$.</p>",
   "steps": [
    "$7 \\cdot 33 = 231$.",
    "$11 \\cdot 21 = 231$.",
    "$\\frac{1}{\\sqrt{231}} = \\frac{\\sqrt{231}}{231}$.",
    "$\\sqrt{231} \\cdot \\frac{\\sqrt{231}}{231} = 1$."
   ]
  },
  {
   "id": "16.fipi.1D1BC3",
   "fipi": "1D1BC3",
   "group": "powers--2b04a60e2c",
   "answer": "4010",
   "text": "<p>Найдите значение выражения $2{,}1 \\cdot {10}^{2} + 3{,}8 \\cdot {10}^{3}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{21}{10} \\cdot 100 = 210$.",
    "$10^{3} = 1000$.",
    "$\\frac{19}{5} \\cdot 1000 = 3800$.",
    "$210 + 3800 = 4010$."
   ]
  },
  {
   "id": "16.fipi.1D47C2",
   "fipi": "1D47C2",
   "group": "roots--7f99b09cc4",
   "answer": "8",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{128}}{\\sqrt{2}}$.</p>",
   "steps": [
    "$\\sqrt{128} = 8 \\cdot \\sqrt{2}$.",
    "$\\frac{1}{\\sqrt{2}} = \\frac{\\sqrt{2}}{2}$.",
    "$8 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{2} = 8$."
   ]
  },
  {
   "id": "16.fipi.1D63D7",
   "fipi": "1D63D7",
   "group": "logs--6e82e0fc45",
   "answer": "3",
   "text": "<p>Найдите значение выражения  $\\log_{7} 9{,}8 + \\log_{7} 35$.</p>",
   "steps": [
    "$\\log_{7}\\left(\\frac{49}{5}\\right) = 2 - \\frac{\\ln\\left(5\\right)}{\\ln\\left(7\\right)}$.",
    "$\\log_{7}\\left(35\\right) = \\frac{\\ln\\left(35\\right)}{\\ln\\left(7\\right)}$.",
    "$\\left(2 - \\frac{\\ln\\left(5\\right)}{\\ln\\left(7\\right)}\\right) + \\frac{\\ln\\left(35\\right)}{\\ln\\left(7\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.1DCF86",
   "fipi": "1DCF86",
   "group": "roots--32eef58dcd",
   "answer": "-4",
   "text": "<p>Найдите значение выражения  $(\\sqrt{14} - 3\\sqrt{2})(\\sqrt{14} + 3\\sqrt{2})$.</p>",
   "steps": [
    "$\\left(\\sqrt{14} - 3 \\cdot \\sqrt{2}\\right) \\cdot \\left(\\sqrt{14} + 3 \\cdot \\sqrt{2}\\right) = -4$."
   ]
  },
  {
   "id": "16.fipi.1E158B",
   "fipi": "1E158B",
   "group": "logs--0f372f3073",
   "answer": "24",
   "text": "<p>Найдите значение выражения ${6}^{{1 + \\log}_{6}4}$.</p>",
   "steps": [
    "$\\log_{6}\\left(4\\right) = \\frac{2 \\cdot \\ln\\left(2\\right)}{\\ln\\left(6\\right)}$.",
    "$1 + \\frac{2 \\cdot \\ln\\left(2\\right)}{\\ln\\left(6\\right)} = \\frac{\\ln\\left(24\\right)}{\\ln\\left(6\\right)}$.",
    "$6^{\\frac{\\ln\\left(24\\right)}{\\ln\\left(6\\right)}} = 24$."
   ]
  },
  {
   "id": "16.fipi.1E7825",
   "fipi": "1E7825",
   "group": "logs--236ba03f89",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{2} 12 - \\log_{2} 3$. </p>",
   "steps": [
    "$\\log_{2}\\left(12\\right) = \\frac{\\ln\\left(12\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(12\\right)}{\\ln\\left(2\\right)} - \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.1EBDFD",
   "fipi": "1EBDFD",
   "group": "logs--0f372f3073",
   "answer": "8",
   "text": "<p>Найдите значение выражения ${6}^{3\\log_{6} 2}$.</p>",
   "steps": [
    "$\\log_{6}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(6\\right)}$.",
    "$3 \\cdot \\frac{\\ln\\left(2\\right)}{\\ln\\left(6\\right)} = \\frac{3 \\cdot \\ln\\left(2\\right)}{\\ln\\left(6\\right)}$.",
    "$6^{\\frac{3 \\cdot \\ln\\left(2\\right)}{\\ln\\left(6\\right)}} = 8$."
   ]
  },
  {
   "id": "16.fipi.1F905D",
   "fipi": "1F905D",
   "group": "logs--236ba03f89",
   "answer": "6",
   "text": "<p>Найдите значение выражения $\\log_{2} 256 - \\log_{2} 4$.</p>",
   "steps": [
    "$\\log_{2}\\left(256\\right) = 8$.",
    "$\\log_{2}\\left(4\\right) = 2$.",
    "$\\left(-1\\right) \\cdot 2 = -2$.",
    "$8 - 2 = 6$."
   ]
  },
  {
   "id": "16.fipi.204CE2",
   "fipi": "204CE2",
   "group": "powers--76d26d1d02",
   "answer": "512",
   "text": "<p>Найдите значение выражения  $\\dfrac{{4}^{10}}{{2}^{11}}$.</p>",
   "steps": [
    "$4^{10} = 1048576$.",
    "$2^{11} = 2048$.",
    "$1048576 \\cdot \\frac{1}{2048} = 512$."
   ]
  },
  {
   "id": "16.fipi.20D512",
   "fipi": "20D512",
   "group": "powers--1180037d58",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\dfrac{{2}^{7}}{{2}^{5} \\cdot 2}$.</p>",
   "steps": [
    "$2^{7} = 128$.",
    "$2^{5} = 32$.",
    "$32 \\cdot 2 = 64$.",
    "$128 \\cdot \\frac{1}{64} = 2$."
   ]
  },
  {
   "id": "16.fipi.2133F2",
   "fipi": "2133F2",
   "group": "logs--6f132def33",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\log_{2} (\\log_{5} 25)$.</p>",
   "steps": [
    "$\\log_{5}\\left(25\\right) = 2$.",
    "$\\log_{2}\\left(2\\right) = 1$."
   ]
  },
  {
   "id": "16.fipi.2141D5",
   "fipi": "2141D5",
   "group": "trig--66a5fc75bd",
   "answer": "0,75",
   "text": "<p>Найдите $\\sin \\alpha$, если $\\cos \\alpha = \\dfrac{\\sqrt{7}}{4}$ и $0^\\circ\\lt\\alpha \\lt90^\\circ$.</p>",
   "steps": [
    "По условию $\\cos\\alpha = \\frac{\\sqrt{7}}{4}$, а угол лежит между $0^\\circ$ и $90^\\circ$.",
    "По основному тождеству $(\\sin\\alpha)^2 = 1 - \\left(\\frac{\\sqrt{7}}{4}\\right)^2 = \\frac{9}{16}$.",
    "С учётом знака в указанном интервале $\\sin\\alpha = 0{,}75$."
   ]
  },
  {
   "id": "16.fipi.21CC92",
   "fipi": "21CC92",
   "group": "logs--6e82e0fc45",
   "answer": "2",
   "text": "<p>Найдите значение выражения  $\\log_{6} 3 + \\log_{6} 12$.</p>\n<p> </p>",
   "steps": [
    "$\\log_{6}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(6\\right)}$.",
    "$\\log_{6}\\left(12\\right) = \\frac{\\ln\\left(12\\right)}{\\ln\\left(6\\right)}$.",
    "$\\frac{\\ln\\left(3\\right)}{\\ln\\left(6\\right)} + \\frac{\\ln\\left(12\\right)}{\\ln\\left(6\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.223F91",
   "fipi": "223F91",
   "group": "powers--2b04a60e2c",
   "answer": "7930",
   "text": "<p>Найдите значение выражения $7 \\cdot {10}^{3} + 9 \\cdot {10}^{2} + 3 \\cdot {10}^{1}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$7 \\cdot 1000 = 7000$.",
    "$10^{2} = 100$.",
    "$9 \\cdot 100 = 900$.",
    "$7000 + 900 = 7900$.",
    "$10^{1} = 10$.",
    "$3 \\cdot 10 = 30$.",
    "$7900 + 30 = 7930$."
   ]
  },
  {
   "id": "16.fipi.22D72D",
   "fipi": "22D72D",
   "group": "logs--0f372f3073",
   "answer": "112",
   "text": "<p>Найдите значение выражения ${2}^{{4 + \\log}_{2}7}$.</p>",
   "steps": [
    "$\\log_{2}\\left(7\\right) = \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)}$.",
    "$4 + \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)} = \\frac{\\ln\\left(112\\right)}{\\ln\\left(2\\right)}$.",
    "$2^{\\frac{\\ln\\left(112\\right)}{\\ln\\left(2\\right)}} = 112$."
   ]
  },
  {
   "id": "16.fipi.231964",
   "fipi": "231964",
   "group": "logs--0f372f3073",
   "answer": "8",
   "text": "<p>Найдите значение выражения  ${4}^{3\\log_{4} 2}$.</p>",
   "steps": [
    "$\\log_{4}\\left(2\\right) = \\frac{1}{2}$.",
    "$3 \\cdot \\frac{1}{2} = \\frac{3}{2}$.",
    "$4^{\\frac{3}{2}} = 8$."
   ]
  },
  {
   "id": "16.fipi.2380AC",
   "fipi": "2380AC",
   "group": "powers--2b04a60e2c",
   "answer": "600000",
   "text": "<p>Найдите значение выражения $(7{,}2 \\cdot {10}^{2}):(1{,}2 \\cdot {10}^{-3})$.</p> <p> </p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{36}{5} \\cdot 100 = 720$.",
    "$\\frac{6}{5} \\cdot \\frac{1}{1000} = \\frac{3}{2500}$.",
    "$\\frac{1}{\\frac{3}{2500}} = \\frac{2500}{3}$.",
    "$720 \\cdot \\frac{2500}{3} = 600000$."
   ]
  },
  {
   "id": "16.fipi.239C61",
   "fipi": "239C61",
   "group": "powers--1180037d58",
   "answer": "16",
   "text": "<p>Найдите значение выражения $\\dfrac{{2}^{- 8} \\cdot {2}^{6}}{{2}^{- 6}}$. </p>",
   "steps": [
    "$2^{6} = 64$.",
    "$\\frac{1}{256} \\cdot 64 = \\frac{1}{4}$.",
    "$\\frac{1}{\\frac{1}{64}} = 64$.",
    "$\\frac{1}{4} \\cdot 64 = 16$."
   ]
  },
  {
   "id": "16.fipi.243E99",
   "fipi": "243E99",
   "group": "logs--0f372f3073",
   "answer": "1,75",
   "text": "<p>Найдите значение выражения ${2}^{\\log_{2} 7 - 2}$. </p>",
   "steps": [
    "$\\log_{2}\\left(7\\right) = \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)} - 2 = -2 + \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)}$.",
    "$2^{-2 + \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)}} = \\frac{7}{4}$.",
    "$\\frac{7}{4} = 1{,}75$."
   ]
  },
  {
   "id": "16.fipi.250EA4",
   "fipi": "250EA4",
   "group": "powers--e0e5f1fdaa",
   "answer": "-100900",
   "text": "<p>Найдите значение выражения  ${(-10)}^{5} + {(-10)}^{3} + {(-10)}^{2}$.</p>",
   "steps": [
    "$\\left(-10\\right)^{5} = -100000$.",
    "$\\left(-10\\right)^{3} = -1000$.",
    "$-100000 - 1000 = -101000$.",
    "$\\left(-10\\right)^{2} = 100$.",
    "$-101000 + 100 = -100900$."
   ]
  },
  {
   "id": "16.fipi.252B1A",
   "fipi": "252B1A",
   "group": "roots--89887c7650",
   "answer": "11",
   "text": "<p>Найдите значение выражения $(\\sqrt{44} - \\sqrt{11}) \\cdot \\sqrt{11}\\,$.</p> <p> </p>",
   "steps": [
    "$\\sqrt{44} = 2 \\cdot \\sqrt{11}$.",
    "$2 \\cdot \\sqrt{11} - \\sqrt{11} = \\sqrt{11}$.",
    "$\\sqrt{11} \\cdot \\sqrt{11} = 11$."
   ]
  },
  {
   "id": "16.fipi.2552BE",
   "fipi": "2552BE",
   "group": "powers--2b04a60e2c",
   "answer": "4780",
   "text": "<p>Найдите значение выражения $4 \\cdot {10}^{3} + 7 \\cdot {10}^{2} + 8 \\cdot {10}^{1}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$4 \\cdot 1000 = 4000$.",
    "$10^{2} = 100$.",
    "$7 \\cdot 100 = 700$.",
    "$4000 + 700 = 4700$.",
    "$10^{1} = 10$.",
    "$8 \\cdot 10 = 80$.",
    "$4700 + 80 = 4780$."
   ]
  },
  {
   "id": "16.fipi.26231B",
   "fipi": "26231B",
   "group": "roots--32eef58dcd",
   "answer": "1",
   "text": "<p>Найдите значение выражения $(\\sqrt{17} + 4)(\\sqrt{17} - 4)$. </p>",
   "steps": [
    "$\\sqrt{17} + 4 = 4 + \\sqrt{17}$.",
    "$\\sqrt{17} - 4 = -4 + \\sqrt{17}$.",
    "$\\left(4 + \\sqrt{17}\\right) \\cdot \\left(-4 + \\sqrt{17}\\right) = 1$."
   ]
  },
  {
   "id": "16.fipi.264E17",
   "fipi": "264E17",
   "group": "logs--236ba03f89",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{5} 125 - \\log_{5} 5$.</p>",
   "steps": [
    "$\\log_{5}\\left(125\\right) = 3$.",
    "$\\log_{5}\\left(5\\right) = 1$.",
    "$\\left(-1\\right) \\cdot 1 = -1$.",
    "$3 - 1 = 2$."
   ]
  },
  {
   "id": "16.fipi.268397",
   "fipi": "268397",
   "group": "powers--2b04a60e2c",
   "answer": "6,3",
   "text": "<p>Найдите значение выражения $(3 \\cdot {10}^{-3}) \\cdot (2{,}1 \\cdot {10}^{3})$.</p>",
   "steps": [
    "$3 \\cdot \\frac{1}{1000} = \\frac{3}{1000}$.",
    "$10^{3} = 1000$.",
    "$\\frac{21}{10} \\cdot 1000 = 2100$.",
    "$\\frac{3}{1000} \\cdot 2100 = \\frac{63}{10}$.",
    "$\\frac{63}{10} = 6{,}3$."
   ]
  },
  {
   "id": "16.fipi.26C510",
   "fipi": "26C510",
   "group": "logs--0f372f3073",
   "answer": "343",
   "text": "<p>Найдите значение выражения  ${2}^{3\\log_{2} 7}$.</p>",
   "steps": [
    "$\\log_{2}\\left(7\\right) = \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)}$.",
    "$3 \\cdot \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)} = \\frac{3 \\cdot \\ln\\left(7\\right)}{\\ln\\left(2\\right)}$.",
    "$2^{\\frac{3 \\cdot \\ln\\left(7\\right)}{\\ln\\left(2\\right)}} = 343$."
   ]
  },
  {
   "id": "16.fipi.27F244",
   "fipi": "27F244",
   "group": "logs--48bbf84651",
   "answer": "8",
   "text": "<p>Найдите значение выражения $\\log_{\\sqrt{3}} ({3}^{4})$. </p>",
   "steps": [
    "$3^{4} = 81$.",
    "$\\log_{\\sqrt{3}}\\left(81\\right) = 8$."
   ]
  },
  {
   "id": "16.fipi.2827EF",
   "fipi": "2827EF",
   "group": "powers--2b04a60e2c",
   "answer": "560,9",
   "text": "<p>Найдите значение выражения  $9 \\cdot {10}^{- 1} + 6 \\cdot {10}^{1} + 5 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$9 \\cdot \\frac{1}{10} = \\frac{9}{10}$.",
    "$10^{1} = 10$.",
    "$6 \\cdot 10 = 60$.",
    "$\\frac{9}{10} + 60 = \\frac{609}{10}$.",
    "$10^{2} = 100$.",
    "$5 \\cdot 100 = 500$.",
    "$\\frac{609}{10} + 500 = \\frac{5609}{10}$.",
    "$\\frac{5609}{10} = 560{,}9$."
   ]
  },
  {
   "id": "16.fipi.287922",
   "fipi": "287922",
   "group": "roots--32eef58dcd",
   "answer": "21",
   "text": "<p>Найдите значение выражения $(\\sqrt{22} - 1)(\\sqrt{22} + 1)$.</p>",
   "steps": [
    "$\\sqrt{22} - 1 = -1 + \\sqrt{22}$.",
    "$\\sqrt{22} + 1 = 1 + \\sqrt{22}$.",
    "$\\left(-1 + \\sqrt{22}\\right) \\cdot \\left(1 + \\sqrt{22}\\right) = 21$."
   ]
  },
  {
   "id": "16.fipi.294C6A",
   "fipi": "294C6A",
   "group": "powers--2b04a60e2c",
   "answer": "0,784",
   "text": "<p>Найдите значение выражения $4 \\cdot {10}^{-3} + 8 \\cdot {10}^{-2} + 7 \\cdot {10}^{-1}$.</p>",
   "steps": [
    "$4 \\cdot \\frac{1}{1000} = \\frac{1}{250}$.",
    "$8 \\cdot \\frac{1}{100} = \\frac{2}{25}$.",
    "$\\frac{1}{250} + \\frac{2}{25} = \\frac{21}{250}$.",
    "$7 \\cdot \\frac{1}{10} = \\frac{7}{10}$.",
    "$\\frac{21}{250} + \\frac{7}{10} = \\frac{98}{125}$.",
    "$\\frac{98}{125} = 0{,}784$."
   ]
  },
  {
   "id": "16.fipi.295010",
   "fipi": "295010",
   "group": "roots--7f99b09cc4",
   "answer": "30",
   "text": "<p>Найдите значение выражения $\\dfrac{5}{3}\\sqrt{6} \\cdot \\sqrt{54}$.</p>",
   "steps": [
    "$5 \\cdot \\frac{1}{3} = \\frac{5}{3}$.",
    "$\\sqrt{54} = 3 \\cdot \\sqrt{6}$.",
    "$\\frac{5 \\cdot \\sqrt{6}}{3} \\cdot 3 \\cdot \\sqrt{6} = 30$."
   ]
  },
  {
   "id": "16.fipi.295513",
   "fipi": "295513",
   "group": "logs--48bbf84651",
   "answer": "2",
   "text": "<p>Найдите значение выражения  $\\log_{\\sqrt{13}} 13$.</p>",
   "steps": [
    "$\\log_{\\sqrt{13}}\\left(13\\right) = 2$."
   ]
  },
  {
   "id": "16.fipi.29C9D8",
   "fipi": "29C9D8",
   "group": "powers--1180037d58",
   "answer": "16",
   "text": "<p>Найдите значение выражения $\\dfrac{{4}^{3}}{{4}^{5} \\cdot {4}^{-4}}$.</p>",
   "steps": [
    "$4^{3} = 64$.",
    "$4^{5} = 1024$.",
    "$1024 \\cdot \\frac{1}{256} = 4$.",
    "$64 \\cdot \\frac{1}{4} = 16$."
   ]
  },
  {
   "id": "16.fipi.29DDFE",
   "fipi": "29DDFE",
   "group": "roots--32eef58dcd",
   "answer": "13",
   "text": "<p>Найдите значение выражения $(\\sqrt{15} - \\sqrt{2})(\\sqrt{15} + \\sqrt{2})\\,$.</p> <p> </p>",
   "steps": [
    "$\\sqrt{15} + \\sqrt{2} = \\sqrt{2} + \\sqrt{15}$.",
    "$\\left(\\sqrt{15} - \\sqrt{2}\\right) \\cdot \\left(\\sqrt{2} + \\sqrt{15}\\right) = 13$."
   ]
  },
  {
   "id": "16.fipi.2A874B",
   "fipi": "2A874B",
   "group": "powers--e0e5f1fdaa",
   "answer": "125",
   "text": "<p>Найдите значение выражения $\\dfrac{{({5}^{- 3})}^{2}}{{5}^{- 9}}$. </p>",
   "steps": [
    "$\\left(\\frac{1}{125}\\right)^{2} = \\frac{1}{15625}$.",
    "$\\frac{1}{\\frac{1}{1953125}} = 1953125$.",
    "$\\frac{1}{15625} \\cdot 1953125 = 125$."
   ]
  },
  {
   "id": "16.fipi.2BC6DD",
   "fipi": "2BC6DD",
   "group": "logs--6e82e0fc45",
   "answer": "3",
   "text": "<p>Найдите значение выражения  $\\log_{7} 4{,}9 + \\log_{7} 70$.</p>",
   "steps": [
    "$\\log_{7}\\left(\\frac{49}{10}\\right) = 2 - \\frac{\\ln\\left(10\\right)}{\\ln\\left(7\\right)}$.",
    "$\\log_{7}\\left(70\\right) = \\frac{\\ln\\left(70\\right)}{\\ln\\left(7\\right)}$.",
    "$\\left(2 - \\frac{\\ln\\left(10\\right)}{\\ln\\left(7\\right)}\\right) + \\frac{\\ln\\left(70\\right)}{\\ln\\left(7\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.2D268A",
   "fipi": "2D268A",
   "group": "logs--6f132def33",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\log_{2} (\\log_{9} 81)$.</p>\n<p> </p>",
   "steps": [
    "$\\log_{9}\\left(81\\right) = 2$.",
    "$\\log_{2}\\left(2\\right) = 1$."
   ]
  },
  {
   "id": "16.fipi.2D4008",
   "fipi": "2D4008",
   "group": "powers--65c501b17c",
   "answer": "63",
   "text": "<p>Найдите значение выражения $\\dfrac{{21}^{6}}{{3}^{4} \\cdot {7}^{5}}$. </p>",
   "steps": [
    "$21^{6} = 85766121$.",
    "$3^{4} = 81$.",
    "$7^{5} = 16807$.",
    "$81 \\cdot 16807 = 1361367$.",
    "$85766121 \\cdot \\frac{1}{1361367} = 63$."
   ]
  },
  {
   "id": "16.fipi.2D4D4C",
   "fipi": "2D4D4C",
   "group": "powers--2b04a60e2c",
   "answer": "0,916",
   "text": "<p>Найдите значение выражения $7{,}6 \\cdot {10}^{-2} + 8{,}4 \\cdot {10}^{-1}$.</p>",
   "steps": [
    "$\\frac{38}{5} \\cdot \\frac{1}{100} = \\frac{19}{250}$.",
    "$\\frac{42}{5} \\cdot \\frac{1}{10} = \\frac{21}{25}$.",
    "$\\frac{19}{250} + \\frac{21}{25} = \\frac{229}{250}$.",
    "$\\frac{229}{250} = 0{,}916$."
   ]
  },
  {
   "id": "16.fipi.2D55C7",
   "fipi": "2D55C7",
   "group": "trig--66a5fc75bd",
   "answer": "0,3",
   "text": "<p>Найдите $\\sin \\alpha \\,$, если $\\cos \\alpha = \\dfrac{\\sqrt{91}}{10}$ и $0^\\circ\\lt\\alpha \\lt90^\\circ$.</p>",
   "steps": [
    "По условию $\\cos\\alpha = \\frac{\\sqrt{91}}{10}$, а угол лежит между $0^\\circ$ и $90^\\circ$.",
    "По основному тождеству $(\\sin\\alpha)^2 = 1 - \\left(\\frac{\\sqrt{91}}{10}\\right)^2 = \\frac{9}{100}$.",
    "С учётом знака в указанном интервале $\\sin\\alpha = 0{,}3$."
   ]
  },
  {
   "id": "16.fipi.2D7AB5",
   "fipi": "2D7AB5",
   "group": "powers--76d26d1d02",
   "answer": "16",
   "text": "<p>Найдите значение выражения $\\dfrac{{4}^{7}}{{2}^{7}}:{2}^{3}$.</p>",
   "steps": [
    "$4^{7} = 16384$.",
    "$2^{7} = 128$.",
    "$16384 \\cdot \\frac{1}{128} = 128$.",
    "$2^{3} = 8$.",
    "$128 \\cdot \\frac{1}{8} = 16$."
   ]
  },
  {
   "id": "16.fipi.2E8841",
   "fipi": "2E8841",
   "group": "roots--32eef58dcd",
   "answer": "-7",
   "text": "<p>Найдите значение выражения  $(\\sqrt{5} - 2\\sqrt{3})(\\sqrt{5} + 2\\sqrt{3})$.</p>",
   "steps": [
    "$\\left(\\sqrt{5} - 2 \\cdot \\sqrt{3}\\right) \\cdot \\left(\\sqrt{5} + 2 \\cdot \\sqrt{3}\\right) = -7$."
   ]
  },
  {
   "id": "16.fipi.2EB777",
   "fipi": "2EB777",
   "group": "powers--76d26d1d02",
   "answer": "256",
   "text": "<p>Найдите значение выражения  $\\dfrac{{4}^{13}}{{64}^{3}}$.</p>",
   "steps": [
    "$4^{13} = 67108864$.",
    "$64^{3} = 262144$.",
    "$67108864 \\cdot \\frac{1}{262144} = 256$."
   ]
  },
  {
   "id": "16.fipi.2EC44C",
   "fipi": "2EC44C",
   "group": "trig--66a5fc75bd",
   "answer": "9",
   "text": "<p>Найдите значение выражения $6\\sqrt{3}\\sin 420^\\circ$. </p>",
   "steps": [
    "$420 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{7 \\cdot \\pi}{3}$.",
    "$\\sin{\\left(\\frac{7 \\cdot \\pi}{3} \\right)} = \\frac{\\sqrt{3}}{2}$.",
    "$6 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{2} = 9$."
   ]
  },
  {
   "id": "16.fipi.2F4985",
   "fipi": "2F4985",
   "group": "roots--421bed994c",
   "answer": "0,4",
   "text": "<p>Найдите значение выражения $\\dfrac{18}{{(3\\sqrt{5})}^{2}}\\,$. </p>",
   "steps": [
    "$\\left(3 \\cdot \\sqrt{5}\\right)^{2} = 45$.",
    "$18 \\cdot \\frac{1}{45} = \\frac{2}{5}$.",
    "$\\frac{2}{5} = 0{,}4$."
   ]
  },
  {
   "id": "16.fipi.30A33A",
   "fipi": "30A33A",
   "group": "roots--5c6aaa595c",
   "answer": "8",
   "text": "<p>Найдите значение выражения $\\sqrt{20} \\cdot \\sqrt{3{,}2}\\,$.</p>",
   "steps": [
    "$\\sqrt{20} = 2 \\cdot \\sqrt{5}$.",
    "$\\sqrt{\\frac{16}{5}} = \\frac{4 \\cdot \\sqrt{5}}{5}$.",
    "$2 \\cdot \\sqrt{5} \\cdot \\frac{4 \\cdot \\sqrt{5}}{5} = 8$."
   ]
  },
  {
   "id": "16.fipi.317E63",
   "fipi": "317E63",
   "group": "powers--b1c428cd7c",
   "answer": "4000",
   "text": "<p>Найдите значение выражения $\\dfrac{1{,}6 \\cdot {10}^{2}}{4 \\cdot {10}^{-2}}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{8}{5} \\cdot 100 = 160$.",
    "$4 \\cdot \\frac{1}{100} = \\frac{1}{25}$.",
    "$\\frac{1}{\\frac{1}{25}} = 25$.",
    "$160 \\cdot 25 = 4000$."
   ]
  },
  {
   "id": "16.fipi.334773",
   "fipi": "334773",
   "group": "powers--76d26d1d02",
   "answer": "8",
   "text": "<p>Найдите значение выражения $\\dfrac{{8}^{13}}{{64}^{6}}$.</p>",
   "steps": [
    "$8^{13} = 549755813888$.",
    "$64^{6} = 68719476736$.",
    "$549755813888 \\cdot \\frac{1}{68719476736} = 8$."
   ]
  },
  {
   "id": "16.fipi.33D79B",
   "fipi": "33D79B",
   "group": "powers--2b04a60e2c",
   "answer": "90,23",
   "text": "<p>Найдите значение выражения  $3 \\cdot {10}^{- 2} + 9 \\cdot {10}^{1} + 2 \\cdot {10}^{- 1}$.</p>",
   "steps": [
    "$3 \\cdot \\frac{1}{100} = \\frac{3}{100}$.",
    "$10^{1} = 10$.",
    "$9 \\cdot 10 = 90$.",
    "$\\frac{3}{100} + 90 = \\frac{9003}{100}$.",
    "$2 \\cdot \\frac{1}{10} = \\frac{1}{5}$.",
    "$\\frac{9003}{100} + \\frac{1}{5} = \\frac{9023}{100}$.",
    "$\\frac{9023}{100} = 90{,}23$."
   ]
  },
  {
   "id": "16.fipi.3404ED",
   "fipi": "3404ED",
   "group": "roots--89887c7650",
   "answer": "4",
   "text": "<p>Найдите значение выражения $(\\sqrt{18} - \\sqrt{2}) \\cdot \\sqrt{2}$.</p>",
   "steps": [
    "$\\sqrt{18} = 3 \\cdot \\sqrt{2}$.",
    "$3 \\cdot \\sqrt{2} - \\sqrt{2} = 2 \\cdot \\sqrt{2}$.",
    "$2 \\cdot \\sqrt{2} \\cdot \\sqrt{2} = 4$."
   ]
  },
  {
   "id": "16.fipi.348269",
   "fipi": "348269",
   "group": "powers--76d26d1d02",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\dfrac{{4}^{3}}{{2}^{5}}$.</p>",
   "steps": [
    "$4^{3} = 64$.",
    "$2^{5} = 32$.",
    "$64 \\cdot \\frac{1}{32} = 2$."
   ]
  },
  {
   "id": "16.fipi.34A375",
   "fipi": "34A375",
   "group": "powers--2b04a60e2c",
   "answer": "40000",
   "text": "<p>Найдите значение выражения $(5{,}2 \\cdot {10}^{2}):(1{,}3 \\cdot {10}^{-2})$.</p> <p> </p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{26}{5} \\cdot 100 = 520$.",
    "$\\frac{13}{10} \\cdot \\frac{1}{100} = \\frac{13}{1000}$.",
    "$\\frac{1}{\\frac{13}{1000}} = \\frac{1000}{13}$.",
    "$520 \\cdot \\frac{1000}{13} = 40000$."
   ]
  },
  {
   "id": "16.fipi.34A64F",
   "fipi": "34A64F",
   "group": "roots--32eef58dcd",
   "answer": "10",
   "text": "<p>Найдите значение выражения $(\\sqrt{15} - \\sqrt{5})(\\sqrt{15} + \\sqrt{5})$.</p>",
   "steps": [
    "$\\sqrt{15} + \\sqrt{5} = \\sqrt{5} + \\sqrt{15}$.",
    "$\\left(\\sqrt{15} - \\sqrt{5}\\right) \\cdot \\left(\\sqrt{5} + \\sqrt{15}\\right) = 10$."
   ]
  },
  {
   "id": "16.fipi.34C48D",
   "fipi": "34C48D",
   "group": "powers--1180037d58",
   "answer": "36",
   "text": "<p>Найдите значение выражения $\\dfrac{{6}^{-3} \\cdot {6}^{7}}{{6}^{2}}$. </p>",
   "steps": [
    "$6^{7} = 279936$.",
    "$\\frac{1}{216} \\cdot 279936 = 1296$.",
    "$6^{2} = 36$.",
    "$1296 \\cdot \\frac{1}{36} = 36$."
   ]
  },
  {
   "id": "16.fipi.34EA74",
   "fipi": "34EA74",
   "group": "powers--1180037d58",
   "answer": "8",
   "text": "<p>Найдите значение выражения  $\\dfrac{{2}^{6}}{{2}^{4} \\cdot {2}^{-1}}$. </p>",
   "steps": [
    "$2^{6} = 64$.",
    "$2^{4} = 16$.",
    "$16 \\cdot \\frac{1}{2} = 8$.",
    "$64 \\cdot \\frac{1}{8} = 8$."
   ]
  },
  {
   "id": "16.fipi.3516D2",
   "fipi": "3516D2",
   "group": "roots--32eef58dcd",
   "answer": "4",
   "text": "<p>Найдите значение выражения $(2\\sqrt{10} - 6)(2\\sqrt{10} + 6)$. </p>",
   "steps": [
    "$2 \\cdot \\sqrt{10} - 6 = -6 + 2 \\cdot \\sqrt{10}$.",
    "$2 \\cdot \\sqrt{10} + 6 = 6 + 2 \\cdot \\sqrt{10}$.",
    "$\\left(-6 + 2 \\cdot \\sqrt{10}\\right) \\cdot \\left(6 + 2 \\cdot \\sqrt{10}\\right) = 4$."
   ]
  },
  {
   "id": "16.fipi.355137",
   "fipi": "355137",
   "group": "logs--236ba03f89",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\log_{2} 224 - \\log_{2} 7$. </p>",
   "steps": [
    "$\\log_{2}\\left(224\\right) = \\frac{\\ln\\left(224\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(7\\right) = \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(224\\right)}{\\ln\\left(2\\right)} - \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)} = 5$."
   ]
  },
  {
   "id": "16.fipi.356588",
   "fipi": "356588",
   "group": "powers--2b04a60e2c",
   "answer": "0,091",
   "text": "<p>Найдите значение выражения $(7 \\cdot {10}^{5}) \\cdot (1{,}3 \\cdot {10}^{-7})$.</p>",
   "steps": [
    "$10^{5} = 100000$.",
    "$7 \\cdot 100000 = 700000$.",
    "$\\frac{13}{10} \\cdot \\frac{1}{10000000} = \\frac{13}{100000000}$.",
    "$700000 \\cdot \\frac{13}{100000000} = \\frac{91}{1000}$.",
    "$\\frac{91}{1000} = 0{,}091$."
   ]
  },
  {
   "id": "16.fipi.35B804",
   "fipi": "35B804",
   "group": "powers--65c501b17c",
   "answer": "20",
   "text": "<p>Найдите значение выражения $\\dfrac{{2}^{7} \\cdot {5}^{6}}{{10}^{5}}$.</p>",
   "steps": [
    "$2^{7} = 128$.",
    "$5^{6} = 15625$.",
    "$128 \\cdot 15625 = 2000000$.",
    "$10^{5} = 100000$.",
    "$2000000 \\cdot \\frac{1}{100000} = 20$."
   ]
  },
  {
   "id": "16.fipi.36F589",
   "fipi": "36F589",
   "group": "logs--236ba03f89",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{3} 54 - \\log_{3} 2$.</p>",
   "steps": [
    "$\\log_{3}\\left(54\\right) = \\frac{\\ln\\left(54\\right)}{\\ln\\left(3\\right)}$.",
    "$\\log_{3}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(3\\right)}$.",
    "$\\frac{\\ln\\left(54\\right)}{\\ln\\left(3\\right)} - \\frac{\\ln\\left(2\\right)}{\\ln\\left(3\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.3713AC",
   "fipi": "3713AC",
   "group": "roots--5c6aaa595c",
   "answer": "33",
   "text": "<p>Найдите значение выражения  $\\sqrt{99} \\cdot \\sqrt{11}$.</p>\n<p> </p>",
   "steps": [
    "$\\sqrt{99} = 3 \\cdot \\sqrt{11}$.",
    "$3 \\cdot \\sqrt{11} \\cdot \\sqrt{11} = 33$."
   ]
  },
  {
   "id": "16.fipi.37D9B1",
   "fipi": "37D9B1",
   "group": "roots--421bed994c",
   "answer": "12",
   "text": "<p>Найдите значение выражения $\\sqrt{{4}^{2} \\cdot {3}^{2}}$. </p> <p> </p>",
   "steps": [
    "$4^{2} = 16$.",
    "$3^{2} = 9$.",
    "$16 \\cdot 9 = 144$.",
    "$\\sqrt{144} = 12$."
   ]
  },
  {
   "id": "16.fipi.37F026",
   "fipi": "37F026",
   "group": "powers--2b04a60e2c",
   "answer": "9350",
   "text": "<p>Найдите значение выражения $8{,}8 \\cdot {10}^{3} + 5{,}5 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{44}{5} \\cdot 1000 = 8800$.",
    "$10^{2} = 100$.",
    "$\\frac{11}{2} \\cdot 100 = 550$.",
    "$8800 + 550 = 9350$."
   ]
  },
  {
   "id": "16.fipi.39AF58",
   "fipi": "39AF58",
   "group": "roots--421bed994c",
   "answer": "15",
   "text": "<p>Найдите значение выражения $\\sqrt{{5}^{2} \\cdot {3}^{2}}$.</p> <p> </p>",
   "steps": [
    "$5^{2} = 25$.",
    "$3^{2} = 9$.",
    "$25 \\cdot 9 = 225$.",
    "$\\sqrt{225} = 15$."
   ]
  },
  {
   "id": "16.fipi.3C2B34",
   "fipi": "3C2B34",
   "group": "logs--6e82e0fc45",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\log_{20} 2 + \\log_{20} 10$. </p> <p> </p>",
   "steps": [
    "$\\log_{20}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(20\\right)}$.",
    "$\\log_{20}\\left(10\\right) = \\frac{\\ln\\left(10\\right)}{\\ln\\left(20\\right)}$.",
    "$\\frac{\\ln\\left(2\\right)}{\\ln\\left(20\\right)} + \\frac{\\ln\\left(10\\right)}{\\ln\\left(20\\right)} = 1$."
   ]
  },
  {
   "id": "16.fipi.3C42BD",
   "fipi": "3C42BD",
   "group": "powers--65c501b17c",
   "answer": "9",
   "text": "<p>Найдите значение выражения $\\dfrac{{6}^{24} \\cdot {4}^{21}}{{24}^{22}}$.</p>",
   "steps": [
    "$6^{24} = 4738381338321616896$.",
    "$4^{21} = 4398046511104$.",
    "$4738381338321616896 \\cdot 4398046511104 = 20839621513285689444516898013184$.",
    "$24^{22} = 2315513501476187716057433112576$.",
    "$20839621513285689444516898013184 \\cdot \\frac{1}{2315513501476187716057433112576} = 9$."
   ]
  },
  {
   "id": "16.fipi.3CD8D7",
   "fipi": "3CD8D7",
   "group": "logs--6e82e0fc45",
   "answer": "2",
   "text": "<p>Найдите значение выражения  $\\log_{5} 0{,}2 + \\log_{5} 125$.</p>",
   "steps": [
    "$\\log_{5}\\left(\\frac{1}{5}\\right) = -1$.",
    "$\\log_{5}\\left(125\\right) = 3$.",
    "$-1 + 3 = 2$."
   ]
  },
  {
   "id": "16.fipi.3D42FB",
   "fipi": "3D42FB",
   "group": "powers--2b04a60e2c",
   "answer": "8010",
   "text": "<p>Найдите значение выражения $7{,}8 \\cdot {10}^{3} + 2{,}1 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{39}{5} \\cdot 1000 = 7800$.",
    "$10^{2} = 100$.",
    "$\\frac{21}{10} \\cdot 100 = 210$.",
    "$7800 + 210 = 8010$."
   ]
  },
  {
   "id": "16.fipi.3D7148",
   "fipi": "3D7148",
   "group": "powers--3c064396fa",
   "answer": "88",
   "text": "<p>Найдите значение выражения $4 \\cdot {2}^{4} + 3 \\cdot {2}^{3}$.</p>",
   "steps": [
    "$2^{4} = 16$.",
    "$4 \\cdot 16 = 64$.",
    "$2^{3} = 8$.",
    "$3 \\cdot 8 = 24$.",
    "$64 + 24 = 88$."
   ]
  },
  {
   "id": "16.fipi.3D7F7C",
   "fipi": "3D7F7C",
   "group": "roots--7f99b09cc4",
   "answer": "15",
   "text": "<p>Найдите значение выражения $\\dfrac{3}{2}\\sqrt{20} \\cdot \\sqrt{5}$. </p>",
   "steps": [
    "$3 \\cdot \\frac{1}{2} = \\frac{3}{2}$.",
    "$\\sqrt{20} = 2 \\cdot \\sqrt{5}$.",
    "$\\frac{3 \\cdot 2 \\cdot \\sqrt{5}}{2} = 3 \\cdot \\sqrt{5}$.",
    "$3 \\cdot \\sqrt{5} \\cdot \\sqrt{5} = 15$."
   ]
  },
  {
   "id": "16.fipi.3DEA73",
   "fipi": "3DEA73",
   "group": "powers--e0e5f1fdaa",
   "answer": "9001",
   "text": "<p>Найдите значение выражения  ${(-10)}^{4} + {(-10)}^{3} + {(-10)}^{0}$.</p>",
   "steps": [
    "$\\left(-10\\right)^{4} = 10000$.",
    "$\\left(-10\\right)^{3} = -1000$.",
    "$10000 - 1000 = 9000$.",
    "$\\left(-10\\right)^{0} = 1$.",
    "$9000 + 1 = 9001$."
   ]
  },
  {
   "id": "16.fipi.3E5613",
   "fipi": "3E5613",
   "group": "powers--65c501b17c",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\dfrac{{9}^{10} \\cdot {3}^{2}}{{27}^{7}}$.</p>",
   "steps": [
    "$9^{10} = 3486784401$.",
    "$3^{2} = 9$.",
    "$3486784401 \\cdot 9 = 31381059609$.",
    "$27^{7} = 10460353203$.",
    "$31381059609 \\cdot \\frac{1}{10460353203} = 3$."
   ]
  },
  {
   "id": "16.fipi.3E6822",
   "fipi": "3E6822",
   "group": "roots--5c6aaa595c",
   "answer": "9",
   "text": "<p>Найдите значение выражения  $\\sqrt{54} \\cdot \\sqrt{1{,}5}$.</p>",
   "steps": [
    "$\\sqrt{54} = 3 \\cdot \\sqrt{6}$.",
    "$\\sqrt{\\frac{3}{2}} = \\frac{\\sqrt{6}}{2}$.",
    "$3 \\cdot \\sqrt{6} \\cdot \\frac{\\sqrt{6}}{2} = 9$."
   ]
  },
  {
   "id": "16.fipi.3F2A9B",
   "fipi": "3F2A9B",
   "group": "trig--c52439c0c7",
   "answer": "0,75",
   "text": "<p>Найдите $\\cos \\alpha$, если $\\sin \\alpha = -\\dfrac{\\sqrt{7}}{4}$ и $270^\\circ\\lt\\alpha \\lt360^\\circ$.</p>",
   "steps": [
    "По условию $\\sin\\alpha = - \\frac{\\sqrt{7}}{4}$, а угол лежит между $270^\\circ$ и $360^\\circ$.",
    "По основному тождеству $(\\cos\\alpha)^2 = 1 - \\left(- \\frac{\\sqrt{7}}{4}\\right)^2 = \\frac{9}{16}$.",
    "С учётом знака в указанном интервале $\\cos\\alpha = 0{,}75$."
   ]
  },
  {
   "id": "16.fipi.3F9420",
   "fipi": "3F9420",
   "group": "powers--1180037d58",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\dfrac{{3}^{5}}{{3}^{3} \\cdot 3}$.</p>",
   "steps": [
    "$3^{5} = 243$.",
    "$3^{3} = 27$.",
    "$27 \\cdot 3 = 81$.",
    "$243 \\cdot \\frac{1}{81} = 3$."
   ]
  },
  {
   "id": "16.fipi.3FBDB2",
   "fipi": "3FBDB2",
   "group": "logs--0f372f3073",
   "answer": "96",
   "text": "<p>Найдите значение выражения ${2}^{{5 + \\log}_{2}3}$.</p>",
   "steps": [
    "$\\log_{2}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)}$.",
    "$5 + \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)} = \\frac{\\ln\\left(96\\right)}{\\ln\\left(2\\right)}$.",
    "$2^{\\frac{\\ln\\left(96\\right)}{\\ln\\left(2\\right)}} = 96$."
   ]
  },
  {
   "id": "16.fipi.4054F9",
   "fipi": "4054F9",
   "group": "powers--1180037d58",
   "answer": "16",
   "text": "<p>Найдите значение выражения $\\dfrac{{4}^{4}}{{4}^{5} \\cdot {4}^{-3}}$.</p>",
   "steps": [
    "$4^{4} = 256$.",
    "$4^{5} = 1024$.",
    "$1024 \\cdot \\frac{1}{64} = 16$.",
    "$256 \\cdot \\frac{1}{16} = 16$."
   ]
  },
  {
   "id": "16.fipi.40E3F1",
   "fipi": "40E3F1",
   "group": "powers--2b04a60e2c",
   "answer": "9450",
   "text": "<p>Найдите значение выражения $8{,}7 \\cdot {10}^{3} + 7{,}5 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{87}{10} \\cdot 1000 = 8700$.",
    "$10^{2} = 100$.",
    "$\\frac{15}{2} \\cdot 100 = 750$.",
    "$8700 + 750 = 9450$."
   ]
  },
  {
   "id": "16.fipi.411A27",
   "fipi": "411A27",
   "group": "powers--2b04a60e2c",
   "answer": "330",
   "text": "<p>Найдите значение выражения $45 \\cdot 10 - 1{,}2 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$45 \\cdot 10 = 450$.",
    "$10^{2} = 100$.",
    "$\\left(- \\frac{6}{5}\\right) \\cdot 100 = -120$.",
    "$450 - 120 = 330$."
   ]
  },
  {
   "id": "16.fipi.412919",
   "fipi": "412919",
   "group": "roots--32eef58dcd",
   "answer": "-1",
   "text": "<p>Найдите значение выражения  $(\\sqrt{17} - 3\\sqrt{2})(\\sqrt{17} + 3\\sqrt{2})$.</p>",
   "steps": [
    "$\\left(\\sqrt{17} - 3 \\cdot \\sqrt{2}\\right) \\cdot \\left(\\sqrt{17} + 3 \\cdot \\sqrt{2}\\right) = -1$."
   ]
  },
  {
   "id": "16.fipi.41C882",
   "fipi": "41C882",
   "group": "powers--1180037d58",
   "answer": "256",
   "text": "<p>Найдите значение выражения  $\\dfrac{{2}^{- 6} \\cdot {2}^{6}}{{2}^{- 8}}$.</p>",
   "steps": [
    "$2^{6} = 64$.",
    "$\\frac{1}{64} \\cdot 64 = 1$.",
    "$\\frac{1}{\\frac{1}{256}} = 256$.",
    "$1 \\cdot 256 = 256$."
   ]
  },
  {
   "id": "16.fipi.41E3F5",
   "fipi": "41E3F5",
   "group": "roots--7f99b09cc4",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{175}}{\\sqrt{7}}$.</p>",
   "steps": [
    "$\\sqrt{175} = 5 \\cdot \\sqrt{7}$.",
    "$\\frac{1}{\\sqrt{7}} = \\frac{\\sqrt{7}}{7}$.",
    "$5 \\cdot \\sqrt{7} \\cdot \\frac{\\sqrt{7}}{7} = 5$."
   ]
  },
  {
   "id": "16.fipi.420E00",
   "fipi": "420E00",
   "group": "powers--0e66b49d04",
   "answer": "56",
   "text": "<p>Найдите значение выражения <sub><img src=\"ege-base-fipi-img/420E00_1.gif\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></sub> </p>",
   "steps": [
    "2^(log₂7 + 3) = 7·8"
   ]
  },
  {
   "id": "16.fipi.4253D8",
   "fipi": "4253D8",
   "group": "powers--b1c428cd7c",
   "answer": "0,0002",
   "text": "<p>Найдите значение выражения $\\dfrac{0{,}8 \\cdot {10}^{-1}}{4 \\cdot {10}^{2}}$.</p>",
   "steps": [
    "$\\frac{4}{5} \\cdot \\frac{1}{10} = \\frac{2}{25}$.",
    "$10^{2} = 100$.",
    "$4 \\cdot 100 = 400$.",
    "$\\frac{2}{25} \\cdot \\frac{1}{400} = \\frac{1}{5000}$.",
    "$\\frac{1}{5000} = 0{,}0002$."
   ]
  },
  {
   "id": "16.fipi.42BCA0",
   "fipi": "42BCA0",
   "group": "roots--7f99b09cc4",
   "answer": "25",
   "text": "<p>Найдите значение выражения $\\dfrac{5}{3}\\sqrt{75} \\cdot \\sqrt{3}$.</p>",
   "steps": [
    "$5 \\cdot \\frac{1}{3} = \\frac{5}{3}$.",
    "$\\sqrt{75} = 5 \\cdot \\sqrt{3}$.",
    "$\\frac{5 \\cdot 5 \\cdot \\sqrt{3}}{3} = \\frac{25 \\cdot \\sqrt{3}}{3}$.",
    "$\\frac{25 \\cdot \\sqrt{3}}{3} \\cdot \\sqrt{3} = 25$."
   ]
  },
  {
   "id": "16.fipi.42C4B6",
   "fipi": "42C4B6",
   "group": "powers--1180037d58",
   "answer": "49",
   "text": "<p>Найдите значение выражения $\\dfrac{{7}^{9}}{{7}^{10} \\cdot {7}^{-3}}\\,$.</p>",
   "steps": [
    "$7^{9} = 40353607$.",
    "$7^{10} = 282475249$.",
    "$282475249 \\cdot \\frac{1}{343} = 823543$.",
    "$40353607 \\cdot \\frac{1}{823543} = 49$."
   ]
  },
  {
   "id": "16.fipi.42E434",
   "fipi": "42E434",
   "group": "roots--32eef58dcd",
   "answer": "-2",
   "text": "<p>Найдите значение выражения  $(\\sqrt{10} - 2\\sqrt{3})(\\sqrt{10} + 2\\sqrt{3})$.</p>",
   "steps": [
    "$\\left(\\sqrt{10} - 2 \\cdot \\sqrt{3}\\right) \\cdot \\left(\\sqrt{10} + 2 \\cdot \\sqrt{3}\\right) = -2$."
   ]
  },
  {
   "id": "16.fipi.431CD3",
   "fipi": "431CD3",
   "group": "trig--a44f415400",
   "answer": "9",
   "text": "<p>Найдите значение выражения  $3\\sqrt{3}\\operatorname{tg} 1140^\\circ$.</p>",
   "steps": [
    "$1140 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{19 \\cdot \\pi}{3}$.",
    "$\\tan{\\left(\\frac{19 \\cdot \\pi}{3} \\right)} = \\sqrt{3}$.",
    "$3 \\cdot \\sqrt{3} \\cdot \\sqrt{3} = 9$."
   ]
  },
  {
   "id": "16.fipi.43E57B",
   "fipi": "43E57B",
   "group": "powers--65c501b17c",
   "answer": "128",
   "text": "<p>Найдите значение выражения $\\dfrac{{8}^{8} \\cdot {4}^{9}}{{32}^{7}}$.</p>",
   "steps": [
    "$8^{8} = 16777216$.",
    "$4^{9} = 262144$.",
    "$16777216 \\cdot 262144 = 4398046511104$.",
    "$32^{7} = 34359738368$.",
    "$4398046511104 \\cdot \\frac{1}{34359738368} = 128$."
   ]
  },
  {
   "id": "16.fipi.442D2B",
   "fipi": "442D2B",
   "group": "powers--2b04a60e2c",
   "answer": "9000",
   "text": "<p>Найдите значение выражения $(6 \\cdot {10}^{-1}) \\cdot (1{,}5 \\cdot {10}^{4})$.</p>",
   "steps": [
    "$6 \\cdot \\frac{1}{10} = \\frac{3}{5}$.",
    "$10^{4} = 10000$.",
    "$\\frac{3}{2} \\cdot 10000 = 15000$.",
    "$\\frac{3}{5} \\cdot 15000 = 9000$."
   ]
  },
  {
   "id": "16.fipi.44D459",
   "fipi": "44D459",
   "group": "roots--421bed994c",
   "answer": "24",
   "text": "<p>Найдите значение выражения $\\sqrt{{2}^{6} \\cdot {3}^{2}}$.</p> <p> </p>",
   "steps": [
    "$2^{6} = 64$.",
    "$3^{2} = 9$.",
    "$64 \\cdot 9 = 576$.",
    "$\\sqrt{576} = 24$."
   ]
  },
  {
   "id": "16.fipi.450730",
   "fipi": "450730",
   "group": "logs--0f372f3073",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\dfrac{\\log_{7} ({11}^{8})}{2\\log_{7} 11}$. </p>",
   "steps": [
    "$11^{8} = 214358881$.",
    "$\\log_{7}\\left(214358881\\right) = \\frac{8 \\cdot \\ln\\left(11\\right)}{\\ln\\left(7\\right)}$.",
    "$\\log_{7}\\left(11\\right) = \\frac{\\ln\\left(11\\right)}{\\ln\\left(7\\right)}$.",
    "$2 \\cdot \\frac{\\ln\\left(11\\right)}{\\ln\\left(7\\right)} = \\frac{2 \\cdot \\ln\\left(11\\right)}{\\ln\\left(7\\right)}$.",
    "$\\frac{1}{2 \\cdot \\frac{1}{\\ln\\left(7\\right)} \\cdot \\ln\\left(11\\right)} = \\frac{\\ln\\left(7\\right)}{2 \\cdot \\ln\\left(11\\right)}$.",
    "$\\frac{8 \\cdot \\ln\\left(11\\right)}{\\ln\\left(7\\right)} \\cdot \\frac{\\ln\\left(7\\right)}{2 \\cdot \\ln\\left(11\\right)} = 4$."
   ]
  },
  {
   "id": "16.fipi.46393C",
   "fipi": "46393C",
   "group": "powers--e0e5f1fdaa",
   "answer": "100",
   "text": "<p>Найдите значение выражения $\\dfrac{{(0{,}1)}^{2}}{{10}^{-2}} \\cdot {10}^{2}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{10}\\right)^{2} = \\frac{1}{100}$.",
    "$\\frac{1}{\\frac{1}{100}} = 100$.",
    "$\\frac{1}{100} \\cdot 100 = 1$.",
    "$10^{2} = 100$.",
    "$1 \\cdot 100 = 100$."
   ]
  },
  {
   "id": "16.fipi.465DA6",
   "fipi": "465DA6",
   "group": "logs--236ba03f89",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{7} 588 - \\log_{7} 12$. </p>",
   "steps": [
    "$\\log_{7}\\left(588\\right) = \\frac{\\ln\\left(588\\right)}{\\ln\\left(7\\right)}$.",
    "$\\log_{7}\\left(12\\right) = \\frac{\\ln\\left(12\\right)}{\\ln\\left(7\\right)}$.",
    "$\\frac{\\ln\\left(588\\right)}{\\ln\\left(7\\right)} - \\frac{\\ln\\left(12\\right)}{\\ln\\left(7\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.466FDC",
   "fipi": "466FDC",
   "group": "roots--421bed994c",
   "answer": "8",
   "text": "<p>Найдите значение выражения $\\dfrac{{(8\\sqrt{2})}^{2}}{16}$.</p>",
   "steps": [
    "$\\left(8 \\cdot \\sqrt{2}\\right)^{2} = 128$.",
    "$128 \\cdot \\frac{1}{16} = 8$."
   ]
  },
  {
   "id": "16.fipi.4683E6",
   "fipi": "4683E6",
   "group": "roots--32eef58dcd",
   "answer": "43",
   "text": "<p>Найдите значение выражения $(2\\sqrt{11} - 1)(2\\sqrt{11} + 1)\\,$.</p>",
   "steps": [
    "$2 \\cdot \\sqrt{11} - 1 = -1 + 2 \\cdot \\sqrt{11}$.",
    "$2 \\cdot \\sqrt{11} + 1 = 1 + 2 \\cdot \\sqrt{11}$.",
    "$\\left(-1 + 2 \\cdot \\sqrt{11}\\right) \\cdot \\left(1 + 2 \\cdot \\sqrt{11}\\right) = 43$."
   ]
  },
  {
   "id": "16.fipi.46F0CE",
   "fipi": "46F0CE",
   "group": "logs--0f372f3073",
   "answer": "432",
   "text": "<p>Найдите значение выражения ${6}^{{3 + \\log}_{6}2}$.</p>",
   "steps": [
    "$\\log_{6}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(6\\right)}$.",
    "$3 + \\frac{\\ln\\left(2\\right)}{\\ln\\left(6\\right)} = \\frac{\\ln\\left(432\\right)}{\\ln\\left(6\\right)}$.",
    "$6^{\\frac{\\ln\\left(432\\right)}{\\ln\\left(6\\right)}} = 432$."
   ]
  },
  {
   "id": "16.fipi.47DD86",
   "fipi": "47DD86",
   "group": "logs--236ba03f89",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\log_{3} (\\log_{2} 16 - 1)$. </p> <p> </p>",
   "steps": [
    "$\\log_{2}\\left(16\\right) = 4$.",
    "$4 - 1 = 3$.",
    "$\\log_{3}\\left(3\\right) = 1$."
   ]
  },
  {
   "id": "16.fipi.482D11",
   "fipi": "482D11",
   "group": "roots--5c6aaa595c",
   "answer": "7",
   "text": "<p>Найдите значение выражения  $\\sqrt{3{,}5} \\cdot \\sqrt{14}$.</p>",
   "steps": [
    "$\\sqrt{\\frac{7}{2}} = \\frac{\\sqrt{14}}{2}$.",
    "$\\frac{\\sqrt{14}}{2} \\cdot \\sqrt{14} = 7$."
   ]
  },
  {
   "id": "16.fipi.489510",
   "fipi": "489510",
   "group": "powers--e0e5f1fdaa",
   "answer": "9",
   "text": "<p>Найдите значение выражения $\\dfrac{{({3}^{-3})}^{2}}{{3}^{-8}}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{27}\\right)^{2} = \\frac{1}{729}$.",
    "$\\frac{1}{\\frac{1}{6561}} = 6561$.",
    "$\\frac{1}{729} \\cdot 6561 = 9$."
   ]
  },
  {
   "id": "16.fipi.48E232",
   "fipi": "48E232",
   "group": "roots--7f99b09cc4",
   "answer": "0,4",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{32}}{5\\sqrt{8}}$.</p>",
   "steps": [
    "$\\sqrt{32} = 4 \\cdot \\sqrt{2}$.",
    "$\\sqrt{8} = 2 \\cdot \\sqrt{2}$.",
    "$5 \\cdot 2 \\cdot \\sqrt{2} = 10 \\cdot \\sqrt{2}$.",
    "$\\frac{1}{10 \\cdot \\sqrt{2}} = \\frac{\\sqrt{2}}{20}$.",
    "$4 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{20} = \\frac{2}{5}$.",
    "$\\frac{2}{5} = 0{,}4$."
   ]
  },
  {
   "id": "16.fipi.49E890",
   "fipi": "49E890",
   "group": "trig--66a5fc75bd",
   "answer": "11",
   "text": "<p>Найдите значение выражения $22\\sin 390^\\circ$. </p>",
   "steps": [
    "$390 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{13 \\cdot \\pi}{6}$.",
    "$\\sin{\\left(\\frac{13 \\cdot \\pi}{6} \\right)} = \\frac{1}{2}$.",
    "$22 \\cdot \\frac{1}{2} = 11$."
   ]
  },
  {
   "id": "16.fipi.4A04DE",
   "fipi": "4A04DE",
   "group": "logs--236ba03f89",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{2} 88 - \\log_{2} 11$. </p>",
   "steps": [
    "$\\log_{2}\\left(88\\right) = \\frac{\\ln\\left(88\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(11\\right) = \\frac{\\ln\\left(11\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(88\\right)}{\\ln\\left(2\\right)} - \\frac{\\ln\\left(11\\right)}{\\ln\\left(2\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.4A2277",
   "fipi": "4A2277",
   "group": "powers--0e66b49d04",
   "answer": "10",
   "text": "<p>Найдите значение выражения <sub><div class=\"ege-fig\"><img src=\"ege-base-fipi-img/4A2277_1.gif\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></div></sub></p>",
   "steps": [
    "√8·√125/√10 = √100"
   ]
  },
  {
   "id": "16.fipi.4B1F35",
   "fipi": "4B1F35",
   "group": "roots--7f99b09cc4",
   "answer": "28",
   "text": "<p>Найдите значение выражения  $\\dfrac{7\\sqrt{112}}{\\sqrt{7}}$.</p>",
   "steps": [
    "$\\sqrt{112} = 4 \\cdot \\sqrt{7}$.",
    "$7 \\cdot 4 \\cdot \\sqrt{7} = 28 \\cdot \\sqrt{7}$.",
    "$\\frac{1}{\\sqrt{7}} = \\frac{\\sqrt{7}}{7}$.",
    "$28 \\cdot \\sqrt{7} \\cdot \\frac{\\sqrt{7}}{7} = 28$."
   ]
  },
  {
   "id": "16.fipi.4B36D7",
   "fipi": "4B36D7",
   "group": "roots--32eef58dcd",
   "answer": "11",
   "text": "<p>Найдите значение выражения $(\\sqrt{13} - \\sqrt{2})(\\sqrt{13} + \\sqrt{2})\\,$. </p> <p> </p>",
   "steps": [
    "$\\sqrt{13} + \\sqrt{2} = \\sqrt{2} + \\sqrt{13}$.",
    "$\\left(\\sqrt{13} - \\sqrt{2}\\right) \\cdot \\left(\\sqrt{2} + \\sqrt{13}\\right) = 11$."
   ]
  },
  {
   "id": "16.fipi.4C1626",
   "fipi": "4C1626",
   "group": "powers--2b04a60e2c",
   "answer": "4560",
   "text": "<p>Найдите значение выражения $4 \\cdot {10}^{3} + 5 \\cdot {10}^{2} + 6 \\cdot {10}^{1}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$4 \\cdot 1000 = 4000$.",
    "$10^{2} = 100$.",
    "$5 \\cdot 100 = 500$.",
    "$4000 + 500 = 4500$.",
    "$10^{1} = 10$.",
    "$6 \\cdot 10 = 60$.",
    "$4500 + 60 = 4560$."
   ]
  },
  {
   "id": "16.fipi.4C4808",
   "fipi": "4C4808",
   "group": "roots--89887c7650",
   "answer": "7",
   "text": "<p>Найдите значение выражения $(\\sqrt{28} - \\sqrt{7}) \\cdot \\sqrt{7}$.</p> <p> </p>",
   "steps": [
    "$\\sqrt{28} = 2 \\cdot \\sqrt{7}$.",
    "$2 \\cdot \\sqrt{7} - \\sqrt{7} = \\sqrt{7}$.",
    "$\\sqrt{7} \\cdot \\sqrt{7} = 7$."
   ]
  },
  {
   "id": "16.fipi.4C7DD4",
   "fipi": "4C7DD4",
   "group": "roots--7f99b09cc4",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{12}}{\\sqrt{3}}$.</p>",
   "steps": [
    "$\\sqrt{12} = 2 \\cdot \\sqrt{3}$.",
    "$\\frac{1}{\\sqrt{3}} = \\frac{\\sqrt{3}}{3}$.",
    "$2 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{3} = 2$."
   ]
  },
  {
   "id": "16.fipi.4C7E0E",
   "fipi": "4C7E0E",
   "group": "logs--6e82e0fc45",
   "answer": "2",
   "text": "<p>Найдите значение выражения  $\\log_{3} 0{,}3 + \\log_{3} 30$.</p>",
   "steps": [
    "$\\log_{3}\\left(\\frac{3}{10}\\right) = 1 - \\frac{\\ln\\left(10\\right)}{\\ln\\left(3\\right)}$.",
    "$\\log_{3}\\left(30\\right) = \\frac{\\ln\\left(30\\right)}{\\ln\\left(3\\right)}$.",
    "$\\left(1 - \\frac{\\ln\\left(10\\right)}{\\ln\\left(3\\right)}\\right) + \\frac{\\ln\\left(30\\right)}{\\ln\\left(3\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.4C8817",
   "fipi": "4C8817",
   "group": "roots--7f99b09cc4",
   "answer": "1,8",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{405}}{5\\sqrt{5}}$.</p>",
   "steps": [
    "$\\sqrt{405} = 9 \\cdot \\sqrt{5}$.",
    "$\\frac{1}{5 \\cdot \\sqrt{5}} = \\frac{\\sqrt{5}}{25}$.",
    "$9 \\cdot \\sqrt{5} \\cdot \\frac{\\sqrt{5}}{25} = \\frac{9}{5}$.",
    "$\\frac{9}{5} = 1{,}8$."
   ]
  },
  {
   "id": "16.fipi.4DB20B",
   "fipi": "4DB20B",
   "group": "logs--48bbf84651",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\log_{\\sqrt{11}} \\left({11}^{2}\\right)$. </p>",
   "steps": [
    "$11^{2} = 121$.",
    "$\\log_{\\sqrt{11}}\\left(121\\right) = 4$."
   ]
  },
  {
   "id": "16.fipi.4F4827",
   "fipi": "4F4827",
   "group": "powers--2b04a60e2c",
   "answer": "8,8",
   "text": "<p>Найдите значение выражения $(8 \\cdot {10}^{4}) \\cdot (1{,}1 \\cdot {10}^{-4})$.</p>",
   "steps": [
    "$10^{4} = 10000$.",
    "$8 \\cdot 10000 = 80000$.",
    "$\\frac{11}{10} \\cdot \\frac{1}{10000} = \\frac{11}{100000}$.",
    "$80000 \\cdot \\frac{11}{100000} = \\frac{44}{5}$.",
    "$\\frac{44}{5} = 8{,}8$."
   ]
  },
  {
   "id": "16.fipi.4F5FEB",
   "fipi": "4F5FEB",
   "group": "powers--65c501b17c",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\dfrac{{4}^{12} \\cdot {2}^{7}}{{8}^{10}}$.</p>",
   "steps": [
    "$4^{12} = 16777216$.",
    "$2^{7} = 128$.",
    "$16777216 \\cdot 128 = 2147483648$.",
    "$8^{10} = 1073741824$.",
    "$2147483648 \\cdot \\frac{1}{1073741824} = 2$."
   ]
  },
  {
   "id": "16.fipi.4FD2C5",
   "fipi": "4FD2C5",
   "group": "roots--32eef58dcd",
   "answer": "11",
   "text": "<p>Найдите значение выражения $(\\sqrt{17} - \\sqrt{6})(\\sqrt{17} + \\sqrt{6})$.</p> <p> </p>",
   "steps": [
    "$\\sqrt{17} + \\sqrt{6} = \\sqrt{6} + \\sqrt{17}$.",
    "$\\left(\\sqrt{17} - \\sqrt{6}\\right) \\cdot \\left(\\sqrt{6} + \\sqrt{17}\\right) = 11$."
   ]
  },
  {
   "id": "16.fipi.503B63",
   "fipi": "503B63",
   "group": "powers--e0e5f1fdaa",
   "answer": "100",
   "text": "<p>Найдите значение выражения $\\dfrac{{(0{,}1)}^{2}}{{10}^{-2}} \\cdot {10}^{2}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{10}\\right)^{2} = \\frac{1}{100}$.",
    "$\\frac{1}{\\frac{1}{100}} = 100$.",
    "$\\frac{1}{100} \\cdot 100 = 1$.",
    "$10^{2} = 100$.",
    "$1 \\cdot 100 = 100$."
   ]
  },
  {
   "id": "16.fipi.507D99",
   "fipi": "507D99",
   "group": "roots--7f99b09cc4",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{28}}{2\\sqrt{7}}$.</p>",
   "steps": [
    "$\\sqrt{28} = 2 \\cdot \\sqrt{7}$.",
    "$\\frac{1}{2 \\cdot \\sqrt{7}} = \\frac{\\sqrt{7}}{14}$.",
    "$2 \\cdot \\sqrt{7} \\cdot \\frac{\\sqrt{7}}{14} = 1$."
   ]
  },
  {
   "id": "16.fipi.509479",
   "fipi": "509479",
   "group": "roots--7f99b09cc4",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{6 \\cdot 11}}{\\sqrt{3 \\cdot 22}}$.</p>",
   "steps": [
    "$6 \\cdot 11 = 66$.",
    "$3 \\cdot 22 = 66$.",
    "$\\frac{1}{\\sqrt{66}} = \\frac{\\sqrt{66}}{66}$.",
    "$\\sqrt{66} \\cdot \\frac{\\sqrt{66}}{66} = 1$."
   ]
  },
  {
   "id": "16.fipi.50BBD8",
   "fipi": "50BBD8",
   "group": "powers--e0e5f1fdaa",
   "answer": "100",
   "text": "<p>Найдите значение выражения $\\dfrac{{(0{,}01)}^{2}}{{10}^{-2}} \\cdot {10}^{4}$. </p>",
   "steps": [
    "$\\left(\\frac{1}{100}\\right)^{2} = \\frac{1}{10000}$.",
    "$\\frac{1}{\\frac{1}{100}} = 100$.",
    "$\\frac{1}{10000} \\cdot 100 = \\frac{1}{100}$.",
    "$10^{4} = 10000$.",
    "$\\frac{1}{100} \\cdot 10000 = 100$."
   ]
  },
  {
   "id": "16.fipi.50F1E1",
   "fipi": "50F1E1",
   "group": "roots--7f99b09cc4",
   "answer": "7",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{147}}{\\sqrt{3}}$.</p>",
   "steps": [
    "$\\sqrt{147} = 7 \\cdot \\sqrt{3}$.",
    "$\\frac{1}{\\sqrt{3}} = \\frac{\\sqrt{3}}{3}$.",
    "$7 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{3} = 7$."
   ]
  },
  {
   "id": "16.fipi.513383",
   "fipi": "513383",
   "group": "logs--236ba03f89",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\log_{2} 128 - \\log_{2} 4$.</p>",
   "steps": [
    "$\\log_{2}\\left(128\\right) = 7$.",
    "$\\log_{2}\\left(4\\right) = 2$.",
    "$\\left(-1\\right) \\cdot 2 = -2$.",
    "$7 - 2 = 5$."
   ]
  },
  {
   "id": "16.fipi.514271",
   "fipi": "514271",
   "group": "roots--5c6aaa595c",
   "answer": "8",
   "text": "<p>Найдите значение выражения $\\sqrt{1{,}6} \\cdot \\sqrt{40}$. </p>",
   "steps": [
    "$\\sqrt{\\frac{8}{5}} = \\frac{2 \\cdot \\sqrt{10}}{5}$.",
    "$\\sqrt{40} = 2 \\cdot \\sqrt{10}$.",
    "$\\frac{2 \\cdot \\sqrt{10}}{5} \\cdot 2 \\cdot \\sqrt{10} = 8$."
   ]
  },
  {
   "id": "16.fipi.51CA32",
   "fipi": "51CA32",
   "group": "logs--6e82e0fc45",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{3} 1{,}8 + \\log_{3} 5$. </p>",
   "steps": [
    "$\\log_{3}\\left(\\frac{9}{5}\\right) = 2 - \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)}$.",
    "$\\log_{3}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)}$.",
    "$\\left(2 - \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)}\\right) + \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.5259BC",
   "fipi": "5259BC",
   "group": "roots--89887c7650",
   "answer": "14",
   "text": "<p>Найдите значение выражения $(\\sqrt{63} - \\sqrt{7}) \\cdot \\sqrt{7}$.</p>",
   "steps": [
    "$\\sqrt{63} = 3 \\cdot \\sqrt{7}$.",
    "$3 \\cdot \\sqrt{7} - \\sqrt{7} = 2 \\cdot \\sqrt{7}$.",
    "$2 \\cdot \\sqrt{7} \\cdot \\sqrt{7} = 14$."
   ]
  },
  {
   "id": "16.fipi.528513",
   "fipi": "528513",
   "group": "trig--66a5fc75bd",
   "answer": "60",
   "text": "<p>Найдите значение выражения  $40\\sqrt{3}\\sin 780^\\circ$.</p>",
   "steps": [
    "$780 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{13 \\cdot \\pi}{3}$.",
    "$\\sin{\\left(\\frac{13 \\cdot \\pi}{3} \\right)} = \\frac{\\sqrt{3}}{2}$.",
    "$40 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{2} = 60$."
   ]
  },
  {
   "id": "16.fipi.5288A0",
   "fipi": "5288A0",
   "group": "roots--7f99b09cc4",
   "answer": "12",
   "text": "<p>Найдите значение выражения  $\\dfrac{2}{5}\\sqrt{90} \\cdot \\sqrt{10}$.</p>",
   "steps": [
    "$2 \\cdot \\frac{1}{5} = \\frac{2}{5}$.",
    "$\\sqrt{90} = 3 \\cdot \\sqrt{10}$.",
    "$\\frac{2 \\cdot 3 \\cdot \\sqrt{10}}{5} = \\frac{6 \\cdot \\sqrt{10}}{5}$.",
    "$\\frac{6 \\cdot \\sqrt{10}}{5} \\cdot \\sqrt{10} = 12$."
   ]
  },
  {
   "id": "16.fipi.52ADD6",
   "fipi": "52ADD6",
   "group": "powers--1180037d58",
   "answer": "9",
   "text": "<p>Найдите значение выражения ${3}^{-2} \\cdot \\dfrac{{3}^{6}}{{3}^{2}}\\,$.</p>",
   "steps": [
    "$3^{6} = 729$.",
    "$3^{2} = 9$.",
    "$729 \\cdot \\frac{1}{9} = 81$.",
    "$\\frac{1}{9} \\cdot 81 = 9$."
   ]
  },
  {
   "id": "16.fipi.52B3C4",
   "fipi": "52B3C4",
   "group": "powers--65c501b17c",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\dfrac{{8}^{15} \\cdot {2}^{13}}{{16}^{14}}$.</p>",
   "steps": [
    "$8^{15} = 35184372088832$.",
    "$2^{13} = 8192$.",
    "$35184372088832 \\cdot 8192 = 288230376151711744$.",
    "$16^{14} = 72057594037927936$.",
    "$288230376151711744 \\cdot \\frac{1}{72057594037927936} = 4$."
   ]
  },
  {
   "id": "16.fipi.52D4FD",
   "fipi": "52D4FD",
   "group": "powers--2b04a60e2c",
   "answer": "90",
   "text": "<p>Найдите значение выражения $(5 \\cdot {10}^{3}) \\cdot (1{,}8 \\cdot {10}^{-2})$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$5 \\cdot 1000 = 5000$.",
    "$\\frac{9}{5} \\cdot \\frac{1}{100} = \\frac{9}{500}$.",
    "$5000 \\cdot \\frac{9}{500} = 90$."
   ]
  },
  {
   "id": "16.fipi.532A7C764F85B0F54D2C21D8EBD52A1E",
   "fipi": "532A7C764F85B0F54D2C21D8EBD52A1E",
   "group": "trig--1acbc23f9e",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\operatorname{tg} 80^\\circ \\cdot \\operatorname{ctg} 80^\\circ$.</p>",
   "steps": [
    "У угла $80^\\circ$ синус и косинус отличны от нуля.",
    "$\\tan80^\\circ=\\dfrac{\\sin80^\\circ}{\\cos80^\\circ}$, $\\cot80^\\circ=\\dfrac{\\cos80^\\circ}{\\sin80^\\circ}$.",
    "$\\dfrac{\\sin80^\\circ}{\\cos80^\\circ}\\cdot\\dfrac{\\cos80^\\circ}{\\sin80^\\circ}=1$."
   ]
  },
  {
   "id": "16.fipi.537E6E",
   "fipi": "537E6E",
   "group": "roots--7f99b09cc4",
   "answer": "7",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{98}}{\\sqrt{2}}$.</p>",
   "steps": [
    "$\\sqrt{98} = 7 \\cdot \\sqrt{2}$.",
    "$\\frac{1}{\\sqrt{2}} = \\frac{\\sqrt{2}}{2}$.",
    "$7 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{2} = 7$."
   ]
  },
  {
   "id": "16.fipi.553181",
   "fipi": "553181",
   "group": "logs--236ba03f89",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{5} 50 - \\log_{5} 2$. </p>",
   "steps": [
    "$\\log_{5}\\left(50\\right) = \\frac{\\ln\\left(50\\right)}{\\ln\\left(5\\right)}$.",
    "$\\log_{5}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(5\\right)}$.",
    "$\\frac{\\ln\\left(50\\right)}{\\ln\\left(5\\right)} - \\frac{\\ln\\left(2\\right)}{\\ln\\left(5\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.5580D4",
   "fipi": "5580D4",
   "group": "roots--7f99b09cc4",
   "answer": "2",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{8}}{\\sqrt{2}}$.</p>",
   "steps": [
    "$\\sqrt{8} = 2 \\cdot \\sqrt{2}$.",
    "$\\frac{1}{\\sqrt{2}} = \\frac{\\sqrt{2}}{2}$.",
    "$2 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{2} = 2$."
   ]
  },
  {
   "id": "16.fipi.558EBD",
   "fipi": "558EBD",
   "group": "powers--e0e5f1fdaa",
   "answer": "343",
   "text": "<p>Найдите значение выражения $\\dfrac{{({7}^{- 3})}^{2}}{{7}^{- 9}}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{343}\\right)^{2} = \\frac{1}{117649}$.",
    "$\\frac{1}{\\frac{1}{40353607}} = 40353607$.",
    "$\\frac{1}{117649} \\cdot 40353607 = 343$."
   ]
  },
  {
   "id": "16.fipi.559E57",
   "fipi": "559E57",
   "group": "roots--7f99b09cc4",
   "answer": "10",
   "text": "<p>Найдите значение выражения  $\\dfrac{5}{6}\\sqrt{24} \\cdot \\sqrt{6}$.</p>",
   "steps": [
    "$5 \\cdot \\frac{1}{6} = \\frac{5}{6}$.",
    "$\\sqrt{24} = 2 \\cdot \\sqrt{6}$.",
    "$\\frac{5 \\cdot 2 \\cdot \\sqrt{6}}{6} = \\frac{5 \\cdot \\sqrt{6}}{3}$.",
    "$\\frac{5 \\cdot \\sqrt{6}}{3} \\cdot \\sqrt{6} = 10$."
   ]
  },
  {
   "id": "16.fipi.55E636",
   "fipi": "55E636",
   "group": "powers--1180037d58",
   "answer": "16",
   "text": "<p>Найдите значение выражения $\\dfrac{{4}^{3}}{{4}^{2} \\cdot {4}^{-1}}$.</p>",
   "steps": [
    "$4^{3} = 64$.",
    "$4^{2} = 16$.",
    "$16 \\cdot \\frac{1}{4} = 4$.",
    "$64 \\cdot \\frac{1}{4} = 16$."
   ]
  },
  {
   "id": "16.fipi.5600B0",
   "fipi": "5600B0",
   "group": "logs--236ba03f89",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\log_{4} 512 - \\log_{4} 2$.</p>",
   "steps": [
    "$\\log_{4}\\left(512\\right) = \\frac{9}{2}$.",
    "$\\log_{4}\\left(2\\right) = \\frac{1}{2}$.",
    "$\\left(-1\\right) \\cdot \\frac{1}{2} = - \\frac{1}{2}$.",
    "$\\frac{9}{2} - \\frac{1}{2} = 4$."
   ]
  },
  {
   "id": "16.fipi.57D305",
   "fipi": "57D305",
   "group": "powers--65c501b17c",
   "answer": "40",
   "text": "<p>Найдите значение выражения $\\dfrac{{5}^{14} \\cdot {2}^{16}}{{10}^{13}}$.</p>",
   "steps": [
    "$5^{14} = 6103515625$.",
    "$2^{16} = 65536$.",
    "$6103515625 \\cdot 65536 = 400000000000000$.",
    "$10^{13} = 10000000000000$.",
    "$400000000000000 \\cdot \\frac{1}{10000000000000} = 40$."
   ]
  },
  {
   "id": "16.fipi.580021",
   "fipi": "580021",
   "group": "roots--32eef58dcd",
   "answer": "15",
   "text": "<p>Найдите значение выражения $(\\sqrt{19} + 2)(\\sqrt{19} - 2)$.</p>",
   "steps": [
    "$\\sqrt{19} + 2 = 2 + \\sqrt{19}$.",
    "$\\sqrt{19} - 2 = -2 + \\sqrt{19}$.",
    "$\\left(2 + \\sqrt{19}\\right) \\cdot \\left(-2 + \\sqrt{19}\\right) = 15$."
   ]
  },
  {
   "id": "16.fipi.5836B1",
   "fipi": "5836B1",
   "group": "roots--7f99b09cc4",
   "answer": "15",
   "text": "<p>Найдите значение выражения  $\\dfrac{5\\sqrt{27}}{\\sqrt{3}}$.</p>",
   "steps": [
    "$\\sqrt{27} = 3 \\cdot \\sqrt{3}$.",
    "$5 \\cdot 3 \\cdot \\sqrt{3} = 15 \\cdot \\sqrt{3}$.",
    "$\\frac{1}{\\sqrt{3}} = \\frac{\\sqrt{3}}{3}$.",
    "$15 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{3} = 15$."
   ]
  },
  {
   "id": "16.fipi.583F84",
   "fipi": "583F84",
   "group": "trig--1acbc23f9e",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\operatorname{tg} 9^\\circ \\cdot \\operatorname{ctg} 9^\\circ$.</p>",
   "steps": [
    "$9 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{\\pi}{20}$.",
    "$\\tan{\\left(\\frac{\\pi}{20} \\right)} = 1 + \\sqrt{5} - \\frac{\\sqrt{10 + 2 \\cdot \\sqrt{5}}}{4} - \\frac{\\sqrt{5} \\cdot \\sqrt{10 + 2 \\cdot \\sqrt{5}}}{4}$.",
    "$\\cot{\\left(\\frac{\\pi}{20} \\right)} = 1 + \\sqrt{5} + \\frac{\\sqrt{10 + 2 \\cdot \\sqrt{5}}}{4} + \\frac{\\sqrt{5} \\cdot \\sqrt{10 + 2 \\cdot \\sqrt{5}}}{4}$.",
    "$\\left(1 + \\sqrt{5} - \\frac{\\sqrt{10 + 2 \\cdot \\sqrt{5}}}{4} - \\frac{\\sqrt{5} \\cdot \\sqrt{10 + 2 \\cdot \\sqrt{5}}}{4}\\right) \\cdot \\left(1 + \\sqrt{5} + \\frac{\\sqrt{10 + 2 \\cdot \\sqrt{5}}}{4} + \\frac{\\sqrt{5} \\cdot \\sqrt{10 + 2 \\cdot \\sqrt{5}}}{4}\\right) = 1$."
   ]
  },
  {
   "id": "16.fipi.58A885",
   "fipi": "58A885",
   "group": "powers--65c501b17c",
   "answer": "48",
   "text": "<p>Найдите значение выражения $\\dfrac{{12}^{8}}{{3}^{7} \\cdot {4}^{6}}$. </p>",
   "steps": [
    "$12^{8} = 429981696$.",
    "$3^{7} = 2187$.",
    "$4^{6} = 4096$.",
    "$2187 \\cdot 4096 = 8957952$.",
    "$429981696 \\cdot \\frac{1}{8957952} = 48$."
   ]
  },
  {
   "id": "16.fipi.58C60D",
   "fipi": "58C60D",
   "group": "logs--0f372f3073",
   "answer": "81",
   "text": "<p>Найдите значение выражения  ${7}^{4\\log_{7} 3}$.</p>",
   "steps": [
    "$\\log_{7}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(7\\right)}$.",
    "$4 \\cdot \\frac{\\ln\\left(3\\right)}{\\ln\\left(7\\right)} = \\frac{4 \\cdot \\ln\\left(3\\right)}{\\ln\\left(7\\right)}$.",
    "$7^{\\frac{4 \\cdot \\ln\\left(3\\right)}{\\ln\\left(7\\right)}} = 81$."
   ]
  },
  {
   "id": "16.fipi.591AD5",
   "fipi": "591AD5",
   "group": "roots--32eef58dcd",
   "answer": "18",
   "text": "<p>Найдите значение выражения  $(4\\sqrt{2} - \\sqrt{14})(4\\sqrt{2} + \\sqrt{14})$.</p>",
   "steps": [
    "$4 \\cdot \\sqrt{2} - \\sqrt{14} = - \\sqrt{14} + 4 \\cdot \\sqrt{2}$.",
    "$4 \\cdot \\sqrt{2} + \\sqrt{14} = \\sqrt{14} + 4 \\cdot \\sqrt{2}$.",
    "$\\left(- \\sqrt{14} + 4 \\cdot \\sqrt{2}\\right) \\cdot \\left(\\sqrt{14} + 4 \\cdot \\sqrt{2}\\right) = 18$."
   ]
  },
  {
   "id": "16.fipi.59B02B",
   "fipi": "59B02B",
   "group": "powers--65c501b17c",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\dfrac{{3}^{5} \\cdot {4}^{6}}{{12}^{5}}$.</p>",
   "steps": [
    "$3^{5} = 243$.",
    "$4^{6} = 4096$.",
    "$243 \\cdot 4096 = 995328$.",
    "$12^{5} = 248832$.",
    "$995328 \\cdot \\frac{1}{248832} = 4$."
   ]
  },
  {
   "id": "16.fipi.59B152",
   "fipi": "59B152",
   "group": "trig--66a5fc75bd",
   "answer": "0,25",
   "text": "<p>Найдите $\\sin \\alpha$, если $\\cos \\alpha = -\\dfrac{\\sqrt{15}}{4}$ и $90^\\circ\\lt\\alpha \\lt180^\\circ$.</p>",
   "steps": [
    "По условию $\\cos\\alpha = - \\frac{\\sqrt{15}}{4}$, а угол лежит между $90^\\circ$ и $180^\\circ$.",
    "По основному тождеству $(\\sin\\alpha)^2 = 1 - \\left(- \\frac{\\sqrt{15}}{4}\\right)^2 = \\frac{1}{16}$.",
    "С учётом знака в указанном интервале $\\sin\\alpha = 0{,}25$."
   ]
  },
  {
   "id": "16.fipi.5A087E",
   "fipi": "5A087E",
   "group": "roots--421bed994c",
   "answer": "3,5",
   "text": "<p>Найдите значение выражения $\\dfrac{{(7\\sqrt{2})}^{2}}{28}\\,$.</p>",
   "steps": [
    "$\\left(7 \\cdot \\sqrt{2}\\right)^{2} = 98$.",
    "$98 \\cdot \\frac{1}{28} = \\frac{7}{2}$.",
    "$\\frac{7}{2} = 3{,}5$."
   ]
  },
  {
   "id": "16.fipi.5A3149",
   "fipi": "5A3149",
   "group": "roots--5c6aaa595c",
   "answer": "21",
   "text": "<p>Найдите значение выражения $\\sqrt{63} \\cdot \\sqrt{7}$.</p> <p> </p>",
   "steps": [
    "$\\sqrt{63} = 3 \\cdot \\sqrt{7}$.",
    "$3 \\cdot \\sqrt{7} \\cdot \\sqrt{7} = 21$."
   ]
  },
  {
   "id": "16.fipi.5A5D7F",
   "fipi": "5A5D7F",
   "group": "powers--e0e5f1fdaa",
   "answer": "1000",
   "text": "<p>Найдите значение выражения $\\dfrac{{(0{,}01)}^{3}}{{10}^{-5}} \\cdot {10}^{4}$. </p>",
   "steps": [
    "$\\left(\\frac{1}{100}\\right)^{3} = \\frac{1}{1000000}$.",
    "$\\frac{1}{\\frac{1}{100000}} = 100000$.",
    "$\\frac{1}{1000000} \\cdot 100000 = \\frac{1}{10}$.",
    "$10^{4} = 10000$.",
    "$\\frac{1}{10} \\cdot 10000 = 1000$."
   ]
  },
  {
   "id": "16.fipi.5A8A57",
   "fipi": "5A8A57",
   "group": "powers--76d26d1d02",
   "answer": "81",
   "text": "<p>Найдите значение выражения  $\\dfrac{{81}^{3}}{{9}^{4}}$.</p>",
   "steps": [
    "$81^{3} = 531441$.",
    "$9^{4} = 6561$.",
    "$531441 \\cdot \\frac{1}{6561} = 81$."
   ]
  },
  {
   "id": "16.fipi.5A8E83",
   "fipi": "5A8E83",
   "group": "powers--e0e5f1fdaa",
   "answer": "64",
   "text": "<p>Найдите значение выражения $\\dfrac{{({8}^{-4})}^{2}}{{8}^{-10}}\\,$.</p>",
   "steps": [
    "$\\left(\\frac{1}{4096}\\right)^{2} = \\frac{1}{16777216}$.",
    "$\\frac{1}{\\frac{1}{1073741824}} = 1073741824$.",
    "$\\frac{1}{16777216} \\cdot 1073741824 = 64$."
   ]
  },
  {
   "id": "16.fipi.5B111B",
   "fipi": "5B111B",
   "group": "logs--0f372f3073",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\dfrac{\\log_{7} ({4}^{6})}{3\\log_{7} 4}$. </p>",
   "steps": [
    "$4^{6} = 4096$.",
    "$\\log_{7}\\left(4096\\right) = \\frac{12 \\cdot \\ln\\left(2\\right)}{\\ln\\left(7\\right)}$.",
    "$\\log_{7}\\left(4\\right) = \\frac{2 \\cdot \\ln\\left(2\\right)}{\\ln\\left(7\\right)}$.",
    "$3 \\cdot \\frac{2 \\cdot \\ln\\left(2\\right)}{\\ln\\left(7\\right)} = \\frac{3 \\cdot \\ln\\left(4\\right)}{\\ln\\left(7\\right)}$.",
    "$\\frac{1}{3 \\cdot \\frac{1}{\\ln\\left(7\\right)} \\cdot \\ln\\left(4\\right)} = \\frac{\\ln\\left(7\\right)}{6 \\cdot \\ln\\left(2\\right)}$.",
    "$\\frac{12 \\cdot \\ln\\left(2\\right)}{\\ln\\left(7\\right)} \\cdot \\frac{\\ln\\left(7\\right)}{6 \\cdot \\ln\\left(2\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.5C3BD8",
   "fipi": "5C3BD8",
   "group": "powers--b1c428cd7c",
   "answer": "5000",
   "text": "<p>Найдите значение выражения $\\dfrac{4{,}5 \\cdot {10}^{2}}{9 \\cdot {10}^{-2}}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{9}{2} \\cdot 100 = 450$.",
    "$9 \\cdot \\frac{1}{100} = \\frac{9}{100}$.",
    "$\\frac{1}{\\frac{9}{100}} = \\frac{100}{9}$.",
    "$450 \\cdot \\frac{100}{9} = 5000$."
   ]
  },
  {
   "id": "16.fipi.5D98A4",
   "fipi": "5D98A4",
   "group": "roots--421bed994c",
   "answer": "10",
   "text": "<p>Найдите значение выражения $\\sqrt{{5}^{2} \\cdot {2}^{2}}$. </p> <p> </p>",
   "steps": [
    "$5^{2} = 25$.",
    "$2^{2} = 4$.",
    "$25 \\cdot 4 = 100$.",
    "$\\sqrt{100} = 10$."
   ]
  },
  {
   "id": "16.fipi.5E0835",
   "fipi": "5E0835",
   "group": "powers--2b04a60e2c",
   "answer": "350,6",
   "text": "<p>Найдите значение выражения  $6 \\cdot {10}^{- 1} + 3 \\cdot {10}^{2} + 5 \\cdot {10}^{1}$.</p>",
   "steps": [
    "$6 \\cdot \\frac{1}{10} = \\frac{3}{5}$.",
    "$10^{2} = 100$.",
    "$3 \\cdot 100 = 300$.",
    "$\\frac{3}{5} + 300 = \\frac{1503}{5}$.",
    "$10^{1} = 10$.",
    "$5 \\cdot 10 = 50$.",
    "$\\frac{1503}{5} + 50 = \\frac{1753}{5}$.",
    "$\\frac{1753}{5} = 350{,}6$."
   ]
  },
  {
   "id": "16.fipi.5E5167",
   "fipi": "5E5167",
   "group": "roots--89887c7650",
   "answer": "10",
   "text": "<p>Найдите значение выражения $(\\sqrt{45} - \\sqrt{5}) \\cdot \\sqrt{5}$.</p>",
   "steps": [
    "$\\sqrt{45} = 3 \\cdot \\sqrt{5}$.",
    "$3 \\cdot \\sqrt{5} - \\sqrt{5} = 2 \\cdot \\sqrt{5}$.",
    "$2 \\cdot \\sqrt{5} \\cdot \\sqrt{5} = 10$."
   ]
  },
  {
   "id": "16.fipi.5E528B",
   "fipi": "5E528B",
   "group": "powers--2b04a60e2c",
   "answer": "280",
   "text": "<p>Найдите значение выражения $(2 \\cdot {10}^{-1}) \\cdot (1{,}4 \\cdot {10}^{3})$. </p>",
   "steps": [
    "$2 \\cdot \\frac{1}{10} = \\frac{1}{5}$.",
    "$10^{3} = 1000$.",
    "$\\frac{7}{5} \\cdot 1000 = 1400$.",
    "$\\frac{1}{5} \\cdot 1400 = 280$."
   ]
  },
  {
   "id": "16.fipi.5FEF65",
   "fipi": "5FEF65",
   "group": "roots--7f99b09cc4",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\dfrac{3 \\cdot \\sqrt{5 \\cdot 6}}{\\sqrt{2 \\cdot 15}}$.</p>",
   "steps": [
    "$5 \\cdot 6 = 30$.",
    "$2 \\cdot 15 = 30$.",
    "$\\frac{1}{\\sqrt{30}} = \\frac{\\sqrt{30}}{30}$.",
    "$3 \\cdot \\sqrt{30} \\cdot \\frac{\\sqrt{30}}{30} = 3$."
   ]
  },
  {
   "id": "16.fipi.6015B9",
   "fipi": "6015B9",
   "group": "roots--7f99b09cc4",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{252}}{2\\sqrt{7}}$.</p>",
   "steps": [
    "$\\sqrt{252} = 6 \\cdot \\sqrt{7}$.",
    "$\\frac{1}{2 \\cdot \\sqrt{7}} = \\frac{\\sqrt{7}}{14}$.",
    "$6 \\cdot \\sqrt{7} \\cdot \\frac{\\sqrt{7}}{14} = 3$."
   ]
  },
  {
   "id": "16.fipi.60515F",
   "fipi": "60515F",
   "group": "powers--2b04a60e2c",
   "answer": "7650",
   "text": "<p>Найдите значение выражения $9{,}5 \\cdot {10}^{2} + 6{,}7 \\cdot {10}^{3}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{19}{2} \\cdot 100 = 950$.",
    "$10^{3} = 1000$.",
    "$\\frac{67}{10} \\cdot 1000 = 6700$.",
    "$950 + 6700 = 7650$."
   ]
  },
  {
   "id": "16.fipi.607623",
   "fipi": "607623",
   "group": "powers--2b04a60e2c",
   "answer": "0,257",
   "text": "<p>Найдите значение выражения $2{,}3 \\cdot {10}^{-1} + 2{,}7 \\cdot {10}^{-2}$.</p>",
   "steps": [
    "$\\frac{23}{10} \\cdot \\frac{1}{10} = \\frac{23}{100}$.",
    "$\\frac{27}{10} \\cdot \\frac{1}{100} = \\frac{27}{1000}$.",
    "$\\frac{23}{100} + \\frac{27}{1000} = \\frac{257}{1000}$.",
    "$\\frac{257}{1000} = 0{,}257$."
   ]
  },
  {
   "id": "16.fipi.607744",
   "fipi": "607744",
   "group": "roots--7f99b09cc4",
   "answer": "9",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{648}}{\\sqrt{8}}$.</p>",
   "steps": [
    "$\\sqrt{648} = 18 \\cdot \\sqrt{2}$.",
    "$\\sqrt{8} = 2 \\cdot \\sqrt{2}$.",
    "$\\frac{1}{2 \\cdot \\sqrt{2}} = \\frac{\\sqrt{2}}{4}$.",
    "$18 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{4} = 9$."
   ]
  },
  {
   "id": "16.fipi.615103",
   "fipi": "615103",
   "group": "powers--e0e5f1fdaa",
   "answer": "9",
   "text": "<p>Найдите значение выражения $\\dfrac{{3}^{-13}}{{({3}^{5})}^{-3}}\\,$. </p>",
   "steps": [
    "$3^{5} = 243$.",
    "$\\frac{1}{\\frac{1}{14348907}} = 14348907$.",
    "$\\frac{1}{1594323} \\cdot 14348907 = 9$."
   ]
  },
  {
   "id": "16.fipi.61ED0A",
   "fipi": "61ED0A",
   "group": "roots--32eef58dcd",
   "answer": "-12",
   "text": "<p>Найдите значение выражения $\\left(\\sqrt{6} - 3\\sqrt{2}\\right)\\left(\\sqrt{6} + 3\\sqrt{2}\\right)$. </p>",
   "steps": [
    "$\\left(\\sqrt{6} - 3 \\cdot \\sqrt{2}\\right) \\cdot \\left(\\sqrt{6} + 3 \\cdot \\sqrt{2}\\right) = -12$."
   ]
  },
  {
   "id": "16.fipi.62B3B1",
   "fipi": "62B3B1",
   "group": "roots--7f99b09cc4",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{54}}{\\sqrt{6}}$. </p>",
   "steps": [
    "$\\sqrt{54} = 3 \\cdot \\sqrt{6}$.",
    "$\\frac{1}{\\sqrt{6}} = \\frac{\\sqrt{6}}{6}$.",
    "$3 \\cdot \\sqrt{6} \\cdot \\frac{\\sqrt{6}}{6} = 3$."
   ]
  },
  {
   "id": "16.fipi.6339D3",
   "fipi": "6339D3",
   "group": "powers--b1c428cd7c",
   "answer": "2000",
   "text": "<p>Найдите значение выражения $\\dfrac{1{,}4 \\cdot {10}^{3}}{7 \\cdot {10}^{-1}}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{7}{5} \\cdot 1000 = 1400$.",
    "$7 \\cdot \\frac{1}{10} = \\frac{7}{10}$.",
    "$\\frac{1}{\\frac{7}{10}} = \\frac{10}{7}$.",
    "$1400 \\cdot \\frac{10}{7} = 2000$."
   ]
  },
  {
   "id": "16.fipi.63874F",
   "fipi": "63874F",
   "group": "trig--a44f415400",
   "answer": "2",
   "text": "<p>Найдите $\\operatorname{tg} \\alpha$, если $\\sin \\alpha = - \\dfrac{2}{\\sqrt{5}}$ и $180^\\circ\\lt\\alpha \\lt270^\\circ$.</p>",
   "steps": [
    "По условию $\\sin\\alpha = - \\frac{2 \\sqrt{5}}{5}$, а угол лежит между $180^\\circ$ и $270^\\circ$.",
    "$(\\cos\\alpha)^2 = 1 - \\left(- \\frac{2 \\sqrt{5}}{5}\\right)^2 = \\frac{1}{5}$.",
    "По знаку в указанной четверти $\\cos\\alpha = - \\frac{\\sqrt{5}}{5}$.",
    "Подставляем числитель и знаменатель: $\\operatorname{tg}\\alpha = \\dfrac{- \\frac{2 \\sqrt{5}}{5}}{- \\frac{\\sqrt{5}}{5}}$.",
    "С учётом знака в указанном интервале $\\operatorname{tg}\\alpha = 2$."
   ]
  },
  {
   "id": "16.fipi.63CC8B",
   "fipi": "63CC8B",
   "group": "logs--6f132def33",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\log_{3} (\\log_{3} 27)$. </p> <p> </p>",
   "steps": [
    "$\\log_{3}\\left(27\\right) = 3$.",
    "$\\log_{3}\\left(3\\right) = 1$."
   ]
  },
  {
   "id": "16.fipi.643331",
   "fipi": "643331",
   "group": "powers--2b04a60e2c",
   "answer": "0,529",
   "text": "<p>Найдите значение выражения $7{,}9 \\cdot {10}^{-2} + 4{,}5 \\cdot {10}^{-1}$.</p>",
   "steps": [
    "$\\frac{79}{10} \\cdot \\frac{1}{100} = \\frac{79}{1000}$.",
    "$\\frac{9}{2} \\cdot \\frac{1}{10} = \\frac{9}{20}$.",
    "$\\frac{79}{1000} + \\frac{9}{20} = \\frac{529}{1000}$.",
    "$\\frac{529}{1000} = 0{,}529$."
   ]
  },
  {
   "id": "16.fipi.6532E0",
   "fipi": "6532E0",
   "group": "powers--e0e5f1fdaa",
   "answer": "36",
   "text": "<p>Найдите значение выражения $\\dfrac{{({6}^{-3})}^{2}}{{6}^{-8}}\\,$.</p>",
   "steps": [
    "$\\left(\\frac{1}{216}\\right)^{2} = \\frac{1}{46656}$.",
    "$\\frac{1}{\\frac{1}{1679616}} = 1679616$.",
    "$\\frac{1}{46656} \\cdot 1679616 = 36$."
   ]
  },
  {
   "id": "16.fipi.65DBB5",
   "fipi": "65DBB5",
   "group": "powers--65c501b17c",
   "answer": "27",
   "text": "<p>Найдите значение выражения $\\dfrac{{4}^{7} \\cdot {12}^{13}}{{48}^{10}}$.</p>",
   "steps": [
    "$4^{7} = 16384$.",
    "$12^{13} = 106993205379072$.",
    "$16384 \\cdot 106993205379072 = 1752976676930715648$.",
    "$48^{10} = 64925062108545024$.",
    "$1752976676930715648 \\cdot \\frac{1}{64925062108545024} = 27$."
   ]
  },
  {
   "id": "16.fipi.65ECD4",
   "fipi": "65ECD4",
   "group": "powers--e0e5f1fdaa",
   "answer": "9001",
   "text": "<p>Найдите значение выражения  ${(-10)}^{4} + {(-10)}^{3} + {(-10)}^{0}$.</p>",
   "steps": [
    "$\\left(-10\\right)^{4} = 10000$.",
    "$\\left(-10\\right)^{3} = -1000$.",
    "$10000 - 1000 = 9000$.",
    "$\\left(-10\\right)^{0} = 1$.",
    "$9000 + 1 = 9001$."
   ]
  },
  {
   "id": "16.fipi.667B20",
   "fipi": "667B20",
   "group": "powers--2b04a60e2c",
   "answer": "300000",
   "text": "<p>Найдите значение выражения $(5{,}7 \\cdot {10}^{3}):(1{,}9 \\cdot {10}^{-2})$.</p> <p> </p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{57}{10} \\cdot 1000 = 5700$.",
    "$\\frac{19}{10} \\cdot \\frac{1}{100} = \\frac{19}{1000}$.",
    "$\\frac{1}{\\frac{19}{1000}} = \\frac{1000}{19}$.",
    "$5700 \\cdot \\frac{1000}{19} = 300000$."
   ]
  },
  {
   "id": "16.fipi.66B0F5",
   "fipi": "66B0F5",
   "group": "roots--7f99b09cc4",
   "answer": "8",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{384}}{\\sqrt{6}}\\,$.</p>",
   "steps": [
    "$\\sqrt{384} = 8 \\cdot \\sqrt{6}$.",
    "$\\frac{1}{\\sqrt{6}} = \\frac{\\sqrt{6}}{6}$.",
    "$8 \\cdot \\sqrt{6} \\cdot \\frac{\\sqrt{6}}{6} = 8$."
   ]
  },
  {
   "id": "16.fipi.679532",
   "fipi": "679532",
   "group": "powers--e0e5f1fdaa",
   "answer": "160",
   "text": "<p>Найдите значение выражения  ${(0{,}01)}^{2} \\cdot {10}^{5}:{4}^{-2}$. </p>",
   "steps": [
    "$\\left(\\frac{1}{100}\\right)^{2} = \\frac{1}{10000}$.",
    "$10^{5} = 100000$.",
    "$\\frac{1}{10000} \\cdot 100000 = 10$.",
    "$\\frac{1}{\\frac{1}{16}} = 16$.",
    "$10 \\cdot 16 = 160$."
   ]
  },
  {
   "id": "16.fipi.67D380",
   "fipi": "67D380",
   "group": "powers--65c501b17c",
   "answer": "1,5",
   "text": "<p>Найдите значение выражения $\\dfrac{{12}^{12}}{{2}^{14} \\cdot {6}^{11}}$. </p>",
   "steps": [
    "$12^{12} = 8916100448256$.",
    "$2^{14} = 16384$.",
    "$6^{11} = 362797056$.",
    "$16384 \\cdot 362797056 = 5944066965504$.",
    "$8916100448256 \\cdot \\frac{1}{5944066965504} = \\frac{3}{2}$.",
    "$\\frac{3}{2} = 1{,}5$."
   ]
  },
  {
   "id": "16.fipi.685D1D",
   "fipi": "685D1D",
   "group": "logs--236ba03f89",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{2} 24 - \\log_{2} 3$. </p>",
   "steps": [
    "$\\log_{2}\\left(24\\right) = \\frac{\\ln\\left(24\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(24\\right)}{\\ln\\left(2\\right)} - \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.68A03B",
   "fipi": "68A03B",
   "group": "logs--6e82e0fc45",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{6} 27 + \\log_{6} 8$. </p> <p> </p>",
   "steps": [
    "$\\log_{6}\\left(27\\right) = \\frac{3 \\cdot \\ln\\left(3\\right)}{\\ln\\left(6\\right)}$.",
    "$\\log_{6}\\left(8\\right) = \\frac{3 \\cdot \\ln\\left(2\\right)}{\\ln\\left(6\\right)}$.",
    "$\\frac{3 \\cdot \\ln\\left(3\\right)}{\\ln\\left(6\\right)} + \\frac{3 \\cdot \\ln\\left(2\\right)}{\\ln\\left(6\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.6932D8",
   "fipi": "6932D8",
   "group": "roots--5c6aaa595c",
   "answer": "15",
   "text": "<p>Найдите значение выражения $\\sqrt{75} \\cdot \\sqrt{3}$.</p> <p> </p>",
   "steps": [
    "$\\sqrt{75} = 5 \\cdot \\sqrt{3}$.",
    "$5 \\cdot \\sqrt{3} \\cdot \\sqrt{3} = 15$."
   ]
  },
  {
   "id": "16.fipi.6937D2",
   "fipi": "6937D2",
   "group": "roots--7f99b09cc4",
   "answer": "0,75",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{45}}{4\\sqrt{5}}$.</p>",
   "steps": [
    "$\\sqrt{45} = 3 \\cdot \\sqrt{5}$.",
    "$\\frac{1}{4 \\cdot \\sqrt{5}} = \\frac{\\sqrt{5}}{20}$.",
    "$3 \\cdot \\sqrt{5} \\cdot \\frac{\\sqrt{5}}{20} = \\frac{3}{4}$.",
    "$\\frac{3}{4} = 0{,}75$."
   ]
  },
  {
   "id": "16.fipi.694731",
   "fipi": "694731",
   "group": "logs--6e82e0fc45",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\log_{3} 1{,}8 + \\log_{3} 135$. </p>",
   "steps": [
    "$\\log_{3}\\left(\\frac{9}{5}\\right) = 2 - \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)}$.",
    "$\\log_{3}\\left(135\\right) = \\frac{\\ln\\left(135\\right)}{\\ln\\left(3\\right)}$.",
    "$\\left(2 - \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)}\\right) + \\frac{\\ln\\left(135\\right)}{\\ln\\left(3\\right)} = 5$."
   ]
  },
  {
   "id": "16.fipi.698DA1",
   "fipi": "698DA1",
   "group": "roots--421bed994c",
   "answer": "0,15",
   "text": "<p>Найдите значение выражения $\\dfrac{24}{{(4\\sqrt{10})}^{2}}$.</p>",
   "steps": [
    "$\\left(4 \\cdot \\sqrt{10}\\right)^{2} = 160$.",
    "$24 \\cdot \\frac{1}{160} = \\frac{3}{20}$.",
    "$\\frac{3}{20} = 0{,}15$."
   ]
  },
  {
   "id": "16.fipi.6AAEFC",
   "fipi": "6AAEFC",
   "group": "roots--421bed994c",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\dfrac{{(4\\sqrt{2})}^{2}}{16}$.</p>",
   "steps": [
    "$\\left(4 \\cdot \\sqrt{2}\\right)^{2} = 32$.",
    "$32 \\cdot \\frac{1}{16} = 2$."
   ]
  },
  {
   "id": "16.fipi.6ABF2E",
   "fipi": "6ABF2E",
   "group": "powers--e0e5f1fdaa",
   "answer": "27",
   "text": "<p>Найдите значение выражения $\\dfrac{{({3}^{- 3})}^{2}}{{3}^{- 9}}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{27}\\right)^{2} = \\frac{1}{729}$.",
    "$\\frac{1}{\\frac{1}{19683}} = 19683$.",
    "$\\frac{1}{729} \\cdot 19683 = 27$."
   ]
  },
  {
   "id": "16.fipi.6C1052",
   "fipi": "6C1052",
   "group": "powers--b1c428cd7c",
   "answer": "3000",
   "text": "<p>Найдите значение выражения $\\dfrac{1{,}2 \\cdot {10}^{3}}{4 \\cdot {10}^{-1}}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{6}{5} \\cdot 1000 = 1200$.",
    "$4 \\cdot \\frac{1}{10} = \\frac{2}{5}$.",
    "$\\frac{1}{\\frac{2}{5}} = \\frac{5}{2}$.",
    "$1200 \\cdot \\frac{5}{2} = 3000$."
   ]
  },
  {
   "id": "16.fipi.6D4609",
   "fipi": "6D4609",
   "group": "logs--0f372f3073",
   "answer": "16",
   "text": "<p>Найдите значение выражения  ${7}^{2\\log_{7} 4}$.</p>",
   "steps": [
    "$\\log_{7}\\left(4\\right) = \\frac{2 \\cdot \\ln\\left(2\\right)}{\\ln\\left(7\\right)}$.",
    "$2 \\cdot \\frac{2 \\cdot \\ln\\left(2\\right)}{\\ln\\left(7\\right)} = \\frac{2 \\cdot \\ln\\left(4\\right)}{\\ln\\left(7\\right)}$.",
    "$7^{\\frac{2 \\cdot \\ln\\left(4\\right)}{\\ln\\left(7\\right)}} = 16$."
   ]
  },
  {
   "id": "16.fipi.6E1BD5",
   "fipi": "6E1BD5",
   "group": "logs--0f372f3073",
   "answer": "49",
   "text": "<p>Найдите значение выражения ${5}^{2\\log_{5} 7}$. </p>",
   "steps": [
    "$\\log_{5}\\left(7\\right) = \\frac{\\ln\\left(7\\right)}{\\ln\\left(5\\right)}$.",
    "$2 \\cdot \\frac{\\ln\\left(7\\right)}{\\ln\\left(5\\right)} = \\frac{2 \\cdot \\ln\\left(7\\right)}{\\ln\\left(5\\right)}$.",
    "$5^{\\frac{2 \\cdot \\ln\\left(7\\right)}{\\ln\\left(5\\right)}} = 49$."
   ]
  },
  {
   "id": "16.fipi.6E7A6F",
   "fipi": "6E7A6F",
   "group": "roots--7f99b09cc4",
   "answer": "24",
   "text": "<p>Найдите значение выражения  $\\dfrac{4}{5}\\sqrt{90} \\cdot \\sqrt{10}$.</p>",
   "steps": [
    "$4 \\cdot \\frac{1}{5} = \\frac{4}{5}$.",
    "$\\sqrt{90} = 3 \\cdot \\sqrt{10}$.",
    "$\\frac{4 \\cdot 3 \\cdot \\sqrt{10}}{5} = \\frac{12 \\cdot \\sqrt{10}}{5}$.",
    "$\\frac{12 \\cdot \\sqrt{10}}{5} \\cdot \\sqrt{10} = 24$."
   ]
  },
  {
   "id": "16.fipi.6F1974",
   "fipi": "6F1974",
   "group": "powers--76d26d1d02",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\dfrac{{8}^{2}}{{2}^{2}}:{2}^{4}$.</p> <p> </p>",
   "steps": [
    "$8^{2} = 64$.",
    "$2^{2} = 4$.",
    "$64 \\cdot \\frac{1}{4} = 16$.",
    "$2^{4} = 16$.",
    "$16 \\cdot \\frac{1}{16} = 1$."
   ]
  },
  {
   "id": "16.fipi.6F7CFE",
   "fipi": "6F7CFE",
   "group": "roots--5c6aaa595c",
   "answer": "6",
   "text": "<p>Найдите значение выражения $\\sqrt{1{,}2} \\cdot \\sqrt{30}$.</p>",
   "steps": [
    "$\\sqrt{\\frac{6}{5}} = \\frac{\\sqrt{30}}{5}$.",
    "$\\frac{\\sqrt{30}}{5} \\cdot \\sqrt{30} = 6$."
   ]
  },
  {
   "id": "16.fipi.6FF379",
   "fipi": "6FF379",
   "group": "powers--b1c428cd7c",
   "answer": "2000",
   "text": "<p>Найдите значение выражения $\\dfrac{1{,}2 \\cdot {10}^{2}}{6 \\cdot {10}^{-2}}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{6}{5} \\cdot 100 = 120$.",
    "$6 \\cdot \\frac{1}{100} = \\frac{3}{50}$.",
    "$\\frac{1}{\\frac{3}{50}} = \\frac{50}{3}$.",
    "$120 \\cdot \\frac{50}{3} = 2000$."
   ]
  },
  {
   "id": "16.fipi.70117B",
   "fipi": "70117B",
   "group": "roots--5c6aaa595c",
   "answer": "9",
   "text": "<p>Найдите значение выражения  $\\sqrt{6} \\cdot \\sqrt{13{,}5}$.</p>",
   "steps": [
    "$\\sqrt{\\frac{27}{2}} = \\frac{3 \\cdot \\sqrt{6}}{2}$.",
    "$\\sqrt{6} \\cdot \\frac{3 \\cdot \\sqrt{6}}{2} = 9$."
   ]
  },
  {
   "id": "16.fipi.702853",
   "fipi": "702853",
   "group": "roots--421bed994c",
   "answer": "0,5",
   "text": "<p>Найдите значение выражения $\\dfrac{6}{{\\left(2\\sqrt{3}\\right)}^{2}}$.</p>",
   "steps": [
    "$\\left(2 \\cdot \\sqrt{3}\\right)^{2} = 12$.",
    "$6 \\cdot \\frac{1}{12} = \\frac{1}{2}$.",
    "$\\frac{1}{2} = 0{,}5$."
   ]
  },
  {
   "id": "16.fipi.7028BA",
   "fipi": "7028BA",
   "group": "powers--1180037d58",
   "answer": "81",
   "text": "<p>Найдите значение выражения $\\dfrac{{3}^{- 9} \\cdot {3}^{3}}{{3}^{- 10}}$. </p>",
   "steps": [
    "$3^{3} = 27$.",
    "$\\frac{1}{19683} \\cdot 27 = \\frac{1}{729}$.",
    "$\\frac{1}{\\frac{1}{59049}} = 59049$.",
    "$\\frac{1}{729} \\cdot 59049 = 81$."
   ]
  },
  {
   "id": "16.fipi.70A125",
   "fipi": "70A125",
   "group": "powers--1180037d58",
   "answer": "256",
   "text": "<p>Найдите значение выражения $\\dfrac{{4}^{- 6} \\cdot {4}^{3}}{{4}^{- 7}}$.</p>",
   "steps": [
    "$4^{3} = 64$.",
    "$\\frac{1}{4096} \\cdot 64 = \\frac{1}{64}$.",
    "$\\frac{1}{\\frac{1}{16384}} = 16384$.",
    "$\\frac{1}{64} \\cdot 16384 = 256$."
   ]
  },
  {
   "id": "16.fipi.7216C5",
   "fipi": "7216C5",
   "group": "powers--76d26d1d02",
   "answer": "4",
   "text": "<p>Найдите значение выражения  $\\dfrac{{8}^{3}}{{2}^{3}}:{4}^{2}$. </p>",
   "steps": [
    "$8^{3} = 512$.",
    "$2^{3} = 8$.",
    "$512 \\cdot \\frac{1}{8} = 64$.",
    "$4^{2} = 16$.",
    "$64 \\cdot \\frac{1}{16} = 4$."
   ]
  },
  {
   "id": "16.fipi.72ACA3",
   "fipi": "72ACA3",
   "group": "trig--a44f415400",
   "answer": "-0,2",
   "text": "<p>Найдите $\\operatorname{tg} \\alpha$, если $\\sin \\alpha = \\dfrac{1}{\\sqrt{26}}$ и $90^\\circ\\lt\\alpha \\lt180^\\circ$.</p>",
   "steps": [
    "По условию $\\sin\\alpha = \\frac{\\sqrt{26}}{26}$, а угол лежит между $90^\\circ$ и $180^\\circ$.",
    "$(\\cos\\alpha)^2 = 1 - \\left(\\frac{\\sqrt{26}}{26}\\right)^2 = \\frac{25}{26}$.",
    "По знаку в указанной четверти $\\cos\\alpha = - \\frac{5 \\sqrt{26}}{26}$.",
    "Подставляем числитель и знаменатель: $\\operatorname{tg}\\alpha = \\dfrac{\\frac{\\sqrt{26}}{26}}{- \\frac{5 \\sqrt{26}}{26}}$.",
    "С учётом знака в указанном интервале $\\operatorname{tg}\\alpha = -0{,}2$."
   ]
  },
  {
   "id": "16.fipi.72F32E",
   "fipi": "72F32E",
   "group": "roots--7f99b09cc4",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{11 \\cdot 35}}{\\sqrt{7 \\cdot 55}}$.</p>",
   "steps": [
    "$11 \\cdot 35 = 385$.",
    "$7 \\cdot 55 = 385$.",
    "$\\frac{1}{\\sqrt{385}} = \\frac{\\sqrt{385}}{385}$.",
    "$\\sqrt{385} \\cdot \\frac{\\sqrt{385}}{385} = 1$."
   ]
  },
  {
   "id": "16.fipi.753212",
   "fipi": "753212",
   "group": "powers--2b04a60e2c",
   "answer": "240",
   "text": "<p>Найдите значение выражения $39 \\cdot 10 - 1{,}5 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$39 \\cdot 10 = 390$.",
    "$10^{2} = 100$.",
    "$\\left(- \\frac{3}{2}\\right) \\cdot 100 = -150$.",
    "$390 - 150 = 240$."
   ]
  },
  {
   "id": "16.fipi.757A87",
   "fipi": "757A87",
   "group": "powers--65c501b17c",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\dfrac{{18}^{22}}{{3}^{24} \\cdot {6}^{20}}$.</p>",
   "steps": [
    "$18^{22} = 4130428534112329328517709824$.",
    "$3^{24} = 282429536481$.",
    "$6^{20} = 3656158440062976$.",
    "$282429536481 \\cdot 3656158440062976 = 1032607133528082332129427456$.",
    "$4130428534112329328517709824 \\cdot \\frac{1}{1032607133528082332129427456} = 4$."
   ]
  },
  {
   "id": "16.fipi.7593FC",
   "fipi": "7593FC",
   "group": "powers--2b04a60e2c",
   "answer": "0,9",
   "text": "<p>Найдите значение выражения $(5 \\cdot {10}^{-3}) \\cdot (1{,}8 \\cdot {10}^{2})$.</p>",
   "steps": [
    "$5 \\cdot \\frac{1}{1000} = \\frac{1}{200}$.",
    "$10^{2} = 100$.",
    "$\\frac{9}{5} \\cdot 100 = 180$.",
    "$\\frac{1}{200} \\cdot 180 = \\frac{9}{10}$.",
    "$\\frac{9}{10} = 0{,}9$."
   ]
  },
  {
   "id": "16.fipi.75B2FE",
   "fipi": "75B2FE",
   "group": "logs--6e82e0fc45",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{7} 0{,}5 + \\log_{7} 98$. </p>",
   "steps": [
    "$\\log_{7}\\left(\\frac{1}{2}\\right) = - \\frac{\\ln\\left(2\\right)}{\\ln\\left(7\\right)}$.",
    "$\\log_{7}\\left(98\\right) = \\frac{\\ln\\left(98\\right)}{\\ln\\left(7\\right)}$.",
    "$- \\frac{\\ln\\left(2\\right)}{\\ln\\left(7\\right)} + \\frac{\\ln\\left(98\\right)}{\\ln\\left(7\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.75CEA4",
   "fipi": "75CEA4",
   "group": "powers--2b04a60e2c",
   "answer": "830,2",
   "text": "<p>Найдите значение выражения  $3 \\cdot {10}^{1} + 8 \\cdot {10}^{2} + 2 \\cdot {10}^{- 1}$.</p>",
   "steps": [
    "$10^{1} = 10$.",
    "$3 \\cdot 10 = 30$.",
    "$10^{2} = 100$.",
    "$8 \\cdot 100 = 800$.",
    "$30 + 800 = 830$.",
    "$2 \\cdot \\frac{1}{10} = \\frac{1}{5}$.",
    "$830 + \\frac{1}{5} = \\frac{4151}{5}$.",
    "$\\frac{4151}{5} = 830{,}2$."
   ]
  },
  {
   "id": "16.fipi.75DF0B",
   "fipi": "75DF0B",
   "group": "powers--2b04a60e2c",
   "answer": "0,56",
   "text": "<p>Найдите значение выражения $(4 \\cdot {10}^{-6}) \\cdot (1{,}4 \\cdot {10}^{5})$.</p>",
   "steps": [
    "$4 \\cdot \\frac{1}{1000000} = \\frac{1}{250000}$.",
    "$10^{5} = 100000$.",
    "$\\frac{7}{5} \\cdot 100000 = 140000$.",
    "$\\frac{1}{250000} \\cdot 140000 = \\frac{14}{25}$.",
    "$\\frac{14}{25} = 0{,}56$."
   ]
  },
  {
   "id": "16.fipi.76BE3B",
   "fipi": "76BE3B",
   "group": "powers--2b04a60e2c",
   "answer": "0,0055",
   "text": "<p>Найдите значение выражения $(5 \\cdot {10}^{-5}) \\cdot (1{,}1 \\cdot {10}^{2})$.</p>",
   "steps": [
    "$5 \\cdot \\frac{1}{100000} = \\frac{1}{20000}$.",
    "$10^{2} = 100$.",
    "$\\frac{11}{10} \\cdot 100 = 110$.",
    "$\\frac{1}{20000} \\cdot 110 = \\frac{11}{2000}$.",
    "$\\frac{11}{2000} = 0{,}0055$."
   ]
  },
  {
   "id": "16.fipi.76D122",
   "fipi": "76D122",
   "group": "roots--7f99b09cc4",
   "answer": "20",
   "text": "<p>Найдите значение выражения $\\dfrac{4\\sqrt{75}}{\\sqrt{3}}$. </p>",
   "steps": [
    "$\\sqrt{75} = 5 \\cdot \\sqrt{3}$.",
    "$4 \\cdot 5 \\cdot \\sqrt{3} = 20 \\cdot \\sqrt{3}$.",
    "$\\frac{1}{\\sqrt{3}} = \\frac{\\sqrt{3}}{3}$.",
    "$20 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{3} = 20$."
   ]
  },
  {
   "id": "16.fipi.76DBC8",
   "fipi": "76DBC8",
   "group": "logs--0f372f3073",
   "answer": "625",
   "text": "<p>Найдите значение выражения  ${7}^{4\\log_{7} 5}$.</p>",
   "steps": [
    "$\\log_{7}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{\\ln\\left(7\\right)}$.",
    "$4 \\cdot \\frac{\\ln\\left(5\\right)}{\\ln\\left(7\\right)} = \\frac{4 \\cdot \\ln\\left(5\\right)}{\\ln\\left(7\\right)}$.",
    "$7^{\\frac{4 \\cdot \\ln\\left(5\\right)}{\\ln\\left(7\\right)}} = 625$."
   ]
  },
  {
   "id": "16.fipi.76FF71",
   "fipi": "76FF71",
   "group": "powers--2b04a60e2c",
   "answer": "40000",
   "text": "<p>Найдите значение выражения $(5{,}2 \\cdot {10}^{2}):(1{,}3 \\cdot {10}^{-2})$.</p> <p> </p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{26}{5} \\cdot 100 = 520$.",
    "$\\frac{13}{10} \\cdot \\frac{1}{100} = \\frac{13}{1000}$.",
    "$\\frac{1}{\\frac{13}{1000}} = \\frac{1000}{13}$.",
    "$520 \\cdot \\frac{1000}{13} = 40000$."
   ]
  },
  {
   "id": "16.fipi.770850",
   "fipi": "770850",
   "group": "roots--421bed994c",
   "answer": "1,6",
   "text": "<p>Найдите значение выражения $\\dfrac{{(4\\sqrt{3})}^{2}}{30}$.</p>",
   "steps": [
    "$\\left(4 \\cdot \\sqrt{3}\\right)^{2} = 48$.",
    "$48 \\cdot \\frac{1}{30} = \\frac{8}{5}$.",
    "$\\frac{8}{5} = 1{,}6$."
   ]
  },
  {
   "id": "16.fipi.772514",
   "fipi": "772514",
   "group": "logs--236ba03f89",
   "answer": "3",
   "text": "<p>Найдите значение выражения  $\\log_{4} 320 - \\log_{4} 5$.</p>",
   "steps": [
    "$\\log_{4}\\left(320\\right) = \\ln\\left(320^{\\frac{1}{\\ln\\left(4\\right)}}\\right)$.",
    "$\\log_{4}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{2 \\cdot \\ln\\left(2\\right)}$.",
    "$- \\frac{\\ln\\left(5\\right)}{2 \\cdot \\ln\\left(2\\right)} = - \\frac{\\ln\\left(5\\right)}{\\ln\\left(4\\right)}$.",
    "$\\ln\\left(320^{\\frac{1}{\\ln\\left(4\\right)}}\\right) - \\frac{\\ln\\left(5\\right)}{\\ln\\left(4\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.78720B",
   "fipi": "78720B",
   "group": "roots--5c6aaa595c",
   "answer": "9",
   "text": "<p>Найдите значение выражения  $\\sqrt{18} \\cdot \\sqrt{4{,}5}$.</p>",
   "steps": [
    "$\\sqrt{18} = 3 \\cdot \\sqrt{2}$.",
    "$\\sqrt{\\frac{9}{2}} = \\frac{3 \\cdot \\sqrt{2}}{2}$.",
    "$3 \\cdot \\sqrt{2} \\cdot \\frac{3 \\cdot \\sqrt{2}}{2} = 9$."
   ]
  },
  {
   "id": "16.fipi.794E81",
   "fipi": "794E81",
   "group": "powers--1180037d58",
   "answer": "243",
   "text": "<p>Найдите значение выражения  $\\dfrac{{3}^{- 5} \\cdot {3}^{4}}{{3}^{- 6}}$.</p>",
   "steps": [
    "$3^{4} = 81$.",
    "$\\frac{1}{243} \\cdot 81 = \\frac{1}{3}$.",
    "$\\frac{1}{\\frac{1}{729}} = 729$.",
    "$\\frac{1}{3} \\cdot 729 = 243$."
   ]
  },
  {
   "id": "16.fipi.797D8A",
   "fipi": "797D8A",
   "group": "logs--6e82e0fc45",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\log_{6} 18 + \\log_{6} 72$.</p> <p> </p>",
   "steps": [
    "$\\log_{6}\\left(18\\right) = \\frac{\\ln\\left(18\\right)}{\\ln\\left(6\\right)}$.",
    "$\\log_{6}\\left(72\\right) = \\frac{\\ln\\left(72\\right)}{\\ln\\left(6\\right)}$.",
    "$\\frac{\\ln\\left(18\\right)}{\\ln\\left(6\\right)} + \\frac{\\ln\\left(72\\right)}{\\ln\\left(6\\right)} = 4$."
   ]
  },
  {
   "id": "16.fipi.79EDF2",
   "fipi": "79EDF2",
   "group": "powers--b1c428cd7c",
   "answer": "400",
   "text": "<p>Найдите значение выражения $\\dfrac{2{,}4 \\cdot {10}^{2}}{6 \\cdot {10}^{-1}}\\,$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{12}{5} \\cdot 100 = 240$.",
    "$6 \\cdot \\frac{1}{10} = \\frac{3}{5}$.",
    "$\\frac{1}{\\frac{3}{5}} = \\frac{5}{3}$.",
    "$240 \\cdot \\frac{5}{3} = 400$."
   ]
  },
  {
   "id": "16.fipi.7A072B",
   "fipi": "7A072B",
   "group": "roots--7f99b09cc4",
   "answer": "6",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{27} \\cdot \\sqrt{8}}{\\sqrt{6}}$.</p>",
   "steps": [
    "$\\sqrt{27} = 3 \\cdot \\sqrt{3}$.",
    "$\\sqrt{8} = 2 \\cdot \\sqrt{2}$.",
    "$3 \\cdot \\sqrt{3} \\cdot 2 \\cdot \\sqrt{2} = 6 \\cdot \\sqrt{6}$.",
    "$\\frac{1}{\\sqrt{6}} = \\frac{\\sqrt{6}}{6}$.",
    "$6 \\cdot \\sqrt{6} \\cdot \\frac{\\sqrt{6}}{6} = 6$."
   ]
  },
  {
   "id": "16.fipi.7A83A9",
   "fipi": "7A83A9",
   "group": "powers--65c501b17c",
   "answer": "72",
   "text": "<p>Найдите значение выражения $\\dfrac{{8}^{10} \\cdot {3}^{11}}{{24}^{9}}$.</p>",
   "steps": [
    "$8^{10} = 1073741824$.",
    "$3^{11} = 177147$.",
    "$1073741824 \\cdot 177147 = 190210142896128$.",
    "$24^{9} = 2641807540224$.",
    "$190210142896128 \\cdot \\frac{1}{2641807540224} = 72$."
   ]
  },
  {
   "id": "16.fipi.7AC7F4",
   "fipi": "7AC7F4",
   "group": "roots--32eef58dcd",
   "answer": "9",
   "text": "<p>Найдите значение выражения  $(2\\sqrt{5} - \\sqrt{11})(2\\sqrt{5} + \\sqrt{11})$.</p>",
   "steps": [
    "$2 \\cdot \\sqrt{5} - \\sqrt{11} = - \\sqrt{11} + 2 \\cdot \\sqrt{5}$.",
    "$2 \\cdot \\sqrt{5} + \\sqrt{11} = \\sqrt{11} + 2 \\cdot \\sqrt{5}$.",
    "$\\left(- \\sqrt{11} + 2 \\cdot \\sqrt{5}\\right) \\cdot \\left(\\sqrt{11} + 2 \\cdot \\sqrt{5}\\right) = 9$."
   ]
  },
  {
   "id": "16.fipi.7B444F",
   "fipi": "7B444F",
   "group": "roots--7f99b09cc4",
   "answer": "7",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{392}}{\\sqrt{8}}\\,$.</p>",
   "steps": [
    "$\\sqrt{392} = 14 \\cdot \\sqrt{2}$.",
    "$\\sqrt{8} = 2 \\cdot \\sqrt{2}$.",
    "$\\frac{1}{2 \\cdot \\sqrt{2}} = \\frac{\\sqrt{2}}{4}$.",
    "$14 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{4} = 7$."
   ]
  },
  {
   "id": "16.fipi.7C476B",
   "fipi": "7C476B",
   "group": "powers--2b04a60e2c",
   "answer": "360,5",
   "text": "<p>Найдите значение выражения  $6 \\cdot {10}^{1} + 5 \\cdot {10}^{- 1} + 3 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$10^{1} = 10$.",
    "$6 \\cdot 10 = 60$.",
    "$5 \\cdot \\frac{1}{10} = \\frac{1}{2}$.",
    "$60 + \\frac{1}{2} = \\frac{121}{2}$.",
    "$10^{2} = 100$.",
    "$3 \\cdot 100 = 300$.",
    "$\\frac{121}{2} + 300 = \\frac{721}{2}$.",
    "$\\frac{721}{2} = 360{,}5$."
   ]
  },
  {
   "id": "16.fipi.7C59C9",
   "fipi": "7C59C9",
   "group": "logs--0f372f3073",
   "answer": "32",
   "text": "<p>Найдите значение выражения ${7}^{5\\log_{7} 2}$. </p>",
   "steps": [
    "$\\log_{7}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(7\\right)}$.",
    "$5 \\cdot \\frac{\\ln\\left(2\\right)}{\\ln\\left(7\\right)} = \\frac{5 \\cdot \\ln\\left(2\\right)}{\\ln\\left(7\\right)}$.",
    "$7^{\\frac{5 \\cdot \\ln\\left(2\\right)}{\\ln\\left(7\\right)}} = 32$."
   ]
  },
  {
   "id": "16.fipi.7D3D14",
   "fipi": "7D3D14",
   "group": "powers--1180037d58",
   "answer": "243",
   "text": "<p>Найдите значение выражения  $\\dfrac{{3}^{- 4} \\cdot {3}^{2}}{{3}^{- 7}}$.</p>",
   "steps": [
    "$3^{2} = 9$.",
    "$\\frac{1}{81} \\cdot 9 = \\frac{1}{9}$.",
    "$\\frac{1}{\\frac{1}{2187}} = 2187$.",
    "$\\frac{1}{9} \\cdot 2187 = 243$."
   ]
  },
  {
   "id": "16.fipi.7D6578",
   "fipi": "7D6578",
   "group": "roots--32eef58dcd",
   "answer": "-10",
   "text": "<p>Найдите значение выражения  $(\\sqrt{2} - 2\\sqrt{3})(\\sqrt{2} + 2\\sqrt{3})$.</p>",
   "steps": [
    "$\\left(\\sqrt{2} - 2 \\cdot \\sqrt{3}\\right) \\cdot \\left(\\sqrt{2} + 2 \\cdot \\sqrt{3}\\right) = -10$."
   ]
  },
  {
   "id": "16.fipi.7F4FD0",
   "fipi": "7F4FD0",
   "group": "powers--2b04a60e2c",
   "answer": "9600",
   "text": "<p>Найдите значение выражения $(4 \\cdot {10}^{4}) \\cdot (2{,}4 \\cdot {10}^{-1})$. </p>",
   "steps": [
    "$10^{4} = 10000$.",
    "$4 \\cdot 10000 = 40000$.",
    "$\\frac{12}{5} \\cdot \\frac{1}{10} = \\frac{6}{25}$.",
    "$40000 \\cdot \\frac{6}{25} = 9600$."
   ]
  },
  {
   "id": "16.fipi.801C59",
   "fipi": "801C59",
   "group": "roots--32eef58dcd",
   "answer": "83",
   "text": "<p>Найдите значение выражения $(3\\sqrt{11} - 4)(3\\sqrt{11} + 4)\\,$.</p>",
   "steps": [
    "$3 \\cdot \\sqrt{11} - 4 = -4 + 3 \\cdot \\sqrt{11}$.",
    "$3 \\cdot \\sqrt{11} + 4 = 4 + 3 \\cdot \\sqrt{11}$.",
    "$\\left(-4 + 3 \\cdot \\sqrt{11}\\right) \\cdot \\left(4 + 3 \\cdot \\sqrt{11}\\right) = 83$."
   ]
  },
  {
   "id": "16.fipi.8042C9",
   "fipi": "8042C9",
   "group": "powers--76d26d1d02",
   "answer": "49",
   "text": "<p>Найдите значение выражения  $\\dfrac{{49}^{2}}{{7}^{2}}$.</p>",
   "steps": [
    "$49^{2} = 2401$.",
    "$7^{2} = 49$.",
    "$2401 \\cdot \\frac{1}{49} = 49$."
   ]
  },
  {
   "id": "16.fipi.806AA5",
   "fipi": "806AA5",
   "group": "logs--236ba03f89",
   "answer": "2",
   "text": "<p>Найдите значение выражения  $\\log_{3} 117 - \\log_{3} 13$.</p>",
   "steps": [
    "$\\log_{3}\\left(117\\right) = \\frac{\\ln\\left(117\\right)}{\\ln\\left(3\\right)}$.",
    "$\\log_{3}\\left(13\\right) = \\frac{\\ln\\left(13\\right)}{\\ln\\left(3\\right)}$.",
    "$\\frac{\\ln\\left(117\\right)}{\\ln\\left(3\\right)} - \\frac{\\ln\\left(13\\right)}{\\ln\\left(3\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.807906",
   "fipi": "807906",
   "group": "logs--0f372f3073",
   "answer": "0,25",
   "text": "<p>Найдите значение выражения  ${7}^{- 2\\log_{7} 2}$.</p>",
   "steps": [
    "$\\log_{7}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(7\\right)}$.",
    "$- 2 \\cdot \\frac{\\ln\\left(2\\right)}{\\ln\\left(7\\right)} = - \\frac{2 \\cdot \\ln\\left(2\\right)}{\\ln\\left(7\\right)}$.",
    "$7^{- \\frac{2 \\cdot \\ln\\left(2\\right)}{\\ln\\left(7\\right)}} = \\frac{1}{4}$.",
    "$\\frac{1}{4} = 0{,}25$."
   ]
  },
  {
   "id": "16.fipi.80DB83",
   "fipi": "80DB83",
   "group": "trig--66a5fc75bd",
   "answer": "0,4",
   "text": "<p>Найдите $\\sin \\alpha \\,$, если $\\cos \\alpha = \\dfrac{\\sqrt{21}}{5}$ и $0^\\circ\\lt\\alpha \\lt90^\\circ$.</p>",
   "steps": [
    "По условию $\\cos\\alpha = \\frac{\\sqrt{21}}{5}$, а угол лежит между $0^\\circ$ и $90^\\circ$.",
    "По основному тождеству $(\\sin\\alpha)^2 = 1 - \\left(\\frac{\\sqrt{21}}{5}\\right)^2 = \\frac{4}{25}$.",
    "С учётом знака в указанном интервале $\\sin\\alpha = 0{,}4$."
   ]
  },
  {
   "id": "16.fipi.812554",
   "fipi": "812554",
   "group": "powers--76d26d1d02",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\dfrac{{2}^{12}}{{4}^{2}}:{8}^{2}$.</p>",
   "steps": [
    "$2^{12} = 4096$.",
    "$4^{2} = 16$.",
    "$4096 \\cdot \\frac{1}{16} = 256$.",
    "$8^{2} = 64$.",
    "$256 \\cdot \\frac{1}{64} = 4$."
   ]
  },
  {
   "id": "16.fipi.82409E",
   "fipi": "82409E",
   "group": "powers--76d26d1d02",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\dfrac{{9}^{8}}{{3}^{9}}:{27}^{2}$.</p>",
   "steps": [
    "$9^{8} = 43046721$.",
    "$3^{9} = 19683$.",
    "$43046721 \\cdot \\frac{1}{19683} = 2187$.",
    "$27^{2} = 729$.",
    "$2187 \\cdot \\frac{1}{729} = 3$."
   ]
  },
  {
   "id": "16.fipi.825EFC",
   "fipi": "825EFC",
   "group": "powers--0e66b49d04",
   "answer": "1",
   "text": "<p>Найдите значение выражения <sub><img src=\"ege-base-fipi-img/825EFC_1.gif\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></sub></p>",
   "steps": [
    "2·log₂($\\dfrac{1}{2}$) + 3·log₃3 = −2 + 3"
   ]
  },
  {
   "id": "16.fipi.8291C0",
   "fipi": "8291C0",
   "group": "roots--32eef58dcd",
   "answer": "5",
   "text": "<p>Найдите значение выражения  $(\\sqrt{17} - 2\\sqrt{3})(\\sqrt{17} + 2\\sqrt{3})$.</p>",
   "steps": [
    "$\\left(\\sqrt{17} - 2 \\cdot \\sqrt{3}\\right) \\cdot \\left(\\sqrt{17} + 2 \\cdot \\sqrt{3}\\right) = 5$."
   ]
  },
  {
   "id": "16.fipi.833113",
   "fipi": "833113",
   "group": "powers--1180037d58",
   "answer": "9",
   "text": "<p>Найдите значение выражения ${3}^{-4} \\cdot \\dfrac{{3}^{3}}{{3}^{-3}}$. </p>",
   "steps": [
    "$3^{3} = 27$.",
    "$\\frac{1}{\\frac{1}{27}} = 27$.",
    "$27 \\cdot 27 = 729$.",
    "$\\frac{1}{81} \\cdot 729 = 9$."
   ]
  },
  {
   "id": "16.fipi.846A96",
   "fipi": "846A96",
   "group": "logs--0f372f3073",
   "answer": "180",
   "text": "<p>Найдите значение выражения ${6}^{{2 + \\log}_{6}5}$. </p>",
   "steps": [
    "$\\log_{6}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{\\ln\\left(6\\right)}$.",
    "$2 + \\frac{\\ln\\left(5\\right)}{\\ln\\left(6\\right)} = \\frac{\\ln\\left(180\\right)}{\\ln\\left(6\\right)}$.",
    "$6^{\\frac{\\ln\\left(180\\right)}{\\ln\\left(6\\right)}} = 180$."
   ]
  },
  {
   "id": "16.fipi.863C90",
   "fipi": "863C90",
   "group": "powers--65c501b17c",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\dfrac{{3}^{4} \\cdot {5}^{5}}{{15}^{4}}$.</p>",
   "steps": [
    "$3^{4} = 81$.",
    "$5^{5} = 3125$.",
    "$81 \\cdot 3125 = 253125$.",
    "$15^{4} = 50625$.",
    "$253125 \\cdot \\frac{1}{50625} = 5$."
   ]
  },
  {
   "id": "16.fipi.867C66",
   "fipi": "867C66",
   "group": "logs--236ba03f89",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\log_{2} 80 - \\log_{2} 5$. </p>",
   "steps": [
    "$\\log_{2}\\left(80\\right) = \\frac{\\ln\\left(80\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(80\\right)}{\\ln\\left(2\\right)} - \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)} = 4$."
   ]
  },
  {
   "id": "16.fipi.86929E",
   "fipi": "86929E",
   "group": "roots--421bed994c",
   "answer": "2,5",
   "text": "<p>Найдите значение выражения $\\dfrac{{(4\\sqrt{5})}^{2}}{32}\\,$.</p>",
   "steps": [
    "$\\left(4 \\cdot \\sqrt{5}\\right)^{2} = 80$.",
    "$80 \\cdot \\frac{1}{32} = \\frac{5}{2}$.",
    "$\\frac{5}{2} = 2{,}5$."
   ]
  },
  {
   "id": "16.fipi.86C8CA",
   "fipi": "86C8CA",
   "group": "powers--2b04a60e2c",
   "answer": "6340",
   "text": "<p>Найдите значение выражения $9{,}4 \\cdot {10}^{2} + 5{,}4 \\cdot {10}^{3}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{47}{5} \\cdot 100 = 940$.",
    "$10^{3} = 1000$.",
    "$\\frac{27}{5} \\cdot 1000 = 5400$.",
    "$940 + 5400 = 6340$."
   ]
  },
  {
   "id": "16.fipi.86FA83",
   "fipi": "86FA83",
   "group": "logs--6e82e0fc45",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{15} 5 + \\log_{15} 45$.</p> <p> </p>",
   "steps": [
    "$\\log_{15}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{\\ln\\left(15\\right)}$.",
    "$\\log_{15}\\left(45\\right) = \\frac{\\ln\\left(45\\right)}{\\ln\\left(15\\right)}$.",
    "$\\frac{\\ln\\left(5\\right)}{\\ln\\left(15\\right)} + \\frac{\\ln\\left(45\\right)}{\\ln\\left(15\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.87F9AF",
   "fipi": "87F9AF",
   "group": "logs--0f372f3073",
   "answer": "9",
   "text": "<p>Найдите значение выражения ${7}^{2\\log_{7} 3}$.</p>",
   "steps": [
    "$\\log_{7}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(7\\right)}$.",
    "$2 \\cdot \\frac{\\ln\\left(3\\right)}{\\ln\\left(7\\right)} = \\frac{2 \\cdot \\ln\\left(3\\right)}{\\ln\\left(7\\right)}$.",
    "$7^{\\frac{2 \\cdot \\ln\\left(3\\right)}{\\ln\\left(7\\right)}} = 9$."
   ]
  },
  {
   "id": "16.fipi.8848C8",
   "fipi": "8848C8",
   "group": "powers--e0e5f1fdaa",
   "answer": "81",
   "text": "<p>Найдите значение выражения $\\dfrac{{({9}^{-3})}^{2}}{{9}^{-8}}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{729}\\right)^{2} = \\frac{1}{531441}$.",
    "$\\frac{1}{\\frac{1}{43046721}} = 43046721$.",
    "$\\frac{1}{531441} \\cdot 43046721 = 81$."
   ]
  },
  {
   "id": "16.fipi.894299",
   "fipi": "894299",
   "group": "powers--b1c428cd7c",
   "answer": "3000",
   "text": "<p>Найдите значение выражения $\\dfrac{2{,}7 \\cdot {10}^{2}}{9 \\cdot {10}^{-2}}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{27}{10} \\cdot 100 = 270$.",
    "$9 \\cdot \\frac{1}{100} = \\frac{9}{100}$.",
    "$\\frac{1}{\\frac{9}{100}} = \\frac{100}{9}$.",
    "$270 \\cdot \\frac{100}{9} = 3000$."
   ]
  },
  {
   "id": "16.fipi.8982AA",
   "fipi": "8982AA",
   "group": "logs--6e82e0fc45",
   "answer": "3",
   "text": "<p>Найдите значение выражения  $\\log_{4} 12{,}8 + \\log_{4} 5$.</p>",
   "steps": [
    "$\\log_{4}\\left(\\frac{64}{5}\\right) = \\ln\\left(\\left(\\frac{64}{5}\\right)^{\\frac{1}{\\ln\\left(4\\right)}}\\right)$.",
    "$\\log_{4}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{2 \\cdot \\ln\\left(2\\right)}$.",
    "$\\ln\\left(\\left(\\frac{64}{5}\\right)^{\\frac{1}{\\ln\\left(4\\right)}}\\right) + \\frac{\\ln\\left(5\\right)}{2 \\cdot \\ln\\left(2\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.89A959",
   "fipi": "89A959",
   "group": "logs--6e82e0fc45",
   "answer": "2",
   "text": "<p>Найдите значение выражения  $\\log_{2} 0{,}2 + \\log_{2} 20$.</p>",
   "steps": [
    "$\\log_{2}\\left(\\frac{1}{5}\\right) = - \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(20\\right) = \\frac{\\ln\\left(20\\right)}{\\ln\\left(2\\right)}$.",
    "$- \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)} + \\frac{\\ln\\left(20\\right)}{\\ln\\left(2\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.89DA1E",
   "fipi": "89DA1E",
   "group": "powers--0e66b49d04",
   "answer": "15",
   "text": "<p>Найдите значение выражения <sub><div class=\"ege-fig\"><img src=\"ege-base-fipi-img/89DA1E_1.gif\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></div></sub></p>",
   "steps": [
    "√125·√27/√15 = √225"
   ]
  },
  {
   "id": "16.fipi.8A1A71",
   "fipi": "8A1A71",
   "group": "roots--32eef58dcd",
   "answer": "15",
   "text": "<p>Найдите значение выражения  $(4\\sqrt{2} - \\sqrt{17})(4\\sqrt{2} + \\sqrt{17})$.</p>",
   "steps": [
    "$4 \\cdot \\sqrt{2} - \\sqrt{17} = - \\sqrt{17} + 4 \\cdot \\sqrt{2}$.",
    "$4 \\cdot \\sqrt{2} + \\sqrt{17} = \\sqrt{17} + 4 \\cdot \\sqrt{2}$.",
    "$\\left(- \\sqrt{17} + 4 \\cdot \\sqrt{2}\\right) \\cdot \\left(\\sqrt{17} + 4 \\cdot \\sqrt{2}\\right) = 15$."
   ]
  },
  {
   "id": "16.fipi.8A71A0",
   "fipi": "8A71A0",
   "group": "powers--76d26d1d02",
   "answer": "64",
   "text": "<p>Найдите значение выражения  $\\dfrac{{4}^{12}}{{64}^{3}}$.</p>",
   "steps": [
    "$4^{12} = 16777216$.",
    "$64^{3} = 262144$.",
    "$16777216 \\cdot \\frac{1}{262144} = 64$."
   ]
  },
  {
   "id": "16.fipi.8A9A85",
   "fipi": "8A9A85",
   "group": "powers--1180037d58",
   "answer": "49",
   "text": "<p>Найдите значение выражения ${7}^{-3} \\cdot \\dfrac{{7}^{4}}{{7}^{-1}}$. </p>",
   "steps": [
    "$7^{4} = 2401$.",
    "$\\frac{1}{\\frac{1}{7}} = 7$.",
    "$2401 \\cdot 7 = 16807$.",
    "$\\frac{1}{343} \\cdot 16807 = 49$."
   ]
  },
  {
   "id": "16.fipi.8AA9EF",
   "fipi": "8AA9EF",
   "group": "powers--b1c428cd7c",
   "answer": "3000",
   "text": "<p>Найдите значение выражения $\\dfrac{1{,}2 \\cdot {10}^{2}}{4 \\cdot {10}^{-2}}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{6}{5} \\cdot 100 = 120$.",
    "$4 \\cdot \\frac{1}{100} = \\frac{1}{25}$.",
    "$\\frac{1}{\\frac{1}{25}} = 25$.",
    "$120 \\cdot 25 = 3000$."
   ]
  },
  {
   "id": "16.fipi.8AD612",
   "fipi": "8AD612",
   "group": "powers--1180037d58",
   "answer": "81",
   "text": "<p>Найдите значение выражения $\\dfrac{{3}^{- 7} \\cdot {3}^{2}}{{3}^{- 9}}$. </p>",
   "steps": [
    "$3^{2} = 9$.",
    "$\\frac{1}{2187} \\cdot 9 = \\frac{1}{243}$.",
    "$\\frac{1}{\\frac{1}{19683}} = 19683$.",
    "$\\frac{1}{243} \\cdot 19683 = 81$."
   ]
  },
  {
   "id": "16.fipi.8B445D",
   "fipi": "8B445D",
   "group": "logs--6e82e0fc45",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\log_{2} 0{,}2 + \\log_{2} 80$. </p>",
   "steps": [
    "$\\log_{2}\\left(\\frac{1}{5}\\right) = - \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(80\\right) = \\frac{\\ln\\left(80\\right)}{\\ln\\left(2\\right)}$.",
    "$- \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)} + \\frac{\\ln\\left(80\\right)}{\\ln\\left(2\\right)} = 4$."
   ]
  },
  {
   "id": "16.fipi.8B8A15",
   "fipi": "8B8A15",
   "group": "logs--236ba03f89",
   "answer": "7",
   "text": "<p>Найдите значение выражения $\\log_{2} 640 - \\log_{2} 5$.</p>",
   "steps": [
    "$\\log_{2}\\left(640\\right) = \\frac{\\ln\\left(640\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(640\\right)}{\\ln\\left(2\\right)} - \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)} = 7$."
   ]
  },
  {
   "id": "16.fipi.8BD31F",
   "fipi": "8BD31F",
   "group": "powers--e0e5f1fdaa",
   "answer": "81",
   "text": "<p>Найдите значение выражения $\\dfrac{{({9}^{-4})}^{2}}{{9}^{-10}}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{6561}\\right)^{2} = \\frac{1}{43046721}$.",
    "$\\frac{1}{\\frac{1}{3486784401}} = 3486784401$.",
    "$\\frac{1}{43046721} \\cdot 3486784401 = 81$."
   ]
  },
  {
   "id": "16.fipi.8BFA2E",
   "fipi": "8BFA2E",
   "group": "trig--a44f415400",
   "answer": "20",
   "text": "<p>Найдите значение выражения  $20\\sqrt{3}\\operatorname{tg} 390^\\circ$.</p>",
   "steps": [
    "$390 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{13 \\cdot \\pi}{6}$.",
    "$\\tan{\\left(\\frac{13 \\cdot \\pi}{6} \\right)} = \\frac{\\sqrt{3}}{3}$.",
    "$20 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{3} = 20$."
   ]
  },
  {
   "id": "16.fipi.8D1E24",
   "fipi": "8D1E24",
   "group": "powers--2b04a60e2c",
   "answer": "0,62",
   "text": "<p>Найдите значение выражения $(2 \\cdot {10}^{3}) \\cdot (3{,}1 \\cdot {10}^{-4})$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$2 \\cdot 1000 = 2000$.",
    "$\\frac{31}{10} \\cdot \\frac{1}{10000} = \\frac{31}{100000}$.",
    "$2000 \\cdot \\frac{31}{100000} = \\frac{31}{50}$.",
    "$\\frac{31}{50} = 0{,}62$."
   ]
  },
  {
   "id": "16.fipi.8D3CD7",
   "fipi": "8D3CD7",
   "group": "roots--5c6aaa595c",
   "answer": "8",
   "text": "<p>Найдите значение выражения  $\\sqrt{40} \\cdot \\sqrt{1{,}6}$.</p>",
   "steps": [
    "$\\sqrt{40} = 2 \\cdot \\sqrt{10}$.",
    "$\\sqrt{\\frac{8}{5}} = \\frac{2 \\cdot \\sqrt{10}}{5}$.",
    "$2 \\cdot \\sqrt{10} \\cdot \\frac{2 \\cdot \\sqrt{10}}{5} = 8$."
   ]
  },
  {
   "id": "16.fipi.8D6AA4",
   "fipi": "8D6AA4",
   "group": "roots--32eef58dcd",
   "answer": "515",
   "text": "<p>Найдите значение выражения $(6\\sqrt{15} + 5)(6\\sqrt{15} - 5)$.</p>",
   "steps": [
    "$6 \\cdot \\sqrt{15} + 5 = 5 + 6 \\cdot \\sqrt{15}$.",
    "$6 \\cdot \\sqrt{15} - 5 = -5 + 6 \\cdot \\sqrt{15}$.",
    "$\\left(5 + 6 \\cdot \\sqrt{15}\\right) \\cdot \\left(-5 + 6 \\cdot \\sqrt{15}\\right) = 515$."
   ]
  },
  {
   "id": "16.fipi.8E446F",
   "fipi": "8E446F",
   "group": "roots--32eef58dcd",
   "answer": "8",
   "text": "<p>Найдите значение выражения $(\\sqrt{17} - 3)(\\sqrt{17} + 3)$. </p>",
   "steps": [
    "$\\sqrt{17} - 3 = -3 + \\sqrt{17}$.",
    "$\\sqrt{17} + 3 = 3 + \\sqrt{17}$.",
    "$\\left(-3 + \\sqrt{17}\\right) \\cdot \\left(3 + \\sqrt{17}\\right) = 8$."
   ]
  },
  {
   "id": "16.fipi.8E4F21",
   "fipi": "8E4F21",
   "group": "roots--32eef58dcd",
   "answer": "15",
   "text": "<p>Найдите значение выражения $(\\sqrt{17} - \\sqrt{2})(\\sqrt{17} + \\sqrt{2})$.</p>",
   "steps": [
    "$\\sqrt{17} + \\sqrt{2} = \\sqrt{2} + \\sqrt{17}$.",
    "$\\left(\\sqrt{17} - \\sqrt{2}\\right) \\cdot \\left(\\sqrt{2} + \\sqrt{17}\\right) = 15$."
   ]
  },
  {
   "id": "16.fipi.8EC44D",
   "fipi": "8EC44D",
   "group": "logs--0f372f3073",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\dfrac{\\log_{5} ({11}^{6})}{2\\log_{5} 11}$. </p> <p> </p>",
   "steps": [
    "$11^{6} = 1771561$.",
    "$\\log_{5}\\left(1771561\\right) = \\frac{6 \\cdot \\ln\\left(11\\right)}{\\ln\\left(5\\right)}$.",
    "$\\log_{5}\\left(11\\right) = \\frac{\\ln\\left(11\\right)}{\\ln\\left(5\\right)}$.",
    "$2 \\cdot \\frac{\\ln\\left(11\\right)}{\\ln\\left(5\\right)} = \\frac{2 \\cdot \\ln\\left(11\\right)}{\\ln\\left(5\\right)}$.",
    "$\\frac{1}{2 \\cdot \\frac{1}{\\ln\\left(5\\right)} \\cdot \\ln\\left(11\\right)} = \\frac{\\ln\\left(5\\right)}{2 \\cdot \\ln\\left(11\\right)}$.",
    "$\\frac{6 \\cdot \\ln\\left(11\\right)}{\\ln\\left(5\\right)} \\cdot \\frac{\\ln\\left(5\\right)}{2 \\cdot \\ln\\left(11\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.8F516C",
   "fipi": "8F516C",
   "group": "roots--7f99b09cc4",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{6 \\cdot 7}}{\\sqrt{2 \\cdot 21}}$.</p>",
   "steps": [
    "$6 \\cdot 7 = 42$.",
    "$2 \\cdot 21 = 42$.",
    "$\\frac{1}{\\sqrt{42}} = \\frac{\\sqrt{42}}{42}$.",
    "$\\sqrt{42} \\cdot \\frac{\\sqrt{42}}{42} = 1$."
   ]
  },
  {
   "id": "16.fipi.902839",
   "fipi": "902839",
   "group": "powers--2b04a60e2c",
   "answer": "0,0075",
   "text": "<p>Найдите значение выражения $(3 \\cdot {10}^{-5}) \\cdot (2{,}5 \\cdot {10}^{2})$.</p>",
   "steps": [
    "$3 \\cdot \\frac{1}{100000} = \\frac{3}{100000}$.",
    "$10^{2} = 100$.",
    "$\\frac{5}{2} \\cdot 100 = 250$.",
    "$\\frac{3}{100000} \\cdot 250 = \\frac{3}{400}$.",
    "$\\frac{3}{400} = 0{,}0075$."
   ]
  },
  {
   "id": "16.fipi.90DE5C",
   "fipi": "90DE5C",
   "group": "roots--7f99b09cc4",
   "answer": "12",
   "text": "<p>Найдите значение выражения $\\dfrac{3}{2}\\sqrt{2} \\cdot \\sqrt{32}$. </p>",
   "steps": [
    "$3 \\cdot \\frac{1}{2} = \\frac{3}{2}$.",
    "$\\sqrt{32} = 4 \\cdot \\sqrt{2}$.",
    "$\\frac{3 \\cdot \\sqrt{2}}{2} \\cdot 4 \\cdot \\sqrt{2} = 12$."
   ]
  },
  {
   "id": "16.fipi.90EA43",
   "fipi": "90EA43",
   "group": "roots--32eef58dcd",
   "answer": "44",
   "text": "<p>Найдите значение выражения  $(5\\sqrt{2} - \\sqrt{6})(5\\sqrt{2} + \\sqrt{6})$.</p>",
   "steps": [
    "$5 \\cdot \\sqrt{2} - \\sqrt{6} = - \\sqrt{6} + 5 \\cdot \\sqrt{2}$.",
    "$5 \\cdot \\sqrt{2} + \\sqrt{6} = \\sqrt{6} + 5 \\cdot \\sqrt{2}$.",
    "$\\left(- \\sqrt{6} + 5 \\cdot \\sqrt{2}\\right) \\cdot \\left(\\sqrt{6} + 5 \\cdot \\sqrt{2}\\right) = 44$."
   ]
  },
  {
   "id": "16.fipi.911F87",
   "fipi": "911F87",
   "group": "powers--e0e5f1fdaa",
   "answer": "1000",
   "text": "<p>Найдите значение выражения $\\dfrac{{(0{,}1)}^{2}}{{10}^{-3}} \\cdot {10}^{2}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{10}\\right)^{2} = \\frac{1}{100}$.",
    "$\\frac{1}{\\frac{1}{1000}} = 1000$.",
    "$\\frac{1}{100} \\cdot 1000 = 10$.",
    "$10^{2} = 100$.",
    "$10 \\cdot 100 = 1000$."
   ]
  },
  {
   "id": "16.fipi.916AE9",
   "fipi": "916AE9",
   "group": "powers--e0e5f1fdaa",
   "answer": "36",
   "text": "<p>Найдите значение выражения $\\dfrac{{({6}^{- 3})}^{2}}{{6}^{- 8}}$. </p>",
   "steps": [
    "$\\left(\\frac{1}{216}\\right)^{2} = \\frac{1}{46656}$.",
    "$\\frac{1}{\\frac{1}{1679616}} = 1679616$.",
    "$\\frac{1}{46656} \\cdot 1679616 = 36$."
   ]
  },
  {
   "id": "16.fipi.916F86",
   "fipi": "916F86",
   "group": "powers--1180037d58",
   "answer": "6",
   "text": "<p>Найдите значение выражения ${6}^{-3} \\cdot \\dfrac{{6}^{6}}{{6}^{2}}\\,$.</p>",
   "steps": [
    "$6^{6} = 46656$.",
    "$6^{2} = 36$.",
    "$46656 \\cdot \\frac{1}{36} = 1296$.",
    "$\\frac{1}{216} \\cdot 1296 = 6$."
   ]
  },
  {
   "id": "16.fipi.91B0FF",
   "fipi": "91B0FF",
   "group": "logs--0f372f3073",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\dfrac{\\log_{5} ({11}^{15})}{3\\log_{5} 11}$. </p>",
   "steps": [
    "$11^{15} = 4177248169415651$.",
    "$\\log_{5}\\left(4177248169415651\\right) = \\frac{15 \\cdot \\ln\\left(11\\right)}{\\ln\\left(5\\right)}$.",
    "$\\log_{5}\\left(11\\right) = \\frac{\\ln\\left(11\\right)}{\\ln\\left(5\\right)}$.",
    "$3 \\cdot \\frac{\\ln\\left(11\\right)}{\\ln\\left(5\\right)} = \\frac{3 \\cdot \\ln\\left(11\\right)}{\\ln\\left(5\\right)}$.",
    "$\\frac{1}{3 \\cdot \\frac{1}{\\ln\\left(5\\right)} \\cdot \\ln\\left(11\\right)} = \\frac{\\ln\\left(5\\right)}{3 \\cdot \\ln\\left(11\\right)}$.",
    "$\\frac{15 \\cdot \\ln\\left(11\\right)}{\\ln\\left(5\\right)} \\cdot \\frac{\\ln\\left(5\\right)}{3 \\cdot \\ln\\left(11\\right)} = 5$."
   ]
  },
  {
   "id": "16.fipi.91C97A",
   "fipi": "91C97A",
   "group": "roots--5c6aaa595c",
   "answer": "6",
   "text": "<p>Найдите значение выражения $\\sqrt{10} \\cdot \\sqrt{3{,}6}$. </p>",
   "steps": [
    "$\\sqrt{\\frac{18}{5}} = \\frac{3 \\cdot \\sqrt{10}}{5}$.",
    "$\\sqrt{10} \\cdot \\frac{3 \\cdot \\sqrt{10}}{5} = 6$."
   ]
  },
  {
   "id": "16.fipi.91F3BF",
   "fipi": "91F3BF",
   "group": "powers--e0e5f1fdaa",
   "answer": "16",
   "text": "<p>Найдите значение выражения $\\dfrac{{({4}^{-4})}^{2}}{{4}^{-10}}\\,$.</p>",
   "steps": [
    "$\\left(\\frac{1}{256}\\right)^{2} = \\frac{1}{65536}$.",
    "$\\frac{1}{\\frac{1}{1048576}} = 1048576$.",
    "$\\frac{1}{65536} \\cdot 1048576 = 16$."
   ]
  },
  {
   "id": "16.fipi.930328",
   "fipi": "930328",
   "group": "logs--0f372f3073",
   "answer": "15",
   "text": "<p>Найдите значение выражения ${3}^{{1 + \\log}_{3}5}$.</p>",
   "steps": [
    "$\\log_{3}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)}$.",
    "$1 + \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)} = \\frac{\\ln\\left(15\\right)}{\\ln\\left(3\\right)}$.",
    "$3^{\\frac{\\ln\\left(15\\right)}{\\ln\\left(3\\right)}} = 15$."
   ]
  },
  {
   "id": "16.fipi.93AF9E",
   "fipi": "93AF9E",
   "group": "powers--1180037d58",
   "answer": "625",
   "text": "<p>Найдите значение выражения  $\\dfrac{{5}^{- 10} \\cdot {5}^{5}}{{5}^{- 9}}$.</p>",
   "steps": [
    "$5^{5} = 3125$.",
    "$\\frac{1}{9765625} \\cdot 3125 = \\frac{1}{3125}$.",
    "$\\frac{1}{\\frac{1}{1953125}} = 1953125$.",
    "$\\frac{1}{3125} \\cdot 1953125 = 625$."
   ]
  },
  {
   "id": "16.fipi.93CEA8",
   "fipi": "93CEA8",
   "group": "powers--e0e5f1fdaa",
   "answer": "-89900",
   "text": "<p>Найдите значение выражения  ${(-10)}^{5} + {(-10)}^{4} + {(-10)}^{2}$.</p>",
   "steps": [
    "$\\left(-10\\right)^{5} = -100000$.",
    "$\\left(-10\\right)^{4} = 10000$.",
    "$-100000 + 10000 = -90000$.",
    "$\\left(-10\\right)^{2} = 100$.",
    "$-90000 + 100 = -89900$."
   ]
  },
  {
   "id": "16.fipi.93EA50",
   "fipi": "93EA50",
   "group": "powers--2b04a60e2c",
   "answer": "350",
   "text": "<p>Найдите значение выражения $57 \\cdot 10 - 2{,}2 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$57 \\cdot 10 = 570$.",
    "$10^{2} = 100$.",
    "$\\left(- \\frac{11}{5}\\right) \\cdot 100 = -220$.",
    "$570 - 220 = 350$."
   ]
  },
  {
   "id": "16.fipi.9560D5",
   "fipi": "9560D5",
   "group": "roots--5c6aaa595c",
   "answer": "7",
   "text": "<p>Найдите значение выражения  $\\sqrt{14} \\cdot \\sqrt{3{,}5}$.</p>",
   "steps": [
    "$\\sqrt{\\frac{7}{2}} = \\frac{\\sqrt{14}}{2}$.",
    "$\\sqrt{14} \\cdot \\frac{\\sqrt{14}}{2} = 7$."
   ]
  },
  {
   "id": "16.fipi.96AF8D",
   "fipi": "96AF8D",
   "group": "logs--6f132def33",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\log_{3} (\\log_{3} 27)$.</p> <p> </p>",
   "steps": [
    "$\\log_{3}\\left(27\\right) = 3$.",
    "$\\log_{3}\\left(3\\right) = 1$."
   ]
  },
  {
   "id": "16.fipi.985CEA",
   "fipi": "985CEA",
   "group": "roots--7f99b09cc4",
   "answer": "0,25",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{20}}{8\\sqrt{5}}$.</p>",
   "steps": [
    "$\\sqrt{20} = 2 \\cdot \\sqrt{5}$.",
    "$\\frac{1}{8 \\cdot \\sqrt{5}} = \\frac{\\sqrt{5}}{40}$.",
    "$2 \\cdot \\sqrt{5} \\cdot \\frac{\\sqrt{5}}{40} = \\frac{1}{4}$.",
    "$\\frac{1}{4} = 0{,}25$."
   ]
  },
  {
   "id": "16.fipi.98C416",
   "fipi": "98C416",
   "group": "powers--2b04a60e2c",
   "answer": "850",
   "text": "<p>Найдите значение выражения $(5 \\cdot {10}^{5}) \\cdot (1{,}7 \\cdot {10}^{-3})$. </p>",
   "steps": [
    "$10^{5} = 100000$.",
    "$5 \\cdot 100000 = 500000$.",
    "$\\frac{17}{10} \\cdot \\frac{1}{1000} = \\frac{17}{10000}$.",
    "$500000 \\cdot \\frac{17}{10000} = 850$."
   ]
  },
  {
   "id": "16.fipi.99075A",
   "fipi": "99075A",
   "group": "roots--421bed994c",
   "answer": "6",
   "text": "<p>Найдите значение выражения  $\\sqrt{{6}^{2} \\cdot {5}^{0}}$.</p>\n<p> </p>",
   "steps": [
    "$6^{2} = 36$.",
    "$5^{0} = 1$.",
    "$36 \\cdot 1 = 36$.",
    "$\\sqrt{36} = 6$."
   ]
  },
  {
   "id": "16.fipi.990C29",
   "fipi": "990C29",
   "group": "powers--e0e5f1fdaa",
   "answer": "81",
   "text": "<p>Найдите значение выражения  $\\dfrac{{({3}^{- 3})}^{2}}{{3}^{- 10}}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{27}\\right)^{2} = \\frac{1}{729}$.",
    "$\\frac{1}{\\frac{1}{59049}} = 59049$.",
    "$\\frac{1}{729} \\cdot 59049 = 81$."
   ]
  },
  {
   "id": "16.fipi.994A85",
   "fipi": "994A85",
   "group": "logs--0f372f3073",
   "answer": "10",
   "text": "<p>Найдите значение выражения ${5}^{1 + \\log_{5} 2}$.</p>",
   "steps": [
    "$\\log_{5}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(5\\right)}$.",
    "$1 + \\frac{\\ln\\left(2\\right)}{\\ln\\left(5\\right)} = \\frac{\\ln\\left(10\\right)}{\\ln\\left(5\\right)}$.",
    "$5^{\\frac{\\ln\\left(10\\right)}{\\ln\\left(5\\right)}} = 10$."
   ]
  },
  {
   "id": "16.fipi.9A0136",
   "fipi": "9A0136",
   "group": "powers--1180037d58",
   "answer": "25",
   "text": "<p>Найдите значение выражения $\\dfrac{{5}^{5}}{{5}^{4} \\cdot {5}^{-1}}$.</p>",
   "steps": [
    "$5^{5} = 3125$.",
    "$5^{4} = 625$.",
    "$625 \\cdot \\frac{1}{5} = 125$.",
    "$3125 \\cdot \\frac{1}{125} = 25$."
   ]
  },
  {
   "id": "16.fipi.9A8934",
   "fipi": "9A8934",
   "group": "powers--65c501b17c",
   "answer": "80",
   "text": "<p>Найдите значение выражения $\\dfrac{{5}^{8} \\cdot {2}^{11}}{{10}^{7}}$.</p>",
   "steps": [
    "$5^{8} = 390625$.",
    "$2^{11} = 2048$.",
    "$390625 \\cdot 2048 = 800000000$.",
    "$10^{7} = 10000000$.",
    "$800000000 \\cdot \\frac{1}{10000000} = 80$."
   ]
  },
  {
   "id": "16.fipi.9AC16B",
   "fipi": "9AC16B",
   "group": "powers--3c064396fa",
   "answer": "325",
   "text": "<p>Найдите значение выражения $2 \\cdot {5}^{3} + 3 \\cdot {5}^{2}$.</p>",
   "steps": [
    "$5^{3} = 125$.",
    "$2 \\cdot 125 = 250$.",
    "$5^{2} = 25$.",
    "$3 \\cdot 25 = 75$.",
    "$250 + 75 = 325$."
   ]
  },
  {
   "id": "16.fipi.9B531B",
   "fipi": "9B531B",
   "group": "logs--0f372f3073",
   "answer": "36",
   "text": "<p>Найдите значение выражения  ${3}^{2\\log_{3} 6}$.</p>",
   "steps": [
    "$\\log_{3}\\left(6\\right) = \\frac{\\ln\\left(6\\right)}{\\ln\\left(3\\right)}$.",
    "$2 \\cdot \\frac{\\ln\\left(6\\right)}{\\ln\\left(3\\right)} = 2 + \\frac{2 \\cdot \\ln\\left(2\\right)}{\\ln\\left(3\\right)}$.",
    "$3^{2 + \\frac{2 \\cdot \\ln\\left(2\\right)}{\\ln\\left(3\\right)}} = 36$."
   ]
  },
  {
   "id": "16.fipi.9B5C8F",
   "fipi": "9B5C8F",
   "group": "roots--89887c7650",
   "answer": "6",
   "text": "<p>Найдите значение выражения $(\\sqrt{27} - \\sqrt{3}) \\cdot \\sqrt{3}$. </p>",
   "steps": [
    "$\\sqrt{27} = 3 \\cdot \\sqrt{3}$.",
    "$3 \\cdot \\sqrt{3} - \\sqrt{3} = 2 \\cdot \\sqrt{3}$.",
    "$2 \\cdot \\sqrt{3} \\cdot \\sqrt{3} = 6$."
   ]
  },
  {
   "id": "16.fipi.9B9AA7",
   "fipi": "9B9AA7",
   "group": "roots--7f99b09cc4",
   "answer": "28",
   "text": "<p>Найдите значение выражения $\\dfrac{4\\sqrt{98}}{\\sqrt{2}}$. </p>",
   "steps": [
    "$\\sqrt{98} = 7 \\cdot \\sqrt{2}$.",
    "$4 \\cdot 7 \\cdot \\sqrt{2} = 28 \\cdot \\sqrt{2}$.",
    "$\\frac{1}{\\sqrt{2}} = \\frac{\\sqrt{2}}{2}$.",
    "$28 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{2} = 28$."
   ]
  },
  {
   "id": "16.fipi.9C2C58",
   "fipi": "9C2C58",
   "group": "roots--32eef58dcd",
   "answer": "863",
   "text": "<p>Найдите значение выражения $(12\\sqrt{6} - 1)(12\\sqrt{6} + 1)$.</p>",
   "steps": [
    "$12 \\cdot \\sqrt{6} - 1 = -1 + 12 \\cdot \\sqrt{6}$.",
    "$12 \\cdot \\sqrt{6} + 1 = 1 + 12 \\cdot \\sqrt{6}$.",
    "$\\left(-1 + 12 \\cdot \\sqrt{6}\\right) \\cdot \\left(1 + 12 \\cdot \\sqrt{6}\\right) = 863$."
   ]
  },
  {
   "id": "16.fipi.9C5585",
   "fipi": "9C5585",
   "group": "logs--48bbf84651",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{\\sqrt{4}} 8$.</p>",
   "steps": [
    "$\\sqrt{4} = 2$.",
    "$\\log_{2}\\left(8\\right) = 3$."
   ]
  },
  {
   "id": "16.fipi.9CCF6E",
   "fipi": "9CCF6E",
   "group": "roots--7f99b09cc4",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{48}}{\\sqrt{3}}$.</p>",
   "steps": [
    "$\\sqrt{48} = 4 \\cdot \\sqrt{3}$.",
    "$\\frac{1}{\\sqrt{3}} = \\frac{\\sqrt{3}}{3}$.",
    "$4 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{3} = 4$."
   ]
  },
  {
   "id": "16.fipi.9D2209",
   "fipi": "9D2209",
   "group": "logs--236ba03f89",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\log_{2} 48 - \\log_{2} 3$. </p>",
   "steps": [
    "$\\log_{2}\\left(48\\right) = \\frac{\\ln\\left(48\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(48\\right)}{\\ln\\left(2\\right)} - \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)} = 4$."
   ]
  },
  {
   "id": "16.fipi.9D3EDB",
   "fipi": "9D3EDB",
   "group": "powers--e0e5f1fdaa",
   "answer": "4",
   "text": "<p>Найдите значение выражения  $\\dfrac{{({2}^{- 3})}^{2}}{{2}^{- 8}}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{8}\\right)^{2} = \\frac{1}{64}$.",
    "$\\frac{1}{\\frac{1}{256}} = 256$.",
    "$\\frac{1}{64} \\cdot 256 = 4$."
   ]
  },
  {
   "id": "16.fipi.9DC014",
   "fipi": "9DC014",
   "group": "trig--1acbc23f9e",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\operatorname{tg} 21^\\circ \\cdot \\operatorname{ctg} 21^\\circ$.</p>",
   "steps": [
    "$21 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{7 \\cdot \\pi}{60}$.",
    "$\\tan{\\left(\\frac{7 \\cdot \\pi}{60} \\right)} = \\frac{8 + \\sqrt{3} - \\sqrt{15} - \\sqrt{10 + 2 \\cdot \\sqrt{5}}}{1 - \\sqrt{5} + \\sqrt{6} \\cdot \\sqrt{5 + \\sqrt{5}}}$.",
    "$\\cot{\\left(\\frac{7 \\cdot \\pi}{60} \\right)} = \\frac{8 + \\sqrt{15} + \\sqrt{10 + 2 \\cdot \\sqrt{5}} - \\sqrt{3}}{1 - \\sqrt{5} + \\sqrt{6} \\cdot \\sqrt{5 + \\sqrt{5}}}$.",
    "$\\frac{8 + \\sqrt{3} - \\sqrt{15} - \\sqrt{10 + 2 \\cdot \\sqrt{5}}}{1 - \\sqrt{5} + \\sqrt{6} \\cdot \\sqrt{5 + \\sqrt{5}}} \\cdot \\frac{8 + \\sqrt{15} + \\sqrt{10 + 2 \\cdot \\sqrt{5}} - \\sqrt{3}}{1 - \\sqrt{5} + \\sqrt{6} \\cdot \\sqrt{5 + \\sqrt{5}}} = 1$."
   ]
  },
  {
   "id": "16.fipi.9E9B3C",
   "fipi": "9E9B3C",
   "group": "logs--0f372f3073",
   "answer": "243",
   "text": "<p>Найдите значение выражения ${6}^{5\\log_{6} 3}$.</p>",
   "steps": [
    "$\\log_{6}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(6\\right)}$.",
    "$5 \\cdot \\frac{\\ln\\left(3\\right)}{\\ln\\left(6\\right)} = \\frac{5 \\cdot \\ln\\left(3\\right)}{\\ln\\left(6\\right)}$.",
    "$6^{\\frac{5 \\cdot \\ln\\left(3\\right)}{\\ln\\left(6\\right)}} = 243$."
   ]
  },
  {
   "id": "16.fipi.9EFEF0",
   "fipi": "9EFEF0",
   "group": "roots--421bed994c",
   "answer": "18",
   "text": "<p>Найдите значение выражения $\\sqrt{{2}^{2} \\cdot {3}^{4}}$.</p> <p> </p>",
   "steps": [
    "$2^{2} = 4$.",
    "$3^{4} = 81$.",
    "$4 \\cdot 81 = 324$.",
    "$\\sqrt{324} = 18$."
   ]
  },
  {
   "id": "16.fipi.9F95FD",
   "fipi": "9F95FD",
   "group": "powers--1180037d58",
   "answer": "49",
   "text": "<p>Найдите значение выражения $\\dfrac{{7}^{3}}{{7}^{5} \\cdot {7}^{-4}}$.</p>",
   "steps": [
    "$7^{3} = 343$.",
    "$7^{5} = 16807$.",
    "$16807 \\cdot \\frac{1}{2401} = 7$.",
    "$343 \\cdot \\frac{1}{7} = 49$."
   ]
  },
  {
   "id": "16.fipi.A05B24",
   "fipi": "A05B24",
   "group": "logs--0f372f3073",
   "answer": "0,04",
   "text": "<p>Найдите значение выражения  ${4}^{- 2\\log_{4} 5}$.</p>",
   "steps": [
    "$\\log_{4}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{2 \\cdot \\ln\\left(2\\right)}$.",
    "$- 2 \\cdot \\frac{\\ln\\left(5\\right)}{2 \\cdot \\ln\\left(2\\right)} = - \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)}$.",
    "$4^{- \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)}} = \\frac{1}{25}$.",
    "$\\frac{1}{25} = 0{,}04$."
   ]
  },
  {
   "id": "16.fipi.A08871",
   "fipi": "A08871",
   "group": "logs--6e82e0fc45",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{6} 0{,}8 + \\log_{6} 45$. </p>",
   "steps": [
    "$\\log_{6}\\left(\\frac{4}{5}\\right) = \\ln\\left(\\left(\\frac{4}{5}\\right)^{\\frac{1}{\\ln\\left(6\\right)}}\\right)$.",
    "$\\log_{6}\\left(45\\right) = \\frac{\\ln\\left(45\\right)}{\\ln\\left(6\\right)}$.",
    "$\\ln\\left(\\left(\\frac{4}{5}\\right)^{\\frac{1}{\\ln\\left(6\\right)}}\\right) + \\frac{\\ln\\left(45\\right)}{\\ln\\left(6\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.A0A166",
   "fipi": "A0A166",
   "group": "trig--1acbc23f9e",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\operatorname{tg} 33^\\circ \\cdot \\operatorname{ctg} 33^\\circ$.</p>",
   "steps": [
    "$33 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{11 \\cdot \\pi}{60}$.",
    "$\\tan{\\left(\\frac{11 \\cdot \\pi}{60} \\right)} = \\frac{8 + \\sqrt{10 - 2 \\cdot \\sqrt{5}} - \\sqrt{3} - \\sqrt{15}}{1 + \\sqrt{5} + \\sqrt{6} \\cdot \\sqrt{5 - \\sqrt{5}}}$.",
    "$\\cot{\\left(\\frac{11 \\cdot \\pi}{60} \\right)} = \\frac{8 + \\sqrt{3} + \\sqrt{15} - \\sqrt{10 - 2 \\cdot \\sqrt{5}}}{1 + \\sqrt{5} + \\sqrt{6} \\cdot \\sqrt{5 - \\sqrt{5}}}$.",
    "$\\frac{8 + \\sqrt{10 - 2 \\cdot \\sqrt{5}} - \\sqrt{3} - \\sqrt{15}}{1 + \\sqrt{5} + \\sqrt{6} \\cdot \\sqrt{5 - \\sqrt{5}}} \\cdot \\frac{8 + \\sqrt{3} + \\sqrt{15} - \\sqrt{10 - 2 \\cdot \\sqrt{5}}}{1 + \\sqrt{5} + \\sqrt{6} \\cdot \\sqrt{5 - \\sqrt{5}}} = 1$."
   ]
  },
  {
   "id": "16.fipi.A0B17F",
   "fipi": "A0B17F",
   "group": "roots--7f99b09cc4",
   "answer": "72",
   "text": "<p>Найдите значение выражения  $\\dfrac{8\\sqrt{243}}{\\sqrt{3}}$.</p>",
   "steps": [
    "$\\sqrt{243} = 9 \\cdot \\sqrt{3}$.",
    "$8 \\cdot 9 \\cdot \\sqrt{3} = 72 \\cdot \\sqrt{3}$.",
    "$\\frac{1}{\\sqrt{3}} = \\frac{\\sqrt{3}}{3}$.",
    "$72 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{3} = 72$."
   ]
  },
  {
   "id": "16.fipi.A0BDA1",
   "fipi": "A0BDA1",
   "group": "powers--2b04a60e2c",
   "answer": "0,462",
   "text": "<p>Найдите значение выражения $4{,}2 \\cdot {10}^{-2} + 4{,}2 \\cdot {10}^{-1}$.</p>",
   "steps": [
    "$\\frac{21}{5} \\cdot \\frac{1}{100} = \\frac{21}{500}$.",
    "$\\frac{21}{5} \\cdot \\frac{1}{10} = \\frac{21}{50}$.",
    "$\\frac{21}{500} + \\frac{21}{50} = \\frac{231}{500}$.",
    "$\\frac{231}{500} = 0{,}462$."
   ]
  },
  {
   "id": "16.fipi.A1BC38",
   "fipi": "A1BC38",
   "group": "powers--2b04a60e2c",
   "answer": "3000000",
   "text": "<p>Найдите значение выражения $(5{,}1 \\cdot {10}^{3}):(1{,}7 \\cdot {10}^{-3})$.</p> <p> </p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{51}{10} \\cdot 1000 = 5100$.",
    "$\\frac{17}{10} \\cdot \\frac{1}{1000} = \\frac{17}{10000}$.",
    "$\\frac{1}{\\frac{17}{10000}} = \\frac{10000}{17}$.",
    "$5100 \\cdot \\frac{10000}{17} = 3000000$."
   ]
  },
  {
   "id": "16.fipi.A2D41C",
   "fipi": "A2D41C",
   "group": "roots--32eef58dcd",
   "answer": "6",
   "text": "<p>Найдите значение выражения $(\\sqrt{11} - \\sqrt{5})(\\sqrt{11} + \\sqrt{5})$.</p>",
   "steps": [
    "$\\sqrt{11} + \\sqrt{5} = \\sqrt{5} + \\sqrt{11}$.",
    "$\\left(\\sqrt{11} - \\sqrt{5}\\right) \\cdot \\left(\\sqrt{5} + \\sqrt{11}\\right) = 6$."
   ]
  },
  {
   "id": "16.fipi.A2E2FD",
   "fipi": "A2E2FD",
   "group": "powers--65c501b17c",
   "answer": "28",
   "text": "<p>Найдите значение выражения $\\dfrac{{14}^{9}}{{2}^{7} \\cdot {7}^{8}}$.</p>",
   "steps": [
    "$14^{9} = 20661046784$.",
    "$2^{7} = 128$.",
    "$7^{8} = 5764801$.",
    "$128 \\cdot 5764801 = 737894528$.",
    "$20661046784 \\cdot \\frac{1}{737894528} = 28$."
   ]
  },
  {
   "id": "16.fipi.A4D6A1",
   "fipi": "A4D6A1",
   "group": "logs--6f132def33",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\log_{3} (\\log_{5} 125)$. </p> <p> </p>",
   "steps": [
    "$\\log_{5}\\left(125\\right) = 3$.",
    "$\\log_{3}\\left(3\\right) = 1$."
   ]
  },
  {
   "id": "16.fipi.A51431",
   "fipi": "A51431",
   "group": "logs--236ba03f89",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\log_{3} 729 - \\log_{3} 9$.</p>",
   "steps": [
    "$\\log_{3}\\left(729\\right) = 6$.",
    "$\\log_{3}\\left(9\\right) = 2$.",
    "$\\left(-1\\right) \\cdot 2 = -2$.",
    "$6 - 2 = 4$."
   ]
  },
  {
   "id": "16.fipi.A57CDC",
   "fipi": "A57CDC",
   "group": "logs--48bbf84651",
   "answer": "7",
   "text": "<p>Найдите значение выражения $\\log_{\\sqrt[7]{11}} 11$. </p>",
   "steps": [
    "$\\log_{\\sqrt[7]{11}}\\left(11\\right) = 7$."
   ]
  },
  {
   "id": "16.fipi.A6B965",
   "fipi": "A6B965",
   "group": "powers--b1c428cd7c",
   "answer": "0,0004",
   "text": "<p>Найдите значение выражения $\\dfrac{1{,}6 \\cdot {10}^{-1}}{4 \\cdot {10}^{2}}$.</p>",
   "steps": [
    "$\\frac{8}{5} \\cdot \\frac{1}{10} = \\frac{4}{25}$.",
    "$10^{2} = 100$.",
    "$4 \\cdot 100 = 400$.",
    "$\\frac{4}{25} \\cdot \\frac{1}{400} = \\frac{1}{2500}$.",
    "$\\frac{1}{2500} = 0{,}0004$."
   ]
  },
  {
   "id": "16.fipi.A6C297",
   "fipi": "A6C297",
   "group": "powers--e0e5f1fdaa",
   "answer": "625",
   "text": "<p>Найдите значение выражения  $\\dfrac{{({5}^{- 3})}^{2}}{{5}^{- 10}}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{125}\\right)^{2} = \\frac{1}{15625}$.",
    "$\\frac{1}{\\frac{1}{9765625}} = 9765625$.",
    "$\\frac{1}{15625} \\cdot 9765625 = 625$."
   ]
  },
  {
   "id": "16.fipi.A6D2CA",
   "fipi": "A6D2CA",
   "group": "logs--0f372f3073",
   "answer": "32",
   "text": "<p>Найдите значение выражения  ${4}^{5\\log_{4} 2}$.</p>",
   "steps": [
    "$\\log_{4}\\left(2\\right) = \\frac{1}{2}$.",
    "$5 \\cdot \\frac{1}{2} = \\frac{5}{2}$.",
    "$4^{\\frac{5}{2}} = 32$."
   ]
  },
  {
   "id": "16.fipi.A70475",
   "fipi": "A70475",
   "group": "powers--2b04a60e2c",
   "answer": "9620",
   "text": "<p>Найдите значение выражения $9{,}4 \\cdot {10}^{3} + 2{,}2 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{47}{5} \\cdot 1000 = 9400$.",
    "$10^{2} = 100$.",
    "$\\frac{11}{5} \\cdot 100 = 220$.",
    "$9400 + 220 = 9620$."
   ]
  },
  {
   "id": "16.fipi.A72CB7",
   "fipi": "A72CB7",
   "group": "roots--5c6aaa595c",
   "answer": "10",
   "text": "<p>Найдите значение выражения  $\\sqrt{50} \\cdot \\sqrt{2}$.</p>\n<p> </p>",
   "steps": [
    "$\\sqrt{50} = 5 \\cdot \\sqrt{2}$.",
    "$5 \\cdot \\sqrt{2} \\cdot \\sqrt{2} = 10$."
   ]
  },
  {
   "id": "16.fipi.A76624",
   "fipi": "A76624",
   "group": "roots--7f99b09cc4",
   "answer": "24",
   "text": "<p>Найдите значение выражения  $\\dfrac{4}{5}\\sqrt{60} \\cdot \\sqrt{15}$.</p>",
   "steps": [
    "$4 \\cdot \\frac{1}{5} = \\frac{4}{5}$.",
    "$\\sqrt{60} = 2 \\cdot \\sqrt{15}$.",
    "$\\frac{4 \\cdot 2 \\cdot \\sqrt{15}}{5} = \\frac{8 \\cdot \\sqrt{15}}{5}$.",
    "$\\frac{8 \\cdot \\sqrt{15}}{5} \\cdot \\sqrt{15} = 24$."
   ]
  },
  {
   "id": "16.fipi.A867B5",
   "fipi": "A867B5",
   "group": "powers--e0e5f1fdaa",
   "answer": "16",
   "text": "<p>Найдите значение выражения $\\dfrac{{({4}^{- 3})}^{2}}{{4}^{- 8}}$. </p>",
   "steps": [
    "$\\left(\\frac{1}{64}\\right)^{2} = \\frac{1}{4096}$.",
    "$\\frac{1}{\\frac{1}{65536}} = 65536$.",
    "$\\frac{1}{4096} \\cdot 65536 = 16$."
   ]
  },
  {
   "id": "16.fipi.A89901",
   "fipi": "A89901",
   "group": "roots--32eef58dcd",
   "answer": "245",
   "text": "<p>Найдите значение выражения $(7\\sqrt{6} + 7)(7\\sqrt{6} - 7)$.</p>",
   "steps": [
    "$7 \\cdot \\sqrt{6} + 7 = 7 + 7 \\cdot \\sqrt{6}$.",
    "$7 \\cdot \\sqrt{6} - 7 = -7 + 7 \\cdot \\sqrt{6}$.",
    "$\\left(7 + 7 \\cdot \\sqrt{6}\\right) \\cdot \\left(-7 + 7 \\cdot \\sqrt{6}\\right) = 245$."
   ]
  },
  {
   "id": "16.fipi.A8C717",
   "fipi": "A8C717",
   "group": "powers--2b04a60e2c",
   "answer": "6340",
   "text": "<p>Найдите значение выражения $9{,}4 \\cdot {10}^{2} + 5{,}4 \\cdot {10}^{3}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{47}{5} \\cdot 100 = 940$.",
    "$10^{3} = 1000$.",
    "$\\frac{27}{5} \\cdot 1000 = 5400$.",
    "$940 + 5400 = 6340$."
   ]
  },
  {
   "id": "16.fipi.A92FA2",
   "fipi": "A92FA2",
   "group": "roots--421bed994c",
   "answer": "24",
   "text": "<p>Найдите значение выражения $\\sqrt{{2}^{6} \\cdot {3}^{2}}$.</p> <p> </p>",
   "steps": [
    "$2^{6} = 64$.",
    "$3^{2} = 9$.",
    "$64 \\cdot 9 = 576$.",
    "$\\sqrt{576} = 24$."
   ]
  },
  {
   "id": "16.fipi.A96129",
   "fipi": "A96129",
   "group": "powers--76d26d1d02",
   "answer": "16",
   "text": "<p>Найдите значение выражения  $\\dfrac{{4}^{8}}{{64}^{2}}$.</p>",
   "steps": [
    "$4^{8} = 65536$.",
    "$64^{2} = 4096$.",
    "$65536 \\cdot \\frac{1}{4096} = 16$."
   ]
  },
  {
   "id": "16.fipi.AA4112",
   "fipi": "AA4112",
   "group": "powers--e0e5f1fdaa",
   "answer": "10",
   "text": "<p>Найдите значение выражения $\\dfrac{{(0{,}1)}^{3}}{{10}^{-2}} \\cdot {10}^{2}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{10}\\right)^{3} = \\frac{1}{1000}$.",
    "$\\frac{1}{\\frac{1}{100}} = 100$.",
    "$\\frac{1}{1000} \\cdot 100 = \\frac{1}{10}$.",
    "$10^{2} = 100$.",
    "$\\frac{1}{10} \\cdot 100 = 10$."
   ]
  },
  {
   "id": "16.fipi.AA8759",
   "fipi": "AA8759",
   "group": "roots--421bed994c",
   "answer": "0,75",
   "text": "<p>Найдите значение выражения $\\dfrac{39}{{(2\\sqrt{13})}^{2}}$.</p>",
   "steps": [
    "$\\left(2 \\cdot \\sqrt{13}\\right)^{2} = 52$.",
    "$39 \\cdot \\frac{1}{52} = \\frac{3}{4}$.",
    "$\\frac{3}{4} = 0{,}75$."
   ]
  },
  {
   "id": "16.fipi.AB04BA",
   "fipi": "AB04BA",
   "group": "roots--7f99b09cc4",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\dfrac{2 \\cdot \\sqrt{15 \\cdot 7}}{\\sqrt{5 \\cdot 21}}$.</p>",
   "steps": [
    "$15 \\cdot 7 = 105$.",
    "$5 \\cdot 21 = 105$.",
    "$\\frac{1}{\\sqrt{105}} = \\frac{\\sqrt{105}}{105}$.",
    "$2 \\cdot \\sqrt{105} \\cdot \\frac{\\sqrt{105}}{105} = 2$."
   ]
  },
  {
   "id": "16.fipi.AB0EFA",
   "fipi": "AB0EFA",
   "group": "powers--e0e5f1fdaa",
   "answer": "9",
   "text": "<p>Найдите значение выражения ${(0{,}01)}^{2} \\cdot {10}^{4}:{3}^{-2}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{100}\\right)^{2} = \\frac{1}{10000}$.",
    "$10^{4} = 10000$.",
    "$\\frac{1}{10000} \\cdot 10000 = 1$.",
    "$\\frac{1}{\\frac{1}{9}} = 9$.",
    "$1 \\cdot 9 = 9$."
   ]
  },
  {
   "id": "16.fipi.AB5903",
   "fipi": "AB5903",
   "group": "powers--2b04a60e2c",
   "answer": "9120",
   "text": "<p>Найдите значение выражения $8{,}3 \\cdot {10}^{3} + 8{,}2 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{83}{10} \\cdot 1000 = 8300$.",
    "$10^{2} = 100$.",
    "$\\frac{41}{5} \\cdot 100 = 820$.",
    "$8300 + 820 = 9120$."
   ]
  },
  {
   "id": "16.fipi.AB626E",
   "fipi": "AB626E",
   "group": "logs--6e82e0fc45",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{5} 2{,}5 + \\log_{5} 50$.</p>",
   "steps": [
    "$\\log_{5}\\left(\\frac{5}{2}\\right) = 1 - \\frac{\\ln\\left(2\\right)}{\\ln\\left(5\\right)}$.",
    "$\\log_{5}\\left(50\\right) = \\frac{\\ln\\left(50\\right)}{\\ln\\left(5\\right)}$.",
    "$\\left(1 - \\frac{\\ln\\left(2\\right)}{\\ln\\left(5\\right)}\\right) + \\frac{\\ln\\left(50\\right)}{\\ln\\left(5\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.AC3BC7",
   "fipi": "AC3BC7",
   "group": "roots--7f99b09cc4",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{32}}{\\sqrt{2}}$. </p>",
   "steps": [
    "$\\sqrt{32} = 4 \\cdot \\sqrt{2}$.",
    "$\\frac{1}{\\sqrt{2}} = \\frac{\\sqrt{2}}{2}$.",
    "$4 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{2} = 4$."
   ]
  },
  {
   "id": "16.fipi.ACD5EE",
   "fipi": "ACD5EE",
   "group": "trig--66a5fc75bd",
   "answer": "13",
   "text": "<p>Найдите значение выражения  $26\\sin 750^\\circ$.</p>",
   "steps": [
    "$750 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{25 \\cdot \\pi}{6}$.",
    "$\\sin{\\left(\\frac{25 \\cdot \\pi}{6} \\right)} = \\frac{1}{2}$.",
    "$26 \\cdot \\frac{1}{2} = 13$."
   ]
  },
  {
   "id": "16.fipi.AD2289",
   "fipi": "AD2289",
   "group": "trig--c52439c0c7",
   "answer": "21",
   "text": "<p>Найдите значение выражения $42\\cos 420^\\circ$.</p>",
   "steps": [
    "$420 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{7 \\cdot \\pi}{3}$.",
    "$\\cos{\\left(\\frac{7 \\cdot \\pi}{3} \\right)} = \\frac{1}{2}$.",
    "$42 \\cdot \\frac{1}{2} = 21$."
   ]
  },
  {
   "id": "16.fipi.AD27C8",
   "fipi": "AD27C8",
   "group": "roots--7f99b09cc4",
   "answer": "32",
   "text": "<p>Найдите значение выражения  $\\dfrac{8}{3}\\sqrt{72} \\cdot \\sqrt{2}$.</p>",
   "steps": [
    "$8 \\cdot \\frac{1}{3} = \\frac{8}{3}$.",
    "$\\sqrt{72} = 6 \\cdot \\sqrt{2}$.",
    "$\\frac{8 \\cdot 6 \\cdot \\sqrt{2}}{3} = 16 \\cdot \\sqrt{2}$.",
    "$16 \\cdot \\sqrt{2} \\cdot \\sqrt{2} = 32$."
   ]
  },
  {
   "id": "16.fipi.AD35DC",
   "fipi": "AD35DC",
   "group": "logs--6e82e0fc45",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\log_{3} 40{,}5 + \\log_{3} 6$.</p>",
   "steps": [
    "$\\log_{3}\\left(\\frac{81}{2}\\right) = 4 - \\frac{\\ln\\left(2\\right)}{\\ln\\left(3\\right)}$.",
    "$\\log_{3}\\left(6\\right) = \\frac{\\ln\\left(6\\right)}{\\ln\\left(3\\right)}$.",
    "$\\left(4 - \\frac{\\ln\\left(2\\right)}{\\ln\\left(3\\right)}\\right) + \\frac{\\ln\\left(6\\right)}{\\ln\\left(3\\right)} = 5$."
   ]
  },
  {
   "id": "16.fipi.AE3E47",
   "fipi": "AE3E47",
   "group": "logs--0f372f3073",
   "answer": "49",
   "text": "<p>Найдите значение выражения ${3}^{2\\log_{3} 7}$.</p>",
   "steps": [
    "$\\log_{3}\\left(7\\right) = \\frac{\\ln\\left(7\\right)}{\\ln\\left(3\\right)}$.",
    "$2 \\cdot \\frac{\\ln\\left(7\\right)}{\\ln\\left(3\\right)} = \\frac{2 \\cdot \\ln\\left(7\\right)}{\\ln\\left(3\\right)}$.",
    "$3^{\\frac{2 \\cdot \\ln\\left(7\\right)}{\\ln\\left(3\\right)}} = 49$."
   ]
  },
  {
   "id": "16.fipi.AE7CF6",
   "fipi": "AE7CF6",
   "group": "trig--a44f415400",
   "answer": "25",
   "text": "<p>Найдите значение выражения  $25\\operatorname{tg} 405^\\circ$.</p>",
   "steps": [
    "$405 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{9 \\cdot \\pi}{4}$.",
    "$\\tan{\\left(\\frac{9 \\cdot \\pi}{4} \\right)} = 1$.",
    "$25 \\cdot 1 = 25$."
   ]
  },
  {
   "id": "16.fipi.AF2F6D",
   "fipi": "AF2F6D",
   "group": "roots--5c6aaa595c",
   "answer": "6",
   "text": "<p>Найдите значение выражения $\\sqrt{20} \\cdot \\sqrt{1{,}8}$. </p>",
   "steps": [
    "$\\sqrt{20} = 2 \\cdot \\sqrt{5}$.",
    "$\\sqrt{\\frac{9}{5}} = \\frac{3 \\cdot \\sqrt{5}}{5}$.",
    "$2 \\cdot \\sqrt{5} \\cdot \\frac{3 \\cdot \\sqrt{5}}{5} = 6$."
   ]
  },
  {
   "id": "16.fipi.B00974",
   "fipi": "B00974",
   "group": "roots--5c6aaa595c",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\sqrt{10} \\cdot \\sqrt{2{,}5}$. </p>",
   "steps": [
    "$\\sqrt{\\frac{5}{2}} = \\frac{\\sqrt{10}}{2}$.",
    "$\\sqrt{10} \\cdot \\frac{\\sqrt{10}}{2} = 5$."
   ]
  },
  {
   "id": "16.fipi.B01F5F",
   "fipi": "B01F5F",
   "group": "roots--421bed994c",
   "answer": "36",
   "text": "<p>Найдите значение выражения  $\\sqrt{{4}^{2} \\cdot {3}^{4}}$.</p>\n<p> </p>",
   "steps": [
    "$4^{2} = 16$.",
    "$3^{4} = 81$.",
    "$16 \\cdot 81 = 1296$.",
    "$\\sqrt{1296} = 36$."
   ]
  },
  {
   "id": "16.fipi.B0250E",
   "fipi": "B0250E",
   "group": "roots--32eef58dcd",
   "answer": "12",
   "text": "<p>Найдите значение выражения $(\\sqrt{17} - \\sqrt{5})(\\sqrt{17} + \\sqrt{5})$. </p> <p> </p>",
   "steps": [
    "$\\sqrt{17} + \\sqrt{5} = \\sqrt{5} + \\sqrt{17}$.",
    "$\\left(\\sqrt{17} - \\sqrt{5}\\right) \\cdot \\left(\\sqrt{5} + \\sqrt{17}\\right) = 12$."
   ]
  },
  {
   "id": "16.fipi.B0AC09",
   "fipi": "B0AC09",
   "group": "logs--236ba03f89",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\log_{2} 96 - \\log_{2} 3$. </p>",
   "steps": [
    "$\\log_{2}\\left(96\\right) = \\frac{\\ln\\left(96\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(96\\right)}{\\ln\\left(2\\right)} - \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)} = 5$."
   ]
  },
  {
   "id": "16.fipi.B0B1E7",
   "fipi": "B0B1E7",
   "group": "roots--5c6aaa595c",
   "answer": "6",
   "text": "<p>Найдите значение выражения $\\sqrt{18} \\cdot \\sqrt{2}$. </p> <p> </p>",
   "steps": [
    "$\\sqrt{18} = 3 \\cdot \\sqrt{2}$.",
    "$3 \\cdot \\sqrt{2} \\cdot \\sqrt{2} = 6$."
   ]
  },
  {
   "id": "16.fipi.B0EC3A",
   "fipi": "B0EC3A",
   "group": "powers--2b04a60e2c",
   "answer": "60,78",
   "text": "<p>Найдите значение выражения  $8 \\cdot {10}^{- 2} + 7 \\cdot {10}^{- 1} + 6 \\cdot {10}^{1}$.</p>",
   "steps": [
    "$8 \\cdot \\frac{1}{100} = \\frac{2}{25}$.",
    "$7 \\cdot \\frac{1}{10} = \\frac{7}{10}$.",
    "$\\frac{2}{25} + \\frac{7}{10} = \\frac{39}{50}$.",
    "$10^{1} = 10$.",
    "$6 \\cdot 10 = 60$.",
    "$\\frac{39}{50} + 60 = \\frac{3039}{50}$.",
    "$\\frac{3039}{50} = 60{,}78$."
   ]
  },
  {
   "id": "16.fipi.B12654",
   "fipi": "B12654",
   "group": "powers--2b04a60e2c",
   "answer": "4840",
   "text": "<p>Найдите значение выражения $4{,}6 \\cdot {10}^{3} + 2{,}4 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{23}{5} \\cdot 1000 = 4600$.",
    "$10^{2} = 100$.",
    "$\\frac{12}{5} \\cdot 100 = 240$.",
    "$4600 + 240 = 4840$."
   ]
  },
  {
   "id": "16.fipi.B20DBD",
   "fipi": "B20DBD",
   "group": "roots--7f99b09cc4",
   "answer": "42",
   "text": "<p>Найдите значение выражения  $\\dfrac{7}{3}\\sqrt{6} \\cdot \\sqrt{54}$.</p>",
   "steps": [
    "$7 \\cdot \\frac{1}{3} = \\frac{7}{3}$.",
    "$\\sqrt{54} = 3 \\cdot \\sqrt{6}$.",
    "$\\frac{7 \\cdot \\sqrt{6}}{3} \\cdot 3 \\cdot \\sqrt{6} = 42$."
   ]
  },
  {
   "id": "16.fipi.B21E73",
   "fipi": "B21E73",
   "group": "powers--e0e5f1fdaa",
   "answer": "900",
   "text": "<p>Найдите значение выражения ${(0{,}1)}^{2} \\cdot {10}^{4} \\cdot {3}^{2}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{10}\\right)^{2} = \\frac{1}{100}$.",
    "$10^{4} = 10000$.",
    "$\\frac{1}{100} \\cdot 10000 = 100$.",
    "$3^{2} = 9$.",
    "$100 \\cdot 9 = 900$."
   ]
  },
  {
   "id": "16.fipi.B24087",
   "fipi": "B24087",
   "group": "roots--7f99b09cc4",
   "answer": "32",
   "text": "<p>Найдите значение выражения  $\\dfrac{8}{5}\\sqrt{5} \\cdot \\sqrt{80}$.</p>",
   "steps": [
    "$8 \\cdot \\frac{1}{5} = \\frac{8}{5}$.",
    "$\\sqrt{80} = 4 \\cdot \\sqrt{5}$.",
    "$\\frac{8 \\cdot \\sqrt{5}}{5} \\cdot 4 \\cdot \\sqrt{5} = 32$."
   ]
  },
  {
   "id": "16.fipi.B278BE",
   "fipi": "B278BE",
   "group": "roots--5c6aaa595c",
   "answer": "6",
   "text": "<p>Найдите значение выражения  $\\sqrt{3{,}6} \\cdot \\sqrt{10}$.</p>",
   "steps": [
    "$\\sqrt{\\frac{18}{5}} = \\frac{3 \\cdot \\sqrt{10}}{5}$.",
    "$\\frac{3 \\cdot \\sqrt{10}}{5} \\cdot \\sqrt{10} = 6$."
   ]
  },
  {
   "id": "16.fipi.B2914C",
   "fipi": "B2914C",
   "group": "trig--1acbc23f9e",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\operatorname{tg} 13^\\circ \\cdot \\operatorname{ctg} 13^\\circ$. </p>",
   "steps": [
    "$13 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{13 \\cdot \\pi}{180}$.",
    "$\\tan{\\left(\\frac{13 \\cdot \\pi}{180} \\right)} \\cdot \\cot{\\left(\\frac{13 \\cdot \\pi}{180} \\right)} = 1$."
   ]
  },
  {
   "id": "16.fipi.B2E393",
   "fipi": "B2E393",
   "group": "powers--1180037d58",
   "answer": "4",
   "text": "<p>Найдите значение выражения ${4}^{-5} \\cdot \\dfrac{{4}^{2}}{{4}^{-4}}$. </p>",
   "steps": [
    "$4^{2} = 16$.",
    "$\\frac{1}{\\frac{1}{256}} = 256$.",
    "$16 \\cdot 256 = 4096$.",
    "$\\frac{1}{1024} \\cdot 4096 = 4$."
   ]
  },
  {
   "id": "16.fipi.B38FFD",
   "fipi": "B38FFD",
   "group": "logs--6e82e0fc45",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{4} 1{,}6 + \\log_{4} 40$.</p>",
   "steps": [
    "$\\log_{4}\\left(\\frac{8}{5}\\right) = \\ln\\left(\\left(\\frac{8}{5}\\right)^{\\frac{1}{\\ln\\left(4\\right)}}\\right)$.",
    "$\\log_{4}\\left(40\\right) = \\ln\\left(40^{\\frac{1}{\\ln\\left(4\\right)}}\\right)$.",
    "$\\ln\\left(\\left(\\frac{8}{5}\\right)^{\\frac{1}{\\ln\\left(4\\right)}}\\right) + \\ln\\left(40^{\\frac{1}{\\ln\\left(4\\right)}}\\right) = 3$."
   ]
  },
  {
   "id": "16.fipi.B6046A",
   "fipi": "B6046A",
   "group": "roots--32eef58dcd",
   "answer": "-11",
   "text": "<p>Найдите значение выражения $(\\sqrt{7} - 3\\sqrt{2})(\\sqrt{7} + 3\\sqrt{2})$. </p>",
   "steps": [
    "$\\left(\\sqrt{7} - 3 \\cdot \\sqrt{2}\\right) \\cdot \\left(\\sqrt{7} + 3 \\cdot \\sqrt{2}\\right) = -11$."
   ]
  },
  {
   "id": "16.fipi.B61E03",
   "fipi": "B61E03",
   "group": "roots--5c6aaa595c",
   "answer": "10",
   "text": "<p>Найдите значение выражения $\\sqrt{20} \\cdot \\sqrt{5}$.</p> <p> </p>",
   "steps": [
    "$\\sqrt{20} = 2 \\cdot \\sqrt{5}$.",
    "$2 \\cdot \\sqrt{5} \\cdot \\sqrt{5} = 10$."
   ]
  },
  {
   "id": "16.fipi.B6E36D",
   "fipi": "B6E36D",
   "group": "powers--b1c428cd7c",
   "answer": "4000",
   "text": "<p>Найдите значение выражения $\\dfrac{3{,}6 \\cdot {10}^{3}}{9 \\cdot {10}^{-1}}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{18}{5} \\cdot 1000 = 3600$.",
    "$9 \\cdot \\frac{1}{10} = \\frac{9}{10}$.",
    "$\\frac{1}{\\frac{9}{10}} = \\frac{10}{9}$.",
    "$3600 \\cdot \\frac{10}{9} = 4000$."
   ]
  },
  {
   "id": "16.fipi.B787FB",
   "fipi": "B787FB",
   "group": "trig--c52439c0c7",
   "answer": "0,4",
   "text": "<p>Найдите $\\cos \\alpha$, если $\\sin \\alpha = \\dfrac{\\sqrt{21}}{5}$ и $0^\\circ\\lt\\alpha \\lt90^\\circ$. </p>",
   "steps": [
    "По условию $\\sin\\alpha = \\frac{\\sqrt{21}}{5}$, а угол лежит между $0^\\circ$ и $90^\\circ$.",
    "По основному тождеству $(\\cos\\alpha)^2 = 1 - \\left(\\frac{\\sqrt{21}}{5}\\right)^2 = \\frac{4}{25}$.",
    "С учётом знака в указанном интервале $\\cos\\alpha = 0{,}4$."
   ]
  },
  {
   "id": "16.fipi.B78FC7",
   "fipi": "B78FC7",
   "group": "powers--2b04a60e2c",
   "answer": "3,6",
   "text": "<p>Найдите значение выражения $(2 \\cdot {10}^{-2}) \\cdot (1{,}8 \\cdot {10}^{2})$.</p>",
   "steps": [
    "$2 \\cdot \\frac{1}{100} = \\frac{1}{50}$.",
    "$10^{2} = 100$.",
    "$\\frac{9}{5} \\cdot 100 = 180$.",
    "$\\frac{1}{50} \\cdot 180 = \\frac{18}{5}$.",
    "$\\frac{18}{5} = 3{,}6$."
   ]
  },
  {
   "id": "16.fipi.B7A42C",
   "fipi": "B7A42C",
   "group": "powers--b1c428cd7c",
   "answer": "2000",
   "text": "<p>Найдите значение выражения $\\dfrac{0{,}6 \\cdot {10}^{2}}{3 \\cdot {10}^{-2}}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{3}{5} \\cdot 100 = 60$.",
    "$3 \\cdot \\frac{1}{100} = \\frac{3}{100}$.",
    "$\\frac{1}{\\frac{3}{100}} = \\frac{100}{3}$.",
    "$60 \\cdot \\frac{100}{3} = 2000$."
   ]
  },
  {
   "id": "16.fipi.B84143",
   "fipi": "B84143",
   "group": "trig--a44f415400",
   "answer": "-4",
   "text": "<p>Найдите $\\operatorname{tg} \\alpha$, если $\\cos \\alpha = \\dfrac{1}{\\sqrt{17}}$ и $270^\\circ\\lt\\alpha \\lt360^\\circ$.</p>",
   "steps": [
    "По условию $\\cos\\alpha = \\frac{\\sqrt{17}}{17}$, а угол лежит между $270^\\circ$ и $360^\\circ$.",
    "$(\\sin\\alpha)^2 = 1 - \\left(\\frac{\\sqrt{17}}{17}\\right)^2 = \\frac{16}{17}$.",
    "По знаку в указанной четверти $\\sin\\alpha = - \\frac{4 \\sqrt{17}}{17}$.",
    "Подставляем числитель и знаменатель: $\\operatorname{tg}\\alpha = \\dfrac{- \\frac{4 \\sqrt{17}}{17}}{\\frac{\\sqrt{17}}{17}}$.",
    "С учётом знака в указанном интервале $\\operatorname{tg}\\alpha = -4$."
   ]
  },
  {
   "id": "16.fipi.B85CE3",
   "fipi": "B85CE3",
   "group": "trig--1acbc23f9e",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\operatorname{tg} 87^\\circ \\cdot \\operatorname{ctg} 87^\\circ$.</p>",
   "steps": [
    "$87 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{29 \\cdot \\pi}{60}$.",
    "$\\tan{\\left(\\frac{29 \\cdot \\pi}{60} \\right)} = \\frac{8 + \\sqrt{3} + \\sqrt{15} + \\sqrt{10 - 2 \\cdot \\sqrt{5}}}{-1 - \\sqrt{5} + \\sqrt{6} \\cdot \\sqrt{5 - \\sqrt{5}}}$.",
    "$\\cot{\\left(\\frac{29 \\cdot \\pi}{60} \\right)} = \\frac{-8 + \\sqrt{3} + \\sqrt{15} + \\sqrt{10 - 2 \\cdot \\sqrt{5}}}{1 + \\sqrt{5} - \\sqrt{6} \\cdot \\sqrt{5 - \\sqrt{5}}}$.",
    "$\\frac{8 + \\sqrt{3} + \\sqrt{15} + \\sqrt{10 - 2 \\cdot \\sqrt{5}}}{-1 - \\sqrt{5} + \\sqrt{6} \\cdot \\sqrt{5 - \\sqrt{5}}} \\cdot \\frac{-8 + \\sqrt{3} + \\sqrt{15} + \\sqrt{10 - 2 \\cdot \\sqrt{5}}}{1 + \\sqrt{5} - \\sqrt{6} \\cdot \\sqrt{5 - \\sqrt{5}}} = 1$."
   ]
  },
  {
   "id": "16.fipi.B86518",
   "fipi": "B86518",
   "group": "roots--7f99b09cc4",
   "answer": "9",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{486}}{\\sqrt{6}}$.</p>",
   "steps": [
    "$\\sqrt{486} = 9 \\cdot \\sqrt{6}$.",
    "$\\frac{1}{\\sqrt{6}} = \\frac{\\sqrt{6}}{6}$.",
    "$9 \\cdot \\sqrt{6} \\cdot \\frac{\\sqrt{6}}{6} = 9$."
   ]
  },
  {
   "id": "16.fipi.B903AA",
   "fipi": "B903AA",
   "group": "logs--236ba03f89",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\log_{3} 54 - \\log_{3} 2$.</p>",
   "steps": [
    "$\\log_{3}\\left(54\\right) = \\frac{\\ln\\left(54\\right)}{\\ln\\left(3\\right)}$.",
    "$\\log_{3}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(3\\right)}$.",
    "$\\frac{\\ln\\left(54\\right)}{\\ln\\left(3\\right)} - \\frac{\\ln\\left(2\\right)}{\\ln\\left(3\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.B90DD2",
   "fipi": "B90DD2",
   "group": "roots--89887c7650",
   "answer": "6",
   "text": "<p>Найдите значение выражения $(\\sqrt{32} - \\sqrt{2}) \\cdot \\sqrt{2}$.</p> <p> </p>",
   "steps": [
    "$\\sqrt{32} = 4 \\cdot \\sqrt{2}$.",
    "$4 \\cdot \\sqrt{2} - \\sqrt{2} = 3 \\cdot \\sqrt{2}$.",
    "$3 \\cdot \\sqrt{2} \\cdot \\sqrt{2} = 6$."
   ]
  },
  {
   "id": "16.fipi.B9AF9B",
   "fipi": "B9AF9B",
   "group": "roots--5c6aaa595c",
   "answer": "4",
   "text": "<p>Найдите значение выражения  $\\sqrt{10} \\cdot \\sqrt{1{,}6}$.</p>",
   "steps": [
    "$\\sqrt{\\frac{8}{5}} = \\frac{2 \\cdot \\sqrt{10}}{5}$.",
    "$\\sqrt{10} \\cdot \\frac{2 \\cdot \\sqrt{10}}{5} = 4$."
   ]
  },
  {
   "id": "16.fipi.BA9184",
   "fipi": "BA9184",
   "group": "trig--66a5fc75bd",
   "answer": "0,2",
   "text": "<p>Найдите $\\sin \\alpha$, если $\\cos \\alpha = -\\dfrac{2\\sqrt{6}}{5}$ и $90^\\circ\\lt\\alpha \\lt180^\\circ$.</p>",
   "steps": [
    "По условию $\\cos\\alpha = - \\frac{2 \\sqrt{6}}{5}$, а угол лежит между $90^\\circ$ и $180^\\circ$.",
    "По основному тождеству $(\\sin\\alpha)^2 = 1 - \\left(- \\frac{2 \\sqrt{6}}{5}\\right)^2 = \\frac{1}{25}$.",
    "С учётом знака в указанном интервале $\\sin\\alpha = 0{,}2$."
   ]
  },
  {
   "id": "16.fipi.BB0DD1",
   "fipi": "BB0DD1",
   "group": "roots--7f99b09cc4",
   "answer": "24",
   "text": "<p>Найдите значение выражения  $\\dfrac{6\\sqrt{96}}{\\sqrt{6}}$.</p>",
   "steps": [
    "$\\sqrt{96} = 4 \\cdot \\sqrt{6}$.",
    "$6 \\cdot 4 \\cdot \\sqrt{6} = 24 \\cdot \\sqrt{6}$.",
    "$\\frac{1}{\\sqrt{6}} = \\frac{\\sqrt{6}}{6}$.",
    "$24 \\cdot \\sqrt{6} \\cdot \\frac{\\sqrt{6}}{6} = 24$."
   ]
  },
  {
   "id": "16.fipi.BC29C8",
   "fipi": "BC29C8",
   "group": "roots--421bed994c",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\dfrac{{(8\\sqrt{3})}^{2}}{48}$.</p>",
   "steps": [
    "$\\left(8 \\cdot \\sqrt{3}\\right)^{2} = 192$.",
    "$192 \\cdot \\frac{1}{48} = 4$."
   ]
  },
  {
   "id": "16.fipi.BC3200",
   "fipi": "BC3200",
   "group": "trig--66a5fc75bd",
   "answer": "15",
   "text": "<p>Найдите значение выражения $15\\sin 450^\\circ$.</p>",
   "steps": [
    "$450 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{5 \\cdot \\pi}{2}$.",
    "$\\sin{\\left(\\frac{5 \\cdot \\pi}{2} \\right)} = 1$.",
    "$15 \\cdot 1 = 15$."
   ]
  },
  {
   "id": "16.fipi.BCD442",
   "fipi": "BCD442",
   "group": "logs--0f372f3073",
   "answer": "4,25",
   "text": "<p>Найдите значение выражения ${2}^{\\log_{2} 17 - 2}$. </p>",
   "steps": [
    "$\\log_{2}\\left(17\\right) = \\frac{\\ln\\left(17\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(17\\right)}{\\ln\\left(2\\right)} - 2 = -2 + \\frac{\\ln\\left(17\\right)}{\\ln\\left(2\\right)}$.",
    "$2^{-2 + \\frac{\\ln\\left(17\\right)}{\\ln\\left(2\\right)}} = \\frac{17}{4}$.",
    "$\\frac{17}{4} = 4{,}25$."
   ]
  },
  {
   "id": "16.fipi.BCE62B",
   "fipi": "BCE62B",
   "group": "powers--e0e5f1fdaa",
   "answer": "7",
   "text": "<p>Найдите значение выражения $\\dfrac{{7}^{-3}}{{({7}^{2})}^{-2}}\\,$.</p>",
   "steps": [
    "$7^{2} = 49$.",
    "$\\frac{1}{\\frac{1}{2401}} = 2401$.",
    "$\\frac{1}{343} \\cdot 2401 = 7$."
   ]
  },
  {
   "id": "16.fipi.BD2CDA",
   "fipi": "BD2CDA",
   "group": "logs--48bbf84651",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\log_{\\sqrt{2}} ({2}^{2})$. </p>",
   "steps": [
    "$2^{2} = 4$.",
    "$\\log_{\\sqrt{2}}\\left(4\\right) = 4$."
   ]
  },
  {
   "id": "16.fipi.BE2A16",
   "fipi": "BE2A16",
   "group": "roots--5c6aaa595c",
   "answer": "14",
   "text": "<p>Найдите значение выражения $\\sqrt{28} \\cdot \\sqrt{7}$.</p> <p> </p>",
   "steps": [
    "$\\sqrt{28} = 2 \\cdot \\sqrt{7}$.",
    "$2 \\cdot \\sqrt{7} \\cdot \\sqrt{7} = 14$."
   ]
  },
  {
   "id": "16.fipi.BE4C1F",
   "fipi": "BE4C1F",
   "group": "logs--0f372f3073",
   "answer": "36",
   "text": "<p>Найдите значение выражения  ${5}^{2\\log_{5} 6}$.</p>",
   "steps": [
    "$\\log_{5}\\left(6\\right) = \\frac{\\ln\\left(6\\right)}{\\ln\\left(5\\right)}$.",
    "$2 \\cdot \\frac{\\ln\\left(6\\right)}{\\ln\\left(5\\right)} = \\frac{2 \\cdot \\ln\\left(6\\right)}{\\ln\\left(5\\right)}$.",
    "$5^{\\frac{2 \\cdot \\ln\\left(6\\right)}{\\ln\\left(5\\right)}} = 36$."
   ]
  },
  {
   "id": "16.fipi.BE89C0",
   "fipi": "BE89C0",
   "group": "logs--236ba03f89",
   "answer": "4",
   "text": "<p>Найдите значение выражения  $\\log_{2} 64 - \\log_{2} 4$.</p>",
   "steps": [
    "$\\log_{2}\\left(64\\right) = 6$.",
    "$\\log_{2}\\left(4\\right) = 2$.",
    "$\\left(-1\\right) \\cdot 2 = -2$.",
    "$6 - 2 = 4$."
   ]
  },
  {
   "id": "16.fipi.BEF032",
   "fipi": "BEF032",
   "group": "logs--48bbf84651",
   "answer": "12",
   "text": "<p>Найдите значение выражения $\\log_{\\sqrt{5}} \\left({5}^{6}\\right)$. </p>",
   "steps": [
    "$5^{6} = 15625$.",
    "$\\log_{\\sqrt{5}}\\left(15625\\right) = 12$."
   ]
  },
  {
   "id": "16.fipi.BF7703",
   "fipi": "BF7703",
   "group": "powers--76d26d1d02",
   "answer": "8",
   "text": "<p>Найдите значение выражения  $\\dfrac{{4}^{8}}{{2}^{13}}$.</p>",
   "steps": [
    "$4^{8} = 65536$.",
    "$2^{13} = 8192$.",
    "$65536 \\cdot \\frac{1}{8192} = 8$."
   ]
  },
  {
   "id": "16.fipi.BFD120",
   "fipi": "BFD120",
   "group": "roots--421bed994c",
   "answer": "7,5",
   "text": "<p>Найдите значение выражения $\\dfrac{{(6\\sqrt{5})}^{2}}{24}$.</p>",
   "steps": [
    "$\\left(6 \\cdot \\sqrt{5}\\right)^{2} = 180$.",
    "$180 \\cdot \\frac{1}{24} = \\frac{15}{2}$.",
    "$\\frac{15}{2} = 7{,}5$."
   ]
  },
  {
   "id": "16.fipi.C0A6ED",
   "fipi": "C0A6ED",
   "group": "roots--32eef58dcd",
   "answer": "9",
   "text": "<p>Найдите значение выражения $(\\sqrt{11} - \\sqrt{2})(\\sqrt{11} + \\sqrt{2})$. </p>",
   "steps": [
    "$\\sqrt{11} + \\sqrt{2} = \\sqrt{2} + \\sqrt{11}$.",
    "$\\left(\\sqrt{11} - \\sqrt{2}\\right) \\cdot \\left(\\sqrt{2} + \\sqrt{11}\\right) = 9$."
   ]
  },
  {
   "id": "16.fipi.C0DDC4",
   "fipi": "C0DDC4",
   "group": "logs--236ba03f89",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\log_{2} 112 - \\log_{2} 7$. </p>",
   "steps": [
    "$\\log_{2}\\left(112\\right) = \\frac{\\ln\\left(112\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(7\\right) = \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(112\\right)}{\\ln\\left(2\\right)} - \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)} = 4$."
   ]
  },
  {
   "id": "16.fipi.C1C2A3",
   "fipi": "C1C2A3",
   "group": "logs--0f372f3073",
   "answer": "6",
   "text": "<p>Найдите значение выражения ${2}^{{1 + \\log}_{2}3}$.</p>",
   "steps": [
    "$\\log_{2}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)}$.",
    "$1 + \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)} = \\frac{\\ln\\left(6\\right)}{\\ln\\left(2\\right)}$.",
    "$2^{\\frac{\\ln\\left(6\\right)}{\\ln\\left(2\\right)}} = 6$."
   ]
  },
  {
   "id": "16.fipi.C1C74D",
   "fipi": "C1C74D",
   "group": "logs--0f372f3073",
   "answer": "42",
   "text": "<p>Найдите значение выражения ${7}^{{1 + \\log}_{7}6}$.</p>",
   "steps": [
    "$\\log_{7}\\left(6\\right) = \\frac{\\ln\\left(6\\right)}{\\ln\\left(7\\right)}$.",
    "$1 + \\frac{\\ln\\left(6\\right)}{\\ln\\left(7\\right)} = \\frac{\\ln\\left(42\\right)}{\\ln\\left(7\\right)}$.",
    "$7^{\\frac{\\ln\\left(42\\right)}{\\ln\\left(7\\right)}} = 42$."
   ]
  },
  {
   "id": "16.fipi.C252E5",
   "fipi": "C252E5",
   "group": "powers--e0e5f1fdaa",
   "answer": "16",
   "text": "<p>Найдите значение выражения  $\\dfrac{{({2}^{- 3})}^{2}}{{2}^{- 10}}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{8}\\right)^{2} = \\frac{1}{64}$.",
    "$\\frac{1}{\\frac{1}{1024}} = 1024$.",
    "$\\frac{1}{64} \\cdot 1024 = 16$."
   ]
  },
  {
   "id": "16.fipi.C2B2FD",
   "fipi": "C2B2FD",
   "group": "roots--7f99b09cc4",
   "answer": "18",
   "text": "<p>Найдите значение выражения  $\\dfrac{3}{2}\\sqrt{72} \\cdot \\sqrt{2}$.</p>",
   "steps": [
    "$3 \\cdot \\frac{1}{2} = \\frac{3}{2}$.",
    "$\\sqrt{72} = 6 \\cdot \\sqrt{2}$.",
    "$\\frac{3 \\cdot 6 \\cdot \\sqrt{2}}{2} = 9 \\cdot \\sqrt{2}$.",
    "$9 \\cdot \\sqrt{2} \\cdot \\sqrt{2} = 18$."
   ]
  },
  {
   "id": "16.fipi.C351CD",
   "fipi": "C351CD",
   "group": "roots--7f99b09cc4",
   "answer": "6",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{180}}{\\sqrt{5}}$.</p>",
   "steps": [
    "$\\sqrt{180} = 6 \\cdot \\sqrt{5}$.",
    "$\\frac{1}{\\sqrt{5}} = \\frac{\\sqrt{5}}{5}$.",
    "$6 \\cdot \\sqrt{5} \\cdot \\frac{\\sqrt{5}}{5} = 6$."
   ]
  },
  {
   "id": "16.fipi.C43E8D",
   "fipi": "C43E8D",
   "group": "powers--2b04a60e2c",
   "answer": "7650",
   "text": "<p>Найдите значение выражения $9{,}5 \\cdot {10}^{2} + 6{,}7 \\cdot {10}^{3}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{19}{2} \\cdot 100 = 950$.",
    "$10^{3} = 1000$.",
    "$\\frac{67}{10} \\cdot 1000 = 6700$.",
    "$950 + 6700 = 7650$."
   ]
  },
  {
   "id": "16.fipi.C45E5A",
   "fipi": "C45E5A",
   "group": "roots--7f99b09cc4",
   "answer": "35",
   "text": "<p>Найдите значение выражения  $\\dfrac{7\\sqrt{175}}{\\sqrt{7}}$.</p>",
   "steps": [
    "$\\sqrt{175} = 5 \\cdot \\sqrt{7}$.",
    "$7 \\cdot 5 \\cdot \\sqrt{7} = 35 \\cdot \\sqrt{7}$.",
    "$\\frac{1}{\\sqrt{7}} = \\frac{\\sqrt{7}}{7}$.",
    "$35 \\cdot \\sqrt{7} \\cdot \\frac{\\sqrt{7}}{7} = 35$."
   ]
  },
  {
   "id": "16.fipi.C4CB15",
   "fipi": "C4CB15",
   "group": "powers--2b04a60e2c",
   "answer": "90",
   "text": "<p>Найдите значение выражения $(6 \\cdot {10}^{2}).(1{,}5 \\cdot {10}^{-1})$.</p>",
   "steps": [
    "600·0,15"
   ]
  },
  {
   "id": "16.fipi.C4D6EB",
   "fipi": "C4D6EB",
   "group": "powers--b1c428cd7c",
   "answer": "5000",
   "text": "<p>Найдите значение выражения $\\dfrac{2{,}5 \\cdot {10}^{2}}{5 \\cdot {10}^{-2}}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{5}{2} \\cdot 100 = 250$.",
    "$5 \\cdot \\frac{1}{100} = \\frac{1}{20}$.",
    "$\\frac{1}{\\frac{1}{20}} = 20$.",
    "$250 \\cdot 20 = 5000$."
   ]
  },
  {
   "id": "16.fipi.C53807",
   "fipi": "C53807",
   "group": "powers--65c501b17c",
   "answer": "0,75",
   "text": "<p>Найдите значение выражения $\\dfrac{{48}^{13}}{{8}^{14} \\cdot {6}^{12}}$.</p>",
   "steps": [
    "$48^{13} = 7180192468708211294208$.",
    "$8^{14} = 4398046511104$.",
    "$6^{12} = 2176782336$.",
    "$4398046511104 \\cdot 2176782336 = 9573589958277615058944$.",
    "$7180192468708211294208 \\cdot \\frac{1}{9573589958277615058944} = \\frac{3}{4}$.",
    "$\\frac{3}{4} = 0{,}75$."
   ]
  },
  {
   "id": "16.fipi.C58700",
   "fipi": "C58700",
   "group": "logs--0f372f3073",
   "answer": "150",
   "text": "<p>Найдите значение выражения ${5}^{{2 + \\log}_{5}6}$.</p>",
   "steps": [
    "$\\log_{5}\\left(6\\right) = \\frac{\\ln\\left(6\\right)}{\\ln\\left(5\\right)}$.",
    "$2 + \\frac{\\ln\\left(6\\right)}{\\ln\\left(5\\right)} = \\frac{\\ln\\left(150\\right)}{\\ln\\left(5\\right)}$.",
    "$5^{\\frac{\\ln\\left(150\\right)}{\\ln\\left(5\\right)}} = 150$."
   ]
  },
  {
   "id": "16.fipi.C596D0",
   "fipi": "C596D0",
   "group": "trig--c52439c0c7",
   "answer": "-9",
   "text": "<p>Найдите значение выражения  $-18\\cos 780^\\circ$.</p>",
   "steps": [
    "$780 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{13 \\cdot \\pi}{3}$.",
    "$\\cos{\\left(\\frac{13 \\cdot \\pi}{3} \\right)} = \\frac{1}{2}$.",
    "$\\left(-18\\right) \\cdot \\frac{1}{2} = -9$."
   ]
  },
  {
   "id": "16.fipi.C5B202",
   "fipi": "C5B202",
   "group": "logs--0f372f3073",
   "answer": "0,75",
   "text": "<p>Найдите значение выражения ${2}^{\\log_{2} 6 - 3}$.</p>",
   "steps": [
    "$\\log_{2}\\left(6\\right) = \\frac{\\ln\\left(6\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(6\\right)}{\\ln\\left(2\\right)} - 3 = -2 + \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)}$.",
    "$2^{-2 + \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)}} = \\frac{3}{4}$.",
    "$\\frac{3}{4} = 0{,}75$."
   ]
  },
  {
   "id": "16.fipi.C6291A",
   "fipi": "C6291A",
   "group": "logs--0f372f3073",
   "answer": "750",
   "text": "<p>Найдите значение выражения ${5}^{{3 + \\log}_{5}6}$.</p>",
   "steps": [
    "$\\log_{5}\\left(6\\right) = \\frac{\\ln\\left(6\\right)}{\\ln\\left(5\\right)}$.",
    "$3 + \\frac{\\ln\\left(6\\right)}{\\ln\\left(5\\right)} = \\frac{\\ln\\left(750\\right)}{\\ln\\left(5\\right)}$.",
    "$5^{\\frac{\\ln\\left(750\\right)}{\\ln\\left(5\\right)}} = 750$."
   ]
  },
  {
   "id": "16.fipi.C6B51C",
   "fipi": "C6B51C",
   "group": "roots--32eef58dcd",
   "answer": "-9",
   "text": "<p>Найдите значение выражения $(\\sqrt{23} - 4\\sqrt{2})(\\sqrt{23} + 4\\sqrt{2})$. </p>",
   "steps": [
    "$\\left(\\sqrt{23} - 4 \\cdot \\sqrt{2}\\right) \\cdot \\left(\\sqrt{23} + 4 \\cdot \\sqrt{2}\\right) = -9$."
   ]
  },
  {
   "id": "16.fipi.C6CB7D",
   "fipi": "C6CB7D",
   "group": "powers--1180037d58",
   "answer": "9",
   "text": "<p>Найдите значение выражения $\\dfrac{{3}^{-10} \\cdot {3}^{5}}{{3}^{-7}}\\,$.</p>",
   "steps": [
    "$3^{5} = 243$.",
    "$\\frac{1}{59049} \\cdot 243 = \\frac{1}{243}$.",
    "$\\frac{1}{\\frac{1}{2187}} = 2187$.",
    "$\\frac{1}{243} \\cdot 2187 = 9$."
   ]
  },
  {
   "id": "16.fipi.C6D20B",
   "fipi": "C6D20B",
   "group": "powers--0e66b49d04",
   "answer": "21",
   "text": "<p>Найдите значение выражения <sub><div class=\"ege-fig\"><img src=\"ege-base-fipi-img/C6D20B_1.gif\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></div></sub></p>",
   "steps": [
    "√343·√27/√21 = √441"
   ]
  },
  {
   "id": "16.fipi.C6EC2F",
   "fipi": "C6EC2F",
   "group": "roots--32eef58dcd",
   "answer": "668",
   "text": "<p>Найдите значение выражения $(6\\sqrt{19} + 4)(6\\sqrt{19} - 4)$.</p>",
   "steps": [
    "$6 \\cdot \\sqrt{19} + 4 = 4 + 6 \\cdot \\sqrt{19}$.",
    "$6 \\cdot \\sqrt{19} - 4 = -4 + 6 \\cdot \\sqrt{19}$.",
    "$\\left(4 + 6 \\cdot \\sqrt{19}\\right) \\cdot \\left(-4 + 6 \\cdot \\sqrt{19}\\right) = 668$."
   ]
  },
  {
   "id": "16.fipi.C6ECC3",
   "fipi": "C6ECC3",
   "group": "trig--c52439c0c7",
   "answer": "0,25",
   "text": "<p>Найдите $\\cos \\alpha$, если $\\sin \\alpha = -\\dfrac{\\sqrt{15}}{4}$ и $270^\\circ\\lt\\alpha \\lt360^\\circ$.</p>",
   "steps": [
    "По условию $\\sin\\alpha = - \\frac{\\sqrt{15}}{4}$, а угол лежит между $270^\\circ$ и $360^\\circ$.",
    "По основному тождеству $(\\cos\\alpha)^2 = 1 - \\left(- \\frac{\\sqrt{15}}{4}\\right)^2 = \\frac{1}{16}$.",
    "С учётом знака в указанном интервале $\\cos\\alpha = 0{,}25$."
   ]
  },
  {
   "id": "16.fipi.C6EF29",
   "fipi": "C6EF29",
   "group": "powers--b1c428cd7c",
   "answer": "4000",
   "text": "<p>Найдите значение выражения $\\dfrac{1{,}6 \\cdot {10}^{3}}{4 \\cdot {10}^{-1}}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{8}{5} \\cdot 1000 = 1600$.",
    "$4 \\cdot \\frac{1}{10} = \\frac{2}{5}$.",
    "$\\frac{1}{\\frac{2}{5}} = \\frac{5}{2}$.",
    "$1600 \\cdot \\frac{5}{2} = 4000$."
   ]
  },
  {
   "id": "16.fipi.C7427B",
   "fipi": "C7427B",
   "group": "logs--6f132def33",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{2} (\\log_{3} 81)$. </p> <p> </p>",
   "steps": [
    "$\\log_{3}\\left(81\\right) = 4$.",
    "$\\log_{2}\\left(4\\right) = 2$."
   ]
  },
  {
   "id": "16.fipi.C7B6E6",
   "fipi": "C7B6E6",
   "group": "roots--7f99b09cc4",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{150}}{\\sqrt{6}}$. </p>",
   "steps": [
    "$\\sqrt{150} = 5 \\cdot \\sqrt{6}$.",
    "$\\frac{1}{\\sqrt{6}} = \\frac{\\sqrt{6}}{6}$.",
    "$5 \\cdot \\sqrt{6} \\cdot \\frac{\\sqrt{6}}{6} = 5$."
   ]
  },
  {
   "id": "16.fipi.C81F12",
   "fipi": "C81F12",
   "group": "roots--421bed994c",
   "answer": "1,5",
   "text": "<p>Найдите значение выражения $\\dfrac{{(4\\sqrt{6})}^{2}}{64}$.</p>",
   "steps": [
    "$\\left(4 \\cdot \\sqrt{6}\\right)^{2} = 96$.",
    "$96 \\cdot \\frac{1}{64} = \\frac{3}{2}$.",
    "$\\frac{3}{2} = 1{,}5$."
   ]
  },
  {
   "id": "16.fipi.C820E8",
   "fipi": "C820E8",
   "group": "roots--5c6aaa595c",
   "answer": "7",
   "text": "<p>Найдите значение выражения $\\sqrt{10} \\cdot \\sqrt{4{,}9}$. </p>",
   "steps": [
    "$\\sqrt{\\frac{49}{10}} = \\frac{7 \\cdot \\sqrt{10}}{10}$.",
    "$\\sqrt{10} \\cdot \\frac{7 \\cdot \\sqrt{10}}{10} = 7$."
   ]
  },
  {
   "id": "16.fipi.C94E59",
   "fipi": "C94E59",
   "group": "roots--7f99b09cc4",
   "answer": "30",
   "text": "<p>Найдите значение выражения  $\\dfrac{5}{7}\\sqrt{18} \\cdot \\sqrt{98}$.</p>",
   "steps": [
    "$5 \\cdot \\frac{1}{7} = \\frac{5}{7}$.",
    "$\\sqrt{18} = 3 \\cdot \\sqrt{2}$.",
    "$\\frac{5 \\cdot 3 \\cdot \\sqrt{2}}{7} = \\frac{15 \\cdot \\sqrt{2}}{7}$.",
    "$\\sqrt{98} = 7 \\cdot \\sqrt{2}$.",
    "$\\frac{15 \\cdot \\sqrt{2}}{7} \\cdot 7 \\cdot \\sqrt{2} = 30$."
   ]
  },
  {
   "id": "16.fipi.C9BB96",
   "fipi": "C9BB96",
   "group": "roots--421bed994c",
   "answer": "12",
   "text": "<p>Найдите значение выражения $\\sqrt{{2}^{4} \\cdot {3}^{2}}$.</p>",
   "steps": [
    "$2^{4} = 16$.",
    "$3^{2} = 9$.",
    "$16 \\cdot 9 = 144$.",
    "$\\sqrt{144} = 12$."
   ]
  },
  {
   "id": "16.fipi.CAC962",
   "fipi": "CAC962",
   "group": "powers--3c064396fa",
   "answer": "704",
   "text": "<p>Найдите значение выражения $3 \\cdot {4}^{3} + 2 \\cdot {4}^{4}$.</p>",
   "steps": [
    "$4^{3} = 64$.",
    "$3 \\cdot 64 = 192$.",
    "$4^{4} = 256$.",
    "$2 \\cdot 256 = 512$.",
    "$192 + 512 = 704$."
   ]
  },
  {
   "id": "16.fipi.CADB73",
   "fipi": "CADB73",
   "group": "powers--2b04a60e2c",
   "answer": "840",
   "text": "<p>Найдите значение выражения $(3 \\cdot {10}^{5}) \\cdot (2{,}8 \\cdot {10}^{-3})$. </p>",
   "steps": [
    "$10^{5} = 100000$.",
    "$3 \\cdot 100000 = 300000$.",
    "$\\frac{14}{5} \\cdot \\frac{1}{1000} = \\frac{7}{2500}$.",
    "$300000 \\cdot \\frac{7}{2500} = 840$."
   ]
  },
  {
   "id": "16.fipi.CAE21E",
   "fipi": "CAE21E",
   "group": "logs--0f372f3073",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\dfrac{\\log_{5} ({11}^{15})}{3\\log_{5} 11}$.</p>",
   "steps": [
    "$11^{15} = 4177248169415651$.",
    "$\\log_{5}\\left(4177248169415651\\right) = \\frac{15 \\cdot \\ln\\left(11\\right)}{\\ln\\left(5\\right)}$.",
    "$\\log_{5}\\left(11\\right) = \\frac{\\ln\\left(11\\right)}{\\ln\\left(5\\right)}$.",
    "$3 \\cdot \\frac{\\ln\\left(11\\right)}{\\ln\\left(5\\right)} = \\frac{3 \\cdot \\ln\\left(11\\right)}{\\ln\\left(5\\right)}$.",
    "$\\frac{1}{3 \\cdot \\frac{1}{\\ln\\left(5\\right)} \\cdot \\ln\\left(11\\right)} = \\frac{\\ln\\left(5\\right)}{3 \\cdot \\ln\\left(11\\right)}$.",
    "$\\frac{15 \\cdot \\ln\\left(11\\right)}{\\ln\\left(5\\right)} \\cdot \\frac{\\ln\\left(5\\right)}{3 \\cdot \\ln\\left(11\\right)} = 5$."
   ]
  },
  {
   "id": "16.fipi.CB0A1C",
   "fipi": "CB0A1C",
   "group": "trig--c52439c0c7",
   "answer": "-37",
   "text": "<p>Найдите значение выражения  $37\\cos 540^\\circ$.</p>",
   "steps": [
    "$540 \\cdot \\pi \\cdot \\frac{1}{180} = 3 \\cdot \\pi$.",
    "$\\cos{\\left(3 \\cdot \\pi \\right)} = -1$.",
    "$37 \\cdot \\left(-1\\right) = -37$."
   ]
  },
  {
   "id": "16.fipi.CB127A",
   "fipi": "CB127A",
   "group": "logs--6e82e0fc45",
   "answer": "5",
   "text": "<p>Найдите значение выражения  $\\log_{3} 0{,}6 + \\log_{3} 405$.</p>",
   "steps": [
    "$\\log_{3}\\left(\\frac{3}{5}\\right) = 1 - \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)}$.",
    "$\\log_{3}\\left(405\\right) = \\frac{\\ln\\left(405\\right)}{\\ln\\left(3\\right)}$.",
    "$\\left(1 - \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)}\\right) + \\frac{\\ln\\left(405\\right)}{\\ln\\left(3\\right)} = 5$."
   ]
  },
  {
   "id": "16.fipi.CB331D",
   "fipi": "CB331D",
   "group": "roots--32eef58dcd",
   "answer": "348",
   "text": "<p>Найдите значение выражения $(8\\sqrt{6} + 6)(8\\sqrt{6} - 6)$.</p>",
   "steps": [
    "$8 \\cdot \\sqrt{6} + 6 = 6 + 8 \\cdot \\sqrt{6}$.",
    "$8 \\cdot \\sqrt{6} - 6 = -6 + 8 \\cdot \\sqrt{6}$.",
    "$\\left(6 + 8 \\cdot \\sqrt{6}\\right) \\cdot \\left(-6 + 8 \\cdot \\sqrt{6}\\right) = 348$."
   ]
  },
  {
   "id": "16.fipi.CC9C26",
   "fipi": "CC9C26",
   "group": "powers--1180037d58",
   "answer": "25",
   "text": "<p>Найдите значение выражения ${5}^{-1} \\cdot \\dfrac{{5}^{6}}{{5}^{3}}\\,$.</p>",
   "steps": [
    "$5^{6} = 15625$.",
    "$5^{3} = 125$.",
    "$15625 \\cdot \\frac{1}{125} = 125$.",
    "$\\frac{1}{5} \\cdot 125 = 25$."
   ]
  },
  {
   "id": "16.fipi.CCB1C0",
   "fipi": "CCB1C0",
   "group": "powers--2b04a60e2c",
   "answer": "4260",
   "text": "<p>Найдите значение выражения $4{,}6 \\cdot {10}^{2} + 3{,}8 \\cdot {10}^{3}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{23}{5} \\cdot 100 = 460$.",
    "$10^{3} = 1000$.",
    "$\\frac{19}{5} \\cdot 1000 = 3800$.",
    "$460 + 3800 = 4260$."
   ]
  },
  {
   "id": "16.fipi.CCDEC4",
   "fipi": "CCDEC4",
   "group": "roots--32eef58dcd",
   "answer": "25",
   "text": "<p>Найдите значение выражения $\\left(4\\sqrt{2} - \\sqrt{7}\\right)\\left(4\\sqrt{2} + \\sqrt{7}\\right)$. </p>",
   "steps": [
    "$4 \\cdot \\sqrt{2} - \\sqrt{7} = - \\sqrt{7} + 4 \\cdot \\sqrt{2}$.",
    "$4 \\cdot \\sqrt{2} + \\sqrt{7} = \\sqrt{7} + 4 \\cdot \\sqrt{2}$.",
    "$\\left(- \\sqrt{7} + 4 \\cdot \\sqrt{2}\\right) \\cdot \\left(\\sqrt{7} + 4 \\cdot \\sqrt{2}\\right) = 25$."
   ]
  },
  {
   "id": "16.fipi.CCEDA8",
   "fipi": "CCEDA8",
   "group": "powers--76d26d1d02",
   "answer": "2",
   "text": "<p>Найдите значение выражения  $\\dfrac{{8}^{5}}{{2}^{14}}$.</p>",
   "steps": [
    "$8^{5} = 32768$.",
    "$2^{14} = 16384$.",
    "$32768 \\cdot \\frac{1}{16384} = 2$."
   ]
  },
  {
   "id": "16.fipi.CCFECC",
   "fipi": "CCFECC",
   "group": "powers--1180037d58",
   "answer": "256",
   "text": "<p>Найдите значение выражения  $\\dfrac{{2}^{- 5} \\cdot {2}^{9}}{{2}^{- 4}}$.</p>",
   "steps": [
    "$2^{9} = 512$.",
    "$\\frac{1}{32} \\cdot 512 = 16$.",
    "$\\frac{1}{\\frac{1}{16}} = 16$.",
    "$16 \\cdot 16 = 256$."
   ]
  },
  {
   "id": "16.fipi.CD3171",
   "fipi": "CD3171",
   "group": "logs--236ba03f89",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\log_{3} 972 - \\log_{3} 12$.</p>",
   "steps": [
    "$\\log_{3}\\left(972\\right) = \\frac{\\ln\\left(972\\right)}{\\ln\\left(3\\right)}$.",
    "$\\log_{3}\\left(12\\right) = \\frac{\\ln\\left(12\\right)}{\\ln\\left(3\\right)}$.",
    "$- \\frac{\\ln\\left(12\\right)}{\\ln\\left(3\\right)} = -1 - \\frac{\\ln\\left(4\\right)}{\\ln\\left(3\\right)}$.",
    "$\\frac{\\ln\\left(972\\right)}{\\ln\\left(3\\right)} - \\left(1 + \\frac{\\ln\\left(4\\right)}{\\ln\\left(3\\right)}\\right) = 4$."
   ]
  },
  {
   "id": "16.fipi.CEA2B1",
   "fipi": "CEA2B1",
   "group": "powers--e0e5f1fdaa",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\dfrac{{({2}^{-4})}^{2}}{{2}^{-10}}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{16}\\right)^{2} = \\frac{1}{256}$.",
    "$\\frac{1}{\\frac{1}{1024}} = 1024$.",
    "$\\frac{1}{256} \\cdot 1024 = 4$."
   ]
  },
  {
   "id": "16.fipi.CF14AA",
   "fipi": "CF14AA",
   "group": "trig--66a5fc75bd",
   "answer": "-0,25",
   "text": "<p>Найдите $\\sin \\alpha$, если $\\cos \\alpha = - \\dfrac{\\sqrt{15}}{4}$ и $180^\\circ\\lt\\alpha \\lt270^\\circ$.</p>",
   "steps": [
    "По условию $\\cos\\alpha = - \\frac{\\sqrt{15}}{4}$, а угол лежит между $180^\\circ$ и $270^\\circ$.",
    "По основному тождеству $(\\sin\\alpha)^2 = 1 - \\left(- \\frac{\\sqrt{15}}{4}\\right)^2 = \\frac{1}{16}$.",
    "С учётом знака в указанном интервале $\\sin\\alpha = -0{,}25$."
   ]
  },
  {
   "id": "16.fipi.CF17B1",
   "fipi": "CF17B1",
   "group": "powers--76d26d1d02",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\dfrac{{3}^{10}}{{27}^{3}}$.</p>",
   "steps": [
    "$3^{10} = 59049$.",
    "$27^{3} = 19683$.",
    "$59049 \\cdot \\frac{1}{19683} = 3$."
   ]
  },
  {
   "id": "16.fipi.CF636F",
   "fipi": "CF636F",
   "group": "powers--65c501b17c",
   "answer": "45",
   "text": "<p>Найдите значение выражения $\\dfrac{{15}^{7}}{{3}^{5} \\cdot {5}^{6}}$. </p>",
   "steps": [
    "$15^{7} = 170859375$.",
    "$3^{5} = 243$.",
    "$5^{6} = 15625$.",
    "$243 \\cdot 15625 = 3796875$.",
    "$170859375 \\cdot \\frac{1}{3796875} = 45$."
   ]
  },
  {
   "id": "16.fipi.CF7780",
   "fipi": "CF7780",
   "group": "roots--32eef58dcd",
   "answer": "-8",
   "text": "<p>Найдите значение выражения $(2\\sqrt{2} - 4)(2\\sqrt{2} + 4)$.</p>",
   "steps": [
    "$2 \\cdot \\sqrt{2} - 4 = -4 + 2 \\cdot \\sqrt{2}$.",
    "$2 \\cdot \\sqrt{2} + 4 = 4 + 2 \\cdot \\sqrt{2}$.",
    "$\\left(-4 + 2 \\cdot \\sqrt{2}\\right) \\cdot \\left(4 + 2 \\cdot \\sqrt{2}\\right) = -8$."
   ]
  },
  {
   "id": "16.fipi.CFD163",
   "fipi": "CFD163",
   "group": "logs--6f132def33",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\log_{4} (\\log_{2} 16)$.</p> <p> </p>",
   "steps": [
    "$\\log_{2}\\left(16\\right) = 4$.",
    "$\\log_{4}\\left(4\\right) = 1$."
   ]
  },
  {
   "id": "16.fipi.D070BB",
   "fipi": "D070BB",
   "group": "logs--0f372f3073",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\dfrac{\\log_{7} ({11}^{6})}{2\\log_{7} 11}$. </p> <p> </p>",
   "steps": [
    "$11^{6} = 1771561$.",
    "$\\log_{7}\\left(1771561\\right) = \\frac{6 \\cdot \\ln\\left(11\\right)}{\\ln\\left(7\\right)}$.",
    "$\\log_{7}\\left(11\\right) = \\frac{\\ln\\left(11\\right)}{\\ln\\left(7\\right)}$.",
    "$2 \\cdot \\frac{\\ln\\left(11\\right)}{\\ln\\left(7\\right)} = \\frac{2 \\cdot \\ln\\left(11\\right)}{\\ln\\left(7\\right)}$.",
    "$\\frac{1}{2 \\cdot \\frac{1}{\\ln\\left(7\\right)} \\cdot \\ln\\left(11\\right)} = \\frac{\\ln\\left(7\\right)}{2 \\cdot \\ln\\left(11\\right)}$.",
    "$\\frac{6 \\cdot \\ln\\left(11\\right)}{\\ln\\left(7\\right)} \\cdot \\frac{\\ln\\left(7\\right)}{2 \\cdot \\ln\\left(11\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.D097B6",
   "fipi": "D097B6",
   "group": "powers--76d26d1d02",
   "answer": "64",
   "text": "<p>Найдите значение выражения  $\\dfrac{{64}^{2}}{{4}^{3}}$.</p>",
   "steps": [
    "$64^{2} = 4096$.",
    "$4^{3} = 64$.",
    "$4096 \\cdot \\frac{1}{64} = 64$."
   ]
  },
  {
   "id": "16.fipi.D1360A",
   "fipi": "D1360A",
   "group": "powers--1180037d58",
   "answer": "12",
   "text": "<p>Найдите значение выражения $\\dfrac{{12}^{4}}{{12}^{5} \\cdot {12}^{-2}}$.</p>",
   "steps": [
    "$12^{4} = 20736$.",
    "$12^{5} = 248832$.",
    "$248832 \\cdot \\frac{1}{144} = 1728$.",
    "$20736 \\cdot \\frac{1}{1728} = 12$."
   ]
  },
  {
   "id": "16.fipi.D1A65F",
   "fipi": "D1A65F",
   "group": "powers--2b04a60e2c",
   "answer": "0,066",
   "text": "<p>Найдите значение выражения $(6 \\cdot {10}^{-6}) \\cdot (1{,}1 \\cdot {10}^{4})$.</p>",
   "steps": [
    "$6 \\cdot \\frac{1}{1000000} = \\frac{3}{500000}$.",
    "$10^{4} = 10000$.",
    "$\\frac{11}{10} \\cdot 10000 = 11000$.",
    "$\\frac{3}{500000} \\cdot 11000 = \\frac{33}{500}$.",
    "$\\frac{33}{500} = 0{,}066$."
   ]
  },
  {
   "id": "16.fipi.D1D604",
   "fipi": "D1D604",
   "group": "logs--236ba03f89",
   "answer": "6",
   "text": "<p>Найдите значение выражения $\\log_{2} 192 - \\log_{2} 3$. </p>",
   "steps": [
    "$\\log_{2}\\left(192\\right) = \\frac{\\ln\\left(192\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(192\\right)}{\\ln\\left(2\\right)} - \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)} = 6$."
   ]
  },
  {
   "id": "16.fipi.D26279",
   "fipi": "D26279",
   "group": "logs--236ba03f89",
   "answer": "3",
   "text": "<p>Найдите значение выражения  $\\log_{7} 686 - \\log_{7} 2$.</p>",
   "steps": [
    "$\\log_{7}\\left(686\\right) = \\frac{\\ln\\left(686\\right)}{\\ln\\left(7\\right)}$.",
    "$\\log_{7}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(7\\right)}$.",
    "$\\frac{\\ln\\left(686\\right)}{\\ln\\left(7\\right)} - \\frac{\\ln\\left(2\\right)}{\\ln\\left(7\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.D26C56",
   "fipi": "D26C56",
   "group": "powers--2b04a60e2c",
   "answer": "0,746",
   "text": "<p>Найдите значение выражения $6{,}6 \\cdot {10}^{-1} + 8{,}6 \\cdot {10}^{-2}$.</p>",
   "steps": [
    "$\\frac{33}{5} \\cdot \\frac{1}{10} = \\frac{33}{50}$.",
    "$\\frac{43}{5} \\cdot \\frac{1}{100} = \\frac{43}{500}$.",
    "$\\frac{33}{50} + \\frac{43}{500} = \\frac{373}{500}$.",
    "$\\frac{373}{500} = 0{,}746$."
   ]
  },
  {
   "id": "16.fipi.D2F708",
   "fipi": "D2F708",
   "group": "powers--2b04a60e2c",
   "answer": "370,5",
   "text": "<p>Найдите значение выражения  $5 \\cdot {10}^{- 1} + 3 \\cdot {10}^{2} + 7 \\cdot {10}^{1}$.</p>",
   "steps": [
    "$5 \\cdot \\frac{1}{10} = \\frac{1}{2}$.",
    "$10^{2} = 100$.",
    "$3 \\cdot 100 = 300$.",
    "$\\frac{1}{2} + 300 = \\frac{601}{2}$.",
    "$10^{1} = 10$.",
    "$7 \\cdot 10 = 70$.",
    "$\\frac{601}{2} + 70 = \\frac{741}{2}$.",
    "$\\frac{741}{2} = 370{,}5$."
   ]
  },
  {
   "id": "16.fipi.D358DE",
   "fipi": "D358DE",
   "group": "powers--65c501b17c",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\dfrac{{8}^{11} \\cdot {4}^{7}}{{32}^{9}}$.</p>",
   "steps": [
    "$8^{11} = 8589934592$.",
    "$4^{7} = 16384$.",
    "$8589934592 \\cdot 16384 = 140737488355328$.",
    "$32^{9} = 35184372088832$.",
    "$140737488355328 \\cdot \\frac{1}{35184372088832} = 4$."
   ]
  },
  {
   "id": "16.fipi.D4A743",
   "fipi": "D4A743",
   "group": "powers--2b04a60e2c",
   "answer": "70,56",
   "text": "<p>Найдите значение выражения  $5 \\cdot {10}^{- 1} + 7 \\cdot {10}^{1} + 6 \\cdot {10}^{- 2}$.</p>",
   "steps": [
    "$5 \\cdot \\frac{1}{10} = \\frac{1}{2}$.",
    "$10^{1} = 10$.",
    "$7 \\cdot 10 = 70$.",
    "$\\frac{1}{2} + 70 = \\frac{141}{2}$.",
    "$6 \\cdot \\frac{1}{100} = \\frac{3}{50}$.",
    "$\\frac{141}{2} + \\frac{3}{50} = \\frac{1764}{25}$.",
    "$\\frac{1764}{25} = 70{,}56$."
   ]
  },
  {
   "id": "16.fipi.D4E60B",
   "fipi": "D4E60B",
   "group": "powers--2b04a60e2c",
   "answer": "9530",
   "text": "<p>Найдите значение выражения $9 \\cdot {10}^{3} + 5 \\cdot {10}^{2} + 3 \\cdot {10}^{1}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$9 \\cdot 1000 = 9000$.",
    "$10^{2} = 100$.",
    "$5 \\cdot 100 = 500$.",
    "$9000 + 500 = 9500$.",
    "$10^{1} = 10$.",
    "$3 \\cdot 10 = 30$.",
    "$9500 + 30 = 9530$."
   ]
  },
  {
   "id": "16.fipi.D537C1",
   "fipi": "D537C1",
   "group": "roots--7f99b09cc4",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{3 \\cdot 55}}{\\sqrt{5 \\cdot 33}}$.</p>",
   "steps": [
    "$3 \\cdot 55 = 165$.",
    "$5 \\cdot 33 = 165$.",
    "$\\frac{1}{\\sqrt{165}} = \\frac{\\sqrt{165}}{165}$.",
    "$\\sqrt{165} \\cdot \\frac{\\sqrt{165}}{165} = 1$."
   ]
  },
  {
   "id": "16.fipi.D53BD7",
   "fipi": "D53BD7",
   "group": "powers--1180037d58",
   "answer": "81",
   "text": "<p>Найдите значение выражения $\\dfrac{{9}^{-10} \\cdot {9}^{6}}{{9}^{-6}}\\,$.</p>",
   "steps": [
    "$9^{6} = 531441$.",
    "$\\frac{1}{3486784401} \\cdot 531441 = \\frac{1}{6561}$.",
    "$\\frac{1}{\\frac{1}{531441}} = 531441$.",
    "$\\frac{1}{6561} \\cdot 531441 = 81$."
   ]
  },
  {
   "id": "16.fipi.D5AA5C",
   "fipi": "D5AA5C",
   "group": "roots--421bed994c",
   "answer": "12",
   "text": "<p>Найдите значение выражения  $\\sqrt{{3}^{2} \\cdot {4}^{2}}$.</p>\n<p> </p>",
   "steps": [
    "$3^{2} = 9$.",
    "$4^{2} = 16$.",
    "$9 \\cdot 16 = 144$.",
    "$\\sqrt{144} = 12$."
   ]
  },
  {
   "id": "16.fipi.D5B2DC",
   "fipi": "D5B2DC",
   "group": "roots--7f99b09cc4",
   "answer": "15",
   "text": "<p>Найдите значение выражения $\\dfrac{5}{2}\\sqrt{18} \\cdot \\sqrt{2}$. </p>",
   "steps": [
    "$5 \\cdot \\frac{1}{2} = \\frac{5}{2}$.",
    "$\\sqrt{18} = 3 \\cdot \\sqrt{2}$.",
    "$\\frac{5 \\cdot 3 \\cdot \\sqrt{2}}{2} = \\frac{15 \\cdot \\sqrt{2}}{2}$.",
    "$\\frac{15 \\cdot \\sqrt{2}}{2} \\cdot \\sqrt{2} = 15$."
   ]
  },
  {
   "id": "16.fipi.D67D28",
   "fipi": "D67D28",
   "group": "powers--1180037d58",
   "answer": "49",
   "text": "<p>Найдите значение выражения $\\dfrac{{7}^{-3} \\cdot {7}^{9}}{{7}^{4}}$. </p>",
   "steps": [
    "$7^{9} = 40353607$.",
    "$\\frac{1}{343} \\cdot 40353607 = 117649$.",
    "$7^{4} = 2401$.",
    "$117649 \\cdot \\frac{1}{2401} = 49$."
   ]
  },
  {
   "id": "16.fipi.D6AC77",
   "fipi": "D6AC77",
   "group": "logs--6e82e0fc45",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\log_{2} 6{,}4 + \\log_{2} 5$.</p>",
   "steps": [
    "$\\log_{2}\\left(\\frac{32}{5}\\right) = 5 - \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)}$.",
    "$\\left(5 - \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)}\\right) + \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)} = 5$."
   ]
  },
  {
   "id": "16.fipi.D7052A",
   "fipi": "D7052A",
   "group": "powers--65c501b17c",
   "answer": "0,8",
   "text": "<p>Найдите значение выражения $\\dfrac{{20}^{11}}{{4}^{10} \\cdot {5}^{12}}$.</p>",
   "steps": [
    "$20^{11} = 204800000000000$.",
    "$4^{10} = 1048576$.",
    "$5^{12} = 244140625$.",
    "$1048576 \\cdot 244140625 = 256000000000000$.",
    "$204800000000000 \\cdot \\frac{1}{256000000000000} = \\frac{4}{5}$.",
    "$\\frac{4}{5} = 0{,}8$."
   ]
  },
  {
   "id": "16.fipi.D724F9",
   "fipi": "D724F9",
   "group": "logs--0f372f3073",
   "answer": "21",
   "text": "<p>Найдите значение выражения ${7}^{1 + \\log_{7} 3}$.</p>",
   "steps": [
    "$\\log_{7}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(7\\right)}$.",
    "$1 + \\frac{\\ln\\left(3\\right)}{\\ln\\left(7\\right)} = \\frac{\\ln\\left(21\\right)}{\\ln\\left(7\\right)}$.",
    "$7^{\\frac{\\ln\\left(21\\right)}{\\ln\\left(7\\right)}} = 21$."
   ]
  },
  {
   "id": "16.fipi.D7D277",
   "fipi": "D7D277",
   "group": "logs--0f372f3073",
   "answer": "56",
   "text": "<p>Найдите значение выражения ${2}^{{3 + \\log}_{2}7}$.</p>",
   "steps": [
    "$\\log_{2}\\left(7\\right) = \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)}$.",
    "$3 + \\frac{\\ln\\left(7\\right)}{\\ln\\left(2\\right)} = \\frac{\\ln\\left(56\\right)}{\\ln\\left(2\\right)}$.",
    "$2^{\\frac{\\ln\\left(56\\right)}{\\ln\\left(2\\right)}} = 56$."
   ]
  },
  {
   "id": "16.fipi.D7EAF2",
   "fipi": "D7EAF2",
   "group": "powers--1180037d58",
   "answer": "9",
   "text": "<p>Найдите значение выражения $\\dfrac{{3}^{-10} \\cdot {3}^{5}}{{3}^{-7}}\\,$.</p>",
   "steps": [
    "$3^{5} = 243$.",
    "$\\frac{1}{59049} \\cdot 243 = \\frac{1}{243}$.",
    "$\\frac{1}{\\frac{1}{2187}} = 2187$.",
    "$\\frac{1}{243} \\cdot 2187 = 9$."
   ]
  },
  {
   "id": "16.fipi.D822C1",
   "fipi": "D822C1",
   "group": "powers--e0e5f1fdaa",
   "answer": "64",
   "text": "<p>Найдите значение выражения $\\dfrac{{({8}^{- 3})}^{2}}{{8}^{- 8}}$. </p>",
   "steps": [
    "$\\left(\\frac{1}{512}\\right)^{2} = \\frac{1}{262144}$.",
    "$\\frac{1}{\\frac{1}{16777216}} = 16777216$.",
    "$\\frac{1}{262144} \\cdot 16777216 = 64$."
   ]
  },
  {
   "id": "16.fipi.D85E0D",
   "fipi": "D85E0D",
   "group": "roots--7f99b09cc4",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{288}}{3\\sqrt{8}}$.</p>",
   "steps": [
    "$\\sqrt{288} = 12 \\cdot \\sqrt{2}$.",
    "$\\sqrt{8} = 2 \\cdot \\sqrt{2}$.",
    "$3 \\cdot 2 \\cdot \\sqrt{2} = 6 \\cdot \\sqrt{2}$.",
    "$\\frac{1}{6 \\cdot \\sqrt{2}} = \\frac{\\sqrt{2}}{12}$.",
    "$12 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{12} = 2$."
   ]
  },
  {
   "id": "16.fipi.D8F6CB",
   "fipi": "D8F6CB",
   "group": "powers--1180037d58",
   "answer": "243",
   "text": "<p>Найдите значение выражения  $\\dfrac{{3}^{- 6} \\cdot {3}^{2}}{{3}^{- 9}}$.</p>",
   "steps": [
    "$3^{2} = 9$.",
    "$\\frac{1}{729} \\cdot 9 = \\frac{1}{81}$.",
    "$\\frac{1}{\\frac{1}{19683}} = 19683$.",
    "$\\frac{1}{81} \\cdot 19683 = 243$."
   ]
  },
  {
   "id": "16.fipi.D980D6",
   "fipi": "D980D6",
   "group": "roots--7f99b09cc4",
   "answer": "20",
   "text": "<p>Найдите значение выражения  $\\dfrac{5}{2}\\sqrt{2} \\cdot \\sqrt{32}$.</p>",
   "steps": [
    "$5 \\cdot \\frac{1}{2} = \\frac{5}{2}$.",
    "$\\sqrt{32} = 4 \\cdot \\sqrt{2}$.",
    "$\\frac{5 \\cdot \\sqrt{2}}{2} \\cdot 4 \\cdot \\sqrt{2} = 20$."
   ]
  },
  {
   "id": "16.fipi.D9BDAC",
   "fipi": "D9BDAC",
   "group": "powers--76d26d1d02",
   "answer": "4",
   "text": "<p>Найдите значение выражения  $\\dfrac{{8}^{2}}{{2}^{4}}$.</p>",
   "steps": [
    "$8^{2} = 64$.",
    "$2^{4} = 16$.",
    "$64 \\cdot \\frac{1}{16} = 4$."
   ]
  },
  {
   "id": "16.fipi.D9F5B0",
   "fipi": "D9F5B0",
   "group": "roots--89887c7650",
   "answer": "5",
   "text": "<p>Найдите значение выражения $(\\sqrt{20} - \\sqrt{5})\\sqrt{5}$.</p>",
   "steps": [
    "$\\sqrt{20} = 2 \\cdot \\sqrt{5}$.",
    "$2 \\cdot \\sqrt{5} - \\sqrt{5} = \\sqrt{5}$.",
    "$\\sqrt{5} \\cdot \\sqrt{5} = 5$."
   ]
  },
  {
   "id": "16.fipi.D9F9BC",
   "fipi": "D9F9BC",
   "group": "roots--7f99b09cc4",
   "answer": "12",
   "text": "<p>Найдите значение выражения $\\dfrac{4}{5}\\sqrt{5} \\cdot \\sqrt{45}$.</p>",
   "steps": [
    "$4 \\cdot \\frac{1}{5} = \\frac{4}{5}$.",
    "$\\sqrt{45} = 3 \\cdot \\sqrt{5}$.",
    "$\\frac{4 \\cdot \\sqrt{5}}{5} \\cdot 3 \\cdot \\sqrt{5} = 12$."
   ]
  },
  {
   "id": "16.fipi.D9FD18",
   "fipi": "D9FD18",
   "group": "powers--2b04a60e2c",
   "answer": "3040",
   "text": "<p>Найдите значение выражения $9{,}4 \\cdot {10}^{2} + 2{,}1 \\cdot {10}^{3}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{47}{5} \\cdot 100 = 940$.",
    "$10^{3} = 1000$.",
    "$\\frac{21}{10} \\cdot 1000 = 2100$.",
    "$940 + 2100 = 3040$."
   ]
  },
  {
   "id": "16.fipi.DA2A57",
   "fipi": "DA2A57",
   "group": "powers--1180037d58",
   "answer": "8",
   "text": "<p>Найдите значение выражения $\\dfrac{{2}^{-8} \\cdot {2}^{9}}{{2}^{-2}}\\,$.</p>",
   "steps": [
    "$2^{9} = 512$.",
    "$\\frac{1}{256} \\cdot 512 = 2$.",
    "$\\frac{1}{\\frac{1}{4}} = 4$.",
    "$2 \\cdot 4 = 8$."
   ]
  },
  {
   "id": "16.fipi.DA58EE",
   "fipi": "DA58EE",
   "group": "trig--c52439c0c7",
   "answer": "0,9",
   "text": "<p>Найдите $\\cos \\alpha \\,$, если $\\sin \\alpha = \\dfrac{\\sqrt{19}}{10}$ и $0^\\circ\\lt\\alpha \\lt90^\\circ$. </p>",
   "steps": [
    "По условию $\\sin\\alpha = \\frac{\\sqrt{19}}{10}$, а угол лежит между $0^\\circ$ и $90^\\circ$.",
    "По основному тождеству $(\\cos\\alpha)^2 = 1 - \\left(\\frac{\\sqrt{19}}{10}\\right)^2 = \\frac{81}{100}$.",
    "С учётом знака в указанном интервале $\\cos\\alpha = 0{,}9$."
   ]
  },
  {
   "id": "16.fipi.DA66D5",
   "fipi": "DA66D5",
   "group": "powers--76d26d1d02",
   "answer": "16",
   "text": "<p>Найдите значение выражения  $\\dfrac{{2}^{14}}{{4}^{5}}$.</p>",
   "steps": [
    "$2^{14} = 16384$.",
    "$4^{5} = 1024$.",
    "$16384 \\cdot \\frac{1}{1024} = 16$."
   ]
  },
  {
   "id": "16.fipi.DAC572",
   "fipi": "DAC572",
   "group": "powers--76d26d1d02",
   "answer": "64",
   "text": "<p>Найдите значение выражения  $\\dfrac{{4}^{9}}{{64}^{2}}$.</p>",
   "steps": [
    "$4^{9} = 262144$.",
    "$64^{2} = 4096$.",
    "$262144 \\cdot \\frac{1}{4096} = 64$."
   ]
  },
  {
   "id": "16.fipi.DB6EAC",
   "fipi": "DB6EAC",
   "group": "powers--e0e5f1fdaa",
   "answer": "49",
   "text": "<p>Найдите значение выражения $\\dfrac{{7}^{-4}}{{({7}^{3})}^{-2}}\\,$.</p>",
   "steps": [
    "$7^{3} = 343$.",
    "$\\frac{1}{\\frac{1}{117649}} = 117649$.",
    "$\\frac{1}{2401} \\cdot 117649 = 49$."
   ]
  },
  {
   "id": "16.fipi.DBD67B",
   "fipi": "DBD67B",
   "group": "roots--32eef58dcd",
   "answer": "14",
   "text": "<p>Найдите значение выражения $(\\sqrt{17} - \\sqrt{3})(\\sqrt{17} + \\sqrt{3})$. </p> <p> </p>",
   "steps": [
    "$\\sqrt{17} + \\sqrt{3} = \\sqrt{3} + \\sqrt{17}$.",
    "$\\left(\\sqrt{17} - \\sqrt{3}\\right) \\cdot \\left(\\sqrt{3} + \\sqrt{17}\\right) = 14$."
   ]
  },
  {
   "id": "16.fipi.DC10CF",
   "fipi": "DC10CF",
   "group": "logs--6e82e0fc45",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{6} 1{,}5 + \\log_{6} 24$. </p>",
   "steps": [
    "$\\log_{6}\\left(\\frac{3}{2}\\right) = \\frac{- \\ln\\left(2\\right) + \\ln\\left(3\\right)}{\\ln\\left(6\\right)}$.",
    "$\\log_{6}\\left(24\\right) = \\frac{\\ln\\left(24\\right)}{\\ln\\left(6\\right)}$.",
    "$\\frac{- \\ln\\left(2\\right) + \\ln\\left(3\\right)}{\\ln\\left(6\\right)} + \\frac{\\ln\\left(24\\right)}{\\ln\\left(6\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.DC7C73",
   "fipi": "DC7C73",
   "group": "powers--76d26d1d02",
   "answer": "343",
   "text": "<p>Найдите значение выражения  $\\dfrac{{49}^{3}}{{7}^{3}}$.</p>",
   "steps": [
    "$49^{3} = 117649$.",
    "$7^{3} = 343$.",
    "$117649 \\cdot \\frac{1}{343} = 343$."
   ]
  },
  {
   "id": "16.fipi.DCC33D",
   "fipi": "DCC33D",
   "group": "roots--32eef58dcd",
   "answer": "208",
   "text": "<p>Найдите значение выражения $(4\\sqrt{14} - 4)(4\\sqrt{14} + 4)$.</p>",
   "steps": [
    "$4 \\cdot \\sqrt{14} - 4 = -4 + 4 \\cdot \\sqrt{14}$.",
    "$4 \\cdot \\sqrt{14} + 4 = 4 + 4 \\cdot \\sqrt{14}$.",
    "$\\left(-4 + 4 \\cdot \\sqrt{14}\\right) \\cdot \\left(4 + 4 \\cdot \\sqrt{14}\\right) = 208$."
   ]
  },
  {
   "id": "16.fipi.DCCD50",
   "fipi": "DCCD50",
   "group": "logs--48bbf84651",
   "answer": "3",
   "text": "<p>Найдите значение выражения  $\\log_{\\sqrt[3]{5}} 5$.</p>",
   "steps": [
    "$\\log_{\\sqrt[3]{5}}\\left(5\\right) = 3$."
   ]
  },
  {
   "id": "16.fipi.DCDFE8",
   "fipi": "DCDFE8",
   "group": "powers--b1c428cd7c",
   "answer": "300",
   "text": "<p>Найдите значение выражения $\\dfrac{0{,}9 \\cdot {10}^{2}}{3 \\cdot {10}^{-1}}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{9}{10} \\cdot 100 = 90$.",
    "$3 \\cdot \\frac{1}{10} = \\frac{3}{10}$.",
    "$\\frac{1}{\\frac{3}{10}} = \\frac{10}{3}$.",
    "$90 \\cdot \\frac{10}{3} = 300$."
   ]
  },
  {
   "id": "16.fipi.DD8657",
   "fipi": "DD8657",
   "group": "trig--c52439c0c7",
   "answer": "57",
   "text": "<p>Найдите значение выражения $57\\sqrt{2}\\cos 405^\\circ$.</p>",
   "steps": [
    "$405 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{9 \\cdot \\pi}{4}$.",
    "$\\cos{\\left(\\frac{9 \\cdot \\pi}{4} \\right)} = \\frac{\\sqrt{2}}{2}$.",
    "$57 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{2} = 57$."
   ]
  },
  {
   "id": "16.fipi.DDB3F8",
   "fipi": "DDB3F8",
   "group": "powers--2b04a60e2c",
   "answer": "6170",
   "text": "<p>Найдите значение выражения $5{,}9 \\cdot {10}^{3} + 2{,}7 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$10^{3} = 1000$.",
    "$\\frac{59}{10} \\cdot 1000 = 5900$.",
    "$10^{2} = 100$.",
    "$\\frac{27}{10} \\cdot 100 = 270$.",
    "$5900 + 270 = 6170$."
   ]
  },
  {
   "id": "16.fipi.DDCA0C",
   "fipi": "DDCA0C",
   "group": "logs--0f372f3073",
   "answer": "36",
   "text": "<p>Найдите значение выражения  ${4}^{2\\log_{4} 6}$.</p>",
   "steps": [
    "$\\log_{4}\\left(6\\right) = \\ln\\left(6^{\\frac{1}{\\ln\\left(4\\right)}}\\right)$.",
    "$2 \\cdot \\ln\\left(6^{\\frac{1}{\\ln\\left(4\\right)}}\\right) = \\frac{2 \\cdot \\ln\\left(6\\right)}{\\ln\\left(4\\right)}$.",
    "$4^{\\frac{2 \\cdot \\ln\\left(6\\right)}{\\ln\\left(4\\right)}} = 36$."
   ]
  },
  {
   "id": "16.fipi.DF0281",
   "fipi": "DF0281",
   "group": "logs--0f372f3073",
   "answer": "625",
   "text": "<p>Найдите значение выражения  ${3}^{4\\log_{3} 5}$.</p>",
   "steps": [
    "$\\log_{3}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)}$.",
    "$4 \\cdot \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)} = \\frac{4 \\cdot \\ln\\left(5\\right)}{\\ln\\left(3\\right)}$.",
    "$3^{\\frac{4 \\cdot \\ln\\left(5\\right)}{\\ln\\left(3\\right)}} = 625$."
   ]
  },
  {
   "id": "16.fipi.DF27C5",
   "fipi": "DF27C5",
   "group": "trig--a44f415400",
   "answer": "-17",
   "text": "<p>Найдите значение выражения  $-17\\operatorname{tg} 765^\\circ$.</p>",
   "steps": [
    "$765 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{17 \\cdot \\pi}{4}$.",
    "$\\tan{\\left(\\frac{17 \\cdot \\pi}{4} \\right)} = 1$.",
    "$\\left(-17\\right) \\cdot 1 = -17$."
   ]
  },
  {
   "id": "16.fipi.DF38B9",
   "fipi": "DF38B9",
   "group": "roots--7f99b09cc4",
   "answer": "54",
   "text": "<p>Найдите значение выражения  $\\dfrac{9\\sqrt{216}}{\\sqrt{6}}$.</p>",
   "steps": [
    "$\\sqrt{216} = 6 \\cdot \\sqrt{6}$.",
    "$9 \\cdot 6 \\cdot \\sqrt{6} = 54 \\cdot \\sqrt{6}$.",
    "$\\frac{1}{\\sqrt{6}} = \\frac{\\sqrt{6}}{6}$.",
    "$54 \\cdot \\sqrt{6} \\cdot \\frac{\\sqrt{6}}{6} = 54$."
   ]
  },
  {
   "id": "16.fipi.DFB6AF",
   "fipi": "DFB6AF",
   "group": "powers--e0e5f1fdaa",
   "answer": "16",
   "text": "<p>Найдите значение выражения $\\dfrac{{4}^{-10}}{{({4}^{4})}^{-3}}\\,$. </p>",
   "steps": [
    "$4^{4} = 256$.",
    "$\\frac{1}{\\frac{1}{16777216}} = 16777216$.",
    "$\\frac{1}{1048576} \\cdot 16777216 = 16$."
   ]
  },
  {
   "id": "16.fipi.DFEC2D",
   "fipi": "DFEC2D",
   "group": "roots--7f99b09cc4",
   "answer": "32",
   "text": "<p>Найдите значение выражения $\\dfrac{8\\sqrt{80}}{\\sqrt{5}}$.</p>",
   "steps": [
    "$\\sqrt{80} = 4 \\cdot \\sqrt{5}$.",
    "$8 \\cdot 4 \\cdot \\sqrt{5} = 32 \\cdot \\sqrt{5}$.",
    "$\\frac{1}{\\sqrt{5}} = \\frac{\\sqrt{5}}{5}$.",
    "$32 \\cdot \\sqrt{5} \\cdot \\frac{\\sqrt{5}}{5} = 32$."
   ]
  },
  {
   "id": "16.fipi.E082F8",
   "fipi": "E082F8",
   "group": "powers--1180037d58",
   "answer": "36",
   "text": "<p>Найдите значение выражения $\\dfrac{{6}^{5}}{{6}^{6} \\cdot {6}^{-3}}\\,$.</p>",
   "steps": [
    "$6^{5} = 7776$.",
    "$6^{6} = 46656$.",
    "$46656 \\cdot \\frac{1}{216} = 216$.",
    "$7776 \\cdot \\frac{1}{216} = 36$."
   ]
  },
  {
   "id": "16.fipi.E08AA3",
   "fipi": "E08AA3",
   "group": "logs--6e82e0fc45",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{15} 5 + \\log_{15} 45$. </p> <p> </p>",
   "steps": [
    "$\\log_{15}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{\\ln\\left(15\\right)}$.",
    "$\\log_{15}\\left(45\\right) = \\frac{\\ln\\left(45\\right)}{\\ln\\left(15\\right)}$.",
    "$\\frac{\\ln\\left(5\\right)}{\\ln\\left(15\\right)} + \\frac{\\ln\\left(45\\right)}{\\ln\\left(15\\right)} = 2$."
   ]
  },
  {
   "id": "16.fipi.E09AC3",
   "fipi": "E09AC3",
   "group": "roots--7f99b09cc4",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{20}}{\\sqrt{5}}$. </p>",
   "steps": [
    "$\\sqrt{20} = 2 \\cdot \\sqrt{5}$.",
    "$\\frac{1}{\\sqrt{5}} = \\frac{\\sqrt{5}}{5}$.",
    "$2 \\cdot \\sqrt{5} \\cdot \\frac{\\sqrt{5}}{5} = 2$."
   ]
  },
  {
   "id": "16.fipi.E22BC4",
   "fipi": "E22BC4",
   "group": "roots--32eef58dcd",
   "answer": "14",
   "text": "<p>Найдите значение выражения $(\\sqrt{23} + 3)(\\sqrt{23} - 3)$.</p>",
   "steps": [
    "$\\sqrt{23} + 3 = 3 + \\sqrt{23}$.",
    "$\\sqrt{23} - 3 = -3 + \\sqrt{23}$.",
    "$\\left(3 + \\sqrt{23}\\right) \\cdot \\left(-3 + \\sqrt{23}\\right) = 14$."
   ]
  },
  {
   "id": "16.fipi.E3CE62",
   "fipi": "E3CE62",
   "group": "roots--421bed994c",
   "answer": "5,5",
   "text": "<p>Найдите значение выражения $\\dfrac{66}{{(2\\sqrt{3})}^{2}}$.</p>",
   "steps": [
    "$\\left(2 \\cdot \\sqrt{3}\\right)^{2} = 12$.",
    "$66 \\cdot \\frac{1}{12} = \\frac{11}{2}$.",
    "$\\frac{11}{2} = 5{,}5$."
   ]
  },
  {
   "id": "16.fipi.E4D85E",
   "fipi": "E4D85E",
   "group": "roots--421bed994c",
   "answer": "20",
   "text": "<p>Найдите значение выражения $\\sqrt{{2}^{4} \\cdot {5}^{2}}$.</p> <p> </p>",
   "steps": [
    "$2^{4} = 16$.",
    "$5^{2} = 25$.",
    "$16 \\cdot 25 = 400$.",
    "$\\sqrt{400} = 20$."
   ]
  },
  {
   "id": "16.fipi.E4E04D",
   "fipi": "E4E04D",
   "group": "powers--76d26d1d02",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\dfrac{{4}^{5}}{{2}^{6}}:{2}^{2}$.</p>",
   "steps": [
    "$4^{5} = 1024$.",
    "$2^{6} = 64$.",
    "$1024 \\cdot \\frac{1}{64} = 16$.",
    "$2^{2} = 4$.",
    "$16 \\cdot \\frac{1}{4} = 4$."
   ]
  },
  {
   "id": "16.fipi.E4F1CC",
   "fipi": "E4F1CC",
   "group": "logs--0f372f3073",
   "answer": "15",
   "text": "<p>Найдите значение выражения ${5}^{{1 + \\log}_{5}3}$. </p>",
   "steps": [
    "$\\log_{5}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(5\\right)}$.",
    "$1 + \\frac{\\ln\\left(3\\right)}{\\ln\\left(5\\right)} = \\frac{\\ln\\left(15\\right)}{\\ln\\left(5\\right)}$.",
    "$5^{\\frac{\\ln\\left(15\\right)}{\\ln\\left(5\\right)}} = 15$."
   ]
  },
  {
   "id": "16.fipi.E55CB8",
   "fipi": "E55CB8",
   "group": "powers--65c501b17c",
   "answer": "12",
   "text": "<p>Найдите значение выражения $\\dfrac{{2}^{9} \\cdot {3}^{8}}{{6}^{7}}$.</p>",
   "steps": [
    "$2^{9} = 512$.",
    "$3^{8} = 6561$.",
    "$512 \\cdot 6561 = 3359232$.",
    "$6^{7} = 279936$.",
    "$3359232 \\cdot \\frac{1}{279936} = 12$."
   ]
  },
  {
   "id": "16.fipi.E58678",
   "fipi": "E58678",
   "group": "roots--5c6aaa595c",
   "answer": "6",
   "text": "<p>Найдите значение выражения $\\sqrt{12} \\cdot \\sqrt{3}$.</p> <p> </p>",
   "steps": [
    "$\\sqrt{12} = 2 \\cdot \\sqrt{3}$.",
    "$2 \\cdot \\sqrt{3} \\cdot \\sqrt{3} = 6$."
   ]
  },
  {
   "id": "16.fipi.E59946",
   "fipi": "E59946",
   "group": "powers--e0e5f1fdaa",
   "answer": "36",
   "text": "<p>Найдите значение выражения $\\dfrac{{6}^{-4}}{{({6}^{3})}^{-2}}\\,$. </p>",
   "steps": [
    "$6^{3} = 216$.",
    "$\\frac{1}{\\frac{1}{46656}} = 46656$.",
    "$\\frac{1}{1296} \\cdot 46656 = 36$."
   ]
  },
  {
   "id": "16.fipi.E5C35F",
   "fipi": "E5C35F",
   "group": "trig--c52439c0c7",
   "answer": "0,3",
   "text": "<p>Найдите $\\cos \\alpha$, если $\\sin \\alpha = -\\dfrac{\\sqrt{91}}{10}$ и $270^\\circ\\lt\\alpha \\lt360^\\circ$.</p>",
   "steps": [
    "По условию $\\sin\\alpha = - \\frac{\\sqrt{91}}{10}$, а угол лежит между $270^\\circ$ и $360^\\circ$.",
    "По основному тождеству $(\\cos\\alpha)^2 = 1 - \\left(- \\frac{\\sqrt{91}}{10}\\right)^2 = \\frac{9}{100}$.",
    "С учётом знака в указанном интервале $\\cos\\alpha = 0{,}3$."
   ]
  },
  {
   "id": "16.fipi.E5DDE5",
   "fipi": "E5DDE5",
   "group": "roots--7f99b09cc4",
   "answer": "16",
   "text": "<p>Найдите значение выражения  $\\dfrac{4}{7}\\sqrt{8} \\cdot \\sqrt{98}$.</p>",
   "steps": [
    "$4 \\cdot \\frac{1}{7} = \\frac{4}{7}$.",
    "$\\sqrt{8} = 2 \\cdot \\sqrt{2}$.",
    "$\\frac{4 \\cdot 2 \\cdot \\sqrt{2}}{7} = \\frac{8 \\cdot \\sqrt{2}}{7}$.",
    "$\\sqrt{98} = 7 \\cdot \\sqrt{2}$.",
    "$\\frac{8 \\cdot \\sqrt{2}}{7} \\cdot 7 \\cdot \\sqrt{2} = 16$."
   ]
  },
  {
   "id": "16.fipi.E734FB",
   "fipi": "E734FB",
   "group": "roots--7f99b09cc4",
   "answer": "5",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{75}}{\\sqrt{3}}$.</p>",
   "steps": [
    "$\\sqrt{75} = 5 \\cdot \\sqrt{3}$.",
    "$\\frac{1}{\\sqrt{3}} = \\frac{\\sqrt{3}}{3}$.",
    "$5 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{3} = 5$."
   ]
  },
  {
   "id": "16.fipi.E75A37",
   "fipi": "E75A37",
   "group": "roots--5c6aaa595c",
   "answer": "22",
   "text": "<p>Найдите значение выражения $\\sqrt{44} \\cdot \\sqrt{11}$. </p> <p> </p>",
   "steps": [
    "$\\sqrt{44} = 2 \\cdot \\sqrt{11}$.",
    "$2 \\cdot \\sqrt{11} \\cdot \\sqrt{11} = 22$."
   ]
  },
  {
   "id": "16.fipi.E76CC9",
   "fipi": "E76CC9",
   "group": "powers--76d26d1d02",
   "answer": "512",
   "text": "<p>Найдите значение выражения  $\\dfrac{{8}^{9}}{{64}^{3}}$.</p>",
   "steps": [
    "$8^{9} = 134217728$.",
    "$64^{3} = 262144$.",
    "$134217728 \\cdot \\frac{1}{262144} = 512$."
   ]
  },
  {
   "id": "16.fipi.E78334",
   "fipi": "E78334",
   "group": "powers--1180037d58",
   "answer": "81",
   "text": "<p>Найдите значение выражения $\\dfrac{{3}^{- 9} \\cdot {3}^{9}}{{3}^{- 4}}$. </p>",
   "steps": [
    "$3^{9} = 19683$.",
    "$\\frac{1}{19683} \\cdot 19683 = 1$.",
    "$\\frac{1}{\\frac{1}{81}} = 81$.",
    "$1 \\cdot 81 = 81$."
   ]
  },
  {
   "id": "16.fipi.E79FB5",
   "fipi": "E79FB5",
   "group": "roots--421bed994c",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\dfrac{{(6\\sqrt{2})}^{2}}{24}$.</p>",
   "steps": [
    "$\\left(6 \\cdot \\sqrt{2}\\right)^{2} = 72$.",
    "$72 \\cdot \\frac{1}{24} = 3$."
   ]
  },
  {
   "id": "16.fipi.E7C566",
   "fipi": "E7C566",
   "group": "powers--2b04a60e2c",
   "answer": "410",
   "text": "<p>Найдите значение выражения $68 \\cdot 10 - 2{,}7 \\cdot {10}^{2}$.</p>",
   "steps": [
    "$68 \\cdot 10 = 680$.",
    "$10^{2} = 100$.",
    "$\\left(- \\frac{27}{10}\\right) \\cdot 100 = -270$.",
    "$680 - 270 = 410$."
   ]
  },
  {
   "id": "16.fipi.E7D233",
   "fipi": "E7D233",
   "group": "powers--2b04a60e2c",
   "answer": "50000",
   "text": "<p>Найдите значение выражения $(7{,}5 \\cdot {10}^{2}):(1{,}5 \\cdot {10}^{-2})$.</p> <p> </p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{15}{2} \\cdot 100 = 750$.",
    "$\\frac{3}{2} \\cdot \\frac{1}{100} = \\frac{3}{200}$.",
    "$\\frac{1}{\\frac{3}{200}} = \\frac{200}{3}$.",
    "$750 \\cdot \\frac{200}{3} = 50000$."
   ]
  },
  {
   "id": "16.fipi.E7FD43",
   "fipi": "E7FD43",
   "group": "powers--2b04a60e2c",
   "answer": "470,9",
   "text": "<p>Найдите значение выражения  $7 \\cdot {10}^{1} + 4 \\cdot {10}^{2} + 9 \\cdot {10}^{- 1}$.</p>",
   "steps": [
    "$10^{1} = 10$.",
    "$7 \\cdot 10 = 70$.",
    "$10^{2} = 100$.",
    "$4 \\cdot 100 = 400$.",
    "$70 + 400 = 470$.",
    "$9 \\cdot \\frac{1}{10} = \\frac{9}{10}$.",
    "$470 + \\frac{9}{10} = \\frac{4709}{10}$.",
    "$\\frac{4709}{10} = 470{,}9$."
   ]
  },
  {
   "id": "16.fipi.E83B6B",
   "fipi": "E83B6B",
   "group": "logs--0f372f3073",
   "answer": "32",
   "text": "<p>Найдите значение выражения ${3}^{5\\log_{3} 2}$.</p>",
   "steps": [
    "$\\log_{3}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(3\\right)}$.",
    "$5 \\cdot \\frac{\\ln\\left(2\\right)}{\\ln\\left(3\\right)} = \\frac{5 \\cdot \\ln\\left(2\\right)}{\\ln\\left(3\\right)}$.",
    "$3^{\\frac{5 \\cdot \\ln\\left(2\\right)}{\\ln\\left(3\\right)}} = 32$."
   ]
  },
  {
   "id": "16.fipi.E909E2",
   "fipi": "E909E2",
   "group": "logs--0f372f3073",
   "answer": "1,5",
   "text": "<p>Найдите значение выражения ${2}^{\\log_{2} 3 - 1}$.</p>",
   "steps": [
    "$\\log_{2}\\left(3\\right) = \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)}$.",
    "$\\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)} - 1 = -1 + \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)}$.",
    "$2^{-1 + \\frac{\\ln\\left(3\\right)}{\\ln\\left(2\\right)}} = \\frac{3}{2}$.",
    "$\\frac{3}{2} = 1{,}5$."
   ]
  },
  {
   "id": "16.fipi.E97836",
   "fipi": "E97836",
   "group": "roots--5c6aaa595c",
   "answer": "7",
   "text": "<p>Найдите значение выражения  $\\sqrt{1{,}4} \\cdot \\sqrt{35}$.</p>",
   "steps": [
    "$\\sqrt{\\frac{7}{5}} = \\frac{\\sqrt{35}}{5}$.",
    "$\\frac{\\sqrt{35}}{5} \\cdot \\sqrt{35} = 7$."
   ]
  },
  {
   "id": "16.fipi.E9AC88",
   "fipi": "E9AC88",
   "group": "powers--b1c428cd7c",
   "answer": "500",
   "text": "<p>Найдите значение выражения $\\dfrac{1{,}5 \\cdot {10}^{2}}{3 \\cdot {10}^{-1}}\\,$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{3}{2} \\cdot 100 = 150$.",
    "$3 \\cdot \\frac{1}{10} = \\frac{3}{10}$.",
    "$\\frac{1}{\\frac{3}{10}} = \\frac{10}{3}$.",
    "$150 \\cdot \\frac{10}{3} = 500$."
   ]
  },
  {
   "id": "16.fipi.EA6BF5",
   "fipi": "EA6BF5",
   "group": "powers--76d26d1d02",
   "answer": "9",
   "text": "<p>Найдите значение выражения $\\dfrac{{27}^{4}}{{3}^{6}}:{9}^{2}$.</p>",
   "steps": [
    "$27^{4} = 531441$.",
    "$3^{6} = 729$.",
    "$531441 \\cdot \\frac{1}{729} = 729$.",
    "$9^{2} = 81$.",
    "$729 \\cdot \\frac{1}{81} = 9$."
   ]
  },
  {
   "id": "16.fipi.EAD64C",
   "fipi": "EAD64C",
   "group": "logs--48bbf84651",
   "answer": "2",
   "text": "<p>Найдите значение выражения  $\\log_{\\sqrt{13}} 13$.</p>",
   "steps": [
    "$\\log_{\\sqrt{13}}\\left(13\\right) = 2$."
   ]
  },
  {
   "id": "16.fipi.EBBDE9",
   "fipi": "EBBDE9",
   "group": "trig--1acbc23f9e",
   "answer": "1",
   "text": "<p>Найдите значение выражения  $\\operatorname{tg} 78^\\circ \\cdot \\operatorname{ctg} 78^\\circ$.</p>",
   "steps": [
    "$78 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{13 \\cdot \\pi}{30}$.",
    "$\\tan{\\left(\\frac{13 \\cdot \\pi}{30} \\right)} = \\frac{9 + \\sqrt{5} + \\sqrt{30 - 6 \\cdot \\sqrt{5}}}{\\sqrt{3} + \\sqrt{15} - \\sqrt{2} \\cdot \\sqrt{5 - \\sqrt{5}}}$.",
    "$\\cot{\\left(\\frac{13 \\cdot \\pi}{30} \\right)} = \\frac{7 - \\sqrt{5} - \\sqrt{30 - 6 \\cdot \\sqrt{5}}}{\\sqrt{3} + \\sqrt{15} - \\sqrt{2} \\cdot \\sqrt{5 - \\sqrt{5}}}$.",
    "$\\frac{9 + \\sqrt{5} + \\sqrt{30 - 6 \\cdot \\sqrt{5}}}{\\sqrt{3} + \\sqrt{15} - \\sqrt{2} \\cdot \\sqrt{5 - \\sqrt{5}}} \\cdot \\frac{7 - \\sqrt{5} - \\sqrt{30 - 6 \\cdot \\sqrt{5}}}{\\sqrt{3} + \\sqrt{15} - \\sqrt{2} \\cdot \\sqrt{5 - \\sqrt{5}}} = 1$."
   ]
  },
  {
   "id": "16.fipi.EBD8C2",
   "fipi": "EBD8C2",
   "group": "trig--c52439c0c7",
   "answer": "0",
   "text": "<p>Найдите значение выражения  $-15\\cos 630^\\circ$.</p>",
   "steps": [
    "$630 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{7 \\cdot \\pi}{2}$.",
    "$\\cos{\\left(\\frac{7 \\cdot \\pi}{2} \\right)} = 0$.",
    "$\\left(-15\\right) \\cdot 0 = 0$."
   ]
  },
  {
   "id": "16.fipi.EC2988",
   "fipi": "EC2988",
   "group": "trig--a44f415400",
   "answer": "1,2",
   "text": "<p>Найдите $\\operatorname{tg} \\alpha$, если $\\sin \\alpha = \\dfrac{6}{\\sqrt{61}}$ и $0^\\circ\\lt\\alpha \\lt90^\\circ$.</p>",
   "steps": [
    "По условию $\\sin\\alpha = \\frac{6 \\sqrt{61}}{61}$, а угол лежит между $0^\\circ$ и $90^\\circ$.",
    "$(\\cos\\alpha)^2 = 1 - \\left(\\frac{6 \\sqrt{61}}{61}\\right)^2 = \\frac{25}{61}$.",
    "По знаку в указанной четверти $\\cos\\alpha = \\frac{5 \\sqrt{61}}{61}$.",
    "Подставляем числитель и знаменатель: $\\operatorname{tg}\\alpha = \\dfrac{\\frac{6 \\sqrt{61}}{61}}{\\frac{5 \\sqrt{61}}{61}}$.",
    "С учётом знака в указанном интервале $\\operatorname{tg}\\alpha = 1{,}2$."
   ]
  },
  {
   "id": "16.fipi.EC8B79",
   "fipi": "EC8B79",
   "group": "powers--1180037d58",
   "answer": "16",
   "text": "<p>Найдите значение выражения ${4}^{-2} \\cdot \\dfrac{{4}^{3}}{{4}^{-1}}$. </p>",
   "steps": [
    "$4^{3} = 64$.",
    "$\\frac{1}{\\frac{1}{4}} = 4$.",
    "$64 \\cdot 4 = 256$.",
    "$\\frac{1}{16} \\cdot 256 = 16$."
   ]
  },
  {
   "id": "16.fipi.ECF3BC",
   "fipi": "ECF3BC",
   "group": "logs--0f372f3073",
   "answer": "63",
   "text": "<p>Найдите значение выражения ${3}^{{2 + \\log}_{3}7}$.</p>",
   "steps": [
    "$\\log_{3}\\left(7\\right) = \\frac{\\ln\\left(7\\right)}{\\ln\\left(3\\right)}$.",
    "$2 + \\frac{\\ln\\left(7\\right)}{\\ln\\left(3\\right)} = \\frac{\\ln\\left(63\\right)}{\\ln\\left(3\\right)}$.",
    "$3^{\\frac{\\ln\\left(63\\right)}{\\ln\\left(3\\right)}} = 63$."
   ]
  },
  {
   "id": "16.fipi.ED5E9B",
   "fipi": "ED5E9B",
   "group": "logs--48bbf84651",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\log_{\\sqrt{3}} 9$.</p>",
   "steps": [
    "$\\log_{\\sqrt{3}}\\left(9\\right) = 4$."
   ]
  },
  {
   "id": "16.fipi.ED7682",
   "fipi": "ED7682",
   "group": "logs--0f372f3073",
   "answer": "128",
   "text": "<p>Найдите значение выражения  ${3}^{7\\log_{3} 2}$.</p>",
   "steps": [
    "$\\log_{3}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(3\\right)}$.",
    "$7 \\cdot \\frac{\\ln\\left(2\\right)}{\\ln\\left(3\\right)} = \\frac{7 \\cdot \\ln\\left(2\\right)}{\\ln\\left(3\\right)}$.",
    "$3^{\\frac{7 \\cdot \\ln\\left(2\\right)}{\\ln\\left(3\\right)}} = 128$."
   ]
  },
  {
   "id": "16.fipi.ED7810",
   "fipi": "ED7810",
   "group": "roots--421bed994c",
   "answer": "0,8",
   "text": "<p>Найдите значение выражения $\\dfrac{64}{{(4\\sqrt{5})}^{2}}\\,$.</p>",
   "steps": [
    "$\\left(4 \\cdot \\sqrt{5}\\right)^{2} = 80$.",
    "$64 \\cdot \\frac{1}{80} = \\frac{4}{5}$.",
    "$\\frac{4}{5} = 0{,}8$."
   ]
  },
  {
   "id": "16.fipi.ED92D9",
   "fipi": "ED92D9",
   "group": "powers--76d26d1d02",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\dfrac{{8}^{2}}{{2}^{2}}:{4}^{2}$.</p> <p> </p>",
   "steps": [
    "$8^{2} = 64$.",
    "$2^{2} = 4$.",
    "$64 \\cdot \\frac{1}{4} = 16$.",
    "$4^{2} = 16$.",
    "$16 \\cdot \\frac{1}{16} = 1$."
   ]
  },
  {
   "id": "16.fipi.EDF9DD",
   "fipi": "EDF9DD",
   "group": "roots--89887c7650",
   "answer": "3",
   "text": "<p>Найдите значение выражения $(\\sqrt{12} - \\sqrt{3}) \\cdot \\sqrt{3}$.</p>",
   "steps": [
    "$\\sqrt{12} = 2 \\cdot \\sqrt{3}$.",
    "$2 \\cdot \\sqrt{3} - \\sqrt{3} = \\sqrt{3}$.",
    "$\\sqrt{3} \\cdot \\sqrt{3} = 3$."
   ]
  },
  {
   "id": "16.fipi.EE6CDB",
   "fipi": "EE6CDB",
   "group": "trig--66a5fc75bd",
   "answer": "-0,1",
   "text": "<p>Найдите $\\sin \\alpha$, если $\\cos \\alpha = \\dfrac{3\\sqrt{11}}{10}$ и $270^\\circ\\lt\\alpha \\lt360^\\circ$.</p>",
   "steps": [
    "По условию $\\cos\\alpha = \\frac{3 \\sqrt{11}}{10}$, а угол лежит между $270^\\circ$ и $360^\\circ$.",
    "По основному тождеству $(\\sin\\alpha)^2 = 1 - \\left(\\frac{3 \\sqrt{11}}{10}\\right)^2 = \\frac{1}{100}$.",
    "С учётом знака в указанном интервале $\\sin\\alpha = -0{,}1$."
   ]
  },
  {
   "id": "16.fipi.EEC0D6",
   "fipi": "EEC0D6",
   "group": "roots--7f99b09cc4",
   "answer": "24",
   "text": "<p>Найдите значение выражения  $\\dfrac{6\\sqrt{112}}{\\sqrt{7}}$.</p>",
   "steps": [
    "$\\sqrt{112} = 4 \\cdot \\sqrt{7}$.",
    "$6 \\cdot 4 \\cdot \\sqrt{7} = 24 \\cdot \\sqrt{7}$.",
    "$\\frac{1}{\\sqrt{7}} = \\frac{\\sqrt{7}}{7}$.",
    "$24 \\cdot \\sqrt{7} \\cdot \\frac{\\sqrt{7}}{7} = 24$."
   ]
  },
  {
   "id": "16.fipi.EEDC72",
   "fipi": "EEDC72",
   "group": "trig--c52439c0c7",
   "answer": "0,2",
   "text": "<p>Найдите $\\cos \\alpha$, если $\\sin \\alpha = \\dfrac{2\\sqrt{6}}{5}$ и $0^\\circ\\lt\\alpha \\lt90^\\circ$. </p>",
   "steps": [
    "По условию $\\sin\\alpha = \\frac{2 \\sqrt{6}}{5}$, а угол лежит между $0^\\circ$ и $90^\\circ$.",
    "По основному тождеству $(\\cos\\alpha)^2 = 1 - \\left(\\frac{2 \\sqrt{6}}{5}\\right)^2 = \\frac{1}{25}$.",
    "С учётом знака в указанном интервале $\\cos\\alpha = 0{,}2$."
   ]
  },
  {
   "id": "16.fipi.EF26C4",
   "fipi": "EF26C4",
   "group": "powers--76d26d1d02",
   "answer": "8",
   "text": "<p>Найдите значение выражения $\\dfrac{{8}^{3}}{{4}^{2}}:{2}^{2}$.</p>",
   "steps": [
    "$8^{3} = 512$.",
    "$4^{2} = 16$.",
    "$512 \\cdot \\frac{1}{16} = 32$.",
    "$2^{2} = 4$.",
    "$32 \\cdot \\frac{1}{4} = 8$."
   ]
  },
  {
   "id": "16.fipi.EF51E2",
   "fipi": "EF51E2",
   "group": "roots--421bed994c",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\dfrac{{(3\\sqrt{2})}^{2}}{18}$.</p>",
   "steps": [
    "$\\left(3 \\cdot \\sqrt{2}\\right)^{2} = 18$.",
    "$18 \\cdot \\frac{1}{18} = 1$."
   ]
  },
  {
   "id": "16.fipi.EF921E",
   "fipi": "EF921E",
   "group": "logs--48bbf84651",
   "answer": "6",
   "text": "<p>Найдите значение выражения $\\log_{\\sqrt{7}} \\left({7}^{3}\\right)$. </p>",
   "steps": [
    "$7^{3} = 343$.",
    "$\\log_{\\sqrt{7}}\\left(343\\right) = 6$."
   ]
  },
  {
   "id": "16.fipi.F01D25",
   "fipi": "F01D25",
   "group": "roots--421bed994c",
   "answer": "3,5",
   "text": "<p>Найдите значение выражения $\\dfrac{63}{{(3\\sqrt{2})}^{2}}$.</p>",
   "steps": [
    "$\\left(3 \\cdot \\sqrt{2}\\right)^{2} = 18$.",
    "$63 \\cdot \\frac{1}{18} = \\frac{7}{2}$.",
    "$\\frac{7}{2} = 3{,}5$."
   ]
  },
  {
   "id": "16.fipi.F0B6FD",
   "fipi": "F0B6FD",
   "group": "roots--32eef58dcd",
   "answer": "611",
   "text": "<p>Найдите значение выражения $(6\\sqrt{17} - 1)(6\\sqrt{17} + 1)$.</p>",
   "steps": [
    "$6 \\cdot \\sqrt{17} - 1 = -1 + 6 \\cdot \\sqrt{17}$.",
    "$6 \\cdot \\sqrt{17} + 1 = 1 + 6 \\cdot \\sqrt{17}$.",
    "$\\left(-1 + 6 \\cdot \\sqrt{17}\\right) \\cdot \\left(1 + 6 \\cdot \\sqrt{17}\\right) = 611$."
   ]
  },
  {
   "id": "16.fipi.F0C57A",
   "fipi": "F0C57A",
   "group": "roots--5c6aaa595c",
   "answer": "5",
   "text": "<p>Найдите значение выражения $\\sqrt{2{,}5} \\cdot \\sqrt{10}$. </p>",
   "steps": [
    "$\\sqrt{\\frac{5}{2}} = \\frac{\\sqrt{10}}{2}$.",
    "$\\frac{\\sqrt{10}}{2} \\cdot \\sqrt{10} = 5$."
   ]
  },
  {
   "id": "16.fipi.F104DF",
   "fipi": "F104DF",
   "group": "powers--2b04a60e2c",
   "answer": "2140",
   "text": "<p>Найдите значение выражения $3{,}4 \\cdot {10}^{2} + 1{,}8 \\cdot {10}^{3}$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{17}{5} \\cdot 100 = 340$.",
    "$10^{3} = 1000$.",
    "$\\frac{9}{5} \\cdot 1000 = 1800$.",
    "$340 + 1800 = 2140$."
   ]
  },
  {
   "id": "16.fipi.F18073",
   "fipi": "F18073",
   "group": "roots--7f99b09cc4",
   "answer": "9",
   "text": "<p>Найдите значение выражения  $\\dfrac{\\sqrt{243}}{\\sqrt{3}}$.</p>",
   "steps": [
    "$\\sqrt{243} = 9 \\cdot \\sqrt{3}$.",
    "$\\frac{1}{\\sqrt{3}} = \\frac{\\sqrt{3}}{3}$.",
    "$9 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{3} = 9$."
   ]
  },
  {
   "id": "16.fipi.F1B327",
   "fipi": "F1B327",
   "group": "trig--a44f415400",
   "answer": "-7",
   "text": "<p>Найдите значение выражения  $-7\\sqrt{3}\\operatorname{tg} 1110^\\circ$.</p>",
   "steps": [
    "$1110 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{37 \\cdot \\pi}{6}$.",
    "$\\tan{\\left(\\frac{37 \\cdot \\pi}{6} \\right)} = \\frac{\\sqrt{3}}{3}$.",
    "$- 7 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{3} = -7$."
   ]
  },
  {
   "id": "16.fipi.F20E7C",
   "fipi": "F20E7C",
   "group": "roots--32eef58dcd",
   "answer": "325",
   "text": "<p>Найдите значение выражения $(5\\sqrt{14} + 5)(5\\sqrt{14} - 5)$.</p>",
   "steps": [
    "$5 \\cdot \\sqrt{14} + 5 = 5 + 5 \\cdot \\sqrt{14}$.",
    "$5 \\cdot \\sqrt{14} - 5 = -5 + 5 \\cdot \\sqrt{14}$.",
    "$\\left(5 + 5 \\cdot \\sqrt{14}\\right) \\cdot \\left(-5 + 5 \\cdot \\sqrt{14}\\right) = 325$."
   ]
  },
  {
   "id": "16.fipi.F23B56",
   "fipi": "F23B56",
   "group": "powers--1180037d58",
   "answer": "49",
   "text": "<p>Найдите значение выражения ${7}^{-3} \\cdot \\dfrac{{7}^{4}}{{7}^{-1}}$. </p>",
   "steps": [
    "$7^{4} = 2401$.",
    "$\\frac{1}{\\frac{1}{7}} = 7$.",
    "$2401 \\cdot 7 = 16807$.",
    "$\\frac{1}{343} \\cdot 16807 = 49$."
   ]
  },
  {
   "id": "16.fipi.F241EF",
   "fipi": "F241EF",
   "group": "logs--0f372f3073",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\dfrac{\\log_{3} ({5}^{2})}{2\\log_{3} 5}$. </p> <p> </p>",
   "steps": [
    "$5^{2} = 25$.",
    "$\\log_{3}\\left(25\\right) = \\frac{2 \\cdot \\ln\\left(5\\right)}{\\ln\\left(3\\right)}$.",
    "$\\log_{3}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)}$.",
    "$2 \\cdot \\frac{\\ln\\left(5\\right)}{\\ln\\left(3\\right)} = \\frac{2 \\cdot \\ln\\left(5\\right)}{\\ln\\left(3\\right)}$.",
    "$\\frac{1}{2 \\cdot \\frac{1}{\\ln\\left(3\\right)} \\cdot \\ln\\left(5\\right)} = \\frac{\\ln\\left(3\\right)}{2 \\cdot \\ln\\left(5\\right)}$.",
    "$\\frac{2 \\cdot \\ln\\left(5\\right)}{\\ln\\left(3\\right)} \\cdot \\frac{\\ln\\left(3\\right)}{2 \\cdot \\ln\\left(5\\right)} = 1$."
   ]
  },
  {
   "id": "16.fipi.F25008",
   "fipi": "F25008",
   "group": "powers--76d26d1d02",
   "answer": "4",
   "text": "<p>Найдите значение выражения  $\\dfrac{{16}^{5}}{{4}^{9}}$.</p>",
   "steps": [
    "$16^{5} = 1048576$.",
    "$4^{9} = 262144$.",
    "$1048576 \\cdot \\frac{1}{262144} = 4$."
   ]
  },
  {
   "id": "16.fipi.F2EBF1",
   "fipi": "F2EBF1",
   "group": "powers--76d26d1d02",
   "answer": "8",
   "text": "<p>Найдите значение выражения $\\dfrac{{8}^{3}}{{2}^{4}}:{2}^{2}$.</p>",
   "steps": [
    "$8^{3} = 512$.",
    "$2^{4} = 16$.",
    "$512 \\cdot \\frac{1}{16} = 32$.",
    "$2^{2} = 4$.",
    "$32 \\cdot \\frac{1}{4} = 8$."
   ]
  },
  {
   "id": "16.fipi.F3E4C3",
   "fipi": "F3E4C3",
   "group": "logs--0f372f3073",
   "answer": "28",
   "text": "<p>Найдите значение выражения ${4}^{{1 + \\log}_{4}7}$.</p>",
   "steps": [
    "$\\log_{4}\\left(7\\right) = \\frac{\\ln\\left(7\\right)}{2 \\cdot \\ln\\left(2\\right)}$.",
    "$1 + \\frac{\\ln\\left(7\\right)}{2 \\cdot \\ln\\left(2\\right)} = 1 + \\frac{\\ln\\left(7\\right)}{\\ln\\left(4\\right)}$.",
    "$4^{1 + \\frac{\\ln\\left(7\\right)}{\\ln\\left(4\\right)}} = 28$."
   ]
  },
  {
   "id": "16.fipi.F402EA",
   "fipi": "F402EA",
   "group": "roots--32eef58dcd",
   "answer": "7",
   "text": "<p>Найдите значение выражения  $(3\\sqrt{2} - \\sqrt{11})(3\\sqrt{2} + \\sqrt{11})$.</p>",
   "steps": [
    "$3 \\cdot \\sqrt{2} - \\sqrt{11} = - \\sqrt{11} + 3 \\cdot \\sqrt{2}$.",
    "$3 \\cdot \\sqrt{2} + \\sqrt{11} = \\sqrt{11} + 3 \\cdot \\sqrt{2}$.",
    "$\\left(- \\sqrt{11} + 3 \\cdot \\sqrt{2}\\right) \\cdot \\left(\\sqrt{11} + 3 \\cdot \\sqrt{2}\\right) = 7$."
   ]
  },
  {
   "id": "16.fipi.F43F05",
   "fipi": "F43F05",
   "group": "logs--6e82e0fc45",
   "answer": "3",
   "text": "<p>Найдите значение выражения  $\\log_{2} 1{,}6 + \\log_{2} 5$.</p>",
   "steps": [
    "$\\log_{2}\\left(\\frac{8}{5}\\right) = 3 - \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)}$.",
    "$\\log_{2}\\left(5\\right) = \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)}$.",
    "$\\left(3 - \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)}\\right) + \\frac{\\ln\\left(5\\right)}{\\ln\\left(2\\right)} = 3$."
   ]
  },
  {
   "id": "16.fipi.F4ACA9",
   "fipi": "F4ACA9",
   "group": "powers--0e66b49d04",
   "answer": "-1",
   "text": "<p>Найдите значение выражения <sub><img src=\"ege-base-fipi-img/F4ACA9_1.gif\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></sub> </p>",
   "steps": [
    "2·log₂2 + 3·log₃($\\dfrac{1}{3}$) = 2 − 3"
   ]
  },
  {
   "id": "16.fipi.F4AFB5",
   "fipi": "F4AFB5",
   "group": "logs--0f372f3073",
   "answer": "12",
   "text": "<p>Найдите значение выражения ${6}^{{1 + \\log}_{6}2}$. </p>",
   "steps": [
    "$\\log_{6}\\left(2\\right) = \\frac{\\ln\\left(2\\right)}{\\ln\\left(6\\right)}$.",
    "$1 + \\frac{\\ln\\left(2\\right)}{\\ln\\left(6\\right)} = \\frac{\\ln\\left(12\\right)}{\\ln\\left(6\\right)}$.",
    "$6^{\\frac{\\ln\\left(12\\right)}{\\ln\\left(6\\right)}} = 12$."
   ]
  },
  {
   "id": "16.fipi.F5CDC3",
   "fipi": "F5CDC3",
   "group": "powers--3c064396fa",
   "answer": "980",
   "text": "<p>Найдите значение выражения $2 \\cdot {7}^{3} + 6 \\cdot {7}^{2}$.</p>",
   "steps": [
    "$7^{3} = 343$.",
    "$2 \\cdot 343 = 686$.",
    "$7^{2} = 49$.",
    "$6 \\cdot 49 = 294$.",
    "$686 + 294 = 980$."
   ]
  },
  {
   "id": "16.fipi.F5E30C",
   "fipi": "F5E30C",
   "group": "roots--7f99b09cc4",
   "answer": "3",
   "text": "<p>Найдите значение выражения $\\dfrac{\\sqrt{18}}{\\sqrt{2}}$.</p>",
   "steps": [
    "$\\sqrt{18} = 3 \\cdot \\sqrt{2}$.",
    "$\\frac{1}{\\sqrt{2}} = \\frac{\\sqrt{2}}{2}$.",
    "$3 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{2} = 3$."
   ]
  },
  {
   "id": "16.fipi.F5F9F4",
   "fipi": "F5F9F4",
   "group": "powers--76d26d1d02",
   "answer": "7",
   "text": "<p>Найдите значение выражения  $\\dfrac{{49}^{6}}{{7}^{11}}$.</p>",
   "steps": [
    "$49^{6} = 13841287201$.",
    "$7^{11} = 1977326743$.",
    "$13841287201 \\cdot \\frac{1}{1977326743} = 7$."
   ]
  },
  {
   "id": "16.fipi.F5FD63",
   "fipi": "F5FD63",
   "group": "roots--5c6aaa595c",
   "answer": "7",
   "text": "<p>Найдите значение выражения  $\\sqrt{35} \\cdot \\sqrt{1{,}4}$.</p>",
   "steps": [
    "$\\sqrt{\\frac{7}{5}} = \\frac{\\sqrt{35}}{5}$.",
    "$\\sqrt{35} \\cdot \\frac{\\sqrt{35}}{5} = 7$."
   ]
  },
  {
   "id": "16.fipi.F6E356",
   "fipi": "F6E356",
   "group": "trig--66a5fc75bd",
   "answer": "27",
   "text": "<p>Найдите значение выражения $27\\sqrt{2}\\sin 765^\\circ$. </p>",
   "steps": [
    "$765 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{17 \\cdot \\pi}{4}$.",
    "$\\sin{\\left(\\frac{17 \\cdot \\pi}{4} \\right)} = \\frac{\\sqrt{2}}{2}$.",
    "$27 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{2} = 27$."
   ]
  },
  {
   "id": "16.fipi.F73247",
   "fipi": "F73247",
   "group": "powers--e0e5f1fdaa",
   "answer": "25",
   "text": "<p>Найдите значение выражения $\\dfrac{{({5}^{- 3})}^{2}}{{5}^{- 8}}\\,$.</p>",
   "steps": [
    "$\\left(\\frac{1}{125}\\right)^{2} = \\frac{1}{15625}$.",
    "$\\frac{1}{\\frac{1}{390625}} = 390625$.",
    "$\\frac{1}{15625} \\cdot 390625 = 25$."
   ]
  },
  {
   "id": "16.fipi.F86155",
   "fipi": "F86155",
   "group": "roots--32eef58dcd",
   "answer": "44",
   "text": "<p>Найдите значение выражения $(4\\sqrt{3} - 2)(4\\sqrt{3} + 2)$. </p>",
   "steps": [
    "$4 \\cdot \\sqrt{3} - 2 = -2 + 4 \\cdot \\sqrt{3}$.",
    "$4 \\cdot \\sqrt{3} + 2 = 2 + 4 \\cdot \\sqrt{3}$.",
    "$\\left(-2 + 4 \\cdot \\sqrt{3}\\right) \\cdot \\left(2 + 4 \\cdot \\sqrt{3}\\right) = 44$."
   ]
  },
  {
   "id": "16.fipi.F87DD9",
   "fipi": "F87DD9",
   "group": "roots--32eef58dcd",
   "answer": "-5",
   "text": "<p>Найдите значение выражения  $(\\sqrt{15} - 2\\sqrt{5})(\\sqrt{15} + 2\\sqrt{5})$.</p>",
   "steps": [
    "$\\left(\\sqrt{15} - 2 \\cdot \\sqrt{5}\\right) \\cdot \\left(\\sqrt{15} + 2 \\cdot \\sqrt{5}\\right) = -5$."
   ]
  },
  {
   "id": "16.fipi.F89FEB",
   "fipi": "F89FEB",
   "group": "powers--2b04a60e2c",
   "answer": "0,616",
   "text": "<p>Найдите значение выражения $7{,}6 \\cdot {10}^{-2} + 5{,}4 \\cdot {10}^{-1}$.</p>",
   "steps": [
    "$\\frac{38}{5} \\cdot \\frac{1}{100} = \\frac{19}{250}$.",
    "$\\frac{27}{5} \\cdot \\frac{1}{10} = \\frac{27}{50}$.",
    "$\\frac{19}{250} + \\frac{27}{50} = \\frac{77}{125}$.",
    "$\\frac{77}{125} = 0{,}616$."
   ]
  },
  {
   "id": "16.fipi.F8D3F7",
   "fipi": "F8D3F7",
   "group": "logs--236ba03f89",
   "answer": "2",
   "text": "<p>Найдите значение выражения $\\log_{6} 432 - \\log_{6} 12$.</p>",
   "steps": [
    "$\\log_{6}\\left(432\\right) = \\frac{\\ln\\left(432\\right)}{\\ln\\left(6\\right)}$.",
    "$\\log_{6}\\left(12\\right) = \\frac{\\ln\\left(12\\right)}{\\ln\\left(6\\right)}$.",
    "$- \\frac{\\ln\\left(12\\right)}{\\ln\\left(6\\right)} = -1 - \\frac{\\ln\\left(2\\right)}{\\ln\\left(6\\right)}$.",
    "$\\frac{\\ln\\left(432\\right)}{\\ln\\left(6\\right)} - \\left(1 + \\frac{\\ln\\left(2\\right)}{\\ln\\left(6\\right)}\\right) = 2$."
   ]
  },
  {
   "id": "16.fipi.FB0C07",
   "fipi": "FB0C07",
   "group": "powers--65c501b17c",
   "answer": "24",
   "text": "<p>Найдите значение выражения $\\dfrac{{6}^{12}}{{2}^{9} \\cdot {3}^{11}}$. </p>",
   "steps": [
    "$6^{12} = 2176782336$.",
    "$2^{9} = 512$.",
    "$3^{11} = 177147$.",
    "$512 \\cdot 177147 = 90699264$.",
    "$2176782336 \\cdot \\frac{1}{90699264} = 24$."
   ]
  },
  {
   "id": "16.fipi.FB562C",
   "fipi": "FB562C",
   "group": "roots--7f99b09cc4",
   "answer": "24",
   "text": "<p>Найдите значение выражения $\\dfrac{4}{3}\\sqrt{6} \\cdot \\sqrt{54}$. </p>",
   "steps": [
    "$4 \\cdot \\frac{1}{3} = \\frac{4}{3}$.",
    "$\\sqrt{54} = 3 \\cdot \\sqrt{6}$.",
    "$\\frac{4 \\cdot \\sqrt{6}}{3} \\cdot 3 \\cdot \\sqrt{6} = 24$."
   ]
  },
  {
   "id": "16.fipi.FB5A91",
   "fipi": "FB5A91",
   "group": "roots--32eef58dcd",
   "answer": "12",
   "text": "<p>Найдите значение выражения $(\\sqrt{13} - 1)(\\sqrt{13} + 1)$. </p>",
   "steps": [
    "$\\sqrt{13} - 1 = -1 + \\sqrt{13}$.",
    "$\\sqrt{13} + 1 = 1 + \\sqrt{13}$.",
    "$\\left(-1 + \\sqrt{13}\\right) \\cdot \\left(1 + \\sqrt{13}\\right) = 12$."
   ]
  },
  {
   "id": "16.fipi.FBA50E",
   "fipi": "FBA50E",
   "group": "roots--32eef58dcd",
   "answer": "11",
   "text": "<p>Найдите значение выражения $(\\sqrt{17} - \\sqrt{6})(\\sqrt{17} + \\sqrt{6})$. </p> <p> </p>",
   "steps": [
    "$\\sqrt{17} + \\sqrt{6} = \\sqrt{6} + \\sqrt{17}$.",
    "$\\left(\\sqrt{17} - \\sqrt{6}\\right) \\cdot \\left(\\sqrt{6} + \\sqrt{17}\\right) = 11$."
   ]
  },
  {
   "id": "16.fipi.FBAA54",
   "fipi": "FBAA54",
   "group": "roots--5c6aaa595c",
   "answer": "4",
   "text": "<p>Найдите значение выражения  $\\sqrt{1{,}6} \\cdot \\sqrt{10}$.</p>",
   "steps": [
    "$\\sqrt{\\frac{8}{5}} = \\frac{2 \\cdot \\sqrt{10}}{5}$.",
    "$\\frac{2 \\cdot \\sqrt{10}}{5} \\cdot \\sqrt{10} = 4$."
   ]
  },
  {
   "id": "16.fipi.FBD0C9",
   "fipi": "FBD0C9",
   "group": "trig--66a5fc75bd",
   "answer": "24",
   "text": "<p>Найдите значение выражения $24\\sqrt{2}\\sin 405^\\circ$.</p>",
   "steps": [
    "$405 \\cdot \\pi \\cdot \\frac{1}{180} = \\frac{9 \\cdot \\pi}{4}$.",
    "$\\sin{\\left(\\frac{9 \\cdot \\pi}{4} \\right)} = \\frac{\\sqrt{2}}{2}$.",
    "$24 \\cdot \\sqrt{2} \\cdot \\frac{\\sqrt{2}}{2} = 24$."
   ]
  },
  {
   "id": "16.fipi.FD4D3B",
   "fipi": "FD4D3B",
   "group": "powers--1180037d58",
   "answer": "16",
   "text": "<p>Найдите значение выражения $\\dfrac{{4}^{-7} \\cdot {4}^{5}}{{4}^{-4}}\\,$.</p>",
   "steps": [
    "$4^{5} = 1024$.",
    "$\\frac{1}{16384} \\cdot 1024 = \\frac{1}{16}$.",
    "$\\frac{1}{\\frac{1}{256}} = 256$.",
    "$\\frac{1}{16} \\cdot 256 = 16$."
   ]
  },
  {
   "id": "16.fipi.FD706E",
   "fipi": "FD706E",
   "group": "logs--6e82e0fc45",
   "answer": "4",
   "text": "<p>Найдите значение выражения $\\log_{2} 0{,}5 + \\log_{2} 32$.</p>",
   "steps": [
    "$\\log_{2}\\left(\\frac{1}{2}\\right) = -1$.",
    "$\\log_{2}\\left(32\\right) = 5$.",
    "$-1 + 5 = 4$."
   ]
  },
  {
   "id": "16.fipi.FD8872",
   "fipi": "FD8872",
   "group": "roots--7f99b09cc4",
   "answer": "16",
   "text": "<p>Найдите значение выражения $\\dfrac{4\\sqrt{48}}{\\sqrt{3}}$. </p>",
   "steps": [
    "$\\sqrt{48} = 4 \\cdot \\sqrt{3}$.",
    "$4 \\cdot 4 \\cdot \\sqrt{3} = 16 \\cdot \\sqrt{3}$.",
    "$\\frac{1}{\\sqrt{3}} = \\frac{\\sqrt{3}}{3}$.",
    "$16 \\cdot \\sqrt{3} \\cdot \\frac{\\sqrt{3}}{3} = 16$."
   ]
  },
  {
   "id": "16.fipi.FDA376",
   "fipi": "FDA376",
   "group": "roots--32eef58dcd",
   "answer": "-49",
   "text": "<p>Найдите значение выражения $(\\sqrt{15} - 8)(\\sqrt{15} + 8)$.</p>",
   "steps": [
    "$\\sqrt{15} - 8 = -8 + \\sqrt{15}$.",
    "$\\sqrt{15} + 8 = 8 + \\sqrt{15}$.",
    "$\\left(-8 + \\sqrt{15}\\right) \\cdot \\left(8 + \\sqrt{15}\\right) = -49$."
   ]
  },
  {
   "id": "16.fipi.FDAD70",
   "fipi": "FDAD70",
   "group": "powers--e0e5f1fdaa",
   "answer": "40",
   "text": "<p>Найдите значение выражения ${(0{,}1)}^{2} \\cdot {10}^{3}\\, :{2}^{- 2}$.</p>",
   "steps": [
    "$\\left(\\frac{1}{10}\\right)^{2} = \\frac{1}{100}$.",
    "$10^{3} = 1000$.",
    "$\\frac{1}{100} \\cdot 1000 = 10$.",
    "$\\frac{1}{\\frac{1}{4}} = 4$.",
    "$10 \\cdot 4 = 40$."
   ]
  },
  {
   "id": "16.fipi.FE737C",
   "fipi": "FE737C",
   "group": "logs--6f132def33",
   "answer": "1",
   "text": "<p>Найдите значение выражения $\\log_{2} (\\log_{7} 49)$.</p> <p> </p>",
   "steps": [
    "$\\log_{7}\\left(49\\right) = 2$.",
    "$\\log_{2}\\left(2\\right) = 1$."
   ]
  },
  {
   "id": "16.fipi.FECAB2",
   "fipi": "FECAB2",
   "group": "powers--b1c428cd7c",
   "answer": "200",
   "text": "<p>Найдите значение выражения $\\dfrac{1{,}6 \\cdot {10}^{2}}{8 \\cdot {10}^{-1}}\\,$.</p>",
   "steps": [
    "$10^{2} = 100$.",
    "$\\frac{8}{5} \\cdot 100 = 160$.",
    "$8 \\cdot \\frac{1}{10} = \\frac{4}{5}$.",
    "$\\frac{1}{\\frac{4}{5}} = \\frac{5}{4}$.",
    "$160 \\cdot \\frac{5}{4} = 200$."
   ]
  },
  {
   "id": "16.fipi.FF0B34",
   "fipi": "FF0B34",
   "group": "powers--65c501b17c",
   "answer": "5,5",
   "text": "<p>Найдите значение выражения $\\dfrac{{22}^{9}}{{2}^{10} \\cdot {11}^{8}}$. </p>",
   "steps": [
    "$22^{9} = 1207269217792$.",
    "$2^{10} = 1024$.",
    "$11^{8} = 214358881$.",
    "$1024 \\cdot 214358881 = 219503494144$.",
    "$1207269217792 \\cdot \\frac{1}{219503494144} = \\frac{11}{2}$.",
    "$\\frac{11}{2} = 5{,}5$."
   ]
  }
 ]
};
