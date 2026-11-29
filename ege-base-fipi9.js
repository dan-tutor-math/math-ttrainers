/* Собрано из открытого банка ФИПИ скриптом fipi-pilot/tools/ege_base/export.py. */
window.EGE_BASE_FIPI.tasks[9] = {
 "groups": [
  {
   "id": "grid",
   "title": "Площади на клетчатом плане"
  }
 ],
 "protos": [
  {
   "id": "9.fipi.00A7F6",
   "fipi": "00A7F6",
   "group": "grid",
   "answer": "10,5",
   "text": "<div class=\"ege-tbl\"><table class=\"ege-table\"> <tr> <td> <p>План местности разбит на клетки. Каждая клетка обозначает квадрат $1\\, \\text{м} \\cdot \\, 1\\, \\text{м}$. Найдите площадь участка, выделенного на плане. Ответ дайте в квадратных метрах.</p> </td> <td> <p><div class=\"ege-fig\"><img src=\"ege-base-fipi-img/00A7F6_1.png\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></div></p> </td> </tr> </table></div> <p> </p>",
   "steps": [
    "На сетке верхнее основание трапеции занимает 2 клетки, нижнее — 5 клеток. Расстояние между основаниями равно 3 клеткам.",
    "Сторона клетки 1 м, поэтому основания имеют длины 2 и 5 м, а высота равна 3 м.",
    "$S = \\dfrac{2 + 5}{2} \\cdot 3 = 10{,}5$ кв. м."
   ]
  }
 ]
};
