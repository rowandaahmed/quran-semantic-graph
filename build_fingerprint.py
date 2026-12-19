import json
import math
import random

import numpy as np
import re
from collections import Counter, defaultdict

STOP_STEMS = {
    "ان", "إن", "أن", "لا", "ما", "من", "في", "على", "علي", "إلى", "الي",
    "عن", "مع", "هو", "هي", "هم", "هن", "انت", "أنتم", "نحن", "انا", "أنا",
    "الذي", "التي", "الذين", "هذا", "هذه", "ذلك", "تلك", "كان", "كانت", "كانوا",
    "قال", "قالوا", "يا", "ايها", "أيها", "قد", "لم", "لن", "اذا", "إذا", "اذ", "إذ",
    "او", "أو", "ثم", "بل", "حتى", "كل", "بعض", "غير", "بين", "عند", "بعد", "قبل"
}

# MASAQ verb tags, including the passive forms (PV_PASS, IV_PASS) and frozen
# verbs such as نعم/بئس/عسى (UNINFLECTED_VERB), which were counted as "other".
VERB_TAGS = {"PV", "IV", "CV", "PV_PASS", "IV_PASS", "UNINFLECTED_VERB"}
NOUN_TAGS = {"NOUN_CONCRETE", "NOUN_ABSTRACT", "NOUN_PROP", "NOUN_ACTIVE_PART", "NOUN_PASSIVE_PART", "GERUND", "ADJ"}

def strip_diacritics(text):
    return re.sub(r"[\u064B-\u065F\u0670\s]", "", text or "")

def load_index(path="data/quran_index.json"):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)

def cosine_sim(v1, v2):
    dot = sum(a * b for a, b in zip(v1, v2))
    norm1 = math.sqrt(sum(a * a for a in v1))
    norm2 = math.sqrt(sum(b * b for b in v2))
    return dot / (norm1 * norm2) if norm1 and norm2 else 0.0

def classify_pos(tag_str):
    t = (tag_str or "").upper().strip()
    if t in VERB_TAGS or t.startswith("VERB"):
        return "verb"
    # MASAQ tags adjectives as ADJ_QUALIT / ADJ_COMP / ADJ_INTENS, never a bare
    # "ADJ"; they are nouns in Arabic grammar (اسم) so count them as nouns.
    if t in NOUN_TAGS or t.startswith(("NOUN", "ADJ")):
        return "noun"
    return "other"

# Very common verbs that work almost like particles (قل، قال، كان، يكون…) and
# would otherwise crowd every Surah's list of distinctive words.
# "له" is MASAQ's stem for the name الله (in 85 Surahs): central, but never
# distinctive of one Surah.
FUNCTION_STEMS = {"له", "قل", "قال", "كن", "كان", "يكون", "شاء", "جعل", "اتي", "جاء", "ري", "راي"}

# Words of warning and threat (normalized MASAQ stems): punishment, the Fire,
# wrath, loss, ruin, curse, misguidance. A bare negation such as «لا» in
# «لا ريب فيه» is no warning, so negation particles are not counted.
WARNING_STEMS = {
    "عذاب", "عذب", "نار", "جهنم", "ويل", "عقاب", "غضب", "مغضوب", "ضال", "ضلال",
    "ضل", "خسر", "خاسر", "هلك", "سعير", "جحيم", "لعن", "سقر", "نذير", "انذر",
    "نذر", "وعيد", "اليم", "نكال", "بءس", "خزي", "حسر",
}

# How much one word of each kind weighs in a verse's colour. A verb heads its
# clause (its nouns are its subject and objects), so it weighs 2 against a
# noun's 1; one command or one word of warning sets the tone of a whole verse
# (اهدنا الصراط المستقيم is a prayer), so they weigh 3.
SIGNAL_WEIGHTS = {"nominal": 1.0, "verbal": 2.0, "directive": 3.0, "warning": 3.0}
# Tie-break order when two shares are equal.
CATEGORY_PRIORITY = ["directive", "warning", "verbal", "nominal"]

def verse_signal(occ):
    """Which colour one word points to, or None (particles, pronouns…)."""
    t = (occ.get("tag") or "").upper().strip()
    if occ.get("_key") in WARNING_STEMS:
        return "warning"
    if t == "CV":
        return "directive"
    pos = classify_pos(t)
    if pos == "verb":
        return "verbal"
    if pos == "noun":
        return "nominal"
    return None

def is_content_stem(stem, tag_str=""):
    """A word counts toward distinctive words only if MASAQ tags it as a noun,
    adjective or verb; particles, pronouns, prepositions and adverbs are left out."""
    if not stem or len(stem.strip()) < 2:
        return False
    s = stem.strip()
    if s in STOP_STEMS or s in FUNCTION_STEMS:
        return False
    return classify_pos(tag_str) in ("noun", "verb")

def display_form(raw_stems):
    """The readable spelling of a stem: its most common MASAQ spelling with the
    hamza seat kept (مؤمن, not the normalized key مءمن)."""
    forms = Counter(
        re.sub(r"[\u064B-\u065F\u0670\u0640]", "", r or "").replace("ٱ", "ا")
        for r in raw_stems
    )
    return forms.most_common(1)[0][0] if forms else ""

def load_verse_meaning(path="data/verse_meaning.json"):
    """Meaning-based shares per verse from build_verse_meaning.py, if built."""
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return {"meta": {}, "verses": {}}

def build_all_fingerprints():
    data = load_index()
    meaning = load_verse_meaning()
    surah_names = data["surahs"]
    verses_map = data["verses"]

    surah_occs = defaultdict(list)
    stem_surah_freq = defaultdict(set)
    surah_stem_counts = defaultdict(Counter)
    stem_display = {}

    for stem, occs in data["stems"].items():
        stem_display[stem] = display_form(o.get("stem") for o in occs)
        for occ in occs:
            s = occ["s"]
            occ["_key"] = stem
            surah_occs[s].append(occ)
            if is_content_stem(stem, occ.get("tag")):
                stem_surah_freq[stem].add(s)
                surah_stem_counts[s][stem] += 1

    for s in surah_occs:
        surah_occs[s].sort(key=lambda x: x["v"])

    total_surahs = 114
    surah_profiles = {}
    feature_vectors = {}

    for s in range(1, total_surahs + 1):
        s_str = str(s)
        s_verses = sorted(
            [(int(k.split(":")[1]), txt) for k, txt in verses_map.items() if k.startswith(f"{s}:")],
            key=lambda x: x[0]
        )
        verse_lengths = [len(txt.split()) for _, txt in s_verses]
        num_verses = len(s_verses)
        total_words = sum(verse_lengths)
        avg_verse_len = round(total_words / max(num_verses, 1), 2)

        occs = surah_occs[s]
        pos_counts = Counter(classify_pos(o.get("tag")) for o in occs)
        total_tokens = max(len(occs), 1)

        noun_ratio = round(pos_counts["noun"] / total_tokens, 3)
        verb_ratio = round(pos_counts["verb"] / total_tokens, 3)

        tfidf_scores = []
        stem_tfidf_map = {}
        for stem, count in surah_stem_counts[s].items():
            tf = count / total_tokens
            # Plain smoothed IDF (no "+1"): a word found in nearly every Surah,
            # such as الله, scores close to zero instead of topping every list.
            idf = math.log((total_surahs + 1) / (len(stem_surah_freq[stem]) + 1))
            score = round(tf * idf, 4)
            tfidf_scores.append((stem, score, count))
            stem_tfidf_map[stem] = score
        tfidf_scores.sort(key=lambda x: x[1], reverse=True)
        top_distinctive_stems = [
            {"stem": stem_display.get(st) or st, "key": st, "score": sc, "count": cnt}
            for st, sc, cnt in tfidf_scores[:8]
        ]

        verse_nodes = []
        shift_verse = None
        prev_cat = None

        max_density = 0.0

        for v_num, v_txt in s_verses:
            v_occs = [o for o in occs if o["v"] == v_num]

            # Evidence: the actual words behind each kind of signal in this verse.
            def words_where(pred):
                seen, out = set(), []
                for o in v_occs:
                    if pred(o) and o["w"] not in seen:
                        seen.add(o["w"])
                        out.append(o["w"])
                return out

            kinds = {id(o): verse_signal(o) for o in v_occs}
            imperatives = words_where(lambda o: kinds[id(o)] == "directive")
            warn_words = words_where(lambda o: kinds[id(o)] == "warning")
            verbs = words_where(lambda o: kinds[id(o)] == "verbal")
            nouns = words_where(lambda o: kinds[id(o)] == "nominal")

            # Weighted share of the verse's words per colour. The colour is the
            # largest share, so the colour and the percentages always agree.
            raw = {k: 0.0 for k in SIGNAL_WEIGHTS}
            for o in v_occs:
                k = kinds[id(o)]
                if k:
                    raw[k] += SIGNAL_WEIGHTS[k]
            total_sig = sum(raw.values())
            if total_sig:
                mix = {k: round(100 * c / total_sig) for k, c in raw.items()}
                category = max(CATEGORY_PRIORITY, key=lambda k: (raw[k], -CATEGORY_PRIORITY.index(k)))
                reason = category
            else:
                mix = None
                category = "nominal"   # no tagged words at all (e.g. الم): green by default
                reason = "empty"

            # When the verse has a meaning-based classification (verse + context +
            # al-Tafsir al-Muyassar), its colour is the category with the largest
            # share; the grammatical category stays as "grammar_category".
            grammar_category = category
            m = meaning["verses"].get(f"{s}:{v_num}")
            if m:
                category = max(m["scores"], key=m["scores"].get)

            if prev_cat and prev_cat != category and shift_verse is None:
                shift_verse = v_num
            prev_cat = category

            content = [o for o in v_occs if is_content_stem(o["_key"], o.get("tag"))]
            v_content_stems = [o["_key"] for o in content]
            density = round(
                sum(stem_tfidf_map.get(st, 0.0) for st in v_content_stems) / max(len(v_content_stems), 1),
                4
            )
            max_density = max(max_density, density)
            # The rarest (most surah-specific) words, which make the line thick.
            ranked, seen_w = [], set()
            for o in sorted(content, key=lambda o: stem_tfidf_map.get(o["_key"], 0.0), reverse=True):
                if o["w"] in seen_w:
                    continue
                seen_w.add(o["w"])
                ranked.append({"w": o["w"], "score": stem_tfidf_map.get(o["_key"], 0.0)})
                if len(ranked) == 3:
                    break
            char_count = len(strip_diacritics(v_txt))

            verse_nodes.append({
                "v": v_num,
                "words": len(v_txt.split()),
                "chars": char_count,
                "category": category,
                "density": density,
                "text": v_txt,
                "mix": mix,
                "grammar_category": grammar_category,
                "meaning": m,
                "why": {
                    "rule": reason,
                    "imperatives": imperatives[:4],
                    "warn_words": warn_words[:4],
                    "verbs": verbs[:4],
                    "nouns": nouns[:4]
                },
                "top_terms": ranked
            })

        for node in verse_nodes:
            node["density_pct"] = round(100 * node["density"] / max_density) if max_density else 0

        vec = [
            num_verses / 286.0,
            avg_verse_len / 50.0,
            noun_ratio,
            verb_ratio,
            (shift_verse / max(num_verses, 1)) if shift_verse else 0.5,
            len(surah_stem_counts[s]) / max(total_tokens, 1)
        ]
        feature_vectors[s] = vec

        surah_profiles[s_str] = {
            "id": s,
            "name": surah_names.get(s_str, f"سورة {s}"),
            "num_verses": num_verses,
            "total_words": total_words,
            "avg_verse_len": avg_verse_len,
            "verse_lengths": verse_lengths,
            "noun_ratio": noun_ratio,
            "verb_ratio": verb_ratio,
            "shift_verse": shift_verse,
            "distinctive_stems": top_distinctive_stems,
            "verses": verse_nodes
        }

    # ---- Surah similarity and ordering, with length controlled ----
    # Meaning profile (mean share of each category) + vocabulary profile
    # (TF-IDF with TF as a proportion); no length features. See surah_structure.py.
    import surah_structure as ss
    keys = [c["key"] for c in meaning["meta"].get("categories", [])]
    num_verses_map = {int(k): p["num_verses"] for k, p in surah_profiles.items()}
    if keys and meaning["verses"]:
        meaning_m, per_verse = ss.meaning_matrix(meaning["verses"], num_verses_map, keys)
    else:
        meaning_m, per_verse = np.zeros((114, 1)), {}
    vocab_m = ss.vocab_matrix(surah_stem_counts, stem_surah_freq)
    sim, sim_meaning, sim_vocab = ss.similarity(meaning_m, vocab_m)

    macro_edges = []
    for s in range(1, total_surahs + 1):
        if s < total_surahs:
            macro_edges.append({
                "source": f"fp_s_{s}",
                "target": f"fp_s_{s+1}",
                "type": "sequence",
                "weight": round(float(sim[s - 1, s]), 3)
            })
        row = sim[s - 1].copy()
        row[s - 1] = -1
        best = int(row.argmax()) + 1
        surah_profiles[str(s)]["closest_surah"] = {
            "id": best,
            "name": surah_names.get(str(best), ""),
            "similarity": round(float(sim[s - 1, best - 1]), 3),
            "meaning_similarity": round(float(sim_meaning[s - 1, best - 1]), 3),
            "vocab_similarity": round(float(sim_vocab[s - 1, best - 1]), 3),
        }
        if keys:
            surah_profiles[str(s)]["meaning_profile"] = {
                k: round(float(meaning_m[s - 1, i]) * 100, 1) for i, k in enumerate(keys)
            }
        # First stylistic shift: the verse where the mix of meaning categories
        # changes most, kept only if it beats shuffled verse orders (p < .05).
        if s in per_verse and len(per_verse[s]):
            v_shift, p_shift = ss.change_point(per_verse[s], seed=s)
            surah_profiles[str(s)]["shift_verse"] = v_shift if (p_shift is not None and p_shift < 0.05) else None
            surah_profiles[str(s)]["shift_p"] = p_shift

    seq_all = ss.sequential_test(sim, num_verses_map)
    seq_meaning = ss.sequential_test(sim_meaning, num_verses_map)
    seq_vocab = ss.sequential_test(sim_vocab, num_verses_map)
    real_mean_seq_sim = seq_all["observed"]
    p_value = seq_all["length_controlled"]["p"]
    trials = seq_all["trials"]
    makki_madani = ss.group_comparison(meaning_m, keys) if keys else []
    surah_clusters = ss.clusters(meaning_m, keys) if keys else []

    output = {
        "meaning_categories": meaning["meta"].get("categories", []),
        "macro_stats": {
            "total_surahs": total_surahs,
            "mean_sequential_similarity": round(real_mean_seq_sim, 4),
            "permutation_p_value": p_value,
            "trials": trials,
            "null": "shuffle within verse-count quintiles (length-controlled)",
            "sequential": {"combined": seq_all, "meaning": seq_meaning, "vocabulary": seq_vocab},
            "makki_madani": makki_madani,
            "clusters": surah_clusters
        },
        "surahs": surah_profiles,
        "macro_edges": macro_edges
    }

    with open("data/quran_fingerprints.json", "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    f1 = surah_profiles["1"]
    print(f"الفاتحة الآن: {round(f1['noun_ratio']*100)}% اسم | {round(f1['verb_ratio']*100)}% فعل | أول تحول: آية {f1['shift_verse']}")

if __name__ == "__main__":
    build_all_fingerprints()
