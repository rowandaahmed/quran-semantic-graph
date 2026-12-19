import json
import math
import random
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

    # Standardize every feature (z-score) across the 114 Surahs before cosine.
    # Raw features are all positive and on similar scales, which made almost every
    # pair look ~99% similar; z-scores make the comparison discriminative.
    dims = len(next(iter(feature_vectors.values())))
    means = [sum(vec[i] for vec in feature_vectors.values()) / total_surahs for i in range(dims)]
    stds = [
        math.sqrt(sum((vec[i] - means[i]) ** 2 for vec in feature_vectors.values()) / total_surahs) or 1.0
        for i in range(dims)
    ]
    feature_vectors = {
        s: [(vec[i] - means[i]) / stds[i] for i in range(dims)]
        for s, vec in feature_vectors.items()
    }

    sequential_similarities = []
    macro_edges = []

    for s in range(1, total_surahs + 1):
        if s < total_surahs:
            sim_next = round(cosine_sim(feature_vectors[s], feature_vectors[s + 1]), 3)
            sequential_similarities.append(sim_next)
            macro_edges.append({
                "source": f"fp_s_{s}",
                "target": f"fp_s_{s+1}",
                "type": "sequence",
                "weight": sim_next
            })

        best_match = None
        best_sim = -1.0
        for other in range(1, total_surahs + 1):
            if s == other:
                continue
            sim = cosine_sim(feature_vectors[s], feature_vectors[other])
            if sim > best_sim:
                best_sim = sim
                best_match = other

        surah_profiles[str(s)]["closest_surah"] = {
            "id": best_match,
            "name": surah_names.get(str(best_match), ""),
            "similarity": round(best_sim, 3)
        }

    real_mean_seq_sim = sum(sequential_similarities) / len(sequential_similarities)
    surah_ids = list(range(1, total_surahs + 1))
    random.seed(42)
    higher_count = 0
    trials = 1000
    for _ in range(trials):
        shuffled = surah_ids[:]
        random.shuffle(shuffled)
        rand_sims = [
            cosine_sim(feature_vectors[shuffled[i]], feature_vectors[shuffled[i + 1]])
            for i in range(total_surahs - 1)
        ]
        if (sum(rand_sims) / len(rand_sims)) >= real_mean_seq_sim:
            higher_count += 1

    # Add-one estimate so the p-value is never reported as exactly 0.
    p_value = round((higher_count + 1) / (trials + 1), 4)

    output = {
        "meaning_categories": meaning["meta"].get("categories", []),
        "macro_stats": {
            "total_surahs": total_surahs,
            "mean_sequential_similarity": round(real_mean_seq_sim, 4),
            "permutation_p_value": p_value,
            "trials": trials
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
