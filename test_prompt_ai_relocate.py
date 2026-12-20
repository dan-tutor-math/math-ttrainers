"""Д-12. Реальные карточки, местная доска и проверка сохранённых объектов после записи."""
from test_prompt_ai_harness import REQUEST, action, connect, create, ids, run, send, wait

READ="""async()=>{const b=getCurrentBoard(),stored=(await idbGet(IDB_BOARD_PREFIX+b.id)).objects;
  return stored.filter(o=>o.task).map(o=>[o.id,o.variantBlock,o.points[0].x,o.points[0].y,MAI.board.sheetAt(o.points[0].x,o.points[0].y)])}"""

def check(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud)
    old=provider.choose
    try:
        f=create(p)
        requests=len(provider.requests)
        result=send(p,'Подбери три задания из ФИПИ ОГЭ №9. Не добавляй на доску.')
        wait(result,'Подобрано заданий · 3')
        assert not ids(f) and len(provider.requests)==requests
        result=send(p,REQUEST)
        wait(result,'Подтвердить')
        action(result,'Подтвердить').click()
        wait(result,'Сохранено в браузере')
        before=f.evaluate(READ)
        assert len(before)==5
        print('Листы', [r[4] for r in before],flush=True)
        f.evaluate("""async()=>{
          try{await MAI.board.proposal('board_relocate',{page:1,count:2});throw Error('Пропущено закрепление')}
          catch(e){if(!e.message.includes('открепите'))throw e;}
          const rows=getCurrentBoard().objects.filter(o=>o.task);
          pushUndo({ids:rows.map(o=>o.id)});rows.forEach(o=>{o.locked=false});MAI.board.finish();
          await idbSaveDB();
        }""")
        page=before[0][-1]
        args=dict(kind='board_relocate',count=2,page=page,position=1)
        def choose(data):
            if data.get('tools'):
                assert args['kind'] in next(t for t in data['tools'] if t['function']['name']=='clarify')['function']['parameters']['properties']['kind']['enum']
                return 'clarify', args.copy()
            return old(data)
        provider.choose=choose
        out=send(p,'На доске перенеси первые две карточки с первого листа на новый, выровняй слева и замени первую.')
        wait(out,'Заменить №1')
        assert f.evaluate(READ)==before
        action(out,'Подтвердить').evaluate('(b)=>{b.click();b.click()}')
        wait(out,'Перенесено и выровнено')
        after=f.evaluate(READ)
        changed=[r for r in after if r not in before]
        assert len(changed)==2 and len(after)==5 and len(set(ids(f)))==5
        assert changed[0][2]==changed[1][2] and changed[0][4]==changed[1][4]!=page
        assert len({r[1] for r in before}-{r[1] for r in after})==1
        args=dict(kind='board_undo')
        out=send(p,'Отмени последнюю правку на доске')
        wait(out,'Отменить предыдущую')
        action(out,'Подтвердить').click()
        wait(out,'Карточки восстановлены')
        assert f.evaluate(READ)==before
        for text in ['Разминка','Проверка']:
            args=dict(kind='board_text',text=text)
            out=send(p,'Добавь на доску запись '+text)
            action(out,'Подтвердить').click()
            wait(out,'Добавлено объектов')
        args=dict(kind='board_undo')
        for text in ['Проверка','Разминка']:
            out=send(p,'Отмени последнюю правку на доске')
            action(out,'Подтвердить').click()
            wait(out,'Добавление на доску отменено')
            assert not f.evaluate('text=>getCurrentBoard().objects.some(o=>o.content===text)',text)
        assert f.evaluate(READ)==before
        f.evaluate("""async list=>{
          const expectFailure=async(fn,part)=>{try{await fn()}catch(e){if(e.message.includes(part))return;throw e;}throw Error('Разрешена лишняя операция');};
          const propose=ids=>MAI.board.proposal('board_relocate',{ids});
          await expectFailure(()=>propose([list[0],list[0]]),'уникальные');
          const pending=await propose(list.slice(0,2));
          setSelectionIds([list[2]]);
          await expectFailure(()=>pending.apply(),'изменились');
          const step=await propose(list.slice(0,2));
          await step.apply();
          await expectFailure(()=>step.apply(),'Повторная');
          const obj=getCurrentBoard().objects.find(o=>o.id===list[0]);
          taskDrafts.set(obj.id,{});
          await expectFailure(()=>step.undo(),'изменения');
          taskDrafts.delete(obj.id);
        }""",[row[0] for row in before])
        assert not errors,errors
        print(browser.browser_type.name,'Д-12, предпросмотр, перенос, замена, повтор, отмена и конфликт',flush=True)
    finally:
        provider.choose=old
        p.context.close()

if __name__=='__main__':
    run(check)
