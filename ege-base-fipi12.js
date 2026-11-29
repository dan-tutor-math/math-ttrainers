/* Собрано из открытого банка ФИПИ скриптом fipi-pilot/tools/ege_base/export.py. */
window.EGE_BASE_FIPI.tasks[12] = {
 "groups": [
  {
   "id": "plane",
   "title": "Длины и площади плоских фигур"
  }
 ],
 "protos": [
  {
   "id": "12.fipi.00820A",
   "fipi": "00820A",
   "group": "plane",
   "answer": "75",
   "text": "<div class=\"ege-tbl\"><table class=\"ege-table\"> <tr> <td> <p><div class=\"ege-fig\"><img src=\"ege-base-fipi-img/00820A_1.png\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></div></p> </td> </tr> </table></div> <p>Основания равнобедренной трапеции равны 32 и 88, боковая сторона равна 53. Найдите длину диагонали трапеции.</p> <p> </p>",
   "steps": [
    "В равнобедренной трапеции разность оснований делится на два одинаковых отрезка по краям.",
    "$(88 - 32) : 2 = 28$.",
    "Высота с боковой стороной 53 и отрезком 28 образует прямоугольный треугольник. $h = \\sqrt{53^2 - 28^2} = \\sqrt{2809 - 784} = 45$.",
    "Проекция диагонали на большее основание равна $88 - 28 = 60$.",
    "По теореме Пифагора диагональ равна $\\sqrt{45^2 + 60^2} = \\sqrt{2025 + 3600} = 75$."
   ]
  },
  {
   "id": "12.fipi.00C293",
   "fipi": "00C293",
   "group": "plane",
   "answer": "2,4",
   "text": "<div class=\"ege-tbl\"><table class=\"ege-table\"> <tr> <td> <p><div class=\"ege-fig\"><img src=\"ege-base-fipi-img/00C293_1.png\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></div></p> </td> </tr> </table></div> <p>В треугольнике $ABC$ на сторонах $AB$ и $BC$ отмечены точки $M$ и $K$ соответственно так, что $BM:AB = 1:2$, а $BK:BC = 5:6$. Во сколько раз площадь треугольника $ABC$ больше площади треугольника $MBK$?</p> <p> </p>",
   "steps": [
    "У обоих треугольников общий угол при вершине $B$. Площадь каждого равна половине произведения сторон при этом угле на синус угла.",
    "По условию $\\dfrac{BM}{AB} = \\dfrac{1}{2}$, а $\\dfrac{BK}{BC} = \\dfrac{5}{6}$.",
    "$\\dfrac{S_{MBK}}{S_{ABC}} = \\dfrac{BM}{AB}\\cdot\\dfrac{BK}{BC} = \\dfrac{1}{2}\\cdot\\dfrac{5}{6} = \\dfrac{5}{12}$.",
    "$S_{ABC}$ больше в $12 : 5 = 2{,}4$ раза."
   ]
  },
  {
   "id": "12.fipi.00C35B",
   "fipi": "00C35B",
   "group": "plane",
   "answer": "36",
   "text": "<div class=\"ege-tbl\"><table class=\"ege-table\"> <tr> <td> <p>Основания трапеции равны 8 и 16, боковая сторона, равная 6, образует с одним из оснований трапеции угол $150^\\circ$. Найдите площадь трапеции.</p> <p> </p> </td> <td> <p><div class=\"ege-fig\"><img src=\"ege-base-fipi-img/00C35B_1.png\" alt=\"Рисунок ФИПИ\" style=\"max-width:100%;background:#fff;border-radius:4px;vertical-align:middle\"></div></p> </td> </tr> </table></div>  <p> </p>",
   "steps": [
    "Угол между боковой стороной и лучом, направленным вдоль основания в другую сторону, равен $180^\\circ - 150^\\circ = 30^\\circ$.",
    "Из прямоугольного треугольника с гипотенузой 6 получаем высоту $6 \\cdot \\sin 30^\\circ = 6 \\cdot \\dfrac{1}{2} = 3$.",
    "По условию основания 8 и 16. Площадь $\\dfrac{8 + 16}{2} \\cdot 3 = 36$."
   ]
  }
 ]
};
