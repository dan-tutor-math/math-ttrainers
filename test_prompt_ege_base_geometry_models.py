"""Независимая математика и проверка геометрических координат собственных заданий."""

from html.parser import HTMLParser
from math import acos, cos, sin, tan, radians, degrees, sqrt, hypot, isclose, floor
from fractions import Fraction

GEOMETRY_NUMBERS=(9,10,11,12,13)


def almost(a,b):
    return isclose(float(a),float(b),rel_tol=1e-8,abs_tol=1e-7)


class Geometry(HTMLParser):
    def __init__(self,text):
        super().__init__();self.figures=[];self.feed(text)

    def handle_starttag(self,tag,attributes):
        a=dict(attributes)
        if 'data-geo-scale' in a:
            self.scale=float(a['data-geo-scale']);self.cx,self.cy=map(float,a['data-geo-center'].split(','));_,_,self.w,self.h=map(float,a['viewbox'].split());self.figures.append({'points':{},'circles':[],'shapes':[]})
        if 'data-gpoint' in a:
            p=tuple(map(float,a['data-xy'].split(',')));name=a['data-gpoint'];self.figures[-1]['points'][name]=p
            x,y=self.project(p)
            assert almost(x,float(a['cx'])) and almost(y,float(a['cy'])),a
            if 'data-xyz' in a:
                x,y,z=map(float,a['data-xyz'].split(','));assert almost(p[0],x+.55*y) and almost(p[1],z+.32*y)
        if 'data-circle' in a:
            center=tuple(map(float,a['data-center'].split(',')));r=float(a['data-radius']);x,y=self.project(center)
            assert almost(x,float(a['cx'])) and almost(y,float(a['cy'])) and almost(float(a['r']),r*self.scale)
            self.figures[-1]['circles'].append((center,r))
        if 'data-shape' in a:
            vertices=[tuple(map(float,v.split(','))) for v in a['data-vertices'].split()];pixels=[tuple(map(float,v.split(','))) for v in a['points'].split()];assert len(vertices)==len(pixels)
            for point,pixel in zip(vertices,pixels):assert all(almost(x,y) for x,y in zip(self.project(point),pixel))
            self.figures[-1]['shapes'].append(vertices)

    def project(self,p):return self.w/2+(p[0]-self.cx)*self.scale,self.h/2-(p[1]-self.cy)*self.scale


def polygon_area(pts):
    return abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(pts,pts[1:]+pts[:1])))/2

def length(a,b):return hypot(a[0]-b[0],a[1]-b[1])

def angle(a,b,c):
    u=(a[0]-b[0],a[1]-b[1]);v=(c[0]-b[0],c[1]-b[1]);return degrees(acos(max(-1,min(1,sum(x*y for x,y in zip(u,v))/(hypot(*u)*hypot(*v))))))

def polyhedron_counts(solid):
    edges={tuple(sorted((a,b))) for face in solid['faces'] for a,b in zip(face,face[1:]+face[:1])};v=len(solid['vertices']);e=len(edges);f=len(solid['faces']);assert v-e+f==2
    for i in range(v):assert sum(i in edge for edge in edges)==3
    return v,e,f


def check_geometry(p):
    model=p['args']['model'];v=p['args']['values'];fig=Geometry(p['text']);assert fig.figures or model=='paving',p['id'];points=fig.figures[0]['points'] if fig.figures else {}
    if model=='polyCut':
        solid,idx,t,ask,side=v;counts=polyhedron_counts(solid);result=(4,6,4)[['vertices','edges','faces'].index(ask)] if side=='small' else tuple(a+b for a,b in zip(counts,(2,3,1)))[['vertices','edges','faces'].index(ask)];assert len(fig.figures[0]['shapes'])==1
    elif model=='truncated':
        solid,selected,ask=v;counts=polyhedron_counts(solid);expected=tuple(a+len(selected)*b for a,b in zip(counts,(2,3,1)));result=expected[['vertices','edges','faces'].index(ask)];assert len(points)==expected[0]
    elif model=='glued':
        n,ask=v;result=2*n+1 if ask=='faces' else 4*n;assert len(points)==2*n+1
    elif model in ('gridArea','lakeArea'):
        pts,=v;assert fig.figures[0]['shapes']==[list(map(tuple,pts))];result=polygon_area(pts);result=floor(result+0.5) if model=='lakeArea' else result
    elif model=='regularAngle':
        n,a,b,c=v;assert len(points)==n;names=[chr(65+i) for i in range(n)];result=angle(points[names[a]],points[names[b]],points[names[c]])
    elif model=='cyclicQuad':
        a,b,subtract=v;assert almost(angle(points['A'],points['B'],points['D']),a);assert almost(angle(points['C'],points['A'],points['D']),b);result=a if subtract else angle(points['A'],points['B'],points['C'])
    elif model=='paraDiagonalAngle':
        assert almost(angle(points['A'],points['C'],points['D']),v[0]);result=min(angle(points['A'],points['O'],points['B']),180-angle(points['A'],points['O'],points['B']))
    elif model=='tangentCircle':
        assert almost(angle(points['A'],points['C'],points['B']),v[0]);assert almost(angle(points['C'],points['A'],points['O']),90);result=angle(points['A'],points['O'],points['B'])
    elif model=='twoDiameters':
        assert almost(angle(points['A'],points['O'],points['D']),v[0]);result=angle(points['A'],points['C'],points['B'])
    elif model=='oppositeDiameter':
        assert almost(angle(points['D'],points['B'],points['A']),v[0]);result=angle(points['D'],points['C'],points['B'])
    elif model=='rightProjection':
        a,b,c,kind=v;assert almost(angle(points['A'],points['C'],points['B']),90);assert almost(angle(points['A'],points['H'],points['C']),90);result=length(points['C'],points['H']) if kind=='trigHeight' else length(points['B'],points['H'])
    elif model=='bisectorAngle':
        b,alc=v;assert almost(angle(points['A'],points['L'],points['C']),alc);assert almost(angle(points['A'],points['B'],points['C']),b);assert almost(angle(points['B'],points['A'],points['L']),angle(points['L'],points['A'],points['C']));result=angle(points['A'],points['C'],points['B'])
    elif model=='kiteAngle':
        b,d=v;assert almost(angle(points['A'],points['B'],points['C']),b);assert almost(angle(points['A'],points['D'],points['C']),d);result=angle(points['B'],points['A'],points['D'])
    elif model=='trapAngle':
        a,b=v;assert almost(angle(points['B'],points['D'],points['A']),a);assert almost(angle(points['B'],points['D'],points['C']),b);result=angle(points['A'],points['B'],points['D'])
    elif model=='paraMid':
        assert almost(length(points['B'],points['D']),v[0]);result=length(points['B'],points['K'])
    elif model=='paraBisector':
        a,b=v;assert almost(length(points['A'],points['B']),a);assert almost(length(points['A'],points['D']),b);assert almost(angle(points['B'],points['A'],points['K']),angle(points['K'],points['A'],points['D']));result=length(points['K'],points['C'])
    elif model=='cosineExterior':
        a,b,k=v;assert almost(angle(points['A'],points['C'],points['B']),60);result=length(points['A'],points['B'])
    elif model=='sineExterior':
        bc,s=v;assert almost(length(points['B'],points['C']),bc);assert almost(sin(radians(angle(points['B'],points['A'],points['C']))),s);result=length(points['A'],points['B'])
    else:
        answers={
            'scaleDistance':lambda s,d:s*d,
            'ringArea':lambda a,b,S:S*(b*b/(a*a)-1),
            'pylonLength':lambda d,h,l:hypot(d,h-l),
            'pylonHeight':lambda d,c,l:l+sqrt(c*c-d*d),
            'tiling':lambda a,b,u,v:a*b/(u*v),
            'fence':lambda a,b,k,g:2*(a+b)+a if k=='square' else 2*(a+b)-g if k=='gate' else 2*a+b,
            'pipeArea':lambda h,c:h*100*c,
            'apartment':lambda widths,depth,i,total:(total-sum(w for j,w in enumerate(widths) if i!=j))*depth,
            'roof':lambda w,h,d:2*d*hypot(w/2,h),
            'roomDifference':lambda a,b,c:abs(a*b-c),
            'stairs':lambda n,d,h,w:n*(d+h)*w,
            'paving':lambda t1,t2,d:t1*t2*d/(t2-t1),
            'screen':lambda diag,side:sqrt(diag**2-side**2),
            'areaDifference':lambda a,b,c,d:a*b-c*d,
            'wheel':lambda n,unknown:n if unknown else 360/n,
            'pond':lambda a,b,S:a*b-S/2,
            'lever':lambda a,b,d:b*d/a,
            'halfHeight':lambda h:h/2,
            'averageHeight':lambda a,b:(a+b)/2,
            'shadowHeight':lambda d,h,s:h*(d+s)/s,
            'shadowDistance':lambda H,h,s:s*H/h-s,
            'composed':lambda a,b,d,h,k,surface:2*(a*d+a*k+d*k+b*d+b*h)-2*0 if surface else a*d*k+b*d*h,
            'openCube':lambda a:5*a*a,
            'displacement':lambda A,h:A*h,
            'aquarium':lambda a,b,c:a*b*c/1000,
            'liquidCone':lambda p,q,v,k:v*(p/q)**3 if k=='liquid' else v/(p/q)**3-v if k=='add' else v/(p/q)**3,
            'volumeRatio':lambda r,h,round:r*r/h if round else h/(r*r),
            'waterLevel':lambda h,k:h/(k*k),
            'cylinderLitres':lambda A,h:A*h/1000,
            'pyramidCopy':lambda a,h,b:b*h/a,
            'coneColor':lambda r:r,
            'inscribedArc':lambda k,n:180*k/n,
            'clockAngle':lambda h,m:min(abs((h%12)*30+m/2-m*6),360-abs((h%12)*30+m/2-m*6)),
            'adjacentBisect':lambda a,half:a if half else 180-2*a,
            'circleDiameter':lambda R:2*R,
            'arcLength':lambda theta,s:s*(360-theta)/theta,
            'diameterTrig':lambda R,a,k:a/(2*R),
            'diameterRadius':lambda a,b:hypot(a,b)/2,
            'crossChords':lambda a,b:(a+b)/2,
            'diameterChord':lambda R,a:sqrt(4*R*R-a*a),
            'paraHeight':lambda a,b,h:a*h/b,
            'rhombus60':lambda a,k:4*a if k=='perimeterAngle' else a,
            'rhombusDiag':lambda s,ac:2*sqrt(s*s-(ac/2)**2),
            'rhombusPerim':lambda ac,bd:4*hypot(ac/2,bd/2),
            'rectFromDiag':lambda a,c,k:a*sqrt(c*c-a*a) if k=='area' else sqrt(c*c-a*a),
            'parallelAngles':lambda a,b:180-a-b,
            'rectDiag':lambda a,S:hypot(a,S/a),
            'rectPoint':lambda a,b:hypot(a,b-a),
            'rectTanArea':lambda known,a,b,k:a*b,
            'rectSin':lambda S,b:b/hypot(b,S/b),
            'rectTan':lambda a,b:b/a,
            'rightHeight':lambda a,b:a*b/hypot(a,b),
            'rightMidHyp':lambda a,h:hypot(a,2*h),
            'rightHypArea':lambda a,S:hypot(a,2*S/a),
            'angleRight':lambda x,k:2*x if k=='hyp' else x/2,
            'rightArea':lambda a,c:a*sqrt(c*c-a*a)/2,
            'rightAreaTrig':lambda c,s,k:c*c*s*sqrt(1-s*s)/2,
            'rightMid':lambda a,b,c,k:min(a,b)/2 if k=='midMin' else c/2,
            'trapHeight':lambda a,b,l:sqrt(l*l-((a-b)/2)**2),
            'trapDiag':lambda a,b,l:sqrt(l*l+a*b),
            'trapTan':lambda a,b,h:2*h/(a-b),
            'isoMid':lambda s,h:sqrt(s*s-h*h),
            'isoKP':lambda a,h:hypot(a/2,h)/2,
            'isoTrig':lambda a,h,s,k:a/s if k=='cos' else h/s,
            'isoAreaSin':lambda s,x:s*s*x*sqrt(1-x*x),
            'isoAreaTan':lambda x,h,k:x*h,
            'isoSideMid':lambda x,h:hypot(x,h),
            'iso120':lambda h,k:2*h if k in ('side','sideExt') else h,
            'isoSideArea':lambda x,h,k:hypot(x,h),
            'isoSideTanMedian':lambda x,h:hypot(x,h),
            'rhombus30':lambda a,k:a*a/2,
            'rhombusArea':lambda a,d:d*sqrt(a*a-(d/2)**2),
            'rhombusTrig':lambda x,y,s,k:x/s if k=='sinB' else y/s,
            'rhombusSideArea':lambda d,S:hypot(d/2,S/d),
            'rhombusTan':lambda x,y,k:y/x,
            'trapAreaAngle':lambda a,b,s:(a+b)*s/4,
            'trapTriangleArea':lambda a,b,S:S*b/(a+b),
            'trapMid':lambda h,c:c+sqrt(c*c-h*h)/2,
            'trapSide':lambda a,b:abs(a-b),
            'medianProjection':lambda a:3*a/4,
            'isoSideMedian':lambda a,h:hypot(a/2,h),
            'rightTan':lambda a,b:a/b,
            'rightTrig':lambda a,c,k:sqrt(c*c-a*a)/c,
            'isoMedian':lambda s,c:sqrt(s*s-(c/2)**2),
            'triangleAreaRatio':lambda a,b:a*b,
            'isoArea':lambda s,c:c/2*sqrt(s*s-(c/2)**2),
            'medianArea':lambda k,S:2*k*S,
            'rightAreaTan':lambda b,t:b*b*t/2,
            'rightHypTan':lambda b,t:hypot(b,b/t),
            'rightLegTrig':lambda c,v,k:c*sqrt(1-v*v),
            'isoSideTan':lambda x,h:hypot(x,h),
            'rightTanArea':lambda b,S:2*S/(b*b),
            'isoscelesAngle':lambda b:180-2*b,
            'solidRatio':lambda p,k,m:max(p[0]**(1 if m=='surface' else 2)*p[1],p[2]**(1 if m=='surface' else 2)*p[3])/min(p[0]**(1 if m=='surface' else 2)*p[1],p[2]**(1 if m=='surface' else 2)*p[3]),
            'pyramidLateral':lambda n,a,e:n*a*sqrt(e*e-(a/2)**2)/2,
            'boxSurfaceV':lambda a,b,V:2*(a*b+(a+b)*V/(a*b)),
            'cylinderSection':lambda d,R,h:2*h*sqrt(R*R-d*d),
            'sphereRatio':lambda a,b,k:(b/a)**k,
            'coneVolume':lambda r,h,V,height:3*V/r**2 if height else sqrt(3*V/h),
            'coneCut':lambda p,q,V,k:V*(q/p)**3 if k=='whole' else V*(p/q)**3,
            'pyramidVolume':lambda k,a,b,h:h if k=='rectHeight' else a*a*h/3 if k=='squareEdge' else a*a*b/4 if k in ('triangleEdge','triangleHeight') else a*b*h/6,
            'cubePyramid':lambda a:a**3/24,
            'prismVolume':lambda k,a,b,h:3*a*a*h/4 if k=='equilateral' else a*b*h/2,
            'boxVolumeDiag':lambda a,b,d2:a*b*sqrt(d2-a*a),
            'sphereMass':lambda a,b,m:m*(b/a)**3,
        }
        result=answers[model](*v)
    expected=Fraction(p['answer'].replace(',','.'))
    assert almost(result,expected),(p['id'],model,v,result,p['answer'])
    # Проверяем знак/метрику исходных плоских фигур также по реально
    # отпечатанным вершинам, а не только по параметрам генератора.
    if set('ABC')<=points.keys() and model in {'rightArea','rightHeight','rightMidHyp','rightHypArea','rightAreaTrig','rightAreaTan','rightProjection','rightHypTan','rightLegTrig','rightTan','rightTanArea','rightTrig','angleRight'}:
        assert almost(angle(points['A'],points['C'],points['B']),90),p['id']
    if model in {'rightArea','rightAreaTrig','rightAreaTan','isoArea','isoAreaSin','isoAreaTan'}:
        assert almost(polygon_area([points[x] for x in 'ABC']),expected),p['id']
    if model in {'rhombusArea','rhombus30'}:
        assert almost(polygon_area([points[x] for x in 'ABCD']),expected),p['id']
    if model=='circleDiameter':assert almost(length(points['A'],points['B']),expected)
    if model=='inscribedArc':assert almost(angle(points['A'],points['C'],points['B']),expected)
