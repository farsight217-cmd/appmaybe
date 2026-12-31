# Builds site/data.js from NYC and MTA open data in raw/ (see README.md).
import json,math,re,collections,sys
from shapely.geometry import shape,Point,MultiPolygon,LineString
from shapely.ops import transform,unary_union
from shapely.strtree import STRtree
LAT0=40.73;KX=math.cos(math.radians(LAT0))*69.172*5280;KY=68.99*5280
P=lambda lo,la:((float(lo)+73.95)*KX,(float(la)-LAT0)*KY)
tr=lambda g:transform(lambda x,y,z=None:((x+73.95)*KX,(y-LAT0)*KY),g)
inv=lambda x,y:(round((y/KY+LAT0)*1e5),round((x/KX-73.95)*1e5))
J=lambda f:json.load(open('raw/'+f))
def enc(c):  # delta coded ints [lat,lon,...]
    o=[];a=b=0
    for x,y in c:
        la,lo=inv(x,y);o+=[la-a,lo-b];a,b=la,lo
    return o
polys=lambda g:[p for p in (g.geoms if hasattr(g,'geoms') else [g]) if p.geom_type=='Polygon']
# stations
rows=[r for r in json.load(open(sys.argv[1])) if r['borough']!='SI']
C=collections.OrderedDict()
for r in rows: C.setdefault(r['complex_id'],[]).append(r)
def rts(r):
    o=[]
    for x in r['daytime_routes'].split():
        if x=='S': x={'Franklin':'SF','Franklin Shuttle':'SF','Rockaway':'SR','Lexington - Shuttle':'S'}.get(r['line'],'S')
        o.append(x)
    return o
S=[];XY=[]
for cid,rs in C.items():
    la=sum(float(r['gtfs_latitude']) for r in rs)/len(rs);lo=sum(float(r['gtfs_longitude']) for r in rs)/len(rs)
    names=list(dict.fromkeys(r['stop_name'] for r in rs))
    S.append(dict(n=' / '.join(names[:2]),names=names,b=rs[0]['borough'],la=round(la,5),lo=round(lo,5),r=sorted({x for r in rs for x in rts(r)}),o=int(any(r['structure']!='Subway' for r in rs))))
    XY.append(P(lo,la))
N=len(S);print('stations',N)
mi=lambda a,b:math.dist(a,b)/5280
for i,s in enumerate(S):
    d=min(mi(XY[i],XY[j]) for j in range(N) if j!=i); s['z']=round(min(max(d/2,1/6),1/4),4)
    s['d']=int(any(re.search(r'\d',n) for n in s.pop('names')))
# chains
ch=collections.defaultdict(list)
for r in J('chains.json'):
    if not r.get('latitude') or float(r['latitude'])<40: continue
    n=r['dba'].upper();k='SB' if 'STARBUCKS' in n else 'DD' if 'DUNKIN' in n else 'SS'
    ch[k].append(P(r['longitude'],r['latitude']))
print({k:len(v) for k,v in ch.items()})
near=lambda p,L:min(range(len(L)),key=lambda i:math.dist(p,L[i]))
for i,s in enumerate(S): s['sb']=int(min(mi(XY[i],q) for q in ch['SB'])<min(mi(XY[i],q) for q in ch['DD']))
ss=[]
for q in ch['SS']:
    if all(mi(q,t)>.05 for t in ss): ss.append(q)
# museums: hand-picked from the city's (old) list, open to visitors as far as we know
KEEP={'American Folk Art Museum':0,'American Museum of Natural History':'American Museum of Natural History','Asia Society':0,'Bartow-Pell Mansion':0,'Bronx Museum of the Arts (BXMA)':'Bronx Museum of the Arts',"Brooklyn Children's Museum":0,'Brooklyn Museum':0,"Children's Museum of Manhattan":0,'Cloisters':'The Met Cloisters','Coney Island Museum':0,'Cooper-Hewitt, National Design Museum':'Cooper Hewitt','Drawing Center':'The Drawing Center','Dyckman Farmhouse':0,'El Museo del Barrio':0,'Fraunces Tavern Museum':0,'Frick Collection':'The Frick Collection','Hispanic Society of America Museum':'Hispanic Society Museum','Intrepid Sea-Air-Space Museum':'Intrepid Museum','Isamu Noguchi Garden Museum':'Noguchi Museum','Jewish Museum':'The Jewish Museum','King Manor Museum':0,'Lefferts Historic House':0,'Madame Tussauds Wax Museum':'Madame Tussauds',"Merchant's House Museum":0,'Metropolitan Museum of Art (MET)':'The Met','Morgan Library and Museum':'The Morgan Library','Morris-Jumel Mansion':0,'Museum of Arts & Design (MAD)':'Museum of Arts and Design','Museum Of Chinese In America':'Museum of Chinese in America','Museum of Jewish Heritage':0,'Museum of Modern Art (MoMA)':'MoMA','Museum of the City of New York':0,'Museum of the Moving Image':0,'National Museum of the American Indian':0,'National September 11 Memorial & Museum at the World Trade Center':'9/11 Memorial & Museum','Neue Galerie New York':'Neue Galerie','New Museum of Contemporary Art':'New Museum','New York City Fire Museum':0,'New York Hall of Science':0,'New York Historical Society':'New-York Historical','New York Transit Museum':0,'Old Stone House':0,'P.S. 1 Contemporary Art Center':'MoMA PS1','Queens Museum of Art':'Queens Museum','Skyscraper Museum':'The Skyscraper Museum','Solomon R. Guggenheim Museum':'Guggenheim Museum','South Street Seaport Museum':0,'Studio Museum in Harlem':0,'Tenement Museum':0,'The Museum at FIT':0,'Ukrainian Museum':'The Ukrainian Museum','Valentine-Varian House':0,'Van Cortlandt House Museum':0,'Wave Hill':0,'Whitney Museum of American Art':'Whitney Museum','Wyckoff Farmhouse Museum':0}
M=[]
for r in J('mus.json'):
    if r['name'] in KEEP: M.append((KEEP[r['name']] or r['name'],P(*r['the_geom']['coordinates'])))
print('museums',len(M),'missing',set(KEEP)-{r['name'] for r in J('mus.json')})
# parks
bad=re.compile(r'Parkway|Hart Island|Golf|Marsh|Institut|Recreation Center|Preserve|Sanctuary|Boardwalk$',re.I)
pk=[];big=[]
for f in J('parks.geojson')['features']:
    pr=f['properties']
    if not f['geometry']: continue
    g=tr(shape(f['geometry'])).buffer(0);a=float(pr.get('acres') or 0);n=pr.get('signname') or 'Park'
    if g.centroid.x<P(-74.05,40)[0]: continue
    if a>=50 and not (bad.search(n) and n!='Shore Park and Parkway'): big.append([n,g])
    if a>=8: pk.append(g)
    if pr.get('typecategory') in('Neighborhood Park','Community Park','Playground','Jointly Operated Playground','Garden','Flagship Park','Nature Area'): pass
B=collections.OrderedDict()
for n,g in big: B[n]=B[n].union(g) if n in B else g
print('big parks',list(B))
BN=list(B)
near_park=[(f['properties'].get('signname') or 'Park',tr(shape(f['geometry'])).buffer(0)) for f in J('parks.geojson')['features'] if f['geometry'] and f['properties'].get('typecategory') in('Neighborhood Park','Community Park','Playground','Jointly Operated Playground','Garden','Flagship Park','Waterfront Facility')]
SP=[]
for n,g in near_park:
    if g.centroid.x<P(-74.05,40)[0] or g.is_empty: continue
    a=g.area/43560
    if a>20: # several edge points for large parks
        for p in polys(g):
            r=p.exterior;k=max(1,int(r.length//1500))
            for j in range(k):
                q=r.interpolate(j/k,normalized=True);SP.append((n,(q.x,q.y)))
    else:
        q=g.representative_point();SP.append((n,(q.x,q.y)))
print('park points',len(SP))
exec(open(sys.argv[2]).read());SI=[(n.replace(' / Central Park corner',''),P(lo,la)) for n,la,lo in SIGHTS]
for i,s in enumerate(S):
    p=XY[i];s['mu']=near(p,[q for _,q in M]);s['si']=near(p,[q for _,q in SI]);s['pk']=min(range(len(BN)),key=lambda k:B[BN[k]].distance(Point(p)))
# land, coast, lines
bo=[(f['properties']['boroname'],tr(shape(f['geometry'])).buffer(0)) for f in J('boro.geojson')['features']]
bc={'Manhattan':'M','Bronx':'Bx','Brooklyn':'Bk','Queens':'Q','Staten Island':'SI'}
land={}
for n,g in bo: land[bc[n]]=[enc(p.exterior.coords) for p in polys(g.simplify(90)) if p.area>8e5]
u=unary_union([g.buffer(60) for _,g in bo]).buffer(-60).simplify(60)
coast=[]
def inland(lo,la): return (lo>-73.755 and 40.60<la<40.768) or (la>40.885 and -73.909<lo<-73.79)
for p in polys(u):
    if p.area<3e6: continue
    cur=[]
    c=list(p.exterior.coords)
    for a,b in zip(c,c[1:]):
        m=((a[0]+b[0])/2/KX-73.95,(a[1]+b[1])/2/KY+LAT0)
        if inland(*m) or m[0]<-74.06:
            if len(cur)>1: coast.append(enc(cur))
            cur=[]
        else: cur=(cur or [a])+[b]
    if len(cur)>1: coast.append(enc(cur))
lines=[];seen=set()
for f in J('lines.geojson')['features']:
    sv=f['properties']['service']
    if sv in('SIR','Z','5 Peak','W'): continue
    sv={'ST':'S'}.get(sv,sv)
    g=tr(shape(f['geometry'])).simplify(45)
    from shapely.ops import linemerge
    g=linemerge(g) if g.geom_type=='MultiLineString' else g
    lines.append([sv,[enc(l.coords) for l in (g.geoms if hasattr(g,'geoms') else [g])]])
pkd=[enc(p.exterior.coords) for g in pk for p in polys(g.simplify(70)) if p.area>3e5]
pt=lambda L:[[n,*[v/1e5 for v in inv(*q)]] for n,q in L]
D=dict(st=S,mu=pt(M),si=pt(SI),pk=BN,ss=[[v/1e5 for v in inv(*q)] for q in ss],fire=[[r['facilityname'],round(float(r['latitude']),5),round(float(r['longitude']),5)] for r in J('fire.json') if r.get('latitude') and r['borough']!='Staten Island'],parks=pt(SP),land=land,coast=coast,lines=lines,green=pkd)
o='// Generated by build/build.py from NYC Open Data and MTA open data. Do not edit by hand.\nwindow.CITY='+json.dumps(D,separators=(',',':'),ensure_ascii=False)+';\n'
open('docs/data.js','w').write(o);print(len(o),{k:len(json.dumps(v)) for k,v in D.items()})
print([s for s in S if 'Times Sq' in s['n'] or 'Franklin' in s['n']])
