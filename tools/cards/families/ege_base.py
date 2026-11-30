"""ЕГЭ база — один заранее собранный файл карточек на номер КИМ."""

from tools.cards.core import card_base, in_page

FAMILY = "ege_base"
PAGES = [
    {
        "slug": f"ege_base_n{n}",
        "href": f"ege_base.html?n={n}",
        "deps": ["ege_base.html", "ege-base-fipi.js", f"ege-base-fipi{n}.js"],
    }
    for n in range(1, 22)
]
UI_TEXT = {}

# Страница сама загружает банк, выбирает прототипы и определяет поля ответа.
# Условия базового ЕГЭ уже содержат готовую разметку, поэтому в сборщике
# достаточно разобрать её, не открывая и не перерисовывая каждое задание.
READ_NUMBER = """(() => {
  const t = task(S.n);
  return {
    protos: catalogProtos(t),
    tasks: Object.fromEntries(t.protos.filter(p => p.fipi).map(p => [p.id, {
      fipi: p.fipi, text: p.text, steps: p.steps,
      fields: fieldsOf(p)
    }]))
  };
})()"""

CONVERT = """([rows, href]) => {
  const opts = { rawTex: true, detached: true, base: new URL('../../' + href, location.href) };
  return rows.map(p => {
    const condition = CardCollect.convertHtml(p.text, opts);
    const steps = (p.steps || []).map(step => CardCollect.convertHtml(step, opts));
    if (steps.some(s => s.tables.length || s.figs.length)) throw new Error('Рисунок или таблица в решении ' + p.fipi);
    const info = { kind: 'fields', fields: ttTaskFields(p.fields, 'ru') };
    return {
      ...condition,
      tex: condition.tex.length || steps.some(step => step.tex.length),
      solution: steps.map(s => '<div class="c-line">' + s.html + '</div>').join(''),
      info
    };
  });
}"""


def collect(page, slug, limit=None):
    pg = next(p for p in PAGES if p["slug"] == slug)
    href = pg["href"]
    meta = page.evaluate("h => CardCollect.open(h)", href)
    page.evaluate("n => CardCollect.list(n)", meta["n"])
    bank = in_page(page, READ_NUMBER)
    places = [
        (p["id"], pos, fipi, bank["tasks"][p["tasks"][pos]])
        for p in bank["protos"] for pos, fipi in enumerate(p["fipi"]) if fipi
    ]
    selected = places[:limit]
    rows = page.evaluate(CONVERT, [[p for _, _, _, p in selected], href])
    return [
        dict(meta, **row, proto=proto, pos=pos, fipi=fipi) | {"slug": slug}
        for (proto, pos, fipi, p), row in zip(selected, rows, strict=True)
    ], len(places)


def normalize(raw):
    card = card_base(raw)
    card["solution"] = raw["solution"] or None
    return card
