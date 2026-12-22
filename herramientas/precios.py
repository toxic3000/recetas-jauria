"""Arma precios.json, el catálogo de precios promedio de Recetaro.

Fuentes, todas públicas y de consulta libre:
  México          INEGI, precios promedio del INPC (precio al público, por ciudad y marca)
  Estados Unidos  BLS, Average Price Data
  Ecuador, Nicaragua Programa Mundial de Alimentos (WFP), por medio de HDX
Si una fuente falla, se queda lo que ya había de ese país. Solo biblioteca estándar.
"""
import csv,collections,datetime,http.cookiejar,io,json,os,re,statistics as st,sys,time,urllib.parse,urllib.request
AQUI=os.path.dirname(os.path.abspath(__file__));SALE=os.path.join(AQUI,'..','precios.json')
UA={'User-Agent':'Recetaro/2.0 (catalogo de precios)'}

# nombres como se escriben en una receta | genérico INEGI | sí dice | no dice | unidad
MX='''arroz|001||INTEGRAL|kg
harina,harina trigo|005|DE TRIGO|P/HOT|kg
harina hotcakes|005|P/HOT||kg
maíz palomero|006|PALOMERO||kg
maíz pozolero,maíz cacahuazintle|006|POZOLERO||kg
masa,masa maíz,masa nixtamal|007|^MASA|HARINA|kg
harina maíz,masa harina|007|HARINA|FECULA|kg
maicena,fécula maíz|007|FECULA||kg
bolillo|008|BOLILLO||pieza
telera|008|TELERA||pieza
pan caja,pan blanco,pan molde|009|BLANCO|P/HOT|kg
pan integral|009|INTEGRAL||kg
pasta,espagueti,fideo,codito,macarrón|011|||kg
tortilla,tortilla maíz|014|||kg
tortilla harina|015|||kg
tostada|016|||kg
galleta,galleta maría|004|DULCES||kg
galleta salada|004|SALADAS||kg
carne cerdo,cerdo,carne puerco,puerco|017|PIERNA|C/HUESO|kg
lomo cerdo|017|LOMO|ESPINAZO|kg
pierna cerdo|017|PIERNA||kg
espinazo,espinazo cerdo|017|ESPINAZO||kg
chuleta,chuleta cerdo|017|CHULETA||kg
costilla cerdo,costilla|017|COSTILLA||kg
carne res,res,bistec,bistec res|018|BISTEC||kg
carne molida,carne molida res,molida res|018|MOLIDA||kg
retazo,chambarete,carne caldo,retazo hueso|018|RETAZO|CHAMBARETE||kg
costilla res|018|COSTILLA||kg
milanesa,milanesa res|018|MILANESA||kg
filete res,arrachera|018|CORTES ESP||kg
pollo,pollo entero|022|ENTERO||kg
pechuga,pechuga pollo|022|PECHUGA||kg
muslo,pierna pollo,muslo pollo,pierna|022|PIERNA|MUSLO||kg
hígado,hígado res|025|HIGADO||kg
menudo,panza,pancita|025|MENUDO||kg
lengua,lengua res|025|LENGUA||kg
chorizo|020|DE CERDO||kg
longaniza|020|LONGANIZA||kg
jamón|021|||kg
salchicha|023|||kg
tocino|024|||kg
cecina|019|CECINA||kg
chuleta ahumada|019|CHULETA||kg
camarón|027|CAMARON|SECO|kg
pulpo|027|PULPO||kg
camarón seco|029|CAMARON SECO||kg
pescado,filete pescado,mojarra|028|MOJARRA||kg
huachinango|028|HUACHINANGO||kg
salmón|028|SALMON||kg
atún,atún lata,lata atún|026|ATUN||kg
sardina,sardina lata|026|SARDINA||kg
leche,leche entera|034||SABORIZADA|l
leche evaporada|033|EVAPORADA||kg
leche condensada|033|CONDENSADA||kg
leche polvo|032|||kg
leche almendra,leche soya,leche coco|035|||l
crema,crema ácida|030|CREMA||kg
yogur,yogurt,yogur natural|041|BATIDO||kg
queso,queso fresco|037|FRESCO||kg
queso panela|037|PANELA||kg
queso oaxaca,quesillo,queso hebra|039|OAXACA||kg
queso asadero|039|ASADERO||kg
queso manchego|038|MANCHEGO||kg
queso chihuahua,queso gouda,queso menonita|038|CHIHUAHUA||kg
queso amarillo,queso americano|036|||kg
queso crema|040|PHILADELPHIA|CREMA||kg
queso cotija,queso añejo|040|AÑEJO|COTIJA||kg
queso parmesano|040|PARMESANO||kg
mantequilla|044|||kg
huevo|031|||kg
aceite,aceite vegetal,aceite maíz,aceite canola,aceite girasol|042|ACEITE|OLIVA|l
aceite oliva|042|OLIVA||l
manteca,manteca cerdo|043|||kg
aguacate|045|||kg
durazno|046|||kg
guayaba|047|||kg
limón|048|||kg
manzana|049|||kg
melón|050|||kg
naranja|051|||kg
papaya|052|||kg
pera|053|||kg
piña|054|||kg
plátano|055|TABASCO||kg
sandía|056|||kg
uva|057|||kg
mango|059|MANGO||kg
jícama|059|JICAMA||kg
toronja|059|TORONJA||kg
mandarina|059|MANDARINA||kg
fresa|059|FRESA||kg
plátano macho|080|MACHO||kg
calabacita,calabaza|060|||kg
cebolla,cebolla blanca|061|BLANCA||kg
cebolla morada|061|MORADA||kg
chayote|062|||kg
chile poblano,poblano|063|||kg
chile serrano|065|||kg
chile jalapeño|081|JALAPE||kg
chile habanero|081|HABANERO||kg
pimiento,pimiento morrón,pimiento rojo,pimiento verde,chile morrón|081|PIMIENTO||kg
chile guajillo|064|GUAJILLO||kg
chile ancho|064|ANCHO||kg
chile árbol|064|ARBOL||kg
chile pasilla|064|PASILLA||kg
chile morita,chile chipotle seco|064|MORITA||kg
chile mulato|064|MULATO||kg
chile chipotle,chipotle,chipotle lata,chipotle adobado|066|CHIPOTLE||kg
chile jalapeño lata,rajas,chile vinagre|066|JALAPE||kg
ejote|067|||kg
frijol,frijol pinto|068|PINTO||kg
frijol negro|068|NEGRO||kg
frijol peruano,frijol bayo|068|PERUANO|BAYO||kg
frijol refrito|069|REFRITO||kg
jitomate,jitomate saladet,tomate,tomate rojo|070|||kg
lechuga|071|LECHUGA||pieza
col,repollo|071|^COL |COL BLANCA||pieza
nopal|072|||kg
papa,papa blanca|073|^PAPA||kg
betabel|073|BETABEL||kg
rábano|073|RABANO||kg
camote|073|CAMOTE||kg
pepino|075|||kg
tomate verde,tomatillo,miltomate|076|||kg
zanahoria|078|||kg
lenteja|079|LENTEJA||kg
garbanzo|079|GARBANZO||kg
haba|079|HABA||kg
ajo|080|AJO||kg
brócoli|080|BROCOLI||kg
coliflor|080|COLIFLOR||kg
elote|080|ELOTE||kg
espinaca|080|ESPINACA||kg
apio|080|APIO||kg
cilantro|087|CILANTRO||manojo
perejil|087|PEREJIL||manojo
epazote|087|EPAZOTE||manojo
elote lata,elote desgranado,grano elote|077|ELOTE||kg
chícharo,chícharo lata|077|CHICHARO||kg
champiñón,champiñón lata|077|CHAMPI||kg
azúcar,azúcar morena|082|ESTANDAR||kg
azúcar blanca,azúcar refinada,azúcar glass|082|REFINADA||kg
sal,sal grano|088|SAL ||kg
caldo pollo polvo,consomé pollo,consomé polvo,cubo caldo pollo|088|KNORR|POLLO||kg
mayonesa|091|MAYONESA||kg
mostaza|091|MOSTAZA||kg
mole,mole pasta|092|MOLE||kg
puré tomate,puré jitomate,salsa tomate|093|PURE||kg
canela|094|CANELA||kg
comino|094|COMINO||kg
pimienta|094|PIMIENTA||kg
vinagre|094|VINAGRE||l
salsa soya,salsa inglesa|094|SOYA|INGLESA||l
chocolate,chocolate mesa,tablilla chocolate|084|ABUELITA|IBARRA||kg
cocoa,cacao polvo|083|COCOA||kg
miel,miel abeja|085|MIEL DE ABEJA|DE ABEJA|CARLOTA||kg
mermelada|085|MERMELADA||kg
cajeta|085|CAJETA||kg
nuez|058|NUE||kg
cacahuate|058|CACAHUATE||kg
ajonjolí|058|AJONJOLI||kg
almendra|058|ALMENDRA||kg
pasa,uva pasa|058|PASA||kg
café,café molido|097|||kg
café soluble|096|||kg
jugo naranja|095|NARANJA||l
gelatina,gelatina polvo|089|||kg'''

US='''arroz|701312|lb
harina,harina trigo|701111|lb
pasta,espagueti,fideo,codito,macarrón|701322|lb
pan caja,pan blanco,pan molde|702111|lb
carne molida,carne molida res,molida res|703112|lb
carne res,res,bistec,bistec res|FC3101|lb
tocino|704111|lb
chuleta,chuleta cerdo|FD3101|lb
carne cerdo,cerdo,pierna cerdo|FD4101|lb
pollo,pollo entero|706111|lb
pechuga,pechuga pollo|FF1101|lb
muslo,pierna pollo,muslo pollo,pierna|706212|lb
huevo|708111|docena
leche,leche entera|709112|gal
queso,queso cheddar|710212|lb
queso amarillo,queso americano|710211|lb
mantequilla|FS1101|lb
plátano|711211|lb
naranja|711311|lb
limón|711412|lb
toronja|711411|lb
fresa|711415|dozoz
papa,papa blanca|712112|lb
lechuga|FL2101|lb
jitomate,tomate,tomate rojo|712311|lb
pimiento,pimiento morrón,pimiento rojo,pimiento verde|712406|lb
brócoli|712407|lb
frijol,frijol pinto|714233|lb
azúcar,azúcar morena|715211|lb
café,café molido|717311|lb'''

WFP={'ec':('ecu','111bd135-8f22-4f0e-9917-3f0d040a1c82','cfea5b70-e50b-44e2-9728-de735af134a8','USD'),
     'ni':('nic','b89df9fc-3522-4950-80d0-e384059c2376','9fa93b8c-3b50-4db5-a67b-97c079eb3269','')}
WN={'Rice':'arroz','Rice (milled 80-20)':'arroz','Rice (long grain)':'arroz','Bread':'pan caja,pan blanco','Potatoes':'papa','Noodles (short)':'pasta,fideo,espagueti','Wheat flour':'harina,harina trigo',
'Tortilla (maize)':'tortilla,tortilla maíz','Eggs':'huevo','Fish (fresh)':'pescado,filete pescado','Fish (tuna, canned)':'atún,lata atún','Meat (beef)':'carne res,res,bistec','Meat (beef, without bones)':'carne res,res,bistec','Meat (beef, with bones)':'retazo,costilla res','Meat (beef, chops with bones)':'carne res,res,bistec',
'Meat (chicken)':'pollo,pollo entero,pechuga','Meat (chicken, whole)':'pollo,pollo entero','Meat (pork)':'carne cerdo,cerdo','Cheese (local)':'queso,queso fresco','Cheese (dry)':'queso','Milk':'leche,leche entera','Milk (non-pasteurized)':'leche,leche entera','Salt':'sal','Sugar':'azúcar',
'Oil (vegetable)':'aceite,aceite vegetal','Cooking fat':'manteca','Beans (dry)':'frijol','Beans (red)':'frijol,frijol rojo','Lentils':'lenteja','Peanut':'cacahuate','Peas':'chícharo','Avocados':'aguacate','Bananas':'plátano','Lemons':'limón','Onions (red)':'cebolla morada','Onions (white)':'cebolla,cebolla blanca',
'Oranges':'naranja','Plantains':'plátano macho','Tomatoes (local)':'jitomate,tomate','Tomatoes':'jitomate,tomate','Cassava':'yuca','Cabbage':'col,repollo','Peppers (sweet)':'pimiento,pimiento morrón','Squashes':'calabacita,calabaza'}

def pide(u,datos=None,op=None,seg=60,**h):
    q=urllib.request.Request(u,json.dumps(datos).encode() if datos is not None else None,{**UA,**h})
    return (op.open if op else urllib.request.urlopen)(q,timeout=seg).read()
r2=lambda x:round(x,2) if x<100 else round(x,1)
MES='enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split()

def mexico():
    B='https://www.inegi.org.mx/app/preciospromedio/';S=B+'Servicios/ArbolAjaxInteraccion.asmx/'
    op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    J={'Content-Type':'application/json; charset=utf-8'};llama=lambda m,d:json.loads(pide(S+m,d,op,40,**J))['d']
    pide(B+'?bs=18A',op=op)
    per=re.search(r'\d{4}/\d\d_(\d{6})',llama('ObtienePeriodo',{'cab':'18A'}))[1]
    ciu=[(a,b.strip()) for a,b in re.findall(r"id='SerieChBox-(01_\d+)'.*?id=\"PT_\d+\">([^<]*)<",llama('CargaInicial',{'idtema':'0','cab':'18A'}),re.S)]
    g=['%03d'%i for i in range(1,99)];filas=[]
    for k in range(0,len(ciu),8):
        e=','+','.join(a for a,_ in ciu[k:k+8])+','
        llama('ObtieneCountReg',{'obsolet_series':','+','.join(g[:49]),'series2':','+','.join(g[49:]),'pi':per,'pf':per,'entidades':e,'countreg':1,'cab':'18A'})
        x=pide(B+'Exportacion.aspx?'+urllib.parse.urlencode(dict(series='',tipo='CSV',pi=per,pf=per,ent=e,bs='18A')),op=op)
        filas+=[l for l in csv.reader(io.StringIO(x.decode('latin1'))) if len(l)>15 and l[0].isdigit()];time.sleep(1)
    if len(filas)<15000:raise SystemError(f'INEGI: solo {len(filas)} renglones')
    ids=[a[3:] for a,_ in ciu];porg=collections.defaultdict(list)
    for l in filas:
        try:p=float(l[13])/float(l[14] or 1)
        except ValueError:continue
        u={'KG':'kg','LT':'l','PZA':'pieza','MANOJO':'manojo','MAZO':'manojo'}.get(l[15].strip())
        if p>0 and u:porg[l[9]].append((l[3],re.sub(r'\s+',' ',l[12]).strip(),p,u))
    items=[]
    for ln in MX.split('\n'):
        v=ln.split('|');nom,gen,u=v[0],v[1],v[-1];no=v[-2];si='|'.join(x for x in v[2:-2] if x)
        l=[x for x in porg[gen] if x[3]==u and re.search(si,x[1]) and not(no and re.search(no,x[1]))]
        if len(l)<4:print('sin datos:',nom,len(l),file=sys.stderr);continue
        med=st.median(x[2] for x in l);l=[x for x in l if med/4<x[2]<med*4];med=st.median(x[2] for x in l)
        por=[[x[2] for x in l if x[0]==c] for c in ids]
        o={'k':nom,'u':u,'p':r2(med),'c':[r2(st.median(z)) if z else 0 for z in por]}
        # marcas: lo primero antes de lo que describe el producto; MP es la marca propia de cada tienda
        mar=collections.defaultdict(list)
        if gen in MARCAS:
            for _,t,p,_ in l:
                m=re.match(MARCAS[gen],t)
                if m and m[1].strip(' ,'):mar[m[1].strip(' ,')].append(p)
        z=sorted(((m,r2(st.median(p))) for m,p in mar.items() if len(p)>=5),key=lambda x:x[1])
        if len(z)>1:o['m']=[[('Marca de la tienda' if m=='MP' else m.title().replace('´S',"'s").replace('´',"'")),p] for m,p in z[:6]]
        items.append(o)
    return dict(mon='MXN',f=per[:4]+'-'+per[4:],fuente='INEGI',liga='https://www.inegi.org.mx/app/preciospromedio/',ciu=[b.rstrip('.') for _,b in ciu],de=items,n=len(filas))
_c=lambda x:r'^(.+?) (?:'+x+r')\b'
MARCAS={'001':_c('BLANCO|INTEGRAL|PRECOCIDO|SUPER'),'005':r'^(.+?),? (?:DE TRIGO|P/HOT)','007':_c('HARINA|FECULA'),'009':_c('BLANCO|INTEGRAL'),'011':_c('ESPAGUETI|CODITOS|FIDEOS|O/PASTAS|MACARRON|PASTA|LETRAS|ESTRELLAS'),'020':_c('DE'),'021':_c('DE'),'023':_c('DE'),'024':_c('DE'),'026':_c('ATUN|SARDINA'),
'030':_c('CREMA'),'033':_c('EVAPORADA|CONDENSADA'),'034':_c('PASTEURIZADA|ULTRAPASTEURIZADA|RECONSTITUIDA'),'037':_c('FRESCO|PANELA'),'038':_c('MANCHEGO|CHIHUAHUA'),'039':_c('OAXACA|ASADERO'),'042':_c('ACEITE'),'044':_c('S/SAL|C/SAL'),'069':_c('REFRITOS|ENTEROS'),'082':_c('ESTANDAR|REFINADA'),'091':_c('MAYONESA|MOSTAZA'),'093':_c('PURE'),'097':_c('REGULAR')}

def estados_unidos():
    f=[x.split('|') for x in US.split('\n')];ids=sorted({x[1] for x in f});v={};a=datetime.date.today().year
    for i in range(0,len(ids),25):
        d=json.loads(pide('https://api.bls.gov/publicAPI/v2/timeseries/data/',{'seriesid':['APU0000'+x for x in ids[i:i+25]],'startyear':str(a-1),'endyear':str(a)},**{'Content-Type':'application/json'}))
        for s in d['Results']['series']:
            b=[z for z in s['data'] if re.match(r'^[\d.]+$',z['value'])]
            if b:v[s['seriesID'][7:]]=(float(b[0]['value']),f"{b[0]['year']}-{b[0]['period'][1:]}")
    if len(v)<15:raise SystemError('BLS: pocas series')
    K={'lb':(.45359,'kg'),'gal':(3.78541,'l'),'docena':(1,'docena'),'dozoz':(.34019,'kg')};items=[]
    for n,i,u in f:
        if i in v and v[i][1]>=f'{a-1}-06':items.append({'k':n,'u':K[u][1],'p':r2(v[i][0]/K[u][0])})
    return dict(mon='USD',f=max(x[1] for x in v.values()),fuente='BLS (Oficina de Estadísticas Laborales)',liga='https://www.bls.gov/cpi/data.htm',ciu=[],de=items,n=len(items))

def wfp(c):
    cod,ds,rs,mon=WFP[c];t=pide(f'https://data.humdata.org/dataset/{ds}/resource/{rs}/download/wfp_food_prices_{cod}.csv',seg=60).decode('utf8')
    corte=(datetime.date.today()-datetime.timedelta(days=400)).isoformat();g=collections.defaultdict(list);ult='';mons=collections.Counter()
    for r in csv.DictReader(io.StringIO(t)):
        if r.get('pricetype')!='Retail' or r['date']<corte or r['commodity'] not in WN:continue
        g[WN[r['commodity']]].append((r['date'],r['unit'],r['currency'],float(r['price'])));ult=max(ult,r['date'])
        mons[r['currency']]+=1
    K={'KG':(1,'kg'),'Pound':(.45359,'kg'),'Libra':(.45359,'kg'),'L':(1,'l'),'Dozen':(1,'docena'),'Unit':(1,'pieza')};items=[]
    if not g:raise SystemError('WFP: sin datos de '+c)
    mon=mon or mons.most_common(1)[0][0]
    for n,l in g.items():
        m=max(x[0] for x in l);l=[x for x in l if x[0]==m and x[2]==mon and x[1] in K]
        if l:u=K[l[0][1]];z=[x[3] for x in l if x[1]==l[0][1]];items.append({'k':n,'u':u[1],'p':r2(st.median(z)/u[0])})
    return dict(mon=mon,f=ult[:7],fuente='Programa Mundial de Alimentos',liga='https://data.humdata.org/dataset/wfp-food-prices',ciu=[],de=items,n=len(items))

if __name__=='__main__':
    try:o=json.load(open(SALE,encoding='utf8'))
    except Exception:o={'pais':{}}
    antes=json.dumps(o['pais'],sort_keys=True);mal=0
    for c,f in {'mx':mexico,'us':estados_unidos,**{c:(lambda c=c:wfp(c)) for c in WFP}}.items():
        try:o['pais'][c]=f();print(c,o['pais'][c]['f'],len(o['pais'][c]['de']),'productos')
        except Exception as e:mal+=1;print(c,'se queda como estaba:',repr(e)[:200],file=sys.stderr)
    if json.dumps(o['pais'],sort_keys=True)!=antes:
        o['v']=1;o['hecho']=datetime.date.today().isoformat()
        json.dump(o,open(SALE,'w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    sys.exit(1 if mal>=4 else 0)
