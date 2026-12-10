"""Размер обеих панелей и одиночное/двойное нажатие масштаба доски."""
from playwright.sync_api import sync_playwright
from test_prompt20_board_zoom_slider import local_server, boot, state


def run(browser, touch=False):
    context = browser.new_context(viewport={"width": 1200, "height": 850}, has_touch=touch)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    boot(page)
    rail = page.locator('#bdRail')
    button = page.locator('#railZoomIn')
    initial = (rail.bounding_box(), button.bounding_box())
    handle = page.locator('#bdDockResize').bounding_box()
    x, y = handle['x'] + handle['width']/2, handle['y'] + handle['height']/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y - 70, steps=10)
    page.mouse.up()
    enlarged = (rail.bounding_box(), button.bounding_box())
    assert enlarged[0]['width'] > initial[0]['width'] * 1.3
    assert enlarged[1]['width'] > initial[1]['width'] * 1.3
    handle = page.locator('#bdDockResize').bounding_box()
    x, y = handle['x'] + handle['width']/2, handle['y'] + handle['height']/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y + 100, steps=10)
    page.mouse.up()
    smaller = button.bounding_box()
    assert smaller['width'] < initial[1]['width']
    page.reload()
    page.evaluate("() => { document.getElementById('authGate').style.display = 'none'; window.boardsAppBoot(); }")
    page.wait_for_function('() => window.getDB && window.getDB().boards.length')
    page.evaluate("() => window.openBoard('bA')")
    page.wait_for_function('() => boardActive')
    assert abs(button.bounding_box()['width'] - smaller['width']) < 1
    button.click()
    assert abs(state(page)['zoom'] - 1.25) < 0.001
    if touch:
        page.locator('#railZoomLabel').tap()
    else:
        page.locator('#railZoomLabel').click()
    assert state(page)['open'] and abs(state(page)['zoom'] - 1.25) < 0.001
    slider = page.locator('#bdZoomSlider').bounding_box()
    page.mouse.click(slider['x'] + slider['width']/2, slider['y'] + slider['height'] * .25)
    assert state(page)['zoom'] > 1.25
    page.wait_for_timeout(400)
    # Поле остаётся доступным для ввода; двойное нажатие сбрасывает масштаб.
    if touch:
        page.locator('#railZoomInput').tap()
        page.locator('#railZoomInput').tap()
    else:
        page.locator('#railZoomInput').dblclick()
    assert abs(state(page)['zoom'] - 1) < 0.001 and not state(page)['open']
    button.click()
    if touch:
        page.locator('#railZoomLabel').tap()
        page.locator('#railZoomInput').tap()
    else:
        page.locator('#railZoomLabel').click()
        page.locator('#railZoomInput').click()
    assert abs(state(page)['zoom'] - 1) < 0.001 and not state(page)['open']
    page.wait_for_timeout(400)
    page.locator('#railZoomLabel').click()
    page.locator('#railZoomInput').fill('175')
    page.locator('#railZoomInput').press('Enter')
    assert abs(state(page)['zoom'] - 1.75) < 0.001
    page.locator('#railZoomInput').press('Escape')
    assert not state(page)['open']
    assert not errors, errors
    context.close()


with local_server(), sync_playwright() as pw:
    for engine in (pw.chromium, pw.webkit):
        browser = engine.launch(headless=True)
        for touch in (False, True):
            run(browser, touch)
            print(f'OK {engine.name}, touch={touch}')
        browser.close()
