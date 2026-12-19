"""Turn raw_data/tafsir_muyassar.txt (Tanzil.net, "ar.muyassar") into
data/tafsir_muyassar.json, one entry per verse, text unchanged.

Source: al-Tafsir al-Muyassar, King Fahd Glorious Quran Printing Complex,
text from Tanzil.net (https://tanzil.net). Tanzil allows non-commercial use
with the source credited; keep the attribution in "meta".
"""
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent
SRC = BASE / "raw_data" / "tafsir_muyassar.txt"
OUT = BASE / "data" / "tafsir_muyassar.json"

verses = {}
for line in SRC.read_text(encoding="utf-8").splitlines():
    m = re.match(r"^(\d+)\|(\d+)\|(.*)$", line)
    if m:
        verses[f"{int(m.group(1))}:{int(m.group(2))}"] = m.group(3)

assert len(verses) == 6236, len(verses)
OUT.write_text(json.dumps({
    "meta": {
        "title_ar": "التفسير الميسر",
        "title_en": "al-Tafsir al-Muyassar",
        "author": "King Fahd Glorious Quran Printing Complex (مجمع الملك فهد لطباعة المصحف الشريف)",
        "source": "Tanzil.net (ar.muyassar, last updated 2011-01-07)",
        "source_url": "https://tanzil.net/trans/",
        "terms": "Text reproduced unchanged for non-commercial use, with the source credited.",
    },
    "verses": verses,
}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"{len(verses)} verses -> {OUT.relative_to(BASE)}")
