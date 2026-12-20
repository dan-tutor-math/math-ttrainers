"""Два независимых браузера, настоящий CabinetCloud и общая имитация teacher_settings."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
ORIGIN = 'http://127.0.0.1:19813/'
LEGACY = 'mathh:astra:layout-presets:v1:'
FIRST = dict(name='Уравнения', x=4, y=8, scale=75, axis='down', columns=False)
OTHER = dict(FIRST, scale=95)
OPTIONS = '''<meta charset=utf-8><select><option value="source">Как в чате</option>
<option value="tight">Вплотную</option><option value="custom">Свои настройки</option></select>
<script src="cabinet-cloud.js"></script>'''


def device(browser, database, phone=False):
    context = browser.new_context(viewport=dict(width=390, height=844) if phone else dict(width=1440, height=900),
                                  is_mobile=phone, has_touch=phone)
    page = context.new_page()
    page.expose_function('database', database)

    def serve(route):
        path = route.request.url.removeprefix(ORIGIN)
        if path == '':
            return route.fulfill(content_type='text/html', body=OPTIONS)
        if path in ('cabinet-cloud.js', 'astra/layout-presets.js'):
            return route.fulfill(content_type='text/javascript', path=ROOT/path)
        route.abort()
    context.route('**/*', serve)
    page.goto(ORIGIN)
    page.evaluate("""() => {
      window.owner='teacher1';
      window.SB={
        auth:{getSession:async()=>({data:{session:{user:{id:owner,app_metadata:{mathh_role:'teacher'}}}}})},
        from(table){
          if(table!=='teacher_settings')throw Error('Посторонняя таблица');
          const q={};
          return {
            select(){return this;},
            eq(key,value){q[key]=value;return this;},
            update(row){q.patch=row.settings;return this;},
            insert(row){return database({...row,insert:true});},
            maybeSingle(){
              if(window.offline)throw Error('network');
              return database(q);
            }
          };
        }
      };
      window.openLibrary=async id=>{
        window.life?.abort();
        window.life=new AbortController();
        const {layoutPresets}=await import('./astra/layout-presets.js');
        window.field=document.querySelector('select');
        field.querySelector('optgroup')?.remove();
        window.lib=layoutPresets(id,field,life.signal,{
          valid:()=>owner===id,changed(){},notice:text=>{window.warning=text;}
        });
        await lib.refresh();
      };
      window.names=()=>Array.from(field.querySelectorAll('optgroup option'),o=>o.text);
    }""")
    return page


def test():
    settings={'teacher1':dict(settings={'pay':{'sample':42},'themeProfile':{'home':{'mode':'dark'}}},updated_at=1)}
    conflict=False

    def database(query):
        nonlocal conflict
        who=query['owner']
        if query.get('insert'):
            assert who not in settings
            settings[who]=dict(settings=query['settings'],updated_at=1)
            return {'data':None}
        row=settings.get(who)
        if 'patch' in query:
            if conflict:
                conflict=False
                row['settings']['planner']={'month':True}
                row['updated_at']+=1
            if row['updated_at']!=query['updated_at']:
                return {'data':None}
            row['updated_at']+=1
            row['settings']=query['patch']
            return {'data':{'owner':who}}
        return {'data':row}

    with sync_playwright() as pw, pw.chromium.launch() as chrome, pw.webkit.launch() as webkit:
        pc=device(chrome,database)
        phone=device(webkit,database,True)
        pc.evaluate('([k,row])=>localStorage.setItem(k,JSON.stringify([row]))',[LEGACY+'teacher1',dict(FIRST,answer='не передавать')])
        assert pc.evaluate("""async()=>{
          const {layoutPresets}=await import('./astra/layout-presets.js');
          const old=layoutPresets(owner,document.querySelector('select'),new AbortController().signal,()=>{});
          return old.save('Пример',{}).error.includes('Обновите страницу');
        }""")
        pc.evaluate("openLibrary(owner)")
        assert pc.evaluate("names()")==['Уравнения']
        assert settings['teacher1']['settings']['harnessLayoutPresets']['items'][0].keys()==FIRST.keys()|{'version'}
        assert phone.evaluate('localStorage.length')==0
        phone.evaluate("openLibrary(owner)")
        assert phone.evaluate("names()")==['Уравнения']
        assert phone.evaluate("lib.find('saved:уравнения').scale")==75
        phone.evaluate('([k,row])=>localStorage.setItem(k,JSON.stringify([row]))',[LEGACY+'teacher1',OTHER])
        phone.evaluate("lib.refresh()")
        assert phone.evaluate("names()")==['Уравнения','Уравнения (2)']
        assert phone.evaluate("lib.find('saved:уравнения (2)').scale")==95
        phone.evaluate("window.oldRow=lib.find('saved:уравнения')")
        # Между чтением и записью другой раздел меняет настройки расписания.
        conflict=True
        assert pc.evaluate("""async()=>{const p=lib.find('saved:уравнения');
            return (await lib.save('Разбор',{...p,scale:85},p)).id}""")=='saved:разбор'
        assert not conflict
        remote=settings['teacher1']['settings']
        assert remote['pay']['sample']==42 and remote['planner']['month'] and remote['themeProfile']['home']['mode']=='dark'
        assert 'изменился' in phone.evaluate("lib.remove(oldRow)")['error']
        phone.evaluate("lib.refresh()")
        assert phone.evaluate("names()")==['Разбор','Уравнения (2)']
        assert phone.evaluate("lib.find('saved:разбор').scale")==85
        assert phone.evaluate("lib.remove(lib.find('saved:разбор'))")['id']=='custom'
        pc.context.close()
        # Отдельный новый экземпляр редактора с исходной локальной копией.
        pc=device(chrome,database)
        pc.evaluate('([k,row])=>localStorage.setItem(k,JSON.stringify([row]))',[LEGACY+'teacher1',FIRST])
        pc.evaluate("openLibrary(owner)")
        assert pc.evaluate("names()")==['Уравнения (2)']
        rev=settings['teacher1']['updated_at']
        pc.evaluate('lib.refresh()')
        assert settings['teacher1']['updated_at']==rev
        pc.evaluate("window.offline=true")
        assert 'подтверждено' in pc.evaluate("lib.save('Новый',lib.find('saved:уравнения (2)'))")['error']
        pc.evaluate('lib.refresh()')
        assert pc.evaluate("warning") and pc.evaluate("names()")==['Уравнения (2)']
        pc.evaluate("window.offline=false;window.dispatchEvent(new Event('online'))")
        pc.wait_for_function('!warning')
        pc.evaluate("window.owner='teacher2'")
        assert pc.evaluate("lib.remove(lib.find('saved:уравнения (2)'))")['error']
        pc.evaluate('openLibrary(owner)')
        assert pc.evaluate('names()')==[]
        assert pc.evaluate("r=>lib.save('Личный',r)",FIRST)['id']=='saved:личный'
        assert settings['teacher1']['updated_at']==rev
        assert settings['teacher2']['settings']['harnessLayoutPresets']['items'][0]['name']=='Личный'
        # Чужая локальная копия на общем компьютере не становится частью нового аккаунта.
        assert pc.evaluate("names()")==['Личный']
        pc.evaluate("window.owner='teacher1';window.offline=true")
        pc.evaluate("openLibrary(owner)")
        assert pc.evaluate("names()")==[] and pc.evaluate('warning')
        assert settings['teacher1']['updated_at']==rev
        pc.evaluate("window.offline=false;window.dispatchEvent(new Event('focus'))")
        pc.wait_for_function("names().length===1 && !warning")
        assert pc.evaluate("names()")==['Уравнения (2)']
        phone.evaluate('lib.refresh()')
        assert phone.evaluate("names()")==['Уравнения (2)']
        print('Chromium ↔ WebKit — перенос, конфликты, повторный вход, удаление, изоляция, обрыв связи и сохранность остальных настроек прошли')


if __name__=='__main__':
    test()
