"""Gera o plano anual de leitura bíblica 2027 da IPJA (313 dias, seg–sáb).

Três frentes completas, sem quebrar livros no meio e começando no início de cada bloco:
  1. Lei e História (Gênesis 1 → Ester 10): 436 capítulos.
  2. Sabedoria e Profetas (Jó 1 → Malaquias 4, sem Salmos): 343 capítulos.
  3. Novo Testamento (260 capítulos, 1 por dia) + Salmos 1–150 (nos 53 dias restantes).

Cobre exatamente os 1.189 capítulos protestantes sem sobreposição nem omissão.
"""
import datetime as dt
import json
from pathlib import Path

HIST = [
    ("Gênesis", 50), ("Êxodo", 40), ("Levítico", 27), ("Números", 36), ("Deuteronômio", 34),
    ("Josué", 24), ("Juízes", 21), ("Rute", 4), ("1 Samuel", 31), ("2 Samuel", 24),
    ("1 Reis", 22), ("2 Reis", 25), ("1 Crônicas", 29), ("2 Crônicas", 36), ("Esdras", 10),
    ("Neemias", 13), ("Ester", 10),
]
WISDOM_PROPHETS = [
    ("Jó", 42), ("Provérbios", 31), ("Eclesiastes", 12), ("Cânticos", 8),
    ("Isaías", 66), ("Jeremias", 52), ("Lamentações", 5), ("Ezequiel", 48), ("Daniel", 12),
    ("Oseias", 14), ("Joel", 3), ("Amós", 9), ("Obadias", 1), ("Jonas", 4),
    ("Miqueias", 7), ("Naum", 3), ("Habacuque", 3), ("Sofonias", 3), ("Ageu", 2),
    ("Zacarias", 14), ("Malaquias", 4),
]
PSALMS = [("Salmos", 150)]
NT = [
    ("Mateus", 28), ("Marcos", 16), ("Lucas", 24), ("João", 21), ("Atos", 28),
    ("Romanos", 16), ("1 Coríntios", 16), ("2 Coríntios", 13), ("Gálatas", 6), ("Efésios", 6),
    ("Filipenses", 4), ("Colossenses", 4), ("1 Tessalonicenses", 5), ("2 Tessalonicenses", 3),
    ("1 Timóteo", 6), ("2 Timóteo", 4), ("Tito", 3), ("Filemom", 1), ("Hebreus", 13),
    ("Tiago", 5), ("1 Pedro", 5), ("2 Pedro", 3), ("1 João", 5), ("2 João", 1),
    ("3 João", 1), ("Judas", 1), ("Apocalipse", 22),
]

hist = [(b, c, "Antigo Testamento") for b, n in HIST for c in range(1, n + 1)]
wp = [(b, c, "Antigo Testamento") for b, n in WISDOM_PROPHETS for c in range(1, n + 1)]
psalms = [(b, c, "Antigo Testamento") for b, n in PSALMS for c in range(1, n + 1)]
nt = [(b, c, "Novo Testamento") for b, n in NT for c in range(1, n + 1)]

days = [
    dt.date(2027, 1, 1) + dt.timedelta(days=i)
    for i in range(365)
    if (dt.date(2027, 1, 1) + dt.timedelta(days=i)).weekday() != 6
]
n = len(days)
assert n == 313 and len(hist) == 436 and len(wp) == 343 and len(psalms) == 150 and len(nt) == 260


def distribute(stream, i, total_days):
    return stream[i * len(stream) // total_days : (i + 1) * len(stream) // total_days]


def make_reading(rows):
    refs = []
    group = []
    for r in rows:
        if group and (r[0] != group[-1][0] or r[1] != group[-1][1] + 1):
            refs.append(group)
            group = []
        group.append(r)
    if group:
        refs.append(group)

    def describe(g):
        book = "Salmo" if g[0][0] == "Salmos" and len(g) == 1 else g[0][0]
        return f"{book} {g[0][1]}" + (f"–{g[-1][1]}" if len(g) > 1 else "")

    return {
        "reference": "; ".join(map(describe, refs)),
        "section": rows[0][2],
        "chapters": [[b, c] for b, c, _ in rows],
    }


# 52 sábados + 1 dia extra (penúltimo dia do ano, 30/12) recebem Salmos 1–150;
# os demais 260 dias recebem 1 capítulo do NT (começando em Mateus 1 e terminando em Apocalipse 22).
psalm_day_indices = {i for i, d in enumerate(days) if d.weekday() == 5}
assert len(psalm_day_indices) == 52
# Dia extra para Salmos: penúltima sexta (24/12) ou 30/12 — escolhemos a última quinta (30/12)
# para manter 31/12 com Apocalipse 22 e 01/01 com Mateus 1.
psalm_day_indices.add(n - 2)
psalm_days_sorted = sorted(psalm_day_indices)
psalm_pos = {day_i: k for k, day_i in enumerate(psalm_days_sorted)}
assert len(psalm_day_indices) == 53

nt_cursor = 0
output = {}
seen = []

for i, date in enumerate(days):
    if i in psalm_pos:
        third = distribute(psalms, psalm_pos[i], len(psalm_days_sorted))
    else:
        third = nt[nt_cursor : nt_cursor + 1]
        nt_cursor += 1
    rows = [distribute(hist, i, n), distribute(wp, i, n), third]
    assert all(rows), f"Dia vazio: {date} -> {rows}"
    seen.extend(r for row in rows for r in row)
    output[str(date)] = [make_reading(row) for row in rows]

assert nt_cursor == len(nt)
all_expected = set(hist + wp + psalms + nt)
assert len(seen) == 1189 and set(seen) == all_expected and len(set(seen)) == 1189

path = Path(__file__).resolve().parent.parent / "assets" / "plan.json"
path.write_text(json.dumps({"year": 2027, "days": output}, ensure_ascii=False, separators=(",", ":")) + "\n")
print(f"{n} dias, {n * 3} leituras, {len(seen)} capítulos únicos.")
for d in [str(days[0]), str(days[1]), str(days[2]), str(days[-2]), str(days[-1])]:
    print(d, "->", " | ".join(r["reference"] for r in output[d]))
