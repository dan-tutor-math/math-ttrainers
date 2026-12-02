"""Контраст тёмных панелей, полей и текста при смене предмета и личного цвета."""
import io
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import expect, sync_playwright

from test_prompt_cabinet_dark_text import luminance
from test_prompt_home_sign_in import site


def check_text(page, selector, palette):
    field = selector.endswith("::placeholder")
    item = page.locator(selector.removesuffix("::placeholder")).filter(visible=True).first
    expect(item).to_be_visible()
    color = item.evaluate("""(el, placeholder) => {
        const style = getComputedStyle(el, placeholder ? '::placeholder' : null);
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.fillStyle = style.color;
        ctx.fillRect(0, 0, 1, 1);
        const rgba = Array.from(ctx.getImageData(0, 0, 1, 1).data);
        let opacity = placeholder ? Number(style.opacity) : 1;
        for (let parent = el; parent; parent = parent.parentElement) {
            opacity *= Number(getComputedStyle(parent).opacity);
        }
        return {rgb: rgba.slice(0,3), alpha: opacity * rgba[3] / 255};
    }""", field)
    # На поле с фокусом и на стекле фон может отличаться от цвета ближайшей карточки.
    png = item.screenshot(animations="disabled", style="""
        *, *::placeholder { -webkit-text-fill-color:transparent!important;
            caret-color:transparent!important; text-shadow:none!important; }
    """)
    im = Image.open(io.BytesIO(png)).convert("RGB")
    alpha = color["alpha"]
    for x in (.25, .50, .72):
        bg = im.getpixel((int(im.width*x), im.height//2))
        fg = [a*alpha+b*(1-alpha) for a,b in zip(color["rgb"],bg)]
        light, dark = sorted((luminance(fg), luminance(bg)), reverse=True)
        ratio = (light+.05)/(dark+.05)
        assert ratio >= 4.5, (page.url, selector, palette, round(ratio, 2), bg)


def run(browser, base, width):
    with browser.new_context(color_scheme="dark", reduced_motion="reduce",
                             viewport={"width":width, "height":840}) as context:
        origin = urlsplit(base).netloc
        context.route("**/*", lambda route: route.continue_() if urlsplit(route.request.url).netloc == origin else route.abort())
        page = context.new_page()
        screens = [
            ("addition_embed.html", ["#customTop::placeholder", "#customGoBtn"]),
            ("ege_base.html?n=10", ["#prevTypeBtn", "#nextTypeBtn", ".check-btn"]),
            ("boards.html", ["#agEmail::placeholder", "#agPassword::placeholder", "#agSend"]),
            ("index.html", [".nav-tab.active .tab-label"]),
            ("stage.html?s=ABCD1234&to=index.html", ["#zoomLabel"]),
        ]
        for address, selectors in screens:
            page.goto(base + "/" + address)
            if address == "index.html":
                page.locator('#subjBar button[data-id="math"]').click()
            if address.startswith("ege_base"):
                page.locator(".mode-card[data-pid]").first.click()
            if address.startswith("addition"):
                page.locator("#customTop").focus()
            page.mouse.move(0, 0)
            for key in [None, "math", "inf", "phys", "rus", "soc", "eng",
                        "#000000", "#ffffff", "#ffff00", "#902bbd"]:
                page.evaluate("""k => { MathhAccent.set(k?.startsWith('#') ? 'custom' : k, k);
                    MathhAccent.preview(); }""", key)
                for selector in selectors:
                    check_text(page, selector, key)
        page.goto(base + "/ege_base.html?n=10")
        page.evaluate("MathhAccent.set(null)")
        page.emulate_media(color_scheme="light")
        expect(page.locator("html")).to_have_attribute("data-theme","light")
        assert not page.locator("body").evaluate("el=>getComputedStyle(el).getPropertyValue('--mathh-control-text').trim()")
        page.emulate_media(color_scheme="dark")
        page.locator(".mode-card[data-pid]").first.click()
        check_text(page, "#prevTypeBtn", "возврат в тёмную тему")


if __name__ == "__main__":
    with site() as base, sync_playwright() as pw:
        for engine, width in [(pw.chromium, 1280), (pw.webkit, 390)]:
            with engine.launch() as browser:
                run(browser, base, width)
                print(f"{engine.name}, {width} px — готово")
