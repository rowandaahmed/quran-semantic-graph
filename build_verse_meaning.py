"""Classify every verse by meaning, using the verse, its neighbours and
al-Tafsir al-Muyassar (King Fahd Complex, via Tanzil.net) as context.

Each verse gets a share (0-100, summing to 100) for each category below and a
one-sentence reason grounded in the tafsir. Results are cached one file per
verse in data/verse_meaning_cache/ so the run can stop and resume, and are
gathered into data/verse_meaning.json, which build_fingerprint.py reads.

The tafsir text is only model input: it is kept in raw_data/ (not published).

Usage:
    python3 build_verse_meaning.py --sample 2:1-10 1:1-7     # try a few verses
    python3 build_verse_meaning.py --all                     # every verse
"""
import argparse
import json
import os
import re
import sys
import time
from pathlib import Path

BASE = Path(__file__).resolve().parent
TAFSIR_PATH = BASE / "raw_data" / "tafsir_muyassar.txt"
INDEX_PATH = BASE / "data" / "quran_index.json"
CACHE_DIR = BASE / "data" / "verse_meaning_cache"
OUT_PATH = BASE / "data" / "verse_meaning.json"
# Provider and model: Claude by default (set CLAUDE_MODEL to choose another
# Claude model), or Groq with --provider groq.
CLAUDE_MODEL = os.environ.get("CLAUDE_MODEL", "claude-opus-5-5")
GROQ_MODEL = "openai/gpt-oss-120b"
MODEL = CLAUDE_MODEL
PROVIDER = "claude"
PROMPT_VERSION = 3

# Categories after the classical division of the Quran's aims (مقاصد القرآن):
# Ibn Taymiyya's توحيد / قصص / أحكام, detailed by al-Ghazali (جواهر القرآن)
# and al-Suyuti (الإتقان).
CATEGORIES = [
    ("aqida", "عقيدة وتوحيد", "صفات الله ووحدانيته، والإيمان بالغيب والملائكة والكتب والرسل واليوم الآخر"),
    ("kawni", "آيات كونية ونعم", "دلائل الخلق في السماء والأرض والإنسان، وتعداد نعم الله"),
    ("thana", "ثناء وتمجيد", "حمد الله وتسبيحه وتعظيمه"),
    ("qasas", "قصص وأخبار", "أخبار الأنبياء والأمم الماضية والأحداث"),
    ("ahkam", "أحكام وتشريع", "الحلال والحرام والعبادات والمعاملات والحدود"),
    ("wad", "وعد وبشارة", "الترغيب: الجنة والأجر والمغفرة"),
    ("waid", "وعيد وإنذار", "الترهيب: العذاب والنار وعاقبة المكذبين"),
    ("ahwal", "أحوال الناس وأصنافهم", "وصف المؤمنين والكافرين والمنافقين وأعمالهم ومصائرهم في الدنيا (لا صفات الله)"),
    ("jadal", "جدل وحجاج", "الرد على المشركين وأهل الكتاب ومناقشة حججهم"),
    ("mawiza", "موعظة وأمثال", "التوجيه إلى الأخلاق والسلوك، والأمثال المضروبة"),
    ("dua", "دعاء ومناجاة", "دعاء العبد لربه ومناجاته"),
]
KEYS = [k for k, _, _ in CATEGORIES]


def load_env():
    env = BASE / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def load_tafsir():
    tafsir = {}
    for line in TAFSIR_PATH.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^(\d+)\|(\d+)\|(.*)$", line)
        if m:
            tafsir[(int(m.group(1)), int(m.group(2)))] = m.group(3).strip()
    return tafsir


def system_prompt():
    cats = "\n".join(f"- {k}: {name} ({desc})" for k, name, desc in CATEGORIES)
    return (
        "أنت باحث في علوم القرآن. صنّف الآية المطلوبة حسب معناها في سياقها، "
        "معتمداً على التفسير الميسر المرفق، لا على كلمات مفردة فيها.\n"
        "الأصناف:\n" + cats + "\n\n"
        "تنبيهات: الطلب الموجّه إلى الله (مثل اهدنا، ربنا اغفر لنا) دعاء وليس موعظة. "
        "وصف حال فئة من الناس (المتقين، الكافرين، المنافقين) صنف أحوال الناس وليس عقيدة، "
        "إلا إذا كان مضمونه تقرير أصل من أصول الإيمان. "
        "الأمر بعمل تعبدي أو حكم شرعي أحكام، والحث العام على الخلق والسلوك موعظة.\n"
        "وزّع 100 نقطة على الأصناف حسب حضور كل صنف في معنى الآية "
        "(صنف واحد قد يأخذ 100، ولا تعطِ صنفاً نقاطاً إلا إذا كان حاضراً فعلاً). "
        "ثم اكتب سبباً واحداً قصيراً بالعربية يستند إلى التفسير.\n"
        'أعد JSON فقط بهذا الشكل: {"scores": {"aqida": 0, ...كل المفاتيح}, "reason": "..."}. '
        "صفات الله وأسماؤه عقيدة أو ثناء، وليست من أحوال الناس. "
        "اكتب السبب بالعربية فقط، بلا مفاتيح إنجليزية ولا كلمات أجنبية."
    )


def user_prompt(s, v, verses, tafsir, surah_name):
    def vt(vv):
        return verses.get(f"{s}:{vv}")
    parts = [f"سورة {surah_name}، الآية {v}."]
    if vt(v - 1):
        parts.append(f"الآية السابقة ({v - 1}): {vt(v - 1)}")
    parts.append(f"الآية المطلوبة ({v}): {vt(v)}")
    if vt(v + 1):
        parts.append(f"الآية التالية ({v + 1}): {vt(v + 1)}")
    parts.append(f"التفسير الميسر للآية المطلوبة: {tafsir.get((s, v), '')}")
    return "\n".join(parts)


def extract_json(text):
    """The last JSON object in the reply whose scores are not all zero. The
    model sometimes writes a first answer, then corrects it after it."""
    dec, found, i = json.JSONDecoder(), [], 0
    while (i := text.find("{", i)) != -1:
        try:
            obj, end = dec.raw_decode(text, i)
        except ValueError:
            i += 1
            continue
        if isinstance(obj, dict) and "scores" in obj:
            found.append(obj)
        i = end
    good = [o for o in found if any(float(x or 0) > 0 for x in (o.get("scores") or {}).values())]
    if not good:
        raise ValueError("no JSON answer with scores in response")
    return good[-1]


def normalise(scores):
    vals = {k: max(0.0, float(scores.get(k, 0) or 0)) for k in KEYS}
    total = sum(vals.values())
    if not total:
        raise ValueError("all scores are zero")
    pct = {k: round(100 * x / total) for k, x in vals.items()}
    return pct


def classify_claude(client, s, v, verses, tafsir, surah_name):
    # The SDK retries rate limits and server errors itself; we retry only bad JSON.
    last = None
    for attempt in range(3):
        res = client.messages.create(
            model=MODEL,
            max_tokens=16000,
            system=system_prompt(),
            messages=[{"role": "user", "content": user_prompt(s, v, verses, tafsir, surah_name)}],
        )
        if res.stop_reason == "refusal":
            raise RuntimeError(f"refused: {res.stop_details}")
        text = "".join(b.text for b in res.content if b.type == "text")
        try:
            data = extract_json(text)
            return {
                "scores": normalise(data.get("scores", {})),
                "reason": str(data.get("reason", "")).strip(),
                "usage": {"in": res.usage.input_tokens, "out": res.usage.output_tokens},
            }
        except ValueError as exc:
            last = exc
            print(f"  bad JSON for {s}:{v}, retry {attempt + 1}", file=sys.stderr)
    raise last


BATCH_FILE = BASE / "data" / "verse_meaning_batch.json"


def submit_batch(client, pending, verses, tafsir, names):
    """Send every pending verse as one Message Batch (half price, usually < 1 h)."""
    from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
    from anthropic.types.messages.batch_create_params import Request
    reqs = [
        Request(
            custom_id=f"v{s}_{v}",
            params=MessageCreateParamsNonStreaming(
                model=MODEL,
                max_tokens=16000,
                system=system_prompt(),
                messages=[{"role": "user", "content": user_prompt(s, v, verses, tafsir, names.get(str(s), str(s)))}],
            ),
        )
        for s, v in pending
    ]
    batch = client.messages.batches.create(requests=reqs)
    BATCH_FILE.write_text(json.dumps({"id": batch.id, "model": MODEL, "count": len(reqs)}), encoding="utf-8")
    print(f"submitted batch {batch.id} with {len(reqs)} verses")


def collect_batch(client):
    """Save the results of the submitted batch into the cache. Returns True when done."""
    info = json.loads(BATCH_FILE.read_text(encoding="utf-8"))
    batch = client.messages.batches.retrieve(info["id"])
    c = batch.request_counts
    print(f"batch {info['id']}: {batch.processing_status} (done {c.succeeded}, errors {c.errored}, waiting {c.processing})")
    if batch.processing_status != "ended":
        return False
    failed = 0
    for r in client.messages.batches.results(info["id"]):
        s, v = (int(x) for x in r.custom_id[1:].split("_"))
        if r.result.type != "succeeded":
            failed += 1
            continue
        msg = r.result.message
        try:
            data = extract_json("".join(b.text for b in msg.content if b.type == "text"))
            rec = {
                "scores": normalise(data.get("scores", {})),
                "reason": str(data.get("reason", "")).strip(),
                "usage": {"in": msg.usage.input_tokens, "out": msg.usage.output_tokens},
                "batch": True,
            }
        except ValueError:
            failed += 1
            continue
        (CACHE_DIR / f"{s:03d}_{v:03d}.json").write_text(json.dumps(
            {"s": s, "v": v, "prompt_version": PROMPT_VERSION, "model": info["model"], **rec},
            ensure_ascii=False), encoding="utf-8")
    print(f"saved results; {failed} verses failed (re-run to retry them one by one)")
    BATCH_FILE.unlink()
    return True


def classify(client, s, v, verses, tafsir, surah_name):
    if PROVIDER == "claude":
        return classify_claude(client, s, v, verses, tafsir, surah_name)
    last = None
    for attempt in range(4):
        try:
            res = client.chat.completions.create(
                model=MODEL,
                messages=[
                    {"role": "system", "content": system_prompt()},
                    {"role": "user", "content": user_prompt(s, v, verses, tafsir, surah_name)},
                ],
                temperature=0,
                max_completion_tokens=2000,
                reasoning_effort="low",
            )
            data = extract_json(res.choices[0].message.content or "")
            return {"scores": normalise(data.get("scores", {})), "reason": str(data.get("reason", "")).strip()}
        except Exception as exc:  # retry on rate limits and bad JSON
            last = exc
            wait = 20 if any(x in str(exc) for x in ("429", "rate_limit", "413")) else 2
            print(f"  retry {attempt + 1} for {s}:{v}: {str(exc)[:120]}", file=sys.stderr)
            time.sleep(wait)
    raise last


def parse_targets(args, verses):
    if args.all:
        return sorted((int(k.split(":")[0]), int(k.split(":")[1])) for k in verses)
    out = []
    for spec in args.sample:
        s, rng = spec.split(":")
        a, _, b = rng.partition("-")
        for v in range(int(a), int(b or a) + 1):
            if f"{s}:{v}" in verses:
                out.append((int(s), v))
    return out


def gather():
    result = {}
    usage_in = usage_out = 0
    for f in sorted(CACHE_DIR.glob("*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        if d.get("model", GROQ_MODEL) != MODEL:
            continue  # one model for the whole dataset, so the method is consistent
        result[f"{d['s']}:{d['v']}"] = {"scores": d["scores"], "reason": d["reason"]}
        u = d.get("usage")
        if u:
            usage_in += u["in"]
            usage_out += u["out"]
    meta = {
        "model": MODEL,
        "prompt_version": PROMPT_VERSION,
        "tafsir": "al-Tafsir al-Muyassar (King Fahd Complex), text via Tanzil.net",
        "categories": [{"key": k, "ar": n, "desc": d} for k, n, d in CATEGORIES],
    }
    OUT_PATH.write_text(json.dumps({"meta": meta, "verses": result}, ensure_ascii=False, indent=1), encoding="utf-8")
    if usage_in:
        print(f"tokens so far: {usage_in:,} in, {usage_out:,} out")
    return len(result)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--sample", nargs="*", default=[])
    ap.add_argument("--force", action="store_true", help="ignore cached answers")
    ap.add_argument("--workers", type=int, default=4, help="parallel requests")
    ap.add_argument("--provider", choices=["claude", "groq"], default="claude")
    ap.add_argument("--batch", action="store_true",
                    help="Claude only: submit pending verses as a Message Batch; run again to collect")
    args = ap.parse_args()

    load_env()
    global PROVIDER, MODEL
    PROVIDER = args.provider
    if PROVIDER == "claude":
        import anthropic
        MODEL = os.environ.get("CLAUDE_MODEL", CLAUDE_MODEL)
        # gzip only: this Python's brotli/zstd module is older than the HTTP
        # client expects and fails to decode those encodings.
        client = anthropic.Anthropic(max_retries=6, default_headers={"Accept-Encoding": "gzip"})
    else:
        from groq import Groq
        MODEL = GROQ_MODEL
        client = Groq(api_key=os.environ["GROQ_API_KEY"])

    index = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    verses, names = index["verses"], index["surahs"]
    tafsir = load_tafsir()
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    targets = parse_targets(args, verses)

    def todo(sv):
        cache = CACHE_DIR / f"{sv[0]:03d}_{sv[1]:03d}.json"
        if cache.exists() and not args.force:
            c = json.loads(cache.read_text(encoding="utf-8"))
            if c.get("prompt_version") == PROMPT_VERSION and c.get("model") == MODEL:
                return False
        return True

    pending = [sv for sv in targets if todo(sv)]
    print(f"{len(targets)} verses, {len(pending)} to classify, {args.workers} at a time")

    def run(sv):
        s, v = sv
        try:
            r = classify(client, s, v, verses, tafsir, names.get(str(s), str(s)))
        except Exception as exc:  # leave it uncached; a re-run picks it up
            return f"FAILED {s}:{v}: {str(exc)[:100]}"
        cache = CACHE_DIR / f"{s:03d}_{v:03d}.json"
        cache.write_text(json.dumps({"s": s, "v": v, "prompt_version": PROMPT_VERSION, "model": MODEL, **r}, ensure_ascii=False), encoding="utf-8")
        top = max(r["scores"], key=r["scores"].get)
        return f"{s}:{v} {top} {r['scores'][top]}%  {r['reason'][:70]}"

    if args.batch:
        if BATCH_FILE.exists():
            collect_batch(client)
        elif pending:
            submit_batch(client, pending, verses, tafsir, names)
        print(f"gathered {gather()} verses -> {OUT_PATH.relative_to(BASE)}")
        return

    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        for i, line in enumerate(pool.map(run, pending), 1):
            print(f"[{i}/{len(pending)}] {line}", flush=True)

    print(f"gathered {gather()} verses -> {OUT_PATH.relative_to(BASE)}")


if __name__ == "__main__":
    main()
