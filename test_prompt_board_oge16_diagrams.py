"""Чертежи ФИПИ 25984A и 7EA942 видны после вставки на доску."""
import base64
import os
from pathlib import Path

from PIL import ImageChops
from playwright.sync_api import sync_playwright

import test_prompt_board_task_colors as colors

board = colors.board
CASES = (
    ("q_rh_r_tg", "25984A"),
    ("c_tri_dist", "7EA942"),
)


def ink(image):
    gray = image.convert("L")
    background = gray.histogram().index(max(gray.histogram()))
    return ImageChops.difference(gray, gray.point(lambda _value: background)).point(
        lambda value: 255 if value > 32 else 0
    )


def main():
    with board.local_server(), sync_playwright() as pw:
        browser = getattr(pw, os.getenv("MATHH_TEST_BROWSER", "chromium")).launch()
        page, errors = board.open_board(browser.new_context())
        for mode, code in CASES:
            colors.set_board_theme(page, mode="dark")
            board.open_trainer(page, "oge15_18", "oge15_18.html?n=16", f"""(() => {{
              const proto = '{mode}', code = '{code}';
              const list = ALL_MODES.find(m => m.id === proto).fipiList;
              const pos = list.findIndex(task => task.fipi === code);
              if (pos < 0 || !__trainerCatalog.openAt(proto, pos).ok) throw Error(code);
              document.getElementById('tabPractice').click();
            }})()""")
            frame = page.frame_locator("#bdTrainersIframe")
            diagram = frame.locator("#questionPanel .geom-figure")
            actions = page.locator("#bdTrainersActions")
            actions.evaluate("(el) => { el.style.visibility='hidden' }")
            source = colors.photo(diagram)
            actions.evaluate("(el) => { el.style.visibility='' }")
            obj = board.add(page)[0]
            css = obj["css"]
            assert css["paperRects"], f"{code}: нет области рисунка"
            board.close_panel(page)
            page.evaluate("""id => {
              const o = B.objects.find(o => o.id === id);
              const zoom = Math.min(1, (cssW-230)/o.w, (cssH-200)/o.h);
              setZoom(zoom, o.points[0].x+o.w/2, o.points[0].y+o.h/2, cssW/2, cssH/2);
            }""", obj["id"])
            colors.settled(page)
            root = page.locator(f'.bd-task[data-id="{obj["id"]}"]')
            left, top, right, bottom = css["paperRects"][0]
            width, height = css["w"], css["h"]
            # Новая запись хранит координаты со всеми полями карточки.
            captured = colors.region(colors.photo(root), (left/width, top/height, right/width, bottom/height))
            if directory := os.getenv("MATHH_OGE16_SHOTS"):
                destination = Path(directory)
                destination.mkdir(parents=True, exist_ok=True)
                source.save(destination / f"{code}-trainer.png")
                colors.photo(root).save(destination / f"{code}-board-full.png")
                png = page.evaluate("id=>B.objects.find(o=>o.id===id).src", obj["id"])
                (destination / f"{code}-raw.png").write_bytes(base64.b64decode(png.split(',')[1]))
                captured.save(destination / f"{code}-board.png")
            source_ink = ink(source)
            found_ink = ink(captured)
            source_density = source_ink.histogram()[255] / (source.width * source.height)
            captured_density = found_ink.histogram()[255] / (captured.width * captured.height)
            assert .55 < captured_density / source_density < 1.65, (code, found_ink.getbbox())
            assert found_ink.getbbox(), (code, "рисунок пустой")
            for actual, expected, actual_size, expected_size in zip(
                    found_ink.getbbox(), source_ink.getbbox(), captured.size * 2, source.size * 2):
                assert abs(actual/actual_size - expected/expected_size) < .07, (code, found_ink.getbbox(), source_ink.getbbox())
            print(f"{code}: чертёж целиком и с обозначениями", flush=True)
        errors = [e for e in errors if not e.startswith("ResizeObserver loop completed")]
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
