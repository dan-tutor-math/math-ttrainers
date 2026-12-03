"""ОГЭ №10. Условие с рисунком и разбор берём в том виде, как их показывает тренажёр."""
from tools.cards.core import Skip, card_base, collect_catalog, convert_html, has_tex, in_page

FAMILY = "b_oge10"
PAGES = [{"slug": "oge10", "href": "oge10.html", "deps": ["oge10.html", "oge10-fipi-bank.js"]}]
UI_TEXT = {}
FRACTIONS = {"classMap": {"vfrac": "c-frac", "vnum": "c-num", "vden": "c-den"}}

# При обычном снятии карточки встроенные стили пропадают. Без черты над A ∪ B
# у задачи меняется смысл. В карточках такую запись уже умеет показывать KaTeX.
CAPTURE_COMPLEMENTS = r"""tid => {
    const prompt = document.getElementById('f').contentDocument.getElementById('questionPromptText');
    const marked = [...prompt.querySelectorAll('span[style]')].filter(el => el.style.textDecorationLine === 'overline');
    if (!marked.length) return null;
    for (const el of marked) {
        const expression = el.textContent.replaceAll('∪', '\\cup ').replaceAll('∩', '\\cap ');
        katex.render('\\overline{' + expression + '}', el);
        el.style.removeProperty('text-decoration');
    }
    return CardCollect.grab(tid);
}"""


def _extra(page, raw):
    captured = page.evaluate(CAPTURE_COMPLEMENTS, raw["tid"])
    if captured:
        raw.update(captured)
    raw["solution"] = convert_html(page, in_page(page, "curTask.explain"), FRACTIONS)["html"]
    raw["bank_answer"] = in_page(page, "OGE10_FIPI.tasks.find(t => t.fipi === curTask.fipi).answer")


def collect(page, slug, limit=None):
    page.add_script_tag(url="../../katex-0.18.5.js")
    return collect_catalog(page, PAGES[0]["href"], limit=limit, extra=_extra)


def normalize(raw):
    card = card_base(raw)
    if card["answer"]["value"] != raw["bank_answer"]:
        raise Skip(f"ответ страницы {card['answer']['value']} отличается от ответа банка {raw['bank_answer']}")
    card["solution"] = raw["solution"]
    card["math"] = "tex" if has_tex(card["text"], card["solution"]) else "html"
    return card
