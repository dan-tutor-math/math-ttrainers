"""Действия панели, изоляция аккаунтов и три сопряжённых банка на вымышленных уроках."""
import json
import sys
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from test_prompt_mathh_side import QuietHandler

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import test_prompt_board_link as linked

TAURI = """() => {
  window.isTauri = true;
  window.requests = [];
  window.__TAURI_INTERNALS__ = {
    transformCallback: () => 1,
    invoke: async (name, args) => {
      if (name === 'chrome_control') {
        requests.push(args.request);
        if (args.request.op === 'displays') return {connected: true, value:[
          {id:'one',name:'Экран MacBook',isPrimary:true,presets:true,
            bounds:{left:0,top:0,width:1440,height:900},workArea:{left:0,top:30,width:1440,height:840}},
          {id:'two',name:'Второй дисплей',isPrimary:false,presets:true,
            bounds:{left:-400,top:-1200,width:2300,height:1200},workArea:{left:-400,top:-1175,width:2300,height:1175}},
        ]};
        return {connected: true, value: args.request.op.startsWith('preset-') ? 3 : {window:1}};
      }
    },
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = {unregisterListener: () => {}};
}"""
CABINET = """
  window.owner = 'teacher-demo';
  window.calls = {'st-a':'meet.example/a','st-b':'https://meet.example/b', 'st-c':'javascript:invalid'};
  window.rows = [
    {id:'pair', format:'pair', start_min:1040, dur_min:60, board_id:'board-pair',
      people:[{student_id:'st-a',pos:0,status:'plan'}, {guest_name:'Гость',pos:1,status:'plan'},
              {student_id:'st-b',pos:2,status:'plan'}, {student_id:'st-c',pos:3,status:'plan'}]},
    {id:'solo', format:'single', start_min:1040, dur_min:60,
      people:[{student_id:'st-a',pos:0,status:'plan'}]},
  ];
  window.CabinetCloud = {
    currentUser: async () => ({id:owner}),
    listStudents: async () => [
      {id:'st-a',name:'Александр'}, {id:'st-b',name:'Мария'}, {id:'st-c',name:'София'}],
    getSettings: async () => ({studentCallLinks:calls}),
    client: () => null,
  };
"""
SCHEDULE = """window.ScheduleCloud = {
    listRange: async (day) => rows.map(row => ({...row, day})),
};"""


def panel_actions(browser, base):
    context = browser.new_context(viewport={"width": 410, "height": 520})
    context.add_init_script(f"({TAURI})()")
    context.add_init_script("""(() => {
      localStorage.setItem('mathh-side-schedule-mode-v1',JSON.stringify('account'));
      localStorage.setItem('mathh-side-v1',JSON.stringify({call:true,noticeCall:true}));
      const RealDate=Date; const fixed=new RealDate(2026,11,18,17,20,0).getTime();
      window.Date=class extends RealDate {constructor(...a){super(...(a.length?a:[fixed]))} static now(){return fixed}};
    })()""")
    context.route("**/platform/cabinet-cloud.js", lambda route: route.fulfill(content_type="text/javascript", body=CABINET))
    context.route("**/platform/schedule-cloud.js", lambda route: route.fulfill(content_type="text/javascript", body=SCHEDULE))
    page = context.new_page()
    page.goto(base)
    card = page.locator("#card")
    notice = page.locator("#notice")
    expect(notice.locator("[data-lesson=pair]")).to_be_visible()
    notice.locator("[data-lesson=pair] [data-action=call]").click()
    expect(card).to_contain_text("Кому позвонить?")
    expect(card.locator(".call-choices button")).to_have_count(2)
    card.get_by_role("button", name="Мария", exact=True).click()
    expect(card).to_contain_text("Открыт звонок · Мария")
    request = page.evaluate("requests.at(-1)")
    assert (request["owner"], request["lesson"], request["student"], request["board"], request["url"]) == (
        "teacher-demo", "pair", "st-b", "board-pair", "https://meet.example/b")
    card.get_by_role("button", name="Банк заданий", exact=True).click()
    expect(card).to_contain_text("Банк открыт")
    assert page.evaluate("requests.at(-1).board") == "board-pair"
    card.get_by_role("button", name="Открыть доску", exact=True).click()
    expect(card).to_contain_text("Доска открыта")
    page.evaluate("rows[0].board_id = 'board-replaced'")
    card.get_by_role("button", name="Открыть доску", exact=True).click()
    expect(card).to_contain_text("Привязка занятия изменилась")
    assert page.evaluate("requests.filter(r => r.op === 'board').length") == 1
    page.evaluate("window.owner = 'another-teacher'")
    card.get_by_role("button", name="Банк заданий", exact=True).click()
    expect(card).to_contain_text("Аккаунт изменился")
    assert page.evaluate("requests.filter(r => r.op === 'bank').length") == 1

    settings = context.new_page()
    settings.set_viewport_size({"width": 360, "height": 540})
    settings.goto(base + "?settings")
    monitor = settings.get_by_label("Монитор", exact=True)
    expect(monitor.locator("option")).to_have_count(3)
    monitor.click()
    expect(settings.locator(".mathh-options")).to_be_visible()
    settings.keyboard.press("Escape")
    expect(settings.locator(".mathh-options")).to_have_count(0)
    monitor.click()
    settings.get_by_role("listbox").get_by_role("option", name="Второй дисплей").click()
    expect(monitor).to_have_value("two")
    for theme in ("Белое", "Чёрное"):
        settings.get_by_text(theme, exact=True).click()
        monitor.click()
        expect(settings.locator(".mathh-options")).to_be_visible()
        settings.keyboard.press("Escape")
    zoom = settings.get_by_label("Масштаб страниц")
    schematic = settings.locator(".preview-meeting-window").first
    expect(settings.locator(".preview-display")).to_have_count(2)
    expect(schematic).to_be_visible()
    before = schematic.evaluate("(item) => item.style.width")
    settings.get_by_label("Ширина окна").press("End")
    assert schematic.evaluate("(item) => item.style.width") != before
    assert settings.evaluate("requests.every(request => request.op === 'displays')")
    zoom.press("Home")
    zoom.press("ArrowRight")
    expect(zoom).to_have_value("51")
    expect(settings.locator("output[for=meeting-zoom]")).to_have_text("51%")
    settings.get_by_role("slider", name="Время демоуроков").press("End")
    expect(settings.locator("#demo-clock-status")).to_have_text("20:00")
    expect(settings.locator("output[for=meeting-width]")).to_have_text("1800 пкс")
    settings.get_by_role("button", name="Новый", exact=True).click()
    settings.get_by_label("Название пресета").fill("Только внешний")
    settings.get_by_role("button", name="Сохранить", exact=True).click()
    picker = settings.get_by_label("Пресет", exact=True)
    custom = picker.input_value()
    assert custom != "default"
    zoom.press("End")
    monitor.select_option("one")
    expect(zoom).to_have_value("200")
    picker.select_option("default")
    expect(zoom).to_have_value("51")
    expect(monitor).to_have_value("two")
    picker.select_option(custom)
    settings.get_by_role("button", name="Переименовать").click()
    settings.get_by_label("Название пресета").fill("Внешний экран")
    settings.get_by_role("button", name="Сохранить", exact=True).click()
    assert settings.evaluate("requests.every(request => request.op === 'displays')")
    settings.reload()
    expect(picker.locator("option:checked")).to_have_text("Внешний экран")
    expect(zoom).to_have_value("200")
    expect(monitor).to_have_value("one")
    settings.get_by_role("button", name="Разместить окна").click()
    expect(settings.locator(".settings-status")).to_contain_text("Окна размещены")
    request = settings.evaluate("requests.at(-1)")
    assert request["op"] == "preset-arrange"
    prefs = request["prefs"]
    assert (prefs["monitor"], prefs["zoom"], prefs["preset"]) == ("one", 200, custom), prefs
    context.close()


def layout_editor(browser, base):
    context = browser.new_context(viewport={"width": 390, "height": 780})
    mocked = TAURI.replace(
        "if (args.request.op === 'displays') return {connected: true, value:[",
        "const screens = ["
    ).replace("presets:true", "presets:true,editor:true,closeLayout:true").replace(
        "        ]};", """        ];
        const request = args.request;
        (window.browserRequests ||= []).push([args.browser, request.op]);
        const key = args.browser + ':' + request.prefs?.preset;
        if(request.op === 'displays') return {connected:true,value:screens};
        const records = window.layoutWindows ||= {};
        if (request.op === 'editor-state') return {connected:true,value:{
          screens, legacy:[], windows:(records[key] || []).map(({id}) => ({
            id, placement:window.manualPlacement?.id === id ? window.manualPlacement.placement : undefined,
          }))
        }};
        if (request.op === 'editor-open') records[key] = request.slots;
        if (request.op === 'editor-close') {
          const count = records[key].length;
          delete records[key];
          return {connected:true,value:{count,issues:[],placements:[]}};
        }
        if (request.op.startsWith('editor-')) return {connected:true,value:{
          count:request.slots.length,issues:[],windows:request.slots.map(({id})=>({id}))
        }};"""
    )
    context.add_init_script(f"({mocked})()")
    settings = context.new_page()
    settings.goto(base + "?settings")
    expect(settings.locator(".settings-status")).to_have_text("Chrome подключён.")
    preset = settings.get_by_label("Пресет", exact=True)
    monitor = settings.get_by_label("Монитор", exact=True)
    slot_picker = settings.get_by_label("Место", exact=True)
    saved = "JSON.parse(localStorage.getItem('mathh-side-meeting-presets-v1'))"
    arrange = settings.get_by_role("button", name="Открыть раскладку", exact=True)

    def new_preset(name):
        settings.get_by_role("button", name="Новый", exact=True).click()
        settings.get_by_label("Название пресета").fill(name)
        settings.get_by_role("button", name="Сохранить", exact=True).click()
        return preset.input_value()

    external = new_preset("Только внешний")
    monitor.select_option("two")
    arrange.click()
    expect(settings.locator(".settings-status")).to_contain_text("Раскладка открыта")
    two_screens = new_preset("Два экрана")
    settings.get_by_role("button", name="Добавить окно · Банк").click()
    settings.get_by_role("button", name="Добавить окно · Доска").click()
    target = settings.get_by_label("Доска для окна", exact=True)
    expect(target.locator("option")).not_to_have_count(1)
    target.focus()
    target.press("Enter")
    expect(settings.locator(".mathh-options")).to_be_visible()
    target.press("Escape")
    expect(settings.locator(".mathh-options")).to_have_count(0)
    board = target.locator("option").nth(1).get_attribute("value")
    target.select_option(board)
    board_slot = slot_picker.input_value()
    mini = settings.locator(f'[data-slot="{board_slot}"]')
    stage = settings.locator(".meeting-preview-stage")
    mini.scroll_into_view_if_needed()
    box, stage_box = mini.bounding_box(), stage.bounding_box()
    primary = settings.locator(".preview-display").first.bounding_box()
    settings.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    settings.mouse.down()
    settings.mouse.move(primary["x"] + primary["width"] * .52, primary["y"] + primary["height"] * .38, steps=7)
    settings.mouse.up()
    assert settings.evaluate(f"{saved}.items.at(-1).slots.at(-1).placement.display") == "one"
    assert stage_box["width"] <= 390
    arrange.click()
    expect(settings.locator(".settings-status")).to_contain_text("Два экрана · 5")
    close = settings.get_by_role("button", name="Закрыть раскладку", exact=True)
    expect(close).to_be_visible()
    close.click()
    expect(settings.locator(".settings-status")).to_have_text("Раскладка закрыта · Два экрана · 5")
    expect(settings.locator(".preview-meeting-window")).to_have_count(5)
    expect(settings.locator(".preview-meeting-window.live")).to_have_count(0)
    expect(target).to_have_value(board)
    arrange.click()
    expect(settings.locator(".settings-status")).to_contain_text("Два экрана · 5")
    settings.wait_for_function("requests.some(r=>r.op==='editor-state' && r.prefs.preset=== " + json.dumps(two_screens) + ")")
    expect(mini).to_have_class("preview-meeting-window live")

    mini.scroll_into_view_if_needed()
    box = mini.bounding_box()
    settings.mouse.move(box["x"] + box["width"]/2, box["y"] + box["height"]/2)
    settings.mouse.down()
    settings.mouse.move(box["x"] - 16, box["y"] - 20, steps=7)
    settings.wait_for_function("requests.some(r=>r.op==='editor-move' && r.final===false)")
    settings.mouse.up()
    settings.wait_for_function("requests.some(r=>r.op==='editor-move' && r.final===true)")

    # Окно Chrome сообщает ручное изменение размера и перекрывает другое место.
    settings.evaluate("""id => { window.manualPlacement = { id, placement:{
      display:'two',rect:{left:1900,top:15,width:365,height:510}
    }} }""", board_slot)
    settings.wait_for_function(f"{saved}.items.at(-1).slots.find(slot=>slot.id==={json.dumps(board_slot)}).placement.rect.height===510")
    settings.evaluate("window.manualPlacement=null")
    bank_slot = settings.evaluate(f"{saved}.items.at(-1).slots.find(slot=>slot.kind==='bank').id")
    slot_picker.select_option(bank_slot)
    settings.get_by_role("button", name="Поднять", exact=True).click()
    assert settings.evaluate(f"{saved}.items.at(-1).slots.at(-1).id") == bank_slot
    settings.get_by_role("button", name="Убрать место").click()
    expect(settings.locator(".preview-meeting-window")).to_have_count(4)

    log_count = settings.evaluate("requests.filter(r => ['editor-move','editor-open','editor-apply'].includes(r.op)).length")
    settings.get_by_label("Ширина окна").press("End")
    assert settings.evaluate("requests.filter(r => ['editor-move','editor-open','editor-apply'].includes(r.op)).length") == log_count
    settings.get_by_role("button", name="Разместить окна", exact=True).click()
    settings.wait_for_function("requests.some(r=>r.op==='editor-apply')")
    preset.select_option(external)
    expect(monitor).to_have_value("two")
    expect(settings.locator(".preview-meeting-window")).to_have_count(3)
    preset.select_option(two_screens)
    expect(settings.locator(".preview-meeting-window")).to_have_count(4)
    settings.reload()
    expect(preset).to_have_value(two_screens)
    slot_picker.select_option(board_slot)
    expect(target).to_have_value(board)
    browser_picker = settings.get_by_label("Браузер", exact=True)
    expect(browser_picker).to_have_value("chrome")
    arrange.click()
    expect(close).to_be_visible()
    browser_picker.select_option("yandex")
    expect(settings.locator(".settings-status")).to_have_text("Яндекс Браузер подключён.")
    expect(arrange).to_be_visible()
    arrange.click()
    expect(close).to_be_visible()
    close.click()
    expect(arrange).to_be_visible()
    browser_picker.select_option("chrome")
    expect(close).to_be_visible()
    assert settings.evaluate("browserRequests.some(([browser, op])=>browser==='yandex' && op==='editor-close')")
    context.close()


def meeting_resize(browser, base):
    page = browser.new_page()
    page.goto(base + "chrome/demo.html")
    result = page.evaluate("""async () => {
      const area = {left:-491, top:-1410, width:2560, height:1410};
      const screens = [{id:'5', isPrimary:false, workArea:area, bounds:area}, {
        id:'1', isPrimary:true, bounds:{left:0,top:0,width:1728,height:1117},
        workArea:{left:0,top:30,width:1728,height:1033}
      }];
      const windows = new Map(), tabs = new Map();
      const session = {}, saved = {};
      const storage = data => ({
        get: keys => Promise.resolve(structuredClone(Object.fromEntries(
          (Array.isArray(keys) ? keys : [keys]).map(key => [key, data[key]])))),
        set: patch => Promise.resolve(Object.assign(data, structuredClone(patch))),
      });
      const event = {addListener() {}};
      let seq = 0, onMessage, reply;
      const port = {
        onMessage: {addListener: fn => { onMessage = fn; }},
        onDisconnect: event,
        postMessage: value => reply(value),
      };
      Object.defineProperty(globalThis, 'chrome', { configurable:true, value:{
        runtime: {getURL: file => new URL(file, location.href).href,
          connectNative: () => port, onInstalled:event, onStartup:event},
        alarms:{onAlarm:event}, action:{onClicked:event},
        system:{display:{getInfo: async () => screens}},
        storage:{session:storage(session), local:storage(saved)},
        windows:{
          create: async ({url, ...bounds}) => {
            const id = ++seq;
            const tab = {id, windowId:id, url, status:'complete'};
            const win = {id, state:'normal', ...bounds, tabs:[tab]};
            windows.set(id, win);
            tabs.set(id, tab);
            return win;
          },
          get: async id => {
            if (!windows.has(id)) throw Error('Нет окна');
            return windows.get(id);
          },
          remove: async id => {
            for (const tab of windows.get(id).tabs) tabs.delete(tab.id);
            windows.delete(id);
          },
          update: async (id, patch) => Object.assign(windows.get(id), patch),
        },
        tabs:{
          get: async id => {
            if (!tabs.has(id)) throw Error('Нет вкладки');
            return tabs.get(id);
          },
          remove: async id => {
            const tab = tabs.get(id);
            const win = windows.get(tab.windowId);
            win.tabs = win.tabs.filter(tab => tab.id !== id);
            tabs.delete(id);
          },
          update: async (id, patch) => Object.assign(tabs.get(id), patch),
          setZoomSettings: async () => {},
          setZoom: async (id, value) => { tabs.get(id).zoom = value; },
          getZoom: async id => tabs.get(id).zoom,
        },
      }});
      await import('./worker.js');
      function command(request) {
        return new Promise((resolve, reject) => {
          reply = response => response.ok ? resolve(response.value) : reject(Error(response.error));
          onMessage(request);
        });
      }
      const prefs = {monitor:'5', edge:'right', width:430, height:285, gap:10, zoom:80, bank:'window'};
      const first = {op:'call', owner:'mathh-side-local-demo', lesson:'a', board:'a', label:'Первый', prefs};
      const second = {...first, lesson:'b', board:'b', label:'Второй'};
      const a = (await command(first)).window;
      const manual = {left:1359, top:-1300, width:700, height:520};
      Object.assign(windows.get(a), manual);
      const b = (await command(second)).window;
      const afterOpen = {...windows.get(a)};
      const neighbour = {...windows.get(b)};
      const repeated = (await command(first)).window;
      await command({...first, op:'save-layout'});
      await command({...first, op:'arrange'});
      const arranged = {...windows.get(a)};
      await command({...first, op:'restore-layout'});
      const restored = {...windows.get(a)};
      const primary = {left:72, top:140, width:518, height:407};
      Object.assign(windows.get(b), primary);
      await command({...first, op:'preset-save-layout'});
      const other = {...first, prefs:{...prefs, preset:'external'}};
      const externalOnly = {left:1450, top:-990, width:490, height:340};
      Object.assign(windows.get(a), externalOnly);
      tabs.get(a).zoom = .65;
      await command({...other, op:'preset-save-layout'});
      const presetMode = request => command({...request, op:'preset-restore-layout'});
      await presetMode(first);
      const twoDisplays = [windows.get(a).left, windows.get(b).left, windows.get(b).top];
      await presetMode(other);
      const external = {...windows.get(a), zoom:tabs.get(a).zoom};
      // При изменении взаимного расположения экранов возвращаемся к отступам
      // от рабочей области дисплея, сохранённым в пресете.
      area.left -= 280;
      await presetMode(other);
      const movedDisplay = windows.get(a).left;
      screens.pop();
      await presetMode(first);
      const unplugged = windows.get(b).top;
      area.left += 280;
      const count = windows.size;
      windows.clear();
      tabs.clear();
      const next = await command({...other, op:'preset-call', lesson:'new', board:'new'});
      const reused = {...windows.get(next.window), zoom:tabs.get(next.window).zoom};
      screens.push({id:'1', isPrimary:true,bounds:{left:0,top:0,width:1728,height:1117},
        workArea:{left:0,top:30,width:1728,height:1033}});
      const place = (display, left, top) => ({ display, rect:{left,top,width:440,height:310} });
      const slot = [
        {id:'call', kind:'call', board:'', placement:place('5',20,30)},
        {id:'bank', kind:'bank', board:'', placement:place('5',45,36)},
        {id:'board', kind:'board', board:'demo-a', placement:place('1',50,60)},
      ];
      const owner = first.owner;
      const request = { owner, slots:slot, prefs:{...prefs,preset:'editable'} };
      const blank = await command({...request, slots:[{...slot[2], board:''}],op:'editor-open'});
      const opened = await command({...request,op:'editor-open'});
      const editorItems = Object.values(session.editorWindows);
      const [editorCall, editorBank, editorBoard] = editorItems.map(item=>item.window);
      const atOpen = editorItems.map(item=>windows.get(item.window).top);
      const snapshot = () => command({...request,op:'editor-state'});
      const callUrl = tabs.get(editorItems[0].tab).url;
      tabs.get(editorItems[0].tab).url = 'https://meeting.example/local';
      const proposed = {left:82,top:146,width:460,height:340};
      await command({...request,op:'editor-move',slot:'call',rect:proposed});
      const duringDrag = windows.get(editorCall).top;
      slot[0].placement = place('1',82,116);
      await command({...request,op:'editor-move',slot:'call',final:true});
      const afterDrag = windows.get(editorCall).top;
      const settle = async () => { await snapshot(); return snapshot(); };
      Object.assign(windows.get(editorCall), {left:87,top:206,width:498,height:355});
      const manualEditor = (await settle()).windows[0].placement;
      slot[0].placement = manualEditor;
      const noEcho = (await snapshot()).windows[0].placement === undefined;
      screens.pop();
      const unplug = await settle();
      const fallbackTop = windows.get(editorBoard).top;
      screens.push({id:'1', isPrimary:true,bounds:{left:0,top:0,width:1728,height:1117},
        workArea:{left:0,top:30,width:1728,height:1033}});
      await snapshot();
      const returnedTop = windows.get(editorBoard).top;
      const beforeRepeat = windows.size;
      slot[2].placement = place('5',85,85);
      await command({...request,op:'editor-open'});
      const reusedEditor = windows.size === beforeRepeat && windows.get(editorBoard).top < 0;
      const explicitBank = new URL(tabs.get(editorItems[1].tab).url).searchParams.has('sideLayout');
      const callRetained = tabs.get(editorItems[0].tab).url;
      const unrelated = {id:++seq,windowId:editorCall,url:'https://example.test/other'};
      tabs.set(unrelated.id, unrelated);
      windows.get(editorCall).tabs.push(unrelated);
      Object.assign(windows.get(editorBoard), {left:102,top:-900,width:482,height:382});
      const closed = await command({...request,op:'editor-close'});
      const preserved = windows.get(editorCall).tabs.some(tab=>tab.id===unrelated.id) && windows.has(next.window);
      const empty = (await snapshot()).windows.length;
      const reopen = await command({...request,op:'editor-open'});
      return {blank, opened, atOpen, callUrl, explicitBank, duringDrag, afterDrag, manualEditor, noEcho,
        closed, preserved, empty, reopen,
        fallbackTop, returnedTop, unplugNoEcho:unplug.windows.every(item=>!item.placement), reusedEditor, callRetained,
        a, b, manual, afterOpen, neighbour, repeated, arranged, restored, count,
        twoDisplays, primary, externalOnly, external, movedDisplay, unplugged, reused};
    }""")
    assert result["count"] == 2 and result["a"] == result["repeated"], result
    for field, value in result["manual"].items():
        assert result["afterOpen"][field] == value, result
        assert result["restored"][field] == value, result
    assert result["neighbour"]["top"] >= result["manual"]["top"] + result["manual"]["height"] + 10, result
    assert result["arranged"]["width"] == 430, result
    assert result["twoDisplays"] == [result["manual"]["left"], result["primary"]["left"], result["primary"]["top"]], result
    for field, value in result["externalOnly"].items():
        assert result["external"][field] == result["reused"][field] == value, result
    assert result["external"]["zoom"] == result["reused"]["zoom"] == .65, result
    assert result["movedDisplay"] == result["externalOnly"]["left"] - 280, result
    assert -1410 <= result["unplugged"] < 0, result
    assert result["blank"]["count"] == 0 and result["blank"]["issues"], result
    assert result["opened"]["count"] == 3 and not result["opened"]["issues"], result
    assert result["atOpen"] == [-1380, -1374, 90], result
    assert result["callUrl"] == "about:blank" and result["explicitBank"], result
    assert result["duringDrag"] == result["afterDrag"] == 146, result
    assert result["manualEditor"] == {"display": "1", "rect": {"left": 87, "top": 176, "width": 498, "height": 355}}, result
    assert result["noEcho"] and result["unplugNoEcho"] and result["fallbackTop"] < 0 and result["returnedTop"] == 90, result
    assert result["reusedEditor"] and result["callRetained"] == "https://meeting.example/local", result
    assert result["closed"]["count"] == 3 and result["closed"]["placements"][0]["id"] == "board", result
    assert result["preserved"] and result["empty"] == 0 and result["reopen"]["count"] == 3, result
    page.close()


def three_banks(browser):
    context = browser.new_context(viewport={"width": 1180, "height": 800})
    context.route("https://**/*", lambda route: route.abort())
    seed = context.new_page()
    seed.goto(linked.BASE + "/boards.html")
    refs = ["bA", "bB", "bC"]
    names = ["Александр", "Мария", "София"]
    boards = [{**linked.LITE, "id": ref, "name": name, "cloudBoardId": "cloud-" + ref}
              for ref, name in zip(refs, names)]
    seed.evaluate(linked.SEED_JS, [boards, {ref: {"objects": [], "imageLib": []} for ref in refs}])
    seed.close()

    def board(ref, owner="teacher-demo"):
        page = context.new_page()
        page.goto(f"{linked.BASE}/boards.html?sideOwner={owner}&sideBoard=cloud-{ref}#board=cloud-{ref}")
        page.evaluate("window.CURRENT_USER = {id:'teacher-demo'}")
        page.evaluate(linked.BOOT_JS)
        page.evaluate("window.openBoardFromHash()")
        return page

    hosts = [board(ref) for ref in refs]
    for ref, host in zip(refs, hosts):
        host.wait_for_function("(id) => boardLink?.active && boardLink.boardId === id", arg=ref)
        host.evaluate("boardLink.linkLocalPanel(null)")
    invalid = board("bA", "different-user")
    expect(invalid.locator("#screenList")).to_be_hidden()
    assert invalid.evaluate("boardLink.boardId") is None
    invalid.close()
    banks = [linked.open_panel(context, f"?sideOwner=teacher-demo&sideBoard=cloud-{ref}&board={ref}#launch=restricted") for ref in refs]
    for name, bank in zip(names, banks):
        expect(bank.locator("#bpStatusText")).to_contain_text(f"Подключено к доске «{name}»")
        expect(bank.locator("#bpSwitch")).to_be_hidden()

    def send(bank):
        return bank.evaluate("""() => __boardPanel.client.send('add-task', {
          img:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR42mNgAAIAAAUAAen63NgAAAAASUVORK5CYII=',
          css:{w:64,h:64}
        })""")

    hosts[1].bring_to_front()
    hosts[0].evaluate("window.openBoard('bB')")
    assert hosts[0].evaluate("boardLink.boardId") == "bA"
    assert send(banks[0]) == "ok"
    assert [linked.objs(item) for item in hosts] == [1, 0, 0]
    hosts[0].bring_to_front()
    assert send(banks[1]) == "ok"
    assert [linked.objs(item) for item in hosts] == [1, 1, 0]
    manual_a = linked.open_panel(context, "?sideLayout=two/a")
    manual_b = linked.open_panel(context, "?sideLayout=two/b")
    for manual, name in [(manual_a, "Александр"), (manual_b, "София")]:
        expect(manual.locator("#bpStatusText")).to_have_text("Не подключено")
        picker = manual.locator("#bpBoards")
        picker.select_option(label=name)
        expect(manual.locator("#bpStatusText")).to_contain_text(name)
    manual_a.bring_to_front()
    assert send(manual_b) == "ok"
    assert [linked.objs(item) for item in hosts] == [1, 1, 1]
    hosts[1].evaluate("boardLink.linkLocalPanel(null)")
    manual_a.reload()
    expect(manual_a.locator("#bpStatusText")).to_contain_text("Александр")
    expect(manual_b.locator("#bpStatusText")).to_contain_text("София")
    expect(banks[1].locator("#bpStatusText")).to_contain_text("Мария")
    manual_a.close()
    manual_b.close()
    hosts[2].close()
    expect(banks[2].locator("#bpStatusText")).to_contain_text("не в сети", timeout=14000)
    banks[2].reload()
    expect(banks[2].locator("#bpStatusText")).to_contain_text("не в сети")
    hosts[2] = board("bC")
    expect(banks[2].locator("#bpStatusText")).to_contain_text("Подключено", timeout=14000)
    banks[0].close()
    before = linked.objs(hosts[2])
    assert send(banks[2]) == "ok"
    assert [linked.objs(item) for item in hosts] == [1, 1, before + 1]
    context.close()


def demo_frame_status(browser, base):
    page = browser.new_page()
    page.add_init_script("""(() => {
        const surface = Object.assign(document.createElement('canvas'), {width:160,height:90});
        const context = surface.getContext('2d');
        let color = '#000000';
        window.demoPaint = value => { color = value; };
        const draw = () => {
            context.fillStyle = color;
            context.fillRect(0,0,surface.width,surface.height);
        };
        draw();
        setInterval(draw, 70);
        let source;
        document.addEventListener('DOMContentLoaded', () => document.body.append(surface));
        navigator.mediaDevices.getDisplayMedia = async () => {
            source = surface.captureStream(15);
            source.getVideoTracks()[0].getSettings = () => ({displaySurface:'browser'});
            return source;
        };
        // Заглушка пары даёт диагностику кадра без зависимости от ICE на CI.
        window.RTCPeerConnection = class {
            addTrack() {}
            getSenders() { return []; }
            async createOffer() { return {type:'offer'}; }
            async createAnswer() { return {type:'answer'}; }
            async setLocalDescription(description) { this.localDescription = description; }
            async setRemoteDescription(description) {
                if (description.type === 'offer') this.ontrack({streams:[source]});
            }
            close() {}
        };
    })()""")
    page.goto(base + "chrome/demo.html?kind=call&label=Александр")
    page.get_by_role("button", name="Показать вкладку доски").click()
    expect(page.locator("#status")).to_contain_text("Кадр пока не виден", timeout=12000)
    page.evaluate("demoPaint('#0088ff')")
    expect(page.locator("#status")).to_contain_text("Кадр получен", timeout=12000)
    page.get_by_role("button", name="Остановить показ").click()
    expect(page.locator("video")).to_be_hidden()
    page.close()


if __name__ == "__main__":
    dist = Path(__file__).resolve().parent / "dist"
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=dist)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as pw, linked.local_server():
            for engine in [pw.chromium, pw.webkit]:
                browser = engine.launch()
                panel_actions(browser, f"http://127.0.0.1:{server.server_port}/")
                layout_editor(browser, f"http://127.0.0.1:{server.server_port}/")
                meeting_resize(browser, f"http://127.0.0.1:{server.server_port}/")
                three_banks(browser)
                if engine.name == "chromium":
                    demo_frame_status(browser, f"http://127.0.0.1:{server.server_port}/")
                browser.close()
                print(engine.name, "готово", flush=True)
        server.shutdown()
