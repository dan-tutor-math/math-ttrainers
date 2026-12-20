"""Независимый перебор допустимых ответов №19 и 21 базового ЕГЭ."""

from itertools import permutations, combinations, product
from functools import lru_cache
from math import floor,ceil,isclose,prod
from collections import Counter

DISCRETE_NUMBERS=(19,21)

def digits(n):return tuple(map(int,str(n)))
def number(ds):return int(''.join(map(str,ds)))
def multiples(lo,hi,d=1):return range(ceil(lo/d)*d,hi+1,d)
def unique(ds):return sorted(set(ds))
def digit_sum(n):return sum(digits(n))
def digit_product(n):return prod(digits(n))
def distinct(ds):return len(set(ds))==len(ds)


@lru_cache(maxsize=1)
def sum_product():return [n for n in range(10000,100000) if digit_sum(n)==digit_product(n)]


def check_numbers(p):
    m=p['args']['model'];v=p['args']['values'];mode='any'
    if m=='deleteDigits':
        n,d=v;all_answers=[number(ds) for ds in combinations(digits(n),5) if ds[0]!=0 and number(ds)%d==0]
    elif m=='reverseDigits':
        d,delta=v;all_answers=[n for n in multiples(1000,9999,d) if n%10 and n-number(digits(n)[::-1])==delta]
    elif m=='twoNumbers':
        A,B,k=v;all_answers=[number(ds) for ds in permutations(A) if ds[0] and Counter(digits(number(ds)*k))==Counter(B)]
    elif m=='cardsSum':
        cards,d=v;all_answers=[]
        for ds in permutations(cards):
            value=ds[0]+number(ds[1:3])+number(ds[3:]);
            if value%d==0:all_answers.append(value)
    elif m=='monotoneDigits':
        lo,hi,d,inc=v;all_answers=[n for n in multiples(lo+1,hi-1,d) if all((a<b if inc else a>b) for a,b in zip(digits(n),digits(n)[1:]))]
    elif m=='absentDigit':
        excluded,d=v;all_answers=[n for n in multiples(100,999,d) if excluded not in digits(n)];mode='max'
    elif m=='digitSquares':
        d,mod=v;all_answers=[n for n in multiples(100,999,d) if distinct(digits(n)) and sum(x*x for x in digits(n))%mod==0 and sum(x*x for x in digits(n))%(2*mod)!=0]
    elif m=='twoDigits':
        a,b,length,mod=v;all_answers=[number(ds) for ds in product((a,b),repeat=length) if number(ds)%mod==0]
    elif m=='adjacentDifference':
        length,delta,mod=v;all_answers=[n for n in multiples(10**(length-1),10**length-1,mod) if all(abs(a-b)==delta for a,b in zip(digits(n),digits(n)[1:]))]
    elif m=='digitProduct':
        length,d,lo,hi,interval,maximum=v;all_answers=[n for n in multiples(10**(length-1),10**length-1,d) if (lo<digit_product(n)<hi if interval else digit_product(n)==lo)];mode='max' if maximum else 'any'
    elif m=='sameDigit':
        d,maximize=v;all_answers=[n for n in range(111,1000,111) if n%d==0];mode='max' if maximize else 'min'
    elif m=='maxMultiple':
        d,=v;all_answers=list(multiples(100,999,d));mode='max'
    elif m=='parityDistinct':
        odd,d=v;all_answers=[n for n in multiples(1000,9999,d) if distinct(digits(n)) and all(x%2==int(odd) for x in digits(n))]
    elif m=='powerQuotient':
        d,exp=v;all_answers=[n**exp//d for n in range(1,1000) if n**exp%d==0 and 1000<=n**exp//d<=9999]
    elif m=='equalRemainder':
        a,b=v;all_answers=[n for n in range(100,1000) if n%a==n%b!=0 and digits(n)[0]==sum(digits(n)[1:])]
    elif m=='sumDivisibility':
        lo,hi,d,s=v;all_answers=[n for n in multiples(lo+1,hi-1,d) if digit_sum(n)==s]
    elif m=='sumProduct':
        d,=v;all_answers=[n for n in sum_product() if n%d==0]
    elif m=='sumAfter':
        lo,hi,delta,d=v;all_answers=[n for n in range(lo+1,hi) if digit_sum(n)%d==0 and digit_sum(n+delta)%d==0]
    elif m=='dividesItsDigits':
        lo,hi=v;all_answers=[n for n in range(lo+1,hi) if 0 not in digits(n) and distinct(digits(n)) and all(n%d==0 for d in digits(n))]
    elif m=='givenRemainders':
        a,b,ra,rb=v;all_answers=[n for n in range(100,1000) if n%a==ra and n%b==rb and all(d%2==0 for d in digits(n))]
    else:raise AssertionError(m)
    possible=unique(all_answers);assert possible,p['id'];actual=sorted(map(int,[p['answer'],*p.get('alts',[])]))
    expected=[max(possible)] if mode=='max' else [min(possible)] if mode=='min' else possible
    assert actual==expected,(p['id'],m,v,actual,expected)


@lru_cache(maxsize=1)
def grade_results():
    result={}
    for ds in product(range(2,6),repeat=5):
        for length in range(1,5):
            for cut in combinations(range(1,5),length):
                cuts=(0,)+cut+(5,);v=prod(number(ds[i:j]) for i,j in zip(cuts,cuts[1:]));result.setdefault(v,set()).add(floor(sum(ds)/5+.5))
    return result


def check_puzzles(p):
    m=p['args']['model'];v=p['args']['values']
    if m=='quiz':
        good,bad,q,score=v;possible={x for x in range(q+1) for y in range(1,q+1-x) if good*x-bad*y==score};assert len(possible)==1;result=possible.pop()
    elif m=='roadCircle':
        ab,ac,cd,da=v;total=ac+cd+da;assert 2*max(ac,cd,da)<total and total==2*ab;result=ab-ac
    elif m=='grades':
        target,=v;possible=grade_results()[target];assert len(possible)==1;result=next(iter(possible))
    elif m=='friends':
        n,a,b=v;result=next(x for x in range(1,n) if a*x==b*(n-x))
    elif m=='mystery':
        lo,hi,total=v;possible={(total-b+c)//a for a,b,c in product(range(lo+1,hi),repeat=3) if (total-b+c)%a==0 and total-b+c>0};assert len(possible)==1;result=possible.pop()
    elif m=='lostPages':
        last,=v;next_pages=unique(number(ds) for ds in permutations(digits(last)) if ds[0] and number(ds)>last and number(ds)%2==1);assert len(next_pages)==1;result=(next_pages[0]-last-1)//2
    elif m=='exchangeCoins':
        g1,g2,s1,s2,n=v;poss=[s2*(n-x)-s1*x for x in range(n+1) if g1*x==g2*(n-x)];assert len(poss)==1 and poss[0]>0;result=poss[0]
    elif m=='tennis':
        a,b=v;possible=[2*n-a-b for n in range(b,2*a+2) if 0<=2*n-a-b<=n];assert len(possible)==1;result=possible[0]
    elif m=='rectangleSplit':
        a,b,c,d,i,area=v;vals=[a*c,b*c,b*d,a*d] if area else [2*(a+c),2*(b+c),2*(b+d),2*(a+d)];result=vals[i];assert 'data-rect-split' in p['text']
    elif m=='rowsTable':
        cols,lo,hi=v;S=sum(cols);possible=[n for n in range(1,S+1) if n*lo<=S<=n*hi];assert len(possible)==1;result=possible[0]
    elif m=='tenants':
        n,first,last,left,right=v;overlap=first-last+1;l=last-1;r=n-first;possible=[left+right-o for o in range(overlap,3*overlap+1) if l<=left-o<=3*l and r<=right-o<=3*r];assert len(possible)==1;result=possible[0]
    elif m=='houseFactors':
        total,=v;possible=[a for a in range(2,total) if total%a==0 for b in range(a+1,int((total/a)**.5)+1) if total%(a*b)==0 and b<total//(a*b)];assert len(possible)==1;result=possible[0]
    elif m=='middleAngle':
        k,=v;result=len({360-(k+1)*x for x in range(1,360) if x<360-(k+1)*x<k*x})
    elif m=='cellPairs':
        n,k,bb,mixed,cells=v;counts=Counter(tuple(sorted((cells[i*k+j],cells[y*k+x]))) for i in range(n) for j in range(k) for y,x in [(i+1,j),(i,j+1)] if y<n and x<k);assert counts[1,1]==bb and counts[0,1]==mixed;result=counts[0,0]
    elif m=='floorUnknown':
        f,e,n=v;possible=[a for a in range(1,n+1) if (e-1)*f*a<n<=e*f*a];assert len(possible)==1;result=ceil((n-(e-1)*f*possible[0])/possible[0])
    else:
        solvers={
            'mashaBear':lambda c,k:c*k*k/(k*k+1),
            'chips':lambda k,a,b:(a-b)/(k-1),
            'ribbon':lambda a,b:(a+b)/2,
            'vases':lambda t,a,b:a+b-t,
            'mushrooms':lambda n,a,b:n-b+1,
            'weeds':lambda together,one:1/(1/together-1/one),
            'kvass':lambda a,b,q:a+(q-1)*(b-a),
            'snail':lambda up,down,h:ceil((h-up)/(up-down))+1,
            'bilateral':lambda a,b,d1,d2:(a*d1+b*d2)/2,
            'entrance':lambda f,a,n:ceil(n/(f*a)),
            'wires':lambda n,d:n*d/2,
            'jumps':lambda n:len({2*k-n for k in range(n+1)}),
            'stick':lambda a,b,c:a+b+c-2,
            'globe':lambda p,m:(p+1)*m,
            'floor':lambda a,n:ceil(n/a),
        }
        result=solvers[m](*v)
    assert isclose(float(p['answer'].replace(',','.')),result,rel_tol=1e-10,abs_tol=1e-8),(p['id'],m,v,result,p['answer'])


def check_discrete(p):
    if p['id'].startswith('19.'):check_numbers(p)
    else:check_puzzles(p)
