"""Цвет листа и точность переноса вариантов ответа и координатной прямой."""
import io
import os
import re
import socket
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect, sync_playwright

import test_prompt_board_solution as board
from test_prompt_board_task_colors import set_board_theme, settled
from test_prompt_field_settings import close_menu_settings, open_menu_settings


INEQUALITY = """__trainerCatalog.openAt('L1',0);
Object.assign(curTask,{prompt:'Решите неравенство 8x − 8 ≥ 7x − 41.',
 options:['(−∞; −33]', '(−∞; −33)', '[−33; +∞)', '(−∞; 33]'], correctIndex:2});
renderCurrentTask();"""


def fipi(code):
    return f"""(async () => {{
      const m = (await __trainerCatalog.list()).find(m => m.fipi.includes('{code}'));
      if (__trainerCatalog.openAt(m.id,m.fipi.indexOf('{code}')).fipi !== '{code}') throw Error('ФИПИ');
      document.querySelector('#tabExam').click();
    }})()"""


def sample(image,xy):
    return image.getpixel((round(image.width*xy[0]), round(image.height*xy[1])))


def close_color(actual, expected, tolerance=6):
    assert max(abs(a-b) for a,b in zip(actual,expected)) <= tolerance, (actual,expected)


def snapshot(locator):
    return Image.open(io.BytesIO(locator.screenshot(animations="disabled", style='#bdTrainersActions{visibility:hidden!important}'))).convert("RGB")


def save(image, name):
    if folder := os.getenv("MATHH_TASK_THEME_SHOTS"):
        folder = Path(folder)
        folder.mkdir(exist_ok=True,parents=True)
        image.save(folder/(name+".png"))


def card_view(page, ident, width=395):
    page.evaluate("""([id,width])=>{
      const o=taskObjById(id);
      setZoom(width/o.w, o.points[0].x+o.w/2, o.points[0].y+o.h/2, cssW/2, cssH/2);
      boardsRedraw();
    }""",[ident,width])
    settled(page)
    return page.locator(f'.bd-task[data-id="{ident}"]')


def add(page, tid, prepare, mode, name):
    board.open_trainer(page,tid,tid+".html",prepare)
    frame=page.frame_locator("#bdTrainersIframe")
    expect(frame.locator("html")).to_have_attribute("data-theme",mode)
    panel=frame.locator("#questionPanel")
    page.mouse.move(1,1)
    original=snapshot(panel)
    width=panel.bounding_box()["width"]
    coords=panel.evaluate("""root=>{
      const r=root.getBoundingClientRect(), point=(el,x,y)=>{
        const b=el.getBoundingClientRect();return [(b.left-r.left+b.width*x)/r.width,(b.top-r.top+b.height*y)/r.height];
      };
      const points={body:[.77,.035],option:point(root.querySelector('.mcq-btn'),.78,.5)};
      const line=root.querySelector('.numline-wrap');
      if(line)points.diagram=point(line,.6,.21);
      return points;
    }""")
    ident=board.add(page)[0]["id"]
    board.close_panel(page)
    actual=snapshot(card_view(page,ident,width))
    for xy in coords.values():
        close_color(sample(actual,xy),sample(original,xy))
    assert sample(actual,coords["body"]) != sample(actual,coords["option"])
    save(original,name+"-тренажёр")
    save(actual,name+"-доска")
    return ident,coords,original


def choose(page,group,value):
    open_menu_settings(page)
    page.locator('#'+group).get_by_role("radio",name=value,exact=True).check()
    close_menu_settings(page)
    settled(page)


def run(browser,engine):
    with browser.new_context(color_scheme="dark",device_scale_factor=2) as ctx:
        page,errors=board.open_board(ctx)
        page.evaluate("()=>MathhThemeProfile.write('home',{mode:'dark',accent:{id:'inf'}})")
        set_board_theme(page,mode="dark",accent="inf")
        choose(page,"fieldPaper","Светлый")
        expect(page.locator("html")).to_have_attribute("data-theme","dark")
        expect(page.locator("html")).to_have_attribute("data-task-theme","light")
        ids=[]
        for code in ("BA6A17","EC80EC","EDFEDE"):
            ident,coords,original=add(page,"oge7",fipi(code),"light",engine+"-"+code)
            ids.append(ident)
            if code == 'BA6A17': line_coords=coords
        ident,coords,original=add(page,"oge13",INEQUALITY,"light",engine+"-неравенство")
        selected=page.locator(f'.bd-task[data-id="{ident}"] .bd-task-opt').nth(2)
        selected.click()
        expect(selected).to_have_class(re.compile(r'\bgood\b'))
        answer_state=page.evaluate("id=>taskObjById(id).task.st",ident)
        more=page.evaluate("async id=>(await makeSimilarTask(id,'right')).id",ids[1])
        page.evaluate("async id=>{const o=taskObjById(id);await reflowTaskWidth(id,o.w*1.04,'ie')}",ids[1])
        expect(page.frame_locator('.bd-gen-frame').locator('html')).to_have_attribute('data-theme','light')
        for obj_id in (ids[1],more):
            assert page.evaluate("id=>taskObjById(id).css.colors.mode",obj_id)=="light"
        choose(page,"fieldPaper","Тёмный")
        expect(page.locator("html")).to_have_attribute("data-task-theme","dark")
        old=page.locator(f'.bd-task[data-id="{ident}"]')
        board.focus_on(page,ident)
        dark=snapshot(old)
        assert max(sample(dark,coords["body"]))<100, sample(dark,coords["body"])
        assert max(sample(dark,coords["option"]))<115, sample(dark,coords["option"])
        set_board_theme(page,mode="light")
        _,dark_coords,dark_original=add(page,"oge7",fipi("BA6A17"),"dark",engine+"-тёмный")
        converted=snapshot(card_view(page,ids[0]))
        for point in ("body","option","diagram"):
            close_color(sample(converted,line_coords[point]),sample(dark_original,dark_coords[point]))
        assert page.evaluate("id=>taskObjById(id).task.st",ident)==answer_state
        open_menu_settings(page)
        picker=page.get_by_label("Выбрать цвет холста")
        picker.evaluate("e=>{e.value='#fff3cb'; e.dispatchEvent(new Event('input',{bubbles:true}))}")
        expect(page.locator("#fieldTaskMode input[value=light]")).to_be_checked()
        page.locator("#fieldTaskMode input[value=dark]").check()
        save(snapshot(page.locator('#bdSettingsPop')),engine+"-настройки")
        close_menu_settings(page)
        page.reload()
        page.evaluate(board.T.BOOT_JS)
        page.wait_for_function("() => window.getDB?.().boards.length")
        page.evaluate("window.openBoard('bA')")
        expect(page.locator("html")).to_have_attribute("data-board-paper","#fff3cb")
        expect(page.locator("html")).to_have_attribute("data-task-theme","dark")
        add(page,"oge7",fipi("EDFEDE"),"dark",engine+"-после-перезагрузки")
        # Локальная доска блокирует внешние запросы. WebKit сообщает об отмене
        # отправки Broadcast при перезагрузке страницы через pageerror.
        unexpected=[e for e in errors if 'ResizeObserver loop' not in e
                    and not ('/realtime/v1/api/broadcast?' in e and 'access control checks' in e)]
        assert not unexpected, unexpected


if __name__=="__main__":
    with socket.socket() as sock:
        sock.bind(("127.0.0.1",0))
        board.T.PORT=sock.getsockname()[1]
    board.T.BASE=f"http://127.0.0.1:{board.T.PORT}"
    with board.local_server(),sync_playwright() as pw:
        for engine in os.getenv("MATHH_THEME_BROWSERS","chromium,webkit").split(","):
            with getattr(pw,engine).launch() as browser:
                run(browser,engine)
            print(engine,"— режим листа, оба снимка задания, плюс, ширина, ответы и сохранение: готово",flush=True)
