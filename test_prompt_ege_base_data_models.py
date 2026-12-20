"""Независимая сверка данных в собственных заданиях базового ЕГЭ."""

from html.parser import HTMLParser
from math import ceil, floor, isclose, sqrt, log, log2, pi, sin, cos
from itertools import permutations
from fractions import Fraction
import re

DATA_NUMBERS = (2,3,6,7,8,18)


class Figures(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.plots = []
        self.axes = []
        self.functions = []
        self.plots_values = []
        self.tangents = []
        self.plot = self.axis = None
        self.xy = None
        self.feed(text)

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if 'data-plot' in attrs:
            self.plot = tuple(float(attrs['data-'+key]) for key in ('min','max','top','bottom'))
            self.plots.append([])
        if 'data-axis-min' in attrs:
            self.axis=tuple(float(attrs['data-axis-'+key]) for key in ('min','max','left','right'))
            self.axes.append([])
        if 'data-xyscale' in attrs:
            self.xy=float(attrs['data-xyscale']),float(attrs['viewbox'].split()[2])/2
        if 'data-value' in attrs and self.plot:
            low,high,top,bottom=self.plot
            v=float(attrs['data-value']); pos=top+(high-v)*(bottom-top)/(high-low)
            if tag=='circle':actual=float(attrs['cy'])
            elif 'data-series' in attrs:actual=float(attrs['y'])+float(attrs['height'])/2
            else:
                zero=top+high*(bottom-top)/(high-low)
                actual=float(attrs['y']) if v>=0 else float(attrs['y'])+float(attrs['height'])
                assert isclose(float(attrs['height']),abs(zero-pos),abs_tol=1e-7)
            assert isclose(actual,pos,abs_tol=1e-7), (attrs,self.plot)
            self.plots[-1].append((attrs.get('data-series'),int(attrs['data-index']),v))
        if 'data-axis-value' in attrs:
            low,high,left,right=self.axis
            v=float(attrs['data-axis-value']); pos=left+(v-low)*(right-left)/(high-low)
            assert isclose(float(attrs['cx']),pos,abs_tol=1e-8)
            self.axes[-1].append((v,attrs['data-axis-label']))
        if 'data-function' in attrs:
            scale,center=self.xy
            points=[tuple(map(float,p.split(','))) for p in attrs['points'].split()]
            self.functions.append([((x-center)/scale,(center-y)/scale) for x,y in points])
        if 'data-tangent' in attrs:
            x1,y1,x2,y2=map(float,re.findall(r'-?\d+(?:\.\d+)?',attrs['d']))
            slope=-(y2-y1)/(x2-x1)
            assert isclose(slope,float(attrs['data-slope']),abs_tol=1e-8)
            self.tangents.append(slope)


def almost(a,b):
    return isclose(float(a),float(b),rel_tol=1e-9,abs_tol=1e-8)


def plot_values(figures,expected):
    assert figures.plots
    assert len(figures.plots[0])==len(expected)
    actual=[v for _,_,v in sorted(figures.plots[0],key=lambda t:t[1])]
    assert all(almost(a,b) for a,b in zip(actual,expected)),(actual,expected)


def expr_value(expr,data):
    m=data.get('m'); n=data.get('n')
    simple={'m-n':lambda:m-n,'mn':lambda:m*n,'m^2+n^2':lambda:m*m+n*n,r'-\dfrac1m':lambda:-1/m,'m-1':lambda:m-1,'m^2':lambda:m*m,'4m':lambda:4*m,'m-2':lambda:m-2,r'\sqrt m-1':lambda:sqrt(m)-1,r'\dfrac5m':lambda:5/m}
    if expr in simple:return simple[expr]()
    if expr.startswith(r'\sqrt{'):
        return sqrt(float(expr.removeprefix(r'\sqrt{').rstrip('}').replace('{,}','.')))
    match=re.fullmatch(r'\\log_2(\d+)',expr)
    if match:return log2(int(match[1]))
    match=re.fullmatch(r'\\dfrac\{(\d+)\}7',expr)
    if match:return int(match[1])/7
    raise AssertionError(expr)


def check_match(p,figures):
    model=p['args']['model'];pairs,options=p['args']['values'];answer=''.join(str(options.index(i)+1) for i in range(len(pairs)))
    assert p['answer']==answer and p['seq'],p['id']
    assert sorted(options)==list(range(len(pairs)))
    if model=='measures':
        assert len({pair[0] for pair in pairs})==len(pairs)==len({pair[1] for pair in pairs})
    elif model=='functions':
        for left,right,meta in pairs:
            s=meta['s']; h=meta['h']; v=meta['v']; label=meta['label']
            assert label==right
            if meta['type']=='line':assert ('возраст' in right)==(s>0)
            elif 'положительна' in right:assert s>0 and v>0
            elif 'отрицательна' in right:assert s<0 and v<0
            else:assert ('минимум' in right)==(s>0)
        if figures.functions:
            assert len(figures.functions)==len(pairs)
            for points,(_,_,meta) in zip(figures.functions,pairs):
                for x,y in points:
                    expected=meta['s']*x+meta['v'] if meta['type']=='line' else meta['s']*(x-meta['h'])**2+meta['v']
                    assert almost(y,expected)
    elif model=='domains':
        for left,right,meta in pairs:
            root=meta.get('min',meta.get('max'))
            assert str(root) in right
    elif model=='lineMatches':
        kind=pairs[0][2]['kind']
        assert len(figures.functions)==(8 if kind=='derivativeGraph' else 4)
        for points,(_,right,meta) in zip(figures.functions,pairs):
            for x,y in points:assert almost(y,meta['k']*x+meta['b'])
            if kind=='slope':assert almost(float(right.replace(',','.')),meta['k'])
            if kind=='sign':assert ('k>0' in right)==(meta['k']>0) and ('b>0' in right)==(meta['b']>0)
        if kind=='derivativeGraph':
            for points,i in zip(figures.functions[4:],options):
                assert all(almost(y,pairs[i][2]['k']) for _,y in points)
    elif model=='parabolaMatches':
        for points,(_,right,meta) in zip(figures.functions,pairs):
            for x,y in points:assert almost(y,meta['a']*x*x+meta['b']*x+meta['c'])
            assert ('a>0' in right)==(meta['a']>0) and ('c>0' in right)==(meta['c']>0)
    elif model=='tangentMatches':
        assert len(figures.tangents)==4
        slopes=[]
        for _,right,meta in pairs:
            k=meta['a']*meta['x']**2-meta['b'] if 'x' in meta else meta['k']
            assert almost(float(right.replace(',','.')),k)
            slopes.append(k)
        assert sorted(figures.tangents)==sorted(slopes) or all(almost(a,b) for a,b in zip(sorted(figures.tangents),sorted(slopes)))
    elif model=='periodMatches':
        sorted_pairs=sorted(pairs,key=lambda p:p[2]['xs'][0]);series=[]
        for _,right,meta in sorted_pairs:
            a,b,c=meta['values'];kind=meta['type'];series.extend((a,b,c))
            assert [a<b<c,a>b>c,a==b==c,a<b and b>c][kind]
            assert ['росла','уменьшалась','не менялось','затем уменьшилась'][kind] in right
        plot_values(figures,series)
    elif model=='births':
        sorted_pairs=sorted(pairs,key=lambda pair:int(re.search(r'\d+',pair[0]).group()));series={'girls':[],'boys':[]}
        for _,right,meta in sorted_pairs:
            g,b=meta['g'],meta['b'];diffs=[x-y for x,y in zip(b,g)];kind=meta['type'];series['girls']+=g;series['boys']+=b
            assert [all(x>0 for x in diffs),all(x<0 for x in diffs),diffs.count(0)==1,diffs.count(0)==0 and sum(x>0 for x in diffs)==1][kind]
        for n,vals in series.items():
            assert [v for _,_,v in sorted((p for p in figures.plots[0] if p[0]==n),key=lambda p:p[1])]==vals
    elif model=='derivativeInterval':
        for _,right,meta in pairs:
            a,b,c=meta['ys'];kind=meta['type']
            assert [min(a,b,c)>0,max(a,b,c)<0,a<b<c,a>b>c][kind]
    elif model=='derivativePoints':
        for _,right,meta in pairs:
            x,a,k,offset=meta['x'],meta['a'],meta['scale'],meta['offset'];v=a*sin(pi*(x-offset)/(2*k));d=a*pi/(2*k)*cos(pi*(x-offset)/(2*k));typ=meta['type']
            assert [v>0 and almost(d,0),almost(v,0) and d<0,v<0 and almost(d,0),almost(v,0) and d>0][typ]
    elif model=='income':
        rows={row[0]:row[1]-row[2] for row in p['data']}
        for left,right,_ in pairs:
            profit=rows[left]
            if 'наибольшая' in right:assert profit==max(rows.values())
            elif 'положительная' in right:assert profit==min(v for v in rows.values() if v>0)
            elif 'убыток' in right:assert profit<0
            else:assert profit==0
    elif model=='axisMatches':
        data=p['data']
        for left,right,meta in pairs:
            value=expr_value(meta['expr'],data);assert almost(value,meta['v'])
            if data['points']:
                assert any(label==left and almost(v,value) for v,label in figures.axes[0])
            else:assert f'[{floor(value)};{floor(value)+1}]' in right
        assert len({floor(meta['v']) for _,_,meta in pairs})==4
    elif model=='inequalityMatches':
        # Сверяем решение, напечатанное справа, как объединение интервалов.
        for left,right,meta in pairs:
            intervals=[]
            for m in re.finditer(r'([\[(])(-?\d+|-\\infty);(-?\d+|\+\\infty)([\])])',right):
                lo=-float('inf') if m[2]=='-\\infty' else int(m[2]);hi=float('inf') if m[3]=='+\\infty' else int(m[3]);intervals.append((lo,hi,m[1]=='[',m[4]==']'))
            assert intervals,(p['id'],right)
            for x in [i/2 for i in range(-40,80)]:
                predicted=any((x>lo or x==lo and lc) and (x<hi or x==hi and rc) for lo,hi,lc,rc in intervals)
                kind=meta['kind']
                if kind=='linear':v=meta['k']*(x-meta['root']); actual=v>0 if meta['greater'] else v<0
                elif kind=='exp':
                    base=1/meta['base'] if meta['small'] else meta['base'];v=base**x;reference=base**meta['root'];actual=v>=reference if meta['ge'] else v<=reference
                elif kind=='log':
                    arg=x-meta['root'];actual=False if arg<=0 else (arg<=meta['threshold'] if not meta['positive'] else arg>=meta['threshold'])
                elif kind=='quadratic':
                    v=(x-meta['u'])*(x-meta['v']);actual=(v<=0 if meta['inside'] else v>=0) if meta['closed'] else (v<0 if meta['inside'] else v>0)
                else:
                    actual=False if x==meta['v'] else ((x-meta['u'])/(x-meta['v'])<0 if meta['inside'] else (x-meta['u'])/(x-meta['v'])>0)
                assert predicted==actual,(p['id'],left,right,x,meta)
    else:raise AssertionError(model)


def check_data(p):
    model=p['args']['model'];values=p['args']['values'];figures=Figures(p['text'])
    if model in {'measures','functions','domains','lineMatches','parabolaMatches','tangentMatches','periodMatches','births','derivativeInterval','derivativePoints','income','axisMatches','inequalityMatches'}:
        return check_match(p,figures)
    if model in {'numericComparisons','bounds','orderLogic','implicationLogic','setsLogic'}:
        vals,rules=values
        if model=='numericComparisons': truth=[vals[a]>vals[b] for a,b in rules]
        elif model=='bounds':truth=[x in ('spread','lower') for x in rules]
        elif model=='orderLogic':
            edges,names=vals;allowed=[order for order in permutations(range(4)) if all(order[a]>order[b] for a,b in edges)];assert allowed
            truth=[all(o[a]>o[b] for o in allowed) for a,b in rules]
        elif model=='implicationLogic':
            def states(mask, rule):
                a,na,b,nb=rule
                return (not bool((mask>>a&1)^na)) or bool((mask>>b&1)^nb)
            allowed=[mask for mask in range(8) if all(states(mask,[a,0,b,0]) for a,b in vals[0])]
            assert allowed;truth=[all(states(mask,rule) for mask in allowed) for rule in rules]
        else:
            n,a,b,lo,hi=vals;possible=[(i,a-i,b-i,n-a-b+i) for i in range(lo,hi+1)];assert all(min(row)>=0 for row in possible)
            truth=[all(row[i]>=k if op=='ge' else row[i]<=k for row in possible) for i,k,op in rules]
        assert p['answer']==''.join(str(i+1) for i,t in enumerate(truth) if t),p
        return
    if model=='readPlot':
        labels,vs,mode,query=values;plot_values(figures,vs)
        if mode in ('maxValue','minValue'):result=(max if mode=='maxValue' else min)(vs[query[0]:query[1]+1])
        elif mode in ('maxIndex','minIndex'):
            extremum=(max if mode=='maxIndex' else min)(vs);assert vs.count(extremum)==1;result=labels[vs.index(extremum)]
        elif mode=='firstValue':result=labels[vs.index(query[0])]
        else:result=vs.count(0)
    elif model=='plotValue':
        labels,vs,i=values;plot_values(figures,vs);result=vs[i]
    elif model=='pressureTime':
        vs,mode,day,hour=values;plot_values(figures,vs);result=vs[day*4+hour] if mode=='value' else (max if mode=='max' else min)(vs[day*4:day*4+4])
    elif model=='plotFirstThreshold':
        xs,vs,t=values;plot_values(figures,vs);result=xs[next(i for i,v in enumerate(vs) if v>=t)]
    elif model=='scoreTable':
        rows,kind,i=values;totals=[sum(row[1:]) for row in rows];result=max(totals) if kind=='sum' else 1+sum(v>totals[i] for v in totals)
    elif model=='medals':
        rows,rank,total=values;row=sorted(rows,key=lambda row:row[1],reverse=True)[rank-1];result=sum(row[1:]) if total else row[2]
    elif model=='trainSchedule':
        dep,times,stops,arrival,shortest=values;result=(times.index(min(times)) if shortest else next(i for i,d in enumerate(dep) if d>=arrival and stops[i]))+1
    elif model=='hammer':
        rows,i=values;scores=[max(row[1:]) for row in rows];result=1+sum(v>scores[i] for v in scores)
    elif model=='diving':
        rows,=values;scores=[sum(sorted(row[2:])[2:5])*row[1] for row in rows];result=scores.index(min(scores))+1
    elif model=='olympiad':
        rows,=values;result=''.join(str(i) for i,a,b in rows if a<75 and (a+b>140 or b>=75))
    elif model=='luggage':
        rows,limits,hand=values;result=''.join(str(i+1) for i,row in enumerate(rows) if (all(a<=b for a,b in zip(row,limits)) if hand else sum(row[:3])<=limits[0] and row[3]<=limits[1]))
    elif model=='cover':
        masks,costs,all_mask,exact,budget=values;from itertools import combinations
        valid=[]
        for count in range(1,len(masks)+1):
            for ids in combinations(range(len(masks)),count):
                union=0
                for i in ids:union|=masks[i]
                if union==all_mask and (exact==0 or len(ids)==exact) and sum(costs[i] for i in ids)<=budget:valid.append(''.join(str(i+1) for i in ids))
        assert set(valid)==set([p['answer'],*p.get('alts',[])]),p['id'];return
    elif model=='trainFilter':
        rows,arrival,maxTime,maxCost=values;ids=[str(i) for i,d,a,c in rows if a>=arrival and a-d<=maxTime and c<=maxCost];assert ids==[p['answer'],*p.get('alts',[])];return
    elif model=='faculties':
        points,requirements=values;result=''.join(str(i+1) for i,row in enumerate(requirements) if all(a>=b for a,b in zip(points,row)))
    elif model=='store':
        rows,limit=values;costs=[p+d if r>=limit else float('inf') for p,d,r in rows];ids=[str(i+1) for i,v in enumerate(costs) if v==min(costs)];assert ids==[p['answer'],*p.get('alts',[])];return
    else:
        solvers={
            'minPrice':lambda prices:min(prices),
            'fine':lambda limit,s,p:p[0 if s-limit<=40 else 1 if s-limit<=60 else 2 if s-limit<=80 else 3],
            'taxRate':lambda v,maxes,rates:next(r for m,r in zip(maxes,rates) if v<=m),
            'dailyFee':lambda cash,fee:cash//fee,
            'tariff':lambda rows,u:min(p+max(0,u-n)*r for p,n,r in rows),
            'rating':lambda rows,weights,den,auto,minimum:(min if minimum else max)(sum(a*b for a,b in zip(row[1:] if auto else row[2:],weights))/den-(0 if auto else row[1]*.01) for row in rows),
            'hotel':lambda rows,d,r,days:days*min(p for x,y,p in rows if x<=d and y>=r),
            'freight':lambda d,m,rows:min(ceil(m/load)*p*d/100 for p,load in rows),
            'credit':lambda rows:min(p*down/100+n*m for p,down,n,m in rows),
            'vacuum':lambda rows,d:min(p for p,x in rows if x<=d),
            'delivery':lambda n,rows:min(n*p+d*(1-off if n*p>t else 1) for p,d,t,off in rows),
            'furniture':lambda rows:max(p*s/100 for p,s in rows),
            'carRent':lambda rows,n,d:min(n*p+d*r*f/100 for _,r,p,f in rows),
            'yarn':lambda m,p,q,c,cap:min(m/50*p,m/50*q+ceil(m/cap)*c),
            'suit':lambda p,u,d:p+p*(1+u/100)+p*(1-d/100),
            'appliances':lambda rows:min(map(sum,rows)),
            'tripCost':lambda n,p,d,r,f:min(n*p,d*r*f/100),
            'threeBags':lambda p,a,b,s:(p+p*a+p*a*b)*(100-s)/100,
        }
        result=solvers[model](*values)
    assert str(result)==p['answer'] if isinstance(result,str) else almost(float(p['answer'].replace(',','.')),result),(p['id'],result,p['answer'])
