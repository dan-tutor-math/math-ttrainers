"""Полный ОГЭ на листах двух форматов. Общее условие у всех вопросов блока."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect

import test_prompt15_works_stage1 as env
import test_prompt_board_variant as app

env.PORT = 19368
env.BASE = app.SITE = f"http://127.0.0.1:{env.PORT}"
BANK = {
    6: "oge6", 7: "oge7", 8: "oge8", 9: "oge9", 10: "oge10",
    14: "oge14", 15: "oge15_18", 16: "oge15_18", 17: "oge15_18",
    18: "oge18", 19: "oge19", **dict.fromkeys(range(20, 23), "oge_part2"),
}
SEED = """async bank => {
  const part = OgeStories.forSet('tariff_fipi')[0];
  const blocks = await (await fetch('cards/oge1_5.json')).json();
  const five = part.ids.map((id,i)=>{
    const card = blocks.cards.find(c=>c.id === 'fipi:'+id);
    return {id:'sample-'+(i+1),type:'card',tid:'oge1_5',slug:'oge1_5',card:card.id,task:card.answer};
  });
  const rest = await Promise.all(Array.from({length:20},(_,i)=>i+6).map(async n=>{
    const slug = bank[n];
    if (!slug) return {id:'sample-'+n,type:'task',tid:'oge'+n,variantMarkup:'<p>Найдите значение выражения 3 + '+n+'.</p>',
      task:{kind:'fields',fields:[{id:'p',label:'Ответ:',type:'num',value:String(3+n)}]}};
    const cards = (await (await fetch('cards/'+slug+'.json')).json()).cards;
    const c = cards.find(c=>c.n===n && c.answer);
    if (!c) throw Error(slug+' '+n);
    return {id:'sample-'+n,type:'card',slug,tid:slug,card:c.id,task:c.answer};
  }));
  __works.E.variants[0].blocks = [...five,...rest]; __works.E.cur=0;
}"""
GEOMETRY = """() => ({
  w:sheetWpx(), h:sheetHpx(),
  cards:B.objects.filter(o=>o.variantBatch).map(o=>({
    id:o.id,n:o.variantNumber,x:o.points[0].x,y:o.points[0].y,w:o.w,h:o.h
  }))
})"""


def verify_layout(board, portrait):
    geometry = board.evaluate(GEOMETRY)
    width, height, cards = (geometry[k] for k in ("w", "h", "cards"))
    assert [c["n"] for c in cards] == list(range(1, 26))
    sheets = {}
    for card in cards:
        col, row = int(card["x"] // width), int(card["y"] // height)
        assert card["x"] + card["w"] < (col + 1) * width
        assert card["y"] + card["h"] < (row + 1) * height
        sheets.setdefault((col, row), []).append(card)
    assert len(sheets) < 25
    assert [c["n"] for sheet in sheets.values() for c in sheet] == list(range(1, 26))
    side_by_side = False
    for sheet in sheets.values():
        for i, card in enumerate(sheet):
            for other in sheet[i+1:]:
                if abs(card["y"] - other["y"]) < 1:
                    side_by_side = True
                    assert card["x"] + card["w"] < other["x"]
                else:
                    assert card["y"] + card["h"] < other["y"]
    if directory := os.getenv("MATHH_OGE_COMPACT_SHOTS"):
        path = Path(directory)
        path.mkdir(parents=True, exist_ok=True)
        board.evaluate("""() => {
          const p = B.objects[0].points[0], sw = sheetWpx(), sh = sheetHpx();
          const scale = Math.min((cssW-230)/sw,(cssH-170)/sh);
          setZoom(scale,Math.floor(p.x/sw)*sw,Math.floor(p.y/sh)*sh,100,66);
        }""")
        board.wait_for_function("taskFollowFrame===0")
        board.screenshot(path=path / ("portrait-grid.png" if portrait else "landscape-grid.png"))
    assert side_by_side is (not portrait)
    print(f"{'Книжная' if portrait else 'Альбомная'} доска: 25 заданий в порядке, {len(sheets)} листов.", flush=True)
    return cards


def focus(board, card):
    board.evaluate("""id => {
      const o = B.objects.find(o=>o.id===id);
      setZoom(.8,o.points[0].x,o.points[0].y,100,100);
      scheduleRedraw();
    }""", card["id"])


def check_expansion(board, cards, portrait):
    # Длинному условию у нижней границы придётся найти свободное место.
    board.evaluate("""id => {
      const o = B.objects.find(o=>o.id===id);
      const pt = o.points[0], sh = sheetHpx(), sw = sheetWpx();
      const last = B.objects.filter(x=>x.variantBatch).at(-1).points[0];
      o.points = [{x: Math.floor(last.x/sw)*sw+24,y:(Math.floor(last.y/sh)+2)*sh-o.h-24}];
      B.objects.push({id:'handwritten',type:'line',points:[
        {x:o.points[0].x+20,y:o.points[0].y-35},
        {x:o.points[0].x+120,y:o.points[0].y-35}],width:3,color:'#336699'});
      scheduleRedraw();
    }""", cards[4]["id"])
    initial = board.evaluate(GEOMETRY)
    notes = board.evaluate("JSON.stringify(B.objects.find(o=>o.id==='handwritten'))")
    common = None
    for i, card in enumerate(cards[:5]):
        focus(board, card)
        root = board.locator(f'.bd-task[data-id="{card["id"]}"]')
        if i == 0:
            answer = board.evaluate("id=>B.objects.find(o=>o.id===id).task.fields[0].value", card["id"])
            field = root.locator("input").first
            field.fill(answer)
            field.press("Enter")
            expect(field).to_have_class("bd-task-in good")
        button = root.locator(".bd-story-toggle")
        expect(button).to_have_text("Показать общее условие")
        button.click()
        expect(button).to_have_attribute("aria-expanded", "true", timeout=10000)
        panel = root.locator(".bd-story-panel")
        expect(panel).to_be_visible()
        assert panel.locator("table").count() and panel.locator("img").count()
        text = panel.locator(".cr-text").inner_text()
        assert "На рисунке точками показано" in text
        if common is None:
            common = text
        assert text == common
        assert board.evaluate("""() => {
          const {rect:r} = openedVariantStory, sw=sheetWpx(), sh=sheetHpx();
          return r.x+r.w <= (Math.floor(r.x/sw)+1)*sw && r.y+r.h <= (Math.floor(r.y/sh)+1)*sh &&
            !B.objects.map(objectBBox).some(b=>b.minX<r.x+r.w && b.maxX>r.x && b.minY<r.y+r.h && b.maxY>r.y);
        }""")
        if i == 4 and (directory := os.getenv("MATHH_OGE_COMPACT_SHOTS")):
            path = Path(directory)
            path.mkdir(parents=True,exist_ok=True)
            board.wait_for_function("taskFollowFrame===0")
            board.screenshot(path=path / ("portrait-condition.png" if portrait else "landscape-condition.png"))
        panel.locator(".bd-story-close").click()
        expect(button).to_have_attribute("aria-expanded", "false")
        expect(panel).to_be_hidden()
    assert board.evaluate(GEOMETRY) == initial
    assert board.evaluate("JSON.stringify(B.objects.find(o=>o.id==='handwritten'))") == notes
    assert board.evaluate("B.objects[0].task.st.res") == "ok"


def main():
    with env.local_server(), env.sync_playwright() as pw:
        browser = pw.chromium.launch()
        for portrait in (False, True):
            ctx = env.new_context(browser,cards=True,viewport={"width":1450,"height":920})
            sess = {"user": {k:env.TEACHER[k] for k in ("id","email")}}
            ctx.add_init_script("localStorage.setItem('__fakesb_session',"+json.dumps(json.dumps(sess))+")")
            board = app.board_tab(ctx,"ОГЭ на доске")
            if portrait:
                board.evaluate("B.sheetCols=54; B.sheetRows=76; scheduleRedraw()")
            panel = app.open_panel(board)
            board.locator("#bdTrainersClose").click()
            panel.click("#bpBuild")
            panel.wait_for_selector("#scrBuild:not([hidden])")
            panel.evaluate("""() => {
              VariantSet.clear();
              VariantSet.add({exam:'oge',slug:'oge9',proto:'p1',count:1});
            }""")
            panel.wait_for_function("document.querySelector('#bdGoNote').textContent.includes('заданий: 1')")
            panel.click("#bdGo")
            panel.wait_for_selector("#wbCards")
            panel.click("#wbClose")
            panel.evaluate(SEED, {str(n): slug for n, slug in BANK.items()})
            panel.click("#wkBoardActions")
            expect(panel.locator("#wbLayout")).to_have_value("compact")
            panel.click("#wbCards")
            panel.wait_for_function("document.querySelector('#wbStatus').textContent.includes('Заданий: 25')",timeout=120000)
            layout = verify_layout(board, portrait)
            check_expansion(board, layout, portrait)
            ctx.close()
        browser.close()


if __name__ == "__main__":
    main()
