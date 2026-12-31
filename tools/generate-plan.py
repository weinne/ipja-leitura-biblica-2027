"""Gera um plano independente: dois blocos do AT e um terceiro bloco de NT/AT.
O terceiro percorre o Novo Testamento e Salmos 98–150 alternadamente, cobrindo
todos os 1.189 capítulos protestantes em 313 dias de segunda a sábado."""
import datetime as dt
import json
from pathlib import Path

OT = [
 ("Gênesis",50),("Êxodo",40),("Levítico",27),("Números",36),("Deuteronômio",34),
 ("Josué",24),("Juízes",21),("Rute",4),("1 Samuel",31),("2 Samuel",24),
 ("1 Reis",22),("2 Reis",25),("1 Crônicas",29),("2 Crônicas",36),("Esdras",10),
 ("Neemias",13),("Ester",10),("Jó",42),("Salmos",150),("Provérbios",31),
 ("Eclesiastes",12),("Cânticos",8),("Isaías",66),("Jeremias",52),("Lamentações",5),
 ("Ezequiel",48),("Daniel",12),("Oseias",14),("Joel",3),("Amós",9),
 ("Obadias",1),("Jonas",4),("Miqueias",7),("Naum",3),("Habacuque",3),
 ("Sofonias",3),("Ageu",2),("Zacarias",14),("Malaquias",4)
]
NT = [
 ("Mateus",28),("Marcos",16),("Lucas",24),("João",21),("Atos",28),
 ("Romanos",16),("1 Coríntios",16),("2 Coríntios",13),("Gálatas",6),("Efésios",6),
 ("Filipenses",4),("Colossenses",4),("1 Tessalonicenses",5),("2 Tessalonicenses",3),
 ("1 Timóteo",6),("2 Timóteo",4),("Tito",3),("Filemom",1),("Hebreus",13),
 ("Tiago",5),("1 Pedro",5),("2 Pedro",3),("1 João",5),("2 João",1),
 ("3 João",1),("Judas",1),("Apocalipse",22)
]
# Blocos continuados sem sobreposição; o grupo final alterna NT e salmos.
ot = [(b,c,'Antigo Testamento') for b,n in OT for c in range(1,n+1)]
nt = [(b,c,'Novo Testamento') for b,n in NT for c in range(1,n+1)]
psalms = [r for r in ot if r[0]=='Salmos' and r[1]>=98]
rest = [r for r in ot if r not in psalms]
a,b=rest[:len(rest)//2],rest[len(rest)//2:]
days=[dt.date(2027,1,1)+dt.timedelta(days=i) for i in range(365) if (dt.date(2027,1,1)+dt.timedelta(days=i)).weekday()!=6]
n=len(days)
assert n==313 and len(nt)==260 and len(psalms)==53
def distribute(stream,i):
    return stream[i*len(stream)//n:(i+1)*len(stream)//n]
def make_reading(rows):
    refs=[];group=[]
    for r in rows:
        if group and (r[0]!=group[-1][0] or r[1]!=group[-1][1]+1):
            refs.append(group);group=[]
        group.append(r)
    if group: refs.append(group)
    def describe(g):
        book='Salmo' if g[0][0]=='Salmos' and len(g)==1 else g[0][0]
        return f'{book} {g[0][1]}' + (f'–{g[-1][1]}' if len(g)>1 else '')
    return {'reference': '; '.join(map(describe,refs)), 'section':rows[0][2], 'chapters':[[b,c] for b,c,_ in rows]}
output={}
seen=[]
for i,date in enumerate(days):
    # Há 260 dias com uma leitura do NT, distribuídos ao longo de todo o ano.
    ni=(i+1)*len(nt)//n-i*len(nt)//n
    stream=nt if ni else psalms
    start=i*len(nt)//n if ni else i-i*len(nt)//n
    rows=[distribute(a,i),distribute(b,i),stream[start:start+1]]
    assert all(rows)
    seen.extend(r for row in rows for r in row)
    output[str(date)]=[make_reading(row) for row in rows]
assert len(seen)==1189 and set(seen)==set(ot+nt) and len(set(seen))==1189
path=Path(__file__).resolve().parent.parent/'assets'/'plan.json'
path.write_text(json.dumps({'year':2027,'days':output},ensure_ascii=False,separators=(',',':'))+'\n')
print(f'{n} dias, {n*3} leituras, {len(seen)} capítulos únicos.')
