"""Доска сохраняет масштаб при плавном переходе к новой и последней карточке."""
from playwright.sync_api import expect, sync_playwright

import test_prompt66_board_live_tasks as env

env.PORT = 19370
env.BASE = f"http://127.0.0.1:{env.PORT}"
ADD = """async ([pages,id]) => {
  const img = document.createElement('canvas');
  img.width=200; img.height=140;
  img.getContext('2d').fillRect(5,5,20,20);
  const x = window.testStart.x + pages*sheetWpx() + cssW/cam.zoom+80;
  const y = window.testStart.y + 110;
  const o = await insertTaskImage(img.toDataURL(),null,{tid:'oge9',html:id},null,null,null,{x,y,w:200,h:140});
  saveDB();scheduleRedraw();
  return o.id;
}"""
VISIBLE = """id => {
  const o = B.objects.find(o => o.id === id), v = visibleBoardRect();
  return !!o && o.points[0].x >= v.x-1 && o.points[0].y >= v.y-1 &&
    o.points[0].x + o.w <= v.x+v.w+1 && o.points[0].y + o.h <= v.y+v.h+1;
}"""


def main():
    with env.local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        page, errors = env.open_board(browser.new_context())
        page.locator("#bdTrainersClose").click()
        settings = page.locator('[aria-controls="bdSettingsPop"]')
        toggle = page.locator("#bdTaskFollowToggle")
        last = page.locator("#bdTaskFollowLast")
        def open_settings():
            menu = page.locator("#lgMenuToggle")
            if menu.get_attribute("aria-expanded") != "true":
                menu.click()
            settings.click()

        open_settings()
        expect(toggle).to_be_checked()
        toggle.uncheck()
        expect(last).to_be_disabled()
        toggle.check()
        settings.click()
        page.evaluate("window.testStart = {...cam}")
        start = page.evaluate("window.testStart")

        first = page.evaluate(ADD, [0, "first"])
        page.wait_for_function(
            "x => cam.x > x+1 && taskFollowFrame !== 0", arg=start["x"]
        )
        page.wait_for_function("taskFollowFrame === 0")
        assert page.evaluate(VISIBLE, first)
        assert page.evaluate("cam.zoom") == start["zoom"]
        print("Короткий автопереход плавный, первая карточка видна.", flush=True)

        open_settings()
        toggle.uncheck()
        settings.click()
        current = page.evaluate("({...cam})")
        second = page.evaluate(ADD, [1, "second"])
        third = page.evaluate(ADD, [2, "third"])
        assert page.evaluate("({...cam})") == current
        assert not page.evaluate(VISIBLE, second) and not page.evaluate(VISIBLE, third)
        open_settings()
        expect(last).to_be_enabled()
        last.click()
        page.wait_for_function("x=>cam.x>x+1 && taskFollowFrame!==0", arg=current["x"])
        page.wait_for_function("taskFollowFrame === 0")
        assert page.evaluate(VISIBLE, third)
        assert page.evaluate("cam.zoom") == start["zoom"]
        assert not page.evaluate(VISIBLE, second)
        print("Без автоперехода вид стоит на месте. Кнопка плавно переходит к третьему заданию на другом листе.", flush=True)
        page.emulate_media(reduced_motion="reduce")
        open_settings()
        toggle.check()
        settings.click()
        fourth = page.evaluate(ADD, [3, "fourth"])
        assert page.evaluate("taskFollowFrame === 0")
        assert page.evaluate(VISIBLE, fourth)
        assert page.evaluate("cam.zoom") == start["zoom"]
        print("При уменьшенном движении камера сразу приводит к четвёртой карточке.", flush=True)
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
