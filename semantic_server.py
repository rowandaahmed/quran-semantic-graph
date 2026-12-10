import json
import os
import re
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


@app.post("/api/semantic-search")
async def semantic_search(req: SemanticQueryRequest):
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

    # 2) استدعاء الذكاء الاصطناعي (Groq) لاستخراج شواهد إضافية عميقة ومفتوحة لأي مفهوم
    system_msg = (
        "You are an expert Quranic semantic scholar, psychologist of religion, and computational linguist. "
        "When given an abstract or psychological concept (such as 'الصلابة النفسية' / psychological resilience, "
        "anxiety regulation, gratitude, justice, or inner peace), decompose the concept into its Quranic semantic "
        "dimensions (steadfastness/صبر, tranquility/سكينة, non-despair/عدم القنوط, inner strength/رباطة الجأش) "
        "and retrieve deeply relevant verses across literal, narrative, and psychological contexts. "
        "Output ONLY valid JSON: {\"title\": \"...\", \"description\": \"...\", "
        "\"matches\": [{\"s\": 2, \"v\": 153, \"score\": 0.95, \"match_type\": \"conceptual_inference\", \"reason\": \"...\"}]}. "
        "All text fields (title, description, reason) MUST be in clear, scholarly Arabic."
    )

    user_prompt = f"""
Query / Concept: "{q_clean}"

Task:
1. Identify 12 to {req.max_results} Quranic verses that deeply represent "{q_clean}" across literal, narrative, psychological, and strategic dimensions.
2. Double-check that every Surah number 's' (1..114) and Verse number 'v' is 100% accurate in the Uthmani Mushaf.
3. Explain the exact semantic connection ('reason') in eloquent Arabic.
"""



    

    groq_models = [
    "openai/gpt-oss-120b",
    ]

    parsed = None
    try:
        client = get_groq_client()
        for model_name in groq_models:
            try:
                completion = client.chat.completions.create(
                    model=model_name,
                    messages=[
                        {"role": "system", "content": system_msg},
                        {"role": "user", "content": user_prompt},
                    ],
                    response_format={"type": "json_object"},
                    temperature=0.0,
                )
                parsed = extract_json_object(completion.choices[0].message.content)
                print(f"[Groq Success] Query='{q_clean}' | Model={model_name}")
                break
            except Exception as m_exc:
                print(f"[Groq Retry] {model_name}: {m_exc}")
                continue
    except Exception as exc:
        print(f"[Groq Unavailable] {exc}")

    if parsed:
        raw_list = parsed.get("matches") or parsed.get("verses") or []
        for item in raw_list:
            if len(verified_matches) >= req.max_results:
                break
            try:
                if "ref" in item and ":" in str(item["ref"]):
                    s_str, v_str = str(item["ref"]).split(":", 1)
                    s_id, v_id = int(s_str), int(v_str)
                else:
                    s_id = int(item.get("s") or item.get("surah"))
                    v_id = int(item.get("v") or item.get("verse"))
            except (ValueError, TypeError):
                continue

            ref = f"{s_id}:{v_id}"
            if ref in seen_refs or ref not in VERSES_MAP:
                continue
            seen_refs.add(ref)

            m_type = item.get("match_type", "conceptual_inference")
            if m_type not in ("conceptual_inference", "lexical_expansion"):
                m_type = "conceptual_inference"

            built = build_match_item(
                ref,
                min(0.95, max(0.55, float(item.get("score", 0.84)))),
                m_type,
                item.get("reason", ""),
            )
            if built:
                verified_matches.append(built)

    result_payload = {
        "query": q_clean,
        "title": (parsed or {}).get("title") or q_clean,
        "description": (parsed or {}).get("description")
        or f"تحليل دلالي شامل للشواهد المباشرة والاستنتاجية المرتبطة بمفهوم «{q_clean}».",
        "matches": verified_matches[:req.max_results],
    }

    if result_payload["matches"]:
        SEMANTIC_CACHE[cache_key] = result_payload
    return result_payload


app.mount("/", StaticFiles(directory=str(BASE_DIR), html=True), name="static")

if __name__ == "__main__":
    uvicorn.run("semantic_server:app", host="127.0.0.1", port=8080, reload=True)