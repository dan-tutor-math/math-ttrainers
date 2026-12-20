"""Два изменения за один вызов, сверка срока, ошибки самой попытки, защита от устаревания."""
from test_prompt_ai_harness import connect,run
from test_prompt_ai_lesson_prep import fixture

def check(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud,fixture)
    try:
        print(p.evaluate("""async()=>{
          const {platformAction}=await import('./astra/home-actions.js');
          const session={guard(){},check(){},info:{authorCards:true},user:'window-test'};
          const variant={id:'v',num:1,updated_at:'a',blocks:['a','b','c'].map(id=>({id,type:'task',name:id,tkey:'old:'+id}))};
          const work={id:'work',closed:true,updated_at:'v1',title:'Тренировка',work_variants:[variant]};
          const assert=(ok,text)=>{if(!ok)throw Error(text);};
          const reject=async fn=>{try{await fn();return false;}catch{return true;}};
          let writes=0,attempts=[];
          window.WorksCloud={
            listWorks:async()=>[structuredClone(work)],getWork:async()=>structuredClone(work),
            results:async id=>structuredClone(id==='recipient'?[]:attempts),
            assignmentReceipt:async(student,type,id)=>({student_id:student,source_type:type,source_id:id,
              due_at:'2025-01-02T00:00:00Z',work_id:'recipient'}),
            uploadImage:async()=>'/img',updateVariant:async(id,blocks,stamp)=>{
              assert(stamp===variant.updated_at,'Версия');writes++;variant.blocks=blocks;variant.updated_at='b';return {id};
            }
          };
          const workspace=async()=>({exactTask:async code=>({source:code,blocks:[{value:'x=1'}]}),
            workImages:async([c])=>[{src:'data:image/png;base64,AA==',tkey:'fipi:oge:'+c.source,task:{kind:'number'}}]});
          const act=(kind,data={})=>platformAction({kind,target:work.title,...data},{session,workspace});
          assert((await act('work_list',{})).message.includes(work.title),'Есть в списке');
          assert((await act('work_list',{target:work.title+' с продолжением'})).message==='Работ с таким названием нет.','Точное название');
          const pair=()=>act('work_replace_pair',{matrix:[['1','4F57B2'],['3','1C4217']]});
          const preview=await pair();await preview.apply();
          assert(writes===1&&variant.blocks.map(b=>b.id).join('')==='abc'&&variant.blocks[1].tkey==='old:b'&&
            variant.blocks[0].tkey.endsWith('4F57B2')&&variant.blocks[2].tkey.endsWith('1C4217'),'Замена');
          assert(await reject(()=>preview.apply()),'Повтор');
          const stale=await pair();
          attempts=[{id:'one',variant_id:'v',finished_at:'2026-01-01',work_answers:[{task_id:'c',status:'wrong'},{task_id:'a',status:'ok'}]}];
          assert(await reject(()=>stale.apply())&&writes===1,'После попытки');
          const late=await act('work_deadline',{student:'Максим Орлов'});
          assert(late.message.includes('срок прошёл'),'Срок');
          const plan=await act('work_repeat');
          const r=await plan.apply(),d=await LessonHomework.draft(session.user+':'+r.href.split('/').pop());
          const v=d.editor.variants[0];
          assert(!v.code&&v.blocks.length===1&&v.blocks[0].id!=='c'&&v.blocks[0].tkey.endsWith('1C4217'),'Личный черновик');
          const another=await act('work_repeat');
          attempts[0].work_answers[0].status='ok';
          assert(await reject(()=>another.apply()),'Ответ поменялся');
          return 'Две замены, срок, повторная по ошибке, изменения попытки, отсутствие назначения';
        }"""))
        assert not errors,errors
    finally:
        p.context.close()

if __name__=='__main__':run(check)
