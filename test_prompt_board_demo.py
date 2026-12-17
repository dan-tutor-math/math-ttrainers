"""Демосеанс использует штатные страницы и сбрасывается при выходе."""
import json

from playwright.sync_api import expect, sync_playwright
from test_prompt20_board_zoom_slider import BASE, local_server


def run(browser, width):
    context = browser.new_context(viewport={"width": width, "height": 850})
    context.route("https://**/*", lambda route: route.abort())
    page = context.new_page()
    page.set_default_timeout(7000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(f"{BASE}/index.html?subject=soc")
    page.evaluate("""async () => {
      await MathhThemeProfile.firstAppearance;
      await MathhThemeProfile.write('tab', {mode:'dark', accent:null, background:'lines'});
    }""")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    expect(page.locator("html")).to_have_attribute("data-bg", "lines")
    assert page.evaluate("MathhAccent.get()") is None
    legacy = '{"boards":[{"id":"private-board","name":"Личная доска"}]}'
    page.evaluate("value => localStorage.setItem('ogeBoards:v1', value)", legacy)
    page.locator("#homeDemoLink").click()

    frame = page.frame_locator("#mathhDemoFrame")
    frame.locator("#tabSchedule").wait_for()
    frame.locator("#scHost").get_by_text("Аня", exact=True).first.wait_for()
    expect(frame.locator("html")).to_have_attribute("data-theme", "dark")
    expect(frame.locator("html")).to_have_attribute("data-bg", "lines")
    expect(frame.locator("html")).to_have_attribute("data-mathh-accent", "soc")
    assert "demoAppearance" not in page.url
    assert frame.locator("#scrAuth").is_hidden()
    assert frame.locator("body").evaluate(
        '() => indexedDB === null && localStorage.getItem("ogeBoards:v1") === null'
    )
    notice = page.locator(".demo-session-notice")
    toggle = notice.get_by_role("button", name="Сценарии")
    works_link = notice.get_by_role("link", name="Работы")
    panel = notice.locator("#demoScenarios")
    expect(frame.locator("#tabs").get_by_role("link", name="Работы")).to_have_count(0)
    expect(panel).to_be_hidden()
    motion = toggle.evaluate("""button => {
      button.click();
      const panel = document.getElementById(button.getAttribute('aria-controls'));
      const style = getComputedStyle(panel);
      const rect = button.getBoundingClientRect();
      return {
        aligned: Math.abs(panel.offsetLeft + parseFloat(style.transformOrigin) - rect.left - rect.width / 2) < 1,
        transition: style.transitionProperty.includes('transform'),
        below: panel.getBoundingClientRect().top >= rect.bottom - 3,
      };
    }""")
    assert all(motion.values()), motion
    expect(panel).to_be_visible()
    page.keyboard.press("Escape")
    expect(toggle).to_be_focused()
    expect(panel).to_be_hidden()
    page.emulate_media(reduced_motion="reduce")
    toggle.click()
    assert panel.evaluate("el => getComputedStyle(el).transform") == "none"
    page.keyboard.press("Escape")
    expect(panel).to_be_hidden()
    page.emulate_media(reduced_motion="no-preference")
    toggle.click()
    expect(notice.locator("#demoTaxYear")).to_have_value("2027")
    amount = lambda selector: int("".join(filter(str.isdecimal, notice.locator(selector).inner_text())))
    assert amount("#demoAnnualIncome") == 874500
    assert amount("#demoPatent") == 52470
    expect(notice.locator("#demoPatentYear")).to_have_text("2027")
    info = notice.locator("#demoScenarioInfo")
    info_button = notice.locator("#demoScenarioInfoToggle")
    expect(info).to_be_hidden()
    info_button.click()
    expect(info).to_contain_text("ИП без работников")
    expect(info).to_contain_text("полный календарный год")
    notice.locator("#demoTaxSource").press("Escape")
    expect(info).to_be_hidden()
    expect(info_button).to_be_focused()
    scenarios = {
        "moscow-region": (1662964, 99778),
        "tula": (305545, 18333),
        "rostov": (1702625, 102158),
        "petersburg": (1364750, 81885),
        "leningrad": (1709250, 102555),
        "kazan": (1325000, 79500),
        "chelny": (1258750, 75525),
    }
    def dataset():
        return frame.locator("body").evaluate("""async () => {
          const {income, students, templates, works} = MathhDemo.state;
          const t = (await ScheduleCloud.listTemplates())[0];
          const groups = await ScheduleCloud.listGroups();
          const monday = Schedule.mondayOf(Payments.today());
          const rows = await ScheduleCloud.listRange(monday, Payments.addDays(monday, 6));
          const rates = (await Payments.weekInfo(students.map(s => s.id))).rates;
          const weekly = rows.flatMap(row => row.people.map(p =>
            Payments.rateOn(rates[p.student_id], row.day, row.format))).reduce((a,b) => a+b, 0);
          return {
            weekly, income, name:t.name, works:works.map(w => w.id),
            group:groups[0].id, template:templates[0].id,
            pattern:rows.map(r => [r.day, r.start_min, r.format, r.people.length]),
            fits:rows.length === t.slots.length && rows.every(r => t.slots.some(s =>
              r.from_slot === s.id && r.start_min === s.start_min && r.day === Payments.addDays(monday, s.weekday - 1))),
          };
        }""")
    def check_week():
        result = dataset()
        income = result["income"]
        assert result["fits"]
        assert result["weekly"] == income["weekly"] > 0
        assert abs(result["weekly"] * income["teachingWeeks"] - income["base"]) < 0.001 * income["base"]
        assert len(result["pattern"]) == income["lessons"]
        return result

    moscow = check_week()
    page.mouse.click(5, panel.bounding_box()["y"] + 20)
    expect(toggle).to_have_attribute("aria-expanded", "false")
    frame.locator("#scHost").get_by_role("button", name="Шаблоны недели").click()
    expect(frame.locator("#tplSel")).to_contain_text("Москва")
    toggle.click()
    for region, (income, patent) in scenarios.items():
        notice.locator("#demoRegion").select_option(region, force=True)
        assert amount("#demoAnnualIncome") == income
        assert amount("#demoPatent") == patent
        scenario = check_week()
        for key in ("pattern", "works", "group", "template"):
            assert scenario[key] != moscow[key]
        expect(frame.locator("#tplSel")).to_contain_text(scenario["name"])
        if region == "tula":
            assert len(scenario["pattern"]) < len(moscow["pattern"])
            frame.locator("body").evaluate("""() => ScheduleCloud.updateLesson(
              MathhDemo.state.lessons[0].id, {note:'Черновик для Тулы'})""")
    chelny = check_week()
    notice.locator("#demoTaxYear").select_option("2026", force=True)
    assert amount("#demoAnnualIncome") == 1190350
    assert amount("#demoPatent") == 71421
    chelny2026 = check_week()
    for key in ("pattern", "works", "group", "template"):
        assert chelny2026[key] != chelny[key]
    toggle.click()
    frame.locator("#scHost").get_by_role("button", name="Занятия", exact=True).click()
    frame.locator("body").evaluate("""async () => {
        await MathhThemeProfile.firstAppearance;
        await MathhThemeProfile.write('section', {mode:'dark', background:'dots',
          accent:{id:'custom',color:'#b34a10'}});
      }""")
    expect(frame.locator("html")).to_have_attribute("data-theme", "dark")
    expect(frame.locator("html")).to_have_attribute("data-bg", "dots")
    assert frame.locator("html").get_attribute("data-mathh-accent")
    assert page.locator(".demo-session-notice").evaluate(
        "node => node.style.getPropertyValue('--ink') === getComputedStyle("
        "document.querySelector('#mathhDemoFrame').contentDocument.documentElement).getPropertyValue('--ink')"
    )
    frame.locator("#cabExperimentalLink").click()
    expect(frame.locator(".ex-scheduled-row")).to_have_count(len(chelny2026["pattern"]))
    toggle.click()
    expect(notice.locator("#demoPatentYear")).to_have_text("2026")
    assert amount("#demoPatent") == 71421
    notice.locator("#demoTaxYear").select_option("2027", force=True)
    notice.locator("#demoRegion").select_option("tula", force=True)
    expect(frame.locator(".ex-scheduled-row")).to_have_count(5)
    assert frame.locator("body").evaluate("() => MathhDemo.state.lessons[0].note") == "Черновик для Тулы"
    works_link.click()
    expect(frame.locator("#workList .wcard")).to_have_count(2)
    expect(works_link).to_have_attribute("aria-current", "page")
    expect(toggle).to_have_attribute("aria-expanded", "false")
    assert frame.locator("body").evaluate("() => MathhDemo.state.works.every(w => w.id.startsWith('demo-tula-2027-'))")
    frame.locator(".cabinet-link").first.click()
    expect(frame.locator(".ex-scheduled-row")).to_have_count(5)
    toggle.click()
    notice.locator("#demoRegion").select_option("moscow", force=True)
    expect(frame.locator(".ex-scheduled-row")).to_have_count(len(moscow["pattern"]))
    assert check_week() == moscow
    toggle.click()
    frame.locator("body").evaluate("""async () => {
        await MathhThemeProfile.firstAppearance;
        await MathhThemeProfile.write('section', {mode:'dark'});
    }""")
    frame.locator(".ex-scene-toggle").click()
    appearance = frame.locator("#exAppearance")
    glass = panel
    bar = frame.locator(".ex-head .ex-account")
    read_glass = "el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).backdropFilter]"
    appearance.get_by_role("radio", name="Тонированное", exact=True).check()
    tinted = glass.evaluate(read_glass)
    assert tinted == bar.evaluate(read_glass) and tinted[0] != "rgba(0, 0, 0, 0)"
    appearance.get_by_role("radio", name="Бесцветное", exact=True).check()
    clear = glass.evaluate(read_glass)
    assert clear == bar.evaluate(read_glass) and clear[0] == "rgba(0, 0, 0, 0)"
    appearance.locator("#homeGlassSlider").fill("70")
    assert clear[1] != glass.evaluate(read_glass)[1]
    appearance.get_by_role("button", name="Закрыть оформление").click()
    works_link.click()
    frame.locator("#workList .wcard").first.wait_for()
    frame.locator(".cabinet-link").first.click()
    expect(frame.locator(".ex-scheduled-row")).to_have_count(len(moscow["pattern"]))
    frame.get_by_role("button", name="Общие настройки").click()
    frame.get_by_role("link", name="Обычный кабинет").click()
    frame.locator("#tabSchedule").wait_for()
    frame.locator('a[href="boards.html"]').first.click()
    grid = frame.locator("#blGrid")
    grid.get_by_text("Линейные уравнения", exact=True).click()
    name = frame.locator("#bdName")
    name.wait_for()
    assert name.input_value() == "Линейные уравнения"
    frame.locator("#railPdf").click()
    with page.expect_download() as downloaded:
        frame.locator("#pdfDownloadBtn").click()
    assert downloaded.value.path().read_bytes().startswith(b"%PDF-")
    name.fill("Правка исходного урока")
    frame.locator("#bdBack").click()
    grid.get_by_text("Линейные уравнения", exact=True).click()
    assert name.input_value() == "Линейные уравнения", "пример должен сбрасываться"
    frame.locator("#bdBack").click()

    for title in ("Своя первая", "Своя вторая"):
        frame.locator("#blCreateBoard").click()
        name.fill(title)
        if title == "Своя первая":
            frame.locator('.bd-tool[data-tool="pen"]').click()
            canvas = frame.locator("#boardCv").bounding_box()
            x = canvas["x"] + canvas["width"] / 2
            y = canvas["y"] + canvas["height"] / 2
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x + 55, y + 30, steps=6)
            page.mouse.up()
            assert frame.locator("body").evaluate('() => B.objects.length') > 0
        if title == "Своя вторая":
            with page.expect_download() as downloaded:
                frame.locator("#railBackup").click()
            data = json.loads(downloaded.value.path().read_text())
            assert data["board"]["name"] == title
        frame.locator("#bdBack").click()
    dialogs = []
    def on_alert(dialog):
        dialogs.append(dialog.message)
        dialog.dismiss()
    page.on("dialog", on_alert)
    frame.locator("#blCreateBoard").click()
    assert dialogs[-1] == "В демо можно создать до двух своих досок."
    page.remove_listener("dialog", on_alert)

    frame.locator("#blToIndex").click()
    frame.locator('a[href="boards.html"]').first.click()
    grid.get_by_text("Своя первая", exact=True).click()
    expect(name).to_have_value("Своя первая")
    assert frame.locator("body").evaluate('() => B.objects.length') > 0
    frame.locator("#bdBack").click()
    frame.locator("#blToIndex").click()
    toggle.click()
    notice.get_by_role("link", name="Полупараллелка · Проценты").click()
    expect(toggle).to_have_attribute("aria-expanded", "false")
    expect(name).to_have_value("Проценты")
    frame.locator("#deckModeLesson").click()
    assert frame.locator("body").evaluate('() => deckAnimCur(deckCur())') == 0
    frame.locator('#deckAnimDots button[data-step="1"]').click()
    assert frame.locator("body").evaluate('() => deckAnimCur(deckCur())') == 1
    frame.locator("#bdBack").click()
    frame.locator("#blToIndex").click()
    works_link.click()
    frame.get_by_text("Линейные уравнения", exact=True).wait_for()
    work = frame.locator(".wcard").filter(has_text="Линейные уравнения")
    work.get_by_role("button", name="Ещё").click()
    work.get_by_text("Открыть как ученик").click()
    expect(frame.locator("#wTitle")).to_have_text("Линейные уравнения")
    frame.locator("#wName").fill("Пробный ученик")
    frame.locator("#wStart").click()
    frame.get_by_text("3x + 5 = 20", exact=True).first.wait_for()

    page.once("dialog", lambda dialog: dialog.accept())
    page.get_by_role("button", name="Выйти из демо").click()
    page.wait_for_url("**/index.html")
    assert page.evaluate('() => localStorage.getItem("ogeBoards:v1")') == legacy

    page.locator("#homeDemoLink").click()
    frame.locator('a[href="boards.html"]').first.click()
    grid.get_by_text("Линейные уравнения", exact=True).wait_for()
    assert not grid.get_by_text("Своя первая").count()
    frame.locator("#blCreateBoard").click()
    name.fill("Закрытие вкладки")
    page.close()
    page = context.new_page()
    page.goto(f"{BASE}/cabinet.html?demo=1")
    frame = page.frame_locator("#mathhDemoFrame")
    frame.locator('a[href="boards.html"]').first.click()
    grid = frame.locator("#blGrid")
    grid.get_by_text("Линейные уравнения", exact=True).wait_for()
    assert not grid.get_by_text("Закрытие вкладки").count()
    assert not errors, errors
    context.close()


def test_entry_custom_appearance(browser, width):
    context = browser.new_context(viewport={"width": width, "height": 850}, color_scheme="dark")
    context.route("https://**/*", lambda route: route.abort())
    page = context.new_page()
    page.goto(f"{BASE}/index.html")
    accent = {"id": "custom", "color": "#603abb"}
    page.evaluate("""async accent => {
      await MathhThemeProfile.firstAppearance;
      await MathhThemeProfile.write('tab', {mode:'light', accent, background:'dots'});
    }""", accent)
    page.locator("#lgMenuToggle").click()
    page.locator("#homeLandscapeToggle").click()
    page.keyboard.press("Escape")
    scene = page.locator("#homeSceneBackdrop img")
    expect(scene).to_be_visible()
    photo = scene.get_attribute("src")
    source_ink = page.locator("html").evaluate("el => getComputedStyle(el).getPropertyValue('--ink')")
    page.locator("#homeDemoLink").click()
    frame = page.frame_locator("#mathhDemoFrame")
    root = frame.locator("html")
    expect(root).to_have_attribute("data-theme", "light")
    expect(root).to_have_attribute("data-bg", "dots")
    assert root.evaluate("() => MathhAccent.get()") == accent
    assert root.evaluate("el => getComputedStyle(el).getPropertyValue('--ink')") == source_ink
    expect(frame.locator("#homeSceneBackdrop img")).to_have_attribute("src", photo)
    page.locator(".demo-session-notice").get_by_role("link", name="Работы").click()
    expect(frame.locator("#workList .wcard").first).to_be_visible()
    expect(root).to_have_attribute("data-theme", "light")
    expect(root).to_have_attribute("data-bg", "dots")
    assert root.evaluate("() => MathhAccent.get()") == accent
    page.reload()
    expect(root).to_have_attribute("data-theme", "light")
    expect(root).to_have_attribute("data-bg", "dots")
    expect(frame.locator("#homeSceneBackdrop img")).to_have_attribute("src", photo)
    context.close()


if __name__ == "__main__":
    with local_server(), sync_playwright() as pw:
        for engine, width in ((pw.chromium, 1280), (pw.webkit, 390)):
            browser = engine.launch()
            run(browser, width)
            test_entry_custom_appearance(browser, width)
            browser.close()
            print(f"OK {engine.name}, {width}px")
