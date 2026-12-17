"""Сверка только своих новых объектов после записи и задержки облака. Реальная сеть закрыта."""
from test_prompt_ai_harness import run,connect,create,action,ids,codes,send,wait,REQUEST,expect

def verify(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud)
    try:
        f=create(p)
        key=f.evaluate("""()=>{
          const b=getCurrentBoard();
          b.cloudBoardId='scope';b.cloudRole='owner';
          const old={id:'old',type:'text',content:'Прежний текст',points:[{x:80,y:50}],fontSize:18,boxW:170};
          measureTextObj(old);commitObjects([old]);
          window.prior=new Set(['old']);
          window.cloudTest={mode:'late',reads:[],writes:0};
          const commit=commitObjects;
          commitObjects=items=>{cloudTest.writes++;commit(items);};
          const from=SB.from.bind(SB);
          SB.from=table=>{
            const q={select(){return q},eq(k,v){if(v!=='scope')throw Error('Цель');return q}};
            if(table==='boards')return {...q,select(){return this},eq(){return this},single(){return {data:{id:'scope',title:b.name,owner:CURRENT_USER.id}}}};
            if(table==='board_access'){q.limit=()=>({data:[]});return q;}
            if(table==='board_objects'){
              q.in=async(k,ids)=>{
                const m=cloudTest;
                m.reads.push(ids);
                if(m.mode==='late' && m.reads.length===1)return {data:[]};
                const rows=b.objects.filter(o=>ids.includes(o.id)).map(o=>({obj_id:o.id,data:structuredClone(o)}));
                if(m.mode==='changed')rows[0].data.points=[{x:12,y:10}];
                return {data:rows};
              };return q;
            }
            return from(table);
          };
          return b.id;
        }""")
        p.get_by_role('button',name='Учебная',exact=True).click()
        dialog=p.get_by_role('dialog',name='Выбор материала')
        dialog.locator('select').select_option(value=key)
        action(dialog,'Выбрать').click()
        for i in [1,2]:
            result=send(p,REQUEST)
            wait(result,'Подтвердить')
            assert len(ids(f))==5*(i-1)
            action(result,'Подтвердить').evaluate('b=>{b.click();b.click()}')
            wait(result,'Добавлено 5 заданий')
            expect(result.locator('.run-checks')).to_contain_text('Состав проверен')
            if i==1:expect(result).to_contain_text('В облаке проверено объектов · 6')
            else:expect(result).to_contain_text('Сохранение в облаке не подтверждено')
            assert len(ids(f))==5*i
            assert f.evaluate("""i=>{
              const m=cloudTest,b=getCurrentBoard();
              const ok=m.writes===i && m.reads.length===(i===1?2:1) &&
                m.reads.every(a=>a.length===6 && a.every(x=>!prior.has(x))) &&
                b.objects.find(o=>o.id==='old')?.content==='Прежний текст';
              prior=new Set(b.objects.map(o=>o.id));m.reads=[];m.mode='changed';
              return ok
            }""",i)
        assert not errors
        print(browser.browser_type.name,'GigaChat' if cloud else 'Qwen','— при задержке только повтор чтения, сверены 6 ID, расхождение обнаружено, дублей нет.')
    finally:p.context.close()
if __name__=='__main__':run(verify)
