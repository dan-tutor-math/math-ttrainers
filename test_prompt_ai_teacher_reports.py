"""К-01, К-07, К-08, К-10. Кабинет с вымышленными людьми и операциями."""
from test_prompt_ai_harness import connect,run,create,action,approval,send,wait
from test_prompt_ai_lesson_prep import fixture

def check(browser,cloud,endpoint,provider):
    p,errors=connect(browser,endpoint,cloud,fixture)
    try:
        create(p)
        print(p.evaluate("""async()=>{
          const {platformAction:act,loadScript}=await import('./astra/home-actions.js');
          const {canAutoApply}=await import('./astra/approvals.js');
          const {permit}=await import('./astra/action-contracts.js');
          const session={guard(){},check(){},info:{authorCards:true},user:'window-test'};
          const action=(kind,data={},request='')=>act({kind,...data},{session,request});
          const assert=(ok,text)=>{if(!ok)throw Error(text);};
          const reject=async fn=>{try{await fn();}catch(e){return;}throw Error('Пропущен запрет');};
          await loadScript('schedule-cloud','ScheduleCloud');
          {const stored=[{id:'one',name:'Обычная неделя',is_active:true,slots:[{id:'evening'}]}];
          ScheduleCloud.listTemplates=async()=>structuredClone(stored);
          ScheduleCloud.addTemplate=async(name,is_active)=>{const v={name,id:'two',is_active,slots:[]};stored.push(v);return structuredClone(v);};
          ScheduleCloud.renameTemplate=async(id,name)=>{const v=stored.find(t=>t.id===id);v.name=name;return structuredClone(v);};
          const rename=await action('template_rename',{target:'Обычная неделя',title:'Будни'});
          await (await action('template_create',{title:'Каникулы'})).apply();
          await reject(()=>rename.apply());
          await (await action('template_rename',{target:'Обычная неделя',title:'Будни'})).apply();
          assert(stored[0].is_active&&!stored[1].is_active&&stored[0].slots.length===1&&stored[0].name==='Будни','Шаблоны');
          const {tomorrow}=await import('./astra/background.js');
          const slots=day=>[1,2,3].map(i=>({id:'s'+i,day,start_min:500+i*60,title:'Ученик '+i,people:[{status:i===3?'skip':'plan'}]}));
          const readSchedule=ScheduleCloud.listRange;
          ScheduleCloud.listRange=async day=>slots(day);
          const time=new Date(Date.now()+60000).toISOString();
          const prepare=()=>tomorrow('window-test',()=>{},time,9,3);
          const plan=await prepare(),jobs=new Map();
          const receive=async data=>{jobs.set(data.id,data);return [...jobs.values()];};
          await plan.apply(receive);await (await prepare()).apply(receive);
          assert(jobs.size===2&&new Set([...jobs.values()].flatMap(r=>r.codes)).size===6&&!JSON.stringify([...jobs.values()]).includes('Ученик'),'Снимок расписания');
          ScheduleCloud.listRange=async day=>slots(day).slice(0,1);
          await reject(()=>plan.apply(receive));
          ScheduleCloud.listRange=readSchedule;}
          window.fixtureStudents.push({name:'Алёша Орлов',id:'a',grade:'7'},{name:'Алёша Петров',id:'b',archived_at:'2025'});
          const list=await action('student_find',{student:'Алешу'});
          assert(list.links.length===1&&list.message.includes('Алёша Орлов · 7 класс'),list.message);
          assert((await action('student_find')).links.length===3,'Список');
          await reject(()=>action('student_read',{student:'Алешу'}));
          ScheduleCloud.listGroups=async()=>[{id:'g',name:'Пара',members:['m1','m2','b']}];
          const student='Максим Орлов';
          const recent=await action('student_recent',{student});
          assert(recent.message.includes('4f57b2')&&!recent.message.includes('4 февр.')&&!recent.message.includes('Соколов'),recent.message);
          const {weekReport,fromHistory,timesFor}=await import('./astra/background.js');
          const tomorrow=new Date(Date.now()+86400000);
          const week=await weekReport(session.user,session.guard,student,new Date(2026,1,7,18));
          assert(week.includes('занятий 4, попыток 8, с ошибкой 4')&&!week.includes('Соколов'),week);
          assert(timesFor(tomorrow,4,7).length===4,'Недельный интервал');
          await reject(async()=>timesFor(tomorrow,12,7));
          const planFrom=repeat=>fromHistory(session.user,session.guard,student,tomorrow,9,2,repeat);
          const first=await planFrom(false);
          let sent=0;
          const schedule=async command=>{
            assert(!JSON.stringify(command).includes('Орлов')&&command.codes.length===2&&!command.codes.includes('4F57B2'),'Состав');
            sent++;return [{id:command.id}];
          };
          await first.apply(schedule);
          const get=StudentMemory.fetchLog;
          StudentMemory.fetchLog=async id=>(await get(id)).map(item=>({...item,task_key:'fipi:oge:4F57B2'}));
          const history=StudentMemory.fetchLog;
          StudentMemory.fetchLog=async id=>[...await history(id),
            {id:'other',student_id:'m2',task_key:'fipi:oge:DDFF00',event:'bad',at:new Date(2026,1,7,10,5).toISOString(),lesson_id:'l0'},
            {id:'bad0',task_key:'fipi:oge:4F57B2',event:'bad',at:new Date(2026,1,7,10,5).toISOString(),lesson_id:'l0'}];
          const repeated=await action('student_recent',{student});
          assert(repeated.message.includes('занятий 3 из 3')&&repeated.message.includes('1 из 2 → 1 из 2 → 1 из 2')&&
            !repeated.message.includes('ddff00')&&['bad0','bad1','bad2','ok0','ok1','ok2','l0','l1','l2'].every(id=>repeated.message.includes(id)),repeated.message);
          StudentMemory.fetchLog=async id=>(await history(id)).filter(e=>e.lesson_id==='l0');
          const partial=await action('student_recent',{student});
          assert(partial.message.includes('нет попыток → нет попыток → 1 из 2')&&!partial.message.includes('занятий 3 из 3'),partial.message);
          StudentMemory.fetchLog=history;
          console.log('Динамика, повторные ошибки и ID попыток');
          const repeat=await planFrom(true);
          await repeat.apply(schedule);
          StudentMemory.fetchLog=async()=>[];
          await reject(()=>repeat.apply(schedule));
          await reject(()=>planFrom(true));assert(sent===2,'Отказ без записи');
          StudentMemory.fetchLog=get;
          const group=await action('group_review',{target:'Пара'});
          assert(group.message.includes('План повторения')&&group.message.includes('учеников с затруднениями — 1')&&
            group.message.includes('Максим Соколов\\nНет завершённых занятий')&&!group.message.includes('Петров'),group.message);
          const pay=await loadScript('payments','Payments');
          CabinetCloud.getSettings=async()=>({});
          const rates=[{student_id:'m1',id:'t1',price:800,group_price:600,valid_from:'2021-01-01'}];
          const payments=[{student_id:'m1',id:'p1',amount:3200,lessons:4,paid_on:pay.today(),kind:'pack'}];
          // Чтение и вставку выполняет сам Payments, подменён только клиент таблиц.
          rates[0].monthly=8900;rates[0].per_week=3;
          const previousPayments=JSON.stringify(payments);
          const mutations=[];
          window.paymentCheck={mutations,rates,payments};
          const tables={payments,student_rates:rates,students:window.fixtureStudents};
          ScheduleCloud.listForStudent=async()=>[];
          CabinetCloud.client=()=>({from(name){
            const table=tables[name];
            if(!Array.isArray(table))throw Error('Лишняя таблица '+name);
            let inserted;
            return {
              select(){return this;},
              eq(key,value){
                assert(value==='m1'&&key===(name==='students'?'id':'student_id'),'Выбор чужой записи');
                return Promise.resolve({data:structuredClone(table.filter(row=>row[key]===value))});
              },
              insert(row){
                assert(name==='student_rates'&&row.student_id==='m1'&&!table.some(t=>t.valid_from===row.valid_from),'Неверная вставка');
                mutations.push(structuredClone(row));
                inserted={...row,id:'t'+(rates.length+1)};
                table.push(inserted);return this;
              },
              single(){return Promise.resolve({data:structuredClone(inserted)});}
            };
          }});

          const result=await action('student_payments',{student});
          assert(result.message.includes('4 из 4')&&result.message.includes(pay.today()),result.message);
          const day=pay.addDays(pay.today(),30),args={student,day,amount:1250};
          const req='Установи цену занятия '+student+' 1250 ₽ с '+day;
          const call={name:'platform_action',args:{kind:'student_rate',...args}};
          await reject(()=>permit(call,'plan',session));
          assert(!canAutoApply(session,2,call),'Автооплата');
          await reject(()=>action('student_rate',args,'Не '+req));
          await reject(()=>action('student_rate',{...args,amount:10},req));
          const plan=await action('student_rate',args,req);
          assert(!plan.started()&&rates.length===1,'Запись до подтверждения');
          rates[0].price=801;
          await reject(()=>plan.apply());
          const revised=await action('student_rate',args,req);
          rates[0].per_week=2;
          await reject(()=>revised.apply());
          assert(!mutations.length,'Конфликт не остановил вставку');
          const fresh=await action('student_rate',args,req);
          assert(fresh.summary.includes('Занятий в неделю — 2')&&fresh.summary.includes('Фиксированная сумма'),fresh.summary);
          const saved=await fresh.apply();
          assert(saved.href.endsWith('m1')&&rates[0].price===801&&rates[1].price===1250&&rates[1].group_price===600&&payments.length===1,'Новая ставка');
          await reject(()=>fresh.apply());
          await reject(()=>action('student_rate',args,req));
          assert(rates.length===2&&mutations.length===1&&JSON.stringify(payments)===previousPayments,'Двойная запись');
          assert(rates[1].monthly===8900&&rates[1].per_week===2&&rates[1].valid_from===day&&rates[0].valid_from==='2021-01-01','Месячные условия');
          assert(pay.rateOn(rates,pay.today(),'single')===801&&pay.rateOn(rates,day,'single')===1250,'Срок ставки');
          return 'Динамика, повторы на трёх уроках, пропуски, источники, чужой ID, шаблоны, два задания очереди по расписанию, поиск, три урока, группа, штатные Payments.loadStudent и setRate, старая и новая ставки, месячные условия, конфликт и повтор';
        }"""))
        approval(p,'full')
        day=p.evaluate('Payments.addDays(Payments.today(),60)')
        choose=provider.choose
        try:
            provider.choose=lambda d: ('clarify',dict(kind='student_rate',student='Максим Орлов',amount=1320,day=day))
            out=send(p,'Установи цену занятия Максим Орлов 1320 ₽ с '+day)
            wait(out,day)
            assert 'Максим Орлов' in out.inner_text(),out.inner_text()
            assert p.evaluate('paymentCheck.mutations.length')==1
            action(out,'Подтвердить').evaluate('(b)=>{b.click();b.click()}')
            wait(out,'Добавлена ставка')
            assert p.evaluate("""day=>paymentCheck.mutations.length===2&&paymentCheck.rates.length===3&&
                paymentCheck.rates[2].valid_from===day&&paymentCheck.rates[2].price===1320&&
                paymentCheck.rates[2].monthly===8900&&paymentCheck.rates[2].per_week===2&&
                paymentCheck.payments.length===1""",day)
            print('Чат с полным доступом · ставка только после подтверждения, двойной клик даёт одну запись')
        finally:
            provider.choose=choose
        assert not errors,errors
    finally:
        p.context.close()

if __name__=='__main__':
    run(check)
