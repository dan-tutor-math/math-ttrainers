/* oge-part2-fipi23.js — задания ОГЭ №23 из открытого банка ФИПИ.
   Собирается скриптом (fipi-pilot/tools/n20_export.py), руками не правится.
   Грузится страницей oge_part2.html только когда открыт №23 (ensureFipi);
   формат и происхождение — в оглавлении oge-part2-fipi.js. */
(function(){ var F = window.OGE_PART2_FIGS = window.OGE_PART2_FIGS || {}; var add = {"23.fipi.B5384B":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота ромба и отрезки стороны\"><title>Высота ромба и отрезки стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M280.000 110.000 L570.000 110.000\"/><path d=\"M570.000 110.000 L360.000 310.000\"/><path d=\"M360.000 310.000 L70.000 310.000\"/><path d=\"M70.000 310.000 L280.000 110.000\"/><path d=\"M280.000 110.000 L280.000 310.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M280.000 300.000 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"280.000\" cy=\"110.000\" r=\"2.6\"/><text x=\"273.315\" y=\"99.287\" text-anchor=\"middle\">A</text><circle cx=\"570.000\" cy=\"110.000\" r=\"2.6\"/><text x=\"586.713\" y=\"109.315\" text-anchor=\"middle\">B</text><circle cx=\"360.000\" cy=\"310.000\" r=\"2.6\"/><text x=\"366.685\" y=\"332.713\" text-anchor=\"middle\">C</text><circle cx=\"70.000\" cy=\"310.000\" r=\"2.6\"/><text x=\"53.287\" y=\"322.685\" text-anchor=\"middle\">D</text><circle cx=\"280.000\" cy=\"310.000\" r=\"2.6\"/><text x=\"273.315\" y=\"332.713\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.2DD84F":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Пересечение отрезков между параллельными прямыми\"><title>Пересечение отрезков между параллельными прямыми</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M330.844 360.000 L529.141 360.000\"/><path d=\"M110.859 60.000 L408.304 60.000\"/><path d=\"M330.844 360.000 L408.304 60.000\"/><path d=\"M529.141 360.000 L110.859 60.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"330.844\" cy=\"360.000\" r=\"2.6\"/><text x=\"332.142\" y=\"383.953\" text-anchor=\"middle\">A</text><circle cx=\"529.141\" cy=\"360.000\" r=\"2.6\"/><text x=\"543.768\" y=\"376.491\" text-anchor=\"middle\">B</text><circle cx=\"408.304\" cy=\"60.000\" r=\"2.6\"/><text x=\"417.436\" y=\"50.488\" text-anchor=\"middle\">C</text><circle cx=\"110.859\" cy=\"60.000\" r=\"2.6\"/><text x=\"96.232\" y=\"55.509\" text-anchor=\"middle\">D</text><circle cx=\"361.828\" cy=\"240.000\" r=\"2.6\"/><text x=\"376.455\" y=\"256.491\" text-anchor=\"middle\">M</text></g></svg>","23.fipi.2E1F4A":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на высоте прямоугольного треугольника\"><title>Окружность на высоте прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"223.704\" cy=\"248.889\" r=\"111.111\" opacity=\".65\"/><path d=\"M527.407 337.778 L157.037 337.778\"/><path d=\"M157.037 337.778 L157.037 60.000\"/><path d=\"M527.407 337.778 L157.037 60.000\"/><path d=\"M290.370 337.778 L157.037 160.000\"/><path d=\"M157.037 337.778 L290.370 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L290.370 337.778\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L157.037 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M167.037 337.778 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M284.370 168.000 l-8.000 -6.000 l6.000 -8.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"527.407\" cy=\"337.778\" r=\"2.6\"/><text x=\"542.733\" y=\"353.219\" text-anchor=\"middle\">A</text><circle cx=\"157.037\" cy=\"337.778\" r=\"2.6\"/><text x=\"142.872\" y=\"354.884\" text-anchor=\"middle\">B</text><circle cx=\"157.037\" cy=\"60.000\" r=\"2.6\"/><text x=\"143.793\" y=\"53.810\" text-anchor=\"middle\">C</text><circle cx=\"290.370\" cy=\"160.000\" r=\"2.6\"/><text x=\"281.194\" y=\"150.515\" text-anchor=\"middle\">H</text><circle cx=\"223.704\" cy=\"248.889\" r=\"2.6\"/><text x=\"207.013\" y=\"261.629\" text-anchor=\"middle\">O</text><circle cx=\"290.370\" cy=\"337.778\" r=\"2.6\"/><text x=\"286.304\" y=\"361.313\" text-anchor=\"middle\">P</text><circle cx=\"157.037\" cy=\"160.000\" r=\"2.6\"/><text x=\"139.829\" y=\"160.720\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.225F49":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на высоте прямоугольного треугольника\"><title>Окружность на высоте прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"223.704\" cy=\"248.889\" r=\"111.111\" opacity=\".65\"/><path d=\"M527.407 337.778 L157.037 337.778\"/><path d=\"M157.037 337.778 L157.037 60.000\"/><path d=\"M527.407 337.778 L157.037 60.000\"/><path d=\"M290.370 337.778 L157.037 160.000\"/><path d=\"M157.037 337.778 L290.370 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L290.370 337.778\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L157.037 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M167.037 337.778 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M284.370 168.000 l-8.000 -6.000 l6.000 -8.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"527.407\" cy=\"337.778\" r=\"2.6\"/><text x=\"542.733\" y=\"353.219\" text-anchor=\"middle\">A</text><circle cx=\"157.037\" cy=\"337.778\" r=\"2.6\"/><text x=\"142.872\" y=\"354.884\" text-anchor=\"middle\">B</text><circle cx=\"157.037\" cy=\"60.000\" r=\"2.6\"/><text x=\"143.793\" y=\"53.810\" text-anchor=\"middle\">C</text><circle cx=\"290.370\" cy=\"160.000\" r=\"2.6\"/><text x=\"281.194\" y=\"150.515\" text-anchor=\"middle\">H</text><circle cx=\"223.704\" cy=\"248.889\" r=\"2.6\"/><text x=\"207.013\" y=\"261.629\" text-anchor=\"middle\">O</text><circle cx=\"290.370\" cy=\"337.778\" r=\"2.6\"/><text x=\"286.304\" y=\"361.313\" text-anchor=\"middle\">P</text><circle cx=\"157.037\" cy=\"160.000\" r=\"2.6\"/><text x=\"139.829\" y=\"160.720\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.5A2C47":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектрисы при боковой стороне трапеции\"><title>Биссектрисы при боковой стороне трапеции</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M480.000 180.000 L320.000 60.000\"/><path d=\"M320.000 60.000 L160.000 180.000\"/><path d=\"M160.000 180.000 L240.000 360.000\"/><path d=\"M240.000 360.000 L480.000 180.000\"/><path d=\"M480.000 180.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 60.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M330.000 180.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"480.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"497.692\" y=\"182.683\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"60.000\" r=\"2.6\"/><text x=\"320.000\" y=\"48.000\" text-anchor=\"middle\">B</text><circle cx=\"160.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"142.308\" y=\"182.683\" text-anchor=\"middle\">C</text><circle cx=\"240.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"231.529\" y=\"381.882\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"320.000\" y=\"168.000\" text-anchor=\"middle\">F</text></g></svg>","23.fipi.55CB45":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сечение трапеции параллельно основаниям\"><title>Сечение трапеции параллельно основаниям</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 335.000 L170.000 85.000\"/><path d=\"M170.000 85.000 L336.667 85.000\"/><path d=\"M336.667 85.000 L570.000 335.000\"/><path d=\"M570.000 335.000 L70.000 335.000\"/><path d=\"M112.857 227.857 L470.000 227.857\"/><path d=\"M336.667 85.000 L236.667 335.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"53.900\" y=\"349.050\" text-anchor=\"middle\">A</text><circle cx=\"170.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"156.172\" y=\"79.477\" text-anchor=\"middle\">B</text><circle cx=\"336.667\" cy=\"85.000\" r=\"2.6\"/><text x=\"339.046\" y=\"73.158\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"586.100\" y=\"349.050\" text-anchor=\"middle\">D</text><circle cx=\"112.857\" cy=\"227.857\" r=\"2.6\"/><text x=\"94.924\" y=\"235.403\" text-anchor=\"middle\">E</text><circle cx=\"470.000\" cy=\"227.857\" r=\"2.6\"/><text x=\"487.874\" y=\"235.985\" text-anchor=\"middle\">F</text><circle cx=\"236.667\" cy=\"335.000\" r=\"2.6\"/><text x=\"226.682\" y=\"355.977\" text-anchor=\"middle\">G</text><circle cx=\"279.524\" cy=\"227.857\" r=\"2.6\"/><text x=\"263.055\" y=\"241.123\" text-anchor=\"middle\">T</text></g></svg>","23.fipi.AB214A":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектрисы при боковой стороне трапеции\"><title>Биссектрисы при боковой стороне трапеции</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 191.771 L320.000 118.854\"/><path d=\"M320.000 118.854 L70.000 191.771\"/><path d=\"M70.000 191.771 L195.000 301.146\"/><path d=\"M195.000 301.146 L570.000 191.771\"/><path d=\"M570.000 191.771 L320.000 191.771\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 118.854 L320.000 191.771\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M330.000 191.771 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"191.771\" r=\"2.6\"/><text x=\"587.952\" y=\"196.462\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"118.854\" r=\"2.6\"/><text x=\"320.000\" y=\"106.854\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"191.771\" r=\"2.6\"/><text x=\"52.048\" y=\"196.462\" text-anchor=\"middle\">C</text><circle cx=\"195.000\" cy=\"301.146\" r=\"2.6\"/><text x=\"180.456\" y=\"317.751\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"191.771\" r=\"2.6\"/><text x=\"320.000\" y=\"179.771\" text-anchor=\"middle\">F</text></g></svg>","23.fipi.CF5F48":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектриса и периметр параллелограмма\"><title>Биссектриса и периметр параллелограмма</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 270.345 L160.517 149.655\"/><path d=\"M160.517 149.655 L570.000 149.655\"/><path d=\"M570.000 149.655 L479.483 270.345\"/><path d=\"M479.483 270.345 L70.000 270.345\"/><path d=\"M70.000 270.345 L311.379 149.655\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"270.345\" r=\"2.6\"/><text x=\"52.503\" y=\"280.568\" text-anchor=\"middle\">A</text><circle cx=\"160.517\" cy=\"149.655\" r=\"2.6\"/><text x=\"143.682\" y=\"149.285\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"149.655\" r=\"2.6\"/><text x=\"587.497\" y=\"151.432\" text-anchor=\"middle\">C</text><circle cx=\"479.483\" cy=\"270.345\" r=\"2.6\"/><text x=\"496.318\" y=\"282.715\" text-anchor=\"middle\">D</text><circle cx=\"311.379\" cy=\"149.655\" r=\"2.6\"/><text x=\"308.834\" y=\"137.836\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.92214F":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Боковая сторона трапеции по углам\"><title>Боковая сторона трапеции по углам</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M257.500 264.127 L70.000 155.873\"/><path d=\"M70.000 155.873 L507.500 155.873\"/><path d=\"M507.500 155.873 L570.000 264.127\"/><path d=\"M570.000 264.127 L257.500 264.127\"/><path d=\"M507.500 155.873 L507.500 264.127\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M70.000 155.873 L70.000 264.127\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M257.500 264.127 L70.000 264.127\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M507.500 254.127 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/><path d=\"M70.000 254.127 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"257.500\" cy=\"264.127\" r=\"2.6\"/><text x=\"243.893\" y=\"281.910\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"155.873\" r=\"2.6\"/><text x=\"52.408\" y=\"158.065\" text-anchor=\"middle\">B</text><circle cx=\"507.500\" cy=\"155.873\" r=\"2.6\"/><text x=\"524.794\" y=\"156.881\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"264.127\" r=\"2.6\"/><text x=\"587.592\" y=\"273.935\" text-anchor=\"middle\">D</text><circle cx=\"507.500\" cy=\"264.127\" r=\"2.6\"/><text x=\"524.794\" y=\"275.119\" text-anchor=\"middle\">H</text><circle cx=\"70.000\" cy=\"264.127\" r=\"2.6\"/><text x=\"52.408\" y=\"273.935\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.96E347":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектрисы при боковой стороне трапеции\"><title>Биссектрисы при боковой стороне трапеции</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 183.958 L320.000 79.792\"/><path d=\"M320.000 79.792 L70.000 183.958\"/><path d=\"M70.000 183.958 L195.000 340.208\"/><path d=\"M195.000 340.208 L570.000 183.958\"/><path d=\"M570.000 183.958 L320.000 183.958\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 79.792 L320.000 183.958\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M330.000 183.958 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"183.958\" r=\"2.6\"/><text x=\"587.903\" y=\"188.093\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"79.792\" r=\"2.6\"/><text x=\"320.000\" y=\"67.792\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"183.958\" r=\"2.6\"/><text x=\"52.097\" y=\"188.093\" text-anchor=\"middle\">C</text><circle cx=\"195.000\" cy=\"340.208\" r=\"2.6\"/><text x=\"182.534\" y=\"359.193\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"183.958\" r=\"2.6\"/><text x=\"320.000\" y=\"171.958\" text-anchor=\"middle\">F</text></g></svg>","23.fipi.9CB749":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Катет по проекции на гипотенузу\"><title>Катет по проекции на гипотенузу</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 318.253 L195.000 101.747\"/><path d=\"M195.000 101.747 L570.000 318.253\"/><path d=\"M570.000 318.253 L70.000 318.253\"/><path d=\"M195.000 101.747 L195.000 318.253\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M190.000 110.407 l8.660 5.000 l5.000 -8.660\" stroke-width=\"1.4\"/><path d=\"M195.000 308.253 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"53.482\" y=\"331.406\" text-anchor=\"middle\">A</text><circle cx=\"195.000\" cy=\"101.747\" r=\"2.6\"/><text x=\"181.393\" y=\"95.963\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"586.518\" y=\"331.406\" text-anchor=\"middle\">C</text><circle cx=\"195.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"181.393\" y=\"336.037\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.EF764E":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектриса и периметр параллелограмма\"><title>Биссектриса и периметр параллелограмма</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 271.224 L161.837 148.776\"/><path d=\"M161.837 148.776 L570.000 148.776\"/><path d=\"M570.000 148.776 L478.163 271.224\"/><path d=\"M478.163 271.224 L70.000 271.224\"/><path d=\"M70.000 271.224 L314.898 148.776\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"271.224\" r=\"2.6\"/><text x=\"52.517\" y=\"281.506\" text-anchor=\"middle\">A</text><circle cx=\"161.837\" cy=\"148.776\" r=\"2.6\"/><text x=\"145.051\" y=\"148.278\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"148.776\" r=\"2.6\"/><text x=\"587.483\" y=\"150.494\" text-anchor=\"middle\">C</text><circle cx=\"478.163\" cy=\"271.224\" r=\"2.6\"/><text x=\"494.949\" y=\"283.722\" text-anchor=\"middle\">D</text><circle cx=\"314.898\" cy=\"148.776\" r=\"2.6\"/><text x=\"313.403\" y=\"136.838\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.683F49":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Боковая сторона трапеции по углам\"><title>Боковая сторона трапеции по углам</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M135.522 266.744 L70.000 153.256\"/><path d=\"M70.000 153.256 L456.513 153.256\"/><path d=\"M456.513 153.256 L570.000 266.744\"/><path d=\"M570.000 266.744 L135.522 266.744\"/><path d=\"M456.513 153.256 L456.513 266.744\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M70.000 153.256 L70.000 266.744\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M135.522 266.744 L70.000 266.744\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M456.513 256.744 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/><path d=\"M70.000 256.744 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"135.522\" cy=\"266.744\" r=\"2.6\"/><text x=\"118.317\" y=\"278.036\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"153.256\" r=\"2.6\"/><text x=\"52.446\" y=\"155.272\" text-anchor=\"middle\">B</text><circle cx=\"456.513\" cy=\"153.256\" r=\"2.6\"/><text x=\"473.134\" y=\"152.347\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"266.744\" r=\"2.6\"/><text x=\"587.554\" y=\"276.728\" text-anchor=\"middle\">D</text><circle cx=\"456.513\" cy=\"266.744\" r=\"2.6\"/><text x=\"473.134\" y=\"279.653\" text-anchor=\"middle\">H</text><circle cx=\"70.000\" cy=\"266.744\" r=\"2.6\"/><text x=\"52.446\" y=\"276.728\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.6F3846":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектриса и периметр параллелограмма\"><title>Биссектриса и периметр параллелограмма</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 241.496 L117.244 178.504\"/><path d=\"M117.244 178.504 L570.000 178.504\"/><path d=\"M570.000 178.504 L522.756 241.496\"/><path d=\"M522.756 241.496 L70.000 241.496\"/><path d=\"M70.000 241.496 L195.984 178.504\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"241.496\" r=\"2.6\"/><text x=\"52.141\" y=\"249.746\" text-anchor=\"middle\">A</text><circle cx=\"117.244\" cy=\"178.504\" r=\"2.6\"/><text x=\"99.457\" y=\"181.741\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"178.504\" r=\"2.6\"/><text x=\"587.859\" y=\"182.254\" text-anchor=\"middle\">C</text><circle cx=\"522.756\" cy=\"241.496\" r=\"2.6\"/><text x=\"540.543\" y=\"250.259\" text-anchor=\"middle\">D</text><circle cx=\"195.984\" cy=\"178.504\" r=\"2.6\"/><text x=\"178.538\" y=\"180.073\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.1C1CFA":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Боковая сторона трапеции по углам\"><title>Боковая сторона трапеции по углам</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M144.272 247.136 L70.000 172.864\"/><path d=\"M70.000 172.864 L441.358 172.864\"/><path d=\"M441.358 172.864 L570.000 247.136\"/><path d=\"M570.000 247.136 L144.272 247.136\"/><path d=\"M441.358 172.864 L441.358 247.136\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M70.000 172.864 L70.000 247.136\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M144.272 247.136 L70.000 247.136\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M441.358 237.136 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/><path d=\"M70.000 237.136 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"144.272\" cy=\"247.136\" r=\"2.6\"/><text x=\"126.661\" y=\"256.857\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"172.864\" r=\"2.6\"/><text x=\"52.195\" y=\"176.219\" text-anchor=\"middle\">B</text><circle cx=\"441.358\" cy=\"172.864\" r=\"2.6\"/><text x=\"458.570\" y=\"173.597\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"247.136\" r=\"2.6\"/><text x=\"587.805\" y=\"255.781\" text-anchor=\"middle\">D</text><circle cx=\"441.358\" cy=\"247.136\" r=\"2.6\"/><text x=\"458.570\" y=\"258.403\" text-anchor=\"middle\">H</text><circle cx=\"70.000\" cy=\"247.136\" r=\"2.6\"/><text x=\"52.195\" y=\"255.781\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.27E2F1":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на сторонах треугольника: подобие\"><title>Окружность на сторонах треугольника: подобие</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"366.447\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M123.553 257.184 L508.832 257.184\"/><path d=\"M508.832 257.184 L352.244 60.674\"/><path d=\"M352.244 60.674 L123.553 257.184\"/><path d=\"M224.061 257.184 L220.959 173.485\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"123.553\" cy=\"257.184\" r=\"2.6\"/><text x=\"106.051\" y=\"267.388\" text-anchor=\"middle\">A</text><circle cx=\"508.832\" cy=\"257.184\" r=\"2.6\"/><text x=\"526.295\" y=\"267.548\" text-anchor=\"middle\">B</text><circle cx=\"352.244\" cy=\"60.674\" r=\"2.6\"/><text x=\"356.044\" y=\"49.079\" text-anchor=\"middle\">C</text><circle cx=\"224.061\" cy=\"257.184\" r=\"2.6\"/><text x=\"207.909\" y=\"271.128\" text-anchor=\"middle\">K</text><circle cx=\"220.959\" cy=\"173.485\" r=\"2.6\"/><text x=\"204.070\" y=\"173.259\" text-anchor=\"middle\">P</text><circle cx=\"366.447\" cy=\"210.000\" r=\"2.6\"/><text x=\"384.447\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.D6ACF3":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Пересечение отрезков между параллельными прямыми\"><title>Пересечение отрезков между параллельными прямыми</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M440.616 360.000 L546.846 360.000\"/><path d=\"M93.154 60.000 L518.075 60.000\"/><path d=\"M440.616 360.000 L518.075 60.000\"/><path d=\"M546.846 360.000 L93.154 60.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"440.616\" cy=\"360.000\" r=\"2.6\"/><text x=\"451.895\" y=\"380.028\" text-anchor=\"middle\">A</text><circle cx=\"546.846\" cy=\"360.000\" r=\"2.6\"/><text x=\"561.861\" y=\"375.928\" text-anchor=\"middle\">B</text><circle cx=\"518.075\" cy=\"60.000\" r=\"2.6\"/><text x=\"532.425\" y=\"55.133\" text-anchor=\"middle\">C</text><circle cx=\"93.154\" cy=\"60.000\" r=\"2.6\"/><text x=\"78.139\" y=\"56.072\" text-anchor=\"middle\">D</text><circle cx=\"456.108\" cy=\"300.000\" r=\"2.6\"/><text x=\"471.122\" y=\"315.928\" text-anchor=\"middle\">M</text></g></svg>","23.fipi.5BE0F9":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Прямая, параллельная стороне треугольника\"><title>Прямая, параллельная стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M445.000 60.000 L195.000 360.000\"/><path d=\"M195.000 360.000 L445.000 360.000\"/><path d=\"M445.000 360.000 L445.000 60.000\"/><path d=\"M266.429 274.286 L266.429 360.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"445.000\" cy=\"60.000\" r=\"2.6\"/><text x=\"456.523\" y=\"52.172\" text-anchor=\"middle\">A</text><circle cx=\"195.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"183.477\" y=\"379.828\" text-anchor=\"middle\">B</text><circle cx=\"445.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"456.523\" y=\"379.828\" text-anchor=\"middle\">C</text><circle cx=\"266.429\" cy=\"274.286\" r=\"2.6\"/><text x=\"254.905\" y=\"294.114\" text-anchor=\"middle\">M</text><circle cx=\"266.429\" cy=\"360.000\" r=\"2.6\"/><text x=\"260.375\" y=\"382.951\" text-anchor=\"middle\">N</text></g></svg>","23.fipi.EEF3FC":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Углы ромба по диагонали и расстоянию до стороны\"><title>Углы ромба по диагонали и расстоянию до стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 210.000 L320.000 65.662\"/><path d=\"M320.000 65.662 L70.000 210.000\"/><path d=\"M70.000 210.000 L320.000 354.338\"/><path d=\"M320.000 354.338 L570.000 210.000\"/><path d=\"M570.000 210.000 L70.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 65.662 L320.000 354.338\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L382.500 101.747\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M377.500 110.407 l-8.660 -5.000 l5.000 -8.660\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"588.000\" y=\"216.000\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"65.662\" r=\"2.6\"/><text x=\"320.000\" y=\"53.662\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"52.000\" y=\"216.000\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"354.338\" r=\"2.6\"/><text x=\"320.000\" y=\"378.338\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"382.500\" cy=\"101.747\" r=\"2.6\"/><text x=\"391.500\" y=\"92.158\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.6380F3":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Катет по проекции на гипотенузу\"><title>Катет по проекции на гипотенузу</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 318.253 L195.000 101.747\"/><path d=\"M195.000 101.747 L570.000 318.253\"/><path d=\"M570.000 318.253 L70.000 318.253\"/><path d=\"M195.000 101.747 L195.000 318.253\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M190.000 110.407 l8.660 5.000 l5.000 -8.660\" stroke-width=\"1.4\"/><path d=\"M195.000 308.253 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"53.482\" y=\"331.406\" text-anchor=\"middle\">A</text><circle cx=\"195.000\" cy=\"101.747\" r=\"2.6\"/><text x=\"181.393\" y=\"95.963\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"586.518\" y=\"331.406\" text-anchor=\"middle\">C</text><circle cx=\"195.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"181.393\" y=\"336.037\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.F69509":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота ромба и отрезки стороны\"><title>Высота ромба и отрезки стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M292.222 126.667 L570.000 126.667\"/><path d=\"M570.000 126.667 L347.778 293.333\"/><path d=\"M347.778 293.333 L70.000 293.333\"/><path d=\"M70.000 293.333 L292.222 126.667\"/><path d=\"M292.222 126.667 L292.222 293.333\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M292.222 283.333 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"292.222\" cy=\"126.667\" r=\"2.6\"/><text x=\"286.530\" y=\"115.590\" text-anchor=\"middle\">A</text><circle cx=\"570.000\" cy=\"126.667\" r=\"2.6\"/><text x=\"587.076\" y=\"126.975\" text-anchor=\"middle\">B</text><circle cx=\"347.778\" cy=\"293.333\" r=\"2.6\"/><text x=\"353.470\" y=\"316.410\" text-anchor=\"middle\">C</text><circle cx=\"70.000\" cy=\"293.333\" r=\"2.6\"/><text x=\"52.924\" y=\"305.025\" text-anchor=\"middle\">D</text><circle cx=\"292.222\" cy=\"293.333\" r=\"2.6\"/><text x=\"286.530\" y=\"316.410\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.13C50A":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Пересечение отрезков между параллельными прямыми\"><title>Пересечение отрезков между параллельными прямыми</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M340.855 360.000 L460.023 360.000\"/><path d=\"M179.977 60.000 L418.314 60.000\"/><path d=\"M340.855 360.000 L418.314 60.000\"/><path d=\"M460.023 360.000 L179.977 60.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"340.855\" cy=\"360.000\" r=\"2.6\"/><text x=\"343.333\" y=\"383.829\" text-anchor=\"middle\">A</text><circle cx=\"460.023\" cy=\"360.000\" r=\"2.6\"/><text x=\"472.306\" y=\"379.158\" text-anchor=\"middle\">B</text><circle cx=\"418.314\" cy=\"60.000\" r=\"2.6\"/><text x=\"428.181\" y=\"50.945\" text-anchor=\"middle\">C</text><circle cx=\"179.977\" cy=\"60.000\" r=\"2.6\"/><text x=\"167.694\" y=\"52.842\" text-anchor=\"middle\">D</text><circle cx=\"366.674\" cy=\"260.000\" r=\"2.6\"/><text x=\"378.957\" y=\"279.158\" text-anchor=\"middle\">M</text></g></svg>","23.fipi.20DE0A":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на высоте прямоугольного треугольника\"><title>Окружность на высоте прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"223.704\" cy=\"248.889\" r=\"111.111\" opacity=\".65\"/><path d=\"M527.407 337.778 L157.037 337.778\"/><path d=\"M157.037 337.778 L157.037 60.000\"/><path d=\"M527.407 337.778 L157.037 60.000\"/><path d=\"M290.370 337.778 L157.037 160.000\"/><path d=\"M157.037 337.778 L290.370 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L290.370 337.778\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L157.037 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M167.037 337.778 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M284.370 168.000 l-8.000 -6.000 l6.000 -8.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"527.407\" cy=\"337.778\" r=\"2.6\"/><text x=\"542.733\" y=\"353.219\" text-anchor=\"middle\">A</text><circle cx=\"157.037\" cy=\"337.778\" r=\"2.6\"/><text x=\"142.872\" y=\"354.884\" text-anchor=\"middle\">B</text><circle cx=\"157.037\" cy=\"60.000\" r=\"2.6\"/><text x=\"143.793\" y=\"53.810\" text-anchor=\"middle\">C</text><circle cx=\"290.370\" cy=\"160.000\" r=\"2.6\"/><text x=\"281.194\" y=\"150.515\" text-anchor=\"middle\">H</text><circle cx=\"223.704\" cy=\"248.889\" r=\"2.6\"/><text x=\"207.013\" y=\"261.629\" text-anchor=\"middle\">O</text><circle cx=\"290.370\" cy=\"337.778\" r=\"2.6\"/><text x=\"286.304\" y=\"361.313\" text-anchor=\"middle\">P</text><circle cx=\"157.037\" cy=\"160.000\" r=\"2.6\"/><text x=\"139.829\" y=\"160.720\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.DDE606":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на сторонах треугольника: подобие\"><title>Окружность на сторонах треугольника: подобие</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"369.503\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M120.497 312.450 L479.066 312.450\"/><path d=\"M479.066 312.450 L498.986 134.276\"/><path d=\"M498.986 134.276 L120.497 312.450\"/><path d=\"M259.940 312.450 L228.637 261.543\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"120.497\" cy=\"312.450\" r=\"2.6\"/><text x=\"104.485\" y=\"326.673\" text-anchor=\"middle\">A</text><circle cx=\"479.066\" cy=\"312.450\" r=\"2.6\"/><text x=\"494.198\" y=\"328.197\" text-anchor=\"middle\">B</text><circle cx=\"498.986\" cy=\"134.276\" r=\"2.6\"/><text x=\"515.564\" y=\"133.263\" text-anchor=\"middle\">C</text><circle cx=\"259.940\" cy=\"312.450\" r=\"2.6\"/><text x=\"250.837\" y=\"333.979\" text-anchor=\"middle\">K</text><circle cx=\"228.637\" cy=\"261.543\" r=\"2.6\"/><text x=\"212.960\" y=\"276.388\" text-anchor=\"middle\">P</text><circle cx=\"369.503\" cy=\"210.000\" r=\"2.6\"/><text x=\"387.503\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.D5F808":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Касательная и центр окружности на стороне треугольника\"><title>Касательная и центр окружности на стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M177.143 360.000 L320.000 360.000\"/><path d=\"M320.000 360.000 L423.448 101.379\"/><path d=\"M423.448 101.379 L177.143 360.000\"/><path d=\"M320.000 210.000 L320.000 360.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M310.000 360.000 l0.000 -10.000 l10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"177.143\" cy=\"360.000\" r=\"2.6\"/><text x=\"164.729\" y=\"379.034\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"320.000\" y=\"384.000\" text-anchor=\"middle\">B</text><circle cx=\"423.448\" cy=\"101.379\" r=\"2.6\"/><text x=\"435.862\" y=\"94.345\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.A9B305":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Пересечение отрезков между параллельными прямыми\"><title>Пересечение отрезков между параллельными прямыми</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M364.688 360.000 L448.106 360.000\"/><path d=\"M191.894 60.000 L442.148 60.000\"/><path d=\"M364.688 360.000 L442.148 60.000\"/><path d=\"M448.106 360.000 L191.894 60.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"364.688\" cy=\"360.000\" r=\"2.6\"/><text x=\"369.828\" y=\"383.251\" text-anchor=\"middle\">A</text><circle cx=\"448.106\" cy=\"360.000\" r=\"2.6\"/><text x=\"459.796\" y=\"379.688\" text-anchor=\"middle\">B</text><circle cx=\"442.148\" cy=\"60.000\" r=\"2.6\"/><text x=\"453.514\" y=\"52.042\" text-anchor=\"middle\">C</text><circle cx=\"191.894\" cy=\"60.000\" r=\"2.6\"/><text x=\"180.204\" y=\"52.312\" text-anchor=\"middle\">D</text><circle cx=\"384.053\" cy=\"285.000\" r=\"2.6\"/><text x=\"395.743\" y=\"304.688\" text-anchor=\"middle\">M</text></g></svg>","23.fipi.C3F608":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Катет по проекции на гипотенузу\"><title>Катет по проекции на гипотенузу</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 318.253 L195.000 101.747\"/><path d=\"M195.000 101.747 L570.000 318.253\"/><path d=\"M570.000 318.253 L70.000 318.253\"/><path d=\"M195.000 101.747 L195.000 318.253\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M190.000 110.407 l8.660 5.000 l5.000 -8.660\" stroke-width=\"1.4\"/><path d=\"M195.000 308.253 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"53.482\" y=\"331.406\" text-anchor=\"middle\">A</text><circle cx=\"195.000\" cy=\"101.747\" r=\"2.6\"/><text x=\"181.393\" y=\"95.963\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"586.518\" y=\"331.406\" text-anchor=\"middle\">C</text><circle cx=\"195.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"181.393\" y=\"336.037\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.F47774":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота ромба и отрезки стороны\"><title>Высота ромба и отрезки стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M304.375 147.500 L570.000 147.500\"/><path d=\"M570.000 147.500 L335.625 272.500\"/><path d=\"M335.625 272.500 L70.000 272.500\"/><path d=\"M70.000 272.500 L304.375 147.500\"/><path d=\"M304.375 147.500 L304.375 272.500\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M304.375 264.688 l7.812 0.000 l-0.000 7.812\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"304.375\" cy=\"147.500\" r=\"2.6\"/><text x=\"300.009\" y=\"136.037\" text-anchor=\"middle\">A</text><circle cx=\"570.000\" cy=\"147.500\" r=\"2.6\"/><text x=\"587.463\" y=\"149.134\" text-anchor=\"middle\">B</text><circle cx=\"335.625\" cy=\"272.500\" r=\"2.6\"/><text x=\"339.991\" y=\"295.963\" text-anchor=\"middle\">C</text><circle cx=\"70.000\" cy=\"272.500\" r=\"2.6\"/><text x=\"52.537\" y=\"282.866\" text-anchor=\"middle\">D</text><circle cx=\"304.375\" cy=\"272.500\" r=\"2.6\"/><text x=\"300.009\" y=\"295.963\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.75F77A":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Прямая, параллельная стороне треугольника\"><title>Прямая, параллельная стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M400.769 60.000 L239.231 360.000\"/><path d=\"M239.231 360.000 L400.769 360.000\"/><path d=\"M400.769 360.000 L400.769 60.000\"/><path d=\"M271.538 300.000 L271.538 360.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"400.769\" cy=\"60.000\" r=\"2.6\"/><text x=\"409.303\" y=\"50.152\" text-anchor=\"middle\">A</text><circle cx=\"239.231\" cy=\"360.000\" r=\"2.6\"/><text x=\"230.697\" y=\"381.848\" text-anchor=\"middle\">B</text><circle cx=\"400.769\" cy=\"360.000\" r=\"2.6\"/><text x=\"409.303\" y=\"381.848\" text-anchor=\"middle\">C</text><circle cx=\"271.538\" cy=\"300.000\" r=\"2.6\"/><text x=\"263.005\" y=\"321.848\" text-anchor=\"middle\">M</text><circle cx=\"271.538\" cy=\"360.000\" r=\"2.6\"/><text x=\"266.005\" y=\"383.128\" text-anchor=\"middle\">N</text></g></svg>","23.fipi.105572":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Пересечение отрезков между параллельными прямыми\"><title>Пересечение отрезков между параллельными прямыми</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M397.460 360.000 L513.649 360.000\"/><path d=\"M126.351 60.000 L474.919 60.000\"/><path d=\"M397.460 360.000 L474.919 60.000\"/><path d=\"M513.649 360.000 L126.351 60.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"397.460\" cy=\"360.000\" r=\"2.6\"/><text x=\"405.719\" y=\"381.993\" text-anchor=\"middle\">A</text><circle cx=\"513.649\" cy=\"360.000\" r=\"2.6\"/><text x=\"527.879\" y=\"377.023\" text-anchor=\"middle\">B</text><circle cx=\"474.919\" cy=\"60.000\" r=\"2.6\"/><text x=\"487.851\" y=\"53.479\" text-anchor=\"middle\">C</text><circle cx=\"126.351\" cy=\"60.000\" r=\"2.6\"/><text x=\"112.121\" y=\"54.977\" text-anchor=\"middle\">D</text><circle cx=\"416.825\" cy=\"285.000\" r=\"2.6\"/><text x=\"431.055\" y=\"302.023\" text-anchor=\"middle\">M</text></g></svg>","23.fipi.23F177":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на сторонах треугольника: подобие\"><title>Окружность на сторонах треугольника: подобие</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"379.463\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M110.537 223.363 L528.867 223.363\"/><path d=\"M528.867 223.363 L434.956 70.642\"/><path d=\"M434.956 70.642 L110.537 223.363\"/><path d=\"M230.060 223.363 L236.700 163.972\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"110.537\" cy=\"223.363\" r=\"2.6\"/><text x=\"92.573\" y=\"230.509\" text-anchor=\"middle\">A</text><circle cx=\"528.867\" cy=\"223.363\" r=\"2.6\"/><text x=\"546.830\" y=\"230.512\" text-anchor=\"middle\">B</text><circle cx=\"434.956\" cy=\"70.642\" r=\"2.6\"/><text x=\"446.410\" y=\"62.757\" text-anchor=\"middle\">C</text><circle cx=\"230.060\" cy=\"223.363\" r=\"2.6\"/><text x=\"212.255\" y=\"232.008\" text-anchor=\"middle\">K</text><circle cx=\"236.700\" cy=\"163.972\" r=\"2.6\"/><text x=\"220.945\" y=\"161.266\" text-anchor=\"middle\">P</text><circle cx=\"379.463\" cy=\"210.000\" r=\"2.6\"/><text x=\"397.463\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.D35E73":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Катет по проекции на гипотенузу\"><title>Катет по проекции на гипотенузу</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 288.567 L125.556 131.433\"/><path d=\"M125.556 131.433 L570.000 288.567\"/><path d=\"M570.000 288.567 L70.000 288.567\"/><path d=\"M125.556 131.433 L125.556 288.567\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M122.222 140.861 l9.428 3.333 l3.333 -9.428\" stroke-width=\"1.4\"/><path d=\"M125.556 278.567 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"288.567\" r=\"2.6\"/><text x=\"52.828\" y=\"299.964\" text-anchor=\"middle\">A</text><circle cx=\"125.556\" cy=\"131.433\" r=\"2.6\"/><text x=\"108.866\" y=\"130.689\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"288.567\" r=\"2.6\"/><text x=\"587.172\" y=\"299.964\" text-anchor=\"middle\">C</text><circle cx=\"125.556\" cy=\"288.567\" r=\"2.6\"/><text x=\"108.866\" y=\"301.311\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.EFC57B":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Углы ромба по диагонали и расстоянию до стороны\"><title>Углы ромба по диагонали и расстоянию до стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 210.000 L320.000 65.662\"/><path d=\"M320.000 65.662 L70.000 210.000\"/><path d=\"M70.000 210.000 L320.000 354.338\"/><path d=\"M320.000 354.338 L570.000 210.000\"/><path d=\"M570.000 210.000 L70.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 65.662 L320.000 354.338\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L382.500 101.747\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M377.500 110.407 l-8.660 -5.000 l5.000 -8.660\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"588.000\" y=\"216.000\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"65.662\" r=\"2.6\"/><text x=\"320.000\" y=\"53.662\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"52.000\" y=\"216.000\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"354.338\" r=\"2.6\"/><text x=\"320.000\" y=\"378.338\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"382.500\" cy=\"101.747\" r=\"2.6\"/><text x=\"391.500\" y=\"92.158\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.6D4E75":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Касательная и центр окружности на стороне треугольника\"><title>Касательная и центр окружности на стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M257.500 360.000 L320.000 360.000\"/><path d=\"M320.000 360.000 L377.692 71.538\"/><path d=\"M377.692 71.538 L257.500 360.000\"/><path d=\"M320.000 210.000 L320.000 360.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M310.000 360.000 l0.000 -10.000 l10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"257.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"250.577\" y=\"382.615\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"320.000\" y=\"384.000\" text-anchor=\"middle\">B</text><circle cx=\"377.692\" cy=\"71.538\" r=\"2.6\"/><text x=\"384.615\" y=\"60.923\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.43E5B5":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектриса и периметр параллелограмма\"><title>Биссектриса и периметр параллелограмма</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 268.824 L158.235 151.176\"/><path d=\"M158.235 151.176 L570.000 151.176\"/><path d=\"M570.000 151.176 L481.765 268.824\"/><path d=\"M481.765 268.824 L70.000 268.824\"/><path d=\"M70.000 268.824 L305.294 151.176\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"268.824\" r=\"2.6\"/><text x=\"52.478\" y=\"278.946\" text-anchor=\"middle\">A</text><circle cx=\"158.235\" cy=\"151.176\" r=\"2.6\"/><text x=\"141.319\" y=\"151.025\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"151.176\" r=\"2.6\"/><text x=\"587.522\" y=\"153.054\" text-anchor=\"middle\">C</text><circle cx=\"481.765\" cy=\"268.824\" r=\"2.6\"/><text x=\"498.681\" y=\"280.975\" text-anchor=\"middle\">D</text><circle cx=\"305.294\" cy=\"151.176\" r=\"2.6\"/><text x=\"300.928\" y=\"139.714\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.F0C3BD":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Касательная и центр окружности на стороне треугольника\"><title>Касательная и центр окружности на стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"478.163\" cy=\"210.000\" r=\"91.837\" opacity=\".65\"/><path d=\"M70.000 301.837 L478.163 301.837\"/><path d=\"M478.163 301.837 L567.760 189.841\"/><path d=\"M567.760 189.841 L70.000 301.837\"/><path d=\"M478.163 210.000 L478.163 301.837\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M468.163 301.837 l0.000 -10.000 l10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"301.837\" r=\"2.6\"/><text x=\"53.104\" y=\"314.043\" text-anchor=\"middle\">A</text><circle cx=\"478.163\" cy=\"301.837\" r=\"2.6\"/><text x=\"493.729\" y=\"316.875\" text-anchor=\"middle\">B</text><circle cx=\"567.760\" cy=\"189.841\" r=\"2.6\"/><text x=\"585.701\" y=\"194.381\" text-anchor=\"middle\">C</text><circle cx=\"478.163\" cy=\"210.000\" r=\"2.6\"/><text x=\"496.163\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.D01FBF":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Углы ромба по диагонали и расстоянию до стороны\"><title>Углы ромба по диагонали и расстоянию до стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 210.000 L320.000 65.662\"/><path d=\"M320.000 65.662 L70.000 210.000\"/><path d=\"M70.000 210.000 L320.000 354.338\"/><path d=\"M320.000 354.338 L570.000 210.000\"/><path d=\"M570.000 210.000 L70.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 65.662 L320.000 354.338\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L382.500 101.747\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M377.500 110.407 l-8.660 -5.000 l5.000 -8.660\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"588.000\" y=\"216.000\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"65.662\" r=\"2.6\"/><text x=\"320.000\" y=\"53.662\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"52.000\" y=\"216.000\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"354.338\" r=\"2.6\"/><text x=\"320.000\" y=\"378.338\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"382.500\" cy=\"101.747\" r=\"2.6\"/><text x=\"391.500\" y=\"92.158\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.DD14BB":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Хорды и расстояния до центра\"><title>Хорды и расстояния до центра</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M230.000 90.000 L410.000 90.000\"/><path d=\"M200.000 300.000 L440.000 300.000\"/><path d=\"M320.000 210.000 L230.000 90.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L200.000 300.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 90.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 300.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 100.000 l-10.000 0.000 l-0.000 -10.000\" stroke-width=\"1.4\"/><path d=\"M320.000 290.000 l-10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"230.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"219.200\" y=\"81.600\" text-anchor=\"middle\">A</text><circle cx=\"410.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"420.800\" y=\"81.600\" text-anchor=\"middle\">B</text><circle cx=\"200.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"185.600\" y=\"316.800\" text-anchor=\"middle\">C</text><circle cx=\"440.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"454.400\" y=\"316.800\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"320.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"320.000\" y=\"78.000\" text-anchor=\"middle\">H</text><circle cx=\"320.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"320.000\" y=\"324.000\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.DCE2BA":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сечение трапеции параллельно основаниям\"><title>Сечение трапеции параллельно основаниям</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 335.000 L170.000 85.000\"/><path d=\"M170.000 85.000 L470.000 85.000\"/><path d=\"M470.000 85.000 L570.000 335.000\"/><path d=\"M570.000 335.000 L70.000 335.000\"/><path d=\"M110.000 235.000 L530.000 235.000\"/><path d=\"M470.000 85.000 L370.000 335.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"53.900\" y=\"349.050\" text-anchor=\"middle\">A</text><circle cx=\"170.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"156.172\" y=\"79.477\" text-anchor=\"middle\">B</text><circle cx=\"470.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"483.828\" y=\"79.477\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"586.100\" y=\"349.050\" text-anchor=\"middle\">D</text><circle cx=\"110.000\" cy=\"235.000\" r=\"2.6\"/><text x=\"92.126\" y=\"243.128\" text-anchor=\"middle\">E</text><circle cx=\"530.000\" cy=\"235.000\" r=\"2.6\"/><text x=\"547.874\" y=\"243.128\" text-anchor=\"middle\">F</text><circle cx=\"370.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"376.685\" y=\"357.713\" text-anchor=\"middle\">G</text><circle cx=\"410.000\" cy=\"235.000\" r=\"2.6\"/><text x=\"427.343\" y=\"245.818\" text-anchor=\"middle\">T</text></g></svg>","23.fipi.D4D0BC":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Боковая сторона трапеции по углам\"><title>Боковая сторона трапеции по углам</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M198.642 274.321 L70.000 145.679\"/><path d=\"M70.000 145.679 L495.728 145.679\"/><path d=\"M495.728 145.679 L570.000 274.321\"/><path d=\"M570.000 274.321 L198.642 274.321\"/><path d=\"M495.728 145.679 L495.728 274.321\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M70.000 145.679 L70.000 274.321\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M198.642 274.321 L70.000 274.321\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M495.728 264.321 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/><path d=\"M70.000 264.321 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"198.642\" cy=\"274.321\" r=\"2.6\"/><text x=\"182.738\" y=\"288.750\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"145.679\" r=\"2.6\"/><text x=\"52.568\" y=\"147.194\" text-anchor=\"middle\">B</text><circle cx=\"495.728\" cy=\"145.679\" r=\"2.6\"/><text x=\"512.632\" y=\"145.492\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"274.321\" r=\"2.6\"/><text x=\"587.432\" y=\"284.806\" text-anchor=\"middle\">D</text><circle cx=\"495.728\" cy=\"274.321\" r=\"2.6\"/><text x=\"512.632\" y=\"286.508\" text-anchor=\"middle\">H</text><circle cx=\"70.000\" cy=\"274.321\" r=\"2.6\"/><text x=\"52.568\" y=\"284.806\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.C911B9":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Касательная и центр окружности на стороне треугольника\"><title>Касательная и центр окружности на стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"385.625\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M104.375 360.000 L385.625 360.000\"/><path d=\"M385.625 360.000 L517.978 139.412\"/><path d=\"M517.978 139.412 L104.375 360.000\"/><path d=\"M385.625 210.000 L385.625 360.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M375.625 360.000 l0.000 -10.000 l10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"104.375\" cy=\"360.000\" r=\"2.6\"/><text x=\"89.599\" y=\"376.279\" text-anchor=\"middle\">A</text><circle cx=\"385.625\" cy=\"360.000\" r=\"2.6\"/><text x=\"392.840\" y=\"382.491\" text-anchor=\"middle\">B</text><circle cx=\"517.978\" cy=\"139.412\" r=\"2.6\"/><text x=\"534.932\" y=\"139.367\" text-anchor=\"middle\">C</text><circle cx=\"385.625\" cy=\"210.000\" r=\"2.6\"/><text x=\"403.625\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.E208B7":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Прямая, параллельная стороне треугольника\"><title>Прямая, параллельная стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M461.176 60.000 L178.824 360.000\"/><path d=\"M178.824 360.000 L461.176 360.000\"/><path d=\"M461.176 360.000 L461.176 60.000\"/><path d=\"M272.941 260.000 L272.941 360.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"461.176\" cy=\"60.000\" r=\"2.6\"/><text x=\"473.513\" y=\"52.892\" text-anchor=\"middle\">A</text><circle cx=\"178.824\" cy=\"360.000\" r=\"2.6\"/><text x=\"166.487\" y=\"379.108\" text-anchor=\"middle\">B</text><circle cx=\"461.176\" cy=\"360.000\" r=\"2.6\"/><text x=\"473.513\" y=\"379.108\" text-anchor=\"middle\">C</text><circle cx=\"272.941\" cy=\"260.000\" r=\"2.6\"/><text x=\"260.605\" y=\"279.108\" text-anchor=\"middle\">M</text><circle cx=\"272.941\" cy=\"360.000\" r=\"2.6\"/><text x=\"267.553\" y=\"383.175\" text-anchor=\"middle\">N</text></g></svg>","23.fipi.EE99B1":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Боковая сторона трапеции по углам\"><title>Боковая сторона трапеции по углам</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M198.642 274.321 L70.000 145.679\"/><path d=\"M70.000 145.679 L495.728 145.679\"/><path d=\"M495.728 145.679 L570.000 274.321\"/><path d=\"M570.000 274.321 L198.642 274.321\"/><path d=\"M495.728 145.679 L495.728 274.321\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M70.000 145.679 L70.000 274.321\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M198.642 274.321 L70.000 274.321\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M495.728 264.321 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/><path d=\"M70.000 264.321 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"198.642\" cy=\"274.321\" r=\"2.6\"/><text x=\"182.738\" y=\"288.750\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"145.679\" r=\"2.6\"/><text x=\"52.568\" y=\"147.194\" text-anchor=\"middle\">B</text><circle cx=\"495.728\" cy=\"145.679\" r=\"2.6\"/><text x=\"512.632\" y=\"145.492\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"274.321\" r=\"2.6\"/><text x=\"587.432\" y=\"284.806\" text-anchor=\"middle\">D</text><circle cx=\"495.728\" cy=\"274.321\" r=\"2.6\"/><text x=\"512.632\" y=\"286.508\" text-anchor=\"middle\">H</text><circle cx=\"70.000\" cy=\"274.321\" r=\"2.6\"/><text x=\"52.568\" y=\"284.806\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.8C5FB4":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота ромба и отрезки стороны\"><title>Высота ромба и отрезки стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M292.222 126.667 L570.000 126.667\"/><path d=\"M570.000 126.667 L347.778 293.333\"/><path d=\"M347.778 293.333 L70.000 293.333\"/><path d=\"M70.000 293.333 L292.222 126.667\"/><path d=\"M292.222 126.667 L292.222 293.333\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M292.222 283.333 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"292.222\" cy=\"126.667\" r=\"2.6\"/><text x=\"286.530\" y=\"115.590\" text-anchor=\"middle\">A</text><circle cx=\"570.000\" cy=\"126.667\" r=\"2.6\"/><text x=\"587.076\" y=\"126.975\" text-anchor=\"middle\">B</text><circle cx=\"347.778\" cy=\"293.333\" r=\"2.6\"/><text x=\"353.470\" y=\"316.410\" text-anchor=\"middle\">C</text><circle cx=\"70.000\" cy=\"293.333\" r=\"2.6\"/><text x=\"52.924\" y=\"305.025\" text-anchor=\"middle\">D</text><circle cx=\"292.222\" cy=\"293.333\" r=\"2.6\"/><text x=\"286.530\" y=\"316.410\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.1B191C":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Хорды и расстояния до центра\"><title>Хорды и расстояния до центра</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M216.552 101.379 L423.448 101.379\"/><path d=\"M211.379 313.448 L428.621 313.448\"/><path d=\"M320.000 210.000 L216.552 101.379\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L211.379 313.448\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 101.379\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 313.448\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 111.379 l-10.000 0.000 l-0.000 -10.000\" stroke-width=\"1.4\"/><path d=\"M320.000 303.448 l-10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"216.552\" cy=\"101.379\" r=\"2.6\"/><text x=\"204.138\" y=\"94.345\" text-anchor=\"middle\">A</text><circle cx=\"423.448\" cy=\"101.379\" r=\"2.6\"/><text x=\"435.862\" y=\"94.345\" text-anchor=\"middle\">B</text><circle cx=\"211.379\" cy=\"313.448\" r=\"2.6\"/><text x=\"198.345\" y=\"331.862\" text-anchor=\"middle\">C</text><circle cx=\"428.621\" cy=\"313.448\" r=\"2.6\"/><text x=\"441.655\" y=\"331.862\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"320.000\" cy=\"101.379\" r=\"2.6\"/><text x=\"320.000\" y=\"89.379\" text-anchor=\"middle\">H</text><circle cx=\"320.000\" cy=\"313.448\" r=\"2.6\"/><text x=\"320.000\" y=\"337.448\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.286410":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота прямоугольного треугольника\"><title>Высота прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M432.500 360.000 L207.500 360.000\"/><path d=\"M207.500 360.000 L207.500 60.000\"/><path d=\"M207.500 60.000 L432.500 360.000\"/><path d=\"M207.500 360.000 L351.500 252.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M217.500 360.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M343.500 258.000 l-6.000 -8.000 l8.000 -6.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"432.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"443.300\" y=\"380.400\" text-anchor=\"middle\">A</text><circle cx=\"207.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"196.700\" y=\"380.400\" text-anchor=\"middle\">B</text><circle cx=\"207.500\" cy=\"60.000\" r=\"2.6\"/><text x=\"196.700\" y=\"51.600\" text-anchor=\"middle\">C</text><circle cx=\"351.500\" cy=\"252.000\" r=\"2.6\"/><text x=\"362.300\" y=\"272.400\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.292E1E":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сечение трапеции параллельно основаниям\"><title>Сечение трапеции параллельно основаниям</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 335.000 L170.000 85.000\"/><path d=\"M170.000 85.000 L470.000 85.000\"/><path d=\"M470.000 85.000 L570.000 335.000\"/><path d=\"M570.000 335.000 L70.000 335.000\"/><path d=\"M114.444 223.889 L525.556 223.889\"/><path d=\"M470.000 85.000 L370.000 335.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"53.900\" y=\"349.050\" text-anchor=\"middle\">A</text><circle cx=\"170.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"156.172\" y=\"79.477\" text-anchor=\"middle\">B</text><circle cx=\"470.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"483.828\" y=\"79.477\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"586.100\" y=\"349.050\" text-anchor=\"middle\">D</text><circle cx=\"114.444\" cy=\"223.889\" r=\"2.6\"/><text x=\"96.485\" y=\"231.102\" text-anchor=\"middle\">E</text><circle cx=\"525.556\" cy=\"223.889\" r=\"2.6\"/><text x=\"543.515\" y=\"231.102\" text-anchor=\"middle\">F</text><circle cx=\"370.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"376.685\" y=\"357.713\" text-anchor=\"middle\">G</text><circle cx=\"414.444\" cy=\"223.889\" r=\"2.6\"/><text x=\"432.253\" y=\"232.508\" text-anchor=\"middle\">T</text></g></svg>","23.fipi.AE3B14":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сторона треугольника и описанная окружность\"><title>Сторона треугольника и описанная окружность</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M172.279 236.047 L470.000 210.000\"/><path d=\"M470.000 210.000 L395.000 80.096\"/><path d=\"M395.000 80.096 L172.279 236.047\"/><path d=\"M320.000 210.000 L470.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L395.000 80.096\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"172.279\" cy=\"236.047\" r=\"2.6\"/><text x=\"154.552\" y=\"245.173\" text-anchor=\"middle\">A</text><circle cx=\"470.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"488.000\" y=\"216.000\" text-anchor=\"middle\">B</text><circle cx=\"395.000\" cy=\"80.096\" r=\"2.6\"/><text x=\"404.000\" y=\"70.508\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.351F19":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектриса и периметр параллелограмма\"><title>Биссектриса и периметр параллелограмма</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 272.016 L163.023 147.984\"/><path d=\"M163.023 147.984 L570.000 147.984\"/><path d=\"M570.000 147.984 L476.977 272.016\"/><path d=\"M476.977 272.016 L70.000 272.016\"/><path d=\"M70.000 272.016 L318.062 147.984\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"272.016\" r=\"2.6\"/><text x=\"52.529\" y=\"282.349\" text-anchor=\"middle\">A</text><circle cx=\"163.023\" cy=\"147.984\" r=\"2.6\"/><text x=\"146.282\" y=\"147.371\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"147.984\" r=\"2.6\"/><text x=\"587.471\" y=\"149.651\" text-anchor=\"middle\">C</text><circle cx=\"476.977\" cy=\"272.016\" r=\"2.6\"/><text x=\"493.718\" y=\"284.629\" text-anchor=\"middle\">D</text><circle cx=\"318.062\" cy=\"147.984\" r=\"2.6\"/><text x=\"317.500\" y=\"135.993\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.4C7923":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектрисы при боковой стороне трапеции\"><title>Биссектрисы при боковой стороне трапеции</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M545.000 180.000 L320.000 60.000\"/><path d=\"M320.000 60.000 L95.000 180.000\"/><path d=\"M95.000 180.000 L207.500 360.000\"/><path d=\"M207.500 360.000 L545.000 180.000\"/><path d=\"M545.000 180.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 60.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M330.000 180.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"545.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"562.842\" y=\"183.621\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"60.000\" r=\"2.6\"/><text x=\"320.000\" y=\"48.000\" text-anchor=\"middle\">B</text><circle cx=\"95.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"77.158\" y=\"183.621\" text-anchor=\"middle\">C</text><circle cx=\"207.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"196.700\" y=\"380.400\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"320.000\" y=\"168.000\" text-anchor=\"middle\">F</text></g></svg>","23.fipi.7E7A22":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Прямая, параллельная стороне треугольника\"><title>Прямая, параллельная стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 113.846 L70.000 306.154\"/><path d=\"M70.000 306.154 L570.000 306.154\"/><path d=\"M570.000 306.154 L570.000 113.846\"/><path d=\"M355.714 196.264 L355.714 306.154\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"113.846\" r=\"2.6\"/><text x=\"586.800\" y=\"113.385\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"306.154\" r=\"2.6\"/><text x=\"53.200\" y=\"318.615\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"306.154\" r=\"2.6\"/><text x=\"586.800\" y=\"318.615\" text-anchor=\"middle\">C</text><circle cx=\"355.714\" cy=\"196.264\" r=\"2.6\"/><text x=\"372.515\" y=\"195.802\" text-anchor=\"middle\">M</text><circle cx=\"355.714\" cy=\"306.154\" r=\"2.6\"/><text x=\"361.982\" y=\"329.028\" text-anchor=\"middle\">N</text></g></svg>","23.fipi.BF2C2E":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектриса и периметр параллелограмма\"><title>Биссектриса и периметр параллелограмма</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 278.182 L172.273 141.818\"/><path d=\"M172.273 141.818 L570.000 141.818\"/><path d=\"M570.000 141.818 L467.727 278.182\"/><path d=\"M467.727 278.182 L70.000 278.182\"/><path d=\"M70.000 278.182 L342.727 141.818\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"278.182\" r=\"2.6\"/><text x=\"52.634\" y=\"288.918\" text-anchor=\"middle\">A</text><circle cx=\"172.273\" cy=\"141.818\" r=\"2.6\"/><text x=\"155.929\" y=\"140.275\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"141.818\" r=\"2.6\"/><text x=\"587.366\" y=\"143.082\" text-anchor=\"middle\">C</text><circle cx=\"467.727\" cy=\"278.182\" r=\"2.6\"/><text x=\"484.071\" y=\"291.725\" text-anchor=\"middle\">D</text><circle cx=\"342.727\" cy=\"141.818\" r=\"2.6\"/><text x=\"348.419\" y=\"130.742\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.B5852E":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Пересечение отрезков между параллельными прямыми\"><title>Пересечение отрезков между параллельными прямыми</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M443.935 360.000 L552.379 360.000\"/><path d=\"M87.621 60.000 L521.395 60.000\"/><path d=\"M443.935 360.000 L521.395 60.000\"/><path d=\"M552.379 360.000 L87.621 60.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"443.935\" cy=\"360.000\" r=\"2.6\"/><text x=\"455.401\" y=\"379.876\" text-anchor=\"middle\">A</text><circle cx=\"552.379\" cy=\"360.000\" r=\"2.6\"/><text x=\"567.502\" y=\"375.762\" text-anchor=\"middle\">B</text><circle cx=\"521.395\" cy=\"60.000\" r=\"2.6\"/><text x=\"535.831\" y=\"55.248\" text-anchor=\"middle\">C</text><circle cx=\"87.621\" cy=\"60.000\" r=\"2.6\"/><text x=\"72.498\" y=\"56.238\" text-anchor=\"middle\">D</text><circle cx=\"459.427\" cy=\"300.000\" r=\"2.6\"/><text x=\"474.550\" y=\"315.762\" text-anchor=\"middle\">M</text></g></svg>","23.fipi.CF802A":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сторона треугольника и описанная окружность\"><title>Сторона треугольника и описанная окружность</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M182.968 271.010 L470.000 210.000\"/><path d=\"M470.000 210.000 L395.000 80.096\"/><path d=\"M395.000 80.096 L182.968 271.010\"/><path d=\"M320.000 210.000 L470.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L395.000 80.096\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"182.968\" cy=\"271.010\" r=\"2.6\"/><text x=\"166.524\" y=\"284.332\" text-anchor=\"middle\">A</text><circle cx=\"470.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"488.000\" y=\"216.000\" text-anchor=\"middle\">B</text><circle cx=\"395.000\" cy=\"80.096\" r=\"2.6\"/><text x=\"404.000\" y=\"70.508\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.987228":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Углы ромба по диагонали и расстоянию до стороны\"><title>Углы ромба по диагонали и расстоянию до стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 210.000 L320.000 65.662\"/><path d=\"M320.000 65.662 L70.000 210.000\"/><path d=\"M70.000 210.000 L320.000 354.338\"/><path d=\"M320.000 354.338 L570.000 210.000\"/><path d=\"M570.000 210.000 L70.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 65.662 L320.000 354.338\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L382.500 101.747\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M377.500 110.407 l-8.660 -5.000 l5.000 -8.660\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"588.000\" y=\"216.000\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"65.662\" r=\"2.6\"/><text x=\"320.000\" y=\"53.662\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"52.000\" y=\"216.000\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"354.338\" r=\"2.6\"/><text x=\"320.000\" y=\"378.338\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"382.500\" cy=\"101.747\" r=\"2.6\"/><text x=\"391.500\" y=\"92.158\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.E08426":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота прямоугольного треугольника\"><title>Высота прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M400.000 360.000 L240.000 360.000\"/><path d=\"M240.000 360.000 L240.000 60.000\"/><path d=\"M240.000 60.000 L400.000 360.000\"/><path d=\"M240.000 360.000 L364.567 293.564\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M250.000 360.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M355.744 298.270 l-4.706 -8.824 l8.824 -4.706\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"400.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"408.471\" y=\"381.882\" text-anchor=\"middle\">A</text><circle cx=\"240.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"231.529\" y=\"381.882\" text-anchor=\"middle\">B</text><circle cx=\"240.000\" cy=\"60.000\" r=\"2.6\"/><text x=\"231.529\" y=\"50.118\" text-anchor=\"middle\">C</text><circle cx=\"364.567\" cy=\"293.564\" r=\"2.6\"/><text x=\"373.038\" y=\"315.446\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.608A20":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота прямоугольного треугольника\"><title>Высота прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M400.000 360.000 L240.000 360.000\"/><path d=\"M240.000 360.000 L240.000 60.000\"/><path d=\"M240.000 60.000 L400.000 360.000\"/><path d=\"M240.000 360.000 L364.567 293.564\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M250.000 360.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M355.744 298.270 l-4.706 -8.824 l8.824 -4.706\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"400.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"408.471\" y=\"381.882\" text-anchor=\"middle\">A</text><circle cx=\"240.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"231.529\" y=\"381.882\" text-anchor=\"middle\">B</text><circle cx=\"240.000\" cy=\"60.000\" r=\"2.6\"/><text x=\"231.529\" y=\"50.118\" text-anchor=\"middle\">C</text><circle cx=\"364.567\" cy=\"293.564\" r=\"2.6\"/><text x=\"373.038\" y=\"315.446\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.6AFB28":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сторона треугольника и описанная окружность\"><title>Сторона треугольника и описанная окружность</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M180.922 266.191 L470.000 210.000\"/><path d=\"M470.000 210.000 L395.000 80.096\"/><path d=\"M395.000 80.096 L180.922 266.191\"/><path d=\"M320.000 210.000 L470.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L395.000 80.096\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"180.922\" cy=\"266.191\" r=\"2.6\"/><text x=\"164.233\" y=\"278.934\" text-anchor=\"middle\">A</text><circle cx=\"470.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"488.000\" y=\"216.000\" text-anchor=\"middle\">B</text><circle cx=\"395.000\" cy=\"80.096\" r=\"2.6\"/><text x=\"404.000\" y=\"70.508\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.382F20":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Боковая сторона трапеции по углам\"><title>Боковая сторона трапеции по углам</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M225.747 254.960 L70.000 165.040\"/><path d=\"M70.000 165.040 L480.080 165.040\"/><path d=\"M480.080 165.040 L570.000 254.960\"/><path d=\"M570.000 254.960 L225.747 254.960\"/><path d=\"M480.080 165.040 L480.080 254.960\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M70.000 165.040 L70.000 254.960\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M225.747 254.960 L70.000 254.960\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M480.080 244.960 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/><path d=\"M70.000 244.960 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"225.747\" cy=\"254.960\" r=\"2.6\"/><text x=\"209.500\" y=\"268.710\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"165.040\" r=\"2.6\"/><text x=\"52.284\" y=\"167.854\" text-anchor=\"middle\">B</text><circle cx=\"480.080\" cy=\"165.040\" r=\"2.6\"/><text x=\"497.409\" y=\"166.173\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"254.960\" r=\"2.6\"/><text x=\"587.716\" y=\"264.146\" text-anchor=\"middle\">D</text><circle cx=\"480.080\" cy=\"254.960\" r=\"2.6\"/><text x=\"497.409\" y=\"265.827\" text-anchor=\"middle\">H</text><circle cx=\"70.000\" cy=\"254.960\" r=\"2.6\"/><text x=\"52.284\" y=\"264.146\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.3A4E2D":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на сторонах треугольника: подобие\"><title>Окружность на сторонах треугольника: подобие</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"373.367\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M116.633 241.264 L520.073 241.264\"/><path d=\"M520.073 241.264 L393.373 61.340\"/><path d=\"M393.373 61.340 L116.633 241.264\"/><path d=\"M226.662 241.264 L229.379 167.962\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"116.633\" cy=\"241.264\" r=\"2.6\"/><text x=\"98.842\" y=\"249.999\" text-anchor=\"middle\">A</text><circle cx=\"520.073\" cy=\"241.264\" r=\"2.6\"/><text x=\"537.857\" y=\"250.043\" text-anchor=\"middle\">B</text><circle cx=\"393.373\" cy=\"61.340\" r=\"2.6\"/><text x=\"401.339\" y=\"51.199\" text-anchor=\"middle\">C</text><circle cx=\"226.662\" cy=\"241.264\" r=\"2.6\"/><text x=\"209.594\" y=\"252.981\" text-anchor=\"middle\">K</text><circle cx=\"229.379\" cy=\"167.962\" r=\"2.6\"/><text x=\"213.050\" y=\"166.387\" text-anchor=\"middle\">P</text><circle cx=\"373.367\" cy=\"210.000\" r=\"2.6\"/><text x=\"391.367\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.83F622":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Хорды и расстояния до центра\"><title>Хорды и расстояния до центра</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M230.000 90.000 L410.000 90.000\"/><path d=\"M200.000 300.000 L440.000 300.000\"/><path d=\"M320.000 210.000 L230.000 90.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L200.000 300.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 90.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 300.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 100.000 l-10.000 0.000 l-0.000 -10.000\" stroke-width=\"1.4\"/><path d=\"M320.000 290.000 l-10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"230.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"219.200\" y=\"81.600\" text-anchor=\"middle\">A</text><circle cx=\"410.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"420.800\" y=\"81.600\" text-anchor=\"middle\">B</text><circle cx=\"200.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"185.600\" y=\"316.800\" text-anchor=\"middle\">C</text><circle cx=\"440.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"454.400\" y=\"316.800\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"320.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"320.000\" y=\"78.000\" text-anchor=\"middle\">H</text><circle cx=\"320.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"320.000\" y=\"324.000\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.0247D6":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Углы ромба по диагонали и расстоянию до стороны\"><title>Углы ромба по диагонали и расстоянию до стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 210.000 L320.000 65.662\"/><path d=\"M320.000 65.662 L70.000 210.000\"/><path d=\"M70.000 210.000 L320.000 354.338\"/><path d=\"M320.000 354.338 L570.000 210.000\"/><path d=\"M570.000 210.000 L70.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 65.662 L320.000 354.338\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L382.500 101.747\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M377.500 110.407 l-8.660 -5.000 l5.000 -8.660\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"588.000\" y=\"216.000\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"65.662\" r=\"2.6\"/><text x=\"320.000\" y=\"53.662\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"52.000\" y=\"216.000\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"354.338\" r=\"2.6\"/><text x=\"320.000\" y=\"378.338\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"382.500\" cy=\"101.747\" r=\"2.6\"/><text x=\"391.500\" y=\"92.158\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.B7EFD7":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на высоте прямоугольного треугольника\"><title>Окружность на высоте прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"223.704\" cy=\"248.889\" r=\"111.111\" opacity=\".65\"/><path d=\"M527.407 337.778 L157.037 337.778\"/><path d=\"M157.037 337.778 L157.037 60.000\"/><path d=\"M527.407 337.778 L157.037 60.000\"/><path d=\"M290.370 337.778 L157.037 160.000\"/><path d=\"M157.037 337.778 L290.370 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L290.370 337.778\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L157.037 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M167.037 337.778 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M284.370 168.000 l-8.000 -6.000 l6.000 -8.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"527.407\" cy=\"337.778\" r=\"2.6\"/><text x=\"542.733\" y=\"353.219\" text-anchor=\"middle\">A</text><circle cx=\"157.037\" cy=\"337.778\" r=\"2.6\"/><text x=\"142.872\" y=\"354.884\" text-anchor=\"middle\">B</text><circle cx=\"157.037\" cy=\"60.000\" r=\"2.6\"/><text x=\"143.793\" y=\"53.810\" text-anchor=\"middle\">C</text><circle cx=\"290.370\" cy=\"160.000\" r=\"2.6\"/><text x=\"281.194\" y=\"150.515\" text-anchor=\"middle\">H</text><circle cx=\"223.704\" cy=\"248.889\" r=\"2.6\"/><text x=\"207.013\" y=\"261.629\" text-anchor=\"middle\">O</text><circle cx=\"290.370\" cy=\"337.778\" r=\"2.6\"/><text x=\"286.304\" y=\"361.313\" text-anchor=\"middle\">P</text><circle cx=\"157.037\" cy=\"160.000\" r=\"2.6\"/><text x=\"139.829\" y=\"160.720\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.16CCD8":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота прямоугольного треугольника\"><title>Высота прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M382.500 360.000 L257.500 360.000\"/><path d=\"M257.500 360.000 L257.500 60.000\"/><path d=\"M257.500 60.000 L382.500 360.000\"/><path d=\"M257.500 360.000 L364.009 315.621\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M267.500 360.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M354.778 319.467 l-3.846 -9.231 l9.231 -3.846\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"382.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"389.423\" y=\"382.615\" text-anchor=\"middle\">A</text><circle cx=\"257.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"250.577\" y=\"382.615\" text-anchor=\"middle\">B</text><circle cx=\"257.500\" cy=\"60.000\" r=\"2.6\"/><text x=\"250.577\" y=\"49.385\" text-anchor=\"middle\">C</text><circle cx=\"364.009\" cy=\"315.621\" r=\"2.6\"/><text x=\"370.932\" y=\"338.237\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.2FCCDB":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Углы ромба по диагонали и расстоянию до стороны\"><title>Углы ромба по диагонали и расстоянию до стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 210.000 L320.000 65.662\"/><path d=\"M320.000 65.662 L70.000 210.000\"/><path d=\"M70.000 210.000 L320.000 354.338\"/><path d=\"M320.000 354.338 L570.000 210.000\"/><path d=\"M570.000 210.000 L70.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 65.662 L320.000 354.338\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L382.500 101.747\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M377.500 110.407 l-8.660 -5.000 l5.000 -8.660\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"588.000\" y=\"216.000\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"65.662\" r=\"2.6\"/><text x=\"320.000\" y=\"53.662\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"52.000\" y=\"216.000\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"354.338\" r=\"2.6\"/><text x=\"320.000\" y=\"378.338\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"382.500\" cy=\"101.747\" r=\"2.6\"/><text x=\"391.500\" y=\"92.158\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.A230D2":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота прямоугольного треугольника\"><title>Высота прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M432.500 360.000 L207.500 360.000\"/><path d=\"M207.500 360.000 L207.500 60.000\"/><path d=\"M207.500 60.000 L432.500 360.000\"/><path d=\"M207.500 360.000 L351.500 252.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M217.500 360.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M343.500 258.000 l-6.000 -8.000 l8.000 -6.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"432.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"443.300\" y=\"380.400\" text-anchor=\"middle\">A</text><circle cx=\"207.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"196.700\" y=\"380.400\" text-anchor=\"middle\">B</text><circle cx=\"207.500\" cy=\"60.000\" r=\"2.6\"/><text x=\"196.700\" y=\"51.600\" text-anchor=\"middle\">C</text><circle cx=\"351.500\" cy=\"252.000\" r=\"2.6\"/><text x=\"362.300\" y=\"272.400\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.9B86D4":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на высоте прямоугольного треугольника\"><title>Окружность на высоте прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"223.704\" cy=\"248.889\" r=\"111.111\" opacity=\".65\"/><path d=\"M527.407 337.778 L157.037 337.778\"/><path d=\"M157.037 337.778 L157.037 60.000\"/><path d=\"M527.407 337.778 L157.037 60.000\"/><path d=\"M290.370 337.778 L157.037 160.000\"/><path d=\"M157.037 337.778 L290.370 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L290.370 337.778\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L157.037 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M167.037 337.778 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M284.370 168.000 l-8.000 -6.000 l6.000 -8.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"527.407\" cy=\"337.778\" r=\"2.6\"/><text x=\"542.733\" y=\"353.219\" text-anchor=\"middle\">A</text><circle cx=\"157.037\" cy=\"337.778\" r=\"2.6\"/><text x=\"142.872\" y=\"354.884\" text-anchor=\"middle\">B</text><circle cx=\"157.037\" cy=\"60.000\" r=\"2.6\"/><text x=\"143.793\" y=\"53.810\" text-anchor=\"middle\">C</text><circle cx=\"290.370\" cy=\"160.000\" r=\"2.6\"/><text x=\"281.194\" y=\"150.515\" text-anchor=\"middle\">H</text><circle cx=\"223.704\" cy=\"248.889\" r=\"2.6\"/><text x=\"207.013\" y=\"261.629\" text-anchor=\"middle\">O</text><circle cx=\"290.370\" cy=\"337.778\" r=\"2.6\"/><text x=\"286.304\" y=\"361.313\" text-anchor=\"middle\">P</text><circle cx=\"157.037\" cy=\"160.000\" r=\"2.6\"/><text x=\"139.829\" y=\"160.720\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.3D72D5":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сечение трапеции параллельно основаниям\"><title>Сечение трапеции параллельно основаниям</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 335.000 L170.000 85.000\"/><path d=\"M170.000 85.000 L336.667 85.000\"/><path d=\"M336.667 85.000 L570.000 335.000\"/><path d=\"M570.000 335.000 L70.000 335.000\"/><path d=\"M107.500 241.250 L482.500 241.250\"/><path d=\"M336.667 85.000 L236.667 335.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"53.900\" y=\"349.050\" text-anchor=\"middle\">A</text><circle cx=\"170.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"156.172\" y=\"79.477\" text-anchor=\"middle\">B</text><circle cx=\"336.667\" cy=\"85.000\" r=\"2.6\"/><text x=\"339.046\" y=\"73.158\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"586.100\" y=\"349.050\" text-anchor=\"middle\">D</text><circle cx=\"107.500\" cy=\"241.250\" r=\"2.6\"/><text x=\"89.692\" y=\"249.869\" text-anchor=\"middle\">E</text><circle cx=\"482.500\" cy=\"241.250\" r=\"2.6\"/><text x=\"500.176\" y=\"250.649\" text-anchor=\"middle\">F</text><circle cx=\"236.667\" cy=\"335.000\" r=\"2.6\"/><text x=\"226.682\" y=\"355.977\" text-anchor=\"middle\">G</text><circle cx=\"274.167\" cy=\"241.250\" r=\"2.6\"/><text x=\"259.295\" y=\"257.390\" text-anchor=\"middle\">T</text></g></svg>","23.fipi.F5E152":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Прямая, параллельная стороне треугольника\"><title>Прямая, параллельная стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M534.286 60.000 L105.714 360.000\"/><path d=\"M105.714 360.000 L534.286 360.000\"/><path d=\"M534.286 360.000 L534.286 60.000\"/><path d=\"M391.429 160.000 L391.429 360.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"534.286\" cy=\"60.000\" r=\"2.6\"/><text x=\"549.032\" y=\"55.678\" text-anchor=\"middle\">A</text><circle cx=\"105.714\" cy=\"360.000\" r=\"2.6\"/><text x=\"90.968\" y=\"376.322\" text-anchor=\"middle\">B</text><circle cx=\"534.286\" cy=\"360.000\" r=\"2.6\"/><text x=\"549.032\" y=\"376.322\" text-anchor=\"middle\">C</text><circle cx=\"391.429\" cy=\"160.000\" r=\"2.6\"/><text x=\"406.175\" y=\"155.678\" text-anchor=\"middle\">M</text><circle cx=\"391.429\" cy=\"360.000\" r=\"2.6\"/><text x=\"399.167\" y=\"382.251\" text-anchor=\"middle\">N</text></g></svg>","23.fipi.F13255":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектриса и периметр параллелограмма\"><title>Биссектриса и периметр параллелограмма</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 235.210 L107.815 184.790\"/><path d=\"M107.815 184.790 L570.000 184.790\"/><path d=\"M570.000 184.790 L532.185 235.210\"/><path d=\"M532.185 235.210 L70.000 235.210\"/><path d=\"M70.000 235.210 L170.840 184.790\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"235.210\" r=\"2.6\"/><text x=\"52.091\" y=\"243.016\" text-anchor=\"middle\">A</text><circle cx=\"107.815\" cy=\"184.790\" r=\"2.6\"/><text x=\"89.941\" y=\"188.666\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"184.790\" r=\"2.6\"/><text x=\"587.909\" y=\"188.984\" text-anchor=\"middle\">C</text><circle cx=\"532.185\" cy=\"235.210\" r=\"2.6\"/><text x=\"550.059\" y=\"243.334\" text-anchor=\"middle\">D</text><circle cx=\"170.840\" cy=\"184.790\" r=\"2.6\"/><text x=\"153.092\" y=\"187.790\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.705153":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Боковая сторона трапеции по углам\"><title>Боковая сторона трапеции по углам</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M144.272 247.136 L70.000 172.864\"/><path d=\"M70.000 172.864 L441.358 172.864\"/><path d=\"M441.358 172.864 L570.000 247.136\"/><path d=\"M570.000 247.136 L144.272 247.136\"/><path d=\"M441.358 172.864 L441.358 247.136\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M70.000 172.864 L70.000 247.136\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M144.272 247.136 L70.000 247.136\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M441.358 237.136 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/><path d=\"M70.000 237.136 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"144.272\" cy=\"247.136\" r=\"2.6\"/><text x=\"126.661\" y=\"256.857\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"172.864\" r=\"2.6\"/><text x=\"52.195\" y=\"176.219\" text-anchor=\"middle\">B</text><circle cx=\"441.358\" cy=\"172.864\" r=\"2.6\"/><text x=\"458.570\" y=\"173.597\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"247.136\" r=\"2.6\"/><text x=\"587.805\" y=\"255.781\" text-anchor=\"middle\">D</text><circle cx=\"441.358\" cy=\"247.136\" r=\"2.6\"/><text x=\"458.570\" y=\"258.403\" text-anchor=\"middle\">H</text><circle cx=\"70.000\" cy=\"247.136\" r=\"2.6\"/><text x=\"52.195\" y=\"255.781\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.A39656":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на сторонах треугольника: подобие\"><title>Окружность на сторонах треугольника: подобие</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"352.487\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M137.513 332.513 L439.035 332.513\"/><path d=\"M439.035 332.513 L429.729 81.417\"/><path d=\"M429.729 81.417 L137.513 332.513\"/><path d=\"M265.939 332.513 L213.743 267.010\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"137.513\" cy=\"332.513\" r=\"2.6\"/><text x=\"122.568\" y=\"348.546\" text-anchor=\"middle\">A</text><circle cx=\"439.035\" cy=\"332.513\" r=\"2.6\"/><text x=\"451.579\" y=\"351.423\" text-anchor=\"middle\">B</text><circle cx=\"429.729\" cy=\"81.417\" r=\"2.6\"/><text x=\"441.413\" y=\"73.724\" text-anchor=\"middle\">C</text><circle cx=\"265.939\" cy=\"332.513\" r=\"2.6\"/><text x=\"258.672\" y=\"354.981\" text-anchor=\"middle\">K</text><circle cx=\"213.743\" cy=\"267.010\" r=\"2.6\"/><text x=\"197.882\" y=\"281.520\" text-anchor=\"middle\">P</text><circle cx=\"352.487\" cy=\"210.000\" r=\"2.6\"/><text x=\"370.487\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.CF7752":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сторона треугольника и описанная окружность\"><title>Сторона треугольника и описанная окружность</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M174.456 246.288 L470.000 210.000\"/><path d=\"M470.000 210.000 L395.000 80.096\"/><path d=\"M395.000 80.096 L174.456 246.288\"/><path d=\"M320.000 210.000 L470.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L395.000 80.096\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"174.456\" cy=\"246.288\" r=\"2.6\"/><text x=\"156.990\" y=\"256.643\" text-anchor=\"middle\">A</text><circle cx=\"470.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"488.000\" y=\"216.000\" text-anchor=\"middle\">B</text><circle cx=\"395.000\" cy=\"80.096\" r=\"2.6\"/><text x=\"404.000\" y=\"70.508\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.C96A5C":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Хорды и расстояния до центра\"><title>Хорды и расстояния до центра</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M262.308 71.538 L377.692 71.538\"/><path d=\"M181.538 267.692 L458.462 267.692\"/><path d=\"M320.000 210.000 L262.308 71.538\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L181.538 267.692\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 71.538\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 267.692\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 81.538 l-10.000 0.000 l-0.000 -10.000\" stroke-width=\"1.4\"/><path d=\"M320.000 257.692 l-10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"262.308\" cy=\"71.538\" r=\"2.6\"/><text x=\"255.385\" y=\"60.923\" text-anchor=\"middle\">A</text><circle cx=\"377.692\" cy=\"71.538\" r=\"2.6\"/><text x=\"384.615\" y=\"60.923\" text-anchor=\"middle\">B</text><circle cx=\"181.538\" cy=\"267.692\" r=\"2.6\"/><text x=\"164.923\" y=\"280.615\" text-anchor=\"middle\">C</text><circle cx=\"458.462\" cy=\"267.692\" r=\"2.6\"/><text x=\"475.077\" y=\"280.615\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"320.000\" cy=\"71.538\" r=\"2.6\"/><text x=\"320.000\" y=\"59.538\" text-anchor=\"middle\">H</text><circle cx=\"320.000\" cy=\"267.692\" r=\"2.6\"/><text x=\"320.000\" y=\"291.692\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.E6B259":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Катет по проекции на гипотенузу\"><title>Катет по проекции на гипотенузу</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 318.253 L195.000 101.747\"/><path d=\"M195.000 101.747 L570.000 318.253\"/><path d=\"M570.000 318.253 L70.000 318.253\"/><path d=\"M195.000 101.747 L195.000 318.253\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M190.000 110.407 l8.660 5.000 l5.000 -8.660\" stroke-width=\"1.4\"/><path d=\"M195.000 308.253 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"53.482\" y=\"331.406\" text-anchor=\"middle\">A</text><circle cx=\"195.000\" cy=\"101.747\" r=\"2.6\"/><text x=\"181.393\" y=\"95.963\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"586.518\" y=\"331.406\" text-anchor=\"middle\">C</text><circle cx=\"195.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"181.393\" y=\"336.037\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.6AD95A":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектрисы при боковой стороне трапеции\"><title>Биссектрисы при боковой стороне трапеции</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 183.958 L320.000 79.792\"/><path d=\"M320.000 79.792 L70.000 183.958\"/><path d=\"M70.000 183.958 L195.000 340.208\"/><path d=\"M195.000 340.208 L570.000 183.958\"/><path d=\"M570.000 183.958 L320.000 183.958\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 79.792 L320.000 183.958\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M330.000 183.958 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"183.958\" r=\"2.6\"/><text x=\"587.903\" y=\"188.093\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"79.792\" r=\"2.6\"/><text x=\"320.000\" y=\"67.792\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"183.958\" r=\"2.6\"/><text x=\"52.097\" y=\"188.093\" text-anchor=\"middle\">C</text><circle cx=\"195.000\" cy=\"340.208\" r=\"2.6\"/><text x=\"182.534\" y=\"359.193\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"183.958\" r=\"2.6\"/><text x=\"320.000\" y=\"171.958\" text-anchor=\"middle\">F</text></g></svg>","23.fipi.DBFCAE":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на высоте прямоугольного треугольника\"><title>Окружность на высоте прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"223.704\" cy=\"248.889\" r=\"111.111\" opacity=\".65\"/><path d=\"M527.407 337.778 L157.037 337.778\"/><path d=\"M157.037 337.778 L157.037 60.000\"/><path d=\"M527.407 337.778 L157.037 60.000\"/><path d=\"M290.370 337.778 L157.037 160.000\"/><path d=\"M157.037 337.778 L290.370 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L290.370 337.778\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L157.037 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M167.037 337.778 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M284.370 168.000 l-8.000 -6.000 l6.000 -8.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"527.407\" cy=\"337.778\" r=\"2.6\"/><text x=\"542.733\" y=\"353.219\" text-anchor=\"middle\">A</text><circle cx=\"157.037\" cy=\"337.778\" r=\"2.6\"/><text x=\"142.872\" y=\"354.884\" text-anchor=\"middle\">B</text><circle cx=\"157.037\" cy=\"60.000\" r=\"2.6\"/><text x=\"143.793\" y=\"53.810\" text-anchor=\"middle\">C</text><circle cx=\"290.370\" cy=\"160.000\" r=\"2.6\"/><text x=\"281.194\" y=\"150.515\" text-anchor=\"middle\">H</text><circle cx=\"223.704\" cy=\"248.889\" r=\"2.6\"/><text x=\"207.013\" y=\"261.629\" text-anchor=\"middle\">O</text><circle cx=\"290.370\" cy=\"337.778\" r=\"2.6\"/><text x=\"286.304\" y=\"361.313\" text-anchor=\"middle\">P</text><circle cx=\"157.037\" cy=\"160.000\" r=\"2.6\"/><text x=\"139.829\" y=\"160.720\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.6172A7":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота прямоугольного треугольника\"><title>Высота прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M432.500 360.000 L207.500 360.000\"/><path d=\"M207.500 360.000 L207.500 60.000\"/><path d=\"M207.500 60.000 L432.500 360.000\"/><path d=\"M207.500 360.000 L351.500 252.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M217.500 360.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M343.500 258.000 l-6.000 -8.000 l8.000 -6.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"432.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"443.300\" y=\"380.400\" text-anchor=\"middle\">A</text><circle cx=\"207.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"196.700\" y=\"380.400\" text-anchor=\"middle\">B</text><circle cx=\"207.500\" cy=\"60.000\" r=\"2.6\"/><text x=\"196.700\" y=\"51.600\" text-anchor=\"middle\">C</text><circle cx=\"351.500\" cy=\"252.000\" r=\"2.6\"/><text x=\"362.300\" y=\"272.400\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.0A90C5":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Касательная и центр окружности на стороне треугольника\"><title>Касательная и центр окружности на стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M240.000 360.000 L320.000 360.000\"/><path d=\"M320.000 360.000 L390.588 77.647\"/><path d=\"M390.588 77.647 L240.000 360.000\"/><path d=\"M320.000 210.000 L320.000 360.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M310.000 360.000 l0.000 -10.000 l10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"240.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"231.529\" y=\"381.882\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"320.000\" y=\"384.000\" text-anchor=\"middle\">B</text><circle cx=\"390.588\" cy=\"77.647\" r=\"2.6\"/><text x=\"399.059\" y=\"67.765\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.0A27C6":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Хорды и расстояния до центра\"><title>Хорды и расстояния до центра</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M278.000 66.000 L362.000 66.000\"/><path d=\"M176.000 252.000 L464.000 252.000\"/><path d=\"M320.000 210.000 L278.000 66.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L176.000 252.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 66.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 252.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 76.000 l-10.000 0.000 l-0.000 -10.000\" stroke-width=\"1.4\"/><path d=\"M320.000 242.000 l-10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"278.000\" cy=\"66.000\" r=\"2.6\"/><text x=\"272.960\" y=\"54.720\" text-anchor=\"middle\">A</text><circle cx=\"362.000\" cy=\"66.000\" r=\"2.6\"/><text x=\"367.040\" y=\"54.720\" text-anchor=\"middle\">B</text><circle cx=\"176.000\" cy=\"252.000\" r=\"2.6\"/><text x=\"158.720\" y=\"263.040\" text-anchor=\"middle\">C</text><circle cx=\"464.000\" cy=\"252.000\" r=\"2.6\"/><text x=\"481.280\" y=\"263.040\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"320.000\" cy=\"66.000\" r=\"2.6\"/><text x=\"320.000\" y=\"54.000\" text-anchor=\"middle\">H</text><circle cx=\"320.000\" cy=\"252.000\" r=\"2.6\"/><text x=\"320.000\" y=\"276.000\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.740FCC":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Прямая, параллельная стороне треугольника\"><title>Прямая, параллельная стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M401.818 60.000 L238.182 360.000\"/><path d=\"M238.182 360.000 L401.818 360.000\"/><path d=\"M401.818 360.000 L401.818 60.000\"/><path d=\"M279.091 285.000 L279.091 360.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"401.818\" cy=\"60.000\" r=\"2.6\"/><text x=\"410.438\" y=\"50.198\" text-anchor=\"middle\">A</text><circle cx=\"238.182\" cy=\"360.000\" r=\"2.6\"/><text x=\"229.562\" y=\"381.802\" text-anchor=\"middle\">B</text><circle cx=\"401.818\" cy=\"360.000\" r=\"2.6\"/><text x=\"410.438\" y=\"381.802\" text-anchor=\"middle\">C</text><circle cx=\"279.091\" cy=\"285.000\" r=\"2.6\"/><text x=\"270.472\" y=\"306.802\" text-anchor=\"middle\">M</text><circle cx=\"279.091\" cy=\"360.000\" r=\"2.6\"/><text x=\"274.355\" y=\"383.366\" text-anchor=\"middle\">N</text></g></svg>","23.fipi.141DCA":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Хорды и расстояния до центра\"><title>Хорды и расстояния до центра</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M230.000 90.000 L410.000 90.000\"/><path d=\"M200.000 300.000 L440.000 300.000\"/><path d=\"M320.000 210.000 L230.000 90.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L200.000 300.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 90.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 300.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 100.000 l-10.000 0.000 l-0.000 -10.000\" stroke-width=\"1.4\"/><path d=\"M320.000 290.000 l-10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"230.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"219.200\" y=\"81.600\" text-anchor=\"middle\">A</text><circle cx=\"410.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"420.800\" y=\"81.600\" text-anchor=\"middle\">B</text><circle cx=\"200.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"185.600\" y=\"316.800\" text-anchor=\"middle\">C</text><circle cx=\"440.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"454.400\" y=\"316.800\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"320.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"320.000\" y=\"78.000\" text-anchor=\"middle\">H</text><circle cx=\"320.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"320.000\" y=\"324.000\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.118EC8":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Касательная и центр окружности на стороне треугольника\"><title>Касательная и центр окружности на стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M207.500 360.000 L320.000 360.000\"/><path d=\"M320.000 360.000 L410.000 90.000\"/><path d=\"M410.000 90.000 L207.500 360.000\"/><path d=\"M320.000 210.000 L320.000 360.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M310.000 360.000 l0.000 -10.000 l10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"207.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"196.700\" y=\"380.400\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"320.000\" y=\"384.000\" text-anchor=\"middle\">B</text><circle cx=\"410.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"420.800\" y=\"81.600\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.2924CE":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота прямоугольного треугольника\"><title>Высота прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M363.750 360.000 L276.250 360.000\"/><path d=\"M276.250 360.000 L276.250 60.000\"/><path d=\"M276.250 60.000 L363.750 360.000\"/><path d=\"M276.250 360.000 L356.890 336.480\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M286.250 360.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M347.290 339.280 l-2.800 -9.600 l9.600 -2.800\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"363.750\" cy=\"360.000\" r=\"2.6\"/><text x=\"368.790\" y=\"383.280\" text-anchor=\"middle\">A</text><circle cx=\"276.250\" cy=\"360.000\" r=\"2.6\"/><text x=\"271.210\" y=\"383.280\" text-anchor=\"middle\">B</text><circle cx=\"276.250\" cy=\"60.000\" r=\"2.6\"/><text x=\"271.210\" y=\"48.720\" text-anchor=\"middle\">C</text><circle cx=\"356.890\" cy=\"336.480\" r=\"2.6\"/><text x=\"361.930\" y=\"359.760\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.2038C3":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Катет по проекции на гипотенузу\"><title>Катет по проекции на гипотенузу</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 318.253 L195.000 101.747\"/><path d=\"M195.000 101.747 L570.000 318.253\"/><path d=\"M570.000 318.253 L70.000 318.253\"/><path d=\"M195.000 101.747 L195.000 318.253\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M190.000 110.407 l8.660 5.000 l5.000 -8.660\" stroke-width=\"1.4\"/><path d=\"M195.000 308.253 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"53.482\" y=\"331.406\" text-anchor=\"middle\">A</text><circle cx=\"195.000\" cy=\"101.747\" r=\"2.6\"/><text x=\"181.393\" y=\"95.963\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"586.518\" y=\"331.406\" text-anchor=\"middle\">C</text><circle cx=\"195.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"181.393\" y=\"336.037\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.D9E6CA":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Углы ромба по диагонали и расстоянию до стороны\"><title>Углы ромба по диагонали и расстоянию до стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 210.000 L320.000 65.662\"/><path d=\"M320.000 65.662 L70.000 210.000\"/><path d=\"M70.000 210.000 L320.000 354.338\"/><path d=\"M320.000 354.338 L570.000 210.000\"/><path d=\"M570.000 210.000 L70.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 65.662 L320.000 354.338\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L382.500 101.747\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M377.500 110.407 l-8.660 -5.000 l5.000 -8.660\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"588.000\" y=\"216.000\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"65.662\" r=\"2.6\"/><text x=\"320.000\" y=\"53.662\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"52.000\" y=\"216.000\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"354.338\" r=\"2.6\"/><text x=\"320.000\" y=\"378.338\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"382.500\" cy=\"101.747\" r=\"2.6\"/><text x=\"391.500\" y=\"92.158\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.53FFC0":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Катет по проекции на гипотенузу\"><title>Катет по проекции на гипотенузу</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 318.253 L195.000 101.747\"/><path d=\"M195.000 101.747 L570.000 318.253\"/><path d=\"M570.000 318.253 L70.000 318.253\"/><path d=\"M195.000 101.747 L195.000 318.253\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M190.000 110.407 l8.660 5.000 l5.000 -8.660\" stroke-width=\"1.4\"/><path d=\"M195.000 308.253 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"53.482\" y=\"331.406\" text-anchor=\"middle\">A</text><circle cx=\"195.000\" cy=\"101.747\" r=\"2.6\"/><text x=\"181.393\" y=\"95.963\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"586.518\" y=\"331.406\" text-anchor=\"middle\">C</text><circle cx=\"195.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"181.393\" y=\"336.037\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.5D0CC5":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сечение трапеции параллельно основаниям\"><title>Сечение трапеции параллельно основаниям</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 335.000 L170.000 85.000\"/><path d=\"M170.000 85.000 L442.727 85.000\"/><path d=\"M442.727 85.000 L570.000 335.000\"/><path d=\"M570.000 335.000 L70.000 335.000\"/><path d=\"M103.333 251.667 L527.576 251.667\"/><path d=\"M442.727 85.000 L342.727 335.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"53.900\" y=\"349.050\" text-anchor=\"middle\">A</text><circle cx=\"170.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"156.172\" y=\"79.477\" text-anchor=\"middle\">B</text><circle cx=\"442.727\" cy=\"85.000\" r=\"2.6\"/><text x=\"455.338\" y=\"78.156\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"586.100\" y=\"349.050\" text-anchor=\"middle\">D</text><circle cx=\"103.333\" cy=\"251.667\" r=\"2.6\"/><text x=\"85.657\" y=\"261.066\" text-anchor=\"middle\">E</text><circle cx=\"527.576\" cy=\"251.667\" r=\"2.6\"/><text x=\"545.224\" y=\"261.209\" text-anchor=\"middle\">F</text><circle cx=\"342.727\" cy=\"335.000\" r=\"2.6\"/><text x=\"345.947\" y=\"358.710\" text-anchor=\"middle\">G</text><circle cx=\"376.061\" cy=\"251.667\" r=\"2.6\"/><text x=\"390.507\" y=\"268.404\" text-anchor=\"middle\">T</text></g></svg>","23.fipi.AD1CCC":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на сторонах треугольника: подобие\"><title>Окружность на сторонах треугольника: подобие</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"361.142\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M128.858 323.730 L458.946 323.730\"/><path d=\"M458.946 323.730 L467.096 103.822\"/><path d=\"M467.096 103.822 L128.858 323.730\"/><path d=\"M263.338 323.730 L221.105 263.755\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"128.858\" cy=\"323.730\" r=\"2.6\"/><text x=\"113.389\" y=\"338.934\" text-anchor=\"middle\">A</text><circle cx=\"458.946\" cy=\"323.730\" r=\"2.6\"/><text x=\"472.875\" y=\"341.131\" text-anchor=\"middle\">B</text><circle cx=\"467.096\" cy=\"103.822\" r=\"2.6\"/><text x=\"481.691\" y=\"99.287\" text-anchor=\"middle\">C</text><circle cx=\"263.338\" cy=\"323.730\" r=\"2.6\"/><text x=\"255.311\" y=\"345.841\" text-anchor=\"middle\">K</text><circle cx=\"221.105\" cy=\"263.755\" r=\"2.6\"/><text x=\"205.290\" y=\"278.351\" text-anchor=\"middle\">P</text><circle cx=\"361.142\" cy=\"210.000\" r=\"2.6\"/><text x=\"379.142\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.C2A1CF":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сечение трапеции параллельно основаниям\"><title>Сечение трапеции параллельно основаниям</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 335.000 L170.000 85.000\"/><path d=\"M170.000 85.000 L470.000 85.000\"/><path d=\"M470.000 85.000 L570.000 335.000\"/><path d=\"M570.000 335.000 L70.000 335.000\"/><path d=\"M98.571 263.571 L541.429 263.571\"/><path d=\"M470.000 85.000 L370.000 335.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"53.900\" y=\"349.050\" text-anchor=\"middle\">A</text><circle cx=\"170.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"156.172\" y=\"79.477\" text-anchor=\"middle\">B</text><circle cx=\"470.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"483.828\" y=\"79.477\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"586.100\" y=\"349.050\" text-anchor=\"middle\">D</text><circle cx=\"98.571\" cy=\"263.571\" r=\"2.6\"/><text x=\"81.076\" y=\"273.804\" text-anchor=\"middle\">E</text><circle cx=\"541.429\" cy=\"263.571\" r=\"2.6\"/><text x=\"558.924\" y=\"273.804\" text-anchor=\"middle\">F</text><circle cx=\"370.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"376.685\" y=\"357.713\" text-anchor=\"middle\">G</text><circle cx=\"398.571\" cy=\"263.571\" r=\"2.6\"/><text x=\"413.444\" y=\"279.711\" text-anchor=\"middle\">T</text></g></svg>","23.fipi.CCD3C9":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Хорды и расстояния до центра\"><title>Хорды и расстояния до центра</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M230.000 90.000 L410.000 90.000\"/><path d=\"M200.000 300.000 L440.000 300.000\"/><path d=\"M320.000 210.000 L230.000 90.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L200.000 300.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 90.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 300.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 100.000 l-10.000 0.000 l-0.000 -10.000\" stroke-width=\"1.4\"/><path d=\"M320.000 290.000 l-10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"230.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"219.200\" y=\"81.600\" text-anchor=\"middle\">A</text><circle cx=\"410.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"420.800\" y=\"81.600\" text-anchor=\"middle\">B</text><circle cx=\"200.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"185.600\" y=\"316.800\" text-anchor=\"middle\">C</text><circle cx=\"440.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"454.400\" y=\"316.800\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"320.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"320.000\" y=\"78.000\" text-anchor=\"middle\">H</text><circle cx=\"320.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"320.000\" y=\"324.000\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.9599CF":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектрисы при боковой стороне трапеции\"><title>Биссектрисы при боковой стороне трапеции</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M480.000 180.000 L320.000 60.000\"/><path d=\"M320.000 60.000 L160.000 180.000\"/><path d=\"M160.000 180.000 L240.000 360.000\"/><path d=\"M240.000 360.000 L480.000 180.000\"/><path d=\"M480.000 180.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 60.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M330.000 180.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"480.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"497.692\" y=\"182.683\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"60.000\" r=\"2.6\"/><text x=\"320.000\" y=\"48.000\" text-anchor=\"middle\">B</text><circle cx=\"160.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"142.308\" y=\"182.683\" text-anchor=\"middle\">C</text><circle cx=\"240.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"231.529\" y=\"381.882\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"320.000\" y=\"168.000\" text-anchor=\"middle\">F</text></g></svg>","23.fipi.9A0CCB":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Прямая, параллельная стороне треугольника\"><title>Прямая, параллельная стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 96.364 L70.000 323.636\"/><path d=\"M70.000 323.636 L570.000 323.636\"/><path d=\"M570.000 323.636 L570.000 96.364\"/><path d=\"M370.000 187.273 L370.000 323.636\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"96.364\" r=\"2.6\"/><text x=\"586.387\" y=\"94.915\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"323.636\" r=\"2.6\"/><text x=\"53.613\" y=\"337.085\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"323.636\" r=\"2.6\"/><text x=\"586.387\" y=\"337.085\" text-anchor=\"middle\">C</text><circle cx=\"370.000\" cy=\"187.273\" r=\"2.6\"/><text x=\"386.387\" y=\"185.824\" text-anchor=\"middle\">M</text><circle cx=\"370.000\" cy=\"323.636\" r=\"2.6\"/><text x=\"377.249\" y=\"346.112\" text-anchor=\"middle\">N</text></g></svg>","23.fipi.9A2CC6":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на сторонах треугольника: подобие\"><title>Окружность на сторонах треугольника: подобие</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"366.778\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M123.222 316.517 L472.391 316.517\"/><path d=\"M472.391 316.517 L489.155 123.260\"/><path d=\"M489.155 123.260 L123.222 316.517\"/><path d=\"M261.165 316.517 L226.141 262.163\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"123.222\" cy=\"316.517\" r=\"2.6\"/><text x=\"107.392\" y=\"331.086\" text-anchor=\"middle\">A</text><circle cx=\"472.391\" cy=\"316.517\" r=\"2.6\"/><text x=\"487.145\" y=\"332.829\" text-anchor=\"middle\">B</text><circle cx=\"489.155\" cy=\"123.260\" r=\"2.6\"/><text x=\"505.172\" y=\"121.046\" text-anchor=\"middle\">C</text><circle cx=\"261.165\" cy=\"316.517\" r=\"2.6\"/><text x=\"252.462\" y=\"338.273\" text-anchor=\"middle\">K</text><circle cx=\"226.141\" cy=\"262.163\" r=\"2.6\"/><text x=\"210.407\" y=\"276.908\" text-anchor=\"middle\">P</text><circle cx=\"366.778\" cy=\"210.000\" r=\"2.6\"/><text x=\"384.778\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.E847C5":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на сторонах треугольника: подобие\"><title>Окружность на сторонах треугольника: подобие</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"374.988\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M115.012 236.976 L522.543 236.976\"/><path d=\"M522.543 236.976 L403.821 62.797\"/><path d=\"M403.821 62.797 L115.012 236.976\"/><path d=\"M227.434 236.976 L231.338 166.821\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"115.012\" cy=\"236.976\" r=\"2.6\"/><text x=\"97.166\" y=\"245.325\" text-anchor=\"middle\">A</text><circle cx=\"522.543\" cy=\"236.976\" r=\"2.6\"/><text x=\"540.385\" y=\"245.353\" text-anchor=\"middle\">B</text><circle cx=\"403.821\" cy=\"62.797\" r=\"2.6\"/><text x=\"412.728\" y=\"53.155\" text-anchor=\"middle\">C</text><circle cx=\"227.434\" cy=\"236.976\" r=\"2.6\"/><text x=\"210.153\" y=\"248.012\" text-anchor=\"middle\">K</text><circle cx=\"231.338\" cy=\"166.821\" r=\"2.6\"/><text x=\"215.155\" y=\"164.940\" text-anchor=\"middle\">P</text><circle cx=\"374.988\" cy=\"210.000\" r=\"2.6\"/><text x=\"392.988\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.EFA5CC":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Касательная и центр окружности на стороне треугольника\"><title>Касательная и центр окружности на стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"457.097\" cy=\"210.000\" r=\"112.903\" opacity=\".65\"/><path d=\"M70.000 322.903 L457.097 322.903\"/><path d=\"M457.097 322.903 L565.484 178.387\"/><path d=\"M565.484 178.387 L70.000 322.903\"/><path d=\"M457.097 210.000 L457.097 322.903\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M447.097 322.903 l0.000 -10.000 l10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"322.903\" r=\"2.6\"/><text x=\"53.595\" y=\"336.312\" text-anchor=\"middle\">A</text><circle cx=\"457.097\" cy=\"322.903\" r=\"2.6\"/><text x=\"470.992\" y=\"340.346\" text-anchor=\"middle\">B</text><circle cx=\"565.484\" cy=\"178.387\" r=\"2.6\"/><text x=\"583.336\" y=\"182.088\" text-anchor=\"middle\">C</text><circle cx=\"457.097\" cy=\"210.000\" r=\"2.6\"/><text x=\"475.097\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.3BDDCB":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на сторонах треугольника: подобие\"><title>Окружность на сторонах треугольника: подобие</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"371.453\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M118.547 246.012 L517.066 246.012\"/><path d=\"M517.066 246.012 L381.475 60.335\"/><path d=\"M381.475 60.335 L118.547 246.012\"/><path d=\"M225.840 246.012 L227.057 169.384\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"118.547\" cy=\"246.012\" r=\"2.6\"/><text x=\"100.828\" y=\"255.180\" text-anchor=\"middle\">A</text><circle cx=\"517.066\" cy=\"246.012\" r=\"2.6\"/><text x=\"534.773\" y=\"255.248\" text-anchor=\"middle\">B</text><circle cx=\"381.475\" cy=\"60.335\" r=\"2.6\"/><text x=\"388.314\" y=\"49.685\" text-anchor=\"middle\">C</text><circle cx=\"225.840\" cy=\"246.012\" r=\"2.6\"/><text x=\"209.028\" y=\"258.442\" text-anchor=\"middle\">K</text><circle cx=\"227.057\" cy=\"169.384\" r=\"2.6\"/><text x=\"210.563\" y=\"168.176\" text-anchor=\"middle\">P</text><circle cx=\"371.453\" cy=\"210.000\" r=\"2.6\"/><text x=\"389.453\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.F3229F":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Боковая сторона трапеции по углам\"><title>Боковая сторона трапеции по углам</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M135.522 266.744 L70.000 153.256\"/><path d=\"M70.000 153.256 L456.513 153.256\"/><path d=\"M456.513 153.256 L570.000 266.744\"/><path d=\"M570.000 266.744 L135.522 266.744\"/><path d=\"M456.513 153.256 L456.513 266.744\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M70.000 153.256 L70.000 266.744\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M135.522 266.744 L70.000 266.744\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M456.513 256.744 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/><path d=\"M70.000 256.744 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"135.522\" cy=\"266.744\" r=\"2.6\"/><text x=\"118.317\" y=\"278.036\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"153.256\" r=\"2.6\"/><text x=\"52.446\" y=\"155.272\" text-anchor=\"middle\">B</text><circle cx=\"456.513\" cy=\"153.256\" r=\"2.6\"/><text x=\"473.134\" y=\"152.347\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"266.744\" r=\"2.6\"/><text x=\"587.554\" y=\"276.728\" text-anchor=\"middle\">D</text><circle cx=\"456.513\" cy=\"266.744\" r=\"2.6\"/><text x=\"473.134\" y=\"279.653\" text-anchor=\"middle\">H</text><circle cx=\"70.000\" cy=\"266.744\" r=\"2.6\"/><text x=\"52.446\" y=\"276.728\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.F50997":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Катет по проекции на гипотенузу\"><title>Катет по проекции на гипотенузу</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 288.567 L125.556 131.433\"/><path d=\"M125.556 131.433 L570.000 288.567\"/><path d=\"M570.000 288.567 L70.000 288.567\"/><path d=\"M125.556 131.433 L125.556 288.567\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M122.222 140.861 l9.428 3.333 l3.333 -9.428\" stroke-width=\"1.4\"/><path d=\"M125.556 278.567 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"288.567\" r=\"2.6\"/><text x=\"52.828\" y=\"299.964\" text-anchor=\"middle\">A</text><circle cx=\"125.556\" cy=\"131.433\" r=\"2.6\"/><text x=\"108.866\" y=\"130.689\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"288.567\" r=\"2.6\"/><text x=\"587.172\" y=\"299.964\" text-anchor=\"middle\">C</text><circle cx=\"125.556\" cy=\"288.567\" r=\"2.6\"/><text x=\"108.866\" y=\"301.311\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.FC969E":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на высоте прямоугольного треугольника\"><title>Окружность на высоте прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"223.704\" cy=\"248.889\" r=\"111.111\" opacity=\".65\"/><path d=\"M527.407 337.778 L157.037 337.778\"/><path d=\"M157.037 337.778 L157.037 60.000\"/><path d=\"M527.407 337.778 L157.037 60.000\"/><path d=\"M290.370 337.778 L157.037 160.000\"/><path d=\"M157.037 337.778 L290.370 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L290.370 337.778\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L157.037 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M167.037 337.778 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M284.370 168.000 l-8.000 -6.000 l6.000 -8.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"527.407\" cy=\"337.778\" r=\"2.6\"/><text x=\"542.733\" y=\"353.219\" text-anchor=\"middle\">A</text><circle cx=\"157.037\" cy=\"337.778\" r=\"2.6\"/><text x=\"142.872\" y=\"354.884\" text-anchor=\"middle\">B</text><circle cx=\"157.037\" cy=\"60.000\" r=\"2.6\"/><text x=\"143.793\" y=\"53.810\" text-anchor=\"middle\">C</text><circle cx=\"290.370\" cy=\"160.000\" r=\"2.6\"/><text x=\"281.194\" y=\"150.515\" text-anchor=\"middle\">H</text><circle cx=\"223.704\" cy=\"248.889\" r=\"2.6\"/><text x=\"207.013\" y=\"261.629\" text-anchor=\"middle\">O</text><circle cx=\"290.370\" cy=\"337.778\" r=\"2.6\"/><text x=\"286.304\" y=\"361.313\" text-anchor=\"middle\">P</text><circle cx=\"157.037\" cy=\"160.000\" r=\"2.6\"/><text x=\"139.829\" y=\"160.720\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.099B90":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Боковая сторона трапеции по углам\"><title>Боковая сторона трапеции по углам</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M225.747 254.960 L70.000 165.040\"/><path d=\"M70.000 165.040 L480.080 165.040\"/><path d=\"M480.080 165.040 L570.000 254.960\"/><path d=\"M570.000 254.960 L225.747 254.960\"/><path d=\"M480.080 165.040 L480.080 254.960\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M70.000 165.040 L70.000 254.960\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M225.747 254.960 L70.000 254.960\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M480.080 244.960 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/><path d=\"M70.000 244.960 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"225.747\" cy=\"254.960\" r=\"2.6\"/><text x=\"209.500\" y=\"268.710\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"165.040\" r=\"2.6\"/><text x=\"52.284\" y=\"167.854\" text-anchor=\"middle\">B</text><circle cx=\"480.080\" cy=\"165.040\" r=\"2.6\"/><text x=\"497.409\" y=\"166.173\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"254.960\" r=\"2.6\"/><text x=\"587.716\" y=\"264.146\" text-anchor=\"middle\">D</text><circle cx=\"480.080\" cy=\"254.960\" r=\"2.6\"/><text x=\"497.409\" y=\"265.827\" text-anchor=\"middle\">H</text><circle cx=\"70.000\" cy=\"254.960\" r=\"2.6\"/><text x=\"52.284\" y=\"264.146\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.7ADF99":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектриса и периметр параллелограмма\"><title>Биссектриса и периметр параллелограмма</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 268.511 L157.766 151.489\"/><path d=\"M157.766 151.489 L570.000 151.489\"/><path d=\"M570.000 151.489 L482.234 268.511\"/><path d=\"M482.234 268.511 L70.000 268.511\"/><path d=\"M70.000 268.511 L304.043 151.489\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"268.511\" r=\"2.6\"/><text x=\"52.474\" y=\"278.613\" text-anchor=\"middle\">A</text><circle cx=\"157.766\" cy=\"151.489\" r=\"2.6\"/><text x=\"140.834\" y=\"151.383\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"151.489\" r=\"2.6\"/><text x=\"587.526\" y=\"153.387\" text-anchor=\"middle\">C</text><circle cx=\"482.234\" cy=\"268.511\" r=\"2.6\"/><text x=\"499.166\" y=\"280.617\" text-anchor=\"middle\">D</text><circle cx=\"304.043\" cy=\"151.489\" r=\"2.6\"/><text x=\"299.306\" y=\"140.124\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.B53A99":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сечение трапеции параллельно основаниям\"><title>Сечение трапеции параллельно основаниям</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 335.000 L170.000 85.000\"/><path d=\"M170.000 85.000 L420.000 85.000\"/><path d=\"M420.000 85.000 L570.000 335.000\"/><path d=\"M570.000 335.000 L70.000 335.000\"/><path d=\"M92.222 279.444 L536.667 279.444\"/><path d=\"M420.000 85.000 L320.000 335.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"53.900\" y=\"349.050\" text-anchor=\"middle\">A</text><circle cx=\"170.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"156.172\" y=\"79.477\" text-anchor=\"middle\">B</text><circle cx=\"420.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"431.245\" y=\"76.944\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"586.100\" y=\"349.050\" text-anchor=\"middle\">D</text><circle cx=\"92.222\" cy=\"279.444\" r=\"2.6\"/><text x=\"75.005\" y=\"290.694\" text-anchor=\"middle\">E</text><circle cx=\"536.667\" cy=\"279.444\" r=\"2.6\"/><text x=\"553.808\" y=\"290.938\" text-anchor=\"middle\">F</text><circle cx=\"320.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"320.000\" y=\"359.000\" text-anchor=\"middle\">G</text><circle cx=\"342.222\" cy=\"279.444\" r=\"2.6\"/><text x=\"347.708\" y=\"302.588\" text-anchor=\"middle\">T</text></g></svg>","23.fipi.214395":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Пересечение отрезков между параллельными прямыми\"><title>Пересечение отрезков между параллельными прямыми</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M475.983 334.134 L570.000 334.134\"/><path d=\"M70.000 85.866 L540.085 85.866\"/><path d=\"M475.983 334.134 L540.085 85.866\"/><path d=\"M570.000 334.134 L70.000 85.866\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"475.983\" cy=\"334.134\" r=\"2.6\"/><text x=\"490.067\" y=\"351.343\" text-anchor=\"middle\">A</text><circle cx=\"570.000\" cy=\"334.134\" r=\"2.6\"/><text x=\"586.122\" y=\"348.139\" text-anchor=\"middle\">B</text><circle cx=\"540.085\" cy=\"85.866\" r=\"2.6\"/><text x=\"555.764\" y=\"83.023\" text-anchor=\"middle\">C</text><circle cx=\"70.000\" cy=\"85.866\" r=\"2.6\"/><text x=\"53.878\" y=\"83.861\" text-anchor=\"middle\">D</text><circle cx=\"486.667\" cy=\"292.756\" r=\"2.6\"/><text x=\"502.789\" y=\"306.761\" text-anchor=\"middle\">M</text></g></svg>","23.fipi.DD7C92":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектрисы при боковой стороне трапеции\"><title>Биссектрисы при боковой стороне трапеции</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M480.000 180.000 L320.000 60.000\"/><path d=\"M320.000 60.000 L160.000 180.000\"/><path d=\"M160.000 180.000 L240.000 360.000\"/><path d=\"M240.000 360.000 L480.000 180.000\"/><path d=\"M480.000 180.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 60.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M330.000 180.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"480.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"497.692\" y=\"182.683\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"60.000\" r=\"2.6\"/><text x=\"320.000\" y=\"48.000\" text-anchor=\"middle\">B</text><circle cx=\"160.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"142.308\" y=\"182.683\" text-anchor=\"middle\">C</text><circle cx=\"240.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"231.529\" y=\"381.882\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"320.000\" y=\"168.000\" text-anchor=\"middle\">F</text></g></svg>","23.fipi.DC2396":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сторона треугольника и описанная окружность\"><title>Сторона треугольника и описанная окружность</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M170.822 225.679 L470.000 210.000\"/><path d=\"M470.000 210.000 L395.000 80.096\"/><path d=\"M395.000 80.096 L170.822 225.679\"/><path d=\"M320.000 210.000 L470.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L395.000 80.096\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"170.822\" cy=\"225.679\" r=\"2.6\"/><text x=\"152.920\" y=\"233.561\" text-anchor=\"middle\">A</text><circle cx=\"470.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"488.000\" y=\"216.000\" text-anchor=\"middle\">B</text><circle cx=\"395.000\" cy=\"80.096\" r=\"2.6\"/><text x=\"404.000\" y=\"70.508\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.591A99":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Прямая, параллельная стороне треугольника\"><title>Прямая, параллельная стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 143.333 L70.000 276.667\"/><path d=\"M70.000 276.667 L570.000 276.667\"/><path d=\"M570.000 276.667 L570.000 143.333\"/><path d=\"M470.000 170.000 L470.000 276.667\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"143.333\" r=\"2.6\"/><text x=\"587.392\" y=\"144.695\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"276.667\" r=\"2.6\"/><text x=\"52.608\" y=\"287.305\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"276.667\" r=\"2.6\"/><text x=\"587.392\" y=\"287.305\" text-anchor=\"middle\">C</text><circle cx=\"470.000\" cy=\"170.000\" r=\"2.6\"/><text x=\"487.392\" y=\"171.362\" text-anchor=\"middle\">M</text><circle cx=\"470.000\" cy=\"276.667\" r=\"2.6\"/><text x=\"486.449\" y=\"289.977\" text-anchor=\"middle\">N</text></g></svg>","23.fipi.ACAF91":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Пересечение отрезков между параллельными прямыми\"><title>Пересечение отрезков между параллельными прямыми</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M311.701 360.000 L367.029 360.000\"/><path d=\"M250.840 60.000 L389.160 60.000\"/><path d=\"M311.701 360.000 L389.160 60.000\"/><path d=\"M367.029 360.000 L250.840 60.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"311.701\" cy=\"360.000\" r=\"2.6\"/><text x=\"310.706\" y=\"383.973\" text-anchor=\"middle\">A</text><circle cx=\"367.029\" cy=\"360.000\" r=\"2.6\"/><text x=\"372.414\" y=\"383.176\" text-anchor=\"middle\">B</text><circle cx=\"389.160\" cy=\"60.000\" r=\"2.6\"/><text x=\"396.697\" y=\"49.654\" text-anchor=\"middle\">C</text><circle cx=\"250.840\" cy=\"60.000\" r=\"2.6\"/><text x=\"243.303\" y=\"49.654\" text-anchor=\"middle\">D</text><circle cx=\"333.832\" cy=\"274.286\" r=\"2.6\"/><text x=\"337.618\" y=\"297.883\" text-anchor=\"middle\">M</text></g></svg>","23.fipi.CC279D":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Боковая сторона трапеции по углам\"><title>Боковая сторона трапеции по углам</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M115.753 249.623 L70.000 170.377\"/><path d=\"M70.000 170.377 L432.740 170.377\"/><path d=\"M432.740 170.377 L570.000 249.623\"/><path d=\"M570.000 249.623 L115.753 249.623\"/><path d=\"M432.740 170.377 L432.740 249.623\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M70.000 170.377 L70.000 249.623\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M115.753 249.623 L70.000 249.623\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M432.740 239.623 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/><path d=\"M70.000 239.623 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"115.753\" cy=\"249.623\" r=\"2.6\"/><text x=\"98.083\" y=\"259.051\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"170.377\" r=\"2.6\"/><text x=\"52.222\" y=\"173.559\" text-anchor=\"middle\">B</text><circle cx=\"432.740\" cy=\"170.377\" r=\"2.6\"/><text x=\"449.722\" y=\"170.408\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"249.623\" r=\"2.6\"/><text x=\"587.778\" y=\"258.441\" text-anchor=\"middle\">D</text><circle cx=\"432.740\" cy=\"249.623\" r=\"2.6\"/><text x=\"449.722\" y=\"261.592\" text-anchor=\"middle\">H</text><circle cx=\"70.000\" cy=\"249.623\" r=\"2.6\"/><text x=\"52.222\" y=\"258.441\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.95FF9C":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота прямоугольного треугольника\"><title>Высота прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M382.500 360.000 L257.500 360.000\"/><path d=\"M257.500 360.000 L257.500 60.000\"/><path d=\"M257.500 60.000 L382.500 360.000\"/><path d=\"M257.500 360.000 L364.009 315.621\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M267.500 360.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M354.778 319.467 l-3.846 -9.231 l9.231 -3.846\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"382.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"389.423\" y=\"382.615\" text-anchor=\"middle\">A</text><circle cx=\"257.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"250.577\" y=\"382.615\" text-anchor=\"middle\">B</text><circle cx=\"257.500\" cy=\"60.000\" r=\"2.6\"/><text x=\"250.577\" y=\"49.385\" text-anchor=\"middle\">C</text><circle cx=\"364.009\" cy=\"315.621\" r=\"2.6\"/><text x=\"370.932\" y=\"338.237\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.92BF9C":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектрисы при боковой стороне трапеции\"><title>Биссектрисы при боковой стороне трапеции</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M480.000 180.000 L320.000 60.000\"/><path d=\"M320.000 60.000 L160.000 180.000\"/><path d=\"M160.000 180.000 L240.000 360.000\"/><path d=\"M240.000 360.000 L480.000 180.000\"/><path d=\"M480.000 180.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 60.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M330.000 180.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"480.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"497.692\" y=\"182.683\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"60.000\" r=\"2.6\"/><text x=\"320.000\" y=\"48.000\" text-anchor=\"middle\">B</text><circle cx=\"160.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"142.308\" y=\"182.683\" text-anchor=\"middle\">C</text><circle cx=\"240.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"231.529\" y=\"381.882\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"320.000\" y=\"168.000\" text-anchor=\"middle\">F</text></g></svg>","23.fipi.EBA29F":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Углы ромба по диагонали и расстоянию до стороны\"><title>Углы ромба по диагонали и расстоянию до стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 210.000 L320.000 65.662\"/><path d=\"M320.000 65.662 L70.000 210.000\"/><path d=\"M70.000 210.000 L320.000 354.338\"/><path d=\"M320.000 354.338 L570.000 210.000\"/><path d=\"M570.000 210.000 L70.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 65.662 L320.000 354.338\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L382.500 101.747\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M377.500 110.407 l-8.660 -5.000 l5.000 -8.660\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"588.000\" y=\"216.000\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"65.662\" r=\"2.6\"/><text x=\"320.000\" y=\"53.662\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"52.000\" y=\"216.000\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"354.338\" r=\"2.6\"/><text x=\"320.000\" y=\"378.338\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"382.500\" cy=\"101.747\" r=\"2.6\"/><text x=\"391.500\" y=\"92.158\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.FDCAEE":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Пересечение отрезков между параллельными прямыми\"><title>Пересечение отрезков между параллельными прямыми</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M344.385 360.000 L470.616 360.000\"/><path d=\"M169.384 60.000 L421.845 60.000\"/><path d=\"M344.385 360.000 L421.845 60.000\"/><path d=\"M470.616 360.000 L169.384 60.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"344.385\" cy=\"360.000\" r=\"2.6\"/><text x=\"347.274\" y=\"383.767\" text-anchor=\"middle\">A</text><circle cx=\"470.616\" cy=\"360.000\" r=\"2.6\"/><text x=\"483.370\" y=\"378.702\" text-anchor=\"middle\">B</text><circle cx=\"421.845\" cy=\"60.000\" r=\"2.6\"/><text x=\"431.956\" y=\"51.108\" text-anchor=\"middle\">C</text><circle cx=\"169.384\" cy=\"60.000\" r=\"2.6\"/><text x=\"156.630\" y=\"53.298\" text-anchor=\"middle\">D</text><circle cx=\"370.205\" cy=\"260.000\" r=\"2.6\"/><text x=\"382.959\" y=\"278.702\" text-anchor=\"middle\">M</text></g></svg>","23.fipi.18FAEE":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сторона треугольника и описанная окружность\"><title>Сторона треугольника и описанная окружность</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M171.460 230.876 L470.000 210.000\"/><path d=\"M470.000 210.000 L395.000 80.096\"/><path d=\"M395.000 80.096 L171.460 230.876\"/><path d=\"M320.000 210.000 L470.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L395.000 80.096\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"171.460\" cy=\"230.876\" r=\"2.6\"/><text x=\"153.635\" y=\"239.381\" text-anchor=\"middle\">A</text><circle cx=\"470.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"488.000\" y=\"216.000\" text-anchor=\"middle\">B</text><circle cx=\"395.000\" cy=\"80.096\" r=\"2.6\"/><text x=\"404.000\" y=\"70.508\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.248EE7":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектрисы при боковой стороне трапеции\"><title>Биссектрисы при боковой стороне трапеции</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M446.000 180.000 L320.000 60.000\"/><path d=\"M320.000 60.000 L194.000 180.000\"/><path d=\"M194.000 180.000 L257.000 360.000\"/><path d=\"M257.000 360.000 L446.000 180.000\"/><path d=\"M446.000 180.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 60.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M330.000 180.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"446.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"463.511\" y=\"181.831\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"60.000\" r=\"2.6\"/><text x=\"320.000\" y=\"48.000\" text-anchor=\"middle\">B</text><circle cx=\"194.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"176.489\" y=\"181.831\" text-anchor=\"middle\">C</text><circle cx=\"257.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"250.030\" y=\"382.596\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"320.000\" y=\"168.000\" text-anchor=\"middle\">F</text></g></svg>","23.fipi.D344E8":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Прямая, параллельная стороне треугольника\"><title>Прямая, параллельная стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M483.636 60.000 L156.364 360.000\"/><path d=\"M156.364 360.000 L483.636 360.000\"/><path d=\"M483.636 360.000 L483.636 60.000\"/><path d=\"M287.273 240.000 L287.273 360.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"483.636\" cy=\"60.000\" r=\"2.6\"/><text x=\"496.905\" y=\"53.837\" text-anchor=\"middle\">A</text><circle cx=\"156.364\" cy=\"360.000\" r=\"2.6\"/><text x=\"143.095\" y=\"378.163\" text-anchor=\"middle\">B</text><circle cx=\"483.636\" cy=\"360.000\" r=\"2.6\"/><text x=\"496.905\" y=\"378.163\" text-anchor=\"middle\">C</text><circle cx=\"287.273\" cy=\"240.000\" r=\"2.6\"/><text x=\"274.004\" y=\"258.163\" text-anchor=\"middle\">M</text><circle cx=\"287.273\" cy=\"360.000\" r=\"2.6\"/><text x=\"283.436\" y=\"383.586\" text-anchor=\"middle\">N</text></g></svg>","23.fipi.64DBE8":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сторона треугольника и описанная окружность\"><title>Сторона треугольника и описанная окружность</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M170.091 215.235 L470.000 210.000\"/><path d=\"M470.000 210.000 L395.000 80.096\"/><path d=\"M395.000 80.096 L170.091 215.235\"/><path d=\"M320.000 210.000 L470.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L395.000 80.096\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"170.091\" cy=\"215.235\" r=\"2.6\"/><text x=\"152.102\" y=\"221.863\" text-anchor=\"middle\">A</text><circle cx=\"470.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"488.000\" y=\"216.000\" text-anchor=\"middle\">B</text><circle cx=\"395.000\" cy=\"80.096\" r=\"2.6\"/><text x=\"404.000\" y=\"70.508\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.3F5FE3":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Хорды и расстояния до центра\"><title>Хорды и расстояния до центра</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M249.412 77.647 L390.588 77.647\"/><path d=\"M187.647 280.588 L452.353 280.588\"/><path d=\"M320.000 210.000 L249.412 77.647\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L187.647 280.588\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 77.647\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 280.588\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 87.647 l-10.000 0.000 l-0.000 -10.000\" stroke-width=\"1.4\"/><path d=\"M320.000 270.588 l-10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"249.412\" cy=\"77.647\" r=\"2.6\"/><text x=\"240.941\" y=\"67.765\" text-anchor=\"middle\">A</text><circle cx=\"390.588\" cy=\"77.647\" r=\"2.6\"/><text x=\"399.059\" y=\"67.765\" text-anchor=\"middle\">B</text><circle cx=\"187.647\" cy=\"280.588\" r=\"2.6\"/><text x=\"171.765\" y=\"295.059\" text-anchor=\"middle\">C</text><circle cx=\"452.353\" cy=\"280.588\" r=\"2.6\"/><text x=\"468.235\" y=\"295.059\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"320.000\" cy=\"77.647\" r=\"2.6\"/><text x=\"320.000\" y=\"65.647\" text-anchor=\"middle\">H</text><circle cx=\"320.000\" cy=\"280.588\" r=\"2.6\"/><text x=\"320.000\" y=\"304.588\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.F6CC6F":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Касательная и центр окружности на стороне треугольника\"><title>Касательная и центр окружности на стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"385.625\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M104.375 360.000 L385.625 360.000\"/><path d=\"M385.625 360.000 L517.978 139.412\"/><path d=\"M517.978 139.412 L104.375 360.000\"/><path d=\"M385.625 210.000 L385.625 360.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M375.625 360.000 l0.000 -10.000 l10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"104.375\" cy=\"360.000\" r=\"2.6\"/><text x=\"89.599\" y=\"376.279\" text-anchor=\"middle\">A</text><circle cx=\"385.625\" cy=\"360.000\" r=\"2.6\"/><text x=\"392.840\" y=\"382.491\" text-anchor=\"middle\">B</text><circle cx=\"517.978\" cy=\"139.412\" r=\"2.6\"/><text x=\"534.932\" y=\"139.367\" text-anchor=\"middle\">C</text><circle cx=\"385.625\" cy=\"210.000\" r=\"2.6\"/><text x=\"403.625\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.19BB60":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Касательная и центр окружности на стороне треугольника\"><title>Касательная и центр окружности на стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M240.000 360.000 L320.000 360.000\"/><path d=\"M320.000 360.000 L390.588 77.647\"/><path d=\"M390.588 77.647 L240.000 360.000\"/><path d=\"M320.000 210.000 L320.000 360.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M310.000 360.000 l0.000 -10.000 l10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"240.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"231.529\" y=\"381.882\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"320.000\" y=\"384.000\" text-anchor=\"middle\">B</text><circle cx=\"390.588\" cy=\"77.647\" r=\"2.6\"/><text x=\"399.059\" y=\"67.765\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.1EA262":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектрисы при боковой стороне трапеции\"><title>Биссектрисы при боковой стороне трапеции</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M480.000 180.000 L320.000 60.000\"/><path d=\"M320.000 60.000 L160.000 180.000\"/><path d=\"M160.000 180.000 L240.000 360.000\"/><path d=\"M240.000 360.000 L480.000 180.000\"/><path d=\"M480.000 180.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 60.000 L320.000 180.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M330.000 180.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"480.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"497.692\" y=\"182.683\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"60.000\" r=\"2.6\"/><text x=\"320.000\" y=\"48.000\" text-anchor=\"middle\">B</text><circle cx=\"160.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"142.308\" y=\"182.683\" text-anchor=\"middle\">C</text><circle cx=\"240.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"231.529\" y=\"381.882\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"180.000\" r=\"2.6\"/><text x=\"320.000\" y=\"168.000\" text-anchor=\"middle\">F</text></g></svg>","23.fipi.2A556B":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Пересечение отрезков между параллельными прямыми\"><title>Пересечение отрезков между параллельными прямыми</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M473.075 360.000 L568.978 360.000\"/><path d=\"M71.022 60.000 L550.535 60.000\"/><path d=\"M473.075 360.000 L550.535 60.000\"/><path d=\"M568.978 360.000 L71.022 60.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"473.075\" cy=\"360.000\" r=\"2.6\"/><text x=\"485.931\" y=\"378.598\" text-anchor=\"middle\">A</text><circle cx=\"568.978\" cy=\"360.000\" r=\"2.6\"/><text x=\"584.396\" y=\"375.289\" text-anchor=\"middle\">B</text><circle cx=\"550.535\" cy=\"60.000\" r=\"2.6\"/><text x=\"565.622\" y=\"56.183\" text-anchor=\"middle\">C</text><circle cx=\"71.022\" cy=\"60.000\" r=\"2.6\"/><text x=\"55.604\" y=\"56.711\" text-anchor=\"middle\">D</text><circle cx=\"485.985\" cy=\"310.000\" r=\"2.6\"/><text x=\"501.403\" y=\"325.289\" text-anchor=\"middle\">M</text></g></svg>","23.fipi.D90C6D":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сечение трапеции параллельно основаниям\"><title>Сечение трапеции параллельно основаниям</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 335.000 L170.000 85.000\"/><path d=\"M170.000 85.000 L392.222 85.000\"/><path d=\"M392.222 85.000 L570.000 335.000\"/><path d=\"M570.000 335.000 L70.000 335.000\"/><path d=\"M90.000 285.000 L534.444 285.000\"/><path d=\"M392.222 85.000 L292.222 335.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"53.900\" y=\"349.050\" text-anchor=\"middle\">A</text><circle cx=\"170.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"156.172\" y=\"79.477\" text-anchor=\"middle\">B</text><circle cx=\"392.222\" cy=\"85.000\" r=\"2.6\"/><text x=\"401.227\" y=\"75.414\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"586.100\" y=\"349.050\" text-anchor=\"middle\">D</text><circle cx=\"90.000\" cy=\"285.000\" r=\"2.6\"/><text x=\"72.887\" y=\"296.580\" text-anchor=\"middle\">E</text><circle cx=\"534.444\" cy=\"285.000\" r=\"2.6\"/><text x=\"551.435\" y=\"296.942\" text-anchor=\"middle\">F</text><circle cx=\"292.222\" cy=\"335.000\" r=\"2.6\"/><text x=\"288.317\" y=\"358.571\" text-anchor=\"middle\">G</text><circle cx=\"312.222\" cy=\"285.000\" r=\"2.6\"/><text x=\"310.366\" y=\"308.904\" text-anchor=\"middle\">T</text></g></svg>","23.fipi.DAF765":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота ромба и отрезки стороны\"><title>Высота ромба и отрезки стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M292.222 126.667 L570.000 126.667\"/><path d=\"M570.000 126.667 L347.778 293.333\"/><path d=\"M347.778 293.333 L70.000 293.333\"/><path d=\"M70.000 293.333 L292.222 126.667\"/><path d=\"M292.222 126.667 L292.222 293.333\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M292.222 283.333 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"292.222\" cy=\"126.667\" r=\"2.6\"/><text x=\"286.530\" y=\"115.590\" text-anchor=\"middle\">A</text><circle cx=\"570.000\" cy=\"126.667\" r=\"2.6\"/><text x=\"587.076\" y=\"126.975\" text-anchor=\"middle\">B</text><circle cx=\"347.778\" cy=\"293.333\" r=\"2.6\"/><text x=\"353.470\" y=\"316.410\" text-anchor=\"middle\">C</text><circle cx=\"70.000\" cy=\"293.333\" r=\"2.6\"/><text x=\"52.924\" y=\"305.025\" text-anchor=\"middle\">D</text><circle cx=\"292.222\" cy=\"293.333\" r=\"2.6\"/><text x=\"286.530\" y=\"316.410\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.A7BB6D":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектриса и периметр параллелограмма\"><title>Биссектриса и периметр параллелограмма</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 255.455 L138.182 164.545\"/><path d=\"M138.182 164.545 L570.000 164.545\"/><path d=\"M570.000 164.545 L501.818 255.455\"/><path d=\"M501.818 255.455 L70.000 255.455\"/><path d=\"M70.000 255.455 L251.818 164.545\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"255.455\" r=\"2.6\"/><text x=\"52.290\" y=\"264.674\" text-anchor=\"middle\">A</text><circle cx=\"138.182\" cy=\"164.545\" r=\"2.6\"/><text x=\"120.719\" y=\"166.180\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"164.545\" r=\"2.6\"/><text x=\"587.710\" y=\"167.326\" text-anchor=\"middle\">C</text><circle cx=\"501.818\" cy=\"255.455\" r=\"2.6\"/><text x=\"519.281\" y=\"265.820\" text-anchor=\"middle\">D</text><circle cx=\"251.818\" cy=\"164.545\" r=\"2.6\"/><text x=\"236.841\" y=\"160.561\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.C5C26D":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота ромба и отрезки стороны\"><title>Высота ромба и отрезки стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M310.000 160.000 L570.000 160.000\"/><path d=\"M570.000 160.000 L330.000 260.000\"/><path d=\"M330.000 260.000 L70.000 260.000\"/><path d=\"M70.000 260.000 L310.000 160.000\"/><path d=\"M310.000 160.000 L310.000 260.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M310.000 255.000 l5.000 0.000 l-0.000 5.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"310.000\" cy=\"160.000\" r=\"2.6\"/><text x=\"306.470\" y=\"148.350\" text-anchor=\"middle\">A</text><circle cx=\"570.000\" cy=\"160.000\" r=\"2.6\"/><text x=\"587.650\" y=\"162.470\" text-anchor=\"middle\">B</text><circle cx=\"330.000\" cy=\"260.000\" r=\"2.6\"/><text x=\"333.530\" y=\"283.650\" text-anchor=\"middle\">C</text><circle cx=\"70.000\" cy=\"260.000\" r=\"2.6\"/><text x=\"52.350\" y=\"269.530\" text-anchor=\"middle\">D</text><circle cx=\"310.000\" cy=\"260.000\" r=\"2.6\"/><text x=\"306.470\" y=\"283.650\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.9C2D65":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Углы ромба по диагонали и расстоянию до стороны\"><title>Углы ромба по диагонали и расстоянию до стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 210.000 L320.000 65.662\"/><path d=\"M320.000 65.662 L70.000 210.000\"/><path d=\"M70.000 210.000 L320.000 354.338\"/><path d=\"M320.000 354.338 L570.000 210.000\"/><path d=\"M570.000 210.000 L70.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 65.662 L320.000 354.338\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L382.500 101.747\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M377.500 110.407 l-8.660 -5.000 l5.000 -8.660\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"588.000\" y=\"216.000\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"65.662\" r=\"2.6\"/><text x=\"320.000\" y=\"53.662\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"52.000\" y=\"216.000\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"354.338\" r=\"2.6\"/><text x=\"320.000\" y=\"378.338\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"382.500\" cy=\"101.747\" r=\"2.6\"/><text x=\"391.500\" y=\"92.158\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.E5A864":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сторона треугольника и описанная окружность\"><title>Сторона треугольника и описанная окружность</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M173.278 241.187 L470.000 210.000\"/><path d=\"M470.000 210.000 L395.000 80.096\"/><path d=\"M395.000 80.096 L173.278 241.187\"/><path d=\"M320.000 210.000 L470.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L395.000 80.096\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"173.278\" cy=\"241.187\" r=\"2.6\"/><text x=\"155.671\" y=\"250.929\" text-anchor=\"middle\">A</text><circle cx=\"470.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"488.000\" y=\"216.000\" text-anchor=\"middle\">B</text><circle cx=\"395.000\" cy=\"80.096\" r=\"2.6\"/><text x=\"404.000\" y=\"70.508\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.631164":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Касательная и центр окружности на стороне треугольника\"><title>Касательная и центр окружности на стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"385.625\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M104.375 360.000 L385.625 360.000\"/><path d=\"M385.625 360.000 L517.978 139.412\"/><path d=\"M517.978 139.412 L104.375 360.000\"/><path d=\"M385.625 210.000 L385.625 360.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M375.625 360.000 l0.000 -10.000 l10.000 -0.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"104.375\" cy=\"360.000\" r=\"2.6\"/><text x=\"89.599\" y=\"376.279\" text-anchor=\"middle\">A</text><circle cx=\"385.625\" cy=\"360.000\" r=\"2.6\"/><text x=\"392.840\" y=\"382.491\" text-anchor=\"middle\">B</text><circle cx=\"517.978\" cy=\"139.412\" r=\"2.6\"/><text x=\"534.932\" y=\"139.367\" text-anchor=\"middle\">C</text><circle cx=\"385.625\" cy=\"210.000\" r=\"2.6\"/><text x=\"403.625\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.60A16B":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сечение трапеции параллельно основаниям\"><title>Сечение трапеции параллельно основаниям</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 335.000 L170.000 85.000\"/><path d=\"M170.000 85.000 L470.000 85.000\"/><path d=\"M470.000 85.000 L570.000 335.000\"/><path d=\"M570.000 335.000 L70.000 335.000\"/><path d=\"M100.000 260.000 L540.000 260.000\"/><path d=\"M470.000 85.000 L370.000 335.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"53.900\" y=\"349.050\" text-anchor=\"middle\">A</text><circle cx=\"170.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"156.172\" y=\"79.477\" text-anchor=\"middle\">B</text><circle cx=\"470.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"483.828\" y=\"79.477\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"586.100\" y=\"349.050\" text-anchor=\"middle\">D</text><circle cx=\"100.000\" cy=\"260.000\" r=\"2.6\"/><text x=\"82.448\" y=\"269.989\" text-anchor=\"middle\">E</text><circle cx=\"540.000\" cy=\"260.000\" r=\"2.6\"/><text x=\"557.552\" y=\"269.989\" text-anchor=\"middle\">F</text><circle cx=\"370.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"376.685\" y=\"357.713\" text-anchor=\"middle\">G</text><circle cx=\"400.000\" cy=\"260.000\" r=\"2.6\"/><text x=\"415.264\" y=\"275.540\" text-anchor=\"middle\">T</text></g></svg>","23.fipi.3F6C6B":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Биссектриса и периметр параллелограмма\"><title>Биссектриса и периметр параллелограмма</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 271.224 L161.837 148.776\"/><path d=\"M161.837 148.776 L570.000 148.776\"/><path d=\"M570.000 148.776 L478.163 271.224\"/><path d=\"M478.163 271.224 L70.000 271.224\"/><path d=\"M70.000 271.224 L314.898 148.776\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"271.224\" r=\"2.6\"/><text x=\"52.517\" y=\"281.506\" text-anchor=\"middle\">A</text><circle cx=\"161.837\" cy=\"148.776\" r=\"2.6\"/><text x=\"145.051\" y=\"148.278\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"148.776\" r=\"2.6\"/><text x=\"587.483\" y=\"150.494\" text-anchor=\"middle\">C</text><circle cx=\"478.163\" cy=\"271.224\" r=\"2.6\"/><text x=\"494.949\" y=\"283.722\" text-anchor=\"middle\">D</text><circle cx=\"314.898\" cy=\"148.776\" r=\"2.6\"/><text x=\"313.403\" y=\"136.838\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.8E9764":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота ромба и отрезки стороны\"><title>Высота ромба и отрезки стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M292.222 126.667 L570.000 126.667\"/><path d=\"M570.000 126.667 L347.778 293.333\"/><path d=\"M347.778 293.333 L70.000 293.333\"/><path d=\"M70.000 293.333 L292.222 126.667\"/><path d=\"M292.222 126.667 L292.222 293.333\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M292.222 283.333 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"292.222\" cy=\"126.667\" r=\"2.6\"/><text x=\"286.530\" y=\"115.590\" text-anchor=\"middle\">A</text><circle cx=\"570.000\" cy=\"126.667\" r=\"2.6\"/><text x=\"587.076\" y=\"126.975\" text-anchor=\"middle\">B</text><circle cx=\"347.778\" cy=\"293.333\" r=\"2.6\"/><text x=\"353.470\" y=\"316.410\" text-anchor=\"middle\">C</text><circle cx=\"70.000\" cy=\"293.333\" r=\"2.6\"/><text x=\"52.924\" y=\"305.025\" text-anchor=\"middle\">D</text><circle cx=\"292.222\" cy=\"293.333\" r=\"2.6\"/><text x=\"286.530\" y=\"316.410\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.8DCB6C":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота прямоугольного треугольника\"><title>Высота прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M382.500 360.000 L257.500 360.000\"/><path d=\"M257.500 360.000 L257.500 60.000\"/><path d=\"M257.500 60.000 L382.500 360.000\"/><path d=\"M257.500 360.000 L364.009 315.621\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M267.500 360.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M354.778 319.467 l-3.846 -9.231 l9.231 -3.846\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"382.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"389.423\" y=\"382.615\" text-anchor=\"middle\">A</text><circle cx=\"257.500\" cy=\"360.000\" r=\"2.6\"/><text x=\"250.577\" y=\"382.615\" text-anchor=\"middle\">B</text><circle cx=\"257.500\" cy=\"60.000\" r=\"2.6\"/><text x=\"250.577\" y=\"49.385\" text-anchor=\"middle\">C</text><circle cx=\"364.009\" cy=\"315.621\" r=\"2.6\"/><text x=\"370.932\" y=\"338.237\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.40D431":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Углы ромба по диагонали и расстоянию до стороны\"><title>Углы ромба по диагонали и расстоянию до стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 210.000 L320.000 65.662\"/><path d=\"M320.000 65.662 L70.000 210.000\"/><path d=\"M70.000 210.000 L320.000 354.338\"/><path d=\"M320.000 354.338 L570.000 210.000\"/><path d=\"M570.000 210.000 L70.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 65.662 L320.000 354.338\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L382.500 101.747\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M377.500 110.407 l-8.660 -5.000 l5.000 -8.660\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"588.000\" y=\"216.000\" text-anchor=\"middle\">A</text><circle cx=\"320.000\" cy=\"65.662\" r=\"2.6\"/><text x=\"320.000\" y=\"53.662\" text-anchor=\"middle\">B</text><circle cx=\"70.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"52.000\" y=\"216.000\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"354.338\" r=\"2.6\"/><text x=\"320.000\" y=\"378.338\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"382.500\" cy=\"101.747\" r=\"2.6\"/><text x=\"391.500\" y=\"92.158\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.BE1C32":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота прямоугольного треугольника\"><title>Высота прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M363.750 360.000 L276.250 360.000\"/><path d=\"M276.250 360.000 L276.250 60.000\"/><path d=\"M276.250 60.000 L363.750 360.000\"/><path d=\"M276.250 360.000 L356.890 336.480\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M286.250 360.000 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M347.290 339.280 l-2.800 -9.600 l9.600 -2.800\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"363.750\" cy=\"360.000\" r=\"2.6\"/><text x=\"368.790\" y=\"383.280\" text-anchor=\"middle\">A</text><circle cx=\"276.250\" cy=\"360.000\" r=\"2.6\"/><text x=\"271.210\" y=\"383.280\" text-anchor=\"middle\">B</text><circle cx=\"276.250\" cy=\"60.000\" r=\"2.6\"/><text x=\"271.210\" y=\"48.720\" text-anchor=\"middle\">C</text><circle cx=\"356.890\" cy=\"336.480\" r=\"2.6\"/><text x=\"361.930\" y=\"359.760\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.273438":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Катет по проекции на гипотенузу\"><title>Катет по проекции на гипотенузу</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 318.253 L195.000 101.747\"/><path d=\"M195.000 101.747 L570.000 318.253\"/><path d=\"M570.000 318.253 L70.000 318.253\"/><path d=\"M195.000 101.747 L195.000 318.253\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M190.000 110.407 l8.660 5.000 l5.000 -8.660\" stroke-width=\"1.4\"/><path d=\"M195.000 308.253 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"53.482\" y=\"331.406\" text-anchor=\"middle\">A</text><circle cx=\"195.000\" cy=\"101.747\" r=\"2.6\"/><text x=\"181.393\" y=\"95.963\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"586.518\" y=\"331.406\" text-anchor=\"middle\">C</text><circle cx=\"195.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"181.393\" y=\"336.037\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.A4813D":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сторона треугольника и описанная окружность\"><title>Сторона треугольника и описанная окружность</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M185.181 275.756 L470.000 210.000\"/><path d=\"M470.000 210.000 L395.000 80.096\"/><path d=\"M395.000 80.096 L185.181 275.756\"/><path d=\"M320.000 210.000 L470.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L395.000 80.096\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"185.181\" cy=\"275.756\" r=\"2.6\"/><text x=\"169.003\" y=\"289.646\" text-anchor=\"middle\">A</text><circle cx=\"470.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"488.000\" y=\"216.000\" text-anchor=\"middle\">B</text><circle cx=\"395.000\" cy=\"80.096\" r=\"2.6\"/><text x=\"404.000\" y=\"70.508\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.CFEE3D":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Хорды и расстояния до центра\"><title>Хорды и расстояния до центра</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M230.000 90.000 L410.000 90.000\"/><path d=\"M200.000 300.000 L440.000 300.000\"/><path d=\"M320.000 210.000 L230.000 90.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L200.000 300.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 90.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 300.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 100.000 l-10.000 0.000 l-0.000 -10.000\" stroke-width=\"1.4\"/><path d=\"M320.000 290.000 l-10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"230.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"219.200\" y=\"81.600\" text-anchor=\"middle\">A</text><circle cx=\"410.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"420.800\" y=\"81.600\" text-anchor=\"middle\">B</text><circle cx=\"200.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"185.600\" y=\"316.800\" text-anchor=\"middle\">C</text><circle cx=\"440.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"454.400\" y=\"316.800\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"320.000\" cy=\"90.000\" r=\"2.6\"/><text x=\"320.000\" y=\"78.000\" text-anchor=\"middle\">H</text><circle cx=\"320.000\" cy=\"300.000\" r=\"2.6\"/><text x=\"320.000\" y=\"324.000\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.E9233B":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на высоте прямоугольного треугольника\"><title>Окружность на высоте прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"223.704\" cy=\"248.889\" r=\"111.111\" opacity=\".65\"/><path d=\"M527.407 337.778 L157.037 337.778\"/><path d=\"M157.037 337.778 L157.037 60.000\"/><path d=\"M527.407 337.778 L157.037 60.000\"/><path d=\"M290.370 337.778 L157.037 160.000\"/><path d=\"M157.037 337.778 L290.370 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L290.370 337.778\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L157.037 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M167.037 337.778 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M284.370 168.000 l-8.000 -6.000 l6.000 -8.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"527.407\" cy=\"337.778\" r=\"2.6\"/><text x=\"542.733\" y=\"353.219\" text-anchor=\"middle\">A</text><circle cx=\"157.037\" cy=\"337.778\" r=\"2.6\"/><text x=\"142.872\" y=\"354.884\" text-anchor=\"middle\">B</text><circle cx=\"157.037\" cy=\"60.000\" r=\"2.6\"/><text x=\"143.793\" y=\"53.810\" text-anchor=\"middle\">C</text><circle cx=\"290.370\" cy=\"160.000\" r=\"2.6\"/><text x=\"281.194\" y=\"150.515\" text-anchor=\"middle\">H</text><circle cx=\"223.704\" cy=\"248.889\" r=\"2.6\"/><text x=\"207.013\" y=\"261.629\" text-anchor=\"middle\">O</text><circle cx=\"290.370\" cy=\"337.778\" r=\"2.6\"/><text x=\"286.304\" y=\"361.313\" text-anchor=\"middle\">P</text><circle cx=\"157.037\" cy=\"160.000\" r=\"2.6\"/><text x=\"139.829\" y=\"160.720\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.68B434":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Прямая, параллельная стороне треугольника\"><title>Прямая, параллельная стороне треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M570.000 60.000 L70.000 360.000\"/><path d=\"M70.000 360.000 L570.000 360.000\"/><path d=\"M570.000 360.000 L570.000 60.000\"/><path d=\"M284.286 231.429 L284.286 360.000\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"570.000\" cy=\"60.000\" r=\"2.6\"/><text x=\"585.435\" y=\"56.739\" text-anchor=\"middle\">A</text><circle cx=\"70.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"54.565\" y=\"375.261\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"360.000\" r=\"2.6\"/><text x=\"585.435\" y=\"375.261\" text-anchor=\"middle\">C</text><circle cx=\"284.286\" cy=\"231.429\" r=\"2.6\"/><text x=\"268.851\" y=\"246.689\" text-anchor=\"middle\">M</text><circle cx=\"284.286\" cy=\"360.000\" r=\"2.6\"/><text x=\"280.117\" y=\"383.511\" text-anchor=\"middle\">N</text></g></svg>","23.fipi.89A535":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сечение трапеции параллельно основаниям\"><title>Сечение трапеции параллельно основаниям</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 335.000 L170.000 85.000\"/><path d=\"M170.000 85.000 L442.727 85.000\"/><path d=\"M442.727 85.000 L570.000 335.000\"/><path d=\"M570.000 335.000 L70.000 335.000\"/><path d=\"M95.000 272.500 L538.182 272.500\"/><path d=\"M442.727 85.000 L342.727 335.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"53.900\" y=\"349.050\" text-anchor=\"middle\">A</text><circle cx=\"170.000\" cy=\"85.000\" r=\"2.6\"/><text x=\"156.172\" y=\"79.477\" text-anchor=\"middle\">B</text><circle cx=\"442.727\" cy=\"85.000\" r=\"2.6\"/><text x=\"455.338\" y=\"78.156\" text-anchor=\"middle\">C</text><circle cx=\"570.000\" cy=\"335.000\" r=\"2.6\"/><text x=\"586.100\" y=\"349.050\" text-anchor=\"middle\">D</text><circle cx=\"95.000\" cy=\"272.500\" r=\"2.6\"/><text x=\"77.657\" y=\"283.318\" text-anchor=\"middle\">E</text><circle cx=\"538.182\" cy=\"272.500\" r=\"2.6\"/><text x=\"555.486\" y=\"283.457\" text-anchor=\"middle\">F</text><circle cx=\"342.727\" cy=\"335.000\" r=\"2.6\"/><text x=\"345.947\" y=\"358.710\" text-anchor=\"middle\">G</text><circle cx=\"367.727\" cy=\"272.500\" r=\"2.6\"/><text x=\"378.652\" y=\"292.806\" text-anchor=\"middle\">T</text></g></svg>","23.fipi.FC2D84":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Сторона треугольника и описанная окружность\"><title>Сторона треугольника и описанная окружность</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M170.365 220.463 L470.000 210.000\"/><path d=\"M470.000 210.000 L395.000 80.096\"/><path d=\"M395.000 80.096 L170.365 220.463\"/><path d=\"M320.000 210.000 L470.000 210.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L395.000 80.096\" stroke-dasharray=\"6 5\" opacity=\".7\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"170.365\" cy=\"220.463\" r=\"2.6\"/><text x=\"152.409\" y=\"227.719\" text-anchor=\"middle\">A</text><circle cx=\"470.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"488.000\" y=\"216.000\" text-anchor=\"middle\">B</text><circle cx=\"395.000\" cy=\"80.096\" r=\"2.6\"/><text x=\"404.000\" y=\"70.508\" text-anchor=\"middle\">C</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text></g></svg>","23.fipi.FDB483":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота ромба и отрезки стороны\"><title>Высота ромба и отрезки стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M314.898 174.286 L570.000 174.286\"/><path d=\"M570.000 174.286 L325.102 245.714\"/><path d=\"M325.102 245.714 L70.000 245.714\"/><path d=\"M70.000 245.714 L314.898 174.286\"/><path d=\"M314.898 174.286 L314.898 245.714\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M314.898 243.163 l2.551 0.000 l-0.000 2.551\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"314.898\" cy=\"174.286\" r=\"2.6\"/><text x=\"312.352\" y=\"162.467\" text-anchor=\"middle\">A</text><circle cx=\"570.000\" cy=\"174.286\" r=\"2.6\"/><text x=\"587.819\" y=\"177.740\" text-anchor=\"middle\">B</text><circle cx=\"325.102\" cy=\"245.714\" r=\"2.6\"/><text x=\"327.648\" y=\"269.533\" text-anchor=\"middle\">C</text><circle cx=\"70.000\" cy=\"245.714\" r=\"2.6\"/><text x=\"52.181\" y=\"254.260\" text-anchor=\"middle\">D</text><circle cx=\"314.898\" cy=\"245.714\" r=\"2.6\"/><text x=\"312.352\" y=\"294.533\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.F80C88":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота ромба и отрезки стороны\"><title>Высота ромба и отрезки стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M292.222 126.667 L570.000 126.667\"/><path d=\"M570.000 126.667 L347.778 293.333\"/><path d=\"M347.778 293.333 L70.000 293.333\"/><path d=\"M70.000 293.333 L292.222 126.667\"/><path d=\"M292.222 126.667 L292.222 293.333\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M292.222 283.333 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"292.222\" cy=\"126.667\" r=\"2.6\"/><text x=\"286.530\" y=\"115.590\" text-anchor=\"middle\">A</text><circle cx=\"570.000\" cy=\"126.667\" r=\"2.6\"/><text x=\"587.076\" y=\"126.975\" text-anchor=\"middle\">B</text><circle cx=\"347.778\" cy=\"293.333\" r=\"2.6\"/><text x=\"353.470\" y=\"316.410\" text-anchor=\"middle\">C</text><circle cx=\"70.000\" cy=\"293.333\" r=\"2.6\"/><text x=\"52.924\" y=\"305.025\" text-anchor=\"middle\">D</text><circle cx=\"292.222\" cy=\"293.333\" r=\"2.6\"/><text x=\"286.530\" y=\"316.410\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.745683":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Высота ромба и отрезки стороны\"><title>Высота ромба и отрезки стороны</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M310.000 160.000 L570.000 160.000\"/><path d=\"M570.000 160.000 L330.000 260.000\"/><path d=\"M330.000 260.000 L70.000 260.000\"/><path d=\"M70.000 260.000 L310.000 160.000\"/><path d=\"M310.000 160.000 L310.000 260.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M310.000 255.000 l5.000 0.000 l-0.000 5.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"310.000\" cy=\"160.000\" r=\"2.6\"/><text x=\"306.470\" y=\"148.350\" text-anchor=\"middle\">A</text><circle cx=\"570.000\" cy=\"160.000\" r=\"2.6\"/><text x=\"587.650\" y=\"162.470\" text-anchor=\"middle\">B</text><circle cx=\"330.000\" cy=\"260.000\" r=\"2.6\"/><text x=\"333.530\" y=\"283.650\" text-anchor=\"middle\">C</text><circle cx=\"70.000\" cy=\"260.000\" r=\"2.6\"/><text x=\"52.350\" y=\"269.530\" text-anchor=\"middle\">D</text><circle cx=\"310.000\" cy=\"260.000\" r=\"2.6\"/><text x=\"306.470\" y=\"283.650\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.DF648D":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Хорды и расстояния до центра\"><title>Хорды и расстояния до центра</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"320.000\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M262.308 71.538 L377.692 71.538\"/><path d=\"M181.538 267.692 L458.462 267.692\"/><path d=\"M320.000 210.000 L262.308 71.538\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L181.538 267.692\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 71.538\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 210.000 L320.000 267.692\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M320.000 81.538 l-10.000 0.000 l-0.000 -10.000\" stroke-width=\"1.4\"/><path d=\"M320.000 257.692 l-10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"262.308\" cy=\"71.538\" r=\"2.6\"/><text x=\"255.385\" y=\"60.923\" text-anchor=\"middle\">A</text><circle cx=\"377.692\" cy=\"71.538\" r=\"2.6\"/><text x=\"384.615\" y=\"60.923\" text-anchor=\"middle\">B</text><circle cx=\"181.538\" cy=\"267.692\" r=\"2.6\"/><text x=\"164.923\" y=\"280.615\" text-anchor=\"middle\">C</text><circle cx=\"458.462\" cy=\"267.692\" r=\"2.6\"/><text x=\"475.077\" y=\"280.615\" text-anchor=\"middle\">D</text><circle cx=\"320.000\" cy=\"210.000\" r=\"2.6\"/><text x=\"307.272\" y=\"203.272\" text-anchor=\"middle\">O</text><circle cx=\"320.000\" cy=\"71.538\" r=\"2.6\"/><text x=\"320.000\" y=\"59.538\" text-anchor=\"middle\">H</text><circle cx=\"320.000\" cy=\"267.692\" r=\"2.6\"/><text x=\"320.000\" y=\"291.692\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.5FC087":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на высоте прямоугольного треугольника\"><title>Окружность на высоте прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"223.704\" cy=\"248.889\" r=\"111.111\" opacity=\".65\"/><path d=\"M527.407 337.778 L157.037 337.778\"/><path d=\"M157.037 337.778 L157.037 60.000\"/><path d=\"M527.407 337.778 L157.037 60.000\"/><path d=\"M290.370 337.778 L157.037 160.000\"/><path d=\"M157.037 337.778 L290.370 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L290.370 337.778\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L157.037 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M167.037 337.778 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M284.370 168.000 l-8.000 -6.000 l6.000 -8.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"527.407\" cy=\"337.778\" r=\"2.6\"/><text x=\"542.733\" y=\"353.219\" text-anchor=\"middle\">A</text><circle cx=\"157.037\" cy=\"337.778\" r=\"2.6\"/><text x=\"142.872\" y=\"354.884\" text-anchor=\"middle\">B</text><circle cx=\"157.037\" cy=\"60.000\" r=\"2.6\"/><text x=\"143.793\" y=\"53.810\" text-anchor=\"middle\">C</text><circle cx=\"290.370\" cy=\"160.000\" r=\"2.6\"/><text x=\"281.194\" y=\"150.515\" text-anchor=\"middle\">H</text><circle cx=\"223.704\" cy=\"248.889\" r=\"2.6\"/><text x=\"207.013\" y=\"261.629\" text-anchor=\"middle\">O</text><circle cx=\"290.370\" cy=\"337.778\" r=\"2.6\"/><text x=\"286.304\" y=\"361.313\" text-anchor=\"middle\">P</text><circle cx=\"157.037\" cy=\"160.000\" r=\"2.6\"/><text x=\"139.829\" y=\"160.720\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.A83F83":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на высоте прямоугольного треугольника\"><title>Окружность на высоте прямоугольного треугольника</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"223.704\" cy=\"248.889\" r=\"111.111\" opacity=\".65\"/><path d=\"M527.407 337.778 L157.037 337.778\"/><path d=\"M157.037 337.778 L157.037 60.000\"/><path d=\"M527.407 337.778 L157.037 60.000\"/><path d=\"M290.370 337.778 L157.037 160.000\"/><path d=\"M157.037 337.778 L290.370 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L290.370 337.778\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M290.370 160.000 L157.037 160.000\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M167.037 337.778 l0.000 -10.000 l-10.000 -0.000\" stroke-width=\"1.4\"/><path d=\"M284.370 168.000 l-8.000 -6.000 l6.000 -8.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"527.407\" cy=\"337.778\" r=\"2.6\"/><text x=\"542.733\" y=\"353.219\" text-anchor=\"middle\">A</text><circle cx=\"157.037\" cy=\"337.778\" r=\"2.6\"/><text x=\"142.872\" y=\"354.884\" text-anchor=\"middle\">B</text><circle cx=\"157.037\" cy=\"60.000\" r=\"2.6\"/><text x=\"143.793\" y=\"53.810\" text-anchor=\"middle\">C</text><circle cx=\"290.370\" cy=\"160.000\" r=\"2.6\"/><text x=\"281.194\" y=\"150.515\" text-anchor=\"middle\">H</text><circle cx=\"223.704\" cy=\"248.889\" r=\"2.6\"/><text x=\"207.013\" y=\"261.629\" text-anchor=\"middle\">O</text><circle cx=\"290.370\" cy=\"337.778\" r=\"2.6\"/><text x=\"286.304\" y=\"361.313\" text-anchor=\"middle\">P</text><circle cx=\"157.037\" cy=\"160.000\" r=\"2.6\"/><text x=\"139.829\" y=\"160.720\" text-anchor=\"middle\">K</text></g></svg>","23.fipi.E45C8A":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Катет по проекции на гипотенузу\"><title>Катет по проекции на гипотенузу</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70.000 318.253 L195.000 101.747\"/><path d=\"M195.000 101.747 L570.000 318.253\"/><path d=\"M570.000 318.253 L70.000 318.253\"/><path d=\"M195.000 101.747 L195.000 318.253\" stroke-dasharray=\"6 5\" opacity=\".7\"/><path d=\"M190.000 110.407 l8.660 5.000 l5.000 -8.660\" stroke-width=\"1.4\"/><path d=\"M195.000 308.253 l10.000 0.000 l-0.000 10.000\" stroke-width=\"1.4\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"70.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"53.482\" y=\"331.406\" text-anchor=\"middle\">A</text><circle cx=\"195.000\" cy=\"101.747\" r=\"2.6\"/><text x=\"181.393\" y=\"95.963\" text-anchor=\"middle\">B</text><circle cx=\"570.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"586.518\" y=\"331.406\" text-anchor=\"middle\">C</text><circle cx=\"195.000\" cy=\"318.253\" r=\"2.6\"/><text x=\"181.393\" y=\"336.037\" text-anchor=\"middle\">H</text></g></svg>","23.fipi.853489":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" role=\"img\" aria-label=\"Окружность на сторонах треугольника: подобие\"><title>Окружность на сторонах треугольника: подобие</title><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"377.020\" cy=\"210.000\" r=\"150.000\" opacity=\".65\"/><path d=\"M112.980 298.218 L498.337 298.218\"/><path d=\"M498.337 298.218 L522.124 171.987\"/><path d=\"M522.124 171.987 L112.980 298.218\"/><path d=\"M255.704 298.218 L235.723 260.349\"/></g><g fill=\"currentColor\" font-family=\"serif\" font-style=\"italic\" font-size=\"21\"><circle cx=\"112.980\" cy=\"298.218\" r=\"2.6\"/><text x=\"96.420\" y=\"311.274\" text-anchor=\"middle\">A</text><circle cx=\"498.337\" cy=\"298.218\" r=\"2.6\"/><text x=\"514.470\" y=\"312.199\" text-anchor=\"middle\">B</text><circle cx=\"522.124\" cy=\"171.987\" r=\"2.6\"/><text x=\"539.814\" y=\"174.661\" text-anchor=\"middle\">C</text><circle cx=\"255.704\" cy=\"298.218\" r=\"2.6\"/><text x=\"245.102\" y=\"318.764\" text-anchor=\"middle\">K</text><circle cx=\"235.723\" cy=\"260.349\" r=\"2.6\"/><text x=\"220.270\" y=\"275.580\" text-anchor=\"middle\">P</text><circle cx=\"377.020\" cy=\"210.000\" r=\"2.6\"/><text x=\"395.020\" y=\"216.000\" text-anchor=\"middle\">O</text></g></svg>"}; for (var k in add) F[k] = add[k]; })();
(window.OGE_PART2_FIPI = window.OGE_PART2_FIPI || { tasks: {} }).tasks['23'] = {
 "sections": [
  {
   "id": "triangles",
   "title": "Треугольники и подобие"
  },
  {
   "id": "quadrilaterals",
   "title": "Трапеции, параллелограммы и ромбы"
  },
  {
   "id": "circles",
   "title": "Окружности"
  }
 ],
 "groups": [
  {
   "id": "right_projection",
   "section": "triangles",
   "title": "Катет по проекции на гипотенузу",
   "hint": "Докажи подобие большого прямоугольного треугольника и треугольника с данным отрезком гипотенузы."
  },
  {
   "id": "right_altitude",
   "section": "triangles",
   "title": "Высота прямоугольного треугольника",
   "hint": "Вычисли площадь по катетам, а затем вырази ту же площадь через гипотенузу и искомую высоту."
  },
  {
   "id": "triangle_parallel",
   "section": "triangles",
   "title": "Прямая, параллельная стороне треугольника",
   "hint": "Параллельность даёт подобие треугольников. Вся сторона большого треугольника равна сумме известного отрезка и искомого."
  },
  {
   "id": "parallel_segments",
   "section": "triangles",
   "title": "Пересечение отрезков между параллельными прямыми",
   "hint": "Найди два подобных треугольника при точке пересечения. Как соотносятся отрезки диагонали и параллельные основания?"
  },
  {
   "id": "cyclic_triangle",
   "section": "triangles",
   "title": "Окружность на сторонах треугольника: подобие",
   "hint": "Продолжение стороны вписанного четырёхугольника помогает найти равные углы. Сравни маленький треугольник с большим."
  },
  {
   "id": "triangle_sine",
   "section": "triangles",
   "title": "Сторона треугольника и описанная окружность",
   "hint": "Сначала найди третий угол треугольника. Вспомни, как теорема синусов связывает сторону и радиус описанной окружности."
  },
  {
   "id": "trapezoid_bisectors",
   "section": "quadrilaterals",
   "title": "Биссектрисы при боковой стороне трапеции",
   "hint": "Углы трапеции при боковой стороне в сумме дают $180^\\circ$. Чему равна сумма их половин?"
  },
  {
   "id": "trapezoid_parallel",
   "section": "quadrilaterals",
   "title": "Сечение трапеции параллельно основаниям",
   "hint": "Проведи через вершину меньшего основания прямую, параллельную боковой стороне. Найди параллелограмм и пару подобных треугольников."
  },
  {
   "id": "trapezoid_angles",
   "section": "quadrilaterals",
   "title": "Боковая сторона трапеции по углам",
   "hint": "Вырази высоту трапеции через каждую боковую сторону и синус соответствующего угла."
  },
  {
   "id": "parallelogram_bisector",
   "section": "quadrilaterals",
   "title": "Биссектриса и периметр параллелограмма",
   "hint": "Сравни углы, образованные биссектрисой и параллельными сторонами. Какой треугольник окажется равнобедренным?"
  },
  {
   "id": "rhombus_altitude",
   "section": "quadrilaterals",
   "title": "Высота ромба и отрезки стороны",
   "hint": "Сложи отрезки стороны ромба. Все стороны ромба равны: какая сторона станет гипотенузой прямоугольного треугольника?"
  },
  {
   "id": "rhombus_angles",
   "section": "quadrilaterals",
   "title": "Углы ромба по диагонали и расстоянию до стороны",
   "hint": "Половина диагонали и перпендикуляр к стороне задают прямоугольный треугольник. Диагональ ромба делит угол пополам."
  },
  {
   "id": "altitude_diameter",
   "section": "circles",
   "title": "Окружность на высоте прямоугольного треугольника",
   "hint": "Какие углы опираются на диаметр? Попробуй найти прямоугольник и сравнить его диагонали."
  },
  {
   "id": "tangent_center",
   "section": "circles",
   "title": "Касательная и центр окружности на стороне треугольника",
   "hint": "Радиус в точке касания перпендикулярен касательной. Центр лежит между концами стороны: вырази расстояние до него через радиус."
  },
  {
   "id": "circle_chords",
   "section": "circles",
   "title": "Хорды и расстояния до центра",
   "hint": "Перпендикуляр из центра делит хорду пополам. Примени теорему Пифагора к двум прямоугольным треугольникам с общим радиусом."
  }
 ],
 "criteria": [
  [
   2,
   "Ход решения верный, все его шаги выполнены правильно, получен верный ответ"
  ],
  [
   1,
   "Решение в целом верное, но содержит несущественные недостатки или вычислительные ошибки"
  ],
  [
   0,
   "Решение не соответствует ни одному из критериев, перечисленных выше"
  ]
 ],
 "protos": [
  {
   "id": "23.fipi.9CB749",
   "group": "right_projection",
   "fipi": "9CB749",
   "text": "Точка $H$ является основанием высоты, проведённой из вершины прямого угла $B$ треугольника $ABC$ к гипотенузе $AC$. Найдите $AB$, если $AH = 6$, $AC = 24$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "12",
     "tex": "12"
    }
   ],
   "answerTex": "$12$",
   "steps": [
    "[[fig:23.fipi.9CB749]] По условию $AH=6$, $AC=24$, $\\angle ABC=90^\\circ$, $BH\\perp AC$.",
    "Прямоугольные треугольники $ABH$ и $ACB$ подобны по двум углам: угол $A$ общий, а углы $AHB$ и $ABC$ прямые. Соответствующие стороны дают:",
    "$$\\dfrac{AB}{AC}=\\dfrac{AH}{AB}.$$",
    "$$AB^2=AH\\cdot AC=6\\cdot24=144.$$",
    "$$AB=\\sqrt{144}=12.$$"
   ],
   "fig": "23.fipi.9CB749"
  },
  {
   "id": "23.fipi.6380F3",
   "group": "right_projection",
   "fipi": "6380F3",
   "text": "Точка $H$ является основанием высоты, проведённой из вершины прямого угла $B$ треугольника $ABC$ к гипотенузе $AC$. Найдите $AB$, если $AH = 7$, $AC = 28$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "14",
     "tex": "14"
    }
   ],
   "answerTex": "$14$",
   "steps": [
    "[[fig:23.fipi.6380F3]] По условию $AH=7$, $AC=28$, $\\angle ABC=90^\\circ$, $BH\\perp AC$.",
    "Прямоугольные треугольники $ABH$ и $ACB$ подобны по двум углам: угол $A$ общий, а углы $AHB$ и $ABC$ прямые. Соответствующие стороны дают:",
    "$$\\dfrac{AB}{AC}=\\dfrac{AH}{AB}.$$",
    "$$AB^2=AH\\cdot AC=7\\cdot28=196.$$",
    "$$AB=\\sqrt{196}=14.$$"
   ],
   "fig": "23.fipi.6380F3"
  },
  {
   "id": "23.fipi.C3F608",
   "group": "right_projection",
   "fipi": "C3F608",
   "text": "Точка $H$ является основанием высоты, проведённой из вершины прямого угла $B$ треугольника $ABC$ к гипотенузе $AC$. Найдите $AB$, если $AH = 4$, $AC = 16$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "8",
     "tex": "8"
    }
   ],
   "answerTex": "$8$",
   "steps": [
    "[[fig:23.fipi.C3F608]] По условию $AH=4$, $AC=16$, $\\angle ABC=90^\\circ$, $BH\\perp AC$.",
    "Прямоугольные треугольники $ABH$ и $ACB$ подобны по двум углам: угол $A$ общий, а углы $AHB$ и $ABC$ прямые. Соответствующие стороны дают:",
    "$$\\dfrac{AB}{AC}=\\dfrac{AH}{AB}.$$",
    "$$AB^2=AH\\cdot AC=4\\cdot16=64.$$",
    "$$AB=\\sqrt{64}=8.$$"
   ],
   "fig": "23.fipi.C3F608"
  },
  {
   "id": "23.fipi.D35E73",
   "group": "right_projection",
   "fipi": "D35E73",
   "text": "Точка $H$ является основанием высоты, проведённой из вершины прямого угла $B$ треугольника $ABC$ к гипотенузе $AC$. Найдите $AB$, если $AH = 5$, $AC = 45$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "15",
     "tex": "15"
    }
   ],
   "answerTex": "$15$",
   "steps": [
    "[[fig:23.fipi.D35E73]] По условию $AH=5$, $AC=45$, $\\angle ABC=90^\\circ$, $BH\\perp AC$.",
    "Прямоугольные треугольники $ABH$ и $ACB$ подобны по двум углам: угол $A$ общий, а углы $AHB$ и $ABC$ прямые. Соответствующие стороны дают:",
    "$$\\dfrac{AB}{AC}=\\dfrac{AH}{AB}.$$",
    "$$AB^2=AH\\cdot AC=5\\cdot45=225.$$",
    "$$AB=\\sqrt{225}=15.$$"
   ],
   "fig": "23.fipi.D35E73"
  },
  {
   "id": "23.fipi.E6B259",
   "group": "right_projection",
   "fipi": "E6B259",
   "text": "Точка $H$ является основанием высоты, проведённой из вершины прямого угла $B$ треугольника $ABC$ к гипотенузе $AC$. Найдите $AB$, если $AH = 5$, $AC = 20$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "10",
     "tex": "10"
    }
   ],
   "answerTex": "$10$",
   "steps": [
    "[[fig:23.fipi.E6B259]] По условию $AH=5$, $AC=20$, $\\angle ABC=90^\\circ$, $BH\\perp AC$.",
    "Прямоугольные треугольники $ABH$ и $ACB$ подобны по двум углам: угол $A$ общий, а углы $AHB$ и $ABC$ прямые. Соответствующие стороны дают:",
    "$$\\dfrac{AB}{AC}=\\dfrac{AH}{AB}.$$",
    "$$AB^2=AH\\cdot AC=5\\cdot20=100.$$",
    "$$AB=\\sqrt{100}=10.$$"
   ],
   "fig": "23.fipi.E6B259"
  },
  {
   "id": "23.fipi.2038C3",
   "group": "right_projection",
   "fipi": "2038C3",
   "text": "Точка $H$ является основанием высоты, проведённой из вершины прямого угла $B$ треугольника $ABC$ к гипотенузе $AC$. Найдите $AB$, если $AH = 3$, $AC = 12$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "6",
     "tex": "6"
    }
   ],
   "answerTex": "$6$",
   "steps": [
    "[[fig:23.fipi.2038C3]] По условию $AH=3$, $AC=12$, $\\angle ABC=90^\\circ$, $BH\\perp AC$.",
    "Прямоугольные треугольники $ABH$ и $ACB$ подобны по двум углам: угол $A$ общий, а углы $AHB$ и $ABC$ прямые. Соответствующие стороны дают:",
    "$$\\dfrac{AB}{AC}=\\dfrac{AH}{AB}.$$",
    "$$AB^2=AH\\cdot AC=3\\cdot12=36.$$",
    "$$AB=\\sqrt{36}=6.$$"
   ],
   "fig": "23.fipi.2038C3"
  },
  {
   "id": "23.fipi.53FFC0",
   "group": "right_projection",
   "fipi": "53FFC0",
   "text": "Точка $H$ является основанием высоты, проведённой из вершины прямого угла $B$ треугольника $ABC$ к гипотенузе $AC$. Найдите $AB$, если $AH = 10$, $AC = 40$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "20",
     "tex": "20"
    }
   ],
   "answerTex": "$20$",
   "steps": [
    "[[fig:23.fipi.53FFC0]] По условию $AH=10$, $AC=40$, $\\angle ABC=90^\\circ$, $BH\\perp AC$.",
    "Прямоугольные треугольники $ABH$ и $ACB$ подобны по двум углам: угол $A$ общий, а углы $AHB$ и $ABC$ прямые. Соответствующие стороны дают:",
    "$$\\dfrac{AB}{AC}=\\dfrac{AH}{AB}.$$",
    "$$AB^2=AH\\cdot AC=10\\cdot40=400.$$",
    "$$AB=\\sqrt{400}=20.$$"
   ],
   "fig": "23.fipi.53FFC0"
  },
  {
   "id": "23.fipi.F50997",
   "group": "right_projection",
   "fipi": "F50997",
   "text": "Точка $H$ является основанием высоты, проведённой из вершины прямого угла $B$ треугольника $ABC$ к гипотенузе $AC$. Найдите $AB$, если $AH = 3$, $AC = 27$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "9",
     "tex": "9"
    }
   ],
   "answerTex": "$9$",
   "steps": [
    "[[fig:23.fipi.F50997]] По условию $AH=3$, $AC=27$, $\\angle ABC=90^\\circ$, $BH\\perp AC$.",
    "Прямоугольные треугольники $ABH$ и $ACB$ подобны по двум углам: угол $A$ общий, а углы $AHB$ и $ABC$ прямые. Соответствующие стороны дают:",
    "$$\\dfrac{AB}{AC}=\\dfrac{AH}{AB}.$$",
    "$$AB^2=AH\\cdot AC=3\\cdot27=81.$$",
    "$$AB=\\sqrt{81}=9.$$"
   ],
   "fig": "23.fipi.F50997"
  },
  {
   "id": "23.fipi.273438",
   "group": "right_projection",
   "fipi": "273438",
   "text": "Точка $H$ является основанием высоты, проведённой из вершины прямого угла $B$ треугольника $ABC$ к гипотенузе $AC$. Найдите $AB$, если $AH = 9$, $AC = 36$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "18",
     "tex": "18"
    }
   ],
   "answerTex": "$18$",
   "steps": [
    "[[fig:23.fipi.273438]] По условию $AH=9$, $AC=36$, $\\angle ABC=90^\\circ$, $BH\\perp AC$.",
    "Прямоугольные треугольники $ABH$ и $ACB$ подобны по двум углам: угол $A$ общий, а углы $AHB$ и $ABC$ прямые. Соответствующие стороны дают:",
    "$$\\dfrac{AB}{AC}=\\dfrac{AH}{AB}.$$",
    "$$AB^2=AH\\cdot AC=9\\cdot36=324.$$",
    "$$AB=\\sqrt{324}=18.$$"
   ],
   "fig": "23.fipi.273438"
  },
  {
   "id": "23.fipi.E45C8A",
   "group": "right_projection",
   "fipi": "E45C8A",
   "text": "Точка $H$ является основанием высоты, проведённой из вершины прямого угла $B$ треугольника $ABC$ к гипотенузе $AC$. Найдите $AB$, если $AH = 8$, $AC = 32$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "16",
     "tex": "16"
    }
   ],
   "answerTex": "$16$",
   "steps": [
    "[[fig:23.fipi.E45C8A]] По условию $AH=8$, $AC=32$, $\\angle ABC=90^\\circ$, $BH\\perp AC$.",
    "Прямоугольные треугольники $ABH$ и $ACB$ подобны по двум углам: угол $A$ общий, а углы $AHB$ и $ABC$ прямые. Соответствующие стороны дают:",
    "$$\\dfrac{AB}{AC}=\\dfrac{AH}{AB}.$$",
    "$$AB^2=AH\\cdot AC=8\\cdot32=256.$$",
    "$$AB=\\sqrt{256}=16.$$"
   ],
   "fig": "23.fipi.E45C8A"
  },
  {
   "id": "23.fipi.286410",
   "group": "right_altitude",
   "fipi": "286410",
   "text": "Катеты прямоугольного треугольника равны 18 и 24. Найдите высоту, проведённую к гипотенузе.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "72/5",
     "tex": "14{,}4"
    }
   ],
   "answerTex": "$14{,}4$",
   "steps": [
    "[[fig:23.fipi.286410]] Обозначим катеты через $AB$ и $BC$, гипотенузу — через $AC$; прямой угол при $B$. По условию $AB=18$, $BC=24$.",
    "По теореме Пифагора:",
    "$$AC^2=AB^2+BC^2=18^2+24^2=324+576=900.$$",
    "$$AC=\\sqrt{900}=30.$$",
    "Найдём площадь по двум катетам:",
    "$$S=\\dfrac{AB\\cdot BC}{2}=\\dfrac{18\\cdot24}{2}=216.$$",
    "Пусть $BH$ — высота к гипотенузе. Та же площадь равна $S=\\dfrac{AC\\cdot BH}{2}$, откуда:",
    "$$BH=\\dfrac{2S}{AC}=\\dfrac{2\\cdot216}{30}=14{,}4.$$"
   ],
   "fig": "23.fipi.286410"
  },
  {
   "id": "23.fipi.E08426",
   "group": "right_altitude",
   "fipi": "E08426",
   "text": "Катет и гипотенуза прямоугольного треугольника равны 24 и 51. Найдите высоту, проведённую к гипотенузе.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "360/17",
     "tex": "\\dfrac{360}{17}"
    }
   ],
   "answerTex": "$\\dfrac{360}{17}$",
   "steps": [
    "[[fig:23.fipi.E08426]] Обозначим данный катет через $AB$, гипотенузу — через $AC$, второй катет — через $BC$; прямой угол при $B$. По условию $AB=24$, $AC=51$.",
    "По теореме Пифагора:",
    "$$BC^2=AC^2−AB^2=51^2−24^2=2601−576=2025.$$",
    "$$BC=\\sqrt{2025}=45.$$",
    "Найдём площадь по двум катетам:",
    "$$S=\\dfrac{AB\\cdot BC}{2}=\\dfrac{24\\cdot45}{2}=540.$$",
    "Пусть $BH$ — высота к гипотенузе. Та же площадь равна $S=\\dfrac{AC\\cdot BH}{2}$, откуда:",
    "$$BH=\\dfrac{2S}{AC}=\\dfrac{2\\cdot540}{51}=\\dfrac{360}{17}.$$"
   ],
   "fig": "23.fipi.E08426"
  },
  {
   "id": "23.fipi.608A20",
   "group": "right_altitude",
   "fipi": "608A20",
   "text": "Катет и гипотенуза прямоугольного треугольника равны 16 и 34. Найдите высоту, проведённую к гипотенузе.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "240/17",
     "tex": "\\dfrac{240}{17}"
    }
   ],
   "answerTex": "$\\dfrac{240}{17}$",
   "steps": [
    "[[fig:23.fipi.608A20]] Обозначим данный катет через $AB$, гипотенузу — через $AC$, второй катет — через $BC$; прямой угол при $B$. По условию $AB=16$, $AC=34$.",
    "По теореме Пифагора:",
    "$$BC^2=AC^2−AB^2=34^2−16^2=1156−256=900.$$",
    "$$BC=\\sqrt{900}=30.$$",
    "Найдём площадь по двум катетам:",
    "$$S=\\dfrac{AB\\cdot BC}{2}=\\dfrac{16\\cdot30}{2}=240.$$",
    "Пусть $BH$ — высота к гипотенузе. Та же площадь равна $S=\\dfrac{AC\\cdot BH}{2}$, откуда:",
    "$$BH=\\dfrac{2S}{AC}=\\dfrac{2\\cdot240}{34}=\\dfrac{240}{17}.$$"
   ],
   "fig": "23.fipi.608A20"
  },
  {
   "id": "23.fipi.16CCD8",
   "group": "right_altitude",
   "fipi": "16CCD8",
   "text": "Катет и гипотенуза прямоугольного треугольника равны 20 и 52. Найдите высоту, проведённую к гипотенузе.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "240/13",
     "tex": "\\dfrac{240}{13}"
    }
   ],
   "answerTex": "$\\dfrac{240}{13}$",
   "steps": [
    "[[fig:23.fipi.16CCD8]] Обозначим данный катет через $AB$, гипотенузу — через $AC$, второй катет — через $BC$; прямой угол при $B$. По условию $AB=20$, $AC=52$.",
    "По теореме Пифагора:",
    "$$BC^2=AC^2−AB^2=52^2−20^2=2704−400=2304.$$",
    "$$BC=\\sqrt{2304}=48.$$",
    "Найдём площадь по двум катетам:",
    "$$S=\\dfrac{AB\\cdot BC}{2}=\\dfrac{20\\cdot48}{2}=480.$$",
    "Пусть $BH$ — высота к гипотенузе. Та же площадь равна $S=\\dfrac{AC\\cdot BH}{2}$, откуда:",
    "$$BH=\\dfrac{2S}{AC}=\\dfrac{2\\cdot480}{52}=\\dfrac{240}{13}.$$"
   ],
   "fig": "23.fipi.16CCD8"
  },
  {
   "id": "23.fipi.A230D2",
   "group": "right_altitude",
   "fipi": "A230D2",
   "text": "Катеты прямоугольного треугольника равны 21 и 28. Найдите высоту, проведённую к гипотенузе.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "84/5",
     "tex": "16{,}8"
    }
   ],
   "answerTex": "$16{,}8$",
   "steps": [
    "[[fig:23.fipi.A230D2]] Обозначим катеты через $AB$ и $BC$, гипотенузу — через $AC$; прямой угол при $B$. По условию $AB=21$, $BC=28$.",
    "По теореме Пифагора:",
    "$$AC^2=AB^2+BC^2=21^2+28^2=441+784=1225.$$",
    "$$AC=\\sqrt{1225}=35.$$",
    "Найдём площадь по двум катетам:",
    "$$S=\\dfrac{AB\\cdot BC}{2}=\\dfrac{21\\cdot28}{2}=294.$$",
    "Пусть $BH$ — высота к гипотенузе. Та же площадь равна $S=\\dfrac{AC\\cdot BH}{2}$, откуда:",
    "$$BH=\\dfrac{2S}{AC}=\\dfrac{2\\cdot294}{35}=16{,}8.$$"
   ],
   "fig": "23.fipi.A230D2"
  },
  {
   "id": "23.fipi.6172A7",
   "group": "right_altitude",
   "fipi": "6172A7",
   "text": "Катеты прямоугольного треугольника равны 15 и 20. Найдите высоту, проведённую к гипотенузе.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "12",
     "tex": "12"
    }
   ],
   "answerTex": "$12$",
   "steps": [
    "[[fig:23.fipi.6172A7]] Обозначим катеты через $AB$ и $BC$, гипотенузу — через $AC$; прямой угол при $B$. По условию $AB=15$, $BC=20$.",
    "По теореме Пифагора:",
    "$$AC^2=AB^2+BC^2=15^2+20^2=225+400=625.$$",
    "$$AC=\\sqrt{625}=25.$$",
    "Найдём площадь по двум катетам:",
    "$$S=\\dfrac{AB\\cdot BC}{2}=\\dfrac{15\\cdot20}{2}=150.$$",
    "Пусть $BH$ — высота к гипотенузе. Та же площадь равна $S=\\dfrac{AC\\cdot BH}{2}$, откуда:",
    "$$BH=\\dfrac{2S}{AC}=\\dfrac{2\\cdot150}{25}=12.$$"
   ],
   "fig": "23.fipi.6172A7"
  },
  {
   "id": "23.fipi.2924CE",
   "group": "right_altitude",
   "fipi": "2924CE",
   "text": "Катет и гипотенуза прямоугольного треугольника равны 21 и 75. Найдите высоту, проведённую к гипотенузе.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "504/25",
     "tex": "20{,}16"
    }
   ],
   "answerTex": "$20{,}16$",
   "steps": [
    "[[fig:23.fipi.2924CE]] Обозначим данный катет через $AB$, гипотенузу — через $AC$, второй катет — через $BC$; прямой угол при $B$. По условию $AB=21$, $AC=75$.",
    "По теореме Пифагора:",
    "$$BC^2=AC^2−AB^2=75^2−21^2=5625−441=5184.$$",
    "$$BC=\\sqrt{5184}=72.$$",
    "Найдём площадь по двум катетам:",
    "$$S=\\dfrac{AB\\cdot BC}{2}=\\dfrac{21\\cdot72}{2}=756.$$",
    "Пусть $BH$ — высота к гипотенузе. Та же площадь равна $S=\\dfrac{AC\\cdot BH}{2}$, откуда:",
    "$$BH=\\dfrac{2S}{AC}=\\dfrac{2\\cdot756}{75}=20{,}16.$$"
   ],
   "fig": "23.fipi.2924CE"
  },
  {
   "id": "23.fipi.95FF9C",
   "group": "right_altitude",
   "fipi": "95FF9C",
   "text": "Катеты прямоугольного треугольника равны 15 и 36. Найдите высоту, проведённую к гипотенузе.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "180/13",
     "tex": "\\dfrac{180}{13}"
    }
   ],
   "answerTex": "$\\dfrac{180}{13}$",
   "steps": [
    "[[fig:23.fipi.95FF9C]] Обозначим катеты через $AB$ и $BC$, гипотенузу — через $AC$; прямой угол при $B$. По условию $AB=15$, $BC=36$.",
    "По теореме Пифагора:",
    "$$AC^2=AB^2+BC^2=15^2+36^2=225+1296=1521.$$",
    "$$AC=\\sqrt{1521}=39.$$",
    "Найдём площадь по двум катетам:",
    "$$S=\\dfrac{AB\\cdot BC}{2}=\\dfrac{15\\cdot36}{2}=270.$$",
    "Пусть $BH$ — высота к гипотенузе. Та же площадь равна $S=\\dfrac{AC\\cdot BH}{2}$, откуда:",
    "$$BH=\\dfrac{2S}{AC}=\\dfrac{2\\cdot270}{39}=\\dfrac{180}{13}.$$"
   ],
   "fig": "23.fipi.95FF9C"
  },
  {
   "id": "23.fipi.8DCB6C",
   "group": "right_altitude",
   "fipi": "8DCB6C",
   "text": "Катеты прямоугольного треугольника равны 10 и 24. Найдите высоту, проведённую к гипотенузе.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "120/13",
     "tex": "\\dfrac{120}{13}"
    }
   ],
   "answerTex": "$\\dfrac{120}{13}$",
   "steps": [
    "[[fig:23.fipi.8DCB6C]] Обозначим катеты через $AB$ и $BC$, гипотенузу — через $AC$; прямой угол при $B$. По условию $AB=10$, $BC=24$.",
    "По теореме Пифагора:",
    "$$AC^2=AB^2+BC^2=10^2+24^2=100+576=676.$$",
    "$$AC=\\sqrt{676}=26.$$",
    "Найдём площадь по двум катетам:",
    "$$S=\\dfrac{AB\\cdot BC}{2}=\\dfrac{10\\cdot24}{2}=120.$$",
    "Пусть $BH$ — высота к гипотенузе. Та же площадь равна $S=\\dfrac{AC\\cdot BH}{2}$, откуда:",
    "$$BH=\\dfrac{2S}{AC}=\\dfrac{2\\cdot120}{26}=\\dfrac{120}{13}.$$"
   ],
   "fig": "23.fipi.8DCB6C"
  },
  {
   "id": "23.fipi.BE1C32",
   "group": "right_altitude",
   "fipi": "BE1C32",
   "text": "Катет и гипотенуза прямоугольного треугольника равны 35 и 125. Найдите высоту, проведённую к гипотенузе.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "168/5",
     "tex": "33{,}6"
    }
   ],
   "answerTex": "$33{,}6$",
   "steps": [
    "[[fig:23.fipi.BE1C32]] Обозначим данный катет через $AB$, гипотенузу — через $AC$, второй катет — через $BC$; прямой угол при $B$. По условию $AB=35$, $AC=125$.",
    "По теореме Пифагора:",
    "$$BC^2=AC^2−AB^2=125^2−35^2=15625−1225=14400.$$",
    "$$BC=\\sqrt{14400}=120.$$",
    "Найдём площадь по двум катетам:",
    "$$S=\\dfrac{AB\\cdot BC}{2}=\\dfrac{35\\cdot120}{2}=2100.$$",
    "Пусть $BH$ — высота к гипотенузе. Та же площадь равна $S=\\dfrac{AC\\cdot BH}{2}$, откуда:",
    "$$BH=\\dfrac{2S}{AC}=\\dfrac{2\\cdot2100}{125}=33{,}6.$$"
   ],
   "fig": "23.fipi.BE1C32"
  },
  {
   "id": "23.fipi.5BE0F9",
   "group": "triangle_parallel",
   "fipi": "5BE0F9",
   "text": "Прямая, параллельная стороне $AC$ треугольника $ABC$, пересекает стороны $AB$ и $BC$ в точках $M$ и $N$ соответственно. Найдите $BN$, если $MN = 12$, $AC = 42$, $NC = 25$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "10",
     "tex": "10"
    }
   ],
   "answerTex": "$10$",
   "steps": [
    "[[fig:23.fipi.5BE0F9]] По условию $MN=12$, $AC=42$, $NC=25$, $MN\\parallel AC$. Треугольники $BMN$ и $BAC$ подобны по двум углам: угол $B$ общий, остальные равны при параллельных прямых.",
    "Пусть $BN=x$. Так как $N$ лежит на стороне $BC$, $BC=x+25$. Пропорция соответствующих сторон:",
    "$$\\dfrac{x}{x+25}=\\dfrac{12}{42}.$$",
    "$$42x=12(x+25).$$",
    "$$(42−12)x=300.$$",
    "$$BN=x=\\dfrac{300}{30}=10.$$"
   ],
   "fig": "23.fipi.5BE0F9"
  },
  {
   "id": "23.fipi.75F77A",
   "group": "triangle_parallel",
   "fipi": "75F77A",
   "text": "Прямая, параллельная стороне $AC$ треугольника $ABC$, пересекает стороны $AB$ и $BC$ в точках $M$ и $N$ соответственно. Найдите $BN$, если $MN = 13$, $AC = 65$, $NC = 28$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "7",
     "tex": "7"
    }
   ],
   "answerTex": "$7$",
   "steps": [
    "[[fig:23.fipi.75F77A]] По условию $MN=13$, $AC=65$, $NC=28$, $MN\\parallel AC$. Треугольники $BMN$ и $BAC$ подобны по двум углам: угол $B$ общий, остальные равны при параллельных прямых.",
    "Пусть $BN=x$. Так как $N$ лежит на стороне $BC$, $BC=x+28$. Пропорция соответствующих сторон:",
    "$$\\dfrac{x}{x+28}=\\dfrac{13}{65}.$$",
    "$$65x=13(x+28).$$",
    "$$(65−13)x=364.$$",
    "$$BN=x=\\dfrac{364}{52}=7.$$"
   ],
   "fig": "23.fipi.75F77A"
  },
  {
   "id": "23.fipi.E208B7",
   "group": "triangle_parallel",
   "fipi": "E208B7",
   "text": "Прямая, параллельная стороне $AC$ треугольника $ABC$, пересекает стороны $AB$ и $BC$ в точках $M$ и $N$ соответственно. Найдите $BN$, если $MN = 17$, $AC = 51$, $NC = 32$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "16",
     "tex": "16"
    }
   ],
   "answerTex": "$16$",
   "steps": [
    "[[fig:23.fipi.E208B7]] По условию $MN=17$, $AC=51$, $NC=32$, $MN\\parallel AC$. Треугольники $BMN$ и $BAC$ подобны по двум углам: угол $B$ общий, остальные равны при параллельных прямых.",
    "Пусть $BN=x$. Так как $N$ лежит на стороне $BC$, $BC=x+32$. Пропорция соответствующих сторон:",
    "$$\\dfrac{x}{x+32}=\\dfrac{17}{51}.$$",
    "$$51x=17(x+32).$$",
    "$$(51−17)x=544.$$",
    "$$BN=x=\\dfrac{544}{34}=16.$$"
   ],
   "fig": "23.fipi.E208B7"
  },
  {
   "id": "23.fipi.7E7A22",
   "group": "triangle_parallel",
   "fipi": "7E7A22",
   "text": "Прямая, параллельная стороне $AC$ треугольника $ABC$, пересекает стороны $AB$ и $BC$ в точках $M$ и $N$ соответственно. Найдите $BN$, если $MN = 20$, $AC = 35$, $NC = 39$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "52",
     "tex": "52"
    }
   ],
   "answerTex": "$52$",
   "steps": [
    "[[fig:23.fipi.7E7A22]] По условию $MN=20$, $AC=35$, $NC=39$, $MN\\parallel AC$. Треугольники $BMN$ и $BAC$ подобны по двум углам: угол $B$ общий, остальные равны при параллельных прямых.",
    "Пусть $BN=x$. Так как $N$ лежит на стороне $BC$, $BC=x+39$. Пропорция соответствующих сторон:",
    "$$\\dfrac{x}{x+39}=\\dfrac{20}{35}.$$",
    "$$35x=20(x+39).$$",
    "$$(35−20)x=780.$$",
    "$$BN=x=\\dfrac{780}{15}=52.$$"
   ],
   "fig": "23.fipi.7E7A22"
  },
  {
   "id": "23.fipi.F5E152",
   "group": "triangle_parallel",
   "fipi": "F5E152",
   "text": "Прямая, параллельная стороне $AC$ треугольника $ABC$, пересекает стороны $AB$ и $BC$ в точках $M$ и $N$ соответственно. Найдите $BN$, если $MN = 14$, $AC = 21$, $NC = 10$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "20",
     "tex": "20"
    }
   ],
   "answerTex": "$20$",
   "steps": [
    "[[fig:23.fipi.F5E152]] По условию $MN=14$, $AC=21$, $NC=10$, $MN\\parallel AC$. Треугольники $BMN$ и $BAC$ подобны по двум углам: угол $B$ общий, остальные равны при параллельных прямых.",
    "Пусть $BN=x$. Так как $N$ лежит на стороне $BC$, $BC=x+10$. Пропорция соответствующих сторон:",
    "$$\\dfrac{x}{x+10}=\\dfrac{14}{21}.$$",
    "$$21x=14(x+10).$$",
    "$$(21−14)x=140.$$",
    "$$BN=x=\\dfrac{140}{7}=20.$$"
   ],
   "fig": "23.fipi.F5E152"
  },
  {
   "id": "23.fipi.740FCC",
   "group": "triangle_parallel",
   "fipi": "740FCC",
   "text": "Прямая, параллельная стороне $AC$ треугольника $ABC$, пересекает стороны $AB$ и $BC$ в точках $M$ и $N$ соответственно. Найдите $BN$, если $MN = 11$, $AC = 44$, $NC = 18$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "6",
     "tex": "6"
    }
   ],
   "answerTex": "$6$",
   "steps": [
    "[[fig:23.fipi.740FCC]] По условию $MN=11$, $AC=44$, $NC=18$, $MN\\parallel AC$. Треугольники $BMN$ и $BAC$ подобны по двум углам: угол $B$ общий, остальные равны при параллельных прямых.",
    "Пусть $BN=x$. Так как $N$ лежит на стороне $BC$, $BC=x+18$. Пропорция соответствующих сторон:",
    "$$\\dfrac{x}{x+18}=\\dfrac{11}{44}.$$",
    "$$44x=11(x+18).$$",
    "$$(44−11)x=198.$$",
    "$$BN=x=\\dfrac{198}{33}=6.$$"
   ],
   "fig": "23.fipi.740FCC"
  },
  {
   "id": "23.fipi.9A0CCB",
   "group": "triangle_parallel",
   "fipi": "9A0CCB",
   "text": "Прямая, параллельная стороне $AC$ треугольника $ABC$, пересекает стороны $AB$ и $BC$ в точках $M$ и $N$ соответственно. Найдите $BN$, если $MN = 15$, $AC = 25$, $NC = 22$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "33",
     "tex": "33"
    }
   ],
   "answerTex": "$33$",
   "steps": [
    "[[fig:23.fipi.9A0CCB]] По условию $MN=15$, $AC=25$, $NC=22$, $MN\\parallel AC$. Треугольники $BMN$ и $BAC$ подобны по двум углам: угол $B$ общий, остальные равны при параллельных прямых.",
    "Пусть $BN=x$. Так как $N$ лежит на стороне $BC$, $BC=x+22$. Пропорция соответствующих сторон:",
    "$$\\dfrac{x}{x+22}=\\dfrac{15}{25}.$$",
    "$$25x=15(x+22).$$",
    "$$(25−15)x=330.$$",
    "$$BN=x=\\dfrac{330}{10}=33.$$"
   ],
   "fig": "23.fipi.9A0CCB"
  },
  {
   "id": "23.fipi.591A99",
   "group": "triangle_parallel",
   "fipi": "591A99",
   "text": "Прямая, параллельная стороне $AC$ треугольника $ABC$, пересекает стороны $AB$ и $BC$ в точках $M$ и $N$ соответственно. Найдите $BN$, если $MN = 16$, $AC = 20$, $NC = 15$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "60",
     "tex": "60"
    }
   ],
   "answerTex": "$60$",
   "steps": [
    "[[fig:23.fipi.591A99]] По условию $MN=16$, $AC=20$, $NC=15$, $MN\\parallel AC$. Треугольники $BMN$ и $BAC$ подобны по двум углам: угол $B$ общий, остальные равны при параллельных прямых.",
    "Пусть $BN=x$. Так как $N$ лежит на стороне $BC$, $BC=x+15$. Пропорция соответствующих сторон:",
    "$$\\dfrac{x}{x+15}=\\dfrac{16}{20}.$$",
    "$$20x=16(x+15).$$",
    "$$(20−16)x=240.$$",
    "$$BN=x=\\dfrac{240}{4}=60.$$"
   ],
   "fig": "23.fipi.591A99"
  },
  {
   "id": "23.fipi.D344E8",
   "group": "triangle_parallel",
   "fipi": "D344E8",
   "text": "Прямая, параллельная стороне $AC$ треугольника $ABC$, пересекает стороны $AB$ и $BC$ в точках $M$ и $N$ соответственно. Найдите $BN$, если $MN = 22$, $AC = 55$, $NC = 36$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "24",
     "tex": "24"
    }
   ],
   "answerTex": "$24$",
   "steps": [
    "[[fig:23.fipi.D344E8]] По условию $MN=22$, $AC=55$, $NC=36$, $MN\\parallel AC$. Треугольники $BMN$ и $BAC$ подобны по двум углам: угол $B$ общий, остальные равны при параллельных прямых.",
    "Пусть $BN=x$. Так как $N$ лежит на стороне $BC$, $BC=x+36$. Пропорция соответствующих сторон:",
    "$$\\dfrac{x}{x+36}=\\dfrac{22}{55}.$$",
    "$$55x=22(x+36).$$",
    "$$(55−22)x=792.$$",
    "$$BN=x=\\dfrac{792}{33}=24.$$"
   ],
   "fig": "23.fipi.D344E8"
  },
  {
   "id": "23.fipi.68B434",
   "group": "triangle_parallel",
   "fipi": "68B434",
   "text": "Прямая, параллельная стороне $AC$ треугольника $ABC$, пересекает стороны $AB$ и $BC$ в точках $M$ и $N$ соответственно. Найдите $BN$, если $MN = 18$, $AC = 42$, $NC = 40$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "30",
     "tex": "30"
    }
   ],
   "answerTex": "$30$",
   "steps": [
    "[[fig:23.fipi.68B434]] По условию $MN=18$, $AC=42$, $NC=40$, $MN\\parallel AC$. Треугольники $BMN$ и $BAC$ подобны по двум углам: угол $B$ общий, остальные равны при параллельных прямых.",
    "Пусть $BN=x$. Так как $N$ лежит на стороне $BC$, $BC=x+40$. Пропорция соответствующих сторон:",
    "$$\\dfrac{x}{x+40}=\\dfrac{18}{42}.$$",
    "$$42x=18(x+40).$$",
    "$$(42−18)x=720.$$",
    "$$BN=x=\\dfrac{720}{24}=30.$$"
   ],
   "fig": "23.fipi.68B434"
  },
  {
   "id": "23.fipi.2DD84F",
   "group": "parallel_segments",
   "fipi": "2DD84F",
   "text": "Отрезки $AB$ и $DC$ лежат на параллельных прямых, а отрезки $AC$ и $BD$ пересекаются в точке $M$. Найдите $MC$, если $AB = 16$, $DC = 24$, $AC = 25$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "15",
     "tex": "15"
    }
   ],
   "answerTex": "$15$",
   "steps": [
    "[[fig:23.fipi.2DD84F]] По условию $AB=16$, $DC=24$, $AC=25$ и $AB\\parallel DC$. У треугольников $AMB$ и $CMD$ вертикальные углы при $M$ равны, а углы при $A$ и $C$ равны как накрест лежащие. Значит, треугольники подобны:",
    "$$\\dfrac{AM}{MC}=\\dfrac{AB}{DC}=\\dfrac{16}{24}.$$",
    "Пусть $MC=x$. Точка $M$ лежит между $A$ и $C$, поэтому $AM=25−x$. Подставляем в пропорцию:",
    "$$24(25−x)=16x.$$",
    "$$600=(16+24)x=40x.$$",
    "$$MC=x=\\dfrac{600}{40}=15.$$"
   ],
   "fig": "23.fipi.2DD84F"
  },
  {
   "id": "23.fipi.D6ACF3",
   "group": "parallel_segments",
   "fipi": "D6ACF3",
   "text": "Отрезки $AB$ и $DC$ лежат на параллельных прямых, а отрезки $AC$ и $BD$ пересекаются в точке $M$. Найдите $MC$, если $AB = 12$, $DC = 48$, $AC = 35$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "28",
     "tex": "28"
    }
   ],
   "answerTex": "$28$",
   "steps": [
    "[[fig:23.fipi.D6ACF3]] По условию $AB=12$, $DC=48$, $AC=35$ и $AB\\parallel DC$. У треугольников $AMB$ и $CMD$ вертикальные углы при $M$ равны, а углы при $A$ и $C$ равны как накрест лежащие. Значит, треугольники подобны:",
    "$$\\dfrac{AM}{MC}=\\dfrac{AB}{DC}=\\dfrac{12}{48}.$$",
    "Пусть $MC=x$. Точка $M$ лежит между $A$ и $C$, поэтому $AM=35−x$. Подставляем в пропорцию:",
    "$$48(35−x)=12x.$$",
    "$$1680=(12+48)x=60x.$$",
    "$$MC=x=\\dfrac{1680}{60}=28.$$"
   ],
   "fig": "23.fipi.D6ACF3"
  },
  {
   "id": "23.fipi.13C50A",
   "group": "parallel_segments",
   "fipi": "13C50A",
   "text": "Отрезки $AB$ и $DC$ лежат на параллельных прямых, а отрезки $AC$ и $BD$ пересекаются в точке $M$. Найдите $MC$, если $AB = 15$, $DC = 30$, $AC = 39$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "26",
     "tex": "26"
    }
   ],
   "answerTex": "$26$",
   "steps": [
    "[[fig:23.fipi.13C50A]] По условию $AB=15$, $DC=30$, $AC=39$ и $AB\\parallel DC$. У треугольников $AMB$ и $CMD$ вертикальные углы при $M$ равны, а углы при $A$ и $C$ равны как накрест лежащие. Значит, треугольники подобны:",
    "$$\\dfrac{AM}{MC}=\\dfrac{AB}{DC}=\\dfrac{15}{30}.$$",
    "Пусть $MC=x$. Точка $M$ лежит между $A$ и $C$, поэтому $AM=39−x$. Подставляем в пропорцию:",
    "$$30(39−x)=15x.$$",
    "$$1170=(15+30)x=45x.$$",
    "$$MC=x=\\dfrac{1170}{45}=26.$$"
   ],
   "fig": "23.fipi.13C50A"
  },
  {
   "id": "23.fipi.A9B305",
   "group": "parallel_segments",
   "fipi": "A9B305",
   "text": "Отрезки $AB$ и $DC$ лежат на параллельных прямых, а отрезки $AC$ и $BD$ пересекаются в точке $M$. Найдите $MC$, если $AB = 14$, $DC = 42$, $AC = 52$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "39",
     "tex": "39"
    }
   ],
   "answerTex": "$39$",
   "steps": [
    "[[fig:23.fipi.A9B305]] По условию $AB=14$, $DC=42$, $AC=52$ и $AB\\parallel DC$. У треугольников $AMB$ и $CMD$ вертикальные углы при $M$ равны, а углы при $A$ и $C$ равны как накрест лежащие. Значит, треугольники подобны:",
    "$$\\dfrac{AM}{MC}=\\dfrac{AB}{DC}=\\dfrac{14}{42}.$$",
    "Пусть $MC=x$. Точка $M$ лежит между $A$ и $C$, поэтому $AM=52−x$. Подставляем в пропорцию:",
    "$$42(52−x)=14x.$$",
    "$$2184=(14+42)x=56x.$$",
    "$$MC=x=\\dfrac{2184}{56}=39.$$"
   ],
   "fig": "23.fipi.A9B305"
  },
  {
   "id": "23.fipi.105572",
   "group": "parallel_segments",
   "fipi": "105572",
   "text": "Отрезки $AB$ и $DC$ лежат на параллельных прямых, а отрезки $AC$ и $BD$ пересекаются в точке $M$. Найдите $MC$, если $AB = 18$, $DC = 54$, $AC = 48$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "36",
     "tex": "36"
    }
   ],
   "answerTex": "$36$",
   "steps": [
    "[[fig:23.fipi.105572]] По условию $AB=18$, $DC=54$, $AC=48$ и $AB\\parallel DC$. У треугольников $AMB$ и $CMD$ вертикальные углы при $M$ равны, а углы при $A$ и $C$ равны как накрест лежащие. Значит, треугольники подобны:",
    "$$\\dfrac{AM}{MC}=\\dfrac{AB}{DC}=\\dfrac{18}{54}.$$",
    "Пусть $MC=x$. Точка $M$ лежит между $A$ и $C$, поэтому $AM=48−x$. Подставляем в пропорцию:",
    "$$54(48−x)=18x.$$",
    "$$2592=(18+54)x=72x.$$",
    "$$MC=x=\\dfrac{2592}{72}=36.$$"
   ],
   "fig": "23.fipi.105572"
  },
  {
   "id": "23.fipi.B5852E",
   "group": "parallel_segments",
   "fipi": "B5852E",
   "text": "Отрезки $AB$ и $DC$ лежат на параллельных прямых, а отрезки $AC$ и $BD$ пересекаются в точке $M$. Найдите $MC$, если $AB = 14$, $DC = 56$, $AC = 40$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "32",
     "tex": "32"
    }
   ],
   "answerTex": "$32$",
   "steps": [
    "[[fig:23.fipi.B5852E]] По условию $AB=14$, $DC=56$, $AC=40$ и $AB\\parallel DC$. У треугольников $AMB$ и $CMD$ вертикальные углы при $M$ равны, а углы при $A$ и $C$ равны как накрест лежащие. Значит, треугольники подобны:",
    "$$\\dfrac{AM}{MC}=\\dfrac{AB}{DC}=\\dfrac{14}{56}.$$",
    "Пусть $MC=x$. Точка $M$ лежит между $A$ и $C$, поэтому $AM=40−x$. Подставляем в пропорцию:",
    "$$56(40−x)=14x.$$",
    "$$2240=(14+56)x=70x.$$",
    "$$MC=x=\\dfrac{2240}{70}=32.$$"
   ],
   "fig": "23.fipi.B5852E"
  },
  {
   "id": "23.fipi.214395",
   "group": "parallel_segments",
   "fipi": "214395",
   "text": "Отрезки $AB$ и $DC$ лежат на параллельных прямых, а отрезки $AC$ и $BD$ пересекаются в точке $M$. Найдите $MC$, если $AB = 11$, $DC = 55$, $AC = 30$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "25",
     "tex": "25"
    }
   ],
   "answerTex": "$25$",
   "steps": [
    "[[fig:23.fipi.214395]] По условию $AB=11$, $DC=55$, $AC=30$ и $AB\\parallel DC$. У треугольников $AMB$ и $CMD$ вертикальные углы при $M$ равны, а углы при $A$ и $C$ равны как накрест лежащие. Значит, треугольники подобны:",
    "$$\\dfrac{AM}{MC}=\\dfrac{AB}{DC}=\\dfrac{11}{55}.$$",
    "Пусть $MC=x$. Точка $M$ лежит между $A$ и $C$, поэтому $AM=30−x$. Подставляем в пропорцию:",
    "$$55(30−x)=11x.$$",
    "$$1650=(11+55)x=66x.$$",
    "$$MC=x=\\dfrac{1650}{66}=25.$$"
   ],
   "fig": "23.fipi.214395"
  },
  {
   "id": "23.fipi.ACAF91",
   "group": "parallel_segments",
   "fipi": "ACAF91",
   "text": "Отрезки $AB$ и $DC$ лежат на параллельных прямых, а отрезки $AC$ и $BD$ пересекаются в точке $M$. Найдите $MC$, если $AB = 10$, $DC = 25$, $AC = 56$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "40",
     "tex": "40"
    }
   ],
   "answerTex": "$40$",
   "steps": [
    "[[fig:23.fipi.ACAF91]] По условию $AB=10$, $DC=25$, $AC=56$ и $AB\\parallel DC$. У треугольников $AMB$ и $CMD$ вертикальные углы при $M$ равны, а углы при $A$ и $C$ равны как накрест лежащие. Значит, треугольники подобны:",
    "$$\\dfrac{AM}{MC}=\\dfrac{AB}{DC}=\\dfrac{10}{25}.$$",
    "Пусть $MC=x$. Точка $M$ лежит между $A$ и $C$, поэтому $AM=56−x$. Подставляем в пропорцию:",
    "$$25(56−x)=10x.$$",
    "$$1400=(10+25)x=35x.$$",
    "$$MC=x=\\dfrac{1400}{35}=40.$$"
   ],
   "fig": "23.fipi.ACAF91"
  },
  {
   "id": "23.fipi.FDCAEE",
   "group": "parallel_segments",
   "fipi": "FDCAEE",
   "text": "Отрезки $AB$ и $DC$ лежат на параллельных прямых, а отрезки $AC$ и $BD$ пересекаются в точке $M$. Найдите $MC$, если $AB = 11$, $DC = 22$, $AC = 27$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "18",
     "tex": "18"
    }
   ],
   "answerTex": "$18$",
   "steps": [
    "[[fig:23.fipi.FDCAEE]] По условию $AB=11$, $DC=22$, $AC=27$ и $AB\\parallel DC$. У треугольников $AMB$ и $CMD$ вертикальные углы при $M$ равны, а углы при $A$ и $C$ равны как накрест лежащие. Значит, треугольники подобны:",
    "$$\\dfrac{AM}{MC}=\\dfrac{AB}{DC}=\\dfrac{11}{22}.$$",
    "Пусть $MC=x$. Точка $M$ лежит между $A$ и $C$, поэтому $AM=27−x$. Подставляем в пропорцию:",
    "$$22(27−x)=11x.$$",
    "$$594=(11+22)x=33x.$$",
    "$$MC=x=\\dfrac{594}{33}=18.$$"
   ],
   "fig": "23.fipi.FDCAEE"
  },
  {
   "id": "23.fipi.2A556B",
   "group": "parallel_segments",
   "fipi": "2A556B",
   "text": "Отрезки $AB$ и $DC$ лежат на параллельных прямых, а отрезки $AC$ и $BD$ пересекаются в точке $M$. Найдите $MC$, если $AB = 13$, $DC = 65$, $AC = 42$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "35",
     "tex": "35"
    }
   ],
   "answerTex": "$35$",
   "steps": [
    "[[fig:23.fipi.2A556B]] По условию $AB=13$, $DC=65$, $AC=42$ и $AB\\parallel DC$. У треугольников $AMB$ и $CMD$ вертикальные углы при $M$ равны, а углы при $A$ и $C$ равны как накрест лежащие. Значит, треугольники подобны:",
    "$$\\dfrac{AM}{MC}=\\dfrac{AB}{DC}=\\dfrac{13}{65}.$$",
    "Пусть $MC=x$. Точка $M$ лежит между $A$ и $C$, поэтому $AM=42−x$. Подставляем в пропорцию:",
    "$$65(42−x)=13x.$$",
    "$$2730=(13+65)x=78x.$$",
    "$$MC=x=\\dfrac{2730}{78}=35.$$"
   ],
   "fig": "23.fipi.2A556B"
  },
  {
   "id": "23.fipi.27E2F1",
   "group": "cyclic_triangle",
   "fipi": "27E2F1",
   "text": "Окружность пересекает стороны $AB$ и $AC$ треугольника $ABC$ в точках $K$ и $P$ соответственно и проходит через вершины $B$ и $C$. Найдите длину отрезка $KP$, если $AK = 18$, а сторона $AC$ в 1,2 раза больше стороны $BC$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "15",
     "tex": "15"
    }
   ],
   "answerTex": "$15$",
   "steps": [
    "[[fig:23.fipi.27E2F1]] По условию $AK=18$, а $AC=1{,}2\\,BC$. Точки $K$, $B$, $C$, $P$ лежат на одной окружности.",
    "Вписанный четырёхугольник $KBCP$ даёт $\\angle BKP+\\angle BCP=180^\\circ$. Так как $KA$ — продолжение $KB$, $\\angle AKP=180^\\circ−\\angle BKP=\\angle BCP=\\angle ACB$.",
    "Угол $KAP$ совпадает с углом $CAB$. Следовательно, треугольники $AKP$ и $ACB$ подобны по двум углам. Соответствие вершин: $A\\leftrightarrow A$, $K\\leftrightarrow C$, $P\\leftrightarrow B$.",
    "$$\\dfrac{KP}{AK}=\\dfrac{BC}{AC}=\\dfrac{1}{1{,}2}.$$",
    "$$KP=\\dfrac{AK}{1{,}2}=\\dfrac{18}{1{,}2}=15.$$"
   ],
   "fig": "23.fipi.27E2F1"
  },
  {
   "id": "23.fipi.DDE606",
   "group": "cyclic_triangle",
   "fipi": "DDE606",
   "text": "Окружность пересекает стороны $AB$ и $AC$ треугольника $ABC$ в точках $K$ и $P$ соответственно и проходит через вершины $B$ и $C$. Найдите длину отрезка $KP$, если $AP = 34$, а сторона $BC$ в 2 раза меньше стороны $AB$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "17",
     "tex": "17"
    }
   ],
   "answerTex": "$17$",
   "steps": [
    "[[fig:23.fipi.DDE606]] По условию $AP=34$, а $AB=2\\,BC$. Точки $K$, $B$, $C$, $P$ лежат на одной окружности.",
    "Вписанный четырёхугольник $KBCP$ даёт $\\angle BKP+\\angle BCP=180^\\circ$. Так как $KA$ — продолжение $KB$, $\\angle AKP=180^\\circ−\\angle BKP=\\angle BCP=\\angle ACB$.",
    "Угол $KAP$ совпадает с углом $CAB$. Следовательно, треугольники $AKP$ и $ACB$ подобны по двум углам. Соответствие вершин: $A\\leftrightarrow A$, $K\\leftrightarrow C$, $P\\leftrightarrow B$.",
    "$$\\dfrac{KP}{AP}=\\dfrac{BC}{AB}=\\dfrac{1}{2}.$$",
    "$$KP=\\dfrac{AP}{2}=\\dfrac{34}{2}=17.$$"
   ],
   "fig": "23.fipi.DDE606"
  },
  {
   "id": "23.fipi.23F177",
   "group": "cyclic_triangle",
   "fipi": "23F177",
   "text": "Окружность пересекает стороны $AB$ и $AC$ треугольника $ABC$ в точках $K$ и $P$ соответственно и проходит через вершины $B$ и $C$. Найдите длину отрезка $KP$, если $AK = 14$, а сторона $AC$ в 2 раза больше стороны $BC$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "7",
     "tex": "7"
    }
   ],
   "answerTex": "$7$",
   "steps": [
    "[[fig:23.fipi.23F177]] По условию $AK=14$, а $AC=2\\,BC$. Точки $K$, $B$, $C$, $P$ лежат на одной окружности.",
    "Вписанный четырёхугольник $KBCP$ даёт $\\angle BKP+\\angle BCP=180^\\circ$. Так как $KA$ — продолжение $KB$, $\\angle AKP=180^\\circ−\\angle BKP=\\angle BCP=\\angle ACB$.",
    "Угол $KAP$ совпадает с углом $CAB$. Следовательно, треугольники $AKP$ и $ACB$ подобны по двум углам. Соответствие вершин: $A\\leftrightarrow A$, $K\\leftrightarrow C$, $P\\leftrightarrow B$.",
    "$$\\dfrac{KP}{AK}=\\dfrac{BC}{AC}=\\dfrac{1}{2}.$$",
    "$$KP=\\dfrac{AK}{2}=\\dfrac{14}{2}=7.$$"
   ],
   "fig": "23.fipi.23F177"
  },
  {
   "id": "23.fipi.3A4E2D",
   "group": "cyclic_triangle",
   "fipi": "3A4E2D",
   "text": "Окружность пересекает стороны $AB$ и $AC$ треугольника $ABC$ в точках $K$ и $P$ соответственно и проходит через вершины $B$ и $C$. Найдите длину отрезка $KP$, если $AK = 6$, а сторона $AC$ в 1,5 раза больше стороны $BC$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "4",
     "tex": "4"
    }
   ],
   "answerTex": "$4$",
   "steps": [
    "[[fig:23.fipi.3A4E2D]] По условию $AK=6$, а $AC=1{,}5\\,BC$. Точки $K$, $B$, $C$, $P$ лежат на одной окружности.",
    "Вписанный четырёхугольник $KBCP$ даёт $\\angle BKP+\\angle BCP=180^\\circ$. Так как $KA$ — продолжение $KB$, $\\angle AKP=180^\\circ−\\angle BKP=\\angle BCP=\\angle ACB$.",
    "Угол $KAP$ совпадает с углом $CAB$. Следовательно, треугольники $AKP$ и $ACB$ подобны по двум углам. Соответствие вершин: $A\\leftrightarrow A$, $K\\leftrightarrow C$, $P\\leftrightarrow B$.",
    "$$\\dfrac{KP}{AK}=\\dfrac{BC}{AC}=\\dfrac{1}{1{,}5}.$$",
    "$$KP=\\dfrac{AK}{1{,}5}=\\dfrac{6}{1{,}5}=4.$$"
   ],
   "fig": "23.fipi.3A4E2D"
  },
  {
   "id": "23.fipi.A39656",
   "group": "cyclic_triangle",
   "fipi": "A39656",
   "text": "Окружность пересекает стороны $AB$ и $AC$ треугольника $ABC$ в точках $K$ и $P$ соответственно и проходит через вершины $B$ и $C$. Найдите длину отрезка $KP$, если $AP = 30$, а сторона $BC$ в 1,2 раза меньше стороны $AB$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "25",
     "tex": "25"
    }
   ],
   "answerTex": "$25$",
   "steps": [
    "[[fig:23.fipi.A39656]] По условию $AP=30$, а $AB=1{,}2\\,BC$. Точки $K$, $B$, $C$, $P$ лежат на одной окружности.",
    "Вписанный четырёхугольник $KBCP$ даёт $\\angle BKP+\\angle BCP=180^\\circ$. Так как $KA$ — продолжение $KB$, $\\angle AKP=180^\\circ−\\angle BKP=\\angle BCP=\\angle ACB$.",
    "Угол $KAP$ совпадает с углом $CAB$. Следовательно, треугольники $AKP$ и $ACB$ подобны по двум углам. Соответствие вершин: $A\\leftrightarrow A$, $K\\leftrightarrow C$, $P\\leftrightarrow B$.",
    "$$\\dfrac{KP}{AP}=\\dfrac{BC}{AB}=\\dfrac{1}{1{,}2}.$$",
    "$$KP=\\dfrac{AP}{1{,}2}=\\dfrac{30}{1{,}2}=25.$$"
   ],
   "fig": "23.fipi.A39656"
  },
  {
   "id": "23.fipi.AD1CCC",
   "group": "cyclic_triangle",
   "fipi": "AD1CCC",
   "text": "Окружность пересекает стороны $AB$ и $AC$ треугольника $ABC$ в точках $K$ и $P$ соответственно и проходит через вершины $B$ и $C$. Найдите длину отрезка $KP$, если $AP = 21$, а сторона $BC$ в 1,5 раза меньше стороны $AB$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "14",
     "tex": "14"
    }
   ],
   "answerTex": "$14$",
   "steps": [
    "[[fig:23.fipi.AD1CCC]] По условию $AP=21$, а $AB=1{,}5\\,BC$. Точки $K$, $B$, $C$, $P$ лежат на одной окружности.",
    "Вписанный четырёхугольник $KBCP$ даёт $\\angle BKP+\\angle BCP=180^\\circ$. Так как $KA$ — продолжение $KB$, $\\angle AKP=180^\\circ−\\angle BKP=\\angle BCP=\\angle ACB$.",
    "Угол $KAP$ совпадает с углом $CAB$. Следовательно, треугольники $AKP$ и $ACB$ подобны по двум углам. Соответствие вершин: $A\\leftrightarrow A$, $K\\leftrightarrow C$, $P\\leftrightarrow B$.",
    "$$\\dfrac{KP}{AP}=\\dfrac{BC}{AB}=\\dfrac{1}{1{,}5}.$$",
    "$$KP=\\dfrac{AP}{1{,}5}=\\dfrac{21}{1{,}5}=14.$$"
   ],
   "fig": "23.fipi.AD1CCC"
  },
  {
   "id": "23.fipi.9A2CC6",
   "group": "cyclic_triangle",
   "fipi": "9A2CC6",
   "text": "Окружность пересекает стороны $AB$ и $AC$ треугольника $ABC$ в точках $K$ и $P$ соответственно и проходит через вершины $B$ и $C$. Найдите длину отрезка $KP$, если $AP = 36$, а сторона $BC$ в 1,8 раза меньше стороны $AB$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "20",
     "tex": "20"
    }
   ],
   "answerTex": "$20$",
   "steps": [
    "[[fig:23.fipi.9A2CC6]] По условию $AP=36$, а $AB=1{,}8\\,BC$. Точки $K$, $B$, $C$, $P$ лежат на одной окружности.",
    "Вписанный четырёхугольник $KBCP$ даёт $\\angle BKP+\\angle BCP=180^\\circ$. Так как $KA$ — продолжение $KB$, $\\angle AKP=180^\\circ−\\angle BKP=\\angle BCP=\\angle ACB$.",
    "Угол $KAP$ совпадает с углом $CAB$. Следовательно, треугольники $AKP$ и $ACB$ подобны по двум углам. Соответствие вершин: $A\\leftrightarrow A$, $K\\leftrightarrow C$, $P\\leftrightarrow B$.",
    "$$\\dfrac{KP}{AP}=\\dfrac{BC}{AB}=\\dfrac{1}{1{,}8}.$$",
    "$$KP=\\dfrac{AP}{1{,}8}=\\dfrac{36}{1{,}8}=20.$$"
   ],
   "fig": "23.fipi.9A2CC6"
  },
  {
   "id": "23.fipi.E847C5",
   "group": "cyclic_triangle",
   "fipi": "E847C5",
   "text": "Окружность пересекает стороны $AB$ и $AC$ треугольника $ABC$ в точках $K$ и $P$ соответственно и проходит через вершины $B$ и $C$. Найдите длину отрезка $KP$, если $AK = 16$, а сторона $AC$ в 1,6 раза больше стороны $BC$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "10",
     "tex": "10"
    }
   ],
   "answerTex": "$10$",
   "steps": [
    "[[fig:23.fipi.E847C5]] По условию $AK=16$, а $AC=1{,}6\\,BC$. Точки $K$, $B$, $C$, $P$ лежат на одной окружности.",
    "Вписанный четырёхугольник $KBCP$ даёт $\\angle BKP+\\angle BCP=180^\\circ$. Так как $KA$ — продолжение $KB$, $\\angle AKP=180^\\circ−\\angle BKP=\\angle BCP=\\angle ACB$.",
    "Угол $KAP$ совпадает с углом $CAB$. Следовательно, треугольники $AKP$ и $ACB$ подобны по двум углам. Соответствие вершин: $A\\leftrightarrow A$, $K\\leftrightarrow C$, $P\\leftrightarrow B$.",
    "$$\\dfrac{KP}{AK}=\\dfrac{BC}{AC}=\\dfrac{1}{1{,}6}.$$",
    "$$KP=\\dfrac{AK}{1{,}6}=\\dfrac{16}{1{,}6}=10.$$"
   ],
   "fig": "23.fipi.E847C5"
  },
  {
   "id": "23.fipi.3BDDCB",
   "group": "cyclic_triangle",
   "fipi": "3BDDCB",
   "text": "Окружность пересекает стороны $AB$ и $AC$ треугольника $ABC$ в точках $K$ и $P$ соответственно и проходит через вершины $B$ и $C$. Найдите длину отрезка $KP$, если $AK = 7$, а сторона $AC$ в 1,4 раза больше стороны $BC$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "5",
     "tex": "5"
    }
   ],
   "answerTex": "$5$",
   "steps": [
    "[[fig:23.fipi.3BDDCB]] По условию $AK=7$, а $AC=1{,}4\\,BC$. Точки $K$, $B$, $C$, $P$ лежат на одной окружности.",
    "Вписанный четырёхугольник $KBCP$ даёт $\\angle BKP+\\angle BCP=180^\\circ$. Так как $KA$ — продолжение $KB$, $\\angle AKP=180^\\circ−\\angle BKP=\\angle BCP=\\angle ACB$.",
    "Угол $KAP$ совпадает с углом $CAB$. Следовательно, треугольники $AKP$ и $ACB$ подобны по двум углам. Соответствие вершин: $A\\leftrightarrow A$, $K\\leftrightarrow C$, $P\\leftrightarrow B$.",
    "$$\\dfrac{KP}{AK}=\\dfrac{BC}{AC}=\\dfrac{1}{1{,}4}.$$",
    "$$KP=\\dfrac{AK}{1{,}4}=\\dfrac{7}{1{,}4}=5.$$"
   ],
   "fig": "23.fipi.3BDDCB"
  },
  {
   "id": "23.fipi.853489",
   "group": "cyclic_triangle",
   "fipi": "853489",
   "text": "Окружность пересекает стороны $AB$ и $AC$ треугольника $ABC$ в точках $K$ и $P$ соответственно и проходит через вершины $B$ и $C$. Найдите длину отрезка $KP$, если $AP = 9$, а сторона $BC$ в 3 раза меньше стороны $AB$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "3",
     "tex": "3"
    }
   ],
   "answerTex": "$3$",
   "steps": [
    "[[fig:23.fipi.853489]] По условию $AP=9$, а $AB=3\\,BC$. Точки $K$, $B$, $C$, $P$ лежат на одной окружности.",
    "Вписанный четырёхугольник $KBCP$ даёт $\\angle BKP+\\angle BCP=180^\\circ$. Так как $KA$ — продолжение $KB$, $\\angle AKP=180^\\circ−\\angle BKP=\\angle BCP=\\angle ACB$.",
    "Угол $KAP$ совпадает с углом $CAB$. Следовательно, треугольники $AKP$ и $ACB$ подобны по двум углам. Соответствие вершин: $A\\leftrightarrow A$, $K\\leftrightarrow C$, $P\\leftrightarrow B$.",
    "$$\\dfrac{KP}{AP}=\\dfrac{BC}{AB}=\\dfrac{1}{3}.$$",
    "$$KP=\\dfrac{AP}{3}=\\dfrac{9}{3}=3.$$"
   ],
   "fig": "23.fipi.853489"
  },
  {
   "id": "23.fipi.AE3B14",
   "group": "triangle_sine",
   "fipi": "AE3B14",
   "text": "Углы $B$ и $C$ треугольника $ABC$ равны соответственно $65°$ и $85°$. Найдите $BC$, если радиус окружности, описанной около треугольника $ABC$, равен 14.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "14",
     "tex": "14"
    }
   ],
   "answerTex": "$14$",
   "steps": [
    "[[fig:23.fipi.AE3B14]] По условию $\\angle B=65^\\circ$, $\\angle C=85^\\circ$, радиус описанной окружности $R=14$. По сумме углов треугольника:",
    "$$\\angle A=180^\\circ−65^\\circ−85^\\circ=30^\\circ.$$",
    "Сторона $BC$ лежит против угла $A$. По расширенной теореме синусов:",
    "$$\\dfrac{BC}{\\sin A}=2R.$$",
    "$$BC=2R\\sin A=2\\cdot14\\cdot\\dfrac{1}{2}=14.$$"
   ],
   "fig": "23.fipi.AE3B14"
  },
  {
   "id": "23.fipi.CF802A",
   "group": "triangle_sine",
   "fipi": "CF802A",
   "text": "Углы $B$ и $C$ треугольника $ABC$ равны соответственно $72°$ и $78°$. Найдите $BC$, если радиус окружности, описанной около треугольника $ABC$, равен 17.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "17",
     "tex": "17"
    }
   ],
   "answerTex": "$17$",
   "steps": [
    "[[fig:23.fipi.CF802A]] По условию $\\angle B=72^\\circ$, $\\angle C=78^\\circ$, радиус описанной окружности $R=17$. По сумме углов треугольника:",
    "$$\\angle A=180^\\circ−72^\\circ−78^\\circ=30^\\circ.$$",
    "Сторона $BC$ лежит против угла $A$. По расширенной теореме синусов:",
    "$$\\dfrac{BC}{\\sin A}=2R.$$",
    "$$BC=2R\\sin A=2\\cdot17\\cdot\\dfrac{1}{2}=17.$$"
   ],
   "fig": "23.fipi.CF802A"
  },
  {
   "id": "23.fipi.6AFB28",
   "group": "triangle_sine",
   "fipi": "6AFB28",
   "text": "Углы $B$ и $C$ треугольника $ABC$ равны соответственно $71°$ и $79°$. Найдите $BC$, если радиус окружности, описанной около треугольника $ABC$, равен 8.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "8",
     "tex": "8"
    }
   ],
   "answerTex": "$8$",
   "steps": [
    "[[fig:23.fipi.6AFB28]] По условию $\\angle B=71^\\circ$, $\\angle C=79^\\circ$, радиус описанной окружности $R=8$. По сумме углов треугольника:",
    "$$\\angle A=180^\\circ−71^\\circ−79^\\circ=30^\\circ.$$",
    "Сторона $BC$ лежит против угла $A$. По расширенной теореме синусов:",
    "$$\\dfrac{BC}{\\sin A}=2R.$$",
    "$$BC=2R\\sin A=2\\cdot8\\cdot\\dfrac{1}{2}=8.$$"
   ],
   "fig": "23.fipi.6AFB28"
  },
  {
   "id": "23.fipi.CF7752",
   "group": "triangle_sine",
   "fipi": "CF7752",
   "text": "Углы $B$ и $C$ треугольника $ABC$ равны соответственно $67°$ и $83°$. Найдите $BC$, если радиус окружности, описанной около треугольника $ABC$, равен 16.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "16",
     "tex": "16"
    }
   ],
   "answerTex": "$16$",
   "steps": [
    "[[fig:23.fipi.CF7752]] По условию $\\angle B=67^\\circ$, $\\angle C=83^\\circ$, радиус описанной окружности $R=16$. По сумме углов треугольника:",
    "$$\\angle A=180^\\circ−67^\\circ−83^\\circ=30^\\circ.$$",
    "Сторона $BC$ лежит против угла $A$. По расширенной теореме синусов:",
    "$$\\dfrac{BC}{\\sin A}=2R.$$",
    "$$BC=2R\\sin A=2\\cdot16\\cdot\\dfrac{1}{2}=16.$$"
   ],
   "fig": "23.fipi.CF7752"
  },
  {
   "id": "23.fipi.DC2396",
   "group": "triangle_sine",
   "fipi": "DC2396",
   "text": "Углы $B$ и $C$ треугольника $ABC$ равны соответственно $63°$ и $87°$. Найдите $BC$, если радиус окружности, описанной около треугольника $ABC$, равен 11.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "11",
     "tex": "11"
    }
   ],
   "answerTex": "$11$",
   "steps": [
    "[[fig:23.fipi.DC2396]] По условию $\\angle B=63^\\circ$, $\\angle C=87^\\circ$, радиус описанной окружности $R=11$. По сумме углов треугольника:",
    "$$\\angle A=180^\\circ−63^\\circ−87^\\circ=30^\\circ.$$",
    "Сторона $BC$ лежит против угла $A$. По расширенной теореме синусов:",
    "$$\\dfrac{BC}{\\sin A}=2R.$$",
    "$$BC=2R\\sin A=2\\cdot11\\cdot\\dfrac{1}{2}=11.$$"
   ],
   "fig": "23.fipi.DC2396"
  },
  {
   "id": "23.fipi.18FAEE",
   "group": "triangle_sine",
   "fipi": "18FAEE",
   "text": "Углы $B$ и $C$ треугольника $ABC$ равны соответственно $64°$ и $86°$. Найдите $BC$, если радиус окружности, описанной около треугольника $ABC$, равен 13.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "13",
     "tex": "13"
    }
   ],
   "answerTex": "$13$",
   "steps": [
    "[[fig:23.fipi.18FAEE]] По условию $\\angle B=64^\\circ$, $\\angle C=86^\\circ$, радиус описанной окружности $R=13$. По сумме углов треугольника:",
    "$$\\angle A=180^\\circ−64^\\circ−86^\\circ=30^\\circ.$$",
    "Сторона $BC$ лежит против угла $A$. По расширенной теореме синусов:",
    "$$\\dfrac{BC}{\\sin A}=2R.$$",
    "$$BC=2R\\sin A=2\\cdot13\\cdot\\dfrac{1}{2}=13.$$"
   ],
   "fig": "23.fipi.18FAEE"
  },
  {
   "id": "23.fipi.64DBE8",
   "group": "triangle_sine",
   "fipi": "64DBE8",
   "text": "Углы $B$ и $C$ треугольника $ABC$ равны соответственно $61°$ и $89°$. Найдите $BC$, если радиус окружности, описанной около треугольника $ABC$, равен 10.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "10",
     "tex": "10"
    }
   ],
   "answerTex": "$10$",
   "steps": [
    "[[fig:23.fipi.64DBE8]] По условию $\\angle B=61^\\circ$, $\\angle C=89^\\circ$, радиус описанной окружности $R=10$. По сумме углов треугольника:",
    "$$\\angle A=180^\\circ−61^\\circ−89^\\circ=30^\\circ.$$",
    "Сторона $BC$ лежит против угла $A$. По расширенной теореме синусов:",
    "$$\\dfrac{BC}{\\sin A}=2R.$$",
    "$$BC=2R\\sin A=2\\cdot10\\cdot\\dfrac{1}{2}=10.$$"
   ],
   "fig": "23.fipi.64DBE8"
  },
  {
   "id": "23.fipi.E5A864",
   "group": "triangle_sine",
   "fipi": "E5A864",
   "text": "Углы $B$ и $C$ треугольника $ABC$ равны соответственно $66°$ и $84°$. Найдите $BC$, если радиус окружности, описанной около треугольника $ABC$, равен 15.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "15",
     "tex": "15"
    }
   ],
   "answerTex": "$15$",
   "steps": [
    "[[fig:23.fipi.E5A864]] По условию $\\angle B=66^\\circ$, $\\angle C=84^\\circ$, радиус описанной окружности $R=15$. По сумме углов треугольника:",
    "$$\\angle A=180^\\circ−66^\\circ−84^\\circ=30^\\circ.$$",
    "Сторона $BC$ лежит против угла $A$. По расширенной теореме синусов:",
    "$$\\dfrac{BC}{\\sin A}=2R.$$",
    "$$BC=2R\\sin A=2\\cdot15\\cdot\\dfrac{1}{2}=15.$$"
   ],
   "fig": "23.fipi.E5A864"
  },
  {
   "id": "23.fipi.A4813D",
   "group": "triangle_sine",
   "fipi": "A4813D",
   "text": "Углы $B$ и $C$ треугольника $ABC$ равны соответственно $73°$ и $77°$. Найдите $BC$, если радиус окружности, описанной около треугольника $ABC$, равен 9.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "9",
     "tex": "9"
    }
   ],
   "answerTex": "$9$",
   "steps": [
    "[[fig:23.fipi.A4813D]] По условию $\\angle B=73^\\circ$, $\\angle C=77^\\circ$, радиус описанной окружности $R=9$. По сумме углов треугольника:",
    "$$\\angle A=180^\\circ−73^\\circ−77^\\circ=30^\\circ.$$",
    "Сторона $BC$ лежит против угла $A$. По расширенной теореме синусов:",
    "$$\\dfrac{BC}{\\sin A}=2R.$$",
    "$$BC=2R\\sin A=2\\cdot9\\cdot\\dfrac{1}{2}=9.$$"
   ],
   "fig": "23.fipi.A4813D"
  },
  {
   "id": "23.fipi.FC2D84",
   "group": "triangle_sine",
   "fipi": "FC2D84",
   "text": "Углы $B$ и $C$ треугольника $ABC$ равны соответственно $62°$ и $88°$. Найдите $BC$, если радиус окружности, описанной около треугольника $ABC$, равен 12.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "12",
     "tex": "12"
    }
   ],
   "answerTex": "$12$",
   "steps": [
    "[[fig:23.fipi.FC2D84]] По условию $\\angle B=62^\\circ$, $\\angle C=88^\\circ$, радиус описанной окружности $R=12$. По сумме углов треугольника:",
    "$$\\angle A=180^\\circ−62^\\circ−88^\\circ=30^\\circ.$$",
    "Сторона $BC$ лежит против угла $A$. По расширенной теореме синусов:",
    "$$\\dfrac{BC}{\\sin A}=2R.$$",
    "$$BC=2R\\sin A=2\\cdot12\\cdot\\dfrac{1}{2}=12.$$"
   ],
   "fig": "23.fipi.FC2D84"
  },
  {
   "id": "23.fipi.5A2C47",
   "group": "trapezoid_bisectors",
   "fipi": "5A2C47",
   "text": "Биссектрисы углов $A$ и $B$ при боковой стороне $AB$ трапеции $ABCD$ пересекаются в точке $F$. Найдите $AB$, если $AF = 32$, $BF = 24$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "40",
     "tex": "40"
    }
   ],
   "answerTex": "$40$",
   "steps": [
    "[[fig:23.fipi.5A2C47]] По условию $AF=32$, $BF=24$; $AF$ и $BF$ — биссектрисы углов при боковой стороне $AB$. Так как основания трапеции параллельны:",
    "$$\\angle BAD+\\angle ABC=180^\\circ.$$",
    "$$\\angle BAF+\\angle ABF=\\dfrac{180^\\circ}{2}=90^\\circ.$$",
    "По сумме углов треугольника $ABF$ получаем $\\angle AFB=90^\\circ$. По теореме Пифагора:",
    "$$AB^2=AF^2+BF^2=32^2+24^2=1024+576=1600.$$",
    "$$AB=\\sqrt{1600}=40.$$"
   ],
   "fig": "23.fipi.5A2C47"
  },
  {
   "id": "23.fipi.AB214A",
   "group": "trapezoid_bisectors",
   "fipi": "AB214A",
   "text": "Биссектрисы углов $A$ и $B$ при боковой стороне $AB$ трапеции $ABCD$ пересекаются в точке $F$. Найдите $AB$, если $AF = 24$, $BF = 7$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "25",
     "tex": "25"
    }
   ],
   "answerTex": "$25$",
   "steps": [
    "[[fig:23.fipi.AB214A]] По условию $AF=24$, $BF=7$; $AF$ и $BF$ — биссектрисы углов при боковой стороне $AB$. Так как основания трапеции параллельны:",
    "$$\\angle BAD+\\angle ABC=180^\\circ.$$",
    "$$\\angle BAF+\\angle ABF=\\dfrac{180^\\circ}{2}=90^\\circ.$$",
    "По сумме углов треугольника $ABF$ получаем $\\angle AFB=90^\\circ$. По теореме Пифагора:",
    "$$AB^2=AF^2+BF^2=24^2+7^2=576+49=625.$$",
    "$$AB=\\sqrt{625}=25.$$"
   ],
   "fig": "23.fipi.AB214A"
  },
  {
   "id": "23.fipi.96E347",
   "group": "trapezoid_bisectors",
   "fipi": "96E347",
   "text": "Биссектрисы углов $A$ и $B$ при боковой стороне $AB$ трапеции $ABCD$ пересекаются в точке $F$. Найдите $AB$, если $AF = 12$, $BF = 5$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "13",
     "tex": "13"
    }
   ],
   "answerTex": "$13$",
   "steps": [
    "[[fig:23.fipi.96E347]] По условию $AF=12$, $BF=5$; $AF$ и $BF$ — биссектрисы углов при боковой стороне $AB$. Так как основания трапеции параллельны:",
    "$$\\angle BAD+\\angle ABC=180^\\circ.$$",
    "$$\\angle BAF+\\angle ABF=\\dfrac{180^\\circ}{2}=90^\\circ.$$",
    "По сумме углов треугольника $ABF$ получаем $\\angle AFB=90^\\circ$. По теореме Пифагора:",
    "$$AB^2=AF^2+BF^2=12^2+5^2=144+25=169.$$",
    "$$AB=\\sqrt{169}=13.$$"
   ],
   "fig": "23.fipi.96E347"
  },
  {
   "id": "23.fipi.4C7923",
   "group": "trapezoid_bisectors",
   "fipi": "4C7923",
   "text": "Биссектрисы углов $A$ и $B$ при боковой стороне $AB$ трапеции $ABCD$ пересекаются в точке $F$. Найдите $AB$, если $AF = 15$, $BF = 8$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "17",
     "tex": "17"
    }
   ],
   "answerTex": "$17$",
   "steps": [
    "[[fig:23.fipi.4C7923]] По условию $AF=15$, $BF=8$; $AF$ и $BF$ — биссектрисы углов при боковой стороне $AB$. Так как основания трапеции параллельны:",
    "$$\\angle BAD+\\angle ABC=180^\\circ.$$",
    "$$\\angle BAF+\\angle ABF=\\dfrac{180^\\circ}{2}=90^\\circ.$$",
    "По сумме углов треугольника $ABF$ получаем $\\angle AFB=90^\\circ$. По теореме Пифагора:",
    "$$AB^2=AF^2+BF^2=15^2+8^2=225+64=289.$$",
    "$$AB=\\sqrt{289}=17.$$"
   ],
   "fig": "23.fipi.4C7923"
  },
  {
   "id": "23.fipi.6AD95A",
   "group": "trapezoid_bisectors",
   "fipi": "6AD95A",
   "text": "Биссектрисы углов $A$ и $B$ при боковой стороне $AB$ трапеции $ABCD$ пересекаются в точке $F$. Найдите $AB$, если $AF = 24$, $BF = 10$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "26",
     "tex": "26"
    }
   ],
   "answerTex": "$26$",
   "steps": [
    "[[fig:23.fipi.6AD95A]] По условию $AF=24$, $BF=10$; $AF$ и $BF$ — биссектрисы углов при боковой стороне $AB$. Так как основания трапеции параллельны:",
    "$$\\angle BAD+\\angle ABC=180^\\circ.$$",
    "$$\\angle BAF+\\angle ABF=\\dfrac{180^\\circ}{2}=90^\\circ.$$",
    "По сумме углов треугольника $ABF$ получаем $\\angle AFB=90^\\circ$. По теореме Пифагора:",
    "$$AB^2=AF^2+BF^2=24^2+10^2=576+100=676.$$",
    "$$AB=\\sqrt{676}=26.$$"
   ],
   "fig": "23.fipi.6AD95A"
  },
  {
   "id": "23.fipi.9599CF",
   "group": "trapezoid_bisectors",
   "fipi": "9599CF",
   "text": "Биссектрисы углов $A$ и $B$ при боковой стороне $AB$ трапеции $ABCD$ пересекаются в точке $F$. Найдите $AB$, если $AF = 12$, $BF = 9$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "15",
     "tex": "15"
    }
   ],
   "answerTex": "$15$",
   "steps": [
    "[[fig:23.fipi.9599CF]] По условию $AF=12$, $BF=9$; $AF$ и $BF$ — биссектрисы углов при боковой стороне $AB$. Так как основания трапеции параллельны:",
    "$$\\angle BAD+\\angle ABC=180^\\circ.$$",
    "$$\\angle BAF+\\angle ABF=\\dfrac{180^\\circ}{2}=90^\\circ.$$",
    "По сумме углов треугольника $ABF$ получаем $\\angle AFB=90^\\circ$. По теореме Пифагора:",
    "$$AB^2=AF^2+BF^2=12^2+9^2=144+81=225.$$",
    "$$AB=\\sqrt{225}=15.$$"
   ],
   "fig": "23.fipi.9599CF"
  },
  {
   "id": "23.fipi.DD7C92",
   "group": "trapezoid_bisectors",
   "fipi": "DD7C92",
   "text": "Биссектрисы углов $A$ и $B$ при боковой стороне $AB$ трапеции $ABCD$ пересекаются в точке $F$. Найдите $AB$, если $AF = 24$, $BF = 18$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "30",
     "tex": "30"
    }
   ],
   "answerTex": "$30$",
   "steps": [
    "[[fig:23.fipi.DD7C92]] По условию $AF=24$, $BF=18$; $AF$ и $BF$ — биссектрисы углов при боковой стороне $AB$. Так как основания трапеции параллельны:",
    "$$\\angle BAD+\\angle ABC=180^\\circ.$$",
    "$$\\angle BAF+\\angle ABF=\\dfrac{180^\\circ}{2}=90^\\circ.$$",
    "По сумме углов треугольника $ABF$ получаем $\\angle AFB=90^\\circ$. По теореме Пифагора:",
    "$$AB^2=AF^2+BF^2=24^2+18^2=576+324=900.$$",
    "$$AB=\\sqrt{900}=30.$$"
   ],
   "fig": "23.fipi.DD7C92"
  },
  {
   "id": "23.fipi.92BF9C",
   "group": "trapezoid_bisectors",
   "fipi": "92BF9C",
   "text": "Биссектрисы углов $A$ и $B$ при боковой стороне $AB$ трапеции $ABCD$ пересекаются в точке $F$. Найдите $AB$, если $AF = 16$, $BF = 12$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "20",
     "tex": "20"
    }
   ],
   "answerTex": "$20$",
   "steps": [
    "[[fig:23.fipi.92BF9C]] По условию $AF=16$, $BF=12$; $AF$ и $BF$ — биссектрисы углов при боковой стороне $AB$. Так как основания трапеции параллельны:",
    "$$\\angle BAD+\\angle ABC=180^\\circ.$$",
    "$$\\angle BAF+\\angle ABF=\\dfrac{180^\\circ}{2}=90^\\circ.$$",
    "По сумме углов треугольника $ABF$ получаем $\\angle AFB=90^\\circ$. По теореме Пифагора:",
    "$$AB^2=AF^2+BF^2=16^2+12^2=256+144=400.$$",
    "$$AB=\\sqrt{400}=20.$$"
   ],
   "fig": "23.fipi.92BF9C"
  },
  {
   "id": "23.fipi.248EE7",
   "group": "trapezoid_bisectors",
   "fipi": "248EE7",
   "text": "Биссектрисы углов $A$ и $B$ при боковой стороне $AB$ трапеции $ABCD$ пересекаются в точке $F$. Найдите $AB$, если $AF = 21$, $BF = 20$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "29",
     "tex": "29"
    }
   ],
   "answerTex": "$29$",
   "steps": [
    "[[fig:23.fipi.248EE7]] По условию $AF=21$, $BF=20$; $AF$ и $BF$ — биссектрисы углов при боковой стороне $AB$. Так как основания трапеции параллельны:",
    "$$\\angle BAD+\\angle ABC=180^\\circ.$$",
    "$$\\angle BAF+\\angle ABF=\\dfrac{180^\\circ}{2}=90^\\circ.$$",
    "По сумме углов треугольника $ABF$ получаем $\\angle AFB=90^\\circ$. По теореме Пифагора:",
    "$$AB^2=AF^2+BF^2=21^2+20^2=441+400=841.$$",
    "$$AB=\\sqrt{841}=29.$$"
   ],
   "fig": "23.fipi.248EE7"
  },
  {
   "id": "23.fipi.1EA262",
   "group": "trapezoid_bisectors",
   "fipi": "1EA262",
   "text": "Биссектрисы углов $A$ и $B$ при боковой стороне $AB$ трапеции $ABCD$ пересекаются в точке $F$. Найдите $AB$, если $AF = 20$, $BF = 15$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "25",
     "tex": "25"
    }
   ],
   "answerTex": "$25$",
   "steps": [
    "[[fig:23.fipi.1EA262]] По условию $AF=20$, $BF=15$; $AF$ и $BF$ — биссектрисы углов при боковой стороне $AB$. Так как основания трапеции параллельны:",
    "$$\\angle BAD+\\angle ABC=180^\\circ.$$",
    "$$\\angle BAF+\\angle ABF=\\dfrac{180^\\circ}{2}=90^\\circ.$$",
    "По сумме углов треугольника $ABF$ получаем $\\angle AFB=90^\\circ$. По теореме Пифагора:",
    "$$AB^2=AF^2+BF^2=20^2+15^2=400+225=625.$$",
    "$$AB=\\sqrt{625}=25.$$"
   ],
   "fig": "23.fipi.1EA262"
  },
  {
   "id": "23.fipi.55CB45",
   "group": "trapezoid_parallel",
   "fipi": "55CB45",
   "text": "Прямая, параллельная основаниям трапеции $ABCD$, пересекает её боковые стороны $AB$ и $CD$ в точках $E$ и $F$ соответственно. Найдите длину отрезка $EF$, если $AD = 42$, $BC = 14$, $CF:DF = 4:3$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "30",
     "tex": "30"
    }
   ],
   "answerTex": "$30$",
   "steps": [
    "[[fig:23.fipi.55CB45]] По условию $AD=42$, $BC=14$, $CF:DF=4:3$. Проведём $CG\\parallel AB$ до основания $AD$; обозначим $T=CG\\cap EF$.",
    "Четырёхугольники $ABCG$ и $EBCT$ — параллелограммы: их противоположные стороны попарно параллельны. Поэтому $AG=ET=BC=14$.",
    "$$GD=AD−AG=42−14=28.$$",
    "$$\\dfrac{CF}{CD}=\\dfrac{CF}{CF+FD}=\\dfrac{4}{4+3}=\\dfrac{4}{7}.$$",
    "Так как $TF\\parallel GD$, треугольники $CTF$ и $CGD$ подобны по двум углам. Тогда:",
    "$$TF=GD\\cdot\\dfrac{CF}{CD}=28\\cdot\\dfrac{4}{7}=16.$$",
    "$$EF=ET+TF=14+16=30.$$"
   ],
   "fig": "23.fipi.55CB45"
  },
  {
   "id": "23.fipi.DCE2BA",
   "group": "trapezoid_parallel",
   "fipi": "DCE2BA",
   "text": "Прямая, параллельная основаниям трапеции $ABCD$, пересекает её боковые стороны $AB$ и $CD$ в точках $E$ и $F$ соответственно. Найдите длину отрезка $EF$, если $AD = 25$, $BC = 15$, $CF:DF = 3:2$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "21",
     "tex": "21"
    }
   ],
   "answerTex": "$21$",
   "steps": [
    "[[fig:23.fipi.DCE2BA]] По условию $AD=25$, $BC=15$, $CF:DF=3:2$. Проведём $CG\\parallel AB$ до основания $AD$; обозначим $T=CG\\cap EF$.",
    "Четырёхугольники $ABCG$ и $EBCT$ — параллелограммы: их противоположные стороны попарно параллельны. Поэтому $AG=ET=BC=15$.",
    "$$GD=AD−AG=25−15=10.$$",
    "$$\\dfrac{CF}{CD}=\\dfrac{CF}{CF+FD}=\\dfrac{3}{3+2}=\\dfrac{3}{5}.$$",
    "Так как $TF\\parallel GD$, треугольники $CTF$ и $CGD$ подобны по двум углам. Тогда:",
    "$$TF=GD\\cdot\\dfrac{CF}{CD}=10\\cdot\\dfrac{3}{5}=6.$$",
    "$$EF=ET+TF=15+6=21.$$"
   ],
   "fig": "23.fipi.DCE2BA"
  },
  {
   "id": "23.fipi.292E1E",
   "group": "trapezoid_parallel",
   "fipi": "292E1E",
   "text": "Прямая, параллельная основаниям трапеции $ABCD$, пересекает её боковые стороны $AB$ и $CD$ в точках $E$ и $F$ соответственно. Найдите длину отрезка $EF$, если $AD = 45$, $BC = 27$, $CF:DF = 5:4$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "37",
     "tex": "37"
    }
   ],
   "answerTex": "$37$",
   "steps": [
    "[[fig:23.fipi.292E1E]] По условию $AD=45$, $BC=27$, $CF:DF=5:4$. Проведём $CG\\parallel AB$ до основания $AD$; обозначим $T=CG\\cap EF$.",
    "Четырёхугольники $ABCG$ и $EBCT$ — параллелограммы: их противоположные стороны попарно параллельны. Поэтому $AG=ET=BC=27$.",
    "$$GD=AD−AG=45−27=18.$$",
    "$$\\dfrac{CF}{CD}=\\dfrac{CF}{CF+FD}=\\dfrac{5}{5+4}=\\dfrac{5}{9}.$$",
    "Так как $TF\\parallel GD$, треугольники $CTF$ и $CGD$ подобны по двум углам. Тогда:",
    "$$TF=GD\\cdot\\dfrac{CF}{CD}=18\\cdot\\dfrac{5}{9}=10.$$",
    "$$EF=ET+TF=27+10=37.$$"
   ],
   "fig": "23.fipi.292E1E"
  },
  {
   "id": "23.fipi.3D72D5",
   "group": "trapezoid_parallel",
   "fipi": "3D72D5",
   "text": "Прямая, параллельная основаниям трапеции $ABCD$, пересекает её боковые стороны $AB$ и $CD$ в точках $E$ и $F$ соответственно. Найдите длину отрезка $EF$, если $AD = 48$, $BC = 16$, $CF:DF = 5:3$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "36",
     "tex": "36"
    }
   ],
   "answerTex": "$36$",
   "steps": [
    "[[fig:23.fipi.3D72D5]] По условию $AD=48$, $BC=16$, $CF:DF=5:3$. Проведём $CG\\parallel AB$ до основания $AD$; обозначим $T=CG\\cap EF$.",
    "Четырёхугольники $ABCG$ и $EBCT$ — параллелограммы: их противоположные стороны попарно параллельны. Поэтому $AG=ET=BC=16$.",
    "$$GD=AD−AG=48−16=32.$$",
    "$$\\dfrac{CF}{CD}=\\dfrac{CF}{CF+FD}=\\dfrac{5}{5+3}=\\dfrac{5}{8}.$$",
    "Так как $TF\\parallel GD$, треугольники $CTF$ и $CGD$ подобны по двум углам. Тогда:",
    "$$TF=GD\\cdot\\dfrac{CF}{CD}=32\\cdot\\dfrac{5}{8}=20.$$",
    "$$EF=ET+TF=16+20=36.$$"
   ],
   "fig": "23.fipi.3D72D5"
  },
  {
   "id": "23.fipi.5D0CC5",
   "group": "trapezoid_parallel",
   "fipi": "5D0CC5",
   "text": "Прямая, параллельная основаниям трапеции $ABCD$, пересекает её боковые стороны $AB$ и $CD$ в точках $E$ и $F$ соответственно. Найдите длину отрезка $EF$, если $AD = 33$, $BC = 18$, $CF:DF = 2:1$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "28",
     "tex": "28"
    }
   ],
   "answerTex": "$28$",
   "steps": [
    "[[fig:23.fipi.5D0CC5]] По условию $AD=33$, $BC=18$, $CF:DF=2:1$. Проведём $CG\\parallel AB$ до основания $AD$; обозначим $T=CG\\cap EF$.",
    "Четырёхугольники $ABCG$ и $EBCT$ — параллелограммы: их противоположные стороны попарно параллельны. Поэтому $AG=ET=BC=18$.",
    "$$GD=AD−AG=33−18=15.$$",
    "$$\\dfrac{CF}{CD}=\\dfrac{CF}{CF+FD}=\\dfrac{2}{2+1}=\\dfrac{2}{3}.$$",
    "Так как $TF\\parallel GD$, треугольники $CTF$ и $CGD$ подобны по двум углам. Тогда:",
    "$$TF=GD\\cdot\\dfrac{CF}{CD}=15\\cdot\\dfrac{2}{3}=10.$$",
    "$$EF=ET+TF=18+10=28.$$"
   ],
   "fig": "23.fipi.5D0CC5"
  },
  {
   "id": "23.fipi.C2A1CF",
   "group": "trapezoid_parallel",
   "fipi": "C2A1CF",
   "text": "Прямая, параллельная основаниям трапеции $ABCD$, пересекает её боковые стороны $AB$ и $CD$ в точках $E$ и $F$ соответственно. Найдите длину отрезка $EF$, если $AD = 35$, $BC = 21$, $CF:DF = 5:2$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "31",
     "tex": "31"
    }
   ],
   "answerTex": "$31$",
   "steps": [
    "[[fig:23.fipi.C2A1CF]] По условию $AD=35$, $BC=21$, $CF:DF=5:2$. Проведём $CG\\parallel AB$ до основания $AD$; обозначим $T=CG\\cap EF$.",
    "Четырёхугольники $ABCG$ и $EBCT$ — параллелограммы: их противоположные стороны попарно параллельны. Поэтому $AG=ET=BC=21$.",
    "$$GD=AD−AG=35−21=14.$$",
    "$$\\dfrac{CF}{CD}=\\dfrac{CF}{CF+FD}=\\dfrac{5}{5+2}=\\dfrac{5}{7}.$$",
    "Так как $TF\\parallel GD$, треугольники $CTF$ и $CGD$ подобны по двум углам. Тогда:",
    "$$TF=GD\\cdot\\dfrac{CF}{CD}=14\\cdot\\dfrac{5}{7}=10.$$",
    "$$EF=ET+TF=21+10=31.$$"
   ],
   "fig": "23.fipi.C2A1CF"
  },
  {
   "id": "23.fipi.B53A99",
   "group": "trapezoid_parallel",
   "fipi": "B53A99",
   "text": "Прямая, параллельная основаниям трапеции $ABCD$, пересекает её боковые стороны $AB$ и $CD$ в точках $E$ и $F$ соответственно. Найдите длину отрезка $EF$, если $AD = 36$, $BC = 18$, $CF:DF = 7:2$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "32",
     "tex": "32"
    }
   ],
   "answerTex": "$32$",
   "steps": [
    "[[fig:23.fipi.B53A99]] По условию $AD=36$, $BC=18$, $CF:DF=7:2$. Проведём $CG\\parallel AB$ до основания $AD$; обозначим $T=CG\\cap EF$.",
    "Четырёхугольники $ABCG$ и $EBCT$ — параллелограммы: их противоположные стороны попарно параллельны. Поэтому $AG=ET=BC=18$.",
    "$$GD=AD−AG=36−18=18.$$",
    "$$\\dfrac{CF}{CD}=\\dfrac{CF}{CF+FD}=\\dfrac{7}{7+2}=\\dfrac{7}{9}.$$",
    "Так как $TF\\parallel GD$, треугольники $CTF$ и $CGD$ подобны по двум углам. Тогда:",
    "$$TF=GD\\cdot\\dfrac{CF}{CD}=18\\cdot\\dfrac{7}{9}=14.$$",
    "$$EF=ET+TF=18+14=32.$$"
   ],
   "fig": "23.fipi.B53A99"
  },
  {
   "id": "23.fipi.D90C6D",
   "group": "trapezoid_parallel",
   "fipi": "D90C6D",
   "text": "Прямая, параллельная основаниям трапеции $ABCD$, пересекает её боковые стороны $AB$ и $CD$ в точках $E$ и $F$ соответственно. Найдите длину отрезка $EF$, если $AD = 45$, $BC = 20$, $CF:DF = 4:1$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "40",
     "tex": "40"
    }
   ],
   "answerTex": "$40$",
   "steps": [
    "[[fig:23.fipi.D90C6D]] По условию $AD=45$, $BC=20$, $CF:DF=4:1$. Проведём $CG\\parallel AB$ до основания $AD$; обозначим $T=CG\\cap EF$.",
    "Четырёхугольники $ABCG$ и $EBCT$ — параллелограммы: их противоположные стороны попарно параллельны. Поэтому $AG=ET=BC=20$.",
    "$$GD=AD−AG=45−20=25.$$",
    "$$\\dfrac{CF}{CD}=\\dfrac{CF}{CF+FD}=\\dfrac{4}{4+1}=\\dfrac{4}{5}.$$",
    "Так как $TF\\parallel GD$, треугольники $CTF$ и $CGD$ подобны по двум углам. Тогда:",
    "$$TF=GD\\cdot\\dfrac{CF}{CD}=25\\cdot\\dfrac{4}{5}=20.$$",
    "$$EF=ET+TF=20+20=40.$$"
   ],
   "fig": "23.fipi.D90C6D"
  },
  {
   "id": "23.fipi.60A16B",
   "group": "trapezoid_parallel",
   "fipi": "60A16B",
   "text": "Прямая, параллельная основаниям трапеции $ABCD$, пересекает её боковые стороны $AB$ и $CD$ в точках $E$ и $F$ соответственно. Найдите длину отрезка $EF$, если $AD = 50$, $BC = 30$, $CF:DF = 7:3$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "44",
     "tex": "44"
    }
   ],
   "answerTex": "$44$",
   "steps": [
    "[[fig:23.fipi.60A16B]] По условию $AD=50$, $BC=30$, $CF:DF=7:3$. Проведём $CG\\parallel AB$ до основания $AD$; обозначим $T=CG\\cap EF$.",
    "Четырёхугольники $ABCG$ и $EBCT$ — параллелограммы: их противоположные стороны попарно параллельны. Поэтому $AG=ET=BC=30$.",
    "$$GD=AD−AG=50−30=20.$$",
    "$$\\dfrac{CF}{CD}=\\dfrac{CF}{CF+FD}=\\dfrac{7}{7+3}=\\dfrac{7}{10}.$$",
    "Так как $TF\\parallel GD$, треугольники $CTF$ и $CGD$ подобны по двум углам. Тогда:",
    "$$TF=GD\\cdot\\dfrac{CF}{CD}=20\\cdot\\dfrac{7}{10}=14.$$",
    "$$EF=ET+TF=30+14=44.$$"
   ],
   "fig": "23.fipi.60A16B"
  },
  {
   "id": "23.fipi.89A535",
   "group": "trapezoid_parallel",
   "fipi": "89A535",
   "text": "Прямая, параллельная основаниям трапеции $ABCD$, пересекает её боковые стороны $AB$ и $CD$ в точках $E$ и $F$ соответственно. Найдите длину отрезка $EF$, если $AD = 44$, $BC = 24$, $CF:DF = 3:1$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "39",
     "tex": "39"
    }
   ],
   "answerTex": "$39$",
   "steps": [
    "[[fig:23.fipi.89A535]] По условию $AD=44$, $BC=24$, $CF:DF=3:1$. Проведём $CG\\parallel AB$ до основания $AD$; обозначим $T=CG\\cap EF$.",
    "Четырёхугольники $ABCG$ и $EBCT$ — параллелограммы: их противоположные стороны попарно параллельны. Поэтому $AG=ET=BC=24$.",
    "$$GD=AD−AG=44−24=20.$$",
    "$$\\dfrac{CF}{CD}=\\dfrac{CF}{CF+FD}=\\dfrac{3}{3+1}=\\dfrac{3}{4}.$$",
    "Так как $TF\\parallel GD$, треугольники $CTF$ и $CGD$ подобны по двум углам. Тогда:",
    "$$TF=GD\\cdot\\dfrac{CF}{CD}=20\\cdot\\dfrac{3}{4}=15.$$",
    "$$EF=ET+TF=24+15=39.$$"
   ],
   "fig": "23.fipi.89A535"
  },
  {
   "id": "23.fipi.92214F",
   "group": "trapezoid_angles",
   "fipi": "92214F",
   "text": "Найдите боковую сторону $AB$ трапеции $ABCD$, если углы $ABC$ и $BCD$ равны соответственно $30°$ и $120°$, а $CD = 25$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "25*sqrt(3)",
     "tex": "25 \\sqrt{3}"
    }
   ],
   "answerTex": "$25 \\sqrt{3}$",
   "steps": [
    "[[fig:23.fipi.92214F]] По условию $\\angle ABC=30^\\circ$, $\\angle BCD=120^\\circ$, $CD=25$. Проведём высоты $BK$ и $CH$ к прямой $AD$.",
    "Углы при боковой стороне $CD$ в сумме дают $180^\\circ$, поэтому:",
    "$$\\angle CDA=180^\\circ−120^\\circ=60^\\circ.$$",
    "В прямоугольном треугольнике $CDH$ высота равна произведению гипотенузы на синус угла при $D$:",
    "$$CH=CD\\sin\\angle CDH=25\\cdot\\dfrac{\\sqrt{3}}{2}=\\dfrac{25 \\sqrt{3}}{2}.$$",
    "Высоты между параллельными основаниями равны: $BK=CH$. Угол между $BA$ и основанием $BC$ даёт $BK=AB\\sin\\angle ABC$. Следовательно:",
    "$$AB=\\dfrac{BK}{\\sin\\angle ABC}=\\dfrac{\\dfrac{25 \\sqrt{3}}{2}}{0{,}5}=25 \\sqrt{3}.$$"
   ],
   "fig": "23.fipi.92214F"
  },
  {
   "id": "23.fipi.683F49",
   "group": "trapezoid_angles",
   "fipi": "683F49",
   "text": "Найдите боковую сторону $AB$ трапеции $ABCD$, если углы $ABC$ и $BCD$ равны соответственно $60°$ и $135°$, а $CD = 36$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "12*sqrt(6)",
     "tex": "12 \\sqrt{6}"
    }
   ],
   "answerTex": "$12 \\sqrt{6}$",
   "steps": [
    "[[fig:23.fipi.683F49]] По условию $\\angle ABC=60^\\circ$, $\\angle BCD=135^\\circ$, $CD=36$. Проведём высоты $BK$ и $CH$ к прямой $AD$.",
    "Углы при боковой стороне $CD$ в сумме дают $180^\\circ$, поэтому:",
    "$$\\angle CDA=180^\\circ−135^\\circ=45^\\circ.$$",
    "В прямоугольном треугольнике $CDH$ высота равна произведению гипотенузы на синус угла при $D$:",
    "$$CH=CD\\sin\\angle CDH=36\\cdot\\dfrac{\\sqrt{2}}{2}=18 \\sqrt{2}.$$",
    "Высоты между параллельными основаниями равны: $BK=CH$. Угол между $BA$ и основанием $BC$ даёт $BK=AB\\sin\\angle ABC$. Следовательно:",
    "$$AB=\\dfrac{BK}{\\sin\\angle ABC}=\\dfrac{18 \\sqrt{2}}{\\dfrac{\\sqrt{3}}{2}}=12 \\sqrt{6}.$$"
   ],
   "fig": "23.fipi.683F49"
  },
  {
   "id": "23.fipi.1C1CFA",
   "group": "trapezoid_angles",
   "fipi": "1C1CFA",
   "text": "Найдите боковую сторону $AB$ трапеции $ABCD$, если углы $ABC$ и $BCD$ равны соответственно $45°$ и $150°$, а $CD = 32$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "16*sqrt(2)",
     "tex": "16 \\sqrt{2}"
    }
   ],
   "answerTex": "$16 \\sqrt{2}$",
   "steps": [
    "[[fig:23.fipi.1C1CFA]] По условию $\\angle ABC=45^\\circ$, $\\angle BCD=150^\\circ$, $CD=32$. Проведём высоты $BK$ и $CH$ к прямой $AD$.",
    "Углы при боковой стороне $CD$ в сумме дают $180^\\circ$, поэтому:",
    "$$\\angle CDA=180^\\circ−150^\\circ=30^\\circ.$$",
    "В прямоугольном треугольнике $CDH$ высота равна произведению гипотенузы на синус угла при $D$:",
    "$$CH=CD\\sin\\angle CDH=32\\cdot0{,}5=16.$$",
    "Высоты между параллельными основаниями равны: $BK=CH$. Угол между $BA$ и основанием $BC$ даёт $BK=AB\\sin\\angle ABC$. Следовательно:",
    "$$AB=\\dfrac{BK}{\\sin\\angle ABC}=\\dfrac{16}{\\dfrac{\\sqrt{2}}{2}}=16 \\sqrt{2}.$$"
   ],
   "fig": "23.fipi.1C1CFA"
  },
  {
   "id": "23.fipi.D4D0BC",
   "group": "trapezoid_angles",
   "fipi": "D4D0BC",
   "text": "Найдите боковую сторону $AB$ трапеции $ABCD$, если углы $ABC$ и $BCD$ равны соответственно $45°$ и $120°$, а $CD = 34$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "17*sqrt(6)",
     "tex": "17 \\sqrt{6}"
    }
   ],
   "answerTex": "$17 \\sqrt{6}$",
   "steps": [
    "[[fig:23.fipi.D4D0BC]] По условию $\\angle ABC=45^\\circ$, $\\angle BCD=120^\\circ$, $CD=34$. Проведём высоты $BK$ и $CH$ к прямой $AD$.",
    "Углы при боковой стороне $CD$ в сумме дают $180^\\circ$, поэтому:",
    "$$\\angle CDA=180^\\circ−120^\\circ=60^\\circ.$$",
    "В прямоугольном треугольнике $CDH$ высота равна произведению гипотенузы на синус угла при $D$:",
    "$$CH=CD\\sin\\angle CDH=34\\cdot\\dfrac{\\sqrt{3}}{2}=17 \\sqrt{3}.$$",
    "Высоты между параллельными основаниями равны: $BK=CH$. Угол между $BA$ и основанием $BC$ даёт $BK=AB\\sin\\angle ABC$. Следовательно:",
    "$$AB=\\dfrac{BK}{\\sin\\angle ABC}=\\dfrac{17 \\sqrt{3}}{\\dfrac{\\sqrt{2}}{2}}=17 \\sqrt{6}.$$"
   ],
   "fig": "23.fipi.D4D0BC"
  },
  {
   "id": "23.fipi.EE99B1",
   "group": "trapezoid_angles",
   "fipi": "EE99B1",
   "text": "Найдите боковую сторону $AB$ трапеции $ABCD$, если углы $ABC$ и $BCD$ равны соответственно $45°$ и $120°$, а $CD = 40$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "20*sqrt(6)",
     "tex": "20 \\sqrt{6}"
    }
   ],
   "answerTex": "$20 \\sqrt{6}$",
   "steps": [
    "[[fig:23.fipi.EE99B1]] По условию $\\angle ABC=45^\\circ$, $\\angle BCD=120^\\circ$, $CD=40$. Проведём высоты $BK$ и $CH$ к прямой $AD$.",
    "Углы при боковой стороне $CD$ в сумме дают $180^\\circ$, поэтому:",
    "$$\\angle CDA=180^\\circ−120^\\circ=60^\\circ.$$",
    "В прямоугольном треугольнике $CDH$ высота равна произведению гипотенузы на синус угла при $D$:",
    "$$CH=CD\\sin\\angle CDH=40\\cdot\\dfrac{\\sqrt{3}}{2}=20 \\sqrt{3}.$$",
    "Высоты между параллельными основаниями равны: $BK=CH$. Угол между $BA$ и основанием $BC$ даёт $BK=AB\\sin\\angle ABC$. Следовательно:",
    "$$AB=\\dfrac{BK}{\\sin\\angle ABC}=\\dfrac{20 \\sqrt{3}}{\\dfrac{\\sqrt{2}}{2}}=20 \\sqrt{6}.$$"
   ],
   "fig": "23.fipi.EE99B1"
  },
  {
   "id": "23.fipi.382F20",
   "group": "trapezoid_angles",
   "fipi": "382F20",
   "text": "Найдите боковую сторону $AB$ трапеции $ABCD$, если углы $ABC$ и $BCD$ равны соответственно $30°$ и $135°$, а $CD = 17$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "17*sqrt(2)",
     "tex": "17 \\sqrt{2}"
    }
   ],
   "answerTex": "$17 \\sqrt{2}$",
   "steps": [
    "[[fig:23.fipi.382F20]] По условию $\\angle ABC=30^\\circ$, $\\angle BCD=135^\\circ$, $CD=17$. Проведём высоты $BK$ и $CH$ к прямой $AD$.",
    "Углы при боковой стороне $CD$ в сумме дают $180^\\circ$, поэтому:",
    "$$\\angle CDA=180^\\circ−135^\\circ=45^\\circ.$$",
    "В прямоугольном треугольнике $CDH$ высота равна произведению гипотенузы на синус угла при $D$:",
    "$$CH=CD\\sin\\angle CDH=17\\cdot\\dfrac{\\sqrt{2}}{2}=\\dfrac{17 \\sqrt{2}}{2}.$$",
    "Высоты между параллельными основаниями равны: $BK=CH$. Угол между $BA$ и основанием $BC$ даёт $BK=AB\\sin\\angle ABC$. Следовательно:",
    "$$AB=\\dfrac{BK}{\\sin\\angle ABC}=\\dfrac{\\dfrac{17 \\sqrt{2}}{2}}{0{,}5}=17 \\sqrt{2}.$$"
   ],
   "fig": "23.fipi.382F20"
  },
  {
   "id": "23.fipi.705153",
   "group": "trapezoid_angles",
   "fipi": "705153",
   "text": "Найдите боковую сторону $AB$ трапеции $ABCD$, если углы $ABC$ и $BCD$ равны соответственно $45°$ и $150°$, а $CD = 26$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "13*sqrt(2)",
     "tex": "13 \\sqrt{2}"
    }
   ],
   "answerTex": "$13 \\sqrt{2}$",
   "steps": [
    "[[fig:23.fipi.705153]] По условию $\\angle ABC=45^\\circ$, $\\angle BCD=150^\\circ$, $CD=26$. Проведём высоты $BK$ и $CH$ к прямой $AD$.",
    "Углы при боковой стороне $CD$ в сумме дают $180^\\circ$, поэтому:",
    "$$\\angle CDA=180^\\circ−150^\\circ=30^\\circ.$$",
    "В прямоугольном треугольнике $CDH$ высота равна произведению гипотенузы на синус угла при $D$:",
    "$$CH=CD\\sin\\angle CDH=26\\cdot0{,}5=13.$$",
    "Высоты между параллельными основаниями равны: $BK=CH$. Угол между $BA$ и основанием $BC$ даёт $BK=AB\\sin\\angle ABC$. Следовательно:",
    "$$AB=\\dfrac{BK}{\\sin\\angle ABC}=\\dfrac{13}{\\dfrac{\\sqrt{2}}{2}}=13 \\sqrt{2}.$$"
   ],
   "fig": "23.fipi.705153"
  },
  {
   "id": "23.fipi.F3229F",
   "group": "trapezoid_angles",
   "fipi": "F3229F",
   "text": "Найдите боковую сторону $AB$ трапеции $ABCD$, если углы $ABC$ и $BCD$ равны соответственно $60°$ и $135°$, а $CD = 24$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "8*sqrt(6)",
     "tex": "8 \\sqrt{6}"
    }
   ],
   "answerTex": "$8 \\sqrt{6}$",
   "steps": [
    "[[fig:23.fipi.F3229F]] По условию $\\angle ABC=60^\\circ$, $\\angle BCD=135^\\circ$, $CD=24$. Проведём высоты $BK$ и $CH$ к прямой $AD$.",
    "Углы при боковой стороне $CD$ в сумме дают $180^\\circ$, поэтому:",
    "$$\\angle CDA=180^\\circ−135^\\circ=45^\\circ.$$",
    "В прямоугольном треугольнике $CDH$ высота равна произведению гипотенузы на синус угла при $D$:",
    "$$CH=CD\\sin\\angle CDH=24\\cdot\\dfrac{\\sqrt{2}}{2}=12 \\sqrt{2}.$$",
    "Высоты между параллельными основаниями равны: $BK=CH$. Угол между $BA$ и основанием $BC$ даёт $BK=AB\\sin\\angle ABC$. Следовательно:",
    "$$AB=\\dfrac{BK}{\\sin\\angle ABC}=\\dfrac{12 \\sqrt{2}}{\\dfrac{\\sqrt{3}}{2}}=8 \\sqrt{6}.$$"
   ],
   "fig": "23.fipi.F3229F"
  },
  {
   "id": "23.fipi.099B90",
   "group": "trapezoid_angles",
   "fipi": "099B90",
   "text": "Найдите боковую сторону $AB$ трапеции $ABCD$, если углы $ABC$ и $BCD$ равны соответственно $30°$ и $135°$, а $CD = 29$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "29*sqrt(2)",
     "tex": "29 \\sqrt{2}"
    }
   ],
   "answerTex": "$29 \\sqrt{2}$",
   "steps": [
    "[[fig:23.fipi.099B90]] По условию $\\angle ABC=30^\\circ$, $\\angle BCD=135^\\circ$, $CD=29$. Проведём высоты $BK$ и $CH$ к прямой $AD$.",
    "Углы при боковой стороне $CD$ в сумме дают $180^\\circ$, поэтому:",
    "$$\\angle CDA=180^\\circ−135^\\circ=45^\\circ.$$",
    "В прямоугольном треугольнике $CDH$ высота равна произведению гипотенузы на синус угла при $D$:",
    "$$CH=CD\\sin\\angle CDH=29\\cdot\\dfrac{\\sqrt{2}}{2}=\\dfrac{29 \\sqrt{2}}{2}.$$",
    "Высоты между параллельными основаниями равны: $BK=CH$. Угол между $BA$ и основанием $BC$ даёт $BK=AB\\sin\\angle ABC$. Следовательно:",
    "$$AB=\\dfrac{BK}{\\sin\\angle ABC}=\\dfrac{\\dfrac{29 \\sqrt{2}}{2}}{0{,}5}=29 \\sqrt{2}.$$"
   ],
   "fig": "23.fipi.099B90"
  },
  {
   "id": "23.fipi.CC279D",
   "group": "trapezoid_angles",
   "fipi": "CC279D",
   "text": "Найдите боковую сторону $AB$ трапеции $ABCD$, если углы $ABC$ и $BCD$ равны соответственно $60°$ и $150°$, а $CD = 33$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "11*sqrt(3)",
     "tex": "11 \\sqrt{3}"
    }
   ],
   "answerTex": "$11 \\sqrt{3}$",
   "steps": [
    "[[fig:23.fipi.CC279D]] По условию $\\angle ABC=60^\\circ$, $\\angle BCD=150^\\circ$, $CD=33$. Проведём высоты $BK$ и $CH$ к прямой $AD$.",
    "Углы при боковой стороне $CD$ в сумме дают $180^\\circ$, поэтому:",
    "$$\\angle CDA=180^\\circ−150^\\circ=30^\\circ.$$",
    "В прямоугольном треугольнике $CDH$ высота равна произведению гипотенузы на синус угла при $D$:",
    "$$CH=CD\\sin\\angle CDH=33\\cdot0{,}5=16{,}5.$$",
    "Высоты между параллельными основаниями равны: $BK=CH$. Угол между $BA$ и основанием $BC$ даёт $BK=AB\\sin\\angle ABC$. Следовательно:",
    "$$AB=\\dfrac{BK}{\\sin\\angle ABC}=\\dfrac{16{,}5}{\\dfrac{\\sqrt{3}}{2}}=11 \\sqrt{3}.$$"
   ],
   "fig": "23.fipi.CC279D"
  },
  {
   "id": "23.fipi.CF5F48",
   "group": "parallelogram_bisector",
   "fipi": "CF5F48",
   "text": "Биссектриса угла $A$ параллелограмма $ABCD$ пересекает сторону $BC$ в точке $K$. Найдите периметр параллелограмма, если $BK = 7$, $CK = 12$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "52",
     "tex": "52"
    }
   ],
   "answerTex": "$52$",
   "steps": [
    "[[fig:23.fipi.CF5F48]] По условию $BK=7$, $CK=12$, $AK$ — биссектриса. Сначала найдём всю сторону:",
    "$$BC=BK+KC=7+12=19.$$",
    "Так как $AD\\parallel BC$, углы $KAD$ и $AKB$ равны как накрест лежащие. Биссектриса даёт $\\angle BAK=\\angle KAD$, значит $\\angle BAK=\\angle AKB$.",
    "В треугольнике $ABK$ против равных углов лежат равные стороны: $AB=BK=7$. Периметр параллелограмма:",
    "$$P=2(AB+BC)=2\\cdot(7+19)=2\\cdot26=52.$$"
   ],
   "fig": "23.fipi.CF5F48"
  },
  {
   "id": "23.fipi.EF764E",
   "group": "parallelogram_bisector",
   "fipi": "EF764E",
   "text": "Биссектриса угла $A$ параллелограмма $ABCD$ пересекает сторону $BC$ в точке $K$. Найдите периметр параллелограмма, если $BK = 9$, $CK = 15$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "66",
     "tex": "66"
    }
   ],
   "answerTex": "$66$",
   "steps": [
    "[[fig:23.fipi.EF764E]] По условию $BK=9$, $CK=15$, $AK$ — биссектриса. Сначала найдём всю сторону:",
    "$$BC=BK+KC=9+15=24.$$",
    "Так как $AD\\parallel BC$, углы $KAD$ и $AKB$ равны как накрест лежащие. Биссектриса даёт $\\angle BAK=\\angle KAD$, значит $\\angle BAK=\\angle AKB$.",
    "В треугольнике $ABK$ против равных углов лежат равные стороны: $AB=BK=9$. Периметр параллелограмма:",
    "$$P=2(AB+BC)=2\\cdot(9+24)=2\\cdot33=66.$$"
   ],
   "fig": "23.fipi.EF764E"
  },
  {
   "id": "23.fipi.6F3846",
   "group": "parallelogram_bisector",
   "fipi": "6F3846",
   "text": "Биссектриса угла $A$ параллелограмма $ABCD$ пересекает сторону $BC$ в точке $K$. Найдите периметр параллелограмма, если $BK = 4$, $CK = 19$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "54",
     "tex": "54"
    }
   ],
   "answerTex": "$54$",
   "steps": [
    "[[fig:23.fipi.6F3846]] По условию $BK=4$, $CK=19$, $AK$ — биссектриса. Сначала найдём всю сторону:",
    "$$BC=BK+KC=4+19=23.$$",
    "Так как $AD\\parallel BC$, углы $KAD$ и $AKB$ равны как накрест лежащие. Биссектриса даёт $\\angle BAK=\\angle KAD$, значит $\\angle BAK=\\angle AKB$.",
    "В треугольнике $ABK$ против равных углов лежат равные стороны: $AB=BK=4$. Периметр параллелограмма:",
    "$$P=2(AB+BC)=2\\cdot(4+23)=2\\cdot27=54.$$"
   ],
   "fig": "23.fipi.6F3846"
  },
  {
   "id": "23.fipi.43E5B5",
   "group": "parallelogram_bisector",
   "fipi": "43E5B5",
   "text": "Биссектриса угла $A$ параллелограмма $ABCD$ пересекает сторону $BC$ в точке $K$. Найдите периметр параллелограмма, если $BK = 10$, $CK = 18$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "76",
     "tex": "76"
    }
   ],
   "answerTex": "$76$",
   "steps": [
    "[[fig:23.fipi.43E5B5]] По условию $BK=10$, $CK=18$, $AK$ — биссектриса. Сначала найдём всю сторону:",
    "$$BC=BK+KC=10+18=28.$$",
    "Так как $AD\\parallel BC$, углы $KAD$ и $AKB$ равны как накрест лежащие. Биссектриса даёт $\\angle BAK=\\angle KAD$, значит $\\angle BAK=\\angle AKB$.",
    "В треугольнике $ABK$ против равных углов лежат равные стороны: $AB=BK=10$. Периметр параллелограмма:",
    "$$P=2(AB+BC)=2\\cdot(10+28)=2\\cdot38=76.$$"
   ],
   "fig": "23.fipi.43E5B5"
  },
  {
   "id": "23.fipi.351F19",
   "group": "parallelogram_bisector",
   "fipi": "351F19",
   "text": "Биссектриса угла $A$ параллелограмма $ABCD$ пересекает сторону $BC$ в точке $K$. Найдите периметр параллелограмма, если $BK = 8$, $CK = 13$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "58",
     "tex": "58"
    }
   ],
   "answerTex": "$58$",
   "steps": [
    "[[fig:23.fipi.351F19]] По условию $BK=8$, $CK=13$, $AK$ — биссектриса. Сначала найдём всю сторону:",
    "$$BC=BK+KC=8+13=21.$$",
    "Так как $AD\\parallel BC$, углы $KAD$ и $AKB$ равны как накрест лежащие. Биссектриса даёт $\\angle BAK=\\angle KAD$, значит $\\angle BAK=\\angle AKB$.",
    "В треугольнике $ABK$ против равных углов лежат равные стороны: $AB=BK=8$. Периметр параллелограмма:",
    "$$P=2(AB+BC)=2\\cdot(8+21)=2\\cdot29=58.$$"
   ],
   "fig": "23.fipi.351F19"
  },
  {
   "id": "23.fipi.BF2C2E",
   "group": "parallelogram_bisector",
   "fipi": "BF2C2E",
   "text": "Биссектриса угла $A$ параллелограмма $ABCD$ пересекает сторону $BC$ в точке $K$. Найдите периметр параллелограмма, если $BK = 12$, $CK = 16$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "80",
     "tex": "80"
    }
   ],
   "answerTex": "$80$",
   "steps": [
    "[[fig:23.fipi.BF2C2E]] По условию $BK=12$, $CK=16$, $AK$ — биссектриса. Сначала найдём всю сторону:",
    "$$BC=BK+KC=12+16=28.$$",
    "Так как $AD\\parallel BC$, углы $KAD$ и $AKB$ равны как накрест лежащие. Биссектриса даёт $\\angle BAK=\\angle KAD$, значит $\\angle BAK=\\angle AKB$.",
    "В треугольнике $ABK$ против равных углов лежат равные стороны: $AB=BK=12$. Периметр параллелограмма:",
    "$$P=2(AB+BC)=2\\cdot(12+28)=2\\cdot40=80.$$"
   ],
   "fig": "23.fipi.BF2C2E"
  },
  {
   "id": "23.fipi.F13255",
   "group": "parallelogram_bisector",
   "fipi": "F13255",
   "text": "Биссектриса угла $A$ параллелограмма $ABCD$ пересекает сторону $BC$ в точке $K$. Найдите периметр параллелограмма, если $BK = 3$, $CK = 19$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "50",
     "tex": "50"
    }
   ],
   "answerTex": "$50$",
   "steps": [
    "[[fig:23.fipi.F13255]] По условию $BK=3$, $CK=19$, $AK$ — биссектриса. Сначала найдём всю сторону:",
    "$$BC=BK+KC=3+19=22.$$",
    "Так как $AD\\parallel BC$, углы $KAD$ и $AKB$ равны как накрест лежащие. Биссектриса даёт $\\angle BAK=\\angle KAD$, значит $\\angle BAK=\\angle AKB$.",
    "В треугольнике $ABK$ против равных углов лежат равные стороны: $AB=BK=3$. Периметр параллелограмма:",
    "$$P=2(AB+BC)=2\\cdot(3+22)=2\\cdot25=50.$$"
   ],
   "fig": "23.fipi.F13255"
  },
  {
   "id": "23.fipi.7ADF99",
   "group": "parallelogram_bisector",
   "fipi": "7ADF99",
   "text": "Биссектриса угла $A$ параллелограмма $ABCD$ пересекает сторону $BC$ в точке $K$. Найдите периметр параллелограмма, если $BK = 11$, $CK = 20$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "84",
     "tex": "84"
    }
   ],
   "answerTex": "$84$",
   "steps": [
    "[[fig:23.fipi.7ADF99]] По условию $BK=11$, $CK=20$, $AK$ — биссектриса. Сначала найдём всю сторону:",
    "$$BC=BK+KC=11+20=31.$$",
    "Так как $AD\\parallel BC$, углы $KAD$ и $AKB$ равны как накрест лежащие. Биссектриса даёт $\\angle BAK=\\angle KAD$, значит $\\angle BAK=\\angle AKB$.",
    "В треугольнике $ABK$ против равных углов лежат равные стороны: $AB=BK=11$. Периметр параллелограмма:",
    "$$P=2(AB+BC)=2\\cdot(11+31)=2\\cdot42=84.$$"
   ],
   "fig": "23.fipi.7ADF99"
  },
  {
   "id": "23.fipi.A7BB6D",
   "group": "parallelogram_bisector",
   "fipi": "A7BB6D",
   "text": "Биссектриса угла $A$ параллелограмма $ABCD$ пересекает сторону $BC$ в точке $K$. Найдите периметр параллелограмма, если $BK = 5$, $CK = 14$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "48",
     "tex": "48"
    }
   ],
   "answerTex": "$48$",
   "steps": [
    "[[fig:23.fipi.A7BB6D]] По условию $BK=5$, $CK=14$, $AK$ — биссектриса. Сначала найдём всю сторону:",
    "$$BC=BK+KC=5+14=19.$$",
    "Так как $AD\\parallel BC$, углы $KAD$ и $AKB$ равны как накрест лежащие. Биссектриса даёт $\\angle BAK=\\angle KAD$, значит $\\angle BAK=\\angle AKB$.",
    "В треугольнике $ABK$ против равных углов лежат равные стороны: $AB=BK=5$. Периметр параллелограмма:",
    "$$P=2(AB+BC)=2\\cdot(5+19)=2\\cdot24=48.$$"
   ],
   "fig": "23.fipi.A7BB6D"
  },
  {
   "id": "23.fipi.3F6C6B",
   "group": "parallelogram_bisector",
   "fipi": "3F6C6B",
   "text": "Биссектриса угла $A$ параллелограмма $ABCD$ пересекает сторону $BC$ в точке $K$. Найдите периметр параллелограмма, если $BK = 6$, $CK = 10$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "44",
     "tex": "44"
    }
   ],
   "answerTex": "$44$",
   "steps": [
    "[[fig:23.fipi.3F6C6B]] По условию $BK=6$, $CK=10$, $AK$ — биссектриса. Сначала найдём всю сторону:",
    "$$BC=BK+KC=6+10=16.$$",
    "Так как $AD\\parallel BC$, углы $KAD$ и $AKB$ равны как накрест лежащие. Биссектриса даёт $\\angle BAK=\\angle KAD$, значит $\\angle BAK=\\angle AKB$.",
    "В треугольнике $ABK$ против равных углов лежат равные стороны: $AB=BK=6$. Периметр параллелограмма:",
    "$$P=2(AB+BC)=2\\cdot(6+16)=2\\cdot22=44.$$"
   ],
   "fig": "23.fipi.3F6C6B"
  },
  {
   "id": "23.fipi.B5384B",
   "group": "rhombus_altitude",
   "fipi": "B5384B",
   "text": "Высота $AH$ ромба $ABCD$ делит сторону $CD$ на отрезки $DH = 21$ и $CH = 8$. Найдите высоту ромба.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "20",
     "tex": "20"
    }
   ],
   "answerTex": "$20$",
   "steps": [
    "[[fig:23.fipi.B5384B]] По условию $DH=21$, $CH=8$, а $AH$ — высота. Сначала найдём всю сторону $CD$:",
    "$$CD=DH+HC=21+8=29.$$",
    "У ромба все стороны равны, поэтому $AD=CD=29$. Треугольник $ADH$ прямоугольный, так как $AH\\perp CD$. По теореме Пифагора:",
    "$$AH^2=AD^2−DH^2=29^2−21^2=841−441=400.$$",
    "$$AH=\\sqrt{400}=20.$$"
   ],
   "fig": "23.fipi.B5384B"
  },
  {
   "id": "23.fipi.F69509",
   "group": "rhombus_altitude",
   "fipi": "F69509",
   "text": "Высота $AH$ ромба $ABCD$ делит сторону $CD$ на отрезки $DH = 12$ и $CH = 3$. Найдите высоту ромба.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "9",
     "tex": "9"
    }
   ],
   "answerTex": "$9$",
   "steps": [
    "[[fig:23.fipi.F69509]] По условию $DH=12$, $CH=3$, а $AH$ — высота. Сначала найдём всю сторону $CD$:",
    "$$CD=DH+HC=12+3=15.$$",
    "У ромба все стороны равны, поэтому $AD=CD=15$. Треугольник $ADH$ прямоугольный, так как $AH\\perp CD$. По теореме Пифагора:",
    "$$AH^2=AD^2−DH^2=15^2−12^2=225−144=81.$$",
    "$$AH=\\sqrt{81}=9.$$"
   ],
   "fig": "23.fipi.F69509"
  },
  {
   "id": "23.fipi.F47774",
   "group": "rhombus_altitude",
   "fipi": "F47774",
   "text": "Высота $AH$ ромба $ABCD$ делит сторону $CD$ на отрезки $DH = 15$ и $CH = 2$. Найдите высоту ромба.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "8",
     "tex": "8"
    }
   ],
   "answerTex": "$8$",
   "steps": [
    "[[fig:23.fipi.F47774]] По условию $DH=15$, $CH=2$, а $AH$ — высота. Сначала найдём всю сторону $CD$:",
    "$$CD=DH+HC=15+2=17.$$",
    "У ромба все стороны равны, поэтому $AD=CD=17$. Треугольник $ADH$ прямоугольный, так как $AH\\perp CD$. По теореме Пифагора:",
    "$$AH^2=AD^2−DH^2=17^2−15^2=289−225=64.$$",
    "$$AH=\\sqrt{64}=8.$$"
   ],
   "fig": "23.fipi.F47774"
  },
  {
   "id": "23.fipi.8C5FB4",
   "group": "rhombus_altitude",
   "fipi": "8C5FB4",
   "text": "Высота $AH$ ромба $ABCD$ делит сторону $CD$ на отрезки $DH = 24$ и $CH = 6$. Найдите высоту ромба.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "18",
     "tex": "18"
    }
   ],
   "answerTex": "$18$",
   "steps": [
    "[[fig:23.fipi.8C5FB4]] По условию $DH=24$, $CH=6$, а $AH$ — высота. Сначала найдём всю сторону $CD$:",
    "$$CD=DH+HC=24+6=30.$$",
    "У ромба все стороны равны, поэтому $AD=CD=30$. Треугольник $ADH$ прямоугольный, так как $AH\\perp CD$. По теореме Пифагора:",
    "$$AH^2=AD^2−DH^2=30^2−24^2=900−576=324.$$",
    "$$AH=\\sqrt{324}=18.$$"
   ],
   "fig": "23.fipi.8C5FB4"
  },
  {
   "id": "23.fipi.DAF765",
   "group": "rhombus_altitude",
   "fipi": "DAF765",
   "text": "Высота $AH$ ромба $ABCD$ делит сторону $CD$ на отрезки $DH = 8$ и $CH = 2$. Найдите высоту ромба.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "6",
     "tex": "6"
    }
   ],
   "answerTex": "$6$",
   "steps": [
    "[[fig:23.fipi.DAF765]] По условию $DH=8$, $CH=2$, а $AH$ — высота. Сначала найдём всю сторону $CD$:",
    "$$CD=DH+HC=8+2=10.$$",
    "У ромба все стороны равны, поэтому $AD=CD=10$. Треугольник $ADH$ прямоугольный, так как $AH\\perp CD$. По теореме Пифагора:",
    "$$AH^2=AD^2−DH^2=10^2−8^2=100−64=36.$$",
    "$$AH=\\sqrt{36}=6.$$"
   ],
   "fig": "23.fipi.DAF765"
  },
  {
   "id": "23.fipi.C5C26D",
   "group": "rhombus_altitude",
   "fipi": "C5C26D",
   "text": "Высота $AH$ ромба $ABCD$ делит сторону $CD$ на отрезки $DH = 12$ и $CH = 1$. Найдите высоту ромба.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "5",
     "tex": "5"
    }
   ],
   "answerTex": "$5$",
   "steps": [
    "[[fig:23.fipi.C5C26D]] По условию $DH=12$, $CH=1$, а $AH$ — высота. Сначала найдём всю сторону $CD$:",
    "$$CD=DH+HC=12+1=13.$$",
    "У ромба все стороны равны, поэтому $AD=CD=13$. Треугольник $ADH$ прямоугольный, так как $AH\\perp CD$. По теореме Пифагора:",
    "$$AH^2=AD^2−DH^2=13^2−12^2=169−144=25.$$",
    "$$AH=\\sqrt{25}=5.$$"
   ],
   "fig": "23.fipi.C5C26D"
  },
  {
   "id": "23.fipi.8E9764",
   "group": "rhombus_altitude",
   "fipi": "8E9764",
   "text": "Высота $AH$ ромба $ABCD$ делит сторону $CD$ на отрезки $DH = 16$ и $CH = 4$. Найдите высоту ромба.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "12",
     "tex": "12"
    }
   ],
   "answerTex": "$12$",
   "steps": [
    "[[fig:23.fipi.8E9764]] По условию $DH=16$, $CH=4$, а $AH$ — высота. Сначала найдём всю сторону $CD$:",
    "$$CD=DH+HC=16+4=20.$$",
    "У ромба все стороны равны, поэтому $AD=CD=20$. Треугольник $ADH$ прямоугольный, так как $AH\\perp CD$. По теореме Пифагора:",
    "$$AH^2=AD^2−DH^2=20^2−16^2=400−256=144.$$",
    "$$AH=\\sqrt{144}=12.$$"
   ],
   "fig": "23.fipi.8E9764"
  },
  {
   "id": "23.fipi.FDB483",
   "group": "rhombus_altitude",
   "fipi": "FDB483",
   "text": "Высота $AH$ ромба $ABCD$ делит сторону $CD$ на отрезки $DH = 24$ и $CH = 1$. Найдите высоту ромба.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "7",
     "tex": "7"
    }
   ],
   "answerTex": "$7$",
   "steps": [
    "[[fig:23.fipi.FDB483]] По условию $DH=24$, $CH=1$, а $AH$ — высота. Сначала найдём всю сторону $CD$:",
    "$$CD=DH+HC=24+1=25.$$",
    "У ромба все стороны равны, поэтому $AD=CD=25$. Треугольник $ADH$ прямоугольный, так как $AH\\perp CD$. По теореме Пифагора:",
    "$$AH^2=AD^2−DH^2=25^2−24^2=625−576=49.$$",
    "$$AH=\\sqrt{49}=7.$$"
   ],
   "fig": "23.fipi.FDB483"
  },
  {
   "id": "23.fipi.F80C88",
   "group": "rhombus_altitude",
   "fipi": "F80C88",
   "text": "Высота $AH$ ромба $ABCD$ делит сторону $CD$ на отрезки $DH = 20$ и $CH = 5$. Найдите высоту ромба.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "15",
     "tex": "15"
    }
   ],
   "answerTex": "$15$",
   "steps": [
    "[[fig:23.fipi.F80C88]] По условию $DH=20$, $CH=5$, а $AH$ — высота. Сначала найдём всю сторону $CD$:",
    "$$CD=DH+HC=20+5=25.$$",
    "У ромба все стороны равны, поэтому $AD=CD=25$. Треугольник $ADH$ прямоугольный, так как $AH\\perp CD$. По теореме Пифагора:",
    "$$AH^2=AD^2−DH^2=25^2−20^2=625−400=225.$$",
    "$$AH=\\sqrt{225}=15.$$"
   ],
   "fig": "23.fipi.F80C88"
  },
  {
   "id": "23.fipi.745683",
   "group": "rhombus_altitude",
   "fipi": "745683",
   "text": "Высота $AH$ ромба $ABCD$ делит сторону $CD$ на отрезки $DH = 24$ и $CH = 2$. Найдите высоту ромба.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "10",
     "tex": "10"
    }
   ],
   "answerTex": "$10$",
   "steps": [
    "[[fig:23.fipi.745683]] По условию $DH=24$, $CH=2$, а $AH$ — высота. Сначала найдём всю сторону $CD$:",
    "$$CD=DH+HC=24+2=26.$$",
    "У ромба все стороны равны, поэтому $AD=CD=26$. Треугольник $ADH$ прямоугольный, так как $AH\\perp CD$. По теореме Пифагора:",
    "$$AH^2=AD^2−DH^2=26^2−24^2=676−576=100.$$",
    "$$AH=\\sqrt{100}=10.$$"
   ],
   "fig": "23.fipi.745683"
  },
  {
   "id": "23.fipi.EEF3FC",
   "group": "rhombus_angles",
   "fipi": "EEF3FC",
   "text": "Расстояние от точки пересечения диагоналей ромба до одной из его сторон равно 19, а одна из диагоналей ромба равна 76. Найдите углы ромба.",
   "fields": [
    {
     "id": "acute",
     "label": "Острый угол:",
     "type": "num",
     "value": "60",
     "tex": "60",
     "unit": "°"
    },
    {
     "id": "obtuse",
     "label": "Тупой угол:",
     "type": "num",
     "value": "120",
     "tex": "120",
     "unit": "°"
    }
   ],
   "answerTex": "$60^\\circ;\\ 120^\\circ$ (по два угла каждого вида).",
   "steps": [
    "[[fig:23.fipi.EEF3FC]] Обозначим точку пересечения диагоналей через $O$, данную диагональ — $AC$, а основание перпендикуляра из $O$ к стороне $AB$ — через $H$. По условию $AC=76$, $OH=19$.",
    "Диагонали ромба делятся точкой пересечения пополам:",
    "$$AO=\\dfrac{AC}{2}=\\dfrac{76}{2}=38.$$",
    "В прямоугольном треугольнике $AOH$:",
    "$$\\sin\\angle OAH=\\dfrac{OH}{AO}=\\dfrac{19}{38}=\\dfrac{1}{2}.$$",
    "Угол $OAH$ острый, поэтому $\\angle OAH=30^\\circ$. Диагональ ромба делит угол при вершине пополам:",
    "$$\\angle A=2\\cdot30^\\circ=60^\\circ.$$",
    "$$\\angle B=180^\\circ−60^\\circ=120^\\circ.$$",
    "Противоположные углы ромба равны: $\\angle A=\\angle C=60^\\circ$, $\\angle B=\\angle D=120^\\circ$."
   ],
   "fig": "23.fipi.EEF3FC"
  },
  {
   "id": "23.fipi.EFC57B",
   "group": "rhombus_angles",
   "fipi": "EFC57B",
   "text": "Расстояние от точки пересечения диагоналей ромба до одной из его сторон равно 14, а одна из диагоналей ромба равна 56. Найдите углы ромба.",
   "fields": [
    {
     "id": "acute",
     "label": "Острый угол:",
     "type": "num",
     "value": "60",
     "tex": "60",
     "unit": "°"
    },
    {
     "id": "obtuse",
     "label": "Тупой угол:",
     "type": "num",
     "value": "120",
     "tex": "120",
     "unit": "°"
    }
   ],
   "answerTex": "$60^\\circ;\\ 120^\\circ$ (по два угла каждого вида).",
   "steps": [
    "[[fig:23.fipi.EFC57B]] Обозначим точку пересечения диагоналей через $O$, данную диагональ — $AC$, а основание перпендикуляра из $O$ к стороне $AB$ — через $H$. По условию $AC=56$, $OH=14$.",
    "Диагонали ромба делятся точкой пересечения пополам:",
    "$$AO=\\dfrac{AC}{2}=\\dfrac{56}{2}=28.$$",
    "В прямоугольном треугольнике $AOH$:",
    "$$\\sin\\angle OAH=\\dfrac{OH}{AO}=\\dfrac{14}{28}=\\dfrac{1}{2}.$$",
    "Угол $OAH$ острый, поэтому $\\angle OAH=30^\\circ$. Диагональ ромба делит угол при вершине пополам:",
    "$$\\angle A=2\\cdot30^\\circ=60^\\circ.$$",
    "$$\\angle B=180^\\circ−60^\\circ=120^\\circ.$$",
    "Противоположные углы ромба равны: $\\angle A=\\angle C=60^\\circ$, $\\angle B=\\angle D=120^\\circ$."
   ],
   "fig": "23.fipi.EFC57B"
  },
  {
   "id": "23.fipi.D01FBF",
   "group": "rhombus_angles",
   "fipi": "D01FBF",
   "text": "Расстояние от точки пересечения диагоналей ромба до одной из его сторон равно 13, а одна из диагоналей ромба равна 52. Найдите углы ромба.",
   "fields": [
    {
     "id": "acute",
     "label": "Острый угол:",
     "type": "num",
     "value": "60",
     "tex": "60",
     "unit": "°"
    },
    {
     "id": "obtuse",
     "label": "Тупой угол:",
     "type": "num",
     "value": "120",
     "tex": "120",
     "unit": "°"
    }
   ],
   "answerTex": "$60^\\circ;\\ 120^\\circ$ (по два угла каждого вида).",
   "steps": [
    "[[fig:23.fipi.D01FBF]] Обозначим точку пересечения диагоналей через $O$, данную диагональ — $AC$, а основание перпендикуляра из $O$ к стороне $AB$ — через $H$. По условию $AC=52$, $OH=13$.",
    "Диагонали ромба делятся точкой пересечения пополам:",
    "$$AO=\\dfrac{AC}{2}=\\dfrac{52}{2}=26.$$",
    "В прямоугольном треугольнике $AOH$:",
    "$$\\sin\\angle OAH=\\dfrac{OH}{AO}=\\dfrac{13}{26}=\\dfrac{1}{2}.$$",
    "Угол $OAH$ острый, поэтому $\\angle OAH=30^\\circ$. Диагональ ромба делит угол при вершине пополам:",
    "$$\\angle A=2\\cdot30^\\circ=60^\\circ.$$",
    "$$\\angle B=180^\\circ−60^\\circ=120^\\circ.$$",
    "Противоположные углы ромба равны: $\\angle A=\\angle C=60^\\circ$, $\\angle B=\\angle D=120^\\circ$."
   ],
   "fig": "23.fipi.D01FBF"
  },
  {
   "id": "23.fipi.987228",
   "group": "rhombus_angles",
   "fipi": "987228",
   "text": "Расстояние от точки пересечения диагоналей ромба до одной из его сторон равно 10, а одна из диагоналей ромба равна 40. Найдите углы ромба.",
   "fields": [
    {
     "id": "acute",
     "label": "Острый угол:",
     "type": "num",
     "value": "60",
     "tex": "60",
     "unit": "°"
    },
    {
     "id": "obtuse",
     "label": "Тупой угол:",
     "type": "num",
     "value": "120",
     "tex": "120",
     "unit": "°"
    }
   ],
   "answerTex": "$60^\\circ;\\ 120^\\circ$ (по два угла каждого вида).",
   "steps": [
    "[[fig:23.fipi.987228]] Обозначим точку пересечения диагоналей через $O$, данную диагональ — $AC$, а основание перпендикуляра из $O$ к стороне $AB$ — через $H$. По условию $AC=40$, $OH=10$.",
    "Диагонали ромба делятся точкой пересечения пополам:",
    "$$AO=\\dfrac{AC}{2}=\\dfrac{40}{2}=20.$$",
    "В прямоугольном треугольнике $AOH$:",
    "$$\\sin\\angle OAH=\\dfrac{OH}{AO}=\\dfrac{10}{20}=\\dfrac{1}{2}.$$",
    "Угол $OAH$ острый, поэтому $\\angle OAH=30^\\circ$. Диагональ ромба делит угол при вершине пополам:",
    "$$\\angle A=2\\cdot30^\\circ=60^\\circ.$$",
    "$$\\angle B=180^\\circ−60^\\circ=120^\\circ.$$",
    "Противоположные углы ромба равны: $\\angle A=\\angle C=60^\\circ$, $\\angle B=\\angle D=120^\\circ$."
   ],
   "fig": "23.fipi.987228"
  },
  {
   "id": "23.fipi.0247D6",
   "group": "rhombus_angles",
   "fipi": "0247D6",
   "text": "Расстояние от точки пересечения диагоналей ромба до одной из его сторон равно 17, а одна из диагоналей ромба равна 68. Найдите углы ромба.",
   "fields": [
    {
     "id": "acute",
     "label": "Острый угол:",
     "type": "num",
     "value": "60",
     "tex": "60",
     "unit": "°"
    },
    {
     "id": "obtuse",
     "label": "Тупой угол:",
     "type": "num",
     "value": "120",
     "tex": "120",
     "unit": "°"
    }
   ],
   "answerTex": "$60^\\circ;\\ 120^\\circ$ (по два угла каждого вида).",
   "steps": [
    "[[fig:23.fipi.0247D6]] Обозначим точку пересечения диагоналей через $O$, данную диагональ — $AC$, а основание перпендикуляра из $O$ к стороне $AB$ — через $H$. По условию $AC=68$, $OH=17$.",
    "Диагонали ромба делятся точкой пересечения пополам:",
    "$$AO=\\dfrac{AC}{2}=\\dfrac{68}{2}=34.$$",
    "В прямоугольном треугольнике $AOH$:",
    "$$\\sin\\angle OAH=\\dfrac{OH}{AO}=\\dfrac{17}{34}=\\dfrac{1}{2}.$$",
    "Угол $OAH$ острый, поэтому $\\angle OAH=30^\\circ$. Диагональ ромба делит угол при вершине пополам:",
    "$$\\angle A=2\\cdot30^\\circ=60^\\circ.$$",
    "$$\\angle B=180^\\circ−60^\\circ=120^\\circ.$$",
    "Противоположные углы ромба равны: $\\angle A=\\angle C=60^\\circ$, $\\angle B=\\angle D=120^\\circ$."
   ],
   "fig": "23.fipi.0247D6"
  },
  {
   "id": "23.fipi.2FCCDB",
   "group": "rhombus_angles",
   "fipi": "2FCCDB",
   "text": "Расстояние от точки пересечения диагоналей ромба до одной из его сторон равно 18, а одна из диагоналей ромба равна 72. Найдите углы ромба.",
   "fields": [
    {
     "id": "acute",
     "label": "Острый угол:",
     "type": "num",
     "value": "60",
     "tex": "60",
     "unit": "°"
    },
    {
     "id": "obtuse",
     "label": "Тупой угол:",
     "type": "num",
     "value": "120",
     "tex": "120",
     "unit": "°"
    }
   ],
   "answerTex": "$60^\\circ;\\ 120^\\circ$ (по два угла каждого вида).",
   "steps": [
    "[[fig:23.fipi.2FCCDB]] Обозначим точку пересечения диагоналей через $O$, данную диагональ — $AC$, а основание перпендикуляра из $O$ к стороне $AB$ — через $H$. По условию $AC=72$, $OH=18$.",
    "Диагонали ромба делятся точкой пересечения пополам:",
    "$$AO=\\dfrac{AC}{2}=\\dfrac{72}{2}=36.$$",
    "В прямоугольном треугольнике $AOH$:",
    "$$\\sin\\angle OAH=\\dfrac{OH}{AO}=\\dfrac{18}{36}=\\dfrac{1}{2}.$$",
    "Угол $OAH$ острый, поэтому $\\angle OAH=30^\\circ$. Диагональ ромба делит угол при вершине пополам:",
    "$$\\angle A=2\\cdot30^\\circ=60^\\circ.$$",
    "$$\\angle B=180^\\circ−60^\\circ=120^\\circ.$$",
    "Противоположные углы ромба равны: $\\angle A=\\angle C=60^\\circ$, $\\angle B=\\angle D=120^\\circ$."
   ],
   "fig": "23.fipi.2FCCDB"
  },
  {
   "id": "23.fipi.D9E6CA",
   "group": "rhombus_angles",
   "fipi": "D9E6CA",
   "text": "Расстояние от точки пересечения диагоналей ромба до одной из его сторон равно 15, а одна из диагоналей ромба равна 60. Найдите углы ромба.",
   "fields": [
    {
     "id": "acute",
     "label": "Острый угол:",
     "type": "num",
     "value": "60",
     "tex": "60",
     "unit": "°"
    },
    {
     "id": "obtuse",
     "label": "Тупой угол:",
     "type": "num",
     "value": "120",
     "tex": "120",
     "unit": "°"
    }
   ],
   "answerTex": "$60^\\circ;\\ 120^\\circ$ (по два угла каждого вида).",
   "steps": [
    "[[fig:23.fipi.D9E6CA]] Обозначим точку пересечения диагоналей через $O$, данную диагональ — $AC$, а основание перпендикуляра из $O$ к стороне $AB$ — через $H$. По условию $AC=60$, $OH=15$.",
    "Диагонали ромба делятся точкой пересечения пополам:",
    "$$AO=\\dfrac{AC}{2}=\\dfrac{60}{2}=30.$$",
    "В прямоугольном треугольнике $AOH$:",
    "$$\\sin\\angle OAH=\\dfrac{OH}{AO}=\\dfrac{15}{30}=\\dfrac{1}{2}.$$",
    "Угол $OAH$ острый, поэтому $\\angle OAH=30^\\circ$. Диагональ ромба делит угол при вершине пополам:",
    "$$\\angle A=2\\cdot30^\\circ=60^\\circ.$$",
    "$$\\angle B=180^\\circ−60^\\circ=120^\\circ.$$",
    "Противоположные углы ромба равны: $\\angle A=\\angle C=60^\\circ$, $\\angle B=\\angle D=120^\\circ$."
   ],
   "fig": "23.fipi.D9E6CA"
  },
  {
   "id": "23.fipi.EBA29F",
   "group": "rhombus_angles",
   "fipi": "EBA29F",
   "text": "Расстояние от точки пересечения диагоналей ромба до одной из его сторон равно 12, а одна из диагоналей ромба равна 48. Найдите углы ромба.",
   "fields": [
    {
     "id": "acute",
     "label": "Острый угол:",
     "type": "num",
     "value": "60",
     "tex": "60",
     "unit": "°"
    },
    {
     "id": "obtuse",
     "label": "Тупой угол:",
     "type": "num",
     "value": "120",
     "tex": "120",
     "unit": "°"
    }
   ],
   "answerTex": "$60^\\circ;\\ 120^\\circ$ (по два угла каждого вида).",
   "steps": [
    "[[fig:23.fipi.EBA29F]] Обозначим точку пересечения диагоналей через $O$, данную диагональ — $AC$, а основание перпендикуляра из $O$ к стороне $AB$ — через $H$. По условию $AC=48$, $OH=12$.",
    "Диагонали ромба делятся точкой пересечения пополам:",
    "$$AO=\\dfrac{AC}{2}=\\dfrac{48}{2}=24.$$",
    "В прямоугольном треугольнике $AOH$:",
    "$$\\sin\\angle OAH=\\dfrac{OH}{AO}=\\dfrac{12}{24}=\\dfrac{1}{2}.$$",
    "Угол $OAH$ острый, поэтому $\\angle OAH=30^\\circ$. Диагональ ромба делит угол при вершине пополам:",
    "$$\\angle A=2\\cdot30^\\circ=60^\\circ.$$",
    "$$\\angle B=180^\\circ−60^\\circ=120^\\circ.$$",
    "Противоположные углы ромба равны: $\\angle A=\\angle C=60^\\circ$, $\\angle B=\\angle D=120^\\circ$."
   ],
   "fig": "23.fipi.EBA29F"
  },
  {
   "id": "23.fipi.9C2D65",
   "group": "rhombus_angles",
   "fipi": "9C2D65",
   "text": "Расстояние от точки пересечения диагоналей ромба до одной из его сторон равно 16, а одна из диагоналей ромба равна 64. Найдите углы ромба.",
   "fields": [
    {
     "id": "acute",
     "label": "Острый угол:",
     "type": "num",
     "value": "60",
     "tex": "60",
     "unit": "°"
    },
    {
     "id": "obtuse",
     "label": "Тупой угол:",
     "type": "num",
     "value": "120",
     "tex": "120",
     "unit": "°"
    }
   ],
   "answerTex": "$60^\\circ;\\ 120^\\circ$ (по два угла каждого вида).",
   "steps": [
    "[[fig:23.fipi.9C2D65]] Обозначим точку пересечения диагоналей через $O$, данную диагональ — $AC$, а основание перпендикуляра из $O$ к стороне $AB$ — через $H$. По условию $AC=64$, $OH=16$.",
    "Диагонали ромба делятся точкой пересечения пополам:",
    "$$AO=\\dfrac{AC}{2}=\\dfrac{64}{2}=32.$$",
    "В прямоугольном треугольнике $AOH$:",
    "$$\\sin\\angle OAH=\\dfrac{OH}{AO}=\\dfrac{16}{32}=\\dfrac{1}{2}.$$",
    "Угол $OAH$ острый, поэтому $\\angle OAH=30^\\circ$. Диагональ ромба делит угол при вершине пополам:",
    "$$\\angle A=2\\cdot30^\\circ=60^\\circ.$$",
    "$$\\angle B=180^\\circ−60^\\circ=120^\\circ.$$",
    "Противоположные углы ромба равны: $\\angle A=\\angle C=60^\\circ$, $\\angle B=\\angle D=120^\\circ$."
   ],
   "fig": "23.fipi.9C2D65"
  },
  {
   "id": "23.fipi.40D431",
   "group": "rhombus_angles",
   "fipi": "40D431",
   "text": "Расстояние от точки пересечения диагоналей ромба до одной из его сторон равно 11, а одна из диагоналей ромба равна 44. Найдите углы ромба.",
   "fields": [
    {
     "id": "acute",
     "label": "Острый угол:",
     "type": "num",
     "value": "60",
     "tex": "60",
     "unit": "°"
    },
    {
     "id": "obtuse",
     "label": "Тупой угол:",
     "type": "num",
     "value": "120",
     "tex": "120",
     "unit": "°"
    }
   ],
   "answerTex": "$60^\\circ;\\ 120^\\circ$ (по два угла каждого вида).",
   "steps": [
    "[[fig:23.fipi.40D431]] Обозначим точку пересечения диагоналей через $O$, данную диагональ — $AC$, а основание перпендикуляра из $O$ к стороне $AB$ — через $H$. По условию $AC=44$, $OH=11$.",
    "Диагонали ромба делятся точкой пересечения пополам:",
    "$$AO=\\dfrac{AC}{2}=\\dfrac{44}{2}=22.$$",
    "В прямоугольном треугольнике $AOH$:",
    "$$\\sin\\angle OAH=\\dfrac{OH}{AO}=\\dfrac{11}{22}=\\dfrac{1}{2}.$$",
    "Угол $OAH$ острый, поэтому $\\angle OAH=30^\\circ$. Диагональ ромба делит угол при вершине пополам:",
    "$$\\angle A=2\\cdot30^\\circ=60^\\circ.$$",
    "$$\\angle B=180^\\circ−60^\\circ=120^\\circ.$$",
    "Противоположные углы ромба равны: $\\angle A=\\angle C=60^\\circ$, $\\angle B=\\angle D=120^\\circ$."
   ],
   "fig": "23.fipi.40D431"
  },
  {
   "id": "23.fipi.2E1F4A",
   "group": "altitude_diameter",
   "fipi": "2E1F4A",
   "text": "Точка $H$ является основанием высоты $BH$, проведённой из вершины прямого угла $B$ прямоугольного треугольника $ABC$. Окружность с диаметром $BH$ пересекает стороны $AB$ и $CB$ в точках $P$ и $K$ соответственно. Найдите $PK$, если $BH = 13$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "13",
     "tex": "13"
    }
   ],
   "answerTex": "$13$",
   "steps": [
    "[[fig:23.fipi.2E1F4A]] По условию $BH=13$, $BH$ — диаметр окружности, $P$ лежит на $AB$, $K$ — на $CB$. Проведём $PH$ и $KH$.",
    "Вписанные углы $BPH$ и $BKH$ опираются на диаметр $BH$, поэтому оба равны $90^\\circ$. Следовательно, $PH\\perp AB$ и $KH\\perp BC$.",
    "Угол $PBK$ также прямой: это угол $ABC$ по условию. Значит, четырёхугольник $BPHK$ имеет три прямых угла, четвёртый тоже прямой; это прямоугольник.",
    "Отрезки $BH$ и $PK$ — диагонали этого прямоугольника. Диагонали прямоугольника равны:",
    "$$PK=BH=13.$$"
   ],
   "fig": "23.fipi.2E1F4A"
  },
  {
   "id": "23.fipi.225F49",
   "group": "altitude_diameter",
   "fipi": "225F49",
   "text": "Точка $H$ является основанием высоты $BH$, проведённой из вершины прямого угла $B$ прямоугольного треугольника $ABC$. Окружность с диаметром $BH$ пересекает стороны $AB$ и $CB$ в точках $P$ и $K$ соответственно. Найдите $BH$, если $PK = 14$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "14",
     "tex": "14"
    }
   ],
   "answerTex": "$14$",
   "steps": [
    "[[fig:23.fipi.225F49]] По условию $PK=14$, $BH$ — диаметр окружности, $P$ лежит на $AB$, $K$ — на $CB$. Проведём $PH$ и $KH$.",
    "Вписанные углы $BPH$ и $BKH$ опираются на диаметр $BH$, поэтому оба равны $90^\\circ$. Следовательно, $PH\\perp AB$ и $KH\\perp BC$.",
    "Угол $PBK$ также прямой: это угол $ABC$ по условию. Значит, четырёхугольник $BPHK$ имеет три прямых угла, четвёртый тоже прямой; это прямоугольник.",
    "Отрезки $BH$ и $PK$ — диагонали этого прямоугольника. Диагонали прямоугольника равны:",
    "$$BH=PK=14.$$"
   ],
   "fig": "23.fipi.225F49"
  },
  {
   "id": "23.fipi.20DE0A",
   "group": "altitude_diameter",
   "fipi": "20DE0A",
   "text": "Точка $H$ является основанием высоты $BH$, проведённой из вершины прямого угла $B$ прямоугольного треугольника $ABC$. Окружность с диаметром $BH$ пересекает стороны $AB$ и $CB$ в точках $P$ и $K$ соответственно. Найдите $BH$, если $PK = 13$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "13",
     "tex": "13"
    }
   ],
   "answerTex": "$13$",
   "steps": [
    "[[fig:23.fipi.20DE0A]] По условию $PK=13$, $BH$ — диаметр окружности, $P$ лежит на $AB$, $K$ — на $CB$. Проведём $PH$ и $KH$.",
    "Вписанные углы $BPH$ и $BKH$ опираются на диаметр $BH$, поэтому оба равны $90^\\circ$. Следовательно, $PH\\perp AB$ и $KH\\perp BC$.",
    "Угол $PBK$ также прямой: это угол $ABC$ по условию. Значит, четырёхугольник $BPHK$ имеет три прямых угла, четвёртый тоже прямой; это прямоугольник.",
    "Отрезки $BH$ и $PK$ — диагонали этого прямоугольника. Диагонали прямоугольника равны:",
    "$$BH=PK=13.$$"
   ],
   "fig": "23.fipi.20DE0A"
  },
  {
   "id": "23.fipi.B7EFD7",
   "group": "altitude_diameter",
   "fipi": "B7EFD7",
   "text": "Точка $H$ является основанием высоты $BH$, проведённой из вершины прямого угла $B$ прямоугольного треугольника $ABC$. Окружность с диаметром $BH$ пересекает стороны $AB$ и $CB$ в точках $P$ и $K$ соответственно. Найдите $BH$, если $PK = 12$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "12",
     "tex": "12"
    }
   ],
   "answerTex": "$12$",
   "steps": [
    "[[fig:23.fipi.B7EFD7]] По условию $PK=12$, $BH$ — диаметр окружности, $P$ лежит на $AB$, $K$ — на $CB$. Проведём $PH$ и $KH$.",
    "Вписанные углы $BPH$ и $BKH$ опираются на диаметр $BH$, поэтому оба равны $90^\\circ$. Следовательно, $PH\\perp AB$ и $KH\\perp BC$.",
    "Угол $PBK$ также прямой: это угол $ABC$ по условию. Значит, четырёхугольник $BPHK$ имеет три прямых угла, четвёртый тоже прямой; это прямоугольник.",
    "Отрезки $BH$ и $PK$ — диагонали этого прямоугольника. Диагонали прямоугольника равны:",
    "$$BH=PK=12.$$"
   ],
   "fig": "23.fipi.B7EFD7"
  },
  {
   "id": "23.fipi.9B86D4",
   "group": "altitude_diameter",
   "fipi": "9B86D4",
   "text": "Точка $H$ является основанием высоты $BH$, проведённой из вершины прямого угла $B$ прямоугольного треугольника $ABC$. Окружность с диаметром $BH$ пересекает стороны $AB$ и $CB$ в точках $P$ и $K$ соответственно. Найдите $BH$, если $PK = 15$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "15",
     "tex": "15"
    }
   ],
   "answerTex": "$15$",
   "steps": [
    "[[fig:23.fipi.9B86D4]] По условию $PK=15$, $BH$ — диаметр окружности, $P$ лежит на $AB$, $K$ — на $CB$. Проведём $PH$ и $KH$.",
    "Вписанные углы $BPH$ и $BKH$ опираются на диаметр $BH$, поэтому оба равны $90^\\circ$. Следовательно, $PH\\perp AB$ и $KH\\perp BC$.",
    "Угол $PBK$ также прямой: это угол $ABC$ по условию. Значит, четырёхугольник $BPHK$ имеет три прямых угла, четвёртый тоже прямой; это прямоугольник.",
    "Отрезки $BH$ и $PK$ — диагонали этого прямоугольника. Диагонали прямоугольника равны:",
    "$$BH=PK=15.$$"
   ],
   "fig": "23.fipi.9B86D4"
  },
  {
   "id": "23.fipi.DBFCAE",
   "group": "altitude_diameter",
   "fipi": "DBFCAE",
   "text": "Точка $H$ является основанием высоты $BH$, проведённой из вершины прямого угла $B$ прямоугольного треугольника $ABC$. Окружность с диаметром $BH$ пересекает стороны $AB$ и $CB$ в точках $P$ и $K$ соответственно. Найдите $PK$, если $BH = 14$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "14",
     "tex": "14"
    }
   ],
   "answerTex": "$14$",
   "steps": [
    "[[fig:23.fipi.DBFCAE]] По условию $BH=14$, $BH$ — диаметр окружности, $P$ лежит на $AB$, $K$ — на $CB$. Проведём $PH$ и $KH$.",
    "Вписанные углы $BPH$ и $BKH$ опираются на диаметр $BH$, поэтому оба равны $90^\\circ$. Следовательно, $PH\\perp AB$ и $KH\\perp BC$.",
    "Угол $PBK$ также прямой: это угол $ABC$ по условию. Значит, четырёхугольник $BPHK$ имеет три прямых угла, четвёртый тоже прямой; это прямоугольник.",
    "Отрезки $BH$ и $PK$ — диагонали этого прямоугольника. Диагонали прямоугольника равны:",
    "$$PK=BH=14.$$"
   ],
   "fig": "23.fipi.DBFCAE"
  },
  {
   "id": "23.fipi.FC969E",
   "group": "altitude_diameter",
   "fipi": "FC969E",
   "text": "Точка $H$ является основанием высоты $BH$, проведённой из вершины прямого угла $B$ прямоугольного треугольника $ABC$. Окружность с диаметром $BH$ пересекает стороны $AB$ и $CB$ в точках $P$ и $K$ соответственно. Найдите $BH$, если $PK = 11$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "11",
     "tex": "11"
    }
   ],
   "answerTex": "$11$",
   "steps": [
    "[[fig:23.fipi.FC969E]] По условию $PK=11$, $BH$ — диаметр окружности, $P$ лежит на $AB$, $K$ — на $CB$. Проведём $PH$ и $KH$.",
    "Вписанные углы $BPH$ и $BKH$ опираются на диаметр $BH$, поэтому оба равны $90^\\circ$. Следовательно, $PH\\perp AB$ и $KH\\perp BC$.",
    "Угол $PBK$ также прямой: это угол $ABC$ по условию. Значит, четырёхугольник $BPHK$ имеет три прямых угла, четвёртый тоже прямой; это прямоугольник.",
    "Отрезки $BH$ и $PK$ — диагонали этого прямоугольника. Диагонали прямоугольника равны:",
    "$$BH=PK=11.$$"
   ],
   "fig": "23.fipi.FC969E"
  },
  {
   "id": "23.fipi.E9233B",
   "group": "altitude_diameter",
   "fipi": "E9233B",
   "text": "Точка $H$ является основанием высоты $BH$, проведённой из вершины прямого угла $B$ прямоугольного треугольника $ABC$. Окружность с диаметром $BH$ пересекает стороны $AB$ и $CB$ в точках $P$ и $K$ соответственно. Найдите $PK$, если $BH = 12$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "12",
     "tex": "12"
    }
   ],
   "answerTex": "$12$",
   "steps": [
    "[[fig:23.fipi.E9233B]] По условию $BH=12$, $BH$ — диаметр окружности, $P$ лежит на $AB$, $K$ — на $CB$. Проведём $PH$ и $KH$.",
    "Вписанные углы $BPH$ и $BKH$ опираются на диаметр $BH$, поэтому оба равны $90^\\circ$. Следовательно, $PH\\perp AB$ и $KH\\perp BC$.",
    "Угол $PBK$ также прямой: это угол $ABC$ по условию. Значит, четырёхугольник $BPHK$ имеет три прямых угла, четвёртый тоже прямой; это прямоугольник.",
    "Отрезки $BH$ и $PK$ — диагонали этого прямоугольника. Диагонали прямоугольника равны:",
    "$$PK=BH=12.$$"
   ],
   "fig": "23.fipi.E9233B"
  },
  {
   "id": "23.fipi.5FC087",
   "group": "altitude_diameter",
   "fipi": "5FC087",
   "text": "Точка $H$ является основанием высоты $BH$, проведённой из вершины прямого угла $B$ прямоугольного треугольника $ABC$. Окружность с диаметром $BH$ пересекает стороны $AB$ и $CB$ в точках $P$ и $K$ соответственно. Найдите $PK$, если $BH = 15$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "15",
     "tex": "15"
    }
   ],
   "answerTex": "$15$",
   "steps": [
    "[[fig:23.fipi.5FC087]] По условию $BH=15$, $BH$ — диаметр окружности, $P$ лежит на $AB$, $K$ — на $CB$. Проведём $PH$ и $KH$.",
    "Вписанные углы $BPH$ и $BKH$ опираются на диаметр $BH$, поэтому оба равны $90^\\circ$. Следовательно, $PH\\perp AB$ и $KH\\perp BC$.",
    "Угол $PBK$ также прямой: это угол $ABC$ по условию. Значит, четырёхугольник $BPHK$ имеет три прямых угла, четвёртый тоже прямой; это прямоугольник.",
    "Отрезки $BH$ и $PK$ — диагонали этого прямоугольника. Диагонали прямоугольника равны:",
    "$$PK=BH=15.$$"
   ],
   "fig": "23.fipi.5FC087"
  },
  {
   "id": "23.fipi.A83F83",
   "group": "altitude_diameter",
   "fipi": "A83F83",
   "text": "Точка $H$ является основанием высоты $BH$, проведённой из вершины прямого угла $B$ прямоугольного треугольника $ABC$. Окружность с диаметром $BH$ пересекает стороны $AB$ и $CB$ в точках $P$ и $K$ соответственно. Найдите $PK$, если $BH = 11$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "11",
     "tex": "11"
    }
   ],
   "answerTex": "$11$",
   "steps": [
    "[[fig:23.fipi.A83F83]] По условию $BH=11$, $BH$ — диаметр окружности, $P$ лежит на $AB$, $K$ — на $CB$. Проведём $PH$ и $KH$.",
    "Вписанные углы $BPH$ и $BKH$ опираются на диаметр $BH$, поэтому оба равны $90^\\circ$. Следовательно, $PH\\perp AB$ и $KH\\perp BC$.",
    "Угол $PBK$ также прямой: это угол $ABC$ по условию. Значит, четырёхугольник $BPHK$ имеет три прямых угла, четвёртый тоже прямой; это прямоугольник.",
    "Отрезки $BH$ и $PK$ — диагонали этого прямоугольника. Диагонали прямоугольника равны:",
    "$$PK=BH=11.$$"
   ],
   "fig": "23.fipi.A83F83"
  },
  {
   "id": "23.fipi.D5F808",
   "group": "tangent_center",
   "fipi": "D5F808",
   "text": "Окружность с центром на стороне $AC$ треугольника $ABC$ проходит через вершину $C$ и касается прямой $AB$ в точке $B$. Найдите $AC$, если диаметр окружности равен 8,4, а $AB = 4$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "10",
     "tex": "10"
    }
   ],
   "answerTex": "$10$",
   "steps": [
    "[[fig:23.fipi.D5F808]] Обозначим центр окружности через $O$. По условию диаметр равен $8{,}4$, $AB=4$, а $O$ лежит на стороне $AC$. Радиус:",
    "$$R=OB=OC=\\dfrac{8{,}4}{2}=4{,}2.$$",
    "Радиус к точке касания перпендикулярен касательной: $OB\\perp AB$. Поэтому треугольник $ABO$ прямоугольный. По теореме Пифагора:",
    "$$AO^2=AB^2+OB^2=4^2+4{,}2^2=16+17{,}64=33{,}64.$$",
    "$$AO=\\sqrt{33{,}64}=5{,}8.$$",
    "Точка $O$ лежит между $A$ и $C$, поэтому:",
    "$$AC=AO+OC=5{,}8+4{,}2=10.$$"
   ],
   "fig": "23.fipi.D5F808"
  },
  {
   "id": "23.fipi.6D4E75",
   "group": "tangent_center",
   "fipi": "6D4E75",
   "text": "Окружность с центром на стороне $AC$ треугольника $ABC$ проходит через вершину $C$ и касается прямой $AB$ в точке $B$. Найдите диаметр окружности, если $AB = 1$, $AC = 5$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "24/5",
     "tex": "4{,}8"
    }
   ],
   "answerTex": "$4{,}8$",
   "steps": [
    "[[fig:23.fipi.6D4E75]] Пусть $O$ — центр окружности, $R=OB=OC$. По условию $AB=1$, $AC=5$. Так как $O$ лежит на стороне $AC$, $AO=5−R$.",
    "Радиус $OB$ перпендикулярен касательной $AB$. Применяем теорему Пифагора к прямоугольному треугольнику $ABO$:",
    "$$(5−R)^2=1^2+R^2.$$",
    "$$25−10R+R^2=1+R^2.$$",
    "$$10R=25−1=24.$$",
    "$$R=\\dfrac{24}{10}=2{,}4.$$",
    "$$d=2R=2\\cdot2{,}4=4{,}8.$$"
   ],
   "fig": "23.fipi.6D4E75"
  },
  {
   "id": "23.fipi.F0C3BD",
   "group": "tangent_center",
   "fipi": "F0C3BD",
   "text": "Окружность с центром на стороне $AC$ треугольника $ABC$ проходит через вершину $C$ и касается прямой $AB$ в точке $B$. Найдите $AC$, если диаметр окружности равен 3,6, а $AB = 8$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "10",
     "tex": "10"
    }
   ],
   "answerTex": "$10$",
   "steps": [
    "[[fig:23.fipi.F0C3BD]] Обозначим центр окружности через $O$. По условию диаметр равен $3{,}6$, $AB=8$, а $O$ лежит на стороне $AC$. Радиус:",
    "$$R=OB=OC=\\dfrac{3{,}6}{2}=1{,}8.$$",
    "Радиус к точке касания перпендикулярен касательной: $OB\\perp AB$. Поэтому треугольник $ABO$ прямоугольный. По теореме Пифагора:",
    "$$AO^2=AB^2+OB^2=8^2+1{,}8^2=64+3{,}24=67{,}24.$$",
    "$$AO=\\sqrt{67{,}24}=8{,}2.$$",
    "Точка $O$ лежит между $A$ и $C$, поэтому:",
    "$$AC=AO+OC=8{,}2+1{,}8=10.$$"
   ],
   "fig": "23.fipi.F0C3BD"
  },
  {
   "id": "23.fipi.C911B9",
   "group": "tangent_center",
   "fipi": "C911B9",
   "text": "Окружность с центром на стороне $AC$ треугольника $ABC$ проходит через вершину $C$ и касается прямой $AB$ в точке $B$. Найдите $AC$, если диаметр окружности равен 16, а $AB = 15$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "25",
     "tex": "25"
    }
   ],
   "answerTex": "$25$",
   "steps": [
    "[[fig:23.fipi.C911B9]] Обозначим центр окружности через $O$. По условию диаметр равен $16$, $AB=15$, а $O$ лежит на стороне $AC$. Радиус:",
    "$$R=OB=OC=\\dfrac{16}{2}=8.$$",
    "Радиус к точке касания перпендикулярен касательной: $OB\\perp AB$. Поэтому треугольник $ABO$ прямоугольный. По теореме Пифагора:",
    "$$AO^2=AB^2+OB^2=15^2+8^2=225+64=289.$$",
    "$$AO=\\sqrt{289}=17.$$",
    "Точка $O$ лежит между $A$ и $C$, поэтому:",
    "$$AC=AO+OC=17+8=25.$$"
   ],
   "fig": "23.fipi.C911B9"
  },
  {
   "id": "23.fipi.0A90C5",
   "group": "tangent_center",
   "fipi": "0A90C5",
   "text": "Окружность с центром на стороне $AC$ треугольника $ABC$ проходит через вершину $C$ и касается прямой $AB$ в точке $B$. Найдите диаметр окружности, если $AB = 2$, $AC = 8$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "15/2",
     "tex": "7{,}5"
    }
   ],
   "answerTex": "$7{,}5$",
   "steps": [
    "[[fig:23.fipi.0A90C5]] Пусть $O$ — центр окружности, $R=OB=OC$. По условию $AB=2$, $AC=8$. Так как $O$ лежит на стороне $AC$, $AO=8−R$.",
    "Радиус $OB$ перпендикулярен касательной $AB$. Применяем теорему Пифагора к прямоугольному треугольнику $ABO$:",
    "$$(8−R)^2=2^2+R^2.$$",
    "$$64−16R+R^2=4+R^2.$$",
    "$$16R=64−4=60.$$",
    "$$R=\\dfrac{60}{16}=3{,}75.$$",
    "$$d=2R=2\\cdot3{,}75=7{,}5.$$"
   ],
   "fig": "23.fipi.0A90C5"
  },
  {
   "id": "23.fipi.118EC8",
   "group": "tangent_center",
   "fipi": "118EC8",
   "text": "Окружность с центром на стороне $AC$ треугольника $ABC$ проходит через вершину $C$ и касается прямой $AB$ в точке $B$. Найдите диаметр окружности, если $AB = 3$, $AC = 9$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "8",
     "tex": "8"
    }
   ],
   "answerTex": "$8$",
   "steps": [
    "[[fig:23.fipi.118EC8]] Пусть $O$ — центр окружности, $R=OB=OC$. По условию $AB=3$, $AC=9$. Так как $O$ лежит на стороне $AC$, $AO=9−R$.",
    "Радиус $OB$ перпендикулярен касательной $AB$. Применяем теорему Пифагора к прямоугольному треугольнику $ABO$:",
    "$$(9−R)^2=3^2+R^2.$$",
    "$$81−18R+R^2=9+R^2.$$",
    "$$18R=81−9=72.$$",
    "$$R=\\dfrac{72}{18}=4.$$",
    "$$d=2R=2\\cdot4=8.$$"
   ],
   "fig": "23.fipi.118EC8"
  },
  {
   "id": "23.fipi.EFA5CC",
   "group": "tangent_center",
   "fipi": "EFA5CC",
   "text": "Окружность с центром на стороне $AC$ треугольника $ABC$ проходит через вершину $C$ и касается прямой $AB$ в точке $B$. Найдите диаметр окружности, если $AB = 9$, $AC = 12$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "21/4",
     "tex": "5{,}25"
    }
   ],
   "answerTex": "$5{,}25$",
   "steps": [
    "[[fig:23.fipi.EFA5CC]] Пусть $O$ — центр окружности, $R=OB=OC$. По условию $AB=9$, $AC=12$. Так как $O$ лежит на стороне $AC$, $AO=12−R$.",
    "Радиус $OB$ перпендикулярен касательной $AB$. Применяем теорему Пифагора к прямоугольному треугольнику $ABO$:",
    "$$(12−R)^2=9^2+R^2.$$",
    "$$144−24R+R^2=81+R^2.$$",
    "$$24R=144−81=63.$$",
    "$$R=\\dfrac{63}{24}=2{,}625.$$",
    "$$d=2R=2\\cdot2{,}625=5{,}25.$$"
   ],
   "fig": "23.fipi.EFA5CC"
  },
  {
   "id": "23.fipi.F6CC6F",
   "group": "tangent_center",
   "fipi": "F6CC6F",
   "text": "Окружность с центром на стороне $AC$ треугольника $ABC$ проходит через вершину $C$ и касается прямой $AB$ в точке $B$. Найдите $AC$, если диаметр окружности равен 6,4, а $AB = 6$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "10",
     "tex": "10"
    }
   ],
   "answerTex": "$10$",
   "steps": [
    "[[fig:23.fipi.F6CC6F]] Обозначим центр окружности через $O$. По условию диаметр равен $6{,}4$, $AB=6$, а $O$ лежит на стороне $AC$. Радиус:",
    "$$R=OB=OC=\\dfrac{6{,}4}{2}=3{,}2.$$",
    "Радиус к точке касания перпендикулярен касательной: $OB\\perp AB$. Поэтому треугольник $ABO$ прямоугольный. По теореме Пифагора:",
    "$$AO^2=AB^2+OB^2=6^2+3{,}2^2=36+10{,}24=46{,}24.$$",
    "$$AO=\\sqrt{46{,}24}=6{,}8.$$",
    "Точка $O$ лежит между $A$ и $C$, поэтому:",
    "$$AC=AO+OC=6{,}8+3{,}2=10.$$"
   ],
   "fig": "23.fipi.F6CC6F"
  },
  {
   "id": "23.fipi.19BB60",
   "group": "tangent_center",
   "fipi": "19BB60",
   "text": "Окружность с центром на стороне $AC$ треугольника $ABC$ проходит через вершину $C$ и касается прямой $AB$ в точке $B$. Найдите $AC$, если диаметр окружности равен 15, а $AB = 4$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "16",
     "tex": "16"
    }
   ],
   "answerTex": "$16$",
   "steps": [
    "[[fig:23.fipi.19BB60]] Обозначим центр окружности через $O$. По условию диаметр равен $15$, $AB=4$, а $O$ лежит на стороне $AC$. Радиус:",
    "$$R=OB=OC=\\dfrac{15}{2}=7{,}5.$$",
    "Радиус к точке касания перпендикулярен касательной: $OB\\perp AB$. Поэтому треугольник $ABO$ прямоугольный. По теореме Пифагора:",
    "$$AO^2=AB^2+OB^2=4^2+7{,}5^2=16+56{,}25=72{,}25.$$",
    "$$AO=\\sqrt{72{,}25}=8{,}5.$$",
    "Точка $O$ лежит между $A$ и $C$, поэтому:",
    "$$AC=AO+OC=8{,}5+7{,}5=16.$$"
   ],
   "fig": "23.fipi.19BB60"
  },
  {
   "id": "23.fipi.631164",
   "group": "tangent_center",
   "fipi": "631164",
   "text": "Окружность с центром на стороне $AC$ треугольника $ABC$ проходит через вершину $C$ и касается прямой $AB$ в точке $B$. Найдите диаметр окружности, если $AB = 3$, $AC = 5$.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "16/5",
     "tex": "3{,}2"
    }
   ],
   "answerTex": "$3{,}2$",
   "steps": [
    "[[fig:23.fipi.631164]] Пусть $O$ — центр окружности, $R=OB=OC$. По условию $AB=3$, $AC=5$. Так как $O$ лежит на стороне $AC$, $AO=5−R$.",
    "Радиус $OB$ перпендикулярен касательной $AB$. Применяем теорему Пифагора к прямоугольному треугольнику $ABO$:",
    "$$(5−R)^2=3^2+R^2.$$",
    "$$25−10R+R^2=9+R^2.$$",
    "$$10R=25−9=16.$$",
    "$$R=\\dfrac{16}{10}=1{,}6.$$",
    "$$d=2R=2\\cdot1{,}6=3{,}2.$$"
   ],
   "fig": "23.fipi.631164"
  },
  {
   "id": "23.fipi.DD14BB",
   "group": "circle_chords",
   "fipi": "DD14BB",
   "text": "Отрезки $AB$ и $CD$ являются хордами окружности. Найдите расстояние от центра окружности до хорды $CD$, если $AB = 30$, $CD = 40$, а расстояние от центра окружности до хорды $AB$ равно 20.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "15",
     "tex": "15"
    }
   ],
   "answerTex": "$15$",
   "steps": [
    "[[fig:23.fipi.DD14BB]] Пусть $O$ — центр окружности; $H$ и $K$ — основания перпендикуляров к хордам $AB$ и $CD$. По условию $AB=30$, $OH=20$, $CD=40$.",
    "Перпендикуляр из центра делит хорду пополам:",
    "$$AH=\\dfrac{AB}{2}=\\dfrac{30}{2}=15.$$",
    "По теореме Пифагора в прямоугольном треугольнике $OHA$:",
    "$$R^2=OA^2=OH^2+AH^2=20^2+15^2=400+225=625.$$",
    "$$CK=\\dfrac{CD}{2}=\\dfrac{40}{2}=20.$$",
    "В прямоугольном треугольнике $OKC$:",
    "$$OK^2=OC^2−CK^2=625−20^2=625−400=225.$$",
    "$$OK=\\sqrt{225}=15.$$"
   ],
   "fig": "23.fipi.DD14BB"
  },
  {
   "id": "23.fipi.1B191C",
   "group": "circle_chords",
   "fipi": "1B191C",
   "text": "Отрезки $AB$ и $CD$ являются хордами окружности. Найдите расстояние от центра окружности до хорды $CD$, если $AB = 40$, $CD = 42$, а расстояние от центра окружности до хорды $AB$ равно 21.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "20",
     "tex": "20"
    }
   ],
   "answerTex": "$20$",
   "steps": [
    "[[fig:23.fipi.1B191C]] Пусть $O$ — центр окружности; $H$ и $K$ — основания перпендикуляров к хордам $AB$ и $CD$. По условию $AB=40$, $OH=21$, $CD=42$.",
    "Перпендикуляр из центра делит хорду пополам:",
    "$$AH=\\dfrac{AB}{2}=\\dfrac{40}{2}=20.$$",
    "По теореме Пифагора в прямоугольном треугольнике $OHA$:",
    "$$R^2=OA^2=OH^2+AH^2=21^2+20^2=441+400=841.$$",
    "$$CK=\\dfrac{CD}{2}=\\dfrac{42}{2}=21.$$",
    "В прямоугольном треугольнике $OKC$:",
    "$$OK^2=OC^2−CK^2=841−21^2=841−441=400.$$",
    "$$OK=\\sqrt{400}=20.$$"
   ],
   "fig": "23.fipi.1B191C"
  },
  {
   "id": "23.fipi.83F622",
   "group": "circle_chords",
   "fipi": "83F622",
   "text": "Отрезки $AB$ и $CD$ являются хордами окружности. Найдите расстояние от центра окружности до хорды $CD$, если $AB = 36$, $CD = 48$, а расстояние от центра окружности до хорды $AB$ равно 24.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "18",
     "tex": "18"
    }
   ],
   "answerTex": "$18$",
   "steps": [
    "[[fig:23.fipi.83F622]] Пусть $O$ — центр окружности; $H$ и $K$ — основания перпендикуляров к хордам $AB$ и $CD$. По условию $AB=36$, $OH=24$, $CD=48$.",
    "Перпендикуляр из центра делит хорду пополам:",
    "$$AH=\\dfrac{AB}{2}=\\dfrac{36}{2}=18.$$",
    "По теореме Пифагора в прямоугольном треугольнике $OHA$:",
    "$$R^2=OA^2=OH^2+AH^2=24^2+18^2=576+324=900.$$",
    "$$CK=\\dfrac{CD}{2}=\\dfrac{48}{2}=24.$$",
    "В прямоугольном треугольнике $OKC$:",
    "$$OK^2=OC^2−CK^2=900−24^2=900−576=324.$$",
    "$$OK=\\sqrt{324}=18.$$"
   ],
   "fig": "23.fipi.83F622"
  },
  {
   "id": "23.fipi.C96A5C",
   "group": "circle_chords",
   "fipi": "C96A5C",
   "text": "Отрезки $AB$ и $CD$ являются хордами окружности. Найдите длину хорды $CD$, если $AB = 10$, а расстояния от центра окружности до хорд $AB$ и $CD$ равны соответственно 12 и 5.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "24",
     "tex": "24"
    }
   ],
   "answerTex": "$24$",
   "steps": [
    "[[fig:23.fipi.C96A5C]] Пусть $O$ — центр окружности; $H$ и $K$ — основания перпендикуляров к хордам $AB$ и $CD$. По условию $AB=10$, $OH=12$, $OK=5$.",
    "Перпендикуляр из центра делит хорду пополам:",
    "$$AH=\\dfrac{AB}{2}=\\dfrac{10}{2}=5.$$",
    "По теореме Пифагора в прямоугольном треугольнике $OHA$:",
    "$$R^2=OA^2=OH^2+AH^2=12^2+5^2=144+25=169.$$",
    "В прямоугольном треугольнике $OKC$ радиус $OC$ тот же:",
    "$$CK^2=OC^2−OK^2=169−5^2=169−25=144.$$",
    "$$CK=\\sqrt{144}=12.$$",
    "$$CD=2CK=2\\cdot12=24.$$"
   ],
   "fig": "23.fipi.C96A5C"
  },
  {
   "id": "23.fipi.0A27C6",
   "group": "circle_chords",
   "fipi": "0A27C6",
   "text": "Отрезки $AB$ и $CD$ являются хордами окружности. Найдите расстояние от центра окружности до хорды $CD$, если $AB = 14$, $CD = 48$, а расстояние от центра окружности до хорды $AB$ равно 24.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "7",
     "tex": "7"
    }
   ],
   "answerTex": "$7$",
   "steps": [
    "[[fig:23.fipi.0A27C6]] Пусть $O$ — центр окружности; $H$ и $K$ — основания перпендикуляров к хордам $AB$ и $CD$. По условию $AB=14$, $OH=24$, $CD=48$.",
    "Перпендикуляр из центра делит хорду пополам:",
    "$$AH=\\dfrac{AB}{2}=\\dfrac{14}{2}=7.$$",
    "По теореме Пифагора в прямоугольном треугольнике $OHA$:",
    "$$R^2=OA^2=OH^2+AH^2=24^2+7^2=576+49=625.$$",
    "$$CK=\\dfrac{CD}{2}=\\dfrac{48}{2}=24.$$",
    "В прямоугольном треугольнике $OKC$:",
    "$$OK^2=OC^2−CK^2=625−24^2=625−576=49.$$",
    "$$OK=\\sqrt{49}=7.$$"
   ],
   "fig": "23.fipi.0A27C6"
  },
  {
   "id": "23.fipi.141DCA",
   "group": "circle_chords",
   "fipi": "141DCA",
   "text": "Отрезки $AB$ и $CD$ являются хордами окружности. Найдите длину хорды $CD$, если $AB = 24$, а расстояния от центра окружности до хорд $AB$ и $CD$ равны соответственно 16 и 12.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "32",
     "tex": "32"
    }
   ],
   "answerTex": "$32$",
   "steps": [
    "[[fig:23.fipi.141DCA]] Пусть $O$ — центр окружности; $H$ и $K$ — основания перпендикуляров к хордам $AB$ и $CD$. По условию $AB=24$, $OH=16$, $OK=12$.",
    "Перпендикуляр из центра делит хорду пополам:",
    "$$AH=\\dfrac{AB}{2}=\\dfrac{24}{2}=12.$$",
    "По теореме Пифагора в прямоугольном треугольнике $OHA$:",
    "$$R^2=OA^2=OH^2+AH^2=16^2+12^2=256+144=400.$$",
    "В прямоугольном треугольнике $OKC$ радиус $OC$ тот же:",
    "$$CK^2=OC^2−OK^2=400−12^2=400−144=256.$$",
    "$$CK=\\sqrt{256}=16.$$",
    "$$CD=2CK=2\\cdot16=32.$$"
   ],
   "fig": "23.fipi.141DCA"
  },
  {
   "id": "23.fipi.CCD3C9",
   "group": "circle_chords",
   "fipi": "CCD3C9",
   "text": "Отрезки $AB$ и $CD$ являются хордами окружности. Найдите длину хорды $CD$, если $AB = 18$, а расстояния от центра окружности до хорд $AB$ и $CD$ равны соответственно 12 и 9.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "24",
     "tex": "24"
    }
   ],
   "answerTex": "$24$",
   "steps": [
    "[[fig:23.fipi.CCD3C9]] Пусть $O$ — центр окружности; $H$ и $K$ — основания перпендикуляров к хордам $AB$ и $CD$. По условию $AB=18$, $OH=12$, $OK=9$.",
    "Перпендикуляр из центра делит хорду пополам:",
    "$$AH=\\dfrac{AB}{2}=\\dfrac{18}{2}=9.$$",
    "По теореме Пифагора в прямоугольном треугольнике $OHA$:",
    "$$R^2=OA^2=OH^2+AH^2=12^2+9^2=144+81=225.$$",
    "В прямоугольном треугольнике $OKC$ радиус $OC$ тот же:",
    "$$CK^2=OC^2−OK^2=225−9^2=225−81=144.$$",
    "$$CK=\\sqrt{144}=12.$$",
    "$$CD=2CK=2\\cdot12=24.$$"
   ],
   "fig": "23.fipi.CCD3C9"
  },
  {
   "id": "23.fipi.3F5FE3",
   "group": "circle_chords",
   "fipi": "3F5FE3",
   "text": "Отрезки $AB$ и $CD$ являются хордами окружности. Найдите длину хорды $CD$, если $AB = 16$, а расстояния от центра окружности до хорд $AB$ и $CD$ равны соответственно 15 и 8.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "30",
     "tex": "30"
    }
   ],
   "answerTex": "$30$",
   "steps": [
    "[[fig:23.fipi.3F5FE3]] Пусть $O$ — центр окружности; $H$ и $K$ — основания перпендикуляров к хордам $AB$ и $CD$. По условию $AB=16$, $OH=15$, $OK=8$.",
    "Перпендикуляр из центра делит хорду пополам:",
    "$$AH=\\dfrac{AB}{2}=\\dfrac{16}{2}=8.$$",
    "По теореме Пифагора в прямоугольном треугольнике $OHA$:",
    "$$R^2=OA^2=OH^2+AH^2=15^2+8^2=225+64=289.$$",
    "В прямоугольном треугольнике $OKC$ радиус $OC$ тот же:",
    "$$CK^2=OC^2−OK^2=289−8^2=289−64=225.$$",
    "$$CK=\\sqrt{225}=15.$$",
    "$$CD=2CK=2\\cdot15=30.$$"
   ],
   "fig": "23.fipi.3F5FE3"
  },
  {
   "id": "23.fipi.CFEE3D",
   "group": "circle_chords",
   "fipi": "CFEE3D",
   "text": "Отрезки $AB$ и $CD$ являются хордами окружности. Найдите длину хорды $CD$, если $AB = 12$, а расстояния от центра окружности до хорд $AB$ и $CD$ равны соответственно 8 и 6.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "16",
     "tex": "16"
    }
   ],
   "answerTex": "$16$",
   "steps": [
    "[[fig:23.fipi.CFEE3D]] Пусть $O$ — центр окружности; $H$ и $K$ — основания перпендикуляров к хордам $AB$ и $CD$. По условию $AB=12$, $OH=8$, $OK=6$.",
    "Перпендикуляр из центра делит хорду пополам:",
    "$$AH=\\dfrac{AB}{2}=\\dfrac{12}{2}=6.$$",
    "По теореме Пифагора в прямоугольном треугольнике $OHA$:",
    "$$R^2=OA^2=OH^2+AH^2=8^2+6^2=64+36=100.$$",
    "В прямоугольном треугольнике $OKC$ радиус $OC$ тот же:",
    "$$CK^2=OC^2−OK^2=100−6^2=100−36=64.$$",
    "$$CK=\\sqrt{64}=8.$$",
    "$$CD=2CK=2\\cdot8=16.$$"
   ],
   "fig": "23.fipi.CFEE3D"
  },
  {
   "id": "23.fipi.DF648D",
   "group": "circle_chords",
   "fipi": "DF648D",
   "text": "Отрезки $AB$ и $CD$ являются хордами окружности. Найдите расстояние от центра окружности до хорды $CD$, если $AB = 20$, $CD = 48$, а расстояние от центра окружности до хорды $AB$ равно 24.",
   "fields": [
    {
     "id": "ans",
     "label": "Ответ:",
     "type": "num",
     "value": "10",
     "tex": "10"
    }
   ],
   "answerTex": "$10$",
   "steps": [
    "[[fig:23.fipi.DF648D]] Пусть $O$ — центр окружности; $H$ и $K$ — основания перпендикуляров к хордам $AB$ и $CD$. По условию $AB=20$, $OH=24$, $CD=48$.",
    "Перпендикуляр из центра делит хорду пополам:",
    "$$AH=\\dfrac{AB}{2}=\\dfrac{20}{2}=10.$$",
    "По теореме Пифагора в прямоугольном треугольнике $OHA$:",
    "$$R^2=OA^2=OH^2+AH^2=24^2+10^2=576+100=676.$$",
    "$$CK=\\dfrac{CD}{2}=\\dfrac{48}{2}=24.$$",
    "В прямоугольном треугольнике $OKC$:",
    "$$OK^2=OC^2−CK^2=676−24^2=676−576=100.$$",
    "$$OK=\\sqrt{100}=10.$$"
   ],
   "fig": "23.fipi.DF648D"
  }
 ]
};
