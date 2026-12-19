import json
import os
import re
import time
from pathlib import Path

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from groq import Groq
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
INDEX_PATH = DATA_DIR / "quran_index.json"

# تحميل متغيرات .env تلقائياً إن وُجد
ENV_PATH = BASE_DIR / ".env"
if ENV_PATH.exists():
    for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))

app = FastAPI(title="MASAQ Quranic Semantic AI Server (Smart Hybrid)")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

with open(INDEX_PATH, "r", encoding="utf-8") as f:
    QURAN_INDEX = json.load(f)

VERSES_MAP = QURAN_INDEX.get("verses", {})
SURAHS_MAP = QURAN_INDEX.get("surahs", {})

VERSE_MORPH_TAGS = {}
for stem, occs in QURAN_INDEX.get("stems", {}).items():
    for occ in occs:
        ref = f"{occ['s']}:{occ['v']}"
        if ref not in VERSE_MORPH_TAGS:
            VERSE_MORPH_TAGS[ref] = set()
        if occ.get("tag"):
            VERSE_MORPH_TAGS[ref].add(occ["tag"])

SEMANTIC_CACHE = {}

# قاعدة الشواهد المحورية الموثقة لكل حقل دلالي (تضمن الشمول والدقة الاستنتاجية)
CURATED_CONCEPT_ANCHORS = {
    "security": [
        ("106:4", 0.98, "conceptual_inference", "الربط بين الأمن من الخوف والاستقرار الاقتصادي كركيزة أساسية للأمن القومي والمجتمعي."),
        ("6:82", 0.97, "conceptual_inference", "تحقيق الأمن الشامل والطمأنينة لمن أخلص عمله ولم يخلطه بظلم أو عدوان."),
        ("12:67", 0.96, "conceptual_inference", "تدبير أمني وقائي بتوجيه سيدنا يعقوب أبناءه للدخول من أبواب متفرقة لتقليل المخاطر وتشتيت الرصد."),
        ("28:11", 0.96, "conceptual_inference", "المراقبة السرية والاستطلاع الدقيق عن بُعد دون إثارة انتباه الخصم (فَبَصُرَتْ بِهِ عَن جُنُبٍ وَهُمْ لَا يَشْعُرُونَ)."),
        ("18:19", 0.95, "conceptual_inference", "إجراءات التخفي وأمن المعلومات والكتمان الميداني (وَلْيَتَلَطَّفْ وَلَا يُشْعِرَنَّ بِكُمْ أَحَدًا)."),
        ("4:71", 0.94, "conceptual_inference", "الأمر باليقظة الدائمة وأخذ الحيطة والحذر الاستباقي (خُذُوا حِذْرَكُمْ)."),
        ("4:83", 0.93, "conceptual_inference", "أمن المعلومات وإدارة الشائعات في أوقات الأمن والخوف بردّ الأخبار إلى أولي الأمر والاختصاص."),
        ("13:11", 0.92, "conceptual_inference", "الحفظ والحماية المحيطة بالإنسان من أمامه ومن خلفه بأمر الله."),
        ("24:55", 0.91, "conceptual_inference", "التحول الاستراتيجي من حالة الخوف والتهديد إلى حالة الأمن والتمكين والاستقرار."),
        ("12:5", 0.97, "conceptual_inference", "أمن المعلومات والكتمان الوقائي (OPSEC): حجب المعلومة الاستراتيجية عن غير أهلها درءاً للكيد والاستهداف الداخلي (لَا تَقْصُصْ رُؤْيَاكَ عَلَىٰ إِخْوَتِكَ)."),
        ("2:126", 0.90, "lexical_expansion", "تأسيس المدن الآمنة كبيئة حاضنة للاستقرار والرزق."),
    ],
    "space": [
        ("51:47", 0.98, "conceptual_inference", "الإشارة القرآنية الصريحة إلى اتساع الكون والفضاء المستمر (وَإِنَّا لَمُوسِعُونَ)."),
        ("21:33", 0.97, "conceptual_inference", "حركة الأجرام السماوية في مداراتها وأفلاكها الفضائية بدقة وانسيابية (كُلٌّ فِي فَلَكٍ يَسْبَحُونَ)."),
        ("36:40", 0.96, "conceptual_inference", "انتظام المدارات الكونية ومنع التصادم بين الشمس والقمر في الفضاء."),
        ("55:33", 0.96, "conceptual_inference", "تحدي النفاذ عبر أقطار السماوات والأرض وربطه بالسلطان العلمي والتقني."),
        ("15:16", 0.94, "lexical_expansion", "توزيع البروج والمجموعات النجمية في بناء السماء."),
        ("67:3", 0.93, "conceptual_inference", "إحكام البناء الكوني وطبقات السماوات السبع وخلوها من التفاوت والخلل."),
        ("86:11", 0.91, "conceptual_inference", "الغلاف الجوي والسماء ذات الرجع التي تحمي الأرض وتعيد النافع إليها."),
        ("21:32", 0.90, "conceptual_inference", "جعل السماء سقفاً محفوظاً يحمي الحياة على الأرض من إشعاعات الفضاء ونيازكه."),
        ("32:5", 0.93, "conceptual_inference", "حركة الأمر بين السماء والأرض والعروج إليه في يوم مقداره ألف سنة: مسافات وأزمنة كونية تختلف عن مقاييس البشر."),
        ("70:4", 0.92, "conceptual_inference", "عروج الملائكة والروح في يوم مقداره خمسون ألف سنة، إشارة إلى اتساع المسافات الكونية."),
        ("21:30", 0.92, "conceptual_inference", "السماوات والأرض كانتا رتقاً ففتقتا: أصل واحد للكون ثم انفصال."),
        ("41:11", 0.91, "conceptual_inference", "السماء في أول خلقها دخان، وصف لحالة الكون المبكرة."),
        ("34:2", 0.89, "lexical_expansion", "علم الله بما ينزل من السماء وما يعرج فيها: حركة دائمة بين الأرض والفضاء."),
        ("22:47", 0.88, "conceptual_inference", "نسبية الزمن: يوم عند الله كألف سنة مما نعد."),
    ],

    "resilience": [
        ("2:153", 0.98, "conceptual_inference", "الاستعانة بالصبر والصلاة كدعامتين أساسيتين للثبات النفسي والاتزان أمام الشدائد."),
        ("3:139", 0.97, "conceptual_inference", "النهي عن الوهن والحزن وتأكيد العلو المعنوي والنفسي لأصحاب الإيمان عند الابتلاء."),
        ("18:14", 0.96, "conceptual_inference", "رباطة الجأش والثبات المبدئي عند الوقوف في وجه الضغط والابتلاء (وَرَبَطْنَا عَلَىٰ قُلُوبِهِمْ)."),
        ("9:40", 0.95, "conceptual_inference", "السكينة والطمأنينة الداخلية في لحظات الخطر والمطاردة (لَا تَحْزَنْ إِنَّ اللَّهَ مَعَنَا)."),
        ("13:28", 0.95, "conceptual_inference", "الطمأنينة النفسية والسكينة القلبية (أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ)."),
        ("3:146", 0.94, "conceptual_inference", "الصمود النفسي وعدم الوهن أو الاستكانة لما يصيب الإنسان في مسيرته."),
        ("2:250", 0.93, "conceptual_inference", "الدعاء بالصبر وتثبيت الأقدام عند مواجهة التحديات والخصوم."),
        ("11:115", 0.92, "lexical_expansion", "الثبات على المنهج والصبر على أذى أو تقصير الآخرين دون انكسار."),
        ("94:5", 0.91, "conceptual_inference", "بناء التوقع الإيجابي والمرونة النفسية بأن العسر يقترن باليسر."),
        ("2:286", 0.90, "conceptual_inference", "مراعاة الطاقة النفسية والقدرة البشرية في التكليف وطلب عدم التحميل بما لا يُطاق."),
        ("28:10", 0.97, "conceptual_inference", "تثبيت قلب أم موسى في أشد لحظات الخوف والفقد (لَوْلَا أَن رَّبَطْنَا عَلَىٰ قَلْبِهَا)."),
        ("8:11", 0.95, "conceptual_inference", "الربط على القلوب وتثبيت الأقدام قبل المواجهة، مع الأمنة والطمأنينة."),
        ("3:200", 0.94, "conceptual_inference", "الصبر والمصابرة والمرابطة: استمرار الثبات وتجديده لا لحظة واحدة."),
        ("33:22", 0.93, "conceptual_inference", "الشدة تزيد المؤمنين إيماناً وتسليماً بدل الانهيار."),
        ("3:173", 0.93, "conceptual_inference", "مواجهة التهويل والتخويف بالثقة: حسبنا الله ونعم الوكيل."),
        ("12:86", 0.92, "conceptual_inference", "التعبير عن الألم وبثه إلى الله مع بقاء الأمل، دون يأس."),
        ("48:4", 0.91, "conceptual_inference", "إنزال السكينة في القلوب سبباً لزيادة الثبات والإيمان."),
        ("2:155", 0.91, "conceptual_inference", "الابتلاء بالخوف والجوع والنقص سنة، وبشارة الصابرين."),
    ],
}

# ربط المرادفات العربية والتركية والإنجليزية بنفس الحقول
CONCEPT_ALIASES = {
    "security": "security",
    "الامن": "security",
    "امن": "security",
    "امان": "security",
    "الامان": "security",
    "مخابرات": "security",
    "استخبارات": "security",
    "intelligence": "security",
    "safety": "security",
    "guvenlik": "security",
    "space": "space",
    "الفضاء": "space",
    "فضاء": "space",
    "فلك": "space",
    "الكون": "space",
    "cosmos": "space",
    "astronomy": "space",
    "uzay": "space",
    "resilience": "resilience",
    "الصلابة النفسية": "resilience",
    "صلابة نفسية": "resilience",
    "الصلابه النفسيه": "resilience",
    "المرونة النفسية": "resilience",
    "مرونة نفسية": "resilience",
    "الصبر": "resilience",
    "صبر": "resilience",
    "السكينة": "resilience",
    "سكينة": "resilience",
    "الطمأنينة": "resilience",
    "طمانينة": "resilience",
    "ثبات": "resilience",
    "الثبات": "resilience",
    "psychological resilience": "resilience",
    "mental resilience": "resilience",
    "psikolojik dayaniklilik": "resilience",
}


class SemanticQueryRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=200)
    max_results: int = Field(default=18, ge=5, le=35)


def get_groq_client() -> Groq:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY missing")
    return Groq(api_key=api_key)



def norm_ar(t: str) -> str:
    t = re.sub(r"[\u064B-\u065F\u0670\u0640]", "", t or "")
    return t.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ى", "ي").strip()


def normalize_query_key(q: str) -> str:
    cleaned = norm_ar(q).lower()
    tokens = [
        t[2:] if (len(t) > 3 and t.startswith("ال")) else t
        for t in cleaned.split()
    ]
    return " ".join(tokens).strip()

def extract_json_object(raw_text: str) -> dict:
    cleaned = re.sub(r"<think>.*?</think>", "", raw_text or "", flags=re.DOTALL).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if match:
            return json.loads(match.group(0))
        raise


def norm_for_match(t: str) -> str:
    t = norm_ar(t)
    t = re.sub(r"[^\u0621-\u064A ]", " ", t)
    t = t.replace("ة", "ه").replace("ى", "ي").replace("ؤ", "و").replace("ئ", "ي").replace("ء", "")
    return re.sub(r"\s+", " ", t).strip()


NORM_VERSES = {ref: norm_for_match(txt) for ref, txt in VERSES_MAP.items()}


def locate_verse(ref: str, quote: str):
    """يتحقق من أن المقطع المقتبس موجود فعلاً في الآية المذكورة.
    إن كان رقم الآية خاطئاً نبحث عن المقطع في المصحف كله ونصحح الرقم،
    وإن لم يوجد المقطع أو كان عاماً جداً (يتكرر كثيراً) نستبعد الشاهد."""
    q = norm_for_match(quote or "")
    if len(q.split()) < 2 or len(q) < 8:
        return None
    if ref in NORM_VERSES and q in NORM_VERSES[ref]:
        return ref
    hits = [r for r, t in NORM_VERSES.items() if q in t]
    if not hits or len(hits) > 3:
        return None
    claimed_s = ref.split(":")[0]
    same_surah = [r for r in hits if r.split(":")[0] == claimed_s]
    return (same_surah or hits)[0]


def ask_llm_for_verses(concept: str, count: int = 16):
    """يطلب من النموذج شواهد مع مقطع حرفي من كل آية، ثم يتحقق منها آلياً."""
    system_msg = (
        "You are an expert Quranic scholar and computational linguist. The user gives a concept in any language "
        "(Arabic, English, Turkish...), often a modern idea (technology, psychology, economics, environment, society). "
        "First understand what the concept means, then find Quranic verses that genuinely relate to it, literally or "
        "by clear conceptual inference. Never force weak links. "
        "Output ONLY a JSON object, no markdown: "
        '{"title_ar": "Arabic name of the concept", "title_en": "English name", '
        '"description_ar": "one sentence in Arabic", '
        '"matches": [{"s": 21, "v": 33, "quote": "كل في فلك يسبحون", "match_type": "conceptual_inference", '
        '"score": 0.9, "reason": "one scholarly Arabic sentence"}]}. '
        "quote MUST be 3 to 6 consecutive words copied exactly from that verse (Arabic). "
        "match_type is lexical_expansion when the verse uses the concept's own words, otherwise conceptual_inference."
    )
    user_prompt = f'Concept: "{concept}". Give {count} of the most relevant verses, strongest first.'
    client = get_groq_client()
    last_exc = None
    for attempt in range(3):
        try:
            completion = client.chat.completions.create(
                model="openai/gpt-oss-120b",
                messages=[
                    {"role": "system", "content": system_msg},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.2 + attempt * 0.1,
                max_completion_tokens=5000,
                reasoning_effort="low",
            )
            content = completion.choices[0].message.content or ""
            if not content.strip():
                raise ValueError(f"empty response ({completion.choices[0].finish_reason})")
            return extract_json_object(content)
        except Exception as exc:
            last_exc = exc
            print(f"[Groq Retry {attempt + 1}] {exc}")
            if "rate_limit" in str(exc) or "413" in str(exc) or "429" in str(exc):
                time.sleep(20)
    raise last_exc


# ==========================================
# بحث دلالي موثوق: الذكاء الاصطناعي لا يكتب أرقام الآيات من ذاكرته،
# بل يقترح كلمات قرآنية، ونسترجع نحن الآيات الحقيقية من المدونة،
# ثم يختار منها الأنسب ويشرح الصلة.
# ==========================================
NORM_STEMS = {}
for _stem, _occs in QURAN_INDEX.get("stems", {}).items():
    key = norm_for_match(_stem)
    if key:
        NORM_STEMS.setdefault(key, set()).update(f"{o['s']}:{o['v']}" for o in _occs)


def llm_json(system_msg: str, user_prompt: str, max_tokens: int = 3000):
    client = get_groq_client()
    last_exc = None
    for attempt in range(4):
        try:
            completion = client.chat.completions.create(
                model="openai/gpt-oss-120b",
                messages=[
                    {"role": "system", "content": system_msg},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.2,
                max_completion_tokens=max_tokens,
                reasoning_effort="low",
            )
            content = completion.choices[0].message.content or ""
            if not content.strip():
                raise ValueError(f"empty response ({completion.choices[0].finish_reason})")
            return extract_json_object(content)
        except Exception as exc:
            last_exc = exc
            print(f"[Groq Retry {attempt + 1}] {str(exc)[:160]}")
            if any(k in str(exc) for k in ("rate_limit", "413", "429")):
                time.sleep(25)
    raise last_exc


def plan_concept(query: str) -> dict:
    system_msg = (
        "You map a concept given in any language (often a modern idea, acronym or English word) to Quranic Arabic vocabulary. "
        "Interpret the query as the modern concept the user most likely means (e.g. 'nasa' = the space agency, so space exploration). "
        'Output ONLY JSON: {"title_ar": "...", "title_en": "...", "description_ar": "one Arabic sentence", '
        '"keywords": ["8 to 15 Arabic words as they appear in the Quran, without diacritics, e.g. سماء, فلك, نجم"], '
        '"phrases": ["3 to 6 short Quranic phrases without diacritics, 2-4 words each"]}'
    )
    return llm_json(system_msg, f'Query: "{query}"', 1500)


def retrieve_candidates(keywords, phrases, limit: int = 36):
    scores = {}
    total = max(len(VERSES_MAP), 1)
    for kw in keywords or []:
        k = norm_for_match(kw)
        if not k:
            continue
        refs = set(NORM_STEMS.get(k, set()))
        if not refs and len(k) >= 3:
            refs = {r for r, t in NORM_VERSES.items() if f" {k}" in f" {t}"}
        if not refs or len(refs) > 400:
            continue
        weight = 1.0 + (1.0 - len(refs) / total) * 2 - min(len(refs), 200) / 200
        for r in refs:
            scores[r] = scores.get(r, 0) + weight
    for ph in phrases or []:
        p = norm_for_match(ph)
        if len(p.split()) < 2:
            continue
        for r, t in NORM_VERSES.items():
            if p in t:
                scores[r] = scores.get(r, 0) + 3
    ranked = sorted(scores.items(), key=lambda kv: -kv[1])[:limit]
    return [r for r, _ in ranked]


def select_verses(concept: str, title_ar: str, candidates, count: int = 14):
    if not candidates:
        return []
    lines = []
    for r in candidates:
        words = VERSES_MAP[r].split()
        lines.append(f"{r} | {' '.join(words[:28])}{' …' if len(words) > 28 else ''}")
    system_msg = (
        "You are an expert Quranic scholar. From the numbered candidate verses ONLY, choose the ones that genuinely relate "
        "to the concept, literally or by clear conceptual inference, strongest first. Skip weak or forced links. "
        'Output ONLY JSON: {"matches": [{"ref": "21:33", "score": 0.9, "match_type": "conceptual_inference", '
        '"reason": "..."}]}. '
        "reason: one short, precise sentence in modern standard Arabic WITHOUT diacritics (no tashkeel), "
        "explaining how the verse relates to the concept. Do not quote the verse, do not repeat its words at length, "
        "do not invent facts. "
        "match_type is lexical_expansion when the verse uses the concept's own vocabulary, otherwise conceptual_inference."
    )
    user_prompt = f'Concept: "{concept}" ({title_ar}). Choose up to {count} verses.\n\n' + "\n".join(lines)
    parsed = llm_json(system_msg, user_prompt, 3000)
    allowed = set(candidates)
    out = []
    for item in parsed.get("matches") or []:
        ref = str(item.get("ref", "")).strip()
        if ref not in allowed or any(m["ref"] == ref for m in out):
            continue
        m_type = item.get("match_type", "conceptual_inference")
        if m_type not in ("conceptual_inference", "lexical_expansion"):
            m_type = "conceptual_inference"
        try:
            score = float(item.get("score", 0.84))
        except (TypeError, ValueError):
            score = 0.84
        built = build_match_item(ref, min(0.95, max(0.55, score)), m_type, item.get("reason", ""))
        if built:
            out.append(built)
    return out


def verified_matches_from(parsed: dict, limit: int, seen: set):
    out = []
    for item in (parsed or {}).get("matches") or []:
        if len(out) >= limit:
            break
        try:
            claimed = f"{int(item.get('s'))}:{int(item.get('v'))}"
        except (TypeError, ValueError):
            claimed = ""
        ref = locate_verse(claimed, item.get("quote", ""))
        if not ref or ref in seen:
            continue
        seen.add(ref)
        m_type = item.get("match_type", "conceptual_inference")
        if m_type not in ("conceptual_inference", "lexical_expansion"):
            m_type = "conceptual_inference"
        try:
            score = float(item.get("score", 0.84))
        except (TypeError, ValueError):
            score = 0.84
        built = build_match_item(ref, min(0.95, max(0.55, score)), m_type, item.get("reason", ""))
        if built:
            out.append(built)
    return out


def build_match_item(ref: str, score: float, match_type: str, reason: str):
    if ref not in VERSES_MAP:
        return None
    s_id, v_id = map(int, ref.split(":"))
    morph_tags = sorted(list(VERSE_MORPH_TAGS.get(ref, [])))[:6]
    return {
        "ref": ref,
        "s": s_id,
        "v": v_id,
        "surah_name": SURAHS_MAP.get(str(s_id), f"سورة {s_id}"),
        "text": VERSES_MAP[ref],
        "score": round(score, 2),
        "match_type": match_type,
        "reason": reason,
        "morph_tags": morph_tags,
    }


# المفاهيم الجاهزة: أي صيغة للمفهوم (عربية، إنجليزية، أو إنجليزية معرّبة) تعطي النتيجة نفسها
OFFLINE_PATH = BASE_DIR / "data" / "semantic_offline.json"
CANON_CACHE = {}


def load_ready_concepts():
    try:
        return json.loads(OFFLINE_PATH.read_text(encoding="utf-8")).get("concepts", [])
    except Exception:
        return []


READY_CONCEPTS = load_ready_concepts()


def find_ready_concept(*names):
    keys = {normalize_query_key(n) for n in names if n}
    keys.discard("")
    if not keys:
        return None
    for c in READY_CONCEPTS:
        aliases = {normalize_query_key(a) for a in [c.get("title"), c.get("title_en"), *(c.get("aliases") or [])] if a}
        if keys & aliases and c.get("matches"):
            return c
    # خطأ بحرف واحد، مثل «ناست» بدل «ناسا»
    for c in READY_CONCEPTS:
        aliases = {normalize_query_key(a) for a in [c.get("title"), c.get("title_en"), *(c.get("aliases") or [])] if a}
        for k in keys:
            for al in aliases:
                if len(k) >= 4 and len(al) >= 4 and abs(len(k) - len(al)) <= 1 and edit_distance(k, al) <= 1 and c.get("matches"):
                    return c
    return None


def edit_distance(a, b):
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def _unused():
    return None


def ready_payload(q_clean, c):
    return {"query": q_clean, "title": c.get("title"), "description": c.get("description"), "matches": c.get("matches")}


@app.post("/api/semantic-search")
def semantic_search(req: SemanticQueryRequest):
    q_clean = req.query.strip()
    cache_key = f"{normalize_query_key(q_clean)}:{req.max_results}"
    if cache_key in SEMANTIC_CACHE:
        return SEMANTIC_CACHE[cache_key]

    q_norm = norm_ar(q_clean).lower()
    canonical_key = CONCEPT_ALIASES.get(q_norm) or CONCEPT_ALIASES.get(q_clean.lower())

    verified_matches = []
    seen_refs = set()

    # 1) إضافة الشواهد المحورية الموثقة أولاً إذا طابق الاستعلام حقلاً معرفياً
    if canonical_key and canonical_key in CURATED_CONCEPT_ANCHORS:
        for ref, score, m_type, reason in CURATED_CONCEPT_ANCHORS[canonical_key]:
            item = build_match_item(ref, score, m_type, reason)
            if item and ref not in seen_refs:
                seen_refs.add(ref)
                verified_matches.append(item)

    # 2) الذكاء الاصطناعي يحدد مفردات المفهوم، ونسترجع الآيات من المدونة ثم يختار منها
    parsed = None
    ready = find_ready_concept(q_clean)
    if ready:
        payload = ready_payload(q_clean, ready)
        SEMANTIC_CACHE[cache_key] = payload
        return payload
    try:
        parsed = plan_concept(q_clean)
        # نوحّد الصيغ المختلفة على اسم المفهوم بالإنجليزية والعربية
        ready = find_ready_concept(parsed.get("title_en"), parsed.get("title_ar"))
        if ready:
            payload = ready_payload(q_clean, ready)
            SEMANTIC_CACHE[cache_key] = payload
            return payload
        canon = normalize_query_key(parsed.get("title_en") or "")
        if canon and canon in CANON_CACHE:
            payload = {**CANON_CACHE[canon], "query": q_clean}
            SEMANTIC_CACHE[cache_key] = payload
            return payload
        candidates = retrieve_candidates(parsed.get("keywords"), parsed.get("phrases"))
        for item in select_verses(q_clean, parsed.get("title_ar", q_clean), candidates, req.max_results):
            if item["ref"] not in seen_refs and len(verified_matches) < req.max_results:
                seen_refs.add(item["ref"])
                verified_matches.append(item)
        print(f"[Semantic] Query='{q_clean}' candidates={len(candidates)} matches={len(verified_matches)}")
    except Exception as exc:
        print(f"[Groq Unavailable] {str(exc)[:200]}")

    result_payload = {
        "query": q_clean,
        "title": (parsed or {}).get("title_ar") or (parsed or {}).get("title") or q_clean,
        "description": (parsed or {}).get("description_ar") or (parsed or {}).get("description")
        or f"تحليل دلالي شامل للشواهد المباشرة والاستنتاجية المرتبطة بمفهوم «{q_clean}».",
        "matches": verified_matches[:req.max_results],
    }

    if result_payload["matches"]:
        SEMANTIC_CACHE[cache_key] = result_payload
        canon_key = normalize_query_key((parsed or {}).get("title_en") or "")
        if canon_key and result_payload.get("matches"):
            CANON_CACHE[canon_key] = result_payload
    return result_payload


# Local development: tell the browser to re-check every file on each load, so
# a rebuilt app.js or data file shows up without a hard refresh.
@app.middleware("http")
async def no_stale_cache(request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-cache"
    return response


app.mount("/", StaticFiles(directory=str(BASE_DIR), html=True), name="static")

if __name__ == "__main__":
    uvicorn.run("semantic_server:app", host="127.0.0.1", port=8080, reload=False)