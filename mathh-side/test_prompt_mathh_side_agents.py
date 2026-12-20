"""Проверка настроек подключения в собранной панели с имитацией нативных ответов."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from test_prompt_mathh_side import QuietHandler

MOCK = """
window.isTauri = true;
window.state = 'off';
window.commands = [];
window.__TAURI_INTERNALS__ = {
  transformCallback: () => 1,
  invoke: async (method, args) => {
    if (method === 'agent_control') {
      if (args.action === 'start') {
        commands.push('start');
        if (window.fail) throw 'Проверьте установку Node.js.';
        window.state='starting';
        setTimeout(() => window.state='site', 200);
      }
      if (args.action === 'stop') { commands.push('stop'); window.state='off' }
      return {state:window.state};
    }
    if (method === 'acp_clients') {
      if (args.action === 'list') return {active:'', entries:[]};
      if (args.action === 'add') window.picked=true;
      return {active:args.action==='add'?'beta':args.id,entries:[{label:'Alpha',id:'alpha'},{label:'Beta',id:'beta'}]};
    }
    if (method === 'chrome_control') return {connected:false};
    if (method === 'agent_access') {
      if (args?.value) sessionStorage.setItem('testDuration',JSON.stringify(args.value));
      return JSON.parse(sessionStorage.getItem('testDuration')) || {minutes:60,idle:true};
    }
    if (method === 'schedule' || method === 'close_settings') commands.push(method);
  }
};
window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:()=>{}};
"""

def check(browser, url):
    page=browser.new_page(viewport={'width':450,'height':660})
    page.add_init_script(MOCK)
    errors=[]
    page.on('pageerror', lambda e:errors.append(str(e)))
    page.goto(url+'?settings')
    section=page.locator('.side-agents')
    expect(section).to_be_visible()
    status=section.get_by_role('status')
    button=section.locator('footer button').first
    expect(status).to_have_text('Выключено')
    assert page.evaluate('commands') == []
    duration=section.get_by_role('combobox',name='Срок доступа')
    idle=section.get_by_role('checkbox',name='Отключать через 3 часа бездействия')
    expect(idle).to_be_checked()
    expect(duration).to_have_value('60')
    duration.press('Space')
    options=page.locator('#mathh-select-options')
    expect(options.get_by_role('option')).to_have_text(['Без ограничений','1 час','6 часов','Своё время'])
    page.keyboard.press('Escape')
    expect(options).to_have_count(0)
    assert page.evaluate('commands') == []
    duration.click()
    options.get_by_role('option',name='6 часов').click()
    page.wait_for_function("JSON.parse(sessionStorage.testDuration)?.minutes === 360")
    page.reload()
    expect(duration).to_have_value('360')
    duration.press('Space')
    duration.press('Home')
    duration.press('Enter')
    expect(duration).to_have_value('0')
    idle.uncheck()
    page.wait_for_function("JSON.parse(sessionStorage.testDuration).minutes===0 && !JSON.parse(sessionStorage.testDuration).idle")
    page.reload()
    expect(duration).to_have_value('0')
    expect(idle).not_to_be_checked()
    duration.click()
    options.get_by_role('option',name='Своё время').click()
    hours=section.get_by_role('spinbutton',name='Часы')
    minutes=section.get_by_role('spinbutton',name='Минуты')
    hours.fill('0')
    expect(section.get_by_role('alert')).to_contain_text('1 минута')
    minutes.fill('60')
    expect(section.get_by_role('alert')).to_be_visible()
    assert page.evaluate('JSON.parse(sessionStorage.testDuration).minutes')==120
    hours.fill('2')
    minutes.fill('15')
    idle.check()
    page.wait_for_function("JSON.parse(sessionStorage.testDuration).minutes===135 && JSON.parse(sessionStorage.testDuration).idle")
    page.reload()
    expect(duration).to_have_value('custom')
    expect(hours).to_have_value('2')
    expect(minutes).to_have_value('15')
    expect(idle).to_be_checked()
    expect(section.get_by_role('alert')).not_to_be_visible()
    section.get_by_text('Добавить агента ACP',exact=True).click()
    section.locator('#acp-add').click()
    clients=section.locator('#acp-client')
    expect(clients).to_have_value('beta')
    clients.press('Space')
    options.get_by_role('option',name='Alpha').click()
    expect(clients).to_have_value('alpha')
    section.get_by_text('Добавить агента ACP',exact=True).click()
    page.evaluate('window.fail=true')
    button.click()
    expect(section.get_by_role('alert')).to_contain_text('Node.js')
    page.evaluate('window.fail=false')
    button.click()
    expect(status).to_have_text('Готово')
    expect(section.get_by_role('alert')).not_to_be_visible()
    expect(button).to_have_text('Остановить подключение')
    for theme,width in [('dark',450),('light',370)]:
        page.set_viewport_size(dict(width=width,height=660))
        page.locator(f'input[name=theme][value={theme}] + span').click()
        expect(page.locator('body')).to_have_attribute('data-theme',theme)
        expect(status).to_have_text('Готово')
        assert section.evaluate('e => e.scrollWidth <= e.clientWidth+1')
        if os.getenv('SIDE_PROOF'):
            page.evaluate('window.scrollTo(0,0)')
            page.screenshot(path=str(Path(os.environ['SIDE_PROOF'])/f'{browser.browser_type.name}-panel-{theme}.png'))
        duration.press('Space')
        expect(options).to_be_visible()
        assert options.evaluate('e=>e.getBoundingClientRect().right<=innerWidth+1')
        if os.getenv('SIDE_PROOF'):
            page.screenshot(path=str(Path(os.environ['SIDE_PROOF'])/f'{browser.browser_type.name}-menu-{theme}.png'))
        duration.press('Escape')
        expect(options).to_have_count(0)
    duration.select_option('60')
    page.wait_for_function("JSON.parse(sessionStorage.testDuration).minutes===60")
    expect(hours).not_to_be_visible()
    button.click()
    expect(status).to_have_text('Выключено')
    page.get_by_role('button',name='Открыть расписание Mathh').click()
    page.evaluate("window.state='preview'")
    expect(status).to_have_text('Стенд')
    page.evaluate("window.state='off'")
    expect(status).to_have_text('Выключено')
    page.keyboard.press('Escape')
    assert page.evaluate('commands')==['start','start','stop','schedule','close_settings']
    assert not errors,errors
    page.close()

if __name__=='__main__':
    dist=Path(__file__).parent.resolve()/'dist'
    handler=partial(QuietHandler,directory=str(dist))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        try:
            for engine in (pw.chromium,pw.webkit):
                with engine.launch() as browser:
                    check(browser,f'http://127.0.0.1:{server.server_port}/')
                    print(engine.name,'готово',flush=True)
        finally:
            server.shutdown()
