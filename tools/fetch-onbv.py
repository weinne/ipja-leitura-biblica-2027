#!/usr/bin/env python3
"""Baixa e converte a Biblica® Open Nova Bíblia Viva 2007 (ONBV) em 66 JSONs leves.

Fonte oficial (espelho eBible.org): https://github.com/seven1m/open-bibles (por-onbv.usfx.xml)
Licença: Creative Commons Atribuição-CompartilhaIgual 4.0 Internacional (CC BY-SA 4.0).
Uso:
  python3 tools/fetch-onbv.py
"""
from __future__ import annotations

import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLAN_PATH = ROOT / "assets" / "plan.json"
OUT_DIR = ROOT / "assets" / "bible"
SOURCE_URL = "https://raw.githubusercontent.com/seven1m/open-bibles/master/por-onbv.usfx.xml"

# Nome no plan.json -> (slug do arquivo, código USFM, código BibliaOnline)
BOOKS: dict[str, tuple[str, str, str]] = {
    "Gênesis": ("genesis", "GEN", "gn"),
    "Êxodo": ("exodo", "EXO", "ex"),
    "Levítico": ("levitico", "LEV", "lv"),
    "Números": ("numeros", "NUM", "nm"),
    "Deuteronômio": ("deuteronomio", "DEU", "dt"),
    "Josué": ("josue", "JOS", "js"),
    "Juízes": ("juizes", "JDG", "jz"),
    "Rute": ("rute", "RUT", "rt"),
    "1 Samuel": ("1-samuel", "1SA", "1sm"),
    "2 Samuel": ("2-samuel", "2SA", "2sm"),
    "1 Reis": ("1-reis", "1KI", "1rs"),
    "2 Reis": ("2-reis", "2KI", "2rs"),
    "1 Crônicas": ("1-cronicas", "1CH", "1cr"),
    "2 Crônicas": ("2-cronicas", "2CH", "2cr"),
    "Esdras": ("esdras", "EZR", "ed"),
    "Neemias": ("neemias", "NEH", "ne"),
    "Ester": ("ester", "EST", "et"),
    "Jó": ("jo", "JOB", "j%C3%B3"),
    "Salmos": ("salmos", "PSA", "sl"),
    "Provérbios": ("proverbios", "PRO", "pv"),
    "Eclesiastes": ("eclesiastes", "ECC", "ec"),
    "Cânticos": ("canticos", "SNG", "ct"),
    "Isaías": ("isaias", "ISA", "is"),
    "Jeremias": ("jeremias", "JER", "jr"),
    "Lamentações": ("lamentacoes", "LAM", "lm"),
    "Ezequiel": ("ezequiel", "EZK", "ez"),
    "Daniel": ("daniel", "DAN", "dn"),
    "Oseias": ("oseias", "HOS", "os"),
    "Joel": ("joel", "JOL", "jl"),
    "Amós": ("amos", "AMO", "am"),
    "Obadias": ("obadias", "OBA", "ob"),
    "Jonas": ("jonas", "JON", "jn"),
    "Miqueias": ("miqueias", "MIC", "mq"),
    "Naum": ("naum", "NAM", "na"),
    "Habacuque": ("habacuque", "HAB", "hc"),
    "Sofonias": ("sofonias", "ZEP", "sf"),
    "Ageu": ("ageu", "HAG", "ag"),
    "Zacarias": ("zacarias", "ZEC", "zc"),
    "Malaquias": ("malaquias", "MAL", "ml"),
    "Mateus": ("mateus", "MAT", "mt"),
    "Marcos": ("marcos", "MRK", "mc"),
    "Lucas": ("lucas", "LUK", "lc"),
    "João": ("joao", "JHN", "jo"),
    "Atos": ("atos", "ACT", "atos"),
    "Romanos": ("romanos", "ROM", "rm"),
    "1 Coríntios": ("1-corintios", "1CO", "1co"),
    "2 Coríntios": ("2-corintios", "2CO", "2co"),
    "Gálatas": ("galatas", "GAL", "gl"),
    "Efésios": ("efesios", "EPH", "ef"),
    "Filipenses": ("filipenses", "PHP", "fp"),
    "Colossenses": ("colossenses", "COL", "cl"),
    "1 Tessalonicenses": ("1-tessalonicenses", "1TH", "1ts"),
    "2 Tessalonicenses": ("2-tessalonicenses", "2TH", "2ts"),
    "1 Timóteo": ("1-timoteo", "1TI", "1tm"),
    "2 Timóteo": ("2-timoteo", "2TI", "2tm"),
    "Tito": ("tito", "TIT", "tt"),
    "Filemom": ("filemom", "PHM", "fm"),
    "Hebreus": ("hebreus", "HEB", "hb"),
    "Tiago": ("tiago", "JAS", "tg"),
    "1 Pedro": ("1-pedro", "1PE", "1pe"),
    "2 Pedro": ("2-pedro", "2PE", "2pe"),
    "1 João": ("1-joao", "1JN", "1jo"),
    "2 João": ("2-joao", "2JN", "2jo"),
    "3 João": ("3-joao", "3JN", "3jo"),
    "Judas": ("judas", "JUD", "jd"),
    "Apocalipse": ("apocalipse", "REV", "ap"),
}

SKIP_TAGS = {"f", "x", "h", "toc", "mt", "s", "d", "id", "rem", "ms", "mr", "sr", "sp"}
SKIP_STYLES = {"s", "s1", "s2", "s3", "mt", "mt1", "mt2", "mt3", "ms", "ms1", "ms2", "mr", "d", "r", "sp"}
SPACE_BEFORE_PUNCT = re.compile(r"\s+([,.;:!?)\u201d\u2019])")
SPACE_AFTER_OPEN = re.compile(r"([(\u201c\u2018])\s+")


def clean_text(parts: list[str]) -> str:
    txt = " ".join("".join(parts).split())
    txt = SPACE_BEFORE_PUNCT.sub(r"\1", txt)
    txt = SPACE_AFTER_OPEN.sub(r"\1", txt)
    return txt.strip()


def extract_book(book_el: ET.Element) -> dict[str, list[str]]:
    ch: str | None = None
    v: str | None = None
    # armazena lista de (v_int, [pedaços]) por capítulo
    collected: dict[str, dict[int, list[str]]] = {}

    def walk(el: ET.Element) -> None:
        nonlocal ch, v
        tag = el.tag
        style = el.attrib.get("style", "")
        sfm = el.attrib.get("sfm", "")
        if tag in SKIP_TAGS or style in SKIP_STYLES or sfm in SKIP_STYLES:
            return
        if tag == "c":
            ch = el.attrib.get("id")
            v = None
            return
        if tag == "v":
            raw_v = el.attrib.get("id", "")
            # Trata possíveis intervalos raros (ex.: "1-2") pegando o número inicial
            m = re.match(r"(\d+)", raw_v)
            if ch and m:
                v = m.group(1)
                collected.setdefault(ch, {}).setdefault(int(v), [])
                if el.tail:
                    collected[ch][int(v)].append(el.tail)
            return
        if tag == "ve":
            v = None
            return
        if ch and v and el.text:
            collected[ch][int(v)].append(el.text)
        for child in el:
            walk(child)
            if ch and v and child.tail and child.tag != "v":
                collected[ch][int(v)].append(child.tail)

    # Percorre filhos diretos mantendo tails de <v> e <ve> corretamente
    for node in book_el:
        if node.tag == "c":
            ch = node.attrib.get("id")
            v = None
            continue
        style = node.attrib.get("style", "")
        sfm = node.attrib.get("sfm", "")
        if node.tag in SKIP_TAGS or style in SKIP_STYLES or sfm in SKIP_STYLES:
            continue
        walk(node)

    out: dict[str, list[str]] = {}
    for ch_k, vmap in collected.items():
        if not vmap:
            continue
        max_v = max(vmap.keys())
        out[ch_k] = [clean_text(vmap.get(i, [])) for i in range(1, max_v + 1)]
    return out


def fetch_all() -> None:
    print(f"Baixando {SOURCE_URL} ...")
    with urllib.request.urlopen(SOURCE_URL, timeout=60) as resp:
        raw = resp.read()
    print(f"Baixado: {len(raw) / 1024 / 1024:.2f} MB. Convertendo...")
    root = ET.fromstring(raw)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Remove arquivos antigos antes de gravar os novos
    for old in OUT_DIR.glob("*.json"):
        old.unlink()

    meta: dict[str, dict[str, str]] = {}
    total_bytes = 0
    total_verses = 0

    for idx, (book_name, (slug, usfm, bol)) in enumerate(BOOKS.items(), 1):
        book_el = root.find(f'book[@id="{usfm}"]')
        if book_el is None:
            raise RuntimeError(f"Livro {book_name} ({usfm}) não encontrado no XML")
        chapters = extract_book(book_el)
        if not chapters:
            raise RuntimeError(f"Nenhum capítulo extraído de {book_name} ({usfm})")
        payload = {"book": book_name, "chapters": chapters}
        data = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        (OUT_DIR / f"{slug}.json").write_text(data, encoding="utf-8")
        total_bytes += len(data.encode("utf-8"))
        vcount = sum(1 for vs in chapters.values() for v in vs if v)
        total_verses += vcount
        meta[book_name] = {"slug": slug, "usfm": usfm, "bol": bol}
        print(f"[{idx:02d}/66] {book_name}: {len(chapters)} cap., {vcount} vers.")

    (OUT_DIR / "index.json").write_text(
        json.dumps(
            {
                "translation": "Biblica® Open Nova Bíblia Viva 2007™",
                "shortName": "ONBV",
                "license": "CC BY-SA 4.0",
                "credit": "Biblica, Inc.",
                "books": meta,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )

    # Verifica cobertura de 100% do plan.json
    plan = json.loads(PLAN_PATH.read_text(encoding="utf-8"))
    missing = []
    empty_verses = 0
    seen = set()
    for day, readings in plan["days"].items():
        for r in readings:
            for book, ch in r["chapters"]:
                if (book, ch) in seen:
                    continue
                seen.add((book, ch))
                slug = meta[book]["slug"]
                book_data = json.loads((OUT_DIR / f"{slug}.json").read_text(encoding="utf-8"))
                ch_verses = book_data["chapters"].get(str(ch))
                if not ch_verses:
                    missing.append((day, book, ch))
                else:
                    empty_verses += sum(1 for v in ch_verses if not v)

    print(f"\nTotal: {total_bytes / 1024 / 1024:.2f} MB em 66 arquivos, {total_verses} versículos.")
    print(f"Capítulos no plano verificados: {len(seen)}, ausentes: {len(missing)}, versículos vazios: {empty_verses}.")
    if missing:
        print("AUSENTES:", missing[:10], file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    fetch_all()
