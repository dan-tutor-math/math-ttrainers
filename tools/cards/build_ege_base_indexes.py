"""Обновляет только базовый ЕГЭ в индексах каталога и карточек."""

import argparse
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from playwright.sync_api import sync_playwright
from tools import build_catalog_index as catalog
from tools.cards.core import sha1
from tools.cards.families.ege_base import PAGES


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    trainer = "ege_base"
    srv = catalog.server()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            fresh = catalog.extract_page(browser, trainer)
            browser.close()
    finally:
        srv.kill()
        srv.wait()

    card_index = ROOT / "cards/index.json"
    catalog_index = ROOT / "catalog-index.json"
    index = json.loads(card_index.read_text(encoding="utf-8"))
    full = json.loads(catalog_index.read_text(encoding="utf-8"))
    parts = []
    total = 0
    for n, page in enumerate(PAGES, 1):
        slug = page["slug"]
        data = json.loads((card_index.parent / f"{slug}.json").read_text(encoding="utf-8"))
        record = fresh[f"{trainer}|{n}"]
        expected = [(p["id"], i, f"fipi:{fipi}") for p in record["protos"]
                    for i, fipi in enumerate(p["fipi"]) if fipi]
        actual = [(c["proto"], c["pos"], c["id"]) for c in data["cards"]]
        if data.get("partial") or data["src"] != {path: sha1(path) for path in page["deps"]} or not expected or expected != actual:
            sys.exit(f"№{n}: соберите все карточки; каталог {len(expected)}, карточки {len(actual)}")
        parts.append({"slug": slug, "n": [n]})
        total += len(actual)
    index["pages"][trainer] = parts
    full = {k: v for k, v in full.items() if not k.startswith(f"{trainer}|")}
    full.update(fresh)
    files = {card_index: json.dumps(index, ensure_ascii=False, indent=1) + "\n",
             catalog_index: catalog.dump(full)}
    if len(files[catalog_index].encode("utf-8")) > catalog.LIMIT:
        sys.exit("Общий каталог превышает размер, который поддерживает конструктор")
    for path, content in files.items():
        if args.check:
            if json.loads(content) != json.loads(path.read_text(encoding="utf-8")):
                sys.exit(f"{path.name}: индекс отстал от банка")
        else:
            path.write_text(content, encoding="utf-8")
    print(f"{len(parts)} номеров, {total} карточек; каталог {len(files[catalog_index].encode('utf-8'))} байт")


if __name__ == "__main__":
    main()
