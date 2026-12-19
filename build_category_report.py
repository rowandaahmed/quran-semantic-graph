"""Write docs/verse_categories.md: one section per meaning category, for the
paper. For each category: its definition, where it comes from in the
literature on the aims of the Quran, how many verses it leads, its average
share, the Makkan/Madinan split, and example verses with the model's reason.

Reads data/verse_meaning.json (build_verse_meaning.py) and data/quran_index.json.
"""
import json
from collections import Counter, defaultdict
from pathlib import Path

BASE = Path(__file__).resolve().parent
OUT = BASE / "docs" / "verse_categories.md"

# Surahs counted as Madinan in the Tanzil.net metadata (surah level).
MADANI = {2, 3, 4, 5, 8, 9, 13, 22, 24, 33, 47, 48, 49, 55, 57, 58, 59, 60, 61, 62,
          63, 64, 65, 66, 76, 98, 99, 110}

# Where each category comes from. Check every reference against the printed
# editions before citing it in the paper.
SOURCES = {
    "aqida": "التوحيد أول الأقسام الثلاثة عند ابن تيمية (توحيد، قصص، أحكام)، و«تعريف المدعوّ إليه» أول مقاصد القرآن عند الغزالي في جواهر القرآن.",
    "kawni": "آيات الآفاق والأنفس التي يستدل بها القرآن على الخالق، وهي داخلة عند الغزالي في معرفة الله بأفعاله.",
    "thana": "الحمد والتسبيح والتمجيد، وهي من معرفة الله بصفاته عند الغزالي.",
    "qasas": "القسم الثاني عند ابن تيمية، و«أحوال المجيبين للدعوة والناكبين عنها» عند الغزالي.",
    "ahkam": "القسم الثالث عند ابن تيمية، وآيات الأحكام باب مستقل في كتب علوم القرآن والتفسير الفقهي.",
    "wad": "الترغيب والوعد، وهو أحد طرفي الوعد والوعيد في كتب علوم القرآن، ويدخل في «أحوال المعاد» عند الغزالي.",
    "waid": "الترهيب والوعيد، الطرف المقابل للوعد، ويدخل كذلك في «أحوال المعاد» عند الغزالي.",
    "ahwal": "صفات المؤمنين والكافرين والمنافقين، كما في مطلع سورة البقرة، وتقابل «أحوال السالكين» عند الغزالي.",
    "jadal": "«محاجّة الكفار ومجادلتهم» عند الغزالي، وجدل القرآن نوع مستقل في الإتقان للسيوطي.",
    "mawiza": "الموعظة والتوجيه الأخلاقي، وأمثال القرآن نوع مستقل في الإتقان للسيوطي.",
    "dua": "أدعية القرآن ومناجاة العباد لربهم، كخاتمة البقرة وأدعية الأنبياء.",
}


def main():
    meaning = json.loads((BASE / "data" / "verse_meaning.json").read_text(encoding="utf-8"))
    index = json.loads((BASE / "data" / "quran_index.json").read_text(encoding="utf-8"))
    verses, names = index["verses"], index["surahs"]
    cats = meaning["meta"]["categories"]
    data = meaning["verses"]

    lead = Counter()
    lead_place = defaultdict(Counter)
    share_sum = Counter()
    by_cat = defaultdict(list)
    for ref, m in data.items():
        s = int(ref.split(":")[0])
        top = max(m["scores"], key=m["scores"].get)
        place = "madani" if s in MADANI else "makki"
        lead[top] += 1
        lead_place[top][place] += 1
        for k, x in m["scores"].items():
            share_sum[k] += x
        by_cat[top].append((m["scores"][top], ref, m["reason"]))

    total = len(data)
    places = Counter("madani" if int(r.split(":")[0]) in MADANI else "makki" for r in data)
    lines = [
        "# أصناف الآيات حسب المعنى",
        "",
        f"صُنّفت {total} آية بنموذج {meaning['meta']['model']}، اعتماداً على نص الآية والآية التي قبلها والتي بعدها، "
        "وعلى التفسير الميسر (مجمع الملك فهد لطباعة المصحف الشريف، نص Tanzil.net). "
        "أعطى النموذج كل آية نسبة من كل صنف مجموعها 100، مع سبب مكتوب يستند إلى التفسير. "
        "الصنف الغالب للآية هو صاحب أعلى نسبة.",
        "",
        "تقسيم المكي والمدني هنا على مستوى السورة، حسب بيانات Tanzil.net.",
        "",
        "| الصنف | آيات هو غالبها | النسبة من الآيات | متوسط حصته | في المكي | في المدني |",
        "|---|---|---|---|---|---|",
    ]
    for c in cats:
        k = c["key"]
        mk, md = lead_place[k]["makki"], lead_place[k]["madani"]
        lines.append(
            f"| {c['ar']} | {lead[k]} | {100 * lead[k] / total:.1f}% | {share_sum[k] / total:.1f}% | "
            f"{100 * mk / max(places['makki'], 1):.1f}% | {100 * md / max(places['madani'], 1):.1f}% |"
        )
    lines += ["", "«في المكي» نسبة آيات الصنف من كل الآيات المكية، وكذلك «في المدني».", ""]

    for c in cats:
        k = c["key"]
        lines += [f"## {c['ar']}", "", f"**التعريف:** {c['desc']}.", "", f"**الأصل:** {SOURCES.get(k, '')}", ""]
        lines.append(f"هو الصنف الغالب في {lead[k]} آية ({100 * lead[k] / total:.1f}%).")
        lines += ["", "**أمثلة:**", ""]
        # Strongest examples, at most one per surah so they are varied.
        seen_s, picked = set(), []
        for share, ref, reason in sorted(by_cat[k], key=lambda x: (-x[0], x[1])):
            s = ref.split(":")[0]
            if s in seen_s:
                continue
            seen_s.add(s)
            picked.append((share, ref, reason))
            if len(picked) == 5:
                break
        for share, ref, reason in picked:
            s, v = ref.split(":")
            lines.append(f"- **{names.get(s, s)} {v}** ({share}%): {verses.get(ref, '')}")
            lines.append(f"  - السبب: {reason}")
        lines.append("")

    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {OUT.relative_to(BASE)} ({total} verses)")


if __name__ == "__main__":
    main()
