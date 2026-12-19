"""Write docs/surah_structure.md from data/quran_fingerprints.json: the
neighbouring-surah test (with and without length control), Makkan vs Madinan
differences per category, the surah clusters, and each surah's strongest
shift in meaning, in APA-style wording for the paper."""
import json
from pathlib import Path

BASE = Path(__file__).resolve().parent
OUT = BASE / "docs" / "surah_structure.md"


def fmt_p(p, trials):
    """APA: no leading zero, and p < .001 below that."""
    if p < 0.001:
        return "p < .001"
    return f"p = {p:.3f}".replace("0.", ".", 1)


def nz(x):
    """APA style for values bounded by 1: no leading zero."""
    return f"{x:.3f}".replace("0.", ".", 1)


def main():
    data = json.loads((BASE / "data" / "quran_fingerprints.json").read_text(encoding="utf-8"))
    m = data["macro_stats"]
    cats = {c["key"]: c["ar"] for c in data.get("meaning_categories", [])}
    names = {k: v["name"] for k, v in data["surahs"].items()}
    seq = m["sequential"]
    trials = seq["combined"]["trials"]

    L = ["# بنية السور وترتيبها", ""]
    L += ["## 1. هل السور المتجاورة في المصحف أشبه ببعضها من المتوقع بالصدفة؟", "",
          "التشابه بين سورتين هو متوسط مقياسين لا يعتمدان على طول السورة: "
          "تشابه المعنى (متوسط نسب الأصناف الـ11 في آيات السورة، موحّدة بالدرجة المعيارية، ثم جيب التمام بين السورتين معاداً إلى المدى 0..1)، "
          "وتشابه المفردات (جيب التمام بين متجهات TF-IDF للجذور، والتكرار فيها نسبة من كلمات السورة).",
          "",
          f"قارنّا متوسط تشابه كل سورتين متجاورتين ({113} زوجاً) بـ {trials:,} ترتيباً عشوائياً بطريقتين: "
          "خلط حر لكل السور، وخلط داخل خُمسيات عدد الآيات، يحافظ على تسلسل الأطوال في المصحف. "
          "الطريقة الثانية هي الاختبار الأساسي، لأن ترتيب المصحف يتبع الطول تقريباً، والطول وحده قد يجعل المتجاورات متشابهة.",
          "",
          "| المقياس | المتوسط الفعلي | خلط حر: متوسط (انحراف) | z | p | ضبط الطول: متوسط (انحراف) | z | p |",
          "|---|---|---|---|---|---|---|---|"]
    labels = {"combined": "المعنى والمفردات معاً", "meaning": "المعنى وحده", "vocabulary": "المفردات وحدها"}
    for key in ("combined", "meaning", "vocabulary"):
        t = seq[key]
        f, c = t["free_shuffle"], t["length_controlled"]
        L.append(f"| {labels[key]} | {t['observed']:.3f} | {f['null_mean']:.3f} ({f['null_sd']:.3f}) | {f['z']:.2f} | "
                 f"{fmt_p(f['p'], trials)} | {c['null_mean']:.3f} ({c['null_sd']:.3f}) | {c['z']:.2f} | {fmt_p(c['p'], trials)} |")
    c = seq["combined"]["length_controlled"]
    L += ["", "**صياغة APA (بالإنجليزية للورقة):**", "",
          f"> Adjacent surahs were more similar than expected by chance. Mean adjacent similarity was "
          f"M = {nz(seq['combined']['observed'])}, compared with M = {nz(c['null_mean'])} (SD = {nz(c['null_sd'])}) "
          f"under a length-controlled permutation null ({trials:,} permutations within verse-count quintiles), "
          f"z = {c['z']:.2f}, {fmt_p(c['p'], trials)}. "
          f"The effect was carried mainly by shared vocabulary (z = {seq['vocabulary']['length_controlled']['z']:.2f}, "
          f"{fmt_p(seq['vocabulary']['length_controlled']['p'], trials)}); meaning profiles alone did not reach "
          f"significance once length was controlled (z = {seq['meaning']['length_controlled']['z']:.2f}, "
          f"{fmt_p(seq['meaning']['length_controlled']['p'], trials)}).", ""]

    L += ["## 2. المكي والمدني", "",
          "متوسط نسبة كل صنف في السور المكية (86 سورة) والمدنية (28 سورة)، حسب تصنيف Tanzil.net على مستوى السورة. "
          f"الدلالة من اختبار تبديل ثنائي الطرف ({trials:,} تبديلاً لتسميات مكي/مدني)، مع تصحيح بونفيروني لـ 11 مقارنة.", "",
          "| الصنف | المكي | المدني | الفرق (مدني − مكي) | p | p بعد بونفيروني |", "|---|---|---|---|---|---|"]
    for r in sorted(m["makki_madani"], key=lambda r: r["p"]):
        star = " **" if r["p_bonferroni"] < 0.05 else ""
        L.append(f"| {cats.get(r['key'], r['key'])}{star} | {r['makki_mean']}% | {r['madani_mean']}% | {r['diff']:+.1f} | "
                 f"{fmt_p(r['p'], trials)} | {fmt_p(r['p_bonferroni'], trials) if r['p_bonferroni'] < 1 else 'p = 1'} |")
    L += ["", "النجمتان: دال بعد التصحيح.", ""]

    L += ["## 3. مجموعات السور حسب المعنى", "",
          "تجميع k-means (k = 4، 50 بداية عشوائية) على نسب الأصناف الموحّدة. "
          "«السمة» هي الأصناف الثلاثة الأعلى من متوسط القرآن في مركز المجموعة.", ""]
    for i, cl in enumerate(m["clusters"], 1):
        sig = "، ".join(cats.get(k, k) for k in cl["signature"])
        members = "، ".join(f"{names[str(s)]} ({s})" for s in cl["members"])
        L += [f"**المجموعة {i}** ({len(cl['members'])} سورة: {cl['makki']} مكية، {cl['madani']} مدنية). السمة: {sig}.", "",
              members, ""]

    L += ["## 4. أقوى تحول في المعنى داخل كل سورة", "",
          "لكل سورة، الآية التي يتغيّر عندها مزيج الأصناف أكثر من أي موضع آخر "
          "(إحصاء CUSUM على متجهات نسب الآيات، بحد أدنى آيتين لكل قسم). "
          "يُعدّ التحول دالاً إذا تجاوز 500 ترتيب عشوائي للآيات داخل السورة (p < .05). "
          "السور القصيرة جداً (أقل من 5 آيات) لا تُختبر.", ""]
    sig = [(int(k), v) for k, v in data["surahs"].items() if v.get("shift_verse")]
    L.append(f"وُجد تحول دال في {len(sig)} سورة من 114.")
    L += ["", "| السورة | آية التحول | عدد الآيات | p |", "|---|---|---|---|"]
    for s, v in sorted(sig):
        L.append(f"| {v['name']} ({s}) | {v['shift_verse']} | {v['num_verses']} | {v['shift_p']:.3f} |")
    L.append("")

    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text("\n".join(L), encoding="utf-8")
    print(f"wrote {OUT.relative_to(BASE)}")


if __name__ == "__main__":
    main()
