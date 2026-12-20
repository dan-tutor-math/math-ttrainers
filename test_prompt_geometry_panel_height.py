"""ОГЭ №15–18: поле ответа и подпись ФИПИ остаются внутри карточки при поздней загрузке чертежа."""
import time

from playwright.sync_api import sync_playwright
from test_prompt_fipi15_18 import BASE, local_server


# Проверяем каждый отрисованный кадр, поскольку после завершения анимации сбой пропадает.
START_MONITOR = """() => {
    window.geometryFrames = [];
    function measure() {
        const panel = document.querySelector('#questionPanel');
        if (panel.getBoundingClientRect().height > 0) {
            const bottom = e => e.getBoundingClientRect().bottom;
            const answer = document.querySelector('#inputAnswerArea');
            const source = document.querySelector('#sourceNote');
            const calc = document.querySelector('#calcTools');
            const contentBottom = Math.max(bottom(answer), bottom(source));
            const image = panel.querySelector('img');
            window.geometryFrames.push({
                fipi: curTask.fipi,
                loaded: Boolean(image?.naturalWidth),
                outside: contentBottom - bottom(panel),
                overlap: contentBottom - calc.getBoundingClientRect().top,
            });
        }
        window.geometryMonitor = requestAnimationFrame(measure);
    }
    measure();
}"""


def check(browser, embedded):
    width = 1450 if embedded else 375
    theme = "light" if embedded else "dark"
    ctx = browser.new_context(viewport={"width": width, "height": 950}, color_scheme=theme)
    ctx.route('https://**/*', lambda route: route.abort())
    # Загрузка второго чертежа завершается до конца старой анимации высоты.
    def delayed_image(route):
        time.sleep(0.22)
        route.continue_()

    ctx.route('**/A002C2.png', delayed_image)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    if embedded:
        ctx.add_init_script("localStorage.setItem('bdPanel:link', JSON.stringify({ key: 'k'.repeat(43), devId: 'd', name: 'test', local: true }));")
        page.goto(f'{BASE}/boards-panel.html')
        page.wait_for_function('window.__boardPanel')
        page.evaluate("__boardPanel.openTrainer('oge15_18', 'oge15_18.html', 'Геометрия')")
        iframe = page.locator('#bpIframe')
        iframe.wait_for()
        trainer = iframe.element_handle().content_frame()
    else:
        page.goto(f'{BASE}/oge15_18.html')
        trainer = page.main_frame
    trainer.wait_for_function('window.__trainerCatalog !== undefined')
    assert trainer.locator("html").get_attribute("data-theme") == theme
    trainer.evaluate("__trainerCatalog.openAt('q_trap_area_ang', 2)")
    trainer.wait_for_function("document.querySelector('#questionPromptText img')?.naturalWidth > 0")
    page.wait_for_timeout(550)
    trainer.evaluate(START_MONITOR)
    trainer.locator('#tnNextTask').click()
    trainer.wait_for_function("curTask.fipi === 'A002C2' && document.querySelector('#questionPromptText img')?.naturalWidth > 0")
    page.wait_for_timeout(450)
    assert trainer.locator('#tnCount').inner_text() == '4 из 5'
    # Быстрое листание всех пяти заданий через штатные стрелки.
    for _ in range(5):
        trainer.locator('#tnNextTask').click()
        page.wait_for_timeout(65)
    page.wait_for_timeout(450)
    frames = trainer.evaluate('''() => {
        cancelAnimationFrame(window.geometryMonitor);
        return window.geometryFrames;
    }''')
    assert {frame['fipi'] for frame in frames} == {'D2652B', '03F9DB', '1CEEC4', 'A002C2', '24CEEC'}
    assert any(frame['fipi'] == 'A002C2' and frame['loaded'] for frame in frames), frames[-5:]
    bad = [frame for frame in frames if frame['outside'] > 1 or frame['overlap'] > 1]
    assert not bad, f'{len(bad)} кадров с наложением из {len(frames)}: {bad[:3]}'
    # После переходов по-прежнему можно проверить ответ и открыть разбор.
    assert trainer.locator('#tnCount').inner_text() == '4 из 5'
    trainer.locator('#tabPractice').click()
    trainer.locator('#showSolutionBtn').click()
    trainer.locator('#explainBox').wait_for()
    assert trainer.evaluate("""() => document.querySelector('#mainPanel').getBoundingClientRect().bottom
        <= document.querySelector('#calcTools').getBoundingClientRect().top + 1""")
    trainer.locator('#answerInput').fill('4')
    trainer.locator('#checkAnswerBtn').click()
    assert trainer.evaluate('taskAnswered')
    assert trainer.locator('#stSolved').inner_text() == '1'
    assert not errors, errors
    print(f'OK {browser.browser_type.name}, {"панель доски" if embedded else "телефон"}: {len(frames)} кадров, все пять заданий, ответ и разбор', flush=True)
    ctx.close()


if __name__ == '__main__':
    with local_server(), sync_playwright() as pw:
        for engine in ('chromium', 'webkit'):
            browser = getattr(pw, engine).launch()
            for embedded in (True, False):
                check(browser, embedded)
            browser.close()
