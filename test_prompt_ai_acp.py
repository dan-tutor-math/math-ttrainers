"""Штатные меню обоих чатов с настоящим stdio ACP, MCP и синтетическим агентом."""
import contextlib
import os
import subprocess
from playwright.sync_api import sync_playwright,expect
from test_prompt_ai_external import ROOT,URL,launch,board_chat,action,send,GROUP

SERVER="""
import {bridge} from './mathh-bridge/server.mjs';
import {acpAdapter} from './mathh-bridge/acp.mjs';
const demo=(label,mode)=>acpAdapter(label,async()=>({
  command:process.execPath,args:['mathh-bridge/mac/demo-acp.mjs',mode,process.env.TEST_MODEL],cwd:process.cwd()
}));
const providers=new Map([['codex',demo('Codex','test')],['acp',demo('Orion','test')],
 ['gemini',demo('Gemini · Antigravity','empty')],['claude-code',demo('Claude Code','auth')]]);
const server=bridge({origin:'URL_ORIGIN',providers,authorize:()=>true});
server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
"""

@contextlib.contextmanager
def serve():
    with subprocess.Popen(['node','--input-type=module','-e',SERVER.replace('URL_ORIGIN',URL[:-1])],
                         cwd=ROOT,env={**os.environ,'TEST_MODEL':'Лира 2042'},stdout=subprocess.PIPE,text=True) as proc:
        try:yield 'http://127.0.0.1:'+str(int(proc.stdout.readline()))+'/'
        finally:proc.terminate()

def check(browser,port):
    p,events,errors=launch(browser,port,True)
    def menu(group,title):
        if not p.locator('#aiSettings').evaluate("e=>e.matches(':popover-open')"):
            p.locator('#aiModel').click()
        p.locator('#aiModelChoice').press('Space')
        p.get_by_role('listbox',name='Варианты поля «Модель»').get_by_role('option',name=group,exact=True).tap()
        p.get_by_role('listbox',name=group,exact=True).get_by_role('option',name=title,exact=True).click()
        p.keyboard.press('Escape')
        expect(p.locator('#aiModel')).to_have_attribute('aria-busy','false',timeout=20000)
    def request(text):
        send(p,text)
        expect(p.locator('#aiModelChoice')).to_be_enabled()
    def last():
        return next(v for k,v in reversed(events) if k=='stream')
    try:
        # У агента могут измениться каталог и разрешённые для конкретного аккаунта модели.
        result=p.evaluate("""async ()=>{
          const {agentChoices}=await import('./astra/codex-model.js?v=side3');
          const start={model:'main',efforts:['tiny','strong']},next={model:'alternate',efforts:['tiny','strong']};
          const open=(user,id,models=[start,next])=>agentChoices({agentIdentity:id,label:'Demo',model:'acp'},user,
            {...start,models},async()=>{throw Error('Модель недоступна')},()=>{});
          const a=await open('first','one');
          await a.choose('alternate');a.effort='strong';
          const same=await open('first','one'),other=await open('second','one'),second=await open('first','two');
          const removed=await open('first','one',[start]);
          const rejected=await open('first','one',[start,{...next,lazy:true}]);
          return [same.value,same.effort,other.value,other.effort,second.value,removed.value,removed.notice,rejected.value,rejected.notice];
        }""")
        assert result[:6]==['alternate','strong','',None,'',''] and 'недоступна' in result[6] and not result[7] and 'недоступна' in result[8]
        # Агент не авторизован. Никаких запасных запросов другой модели.
        menu(GROUP,'Claude Code')
        expect(p.locator('#homeConnect')).to_contain_text('Войдите')
        assert not any(k=='stream' for k,v in events)
        menu(GROUP,'Агент из Mathh Side')
        expect(p.locator('#aiModel')).to_have_text('Orion · Start')
        mode=p.get_by_role('combobox',name='Режим работы ИИ')
        mode.select_option('chat')
        request('Только для Ориона')
        expect(p.locator('#dialogLog')).to_contain_text('Ответ start quiet')
        menu('Orion','Gone')
        expect(p.locator('#homeConnect')).to_contain_text('отклонил')
        expect(p.locator('#aiModel')).to_have_text('Orion · Start')
        menu('Orion','Лира 2042')
        expect(p.locator('#aiModel')).to_have_text('Orion · Лира 2042')
        p.locator('#aiModel').click()
        effort=p.locator('#aiRange')
        expect(effort).to_have_attribute('max','2')
        effort.press('Home')
        effort.press('ArrowRight')
        expect(effort).to_have_attribute('aria-valuetext','Сильное')
        p.keyboard.press('Escape')
        request('Вторая реплика')
        expect(p.locator('#dialogLog')).to_contain_text('Ответ new intense')
        assert 'Только для Ориона' in str(last()['messages']) and last()['agentModel']=='new'
        assert len([1 for k,v in events if k=='connect' and v['agent']=='acp'])==1
        menu(GROUP,'Gemini · Antigravity')
        p.locator('#aiModel').click()
        expect(p.locator('#aiSettings')).to_contain_text('не передал список')
        expect(effort).not_to_be_visible()
        p.keyboard.press('Escape')
        request('Только для Gemini')
        assert last()['agent']=='gemini' and 'Только для Ориона' not in str(last()) and 'agentModel' not in last()
        menu(GROUP,'Агент из Mathh Side')
        expect(p.locator('#aiModel')).to_have_text('Orion · Лира 2042')
        request('Третья реплика')
        assert last()['reasoning_effort']=='intense' and 'Только для Gemini' not in str(last())
        mode.select_option('agent')
        result=send(p,'Создай доску «ACP 123»')
        action(result,'Подтвердить').wait_for()
        action(result,'Отмена').click()
        expect(p.locator('#aiModelChoice')).to_be_enabled()
        b=board_chat(p)
        b.on('pageerror',lambda error:errors.append(str(error)))
        def prompt(text):
            b.locator('#mai-prompt').fill(text)
            b.locator('#mai-prompt').press('Enter')
        b.locator('#mai-mode').select_option('chat')
        prompt('Только для Codex')
        expect(b.locator('#mai-messages')).to_contain_text('Ответ start quiet')
        b.locator('#mai-connection-choice').click()
        b.locator('#mai-external').press('ArrowRight')
        b.locator('#mai-acp').click()
        expect(b.locator('#mai-model-name')).to_have_text('Orion · Лира 2042')
        expect(b.locator('#mai-effort-range')).to_have_value('1')
        prompt('Вопрос на доске')
        expect(b.locator('#mai-messages')).to_contain_text('Ответ new intense')
        assert 'Только для Codex' not in str(last()) and last()['reasoning_effort']=='intense'
        b.set_viewport_size(dict(width=320,height=700))
        b.locator('#mai-connection-choice').click()
        b.get_by_role('menuitem',name='Orion',exact=True).press('ArrowRight')
        models=b.get_by_role('menu',name='Orion',exact=True)
        expect(models).to_be_visible()
        if folder:=os.getenv('MATHH_SHOTS'):b.screenshot(path=f'{folder}/{browser.browser_type.name}-acp.png')
        models.get_by_role('menuitem',name='По умолчанию · Start').click()
        expect(b.locator('#mai-model-name')).to_have_text('Orion · Start')
        prompt('Остановись')
        expect(b.locator('#mai-messages')).to_contain_text('Начало')
        b.get_by_role('button',name='Остановить ответ').click()
        expect(b.locator('#mai-new')).to_be_enabled()
        b.locator('#mai-mode').select_option('agent')
        prompt('Добавь текст «ACP 456»')
        button=action(b.locator('#mai-messages'),'Подтвердить')
        button.wait_for()
        assert b.evaluate('getCurrentBoard().objects.length')==0
        button.click()
        b.wait_for_function('getCurrentBoard().objects.length===1')
        assert 'ACP 456' in b.evaluate('JSON.stringify(getCurrentBoard().objects)')
        assert not errors,errors
    except Exception:
        print(errors,[(k,v.get('agent'),v.get('agentModel')) for k,v in events],p.locator('#homeConnect').text_content(),p.locator('#dialogLog').inner_text()[-300:])
        if 'b' in locals():print(b.locator('#mai-messages').inner_text()[-230:])
        raise
    finally:p.context.close()

if __name__=='__main__':
    with serve() as port,sync_playwright() as pw:
        for engine in [pw.chromium,pw.webkit]:
            with engine.launch() as browser:
                check(browser,port)
                print(engine.name,'ACP, выбор модели, усилие, история, отсутствие каталога, ошибка входа, отмена и Harness — готово',flush=True)
