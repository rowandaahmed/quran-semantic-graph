import json
import re
from collections import defaultdict

# تعريف المحاور المفاهيمية الحديثة وربطها بالدلالات القرآنية والاستنتاجية
CONCEPTUAL_ONTOLOGY = [
    {
        "id": "intelligence_recon",
        "title": "الاستخبارات والاستطلاع وجمع المعلومات",
        "keywords": ["مخابرات", "استخبارات", "استطلاع", "تجسس", "معلومات", "رصد", "تحري", "استكشاف", "امن", "أمن"],
        "description": "الآيات التي تتناول جمع المعلومات الميدانية، التحقق من الأخبار، المراقبة السرية، وأخذ الحيطة الأمنية.",
        "curated_verses": [
            {
                "ref": "27:22",
                "relevance": 0.98,
                "reason": "تقرير استخباراتي ميداني متكامل نقله الهدهد عن مملكة سبأ (الإحاطة بالمعلومات الخفية والإتيان بنبأ يقين)."
            },
            {
                "ref": "27:23",
                "relevance": 0.94,
                "reason": "تفصيل العناصر الاستخباراتية: تحديد القيادة (امرأة تملكهم)، القدرات اللوجستية والمادية، وموقع القوة (عرش عظيم)."
            },
            {
                "ref": "27:28",
                "relevance": 0.95,
                "reason": "تكتيك اختبار ردود الفعل (إلقاء الرسالة ثم الانسحاب للمراقبة عن بعد: فتولّ عنهم فانظر ماذا يرجعون)."
            },
            {
                "ref": "12:67",
                "relevance": 0.96,
                "reason": "إجراء أمني وقائي للتمويه وتشتيت الانتباه (الدخول من أبواب متفرقة بدل باب واحد لتجنب الرصد)."
            },
            {
                "ref": "28:11",
                "relevance": 0.95,
                "reason": "المراقبة والتتبع السري عن بُعد دون إثارة انتباه الهدف (فبصرت به عن جنب وهم لا يشعرون)."
            },
            {
                "ref": "18:19",
                "relevance": 0.93,
                "reason": "بروتوكول التخفي والعمل السري عند الدخول إلى منطقة غير آمنة (وليتلطف ولا يشعرن بكم أحدا)."
            },
            {
                "ref": "81:17",
                "relevance": 0.89,
                "reason": "دلالة العسعسة: طواف الحرس الليلي واستطلاع الظلام ومراقبة التحركات الخفية."
            },
            {
                "ref": "49:6",
                "relevance": 0.92,
                "reason": "التحقق الاستخباراتي من موثوقية المصدر قبل اتخاذ القرار لتجنب التضليل المعلوماتي (فتبينوا)."
            },
            {
                "ref": "4:71",
                "relevance": 0.91,
                "reason": "إدارة التحرك الميداني واليقظة الاستباقية (خذوا حذركم فانفروا ثبات أو انفروا جميعا)."
            },
            {
                "ref": "4:102",
                "relevance": 0.90,
                "reason": "تأمين المواقع الحساسة أثناء أداء المهام وتناوب الحراسة واليقظة الدائمة."
            }
        ],
        "semantic_stems": ["حذر", "رقب", "بصر", "نبا", "شعر", "لطف", "عسعس", "تجسس", "خفي", "كتم", "سر"]
    },
    {
        "id": "crisis_management",
        "title": "إدارة الأزمات والتخطيط الاستراتيجي",
        "keywords": ["ازمة", "أزمة", "تخطيط", "استراتيجية", "اقتصاد", "ادارة", "إدارة", "توفير", "موارد", "طوارئ"],
        "description": "الآيات المتعلقة بالتخطيط طويل المدى، إدارة الموارد في سنوات الرخاء لمواجهة الشدائد، واتخاذ القرار في الأزمات.",
        "curated_verses": [
            {
                "ref": "12:47",
                "relevance": 0.98,
                "reason": "خطة استراتيجية سبعية للإنتاج المكثف والتخزين الاحتياطي لمواجهة أزمة الجفاف القادمة."
            },
            {
                "ref": "12:48",
                "relevance": 0.96,
                "reason": "إدارة الاستهلاك أثناء الأزمة مع الحفاظ على نسبة استثمارية للبذور (إلا قليلا مما تحصنون)."
            },
            {
                "ref": "12:55",
                "relevance": 0.93,
                "reason": "تولي إدارة الموارد الحيوية بناءً على الكفاءة التخصصية والأمانة (حفيظ عليم)."
            },
            {
                "ref": "18:79",
                "relevance": 0.91,
                "reason": "إدارة المخاطر وتقديم أخف الضررين لحماية الأصل الاستراتيجي من المصادرة."
            },
            {
                "ref": "27:32",
                "relevance": 0.90,
                "reason": "تفعيل مجلس الشورى الاستشاري عند وقوع أزمة سيادية كبرى قبل حسم القرار."
            }
        ],
        "semantic_stems": ["دبر", "قدر", "حفظ", "خزن", "حصد", "شاور", "عزم", "صلح"]
    },
    {
        "id": "negotiation_diplomacy",
        "title": "التفاوض والدبلوماسية والإقناع",
        "keywords": ["تفاوض", "دبلوماسية", "حوار", "اقناع", "إقناع", "خطاب", "سياسة", "وساطة", "صلح"],
        "description": "الآيات التي تبرز مهارات الحوار الهادئ، كسب الطرف الآخر، وإدارة المراسلات الدبلوماسية.",
        "curated_verses": [
            {
                "ref": "20:44",
                "relevance": 0.97,
                "reason": "قاعدة الخطاب الدبلوماسي الفعّال: اللين في القول لفتح باب الاستجابة وتقليل المقاومة."
            },
            {
                "ref": "27:29",
                "relevance": 0.95,
                "reason": "أدب التعامل مع الرسائل الدبلوماسية الرفيعة وتقدير مصدرها (إني ألقي إلي كتاب كريم)."
            },
            {
                "ref": "27:35",
                "relevance": 0.94,
                "reason": "استخدام الهدايا الدبلوماسية كأداة جسّ نبض لاختبار نوايا الطرف المقابل."
            },
            {
                "ref": "16:125",
                "relevance": 0.96,
                "reason": "منهجية الإقناع المتدرج: الحكمة، الموعظة الحسنة، والجدال بالتي هي أحسن."
            },
            {
                "ref": "41:34",
                "relevance": 0.93,
                "reason": "تحويل الخصومة الحادة إلى تحالف دبلوماسي عبر الاستجابة الإيجابية المدروسة."
            }
        ],
        "semantic_stems": ["حور", "جدل", "لين", "حكم", "رسل", "صلح", "عهد", "قول"]
    },
    {
        "id": "psychological_resilience",
        "title": "الصلابة النفسية وإدارة الضغوط",
        "keywords": ["نفسية", "ضغوط", "قلق", "اكتئاب", "حزن", "طمانينة", "طمأنينة", "توازن", "هدوء", "صدمة"],
        "description": "الآيات التي تعالج التوتر النفسي، الحزن، وبناء السكينة الداخلية والثبات عند الشدائد.",
        "curated_verses": [
            {
                "ref": "13:28",
                "relevance": 0.98,
                "reason": "الارتباط المباشر بين الاستقرار النفسي والطمأنينة والذكر الواعي."
            },
            {
                "ref": "94:5",
                "relevance": 0.96,
                "reason": "إعادة التأطير المعرفي للأزمات: اقتران العسر باليسر وعدم انفكاكهما."
            },
            {
                "ref": "12:86",
                "relevance": 0.95,
                "reason": "التفريغ الانفعالي الصحي وتوجيه الشكوى إلى الله مع الحفاظ على الأمل المعرفي."
            },
            {
                "ref": "3:139",
                "relevance": 0.94,
                "reason": "معالجة الوهن النفسي والحزن بعد الإخفاق واستعادة الثقة الذاتية."
            },
            {
                "ref": "2:286",
                "relevance": 0.93,
                "reason": "مبدأ التناسب بين التكليف والطاقة النفسية والذهنية للإنسان."
            }
        ],
        "semantic_stems": ["طمان", "سكن", "حزن", "خوف", "صبر", "شرح", "ثبت", "وهن"]
    }
]

def normalize_ar(text):
    return re.sub(r"[\u064B-\u065F\u0670\u0640]", "", text or "").replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ى", "ي").strip()

def build_semantics():
    with open("data/quran_index.json", "r", encoding="utf-8") as f:
        qdata = json.load(f)

    verses_map = qdata["verses"]
    surahs_map = qdata["surahs"]
    stems_map = qdata["stems"]

    # فهرسة سريعة للوسوم الصرفية لكل آية
    verse_morph = defaultdict(list)
    for stem, occs in stems_map.items():
        for o in occs:
            verse_morph[f"{o['s']}:{o['v']}"].append(o)

    enriched_concepts = []

    for concept in CONCEPTUAL_ONTOLOGY:
        seen_refs = set()
        results = []

        # 1. إضافة الآيات الاستنتاجية الدقيقة أولاً
        for item in concept["curated_verses"]:
            ref = item["ref"]
            if ref not in verses_map:
                continue
            s_id, v_id = map(int, ref.split(":"))
            seen_refs.add(ref)
            occs = verse_morph.get(ref, [])
            tags = list({o.get("tag") for o in occs if o.get("tag")})[:4]
            results.append({
                "s": s_id,
                "v": v_id,
                "ref": ref,
                "surah_name": surahs_map.get(str(s_id), f"سورة {s_id}"),
                "text": verses_map[ref],
                "score": item["relevance"],
                "match_type": "conceptual_inference",
                "reason": item["reason"],
                "morph_tags": tags
            })

        # 2. توسيع دلالي آلي عبر الجذور المرتبطة في MASAQ
        for st in concept.get("semantic_stems", []):
            norm_st = normalize_ar(st)
            for stem_key, occs in stems_map.items():
                if stem_key == norm_st or norm_st in stem_key:
                    for o in occs:
                        ref = f"{o['s']}:{o['v']}"
                        if ref in seen_refs or ref not in verses_map:
                            continue
                        seen_refs.add(ref)
                        v_occs = verse_morph.get(ref, [])
                        tags = list({x.get("tag") for x in v_occs if x.get("tag")})[:4]
                        results.append({
                            "s": o["s"],
                            "v": o["v"],
                            "ref": ref,
                            "surah_name": surahs_map.get(str(o["s"]), f"سورة {o['s']}"),
                            "text": verses_map[ref],
                            "score": 0.78,
                            "match_type": "semantic_expansion",
                            "reason": f"ارتباط دلالي عبر الحقل المعجمي للجذع «{o['stem']}» ({o.get('tag', '')}).",
                            "morph_tags": tags
                        })
                        if len(results) >= 35:
                            break
                if len(results) >= 35:
                    break

        results.sort(key=lambda x: x["score"], reverse=True)
        enriched_concepts.append({
            "id": concept["id"],
            "title": concept["title"],
            "keywords": [normalize_ar(k) for k in concept["keywords"]],
            "raw_keywords": concept["keywords"],
            "description": concept["description"],
            "matches": results[:28]
        })

    output = {
        "version": "1.0",
        "concepts": enriched_concepts
    }

    with open("data/quran_semantics.json", "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(f"SUCCESS: Built data/quran_semantics.json with {len(enriched_concepts)} conceptual domains!")

if __name__ == "__main__":
    build_semantics()
