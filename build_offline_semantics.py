"""Build data/semantic_offline.json for the static (GitHub Pages) version.

When the AI semantic server is not reachable, the frontend falls back to these
pre-computed concepts: the curated anchors from semantic_server.py plus the
concepts in data/quran_semantics.json.

Run: python3 build_offline_semantics.py
"""
import json
from pathlib import Path

import semantic_server as srv

BASE_DIR = Path(__file__).resolve().parent

ANCHOR_META = {
    "security": (
        "الأمن والحماية",
        "شواهد قرآنية على الأمن الوقائي والحيطة وأمن المعلومات والاستقرار.",
        ["أمن قومي", "حماية", "وقاية"],
    ),
    "space": (
        "الفضاء والكون",
        "شواهد قرآنية على اتساع الكون والمدارات والأفلاك وبناء السماء.",
        ["كون", "سماء", "افلاك", "مدارات", "نجوم"],
    ),
    "resilience": (
        "الصلابة النفسية والثبات",
        "شواهد قرآنية على الصبر والسكينة والثبات النفسي أمام الشدائد.",
        [],
    ),
}


def build():
    concepts = []

    for key, anchors in srv.CURATED_CONCEPT_ANCHORS.items():
        title, description, extra = ANCHOR_META.get(key, (key, "", []))
        aliases = [a for a, target in srv.CONCEPT_ALIASES.items() if target == key] + extra + [title]
        matches = []
        for ref, score, m_type, reason in anchors:
            item = srv.build_match_item(ref, score, m_type, reason)
            if item:
                matches.append(item)
        concepts.append({
            "id": key,
            "title": title,
            "description": description,
            "aliases": sorted(set(aliases)),
            "matches": matches,
        })

    with open(BASE_DIR / "data" / "quran_semantics.json", encoding="utf-8") as f:
        semantics = json.load(f)
    for c in semantics.get("concepts", []):
        concepts.append({
            "id": c["id"],
            "title": c["title"],
            "description": c.get("description", ""),
            "aliases": sorted(set(c.get("raw_keywords", []) + [c["title"]])),
            "matches": c.get("matches", []),
        })

    # قائمة المفاهيم الحديثة (build_modern_concepts.py)
    modern_path = BASE_DIR / "data" / "modern_concepts.json"
    if modern_path.exists():
        modern = json.loads(modern_path.read_text(encoding="utf-8"))
        known = {c["id"] for c in concepts}
        for c in modern.get("concepts", []):
            if c["id"] not in known:
                concepts.append(c)

    out = BASE_DIR / "data" / "semantic_offline.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"version": "1.0", "concepts": concepts}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {len(concepts)} offline concepts -> {out}")


if __name__ == "__main__":
    build()
