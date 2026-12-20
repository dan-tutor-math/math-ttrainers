"""Собственные генераторы базового ЕГЭ: математическая и браузерная сверка."""

import json
import hashlib
from fractions import Fraction
from math import cos, sin, tan, radians, sqrt, log, isclose, ceil, floor, prod
from operator import add, sub, mul, truediv
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from test_prompt_ege_vectors_generator import server_url, new_page
from test_prompt_ege_base_data_models import DATA_NUMBERS, check_data
from test_prompt_ege_base_geometry_models import GEOMETRY_NUMBERS, check_geometry
from test_prompt_ege_base_discrete_models import DISCRETE_NUMBERS, check_discrete

HERE = Path(__file__).parent
NUMBERS = tuple(range(1,22))


def groups(n):
    src = (HERE / f'ege-base-fipi{n}.js').read_text()
    return [g['id'] for g in json.loads(src[src.index('{'):src.rindex('}') + 1])['groups']]


def eval_ast(node):
    if 'q' in node:
        return Fraction(*node['q'])
    fn = {'+': add, '-': sub, '*': mul, '/': truediv, 'frac': truediv}[node['op']]
    return fn(eval_ast(node['a']), eval_ast(node['b']))


def check_arithmetic_task(p):
    m = p['args']['model']
    v = p['args']['values']
    solutions = {
        'overnight': lambda a,b: 24+b-a,
        'divide': lambda a,b:a/b,
        'roundProduct':lambda a,b:floor(a*b+0.5),
        'product':lambda a,b:a*b,
        'runner':lambda d,t:d/1000/(t/3600),
        'ceil':lambda a,b:ceil(a/b),
        'floor':lambda a,b:floor(a/b),
        'oddFloor':lambda a,b:max(x for x in range(1,ceil(a/b)+1,2) if x*b<=a),
        'bouquets':lambda n,a,b,p:sum([a]*(n-2)+[b,b])*p,
        'changeDivide':lambda a,b,c:(a-b)/c,
        'strictPayback':lambda a,b,c:floor(a/(b-c))+1,
        'meter':lambda a,b,c:(b-a)*c,
        'fuel':lambda a,b,c:a*b*c/100,
        'purchaseChange':lambda cash,p,n,w:cash-p*n-w,
        'foundation':lambda a,b,c,d,p,q,t:min(a*p+b*t,c*q+d*t),
        'bottle':lambda a,b:a+2*(b-a),
        'receipt':lambda total,a,b,n:(total-a-b)/n,
        'gift':lambda cash,p:floor(cash/p)+floor(cash/(2*p)),
        'economy':lambda p,n,c:p*n-c,
        'download':lambda a,b,c:c*b/a,
        'jointWork':lambda a,b:1/(1/a+1/b),
        'handshakes':lambda a,b,c,d:(a*b+c*d)/2,
        'difference':lambda a,b:a-b,
        'productIncrease':lambda s,k:(1+k)*(s-1+k)-(s-1),
        'wholePercent':lambda a,p:a/(p/100),
        'meanAdded':lambda n,a,b:b*(n+1)-a*n,
        'progression':lambda a,d,n:sum(a+i*d for i in range(n)),
        'thirds':lambda a:a/(2/3)**3,
        'well':lambda a,b,n:a+b*n,
        'taxiFormula':lambda a,b,t:a+b*(t-5),
        'bisector':lambda a,b,c:sqrt(a*b*((a+b)**2-c**2))/(a+b),
        'median':lambda a,b,c:sqrt(2*a*a+2*b*b-c*c)/2,
        'deposit':lambda a,p,n:a*(1+p/100)**n,
        'kinetic':lambda m,v:m*v*v/2,
        'heat':lambda c,m,t1,t2:c*m*(t2-t1),
        'electricPower':lambda u,r:u*u/r,
        'fahrenheitC':lambda f:(f-32)*5/9,
        'celsiusF':lambda c:c*9/5+32,
        'boxSurface':lambda a,b,c:2*(a*b+a*c+b*c),
        'sineArea':lambda a,b,s:a*b*s/2,
        'trapezoidArea':lambda a,b,h:(a+b)*h/2,
        'stepsDistance':lambda n,l:n*l/100,
        'inradius':lambda a,b,c:(a+b-c)/2,
        'circumRadius':lambda a,s:a/(2*s),
        'circumArea':lambda a,b,c,r:a*b*c/(4*r),
        'fallSpeed':lambda g,h:sqrt(2*g*h),
        'harmonic':lambda a,b,c:3/(a+b+c),
        'geometric':lambda a,b,c:(a*b*c)**(1/3),
        'quadraticMean':lambda a,b2,c:sqrt((a*a+b2+c*c)/3),
        'angularAcceleration':lambda a,b:a*a*b,
        'heron':lambda a,b,c:sqrt(prod([(a+b+c)/2,*[(a+b+c)/2-x for x in [a,b,c]]])),
        'electricWork':lambda u,t,r:u*u*t/r,
        'capacitor':lambda c,u:c*u*u/2,
        'echo':lambda v,t:v*t/2,
        'resistance':lambda p,i:p/i**2,
        'boxEdge':lambda v,b,c:v/(b*c),
        'sineFromArea':lambda a,b,s:2*s/(a*b),
        'inradiusSide':lambda a,c,s,r:2*s/r-a-c,
        'sideFromArea':lambda a,s,S:2*S/(a*s),
        'potentialMass':lambda e,h,g:e/(h*g),
        'hypFromR':lambda a,b,r:a+b-2*r,
        'circumSide':lambda r,s:2*r*s,
        'circumAreaSide':lambda a,c,r,s:4*r*s/(a*c),
        'polygonSides':lambda d:d+2,
        'sineLawSin':lambda a,b,s:a*s/b,
        'sineLawSide':lambda b,sa,sb:b*sa/sb,
        'cosineLaw':lambda a,b,c:(a*a+b*b-c*c)/(2*a*b),
        'divisors':lambda a,b,c:sum(d for d in range(1,a*b*c+1) if a*b*c%d==0),
        'probability':lambda a,b:a/b,
        'complement':lambda p:1-p,
        'sumProbability':lambda a,b:a+b,
        'independentPair':lambda p,t:sum(a*b for i,a in enumerate((1-p,p)) for j,b in enumerate((1-p,p)) if {'both':i+j==2,'one':i+j==1,'atLeast':i+j>=1}[t]),
        'twicePercent':lambda a,p,q:a*(100+p)*(100+q)/10000,
        'percentChange':lambda a,p,n:a*(1+p/100)*n,
        'secondDiscount':lambda a,p:a+a*(1-p/100),
        'bulkDiscount':lambda a,n,p:a*n*(1-p/100),
        'originalPercent':lambda a,p:a/(1+p/100),
        'percentPart':lambda a,p:a*p/100,
        'fractionPercent':lambda a,b:a/b*100,
        'ratioPart':lambda a,b,t:t*b/(a+b),
        'ratioDifference':lambda a,b,d:d*b/(b-a),
        'ratioPercent':lambda a,b:100*b/(a+b),
        'threeRatio':lambda a,b,c,m:m*(a+b+c)/b,
        'schoolPart':lambda p,d:d*p/(2*p-100),
        'schoolTotal':lambda p,d:d*100/(2*p-100),
        'relativePercent':lambda a,b:abs(b-a)/a*100,
        'complementPercent':lambda a:100-a,
        'timesDecrease':lambda a:100-100/a,
        'meeting':lambda d,a,b:d/(a+b),
        'delayedPlace':lambda d,a,b,t:(d-a*t)/(a+b)*a+a*t,
        'delayedSpeed':lambda d,b,t,f:f/((d-f)/b+t),
        'meetSpeed':lambda d,b,t:(d-b)/t,
        'bikeDelay':lambda d,a,b:(d/2/a-d/2/b)*60,
        'riverRound':lambda v,c,s,t:2*(t-s)/(1/(v+c)+1/(v-c)),
        'walkMeet':lambda d,a,b:2*d/(a+b)*a,
        'walkBike':lambda d,t,delta:(d/t-delta)/2,
        'constantSpeed':lambda d,a,b:d/a*b,
        'boatSpeed':lambda d,delta,c:sqrt(2*c*d/delta+c*c),
        'touristDown':lambda d,t,down,delta:(d-delta*down)/t+delta,
        'averageSpeed':lambda distances,speeds:sum(distances)/sum(d/v for d,v in zip(distances,speeds)),
        'mixture':lambda a,p,b,q:(a*p+b*q)/(a+b),
        'alloyDifference':lambda a,high,low,mid:a*(high-mid)/(mid-low)-a,
        'alloyTotal':lambda a,low,high,mid:a+a*(mid-low)/(high-mid),
        'testWork':lambda a,b,t:t/60/(1/a-1/b),
        'painters':lambda t,a,b:t/(1+a+b),
        'threeWork':lambda a,b,c:1/(1/a+1/b+1/c),
    }
    result=solutions[m](*v)
    expected=Fraction(p['answer'].replace(',','.'))
    assert isclose(float(expected),float(result),rel_tol=1e-10,abs_tol=1e-9), (p,result)
    if m in ('median','bisector','heron','inradius','circumArea','cosineLaw'):
        a,b,c=v[:3]
        assert min(a,b,c)>0 and a+b>c and a+c>b and b+c>a,p
    if m in ('probability','complement','sumProbability','independentPair'):
        assert 0<=expected<=1,p


def check_math(p):
    t = p['args']
    if int(p['id'].split('.')[0]) in DATA_NUMBERS:
        return check_data(p)
    if int(p['id'].split('.')[0]) in GEOMETRY_NUMBERS:
        return check_geometry(p)
    if int(p['id'].split('.')[0]) in DISCRETE_NUMBERS:
        return check_discrete(p)
    if 'values' in t:
        return check_arithmetic_task(p)
    m = t['model']
    expected = Fraction(p['answer'].replace(',', '.'))
    def v(*names):
        return [t[k] for k in names]

    if m == 'arithmetic':
        result = eval_ast(t['ast'])
    elif m == 'signedPowers':
        a, b, j, k = v('a', 'b', 'm', 'k')
        result = a*(-1)**j + b*(-1)**k
    elif m == 'powerOfPower':
        b, j, k, q = v('b', 'm', 'k', 'q')
        result = (Fraction(b)**j)**k / Fraction(b)**q
    elif m == 'rootProductQuotient':
        a,b = v('a','b')
        result = sqrt(a**3)*sqrt(b**3)/sqrt(a*b)
    elif m == 'powerLog':
        b,x,k = v('b','x','k')
        result = b**(k+log(x,b))
    elif m == 'logLinearCombination':
        a,b,p,q = v('a','b','p','q')
        result = p*log(a,a) + q*log(1/b,b)
    elif m == 'radicalSquare':
        a,b,n,d = v('a','b','numerator','d')
        result = n/(d*(a*sqrt(b))**2)
    elif m == 'weightedPowers':
        a,b,c,j,k = v('a','b','c','m','k')
        result = a*b**j+c*b**k
    elif m == 'scientificDivide':
        a,b,j,k = v('a','b','m','n')
        result = Fraction(a,10)*Fraction(10)**j/(b*Fraction(10)**k)
    elif m == 'scientificMultiply':
        a,b,j,k = v('a','b','m','n')
        result = Fraction(a,10)*Fraction(10)**j*Fraction(b,10)*Fraction(10)**k
    elif m == 'sameBaseQuotient':
        b,j,k,n = v('b','m','k','n')
        result = Fraction(b)**j * Fraction(b)**k / Fraction(b)**n
    elif m == 'differentBaseQuotient':
        b,j,k,n = v('b','m','k','n')
        result = Fraction(b**j)**k / Fraction(b)**n
    elif m == 'compositeBaseQuotient':
        a,b,j,k,n = v('a','b','m','k','n')
        result = Fraction((a*b)**j, a**(j-k)*b**(j-n))
    elif m == 'differenceSquares':
        a,b,c = v('a','b','c')
        result = (a*sqrt(b)-sqrt(c))*(a*sqrt(b)+sqrt(c))
    elif m == 'rootProduct':
        a,b,k = v('a','b','k')
        result = sqrt(a*a*k)*sqrt(b*b*k)
    elif m == 'rootSum':
        a,b,s = v('a','b','s')
        result = (sqrt(a*a*b)+s*sqrt(b))*sqrt(b)
    elif m == 'rootDivide':
        a,b,k = v('a','b','k')
        result = k*sqrt(a*a*b)/sqrt(b)
    elif m == 'rootLog':
        b,k = v('b','k')
        result = log(b**k,sqrt(b))
    elif m == 'nestedLog':
        a,b,k = v('a','b','k')
        result = log(log(b**(a**k),b),a)
    elif m == 'logDifference':
        b,c,k = v('b','c','k')
        result = log(c*b**k,b)-log(c,b)
    elif m == 'logSum':
        b,k,c = v('b','k','c')
        result = log(c,b)+log(b**k/c,b)
    elif m == 'trigAngle':
        kind,angle,k,radical = v('kind','angle','k','radical')
        result = k*sqrt(radical)*{'cos':cos,'sin':sin,'tan':tan}[kind](radians(angle))
    elif m == 'trigTangent':
        p,q,quadrant = v('p','q','quadrant')
        result = Fraction(p,q)*(-1 if quadrant%2==0 else 1)
    elif m == 'trigIdentity':
        kind,a,d,quadrant = v('kind','a','d','quadrant')
        known = sqrt(1-(a/d)**2)
        wanted = sqrt(1-known**2)
        negative = quadrant in ((3,4) if kind=='sin' else (2,3))
        result = -wanted if negative else wanted
    elif m == 'tangentCotangent':
        angle, = v('angle')
        r = radians(angle)
        result = tan(r)*cos(r)/sin(r)
    elif m == 'linearBoth':
        a,b,c,d = v('a','b','c','d')
        assert a != c
        result = Fraction(d-b,a-c)
    elif m == 'linearBrackets':
        j,a,b,c,d = v('m','a','b','c','d')
        assert j*a != c
        result = Fraction(d-j*b,j*a-c)
    elif m == 'quadratic':
        A,B,larger = v('A','B','larger')
        solutions = sorted([(-A+sqrt(A*A-4*B))/2,(-A-sqrt(A*A-4*B))/2])
        assert solutions[0] != solutions[1]
        if p['group'].startswith('quadratic--82bb'): assert A and B
        result = solutions[int(larger)]
    elif m == 'logEquation':
        base,a,b,k,divisor = v('base','a','b','k','divisor')
        assert a and a*expected+b > 0
        assert isclose(log(a*expected+b,base)-log(divisor,base),k,abs_tol=1e-10)
        result = Fraction(base**k*divisor-b,a)
    elif m == 'expSingle':
        a,b,e = v('a','b','e')
        assert a
        result = Fraction(e-b,a)
    elif m == 'expProduct':
        a,b,c,d,e,multiply = v('a','b','c','d','e','multiply')
        s = 1 if multiply else -1
        assert a+s*c
        result = Fraction(e-b-s*d,a+s*c)
    elif m == 'expBoth':
        a,b,c,d,k = v('a','b','c','d','k')
        assert a != k*c
        result = Fraction(k*d-b,a-k*c)
    elif m == 'irrational':
        a,b,k,inverse = v('a','b','k','inverse')
        assert a and k > 0 and a*expected+b > 0
        lhs = sqrt(a*expected+b)
        assert (1/lhs==1/k if inverse else lhs==k)
        result = Fraction(k*k-b,a)
    elif m == 'expFactored':
        base,c,total = v('base','c','total')
        result = log(total/(1+c),base)
    else:
        raise AssertionError(m)
    assert isclose(float(expected),float(result),rel_tol=1e-10,abs_tol=1e-10), (p,result)


def check_generated(browser, base, cross_engine=None):
    count = 0
    for n in NUMBERS:
        ctx, page, errors = new_page(browser, f'{base}/ege_base.html?n={n}')
        page.wait_for_function('!window.__fipiBusy()')
        ids = groups(n)
        number_count=0
        for start in range(0,len(ids),10):
            generated = page.evaluate(r'''({n,ids}) => ids.flatMap(group => {
          const generator = EXAM.generators[n];
          const example = protos(n).find(p => p.group === group);
          if (generator.kind(example) !== group) throw Error(group);
          const tasks = Array.from({ length: 100 }, (_, i) => {
            const seed = Math.imul(i, 2654435769) >>> 0;
            const task = generator.byId(`${n}.gen-v1.${group}.${seed}`);
            if (!task || !task.text || !task.steps?.length || task.fipi || task.group !== group) throw Error(group);
            const forms = [task.text, ...task.steps].flatMap(text =>
              [...text.matchAll(/\$\$([^$]+)\$\$|\$([^$]+)\$/g)].map(m => m[1] || m[2]));
            forms.forEach(tex => katex.renderToString(tex, {throwOnError:true}));
            if (!checkField(fieldsOf(task)[0],task.answer,{})) throw Error(task.id);
            if (!checkField(fieldsOf(task)[0],task.answer.replace(',', '.'),{})) throw Error(task.id);
            for (const alt of task.alts || []) if (!checkField(fieldsOf(task)[0],alt,{})) throw Error(task.id+' альтернативный ответ '+alt);
            if (JSON.stringify(findProto(n,task.id)) !== JSON.stringify(task)) throw Error(task.id);
            return task;
          });
          const seen = new Set(protos(n).filter(p=>p.group===group).map(p=>p.text));
          for (let i=0;i<20;i++) {
            const p=generator.next(group,seen);
            if (!p || seen.has(p.text) || seen.has(p.id)) throw Error('Повтор '+group);
            seen.add(p.text);seen.add(p.id);
          }
          if (new Set(tasks.map(p=>p.text)).size < 10) throw Error('Мало вариантов '+group);
          return tasks;
        })''', {'n':n,'ids':ids[start:start+10]})
            for p in generated: check_math(p)
            if cross_engine is not None:
                for p in generated:
                    digest=hashlib.sha256(json.dumps(p,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
                    previous=cross_engine.setdefault(p['id'],digest)
                    assert previous==digest, f"Разметка ID отличается между браузерами: {p['id']}"
            number_count += len(generated)
        count += number_count
        assert page.evaluate('n => !EXAM.generators[n].byId(`${n}.gen-v1.fake--aaaaaaaaaa.3`)',n)
        assert page.evaluate('([n,id]) => !EXAM.generators[n].byId(`${n}.gen-v1.${id}.4294967296`)',[n,ids[0]])
        # WebKit уже выдаёт это уведомление на базовой странице выпуска 114;
        # высоту карточек отдельно проверяет test_prompt_trainer_panel_height.py.
        unexpected = [e for e in errors if not (browser.browser_type.name == 'webkit' and e == 'ResizeObserver loop completed with undelivered notifications.')]
        assert not unexpected, unexpected
        ctx.close()
        print(f'№{n}: {len(ids)} подтипов, {number_count} условий и решений',flush=True)
    return count


def check_restore(browser,base):
    for n in NUMBERS:
        ctx,page,errors=new_page(browser,f'{base}/ege_base.html?n={n}')
        page.wait_for_function('!window.__fipiBusy()')
        group=groups(n)[0]
        # Карточки выведены группами в штатном выборе подтипа.
        page.locator(f'.mode-card[data-gid="{group}"]').click()
        expect(page.locator('#genTaskBtn')).to_be_visible()
        page.locator('#genTaskBtn').click()
        generated=page.evaluate('curProto')
        assert generated['group']==group and generated['generated']
        expect(page.locator('#egeQuestion')).to_be_visible()
        page.locator('#tabPractice').click()
        page.locator('#showSolutionBtn').click()
        expect(page.locator('#solSteps')).to_be_visible()
        page.locator('#showSolutionBtn').click()
        page.locator('#answerArea input').fill(generated['answer'])
        page.locator('#answerArea .check-btn').click()
        assert page.evaluate('S.correct && S.answered')
        # Список на последней странице банка должен создать десять новых
        # математических условий и передать их с ответами в общий снимок.
        page.locator('#cornerTypesBtn').click()
        page.locator(f'.mode-card[data-gid="{group}"]').click()
        page.locator('#tlView button').last.click()
        bank=page.evaluate('__trainerList.rows().map(r=>r.task)')
        assert bank and all(t.get('fipi') for t in bank)
        last=ceil(len(bank)/10)
        page.locator('.tl-pager').first.get_by_label(f'Страница {last}',exact=True).click()
        expect(page.locator('.tl-more')).to_be_visible()
        page.locator('.tl-more').click()
        rows=page.evaluate('__trainerList.rows().map(r=>r.task)')
        assert rows[:len(bank)]==bank and len(rows)==len(bank)+10
        own=rows[len(bank):]
        assert all(t['generated'] and t['group']==group for t in own)
        assert len({t['text'] for t in own})==len({t['id'] for t in own})==10
        assert not {t['text'] for t in own}.intersection(t['text'] for t in bank)
        visible=page.evaluate('__trainerList.visible().map(r=>r.task.id)')
        idx=visible.index(own[0]['id'])
        card=page.locator('.tl-card').nth(idx)
        card.locator('.tl-input').fill(own[0]['answer'])
        card.locator('.tl-check').click()
        expect(card.locator('.tl-msg')).to_have_text('Верно!')
        expect(card.locator('.tl-detail')).to_be_visible()
        list_state=page.evaluate('tsGetState()')
        assert len(list_state['__list']['generated'])==10
        peer_ctx,peer,peer_errors=new_page(browser,f'{base}/ege_base.html?n={n}',width=375)
        peer.wait_for_function('!window.__fipiBusy()')
        peer.evaluate('state=>tsApplyState(state)',list_state)
        assert peer.evaluate('__trainerList.rows().map(r=>r.task)')==rows
        expect(peer.locator('.tl-card').nth(idx).locator('.tl-msg')).to_have_text('Верно!')
        expect(peer.locator('.tl-card').nth(idx).locator('.tl-detail')).to_be_visible()
        assert peer.evaluate('document.documentElement.scrollWidth <= innerWidth')
        for theme,accent in [('dark','rus'),('light','custom'),('light','math')]:
            peer.evaluate("([t,c])=>{document.documentElement.dataset.theme=t; MathhAccent.preview({id:c,color:'#86267a'})}",[theme,accent])
            assert peer.evaluate('document.documentElement.scrollWidth <= innerWidth')
            expect(peer.locator('.tl-card').nth(idx)).to_be_visible()
        card.locator('.tl-open').click()
        generated=page.evaluate('curProto')
        assert generated['id']==own[0]['id'] and generated['text']==own[0]['text']
        state=page.evaluate('tsGetState()')
        assert 't='+state['egePid'] in page.url
        page.reload()
        page.wait_for_function('S.screen === "task" && curProto.generated')
        assert page.evaluate('curProto')==generated
        page.add_script_tag(url='trainer-tasks.js')
        page.evaluate("""async ({n,state,generated}) => {
          const recipe={kind:'ege',tid:'egeb'+n,n,pid:generated.id};
          await ttShowEgeRecipe(window,recipe,false);
          if (curProto.id!==generated.id || curProto.text!==generated.text) throw Error('Рецепт');
          const key=TaskKey.fromRecipe(recipe);
          if (key!==TaskKey.fromTask('ege_base',curProto) || key!==TaskKey.fromState('ege_base',state)) throw Error('Ключ истории');
          await ttShowEgeRecipe(window,recipe,true);
          if (curProto.text===generated.text || curProto.group!==generated.group) throw Error('Другой тип');
        }""",{'n':n,'state':state,'generated':generated})
        # WebKit выдаёт сетевую ошибку от блокировки внешней заглушки.
        unexpected = [e for e in errors+peer_errors if not (browser.browser_type.name == 'webkit' and (e == 'ResizeObserver loop completed with undelivered notifications.' or ('/realtime/v1/api/broadcast?' in e and 'access control checks' in e)))]
        assert not unexpected, unexpected
        ctx.close();peer_ctx.close()
        print(f'№{n}: поле ответа, +10, ссылка и снимок состояния',flush=True)


def main():
    cross_engine={}
    with server_url() as url,sync_playwright() as pw:
        for engine in ('chromium','webkit'):
            with getattr(pw,engine).launch() as browser:
                print(engine,flush=True)
                check_generated(browser,url,cross_engine)
                check_restore(browser,url)
    print('Готово: независимая математика и браузерное восстановление.')

if __name__=='__main__':main()
