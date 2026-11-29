/* Собрано из открытого банка ФИПИ скриптом fipi-pilot/tools/ege_base/export.py. */
window.EGE_BASE_FIPI.tasks[13] = {
 "groups": [
  {
   "id": "surface",
   "title": "Площадь поверхности"
  },
  {
   "id": "volume",
   "title": "Объём тела"
  }
 ],
 "protos": [
  {
   "id": "13.fipi.01318F",
   "fipi": "01318F",
   "group": "volume",
   "answer": "7",
   "text": "<div class=\"ege-tbl\"><table class=\"ege-table\"> <tr> <td> <p>Объём конуса равен $49\\pi$, а его высота равна 3. Найдите радиус основания конуса.</p> <p> </p> </td> <td> <p><div class=\"ege-fig\"><img src=\"ege-base-fipi-img/01318F_1.png\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></div></p> </td> </tr> </table></div> <p> </p>",
   "steps": [
    "Объём конуса $V = \\dfrac{1}{3}\\pi r^2h$. По условию $V = 49\\pi$, $h = 3$.",
    "$49\\pi = \\dfrac{1}{3}\\pi r^2 \\cdot 3$.",
    "Делим обе части на $\\pi$: $r^2 = 49$.",
    "Радиус положителен, поэтому $r = \\sqrt{49} = 7$."
   ]
  },
  {
   "id": "13.fipi.01C37A",
   "fipi": "01C37A",
   "group": "surface",
   "answer": "9",
   "text": "<div class=\"ege-tbl\"><table class=\"ege-table\"> <tr> <td> <p>Даны два шара с радиусами 9 и 3. Во сколько раз площадь поверхности большего шара больше площади поверхности меньшего?</p> </td> <td> <p><div class=\"ege-fig\"><img src=\"ege-base-fipi-img/01C37A_1.png\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></div></p> </td> </tr> </table></div> <p> </p>",
   "steps": [
    "Площадь поверхности шара радиуса $r$ равна $4\\pi r^2$. Из условия радиусы 9 и 3.",
    "$\\dfrac{4\\pi \\cdot 9^2}{4\\pi \\cdot 3^2} = \\dfrac{81}{9} = 9$."
   ]
  },
  {
   "id": "13.fipi.0208ED",
   "fipi": "0208ED",
   "group": "surface",
   "answer": "25",
   "text": "<div class=\"ege-tbl\"><table class=\"ege-table\"> <tr> <td> <p><div class=\"ege-fig\"><img src=\"ege-base-fipi-img/0208ED_1.png\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></div></p> </td> </tr> </table></div> <p>Даны два шара с радиусами 5 и 1. Во сколько раз площадь поверхности большего шара больше площади поверхности меньшего?</p> <p> </p>",
   "steps": [
    "Площадь поверхности шара радиуса $r$ равна $4\\pi r^2$. Из условия радиусы 5 и 1.",
    "$\\dfrac{4\\pi \\cdot 5^2}{4\\pi \\cdot 1^2} = \\dfrac{25}{1} = 25$."
   ]
  }
 ]
};
