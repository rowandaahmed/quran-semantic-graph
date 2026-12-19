let quranData = null;
let cy = null;
let currentMatchesBySurah = {};
let lastQuery = "رحم";
let currentLang = "ar";
let selectedSurahId = null;
let selectedVerseOcc = null;
let activeDashboardView = "lexical"; // "lexical" | "semantic" | "fingerprint"
let lastSemanticPayload = null; // آخر نتيجة بحث دلالي لإعادة رسمها عند تبديل اللغة
let lastSemanticQuery = "";
let latestSemanticReqId = 0; // لتجاهل ردود البحث القديمة إذا بدأ بحث أحدث
const SEMANTIC_API_URL = (window.SEMANTIC_API_BASE || "") + "/api/semantic-search";

const I18N = {
  ar: {
    dir: "rtl",
    title: "مستكشف المعاني والأنماط الصرفية",
    searchPlaceholder: "ابحث عن جذر أو معنى (مثال: رحم، علم، صبر، نور، قلب)...",
    searchBtn: "استكشاف",
    examples: "أمثلة:",
    filtersTitle: "تصفية النتائج",
    morphLabel: "الوسم الصرفي:",
    allTags: "الكل",
    phrasalLabel: "الوظيفة التركيبية:",
    allFunctions: "الكل",
    cooccurLabel: "إظهار روابط التقارب المعجمي بين السور",
    resetBtn: "إعادة ضبط المرشحات",
    surahListTitle: "قائمة السور المطابقة",
    zoomIn: "تكبير",
    zoomOut: "تصغير",
    fitGraph: "احتواء الشبكة",
    legendConcept: "الجذر / المعنى",
    legendSurah: "السورة",
    legendVerse: "الآية",
    legendCooccur: "تقارب معجمي",
    loading: "جاري تحميل بيانات MASAQ...",
    statsTitle: "التوزيع الصرفي والنحوي في المدونة",
    inspectorTitle: "تفاصيل الآيات والسياق",
    inspectorHint: "اختر <strong>سورة</strong> من القائمة أو من الشبكة لعرض آياتها وسياقها.",
    statRatioTitle: "نسبة الاسمية / الفعلية",
    statRatioVal: (n, v) => `${n}% اسم | ${v}% فعل`,
    statTopTag: "أبرز وسم صرفي",
    statTopPfn: "أبرز وظيفة تركيبية",
    statTotal: "إجمالي الشواهد",
    statTotalUnit: (c) => `${c} موضع`,
    statusSummary: (q) => `الجذر «${q}»`,
    surahPrefix: (id, name) => `${id}. سورة ${name}`,
    verseNode: (v) => `آية ${v}`,
    prevContext: (name, v) => `السياق السابق — ${name} (${v})`,
    currHeader: (name, v) => `سورة ${name} — الآية ${v}`,
    nextContext: (name, v) => `السياق اللاحق — ${name} (${v})`,
    wordLabel: "الكلمة",
    stemLabel: "الجذع (Stem)",
    roleLabel: "الإعراب (Syntactic_Role)",
    posLabel: "الإضافة",
    pfnLabel: "الوظيفة التركيبية",
    cmLabel: "الحالة الإعرابية"
  },
  tr: {
    dir: "ltr",
    title: "Kur'an Anlamsal ve Morfolojik Ağ Gezgini",
    searchPlaceholder: "Kök veya kelime arayın (örn: رحم، علم، صبر، نور، قلب)...",
    searchBtn: "Keşfet",
    examples: "Örnekler:",
    filtersTitle: "Sonuçları Filtrele",
    morphLabel: "Morfolojik etiket:",
    allTags: "Tümü",
    phrasalLabel: "Sözdizimsel işlev:",
    allFunctions: "Tümü",
    cooccurLabel: "Sureler arası sözlüksel yakınlık bağlarını göster",
    resetBtn: "Filtreleri Sıfırla",
    surahListTitle: "Eşleşen Sureler",
    zoomIn: "Yakınlaştır",
    zoomOut: "Uzaklaştır",
    fitGraph: "Ağı Sığdır",
    legendConcept: "Kök / Kavram",
    legendSurah: "Sure",
    legendVerse: "Ayet",
    legendCooccur: "Sözlüksel yakınlık",
    loading: "MASAQ verileri yükleniyor...",
    statsTitle: "Derlem Morfolojik Dağılımı",
    inspectorTitle: "Ayet Bağlamı ve Dilbilgisi",
    inspectorHint: "Ayetlerini ve bağlamını görmek için listeden veya ağdan bir <strong>Sure</strong> seçin.",
    statRatioTitle: "İsim / Fiil Oranı",
    statRatioVal: (n, v) => `%${n} İsim | %${v} Fiil`,
    statTopTag: "En Sık Morfolojik Etiket",
    statTopPfn: "En Sık Sözdizimsel İşlev",
    statTotal: "Toplam Geçiş",
    statTotalUnit: (c) => `${c} geçiş`,
    statusSummary: (q) => `"${q}" kökü`,
    surahPrefix: (id, name) => `${id}. ${name} Suresi`,
    verseNode: (v) => `Ayet ${v}`,
    prevContext: (name, v) => `Önceki Ayet — ${name} (${v})`,
    currHeader: (name, v) => `${name} Suresi — Ayet ${v}`,
    nextContext: (name, v) => `Sonraki Ayet — ${name} (${v})`,
    wordLabel: "Kelime",
    stemLabel: "Gövde (Stem)",
    roleLabel: "Sözdizimsel Rol",
    posLabel: "İsim Tamlaması",
    pfnLabel: "Öbek İşlevi",
    cmLabel: "İrab / Hal"
  },
  en: {
    dir: "ltr",
    title: "Quranic Semantic & Morphological Explorer",
    searchPlaceholder: "Search Arabic stem or root (e.g., رحم، علم، صبر، نور، قلب)...",
    searchBtn: "Explore",
    examples: "Examples:",
    filtersTitle: "Filter Results",
    morphLabel: "Morphological tag:",
    allTags: "All Tags",
    phrasalLabel: "Phrasal function:",
    allFunctions: "All Functions",
    cooccurLabel: "Show Surah lexical co-occurrence edges (top links)",
    resetBtn: "Reset Filters",
    surahListTitle: "Matched Surahs",
    zoomIn: "Zoom In",
    zoomOut: "Zoom Out",
    fitGraph: "Fit Graph",
    legendConcept: "Root / Concept",
    legendSurah: "Surah",
    legendVerse: "Verse",
    legendCooccur: "Lexical similarity",
    loading: "Loading MASAQ corpus data...",
    statsTitle: "Corpus Morpho-Syntactic Stats",
    inspectorTitle: "Verse Context & Morphology",
    inspectorHint: "Select a <strong>Surah</strong> from the list or graph to inspect its verses and context.",
    statRatioTitle: "Nominal / Verbal Ratio",
    statRatioVal: (n, v) => `${n}% Noun | ${v}% Verb`,
    statTopTag: "Top Morph Tag",
    statTopPfn: "Top Phrasal Function",
    statTotal: "Total Occurrences",
    statTotalUnit: (c) => `${c} matches`,
    statusSummary: (q) => `Root "${q}"`,
    surahPrefix: (id, name) => `${id}. Surah ${name}`,
    verseNode: (v) => `Verse ${v}`,
    prevContext: (name, v) => `Previous Context — ${name} (${v})`,
    currHeader: (name, v) => `Surah ${name} — Verse ${v}`,
    nextContext: (name, v) => `Next Context — ${name} (${v})`,
    wordLabel: "Token",
    stemLabel: "Stem",
    roleLabel: "Syntactic Role",
    posLabel: "Construct",
    pfnLabel: "Phrasal Function",
    cmLabel: "Case / Mood"
  }
};

// نصوص الواجهة الإضافية (القائمة الجانبية، البحث الدلالي، البصمة) بثلاث لغات
Object.assign(I18N.ar, {
  morphDetails: "التحليل الصرفي للكلمة",
  lensTitle: "عدسة التكبير",
  closeWindow: "إغلاق",
  ttMatches: (n) => `${n} موضع`,
  ttVerse: (name, v) => `${name} — الآية ${v}`,
  navExplore: "مساحة الاستكشاف",
  navLexical: "البحث الصرفي والجذري",
  navSemantic: "البحث الدلالي المفاهيمي",
  navFingerprint: "بصمة السورة والقرآن",
  navUpcoming: "مختبرات قادمة",
  navRhetoric: "التحولات البلاغية (قريباً)",
  navStories: "شبكات القصص القرآني (قريباً)",
  rightsReserved: "جميع الحقوق محفوظة",
  statsBranchTitle: "إحصاءات العرض الحالي",
  verseListTitle: "قائمة الآيات",
  verseListHint: "اختر سورة لعرض آياتها هنا.",
  lexicalSubtitle: "تحليل بنيوي وصرفي دقيق لمدونة MASAQ القرآنية",
  semanticTitle: "البحث الدلالي المفاهيمي",
  semanticSubtitle: "ربط المفاهيم العصرية والاستنتاجية بالآيات والسياقات القرآنية",
  semanticPlaceholder: "ابحث عن مفهوم (مخابرات، إدارة أزمات، تفاوض)...",
  semanticChipsLabel: "مفاهيم استنتاجية:",
  semWelcomeTitle: "ابدأ الاستكشاف الدلالي المفاهيمي",
  semWelcomeSub: "انقر على أحد المفاهيم التالية لعرض السور والآيات المرتبطة به",
  semStatusPrompt: "اختر مفهوماً من البطاقات أو اكتب مفهوماً في شريط البحث",
  semModeTitle: "وضع الاستكشاف الدلالي المفاهيمي",
  semSuggested: "4 مفاهيم مقترحة للبدء",
  semTools: "الأدوات المتاحة",
  semToolsVal: "شبكة + سياق الآيات",
  semState: "الحالة",
  semStateVal: "بانتظار اختيار مفهوم",
  semLoadingBtn: "جاري التحليل...",
  semLoadingStatus: "جاري التحليل الدلالي والبحث...",
  semResults: (t) => `المفهوم «${t}»`,
  semOfflineTag: " (نتائج محفوظة مسبقاً)",
  semError: (m) => `تعذر إتمام البحث الدلالي (${m})`,
  semNoOffline: (list) => `البحث المفتوح بالذكاء الاصطناعي غير متاح في النسخة المنشورة حالياً. جرّب أحد المفاهيم الجاهزة: ${list}`,
  semInference: "استنتاج مفاهيمي مباشر",
  semExpansion: "توسيع دلالي",
  semMatch: (p) => `تطابق ${p}%`,
  semReason: "وجه الدلالة",
  semTags: "الوسوم الصرفية (MASAQ)",
  starterCards: [
    { query: "فضاء", title: "فضاء", subtitle: "الآفاق الكونية والسماوات والملكوت" },
    { query: "أمن قومي", title: "أمن قومي", subtitle: "حفظ الأمة والحدود والاستقرار والمنعة" },
    { query: "مخابرات", title: "مخابرات", subtitle: "الاستطلاع واليقظة وتحليل المعلومات والستر" },
    { query: "تفاوض دبلوماسي", title: "تفاوض دبلوماسي", subtitle: "المواثيق والعهود والحوار والسلم والصلح" }
  ],
  fpTitle: "بصمة السورة والقرآن الكريم",
  fpSubtitle: "التمثيل البصري للإيقاع اللفظي والتوازن الصرفي لآيات القرآن",
  fpScope: "نطاق البصمة البنيوية",
  fpSurahMode: "بصمة سورة",
  fpQuranMode: "بصمة القرآن",
  fpChooseSurah: "اختر السورة:",
  fpOption: (i, name, n) => `${i}. ${name} (${n} آية)`,
  catNominal: "ثناء وتقرير",
  catVerbal: "حركة وسرد",
  catDirective: "دعاء / أمر / تشريع",
  catWarning: "إنذار ووعيد",
  legendThickness: "سماكة الخط = كثافة المصطلحات المعجمية",
  fpLocked: "مُثبّت بالنقر",
  fpLength: "الطول",
  fpContent: "المحتوى",
  meaningTitle: "التصنيف حسب المعنى",
  meaningNote: "حسب الآية وسياقها والتفسير الميسر",
  grammarTitle: "التركيب اللغوي",
  tafsirTitle: "التفسير الميسر",
  tafsirSource: "مجمع الملك فهد لطباعة المصحف الشريف، عن Tanzil.net",
  whyTitle: "لماذا هذا اللون؟",
  whyRule: {
    directive: "أعلى نسبة في الآية لأفعال الأمر والدعاء",
    warning: "أعلى نسبة في الآية لكلمات الإنذار والوعيد",
    verbal: "أعلى نسبة في الآية للأفعال الماضية والمضارعة",
    nominal: "أعلى نسبة في الآية للأسماء والصفات",
    empty: "ليس فيها كلمات مصنّفة (مثل الحروف المقطّعة)، فأخذت اللون الأخضر تلقائياً"
  },
  whyPriority: "اللون = الصنف الأعلى نسبة. وزن الكلمة: اسم 1، فعل 2، أمر أو إنذار 3",
  evImperatives: "أمر/دعاء",
  evWarn: "إنذار ووعيد",
  evVerbs: "أفعال",
  evNouns: "أسماء وصفات",
  mixTitle: "تركيبة الآية",
  mixNote: "حصة كل صنف من كلمات الآية بعد الوزن",
  mixEmpty: "لا توجد كلمات مصنّفة",
  thickTitle: "السماكة",
  thickVal: (p) => `${p}% من أكثف آية في السورة`,
  thickWhy: "تقيس ندرة كلمات الآية في باقي القرآن. أبرز الكلمات:",
  thickEmpty: "لا توجد كلمات معجمية، فالخط بأقل سماكة",
  fpVerseTitle: (name, v) => `${name} — الآية ${v}`,
  fpVerseLen: (c, w) => `${c} حرفاً (${w} كلمات)`,
  fpSurahLen: (n, c) => `${n} آية | ${c} حرفاً`,
  fpTwin: (name, p) => `أقرب سورة بنيوياً: ${name} (${p}%)`,
  fpLines: "عدد خطوط البصمة (الآيات)",
  fpVersesWords: (n, w) => `${n} آية | ${w} كلمة`,
  fpBalance: "التوازن الصرفي (اسم / فعل)",
  fpShift: "أقوى تحول في المعنى",
  fpShiftVal: (v) => `الآية ${v}`,
  fpStable: "لا تحول دالّ إحصائياً",
  fpClosest: "أقرب سورة بنيوياً",
  fpDistinctive: "الألفاظ الأكثر تفرداً (TF-IDF)",
  fpSurahStatus: (name, n) => `بصمة ${name} (${n} خطاً) — مرّر الفأرة على أي خط لمعاينة الآية`,
  fpSeqCorr: "متوسط تشابه السور المتجاورة",
  fpPValue: "الدلالة الإحصائية مع ضبط طول السور",
  fpTrials: (t) => `${t} تجربة`,
  fpQuranStatus: (sim, p) => `البصمة الكلية للقرآن (114 خطاً) — معامل الترابط المتتالي: ${sim} | ${p}`
});

Object.assign(I18N.en, {
  morphDetails: "Word morphology",
  lensTitle: "Magnifier lens",
  closeWindow: "Close",
  ttMatches: (n) => `${n} matches`,
  ttVerse: (name, v) => `${name} — Verse ${v}`,
  navExplore: "Explore",
  navLexical: "Morphology & Root Search",
  navSemantic: "Conceptual Semantic Search",
  navFingerprint: "Surah & Quran Fingerprint",
  navUpcoming: "Coming Soon",
  navRhetoric: "Rhetorical Shifts (soon)",
  navStories: "Quranic Story Networks (soon)",
  rightsReserved: "All rights reserved",
  statsBranchTitle: "Current View Stats",
  verseListTitle: "Verses",
  verseListHint: "Select a Surah to list its verses here.",
  lexicalSubtitle: "Fine-grained structural and morphological analysis of the MASAQ Quranic corpus",
  semanticTitle: "Conceptual Semantic Search",
  semanticSubtitle: "Linking modern and inferred concepts to Quranic verses and contexts",
  semanticPlaceholder: "Search a concept (e.g. مخابرات، إدارة أزمات، تفاوض)...",
  semanticChipsLabel: "Inferred concepts:",
  semWelcomeTitle: "Start conceptual semantic exploration",
  semWelcomeSub: "Click a concept below to see its related Surahs and verses",
  semStatusPrompt: "Pick a concept card or type a concept in the search bar",
  semModeTitle: "Conceptual semantic mode",
  semSuggested: "4 suggested concepts",
  semTools: "Available tools",
  semToolsVal: "Graph + verse context",
  semState: "Status",
  semStateVal: "Waiting for a concept",
  semLoadingBtn: "Analyzing...",
  semLoadingStatus: "Running semantic analysis...",
  semResults: (t) => `Concept "${t}"`,
  semOfflineTag: " (pre-computed results)",
  semError: (m) => `Semantic search failed (${m})`,
  semNoOffline: (list) => `Open AI-powered search is not available on the published site yet. Try one of the ready concepts: ${list}`,
  semInference: "Direct conceptual inference",
  semExpansion: "Semantic expansion",
  semMatch: (p) => `${p}% match`,
  semReason: "Rationale",
  semTags: "Morphological tags (MASAQ)",
  starterCards: [
    { query: "فضاء", title: "Space · فضاء", subtitle: "Cosmic horizons, the heavens and the dominion" },
    { query: "أمن قومي", title: "National security · أمن قومي", subtitle: "Protecting the nation, borders, stability and strength" },
    { query: "مخابرات", title: "Intelligence · مخابرات", subtitle: "Reconnaissance, vigilance, information analysis and secrecy" },
    { query: "تفاوض دبلوماسي", title: "Diplomacy · تفاوض", subtitle: "Covenants, dialogue, peace and reconciliation" }
  ],
  fpTitle: "Surah & Quran Structural Voiceprint",
  fpSubtitle: "Visualizing verbal rhythm and morphological balance across the Quran",
  fpScope: "Fingerprint scope",
  fpSurahMode: "Surah",
  fpQuranMode: "Whole Quran",
  fpChooseSurah: "Choose a Surah:",
  fpOption: (i, name, n) => `${i}. ${name} (${n} verses)`,
  catNominal: "Praise & assertion",
  catVerbal: "Action & narrative",
  catDirective: "Prayer / command / law",
  catWarning: "Warning & threat",
  legendThickness: "Line thickness = lexical term density",
  fpLocked: "Pinned",
  fpLength: "Length",
  fpContent: "Content",
  meaningTitle: "Meaning-based classification",
  meaningNote: "From the verse, its context and al-Tafsir al-Muyassar",
  grammarTitle: "Grammatical make-up",
  tafsirTitle: "al-Tafsir al-Muyassar (Arabic)",
  tafsirSource: "King Fahd Glorious Quran Printing Complex, via Tanzil.net",
  whyTitle: "Why this colour?",
  whyRule: {
    directive: "Commands and prayers have the largest share",
    warning: "Words of warning and threat have the largest share",
    verbal: "Past and present verbs have the largest share",
    nominal: "Nouns and adjectives have the largest share",
    empty: "It has no tagged words (e.g. the opening letters), so it is green by default"
  },
  whyPriority: "Colour = largest share. Word weights: noun 1, verb 2, command or warning 3",
  evImperatives: "Command/prayer",
  evWarn: "Warning & threat",
  evVerbs: "Verbs",
  evNouns: "Nouns & adjectives",
  mixTitle: "Verse make-up",
  mixNote: "Weighted share of the verse's words per category",
  mixEmpty: "No tagged words",
  thickTitle: "Thickness",
  thickVal: (p) => `${p}% of the densest verse in the Surah`,
  thickWhy: "Measures how rare the verse's words are in the rest of the Quran. Top words:",
  thickEmpty: "No lexical words, so the line is thinnest",
  fpVerseTitle: (name, v) => `${name} — Verse ${v}`,
  fpVerseLen: (c, w) => `${c} letters (${w} words)`,
  fpSurahLen: (n, c) => `${n} verses | ${c} letters`,
  fpTwin: (name, p) => `Closest structural Surah: ${name} (${p}%)`,
  fpLines: "Fingerprint lines (verses)",
  fpVersesWords: (n, w) => `${n} verses | ${w} words`,
  fpBalance: "Noun / verb balance",
  fpShift: "Strongest shift in meaning",
  fpShiftVal: (v) => `Verse ${v}`,
  fpStable: "No significant shift",
  fpClosest: "Closest structural Surah",
  fpDistinctive: "Most distinctive stems (TF-IDF)",
  fpSurahStatus: (name, n) => `${name} fingerprint (${n} lines) — hover any line to preview the verse`,
  fpSeqCorr: "Mean similarity of neighbouring surahs",
  fpPValue: "Significance, surah length controlled",
  fpTrials: (t) => `${t} permutations`,
  fpQuranStatus: (sim, p) => `Whole-Quran fingerprint (114 lines) — sequential similarity: ${sim} | ${p}`
});

Object.assign(I18N.tr, {
  morphDetails: "Kelime morfolojisi",
  lensTitle: "Büyüteç",
  closeWindow: "Kapat",
  ttMatches: (n) => `${n} geçiş`,
  ttVerse: (name, v) => `${name} — Ayet ${v}`,
  navExplore: "Keşif Alanı",
  navLexical: "Morfoloji ve Kök Arama",
  navSemantic: "Kavramsal Anlam Arama",
  navFingerprint: "Sure ve Kur'an Parmak İzi",
  navUpcoming: "Yakında",
  navRhetoric: "Belâgat Geçişleri (yakında)",
  navStories: "Kur'an Kıssa Ağları (yakında)",
  rightsReserved: "Tüm hakları saklıdır",
  statsBranchTitle: "Mevcut Görünüm İstatistikleri",
  verseListTitle: "Ayetler",
  verseListHint: "Ayetlerini burada listelemek için bir sure seçin.",
  lexicalSubtitle: "MASAQ Kur'an derleminin yapısal ve morfolojik analizi",
  semanticTitle: "Kavramsal Anlam Arama",
  semanticSubtitle: "Çağdaş ve çıkarımsal kavramları Kur'an ayetleri ve bağlamlarıyla ilişkilendirme",
  semanticPlaceholder: "Bir kavram arayın (örn: مخابرات، إدارة أزمات، تفاوض)...",
  semanticChipsLabel: "Çıkarımsal kavramlar:",
  semWelcomeTitle: "Kavramsal anlam keşfine başlayın",
  semWelcomeSub: "İlgili sure ve ayetleri görmek için aşağıdaki kavramlardan birine tıklayın",
  semStatusPrompt: "Bir kavram kartı seçin veya arama çubuğuna bir kavram yazın",
  semModeTitle: "Kavramsal anlam modu",
  semSuggested: "4 önerilen kavram",
  semTools: "Araçlar",
  semToolsVal: "Ağ + ayet bağlamı",
  semState: "Durum",
  semStateVal: "Kavram seçimi bekleniyor",
  semLoadingBtn: "Analiz ediliyor...",
  semLoadingStatus: "Anlamsal analiz yapılıyor...",
  semResults: (t) => `"${t}" kavramı`,
  semOfflineTag: " (önceden hesaplanmış sonuçlar)",
  semError: (m) => `Anlamsal arama tamamlanamadı (${m})`,
  semNoOffline: (list) => `Yapay zekâ destekli açık arama yayındaki sitede henüz kullanılamıyor. Hazır kavramlardan birini deneyin: ${list}`,
  semInference: "Doğrudan kavramsal çıkarım",
  semExpansion: "Anlamsal genişleme",
  semMatch: (p) => `%${p} eşleşme`,
  semReason: "Gerekçe",
  semTags: "Morfolojik etiketler (MASAQ)",
  starterCards: [
    { query: "فضاء", title: "Uzay · فضاء", subtitle: "Kozmik ufuklar, gökler ve melekût" },
    { query: "أمن قومي", title: "Ulusal güvenlik · أمن قومي", subtitle: "Ümmetin, sınırların ve istikrarın korunması" },
    { query: "مخابرات", title: "İstihbarat · مخابرات", subtitle: "Keşif, uyanıklık, bilgi analizi ve gizlilik" },
    { query: "تفاوض دبلوماسي", title: "Diplomasi · تفاوض", subtitle: "Ahitler, diyalog, barış ve uzlaşma" }
  ],
  fpTitle: "Sure ve Kur'an Yapısal Parmak İzi",
  fpSubtitle: "Kur'an ayetlerinde lafzî ritim ve morfolojik dengenin görselleştirilmesi",
  fpScope: "Parmak izi kapsamı",
  fpSurahMode: "Sure",
  fpQuranMode: "Tüm Kur'an",
  fpChooseSurah: "Sure seçin:",
  fpOption: (i, name, n) => `${i}. ${name} (${n} ayet)`,
  catNominal: "Övgü ve tespit",
  catVerbal: "Eylem ve anlatı",
  catDirective: "Dua / emir / hüküm",
  catWarning: "Uyarı ve tehdit",
  legendThickness: "Çizgi kalınlığı = sözcüksel terim yoğunluğu",
  fpLocked: "Sabitlendi",
  fpLength: "Uzunluk",
  fpContent: "İçerik",
  meaningTitle: "Anlama göre sınıflandırma",
  meaningNote: "Ayet, bağlamı ve et-Tefsîru’l-Müyesser’e göre",
  grammarTitle: "Dilbilgisel yapı",
  tafsirTitle: "et-Tefsîru’l-Müyesser (Arapça)",
  tafsirSource: "Kral Fahd Mushaf Basım Kompleksi, Tanzil.net üzerinden",
  whyTitle: "Bu renk neden?",
  whyRule: {
    directive: "En büyük pay emir ve dua fiillerinde",
    warning: "En büyük pay uyarı ve tehdit kelimelerinde",
    verbal: "En büyük pay geçmiş ve şimdiki zaman fiillerinde",
    nominal: "En büyük pay isim ve sıfatlarda",
    empty: "Etiketli kelime yok (ör. mukattaa harfleri), varsayılan olarak yeşil"
  },
  whyPriority: "Renk = en büyük pay. Kelime ağırlığı: isim 1, fiil 2, emir veya uyarı 3",
  evImperatives: "Emir/dua",
  evWarn: "Uyarı ve tehdit",
  evVerbs: "Fiiller",
  evNouns: "İsim ve sıfatlar",
  mixTitle: "Ayetin yapısı",
  mixNote: "Her kategorinin ağırlıklı payı",
  mixEmpty: "Etiketli kelime yok",
  thickTitle: "Kalınlık",
  thickVal: (p) => `Suredeki en yoğun ayetin %${p}'i`,
  thickWhy: "Ayetteki kelimelerin Kur'an'ın geri kalanında ne kadar nadir olduğunu ölçer. Öne çıkanlar:",
  thickEmpty: "Sözcüksel kelime yok, çizgi en ince",
  fpVerseTitle: (name, v) => `${name} — Ayet ${v}`,
  fpVerseLen: (c, w) => `${c} harf (${w} kelime)`,
  fpSurahLen: (n, c) => `${n} ayet | ${c} harf`,
  fpTwin: (name, p) => `Yapısal olarak en yakın sure: ${name} (%${p})`,
  fpLines: "Parmak izi çizgileri (ayetler)",
  fpVersesWords: (n, w) => `${n} ayet | ${w} kelime`,
  fpBalance: "İsim / fiil dengesi",
  fpShift: "Anlamdaki en güçlü geçiş",
  fpShiftVal: (v) => `Ayet ${v}`,
  fpStable: "Anlamlı geçiş yok",
  fpClosest: "Yapısal olarak en yakın sure",
  fpDistinctive: "En ayırt edici gövdeler (TF-IDF)",
  fpSurahStatus: (name, n) => `${name} parmak izi (${n} çizgi) — ayeti görmek için bir çizginin üzerine gelin`,
  fpSeqCorr: "Komşu surelerin ortalama benzerliği",
  fpPValue: "Anlamlılık (sure uzunluğu kontrol edildi)",
  fpTrials: (t) => `${t} permütasyon`,
  fpQuranStatus: (sim, p) => `Tüm Kur'an parmak izi (114 çizgi) — ardışık benzerlik: ${sim} | ${p}`
});

// p-value من اختبار التبديل: إذا لم تتجاوز أي تجربة القيمة الحقيقية نعرضها كحد أعلى
function formatPValue(stats) {
  const p = Number(stats.permutation_p_value);
  const minP = 1 / (stats.trials || 1000);
  if (!Number.isFinite(p)) return "p = —";
  if (p <= minP + 1e-9) return `p ≤ ${minP.toFixed(3)}`;
  return `p = ${p}`;
}

const SURAH_NAMES_TR = {
  1:"Fatiha",2:"Bakara",3:"Al-i İmran",4:"Nisa",5:"Maide",6:"En'am",7:"A'raf",8:"Enfal",9:"Tevbe",10:"Yunus",
  11:"Hud",12:"Yusuf",13:"Ra'd",14:"İbrahim",15:"Hicr",16:"Nahl",17:"İsra",18:"Kehf",19:"Meryem",20:"Taha",
  21:"Enbiya",22:"Hac",23:"Mü'minun",24:"Nur",25:"Furkan",26:"Şuara",27:"Neml",28:"Kasas",29:"Ankebut",30:"Rum",
  31:"Lokman",32:"Secde",33:"Ahzab",34:"Sebe",35:"Fatır",36:"Yasin",37:"Saffat",38:"Sad",39:"Zümer",40:"Mü'min",
  41:"Fussilet",42:"Şura",43:"Zuhruf",44:"Duhan",45:"Casiye",46:"Ahkaf",47:"Muhammed",48:"Fetih",49:"Hucurat",50:"Kaf",
  51:"Zariyat",52:"Tur",53:"Necm",54:"Kamer",55:"Rahman",56:"Vakıa",57:"Hadid",58:"Mücadele",59:"Haşr",60:"Mümtehine",
  61:"Saf",62:"Cuma",63:"Münafikun",64:"Tegabun",65:"Talak",66:"Tahrim",67:"Mülk",68:"Kalem",69:"Hakka",70:"Mearic",
  71:"Nuh",72:"Cin",73:"Müzzemmil",74:"Müddessir",75:"Kıyamet",76:"İnsan",77:"Mürselat",78:"Nebe",79:"Naziat",80:"Abese",
  81:"Tekvir",82:"İnfitar",83:"Mutaffifin",84:"İnşikak",85:"Buruc",86:"Tarık",87:"A'la",88:"Gaşiye",89:"Fecr",90:"Beled",
  91:"Şems",92:"Leyl",93:"Duha",94:"İnşirah",95:"Tin",96:"Alak",97:"Kadir",98:"Beyyine",99:"Zilzal",100:"Adiyat",
  101:"Karia",102:"Tekasür",103:"Asr",104:"Hümeze",105:"Fil",106:"Kureyş",107:"Maun",108:"Kevser",109:"Kafirun",110:"Nasr",
  111:"Tebbet",112:"İhlas",113:"Felak",114:"Nas"
};

const SURAH_NAMES_EN = {
  1:"Al-Fatihah",2:"Al-Baqarah",3:"Ali 'Imran",4:"An-Nisa",5:"Al-Ma'idah",6:"Al-An'am",7:"Al-A'raf",8:"Al-Anfal",9:"At-Tawbah",10:"Yunus",
  11:"Hud",12:"Yusuf",13:"Ar-Ra'd",14:"Ibrahim",15:"Al-Hijr",16:"An-Nahl",17:"Al-Isra",18:"Al-Kahf",19:"Maryam",20:"Taha",
  21:"Al-Anbya",22:"Al-Hajj",23:"Al-Mu'minun",24:"An-Nur",25:"Al-Furqan",26:"Ash-Shu'ara",27:"An-Naml",28:"Al-Qasas",29:"Al-'Ankabut",30:"Ar-Rum",
  31:"Luqman",32:"As-Sajdah",33:"Al-Ahzab",34:"Saba",35:"Fatir",36:"Ya-Sin",37:"As-Saffat",38:"Sad",39:"Az-Zumar",40:"Ghafir",
  41:"Fussilat",42:"Ash-Shura",43:"Az-Zukhruf",44:"Ad-Dukhan",45:"Al-Jathiyah",46:"Al-Ahqaf",47:"Muhammad",48:"Al-Fath",49:"Al-Hujurat",50:"Qaf",
  51:"Adh-Dhariyat",52:"At-Tur",53:"An-Najm",54:"Al-Qamar",55:"Ar-Rahman",56:"Al-Waqi'ah",57:"Al-Hadid",58:"Al-Mujadila",59:"Al-Hashr",60:"Al-Mumtahanah",
  61:"As-Saf",62:"Al-Jumu'ah",63:"Al-Munafiqun",64:"At-Taghabun",65:"At-Talaq",66:"At-Tahrim",67:"Al-Mulk",68:"Al-Qalam",69:"Al-Haqqah",70:"Al-Ma'arij",
  71:"Nuh",72:"Al-Jinn",73:"Al-Muzzammil",74:"Al-Muddaththir",75:"Al-Qiyamah",76:"Al-Insan",77:"Al-Mursalat",78:"An-Naba",79:"An-Nazi'at",80:"'Abasa",
  81:"At-Takwir",82:"Al-Infitar",83:"Al-Mutaffifin",84:"Al-Inshiqaq",85:"Al-Buruj",86:"At-Tariq",87:"Al-A'la",88:"Al-Ghashiyah",89:"Al-Fajr",90:"Al-Balad",
  91:"Ash-Shams",92:"Al-Layl",93:"Ad-Duhaa",94:"Ash-Sharh",95:"At-Tin",96:"Al-'Alaq",97:"Al-Qadr",98:"Al-Bayyinah",99:"Az-Zalzalah",100:"Al-'Adiyat",
  101:"Al-Qari'ah",102:"At-Takathur",103:"Al-'Asr",104:"Al-Humazah",105:"Al-Fil",106:"Quraysh",107:"Al-Ma'un",108:"Al-Kawthar",109:"Al-Kafirun",110:"An-Nasr",
  111:"Al-Masad",112:"Al-Ikhlas",113:"Al-Falaq",114:"An-Nas"
};

function getSurahName(sId) {
  if (currentLang === "tr") return SURAH_NAMES_TR[sId] || `Sure ${sId}`;
  if (currentLang === "en") return SURAH_NAMES_EN[sId] || `Surah ${sId}`;
  return (quranData && quranData.surahs[sId]) || `سورة ${sId}`;
}

function setLanguage(lang) {
  currentLang = lang;
  const dict = I18N[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = dict.dir;

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lang === lang);
  });

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (dict[key]) el.innerHTML = dict[key];
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (dict[key]) el.placeholder = dict[key];
  });

  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.getAttribute("data-i18n-title");
    if (dict[key]) el.title = dict[key];
  });
  renderFingerprintLegend();

  applyViewChrome();
  if (!quranData) return;

  if (activeDashboardView === "fingerprint") {
    if (fingerprintData) {
      populateFingerprintSelect();
      if (currentFpSubMode === "surah") {
        renderSurahFingerprint(Number(document.getElementById("fpSurahSelect").value || 1));
      } else {
        renderWholeQuranFingerprint();
      }
    }
    return;
  }

  // حفظ الاختيار الحالي قبل إعادة الرسم حتى لا تضيع النتائج عند تبديل اللغة
  const keepSurah = selectedSurahId;
  const keepOcc = selectedVerseOcc;

  if (activeDashboardView === "semantic") {
    if (lastSemanticPayload) {
      renderSemanticResults(lastSemanticPayload, lastSemanticQuery, { surahId: keepSurah, occ: keepOcc });
    } else {
      showSemanticWelcomeBoard();
    }
    return;
  }

  runSearch(lastQuery);
  if (keepSurah && currentMatchesBySurah[keepSurah]) {
    expandSurahNode(keepSurah);
    if (keepOcc) {
      showVerseContext(keepSurah, keepOcc.v, keepOcc);
    }
  }
}

// عناوين الشريط العلوي حسب القسم واللغة الحالية
function applyViewChrome() {
  const dict = I18N[currentLang];
  const viewTitle = document.getElementById("viewTitle");
  const viewSubtitle = document.getElementById("viewSubtitle");
  const input = document.getElementById("searchInput");
  let title = dict.title;
  let subtitle = dict.lexicalSubtitle;
  let placeholder = dict.searchPlaceholder;
  if (activeDashboardView === "fingerprint") {
    title = dict.fpTitle;
    subtitle = dict.fpSubtitle;
  } else if (activeDashboardView === "semantic") {
    title = dict.semanticTitle;
    subtitle = dict.semanticSubtitle;
    placeholder = dict.semanticPlaceholder;
  }
  if (viewTitle) viewTitle.textContent = title;
  if (viewSubtitle) viewSubtitle.textContent = subtitle;
  if (input) input.placeholder = placeholder;
}

function normalizeArabic(text) {
  return (text || "")
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[إأآٱا]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "ء")
    .replace(/ئ/g, "ء")
    .trim();
}

function getCandidateRootPatterns(normStr) {
  const patterns = new Set();
  if (!normStr) return patterns;
  patterns.add(normStr);

  // إزالة ألف اسم الفاعل بعد الحرف الأول (مثال: قانت -> قنت)
  if (normStr.length >= 4 && normStr[1] === "ا") {
    patterns.add(normStr[0] + normStr.slice(2));
  }

  // إزالة البادئات الشائعة (ال، ا، است، يت، تت، نت، ات) لإبراز الجذر المحتمل
  const prefixes = ["ال", "است", "يت", "تت", "نت", "ات", "ا"];
  for (const p of prefixes) {
    if (normStr.startsWith(p) && normStr.length - p.length >= 3) {
      const stripped = normStr.slice(p.length);
      patterns.add(stripped);
      if (stripped.length >= 4 && stripped[1] === "ا") {
        patterns.add(stripped[0] + stripped.slice(2));
      }
    }
  }

  // استخراج ثلاثيات حروف متجاورة كمرشحات جذرية مساعدة عند البحث بجذر ثلاثي
  if (normStr.length >= 3) {
    for (let i = 0; i <= normStr.length - 3; i++) {
      patterns.add(normStr.slice(i, i + 3));
    }
  }

  return patterns;
}

function doesStemMatchQuery(rawStem, q) {
  const stemNorm = normalizeArabic(rawStem);
  if (!stemNorm || !q) return false;

  // جذع من حرفين (مثل «بر») لا يُعدّ مطابقاً لمجرد أنه داخل الكلمة المبحوثة (مثل «صبر»)
  if (stemNorm === q || (q.length >= 3 && stemNorm.includes(q)) || (stemNorm.length >= 3 && q.includes(stemNorm))) {
    return true;
  }

  const qPatterns = getCandidateRootPatterns(q);
  const stemPatterns = getCandidateRootPatterns(stemNorm);

  for (const qp of qPatterns) {
    if (qp.length >= 3 && (stemNorm.includes(qp) || stemPatterns.has(qp))) {
      return true;
    }
  }

  for (const sp of stemPatterns) {
    if (sp.length >= 3 && qPatterns.has(sp)) {
      return true;
    }
  }

  return false;
}

function clearStageForModeSwitch() {
  lastQuery = "";
  lastSemanticPayload = null;
  lastSemanticQuery = "";
  latestSemanticReqId++;
  currentMatchesBySurah = {};
  window._lastExpandedSurah = null;
  window._lastExpandedPos = null;

  const inputEl =
    document.getElementById("searchInput") ||
    document.querySelector('input[type="search"], input[type="text"]');
  if (inputEl) {
    inputEl.value = "";
  }

  if (typeof cy !== "undefined" && cy) {
    cy.stop(true, true);
    cy.elements().remove();
  }

  if (typeof updateCorpusStats === "function") updateCorpusStats([]);
  if (typeof renderSurahColumnList === "function") renderSurahColumnList([]);
  if (typeof resetVerseListPanel === "function") resetVerseListPanel();
  if (typeof resetInspectorPanel === "function") resetInspectorPanel();

  const statusEl = document.getElementById("statusOverlay");
  if (statusEl) {
    statusEl.textContent = "";
  }
}

function runSearch(rawQuery) {
  if (!quranData) return;
  const homeBoard = document.getElementById("semanticWelcomeBoard");
  if (homeBoard) homeBoard.style.display = "none";
  const q = normalizeArabic(rawQuery);
  if (!q) {
    clearStageForModeSwitch();
    return;
  }

  const dict = I18N[currentLang];
  lastQuery = rawQuery;

  if (activeDashboardView === "semantic") {
    runSemanticSearch(rawQuery);
    return;
  }

  window._lastExpandedSurah = null;
  window._lastExpandedPos = null;
  resetInspectorPanel();

  const selectedMorph = document.getElementById("morphFilter").value;
  const selectedPhrasal = document.getElementById("phrasalFilter").value;
  const showCooccur = document.getElementById("cooccurToggle").checked;

  const matchedOccs = [];
  const seenOccKeys = new Set();

  for (const [stem, occs] of Object.entries(quranData.stems)) {
    if (doesStemMatchQuery(stem, q)) {
      occs.forEach((o) => {
        const morphOk = selectedMorph === "ALL" || o.tag === selectedMorph;
        const phrasalOk = selectedPhrasal === "ALL" || o.pfn === selectedPhrasal;
        if (morphOk && phrasalOk) {
          const uniqueKey = `${o.s}:${o.v}:${o.w || ""}:${o.tag || ""}:${o.pfn || ""}`;
          if (!seenOccKeys.has(uniqueKey)) {
            seenOccKeys.add(uniqueKey);
            matchedOccs.push(o);
          }
        }
      });
    }
  }

  updateCorpusStats(matchedOccs);

  currentMatchesBySurah = {};
  matchedOccs.forEach((occ) => {
    if (!currentMatchesBySurah[occ.s]) currentMatchesBySurah[occ.s] = [];
    currentMatchesBySurah[occ.s].push(occ);
  });

  const surahIds = Object.keys(currentMatchesBySurah)
    .map(Number)
    .sort((a, b) => currentMatchesBySurah[b].length - currentMatchesBySurah[a].length);

  renderSurahColumnList(surahIds);

  // لا نكرر اسم الجذر فوق الرسم: الشريط يبقى للأدوات فقط
  document.getElementById("statusOverlay").textContent = "";
  setPanelQuery("root", rawQuery);

  const elements = [
    conceptNodeElement(rawQuery)
  ];

  surahIds.forEach((sId) => {
    const count = currentMatchesBySurah[sId].length;
    const surahName = getSurahName(sId);
    elements.push({
      data: {
        id: `s_${sId}`,
        label: `${surahName}\n(${count})`,
        type: "surah",
        surahId: sId,
        size: Math.min(86, 64 + count * 1.5)
      }
    });
    elements.push({
      data: {
        id: `e_c_${sId}`,
        source: "concept",
        target: `s_${sId}`,
        edgeType: "hierarchy",
        label: `${count}`
      }
    });
  });

  if (showCooccur) {
    elements.push(...computeSurahCooccurrenceEdges(surahIds));
  }

  cy.stop(true, true);
  cy.elements().remove();
  cy.add(elements);
  const lay = cy.layout(surahRingLayoutOptions());
  lay.on("layoutstop", () => {
    cy.resize();
    fitSpacious();
  });
  lay.run();
}


async function init() {
  const status = document.getElementById("statusOverlay");
  try {
    const res = await fetch("./data/quran_index.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    quranData = await res.json();
    populateFilterDropdowns();
    initGraph();
    showLexicalHome();
  } catch (err) {
    status.textContent = "Error loading data/quran_index.json";
    console.error(err);
  }
}

function populateFilterDropdowns() {
  const morphSelect = document.getElementById("morphFilter");
  const phrasalSelect = document.getElementById("phrasalFilter");

  if (quranData.meta && quranData.meta.morph_tags) {
    quranData.meta.morph_tags.forEach((tag) => {
      const opt = document.createElement("option");
      opt.value = tag;
      opt.textContent = tag;
      morphSelect.appendChild(opt);
    });
  }

  if (quranData.meta && quranData.meta.phrasal_functions) {
    quranData.meta.phrasal_functions.forEach((fn) => {
      const opt = document.createElement("option");
      opt.value = fn;
      opt.textContent = fn;
      phrasalSelect.appendChild(opt);
    });
  }
}

// عقدة المفهوم المركزية: حجمها وخطها يتكيفان مع طول النص حتى يبقى داخل الدائرة
// تمديد الشبكة أفقياً لتملأ مساحة الرسم العريضة بدل دائرة صغيرة في الوسط
// ترتيب السور في شبكة خلايا سداسية تملأ مساحة الرسم كلها، والمفهوم في الوسط:
// الأكثر شواهد أقرب إلى المركز، وكل دائرة كبيرة وكتابتها واضحة دون تداخل
let graphLayoutMode = localStorage.getItem("graphLayoutMode") || "honeycomb";

// ترتيب الشجرة أو المربع: صفوف منتظمة مرتبة حسب عدد المواضع
function surahRowsPositions(surahs, conceptGap) {
  const cell = 128;
  const rowH = 118;
  const n = surahs.length;
  // أعمدة بنسبة عرض المساحة إلى ارتفاعها، فيملأ المربع المساحة كلها
  const aspect = Math.max(0.6, Math.min(3, cy.width() / Math.max(cy.height() - 70, 1)));
  const cols = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * aspect * (rowH / cell)))));
  const positions = { concept: { x: 0, y: -conceptGap } };
  surahs.forEach((node, i) => {
    const r = Math.floor(i / cols);
    const inRow = Math.min(cols, n - r * cols);
    const c = i % cols;
    const dirSign = document.documentElement.dir === "rtl" ? -1 : 1;
    positions[node.id()] = { x: dirSign * (c - (inRow - 1) / 2) * cell, y: r * rowH };
  });
  return positions;
}

// الشجرة: المفهوم في الأعلى، ثم فروع حسب عدد المواضع، وتحت كل فرع سوره مرتبة
const TREE_BUCKETS = [
  { id: "b1", min: 20 },
  { id: "b2", min: 10 },
  { id: "b3", min: 5 },
  { id: "b4", min: 2 },
  { id: "b5", min: 1 }
];

function treePositions(sorted) {
  const dict = I18N[currentLang];
  const cell = 124;
  const rowH = 112;
  const groups = TREE_BUCKETS.map((b) => ({ ...b, items: [] }));
  sorted.forEach((n) => {
    const c = (currentMatchesBySurah[n.data("surahId")] || []).length;
    groups.find((g) => c >= g.min).items.push(n);
  });
  const used = groups.filter((g) => g.items.length);
  const total = sorted.length;
  const aspect = Math.max(0.6, Math.min(3, cy.width() / Math.max(cy.height() - 140, 1)));
  // نختار عدد الصفوف الذي يجعل نسبة الشجرة أقرب لنسبة المساحة، فتملؤها
  const stageAspect = cy.width() / Math.max(cy.height(), 1);
  let best = null;
  for (let rows = 1; rows <= total; rows++) {
    const w = used.reduce((acc, g) => acc + Math.max(Math.ceil(g.items.length / rows) * cell, 260), 0) + 60 * (used.length - 1);
    const h = 260 + rows * rowH;
    const score = Math.abs(Math.log(w / h / stageAspect));
    if (!best || score < best.score) best = { rows, score };
  }
  const rows = best.rows;
  used.forEach((g) => {
    g.cols = Math.max(1, Math.ceil(g.items.length / rows));
  });
  const gap = 60;
  used.forEach((g) => {
    g.blockW = Math.max(g.cols * cell, 260);
  });
  const width = used.reduce((w, g) => w + g.blockW, 0) + gap * (used.length - 1);
  const isRtl = document.documentElement.dir === "rtl";
  let cursor = -width / 2;
  const positions = { concept: { x: 0, y: -260 } };
  const bucketEls = [];
  used.forEach((g) => {
    const blockW = g.blockW;
    const innerPad = (blockW - g.cols * cell) / 2;
    const startX = isRtl ? width / 2 - (cursor + width / 2) - blockW : cursor;
    const centerX = startX + blockW / 2;
    bucketEls.push({
      group: "nodes",
      data: { id: `bucket_${g.id}`, type: "bucket", label: dict.treeBucket(g.id, g.items.length) },
      position: { x: centerX, y: -120 }
    });
    bucketEls.push({ group: "edges", data: { id: `e_bucket_${g.id}`, source: "concept", target: `bucket_${g.id}`, edgeType: "tree" } });
    g.items.forEach((n, i) => {
      const r = Math.floor(i / g.cols);
      const c = i % g.cols;
      const x = isRtl ? startX + blockW - innerPad - cell / 2 - c * cell : startX + innerPad + cell / 2 + c * cell;
      positions[n.id()] = { x, y: r * rowH };
    });
    cursor += blockW + gap;
  });
  return { positions, bucketEls };
}

function surahRingLayoutOptions() {
  cy.remove('[type="bucket"]');
  if (graphLayoutMode === "tree" || graphLayoutMode === "grid") {
    const sorted = cy.nodes('[type="surah"]').sort((a, b) =>
      (currentMatchesBySurah[b.data("surahId")] || []).length - (currentMatchesBySurah[a.data("surahId")] || []).length
    );
    let positions;
    if (graphLayoutMode === "tree") {
      const t = treePositions(sorted);
      positions = t.positions;
      cy.add(t.bucketEls);
    } else {
      positions = surahRowsPositions(sorted, 210);
    }
    cy.edges('[edgeType="hierarchy"]').addClass("grid-edge");
    return { name: "preset", animate: false, fit: false, positions: (node) => positions[node.id()] || node.position() };
  }
  cy.edges().removeClass("tree-edge grid-edge");
  const surahs = cy.nodes('[type="surah"]').sort((a, b) => {
    const ca = (currentMatchesBySurah[a.data("surahId")] || []).length;
    const cb = (currentMatchesBySurah[b.data("surahId")] || []).length;
    return cb - ca;
  });
  // الشكل يأخذ نسبة المساحة نفسها فيملؤها بدل أن يبقى دائرة في الوسط
  const aspect = Math.max(0.6, Math.min(3.2, cy.width() / Math.max(cy.height() - 50, 1)));
  const cell = 124;
  const rowH = cell * 0.88;
  const total = surahs.length + 7;
  let cols = Math.max(1, Math.round(Math.sqrt(total * aspect * (cell / rowH) ** -1)));
  let rows = Math.ceil(total / cols);
  while ((cols - 1) * Math.ceil(total / (cols - 1)) >= total && cols > 1 && cols / rows > aspect * 1.25) {
    cols--;
    rows = Math.ceil(total / cols);
  }
  if (cols % 2 === 0 && cols * rows - total > rows) cols--;
  rows = Math.ceil(total / cols) + (Math.ceil(total / cols) % 2 === 0 ? 1 : 0);
  const midR = (rows - 1) / 2;
  const midC = (cols - 1) / 2;
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c - midC) * cell + (r % 2 ? cell / 2 : 0) - (Math.round(midR) % 2 ? cell / 2 : 0);
      const y = (r - midR) * rowH;
      // مسافة «شبه مستطيلة» تملأ زوايا المساحة أيضاً
      cells.push({ x, y, d: Math.pow(Math.pow(Math.abs(x / aspect), 4) + Math.pow(Math.abs(y), 4), 0.25) });
    }
  }
  cells.sort((p, q) => p.d - q.d);
  const positions = { concept: { x: cells[0].x, y: cells[0].y } };
  // نترك الحلقة الأولى حول المفهوم فارغة ليتسع لدائرة أكبر
  const free = cells.slice(1).filter((c) => Math.hypot(c.x - cells[0].x, c.y - cells[0].y) > cell * 1.05);
  surahs.forEach((n, i) => {
    const c = free[i];
    if (c) positions[n.id()] = { x: c.x, y: c.y };
  });
  return {
    name: "preset",
    animate: false,
    fit: false,
    positions: (node) => positions[node.id()] || node.position()
  };
}

// إبقاء الكتابة مقروءة عند أي تكبير: لا يقل الخط الظاهر عن ١٢ بكسل
function applyReadableLabels() {
  if (!cy) return;
  const z = cy.zoom() || 1;
  const wide = graphLayoutMode !== "honeycomb";
  const surahFont = Math.min(wide ? 30 : 23, Math.max(15, 14 / z));
  const verseFont = Math.min(19, Math.max(14, 12.5 / z));
  cy.batch(() => {
    // كلمة البحث أكبر دائرة في الرسم دائماً، ليكون واضحاً عمّ نبحث
    const surahMax = Math.min(wide ? 120 : 112, surahFont * 4.6);
    cy.nodes('[type="concept"]').forEach((n) => {
      const size = Math.max(n.data("size") || 90, surahMax * 1.6);
      // الخط يملأ الدائرة: كلمة قصيرة مثل «علم» تكبر أكثر
      // الخط يناسب الدائرة: نحسب أطول كلمة وعدد الأسطر فلا يخرج النص منها
      const words = String(n.data("label") || "").split(/\s+/).filter(Boolean);
      const longest = Math.max(2, ...words.map((w) => w.length));
      const lines = Math.max(1, words.length);
      const font = Math.max(
        12,
        Math.min(size * 0.42, (size * 0.78) / (longest * 0.58), (size * 0.72) / (lines * 1.2))
      );
      n.style({
        width: size,
        height: size,
        "font-size": font,
        "font-weight": 700,
        "text-max-width": size - 18
      });
    });
    cy.nodes('[type="surah"]').forEach((n) => {
      const base = n.data("size") || 70;
      const size = Math.max(base, Math.min(wide ? 120 : 112, surahFont * 4.6));
      n.style({ width: size, height: size, "font-size": surahFont, "text-max-width": size - 8 });
    });
    cy.nodes('[type="verse"]').forEach((n) => {
      const size = 62;
      n.style({ width: size, height: size, "font-size": verseFont, "text-max-width": size - 4 });
    });
  });
}

function stretchGraphToStage() {
  if (!cy || cy.nodes().length < 3) return;
  const bb = cy.nodes().boundingBox();
  if (!bb.w || !bb.h) return;
  const target = cy.width() / Math.max(cy.height(), 1);
  const current = bb.w / bb.h;
  if (current >= target * 0.95) return;
  const k = Math.min(target / current, 1.9);
  const cx = (bb.x1 + bb.x2) / 2;
  cy.nodes().positions((n) => {
    const p = n.position();
    return { x: cx + (p.x - cx) * k, y: p.y };
  });
}

function conceptNodeElement(label) {
  const text = String(label || "").trim();
  const len = text.length;
  const size = Math.min(120, Math.max(82, 46 + len * 5));
  const fontSize = len <= 6 ? 19 : len <= 12 ? 16 : 14;
  return {
    data: {
      id: "concept",
      label: text,
      type: "concept",
      size,
      fontSize: `${fontSize}px`,
      textWidth: `${size - 14}px`
    }
  };
}

function initGraph() {
  cy = cytoscape({
    container: document.getElementById("cy"),
    pixelRatio: "auto",
    minZoom: 0.2,
    maxZoom: 3.5,
    minZoomedFontSize: 0,
    wheelSensitivity: 0.35,
    userZoomingEnabled: true,
    userPanningEnabled: true,
    boxSelectionEnabled: false,
    style: [
      {
        selector: "node",
        style: {
          label: "data(label)",
          "font-family": "Tajawal, -apple-system, BlinkMacSystemFont, Segoe UI, Tahoma, sans-serif",
          "font-weight": "700",
          "text-valign": "center",
          "text-halign": "center",
          color: "#ffffff",
          "text-wrap": "wrap",
          "text-max-width": "70px"
        }
      },
      {
        selector: 'node[type="concept"]',
        style: {
          "background-color": "#c59b27",
          width: "data(size)",
          height: "data(size)",
          "font-size": "data(fontSize)",
          "text-max-width": "data(textWidth)"
        }
      },
      {
        selector: "node.hovered",
        style: {
          "border-width": 3,
          "border-color": "#c59b27",
          "font-size": "17px",
          "text-max-width": "110px",
          "text-outline-color": "#1b4d3e",
          "text-outline-width": 2,
          "z-index": 99
        }
      },
      {
        selector: 'node[type="surah"]',
        style: {
          "background-color": "#1b4d3e",
          width: "data(size)",
          height: "data(size)",
          "font-size": "14px"
        }
      },
      {
        selector: 'node[type="verse"]',
        style: {
          "background-color": "#2b6cb0",
          width: 58,
          height: 58,
          "font-size": "13px",
          "z-index": 20
        }
      },
      {
        selector: 'edge[edgeType="hierarchy"]',
        style: {
          width: 1.8,
          "line-color": "#94a3b8",
          "curve-style": "bezier",
          "font-size": "11.5px",
          "font-weight": "700",
          color: "#334155"
        }
      },
      {
        selector: "edge.tree-edge",
        style: {
          "curve-style": "taxi",
          "taxi-direction": "downward",
          "taxi-turn": "60%",
          width: 1.4,
          "line-color": "#b9c4bd"
        }
      },
      {
        selector: "edge.grid-edge",
        style: { display: "none" }
      },
      {
        selector: 'edge[edgeType="tree"]',
        style: {
          "curve-style": "taxi",
          "taxi-direction": "downward",
          "taxi-turn": "50%",
          width: 2,
          "line-color": "#c9b79c"
        }
      },
      {
        selector: 'node[type="bucket"]',
        style: {
          shape: "round-rectangle",
          width: "label",
          height: 34,
          padding: "10px",
          "background-color": "#f3e8d8",
          "border-width": 1.5,
          "border-color": "#c86d3b",
          color: "#7a3e1d",
          "font-size": "20px",
          "text-wrap": "wrap",
          "text-max-width": "250px",
          height: 58,
          events: "no"
        }
      },
      {
        selector: "edge.thin-verse-edge",
        style: { width: 0.8, opacity: 0.45, "line-color": "#2f5d8a", "z-index": 0 }
      },
      {
        selector: "node.verse-head",
        style: { height: 34, "font-size": "18px", "font-weight": 700 }
      },
      {
        selector: 'edge[edgeType="cooccur"]',
        style: {
          width: 1.5,
          "line-color": "#d97706",
          "line-style": "dashed",
          "curve-style": "bezier",
          opacity: 0.5,
          label: "data(label)",
          "font-size": "10.5px",
          color: "#b45309"
        }
      },
      {
        selector: "node.dimmed",
        style: {
          "background-color": "#7c9a8e",
          color: "#ffffff",
          opacity: 0.85
        }
      },
      {
        selector: "edge.dimmed",
        style: {
          opacity: 0.25
        }
      },
      {
        selector: "node.focused-surah",
        style: {
          "border-width": 4,
          "border-color": "#c59b27",
          "background-color": "#1b4d3e",
          opacity: 1,
          "z-index": 15
        }
      }
    ]
  });

  cy.on("tap", "node", (evt) => {
    const node = evt.target;
    const type = node.data("type");
    if (type === "surah") {
      expandSurahNode(node.data("surahId"));
    } else if (type === "verse") {
      showVerseContext(node.data("surahId"), node.data("verseId"), node.data("occ"));
    }
  });

  cy.on("mouseover", "node", (evt) => {
    evt.target.addClass("hovered");
    showGraphTooltip(evt.target, evt.renderedPosition);
  });
  cy.on("mousemove", "node", (evt) => moveGraphTooltip(evt.renderedPosition));
  cy.on("mouseout", "node", (evt) => {
    evt.target.removeClass("hovered");
    hideGraphTooltip();
  });
  cy.on("pan zoom", hideGraphTooltip);
  let labelFrame = null;
  cy.on("zoom", () => {
    if (labelFrame) return;
    labelFrame = requestAnimationFrame(() => {
      labelFrame = null;
      applyReadableLabels();
    });
  });

  // تكبير وتصغير متحرك وسلس حول مركز الرسم
  const smoothZoom = (factor, renderedPosition) => {
    cy.stop(true, true);
    const level = Math.max(cy.minZoom(), Math.min(cy.maxZoom(), cy.zoom() * factor));
    const rp = renderedPosition || { x: cy.width() / 2, y: cy.height() / 2 };
    const pan = cy.pan();
    const modelX = (rp.x - pan.x) / cy.zoom();
    const modelY = (rp.y - pan.y) / cy.zoom();
    cy.animate(
      { zoom: level, pan: { x: rp.x - modelX * level, y: rp.y - modelY * level } },
      { duration: 260, easing: "ease-out-cubic" }
    );
  };
  document.getElementById("zoomInBtn").addEventListener("click", () => smoothZoom(1.4));
  document.getElementById("zoomOutBtn").addEventListener("click", () => smoothZoom(1 / 1.4));
  // نقر مزدوج على مساحة فارغة للتكبير عند تلك النقطة
  cy.on("dbltap", (evt) => {
    if (evt.target === cy) smoothZoom(1.6, evt.renderedPosition);
  });
  document.getElementById("fitGraphBtn").addEventListener("click", () => {
    cy.stop(true, true);
    cy.nodes('[type="verse"], [id^="vhead_"]').remove();
    cy.elements().removeClass("dimmed focused-surah");
    if (window._lastExpandedSurah && window._lastExpandedPos) {
      cy.getElementById(`s_${window._lastExpandedSurah}`).position(window._lastExpandedPos);
      window._lastExpandedSurah = null;
      window._lastExpandedPos = null;
    }
    cy.resize();
    cy.animate({ fit: { eles: cy.elements(), padding: 44 } }, { duration: 320, easing: "ease-out-cubic" });
  });
}

function resetInspectorPanel() {
  openVerseWindow();
  selectedSurahId = null;
  selectedVerseOcc = null;
  const container = document.getElementById("inspectorContent");
  const hintEl = document.getElementById("inspectorHint");
  if (container) container.innerHTML = "";
  if (hintEl) hintEl.style.display = "block";
  renderContextExtensionBlocks([]);
}

function computeSurahCooccurrenceEdges(surahIds) {
  if (!quranData.surah_signatures || surahIds.length < 2) return [];
  const edges = [];
  const addedPairs = new Set();
  const targetSurahs = surahIds.slice(0, 18);

  targetSurahs.forEach((sA) => {
    const sigA = new Set(quranData.surah_signatures[String(sA)] || []);
    if (!sigA.size) return;

    const candidates = [];
    targetSurahs.forEach((sB) => {
      if (sA === sB) return;
      const sigB = new Set(quranData.surah_signatures[String(sB)] || []);
      if (!sigB.size) return;

      let shared = 0;
      sigA.forEach((w) => {
        if (sigB.has(w)) shared++;
      });
      const jaccard = shared / (sigA.size + sigB.size - shared);
      if (jaccard >= 0.24) {
        candidates.push({ sB, jaccard });
      }
    });

    candidates
      .sort((a, b) => b.jaccard - a.jaccard)
      .slice(0, 2)
      .forEach(({ sB, jaccard }) => {
        const pairKey = sA < sB ? `${sA}_${sB}` : `${sB}_${sA}`;
        if (!addedPairs.has(pairKey)) {
          addedPairs.add(pairKey);
          edges.push({
            data: {
              id: `co_${pairKey}`,
              source: `s_${sA}`,
              target: `s_${sB}`,
              edgeType: "cooccur",
              label: `${Math.round(jaccard * 100)}%`
            }
          });
        }
      });
  });

  return edges;
}

function updateCorpusStats(occs) {
  const dict = I18N[currentLang];
  const container = document.getElementById("corpusStatsContent");
  if (!occs.length) {
    container.innerHTML = `<div class="stat-box"><div class="stat-title">${dict.statTotal}</div><div class="stat-val">0</div></div>`;
    return;
  }

  const tagCounts = {};
  const pfnCounts = {};
  let nounCount = 0;
  let verbCount = 0;

  occs.forEach((o) => {
    if (o.tag) {
      tagCounts[o.tag] = (tagCounts[o.tag] || 0) + 1;
      if (o.tag.startsWith("NOUN") || o.tag === "GERUND") nounCount++;
      if (["PV", "IV", "CV"].includes(o.tag) || o.tag.startsWith("VERB")) verbCount++;
    }
    if (o.pfn) {
      pfnCounts[o.pfn] = (pfnCounts[o.pfn] || 0) + 1;
    }
  });

  const topTag = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0];
  const topPfn = Object.entries(pfnCounts).sort((a, b) => b[1] - a[1])[0];
  const nounPct = Math.round((nounCount / occs.length) * 100);
  const verbPct = Math.round((verbCount / occs.length) * 100);

  container.innerHTML = `
    <div class="stat-box">
      <div class="stat-title">${dict.statRatioTitle}</div>
      <div class="stat-val">${dict.statRatioVal(nounPct, verbPct)}</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">${dict.statTopTag}</div>
      <div class="stat-val">${topTag ? `${topTag[0]} (${topTag[1]})` : "—"}</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">${dict.statTopPfn}</div>
      <div class="stat-val">${topPfn ? `${topPfn[0]} (${topPfn[1]})` : "—"}</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">${dict.statTotal}</div>
      <div class="stat-val">${dict.statTotalUnit(occs.length)}</div>
    </div>
  `;
}

function renderSurahColumnList(surahIds) {
  const dict = I18N[currentLang];
  const listEl = document.getElementById("surahColumnList");
  const badgeEl = document.getElementById("surahCountBadge");
  const totalOccs = surahIds.reduce((n, id) => n + (currentMatchesBySurah[id] || []).length, 0);
  badgeEl.textContent = dict.surahBadge(surahIds.length, totalOccs);
  listEl.innerHTML = "";

  surahIds.forEach((sId) => {
    const count = currentMatchesBySurah[sId].length;
    const surahName = getSurahName(sId);
    const btn = document.createElement("button");
    btn.className = "surah-row-btn";
    btn.dataset.surahId = sId;
    btn.innerHTML = `
      <span>${dict.surahPrefix(sId, surahName)}</span>
      <span class="surah-row-badge">${count}</span>
    `;
    btn.addEventListener("click", () => expandSurahNode(sId));
    listEl.appendChild(btn);
  });

  // القائمة المنسدلة للسور
  const sel = document.getElementById("surahSelect");
  if (sel) {
    sel.innerHTML =
      `<option value="">${dict.pickSurah}</option>` +
      surahIds
        .map((sId) => `<option value="${sId}">${dict.surahPrefix(sId, getSurahName(sId))} (${currentMatchesBySurah[sId].length})</option>`)
        .join("");
    sel.value = "";
  }
}



function resetVerseListPanel() {
  const listEl = document.getElementById("verseColumnList");
  const badgeEl = document.getElementById("verseCountBadge");
  const dict = (typeof I18N !== "undefined" && I18N[currentLang]) || {};
  if (badgeEl) badgeEl.textContent = "0";
  const vSel = document.getElementById("verseSelect");
  if (vSel) {
    vSel.innerHTML = `<option value="">${dict.pickVerse || "—"}</option>`;
    vSel.disabled = true;
  }
  if (listEl) {
    listEl.innerHTML = `<p class="muted-hint small-hint">${dict.verseListHint || "اختر سورة لعرض آياتها هنا."}</p>`;
  }
}

function renderVerseColumnList(surahId, verseGroups, activeVerseId = null) {
  const listEl = document.getElementById("verseColumnList");
  const badgeEl = document.getElementById("verseCountBadge");
  if (!listEl || !badgeEl) return;

  const dict = (typeof I18N !== "undefined" && I18N[currentLang]) || {};
  badgeEl.textContent = typeof dict.verseBadge === "function" ? dict.verseBadge(verseGroups.length) : verseGroups.length;
  listEl.innerHTML = "";

  verseGroups.forEach((group) => {
    const verseText = (quranData && quranData.verses && quranData.verses[`${surahId}:${group.v}`]) || "";
    const mult = group.items.length > 1 ? ` (×${group.items.length})` : "";
    const verseLabel = typeof dict.verseNode === "function" ? dict.verseNode(group.v) : `آية ${group.v}`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `verse-row-btn ${group.v === activeVerseId ? "active" : ""}`;
    btn.dataset.verseId = group.v;
    btn.innerHTML = `
      <span>${verseLabel}${mult}</span>
      <span class="verse-row-snippet">${verseText}</span>
    `;
    btn.addEventListener("click", () => {
      if (typeof showVerseContext === "function") {
        showVerseContext(surahId, group.v, group.items[0], verseGroups);
      }
    });
    listEl.appendChild(btn);
  });

  // القائمة المنسدلة للآيات
  const vSel = document.getElementById("verseSelect");
  if (vSel) {
    window._verseGroupsForSelect = { surahId, verseGroups };
    vSel.innerHTML = verseGroups
      .map((g) => {
        const t = ((quranData && quranData.verses && quranData.verses[`${surahId}:${g.v}`]) || "").split(" ").slice(0, 5).join(" ");
        const mult = g.items.length > 1 ? ` ×${g.items.length}` : "";
        return `<option value="${g.v}">${g.v}${mult} — ${t}…</option>`;
      })
      .join("");
    vSel.disabled = verseGroups.length === 0;
    if (activeVerseId) vSel.value = String(activeVerseId);
  }
}

// ربط القائمتين المنسدلتين بالرسم والسياق
document.getElementById("surahSelect")?.addEventListener("change", (e) => {
  const id = Number(e.target.value);
  if (id) expandSurahNode(id);
});
document.getElementById("verseSelect")?.addEventListener("change", (e) => {
  const data = window._verseGroupsForSelect;
  if (!data) return;
  const v = Number(e.target.value);
  const g = data.verseGroups.find((x) => x.v === v);
  if (g) showVerseContext(data.surahId, g.v, g.items[0], data.verseGroups);
});

function expandSurahNode(surahId) {
  if (!cy) return;
  const dict = I18N[currentLang];
  selectedSurahId = surahId;
  const occs = currentMatchesBySurah[surahId] || [];

  cy.stop(true, true);
  cy.nodes('[type="verse"], [id^="vhead_"]').remove();
  cy.elements().removeClass("dimmed focused-surah");

  if (window._lastExpandedSurah && window._lastExpandedPos) {
    const prevNode = cy.getElementById(`s_${window._lastExpandedSurah}`);
    if (prevNode.length) {
      prevNode.position(window._lastExpandedPos);
    }
  }

  document.querySelectorAll(".surah-row-btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.surahId) === surahId);
  });
  const sSel = document.getElementById("surahSelect");
  if (sSel) sSel.value = String(surahId);

  const verseGroups = [];
  const byVerse = new Map();
  occs.forEach((occ) => {
    if (!byVerse.has(occ.v)) {
      const group = { v: occ.v, items: [] };
      byVerse.set(occ.v, group);
      verseGroups.push(group);
    }
    byVerse.get(occ.v).items.push(occ);
  });

  renderVerseColumnList(surahId, verseGroups, verseGroups[0]?.v || null);
  const surahNode = cy.getElementById(`s_${surahId}`);
  const conceptNode = cy.getElementById("concept");
  if (!surahNode.length) return;

  // تبقى الشبكة كلها ظاهرة (باهتة قليلاً)، والسورة المختارة تخرج إلى جانبها مع آياتها
  window._lastExpandedSurah = surahId;
  window._lastExpandedPos = { ...surahNode.position() };
  const mainNodes = cy.nodes('[type="concept"], [type="surah"]').not(surahNode);
  const bb = mainNodes.union(cy.nodes('[type="bucket"]')).boundingBox();
  const isRtl = currentLang === "ar";
  const dirSign = isRtl ? 1 : -1;
  const sideX = isRtl ? bb.x2 + 130 : bb.x1 - 130;
  // في الشجرة والمربع تبقى السورة في مكانها وتظهر آياتها بجانب الرسم
  const keepInPlace = graphLayoutMode !== "honeycomb";
  const centerY = (bb.y1 + bb.y2) / 2;
  if (!keepInPlace) surahNode.position({ x: sideX, y: centerY });
  surahNode.addClass("focused-surah");
  mainNodes.not("#concept").addClass("dimmed");
  cy.edges().not(`#e_c_${surahId}`).addClass("dimmed");

  const n = verseGroups.length;
  const step = keepInPlace ? 84 : 72;
  const maxRows = Math.max(3, Math.floor((bb.y2 - bb.y1) / step) + (keepInPlace ? 1 : 0));
  const cols = Math.max(keepInPlace ? 1 : 2, Math.ceil(n / maxRows));
  const rows = Math.ceil(n / cols);
  const startY = centerY - ((rows - 1) * step) / 2;
  const newNodes = [];
  verseGroups.forEach((group, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const vNodeId = `v_${surahId}_${group.v}`;
    newNodes.push({
      data: {
        id: vNodeId,
        label: group.items.length > 1 ? `${group.v}\n×${group.items.length}` : `${group.v}`,
        type: "verse",
        surahId: surahId,
        verseId: group.v,
        occ: group.items[0],
        allOccs: group.items
      },
      position: { x: sideX + dirSign * ((keepInPlace ? 10 : 120) + c * step), y: startY + r * step }
    });
    newNodes.push({
      data: { id: `e_${surahId}_${vNodeId}`, source: `s_${surahId}`, target: vNodeId, edgeType: "hierarchy", label: "" }
    });
  });
  if (keepInPlace) {
    // في الشجرة والمربع: خطوط رفيعة من السورة إلى آياتها، تمر خلف الدوائر
    newNodes.forEach((el) => {
      if (el.data.source) el.classes = "thin-verse-edge";
    });
  }
  cy.add(newNodes);
  openVerseWindow();
  applyReadableLabels();
  if (graphLayoutMode === "honeycomb") {
    cy.animate({ fit: { eles: cy.elements(), padding: 36 } }, { duration: 320, easing: "ease-out-cubic" });
  } else {
    // في الشجرة والمربع: الرسم كله بحجم مقروء، ويبدأ من جهة السورة المختارة
    fitSpacious();
  }

  if (verseGroups.length > 0) {
    showVerseContext(surahId, verseGroups[0].v, verseGroups[0].items[0], verseGroups);
  }
}

function renderContextExtensionBlocks(blocks = []) {
  const slot = document.getElementById("contextExtensionsSlot");
  if (!slot) return;
  if (!Array.isArray(blocks) || blocks.length === 0) {
    slot.innerHTML = "";
    return;
  }
  slot.innerHTML = blocks
    .map(
      (b) => `
      <section class="verse-card context-ext-card" data-ext-id="${b.id || ""}">
        <div class="verse-header"><span>${b.title || ""}</span></div>
        <div class="context-ext-body">${b.html || ""}</div>
      </section>`
    )
    .join("");
}

function showVerseContext(surahId, verseId, occ, verseGroups = null, extraBlocks = []) {
  const vSelSync = document.getElementById("verseSelect");
  if (vSelSync && !vSelSync.disabled) vSelSync.value = String(verseId);
  const dict = I18N[currentLang];
  selectedSurahId = surahId;
  selectedVerseOcc = occ;

  if (!verseGroups) {
    const occs = currentMatchesBySurah[surahId] || [];
    const byVerse = new Map();
    verseGroups = [];
    occs.forEach((o) => {
      if (!byVerse.has(o.v)) {
        const g = { v: o.v, items: [] };
        byVerse.set(o.v, g);
        verseGroups.push(g);
      }
      byVerse.get(o.v).items.push(o);
    });
  }

  const hintEl = document.getElementById("inspectorHint");
  if (hintEl) hintEl.style.display = "none";
  openVerseWindow();

  const container = document.getElementById("inspectorContent");
  const surahName = getSurahName(surahId);
  const prevText = quranData.verses[`${surahId}:${verseId - 1}`];
  const currText = quranData.verses[`${surahId}:${verseId}`] || "";
  const nextText = quranData.verses[`${surahId}:${verseId + 1}`];

  const activeGroup = verseGroups.find((g) => g.v === verseId);
  const wordsToHighlight = activeGroup
    ? [...new Set(activeGroup.items.map((i) => i.w))]
    : [occ && occ.w];
  let highlighted = currText;
  wordsToHighlight.forEach((w) => {
    if (w) {
      highlighted = highlighted.split(w).join(`<span class="highlight">${w}</span>`);
    }
  });

  let pillsHtml = `<div class="verse-pill-bar">`;
  verseGroups.forEach((g) => {
    const activeCls = g.v === verseId ? "active" : "";
    const mult = g.items.length > 1 ? ` ×${g.items.length}` : "";
    pillsHtml += `<button class="verse-jump-pill ${activeCls}" data-v="${g.v}">${g.v}${mult}</button>`;
  });
  pillsHtml += `</div>`;

  const itemsList = activeGroup ? activeGroup.items : occ ? [occ] : [];
  const metaRowsHtml = itemsList
    .map((item) => {
      if (item.isSemantic && item.semanticMeta) {
        const sm = item.semanticMeta;
        const badgeText =
          sm.match_type === "conceptual_inference" ? dict.semInference : dict.semExpansion;
        const tagsBadges = (sm.morph_tags || [])
          .map((t) => `<span class="tag-pill">${t}</span>`)
          .join(" ");
        return `
        <div class="morph-meta" style="background:#fdf8f3; border-inline-start:3px solid #c86d3b;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <strong style="color:#c86d3b;">${badgeText}</strong>
            <span style="background:#2c5e4f; color:#fff; padding:1px 7px; border-radius:99px; font-size:0.74rem; font-weight:700;">${dict.semMatch(Math.round(sm.score * 100))}</span>
          </div>
          <div style="color:#231b17; line-height:1.55; margin-bottom:6px;"><strong>${dict.semReason}:</strong> ${sm.reason}</div>
          <div><strong>${dict.semTags}:</strong> ${tagsBadges || "—"}</div>
        </div>`;
      }
      return `
      <div class="morph-meta morph-row">
        <div><strong>${dict.wordLabel}:</strong> ${item.w} | <strong>${dict.stemLabel}:</strong> ${item.stem} <span class="tag-pill">${item.tag || "—"}</span></div>
        <div><strong>${dict.roleLabel}:</strong> ${item.role || "—"} | <strong>${dict.posLabel}:</strong> ${item.pos || "—"}</div>
        <div><strong>${dict.pfnLabel}:</strong> ${item.pfn || "—"} | <strong>${dict.cmLabel}:</strong> ${item.cm || "—"}</div>
      </div>`;
    })
    .join("");

  // التفاصيل الصرفية مطوية حتى يبقى التركيز على نص الآية
  const hasMorphRows = itemsList.some((i) => !(i.isSemantic && i.semanticMeta));
  const metaBlock = hasMorphRows
    ? `<details class="morph-details"><summary>${dict.morphDetails}</summary>${metaRowsHtml}</details>`
    : metaRowsHtml;

  let html = pillsHtml;

  if (prevText) {
    html += `
      <div class="verse-card context prev-verse">
        <div class="verse-header"><span>${dict.prevContext(surahName, verseId - 1)}</span></div>
        <div class="ayah-text">${prevText}</div>
      </div>`;
  }

  html += `
    <div class="verse-card primary-verse" id="targetVerseCard">
      <div class="verse-header">
        <span>${dict.currHeader(surahName, verseId)}</span>
        <span>${itemsList.length}×</span>
      </div>
      <div class="ayah-text">${highlighted}</div>
      ${metaBlock}
    </div>`;

  if (nextText) {
    html += `
      <div class="verse-card context next-verse">
        <div class="verse-header"><span>${dict.nextContext(surahName, verseId + 1)}</span></div>
        <div class="ayah-text">${nextText}</div>
      </div>`;
  }

  container.innerHTML = html;
  renderContextExtensionBlocks(extraBlocks);

  const windowBody = document.querySelector("#contextColumn .verse-window-body");
  if (windowBody) {
    windowBody.scrollTop = 0;
  }

  container.querySelectorAll(".verse-jump-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetV = Number(btn.dataset.v);
      const targetGroup = verseGroups.find((g) => g.v === targetV);
      if (targetGroup) {
        showVerseContext(surahId, targetV, targetGroup.items[0], verseGroups, extraBlocks);
      }
    });
  });
}



document.querySelectorAll(".lang-btn").forEach((btn) => {
  btn.addEventListener("click", () => setLanguage(btn.dataset.lang));
});

document.getElementById("searchBtn").addEventListener("click", () => {
  runSearch(document.getElementById("searchInput").value);
});
document.getElementById("searchInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") runSearch(e.target.value);
});
document.querySelectorAll(".chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    const q = btn.getAttribute("data-q");
    document.getElementById("searchInput").value = q;
    runSearch(q);
  });
});

document.getElementById("morphFilter").addEventListener("change", () => runSearch(lastQuery));
document.getElementById("phrasalFilter").addEventListener("change", () => runSearch(lastQuery));
document.getElementById("cooccurToggle").addEventListener("change", () => runSearch(lastQuery));
document.getElementById("resetFiltersBtn").addEventListener("click", () => {
  document.getElementById("morphFilter").value = "ALL";
  document.getElementById("phrasalFilter").value = "ALL";
  document.getElementById("cooccurToggle").checked = false;
  runSearch(lastQuery);
});

// ==========================================
// قسم البصمة البنيوية والعدسة المكبرة
// ==========================================
let fingerprintData = null;
let currentAppMode = "explorer";
let currentFpSubMode = "surah";
let renderedBarsMeta = [];
let currentCanvasItems = [];
let currentIsWholeQuran = false;
let hoverMouseX = null;
let lockedBarIndex = null;

const CATEGORY_COLORS = {
  nominal: "#1b4d3e",
  verbal: "#2563eb",
  directive: "#d97706",
  warning: "#dc2626",
  // Meaning-based categories (build_verse_meaning.py): eleven clearly
  // different hues, so no two categories read as the same colour.
  aqida: "#1f7a4d",
  kawni: "#17becf",
  thana: "#e6b800",
  qasas: "#1f4fbf",
  ahkam: "#8e44ad",
  wad: "#f28e2b",
  waid: "#d62728",
  ahwal: "#8c6d4f",
  jadal: "#c2185b",
  mawiza: "#64748b",
  dua: "#0b1f3a"
};

const MEANING_LABELS = {
  ar: {
    aqida: "عقيدة وتوحيد", kawni: "آيات كونية ونعم", thana: "ثناء وتمجيد", qasas: "قصص وأخبار",
    ahkam: "أحكام وتشريع", wad: "وعد وبشارة", waid: "وعيد وإنذار", ahwal: "أحوال الناس وأصنافهم",
    jadal: "جدل وحجاج", mawiza: "موعظة وأمثال", dua: "دعاء ومناجاة"
  },
  en: {
    aqida: "Creed & oneness of God", kawni: "Signs in creation & blessings", thana: "Praise & glorification",
    qasas: "Stories & reports", ahkam: "Rulings & law", wad: "Promise & glad tidings", waid: "Threat & warning",
    ahwal: "Kinds of people", jadal: "Argument & refutation", mawiza: "Exhortation & parables", dua: "Prayer & supplication"
  },
  tr: {
    aqida: "İnanç ve tevhid", kawni: "Kâinattaki ayetler ve nimetler", thana: "Övgü ve yüceltme",
    qasas: "Kıssalar ve haberler", ahkam: "Hükümler", wad: "Vaat ve müjde", waid: "Tehdit ve uyarı",
    ahwal: "İnsanların halleri", jadal: "Tartışma ve delil", mawiza: "Öğüt ve meseller", dua: "Dua ve münacat"
  }
};

function getCategoryLabel(category) {
  const dict = I18N[currentLang];
  const map = {
    nominal: dict.catNominal,
    verbal: dict.catVerbal,
    directive: dict.catDirective,
    warning: dict.catWarning
  };
  return map[category] || (MEANING_LABELS[currentLang] || MEANING_LABELS.ar)[category] || category;
}

// Legend: the meaning categories when the data has them, else the four grammatical ones.
function renderFingerprintLegend() {
  const box = document.getElementById("fingerprintLegend");
  if (!box || !fingerprintData) return;
  const cats = (fingerprintData.meaning_categories || []).map((c) => c.key);
  if (!cats.length) return;
  box.querySelectorAll(".fp-cat-legend").forEach((el) => el.remove());
  box.querySelectorAll("[data-i18n^='cat']").forEach((el) => el.parentElement.style.display = "none");
  const note = box.querySelector(".legend-thickness-note");
  cats.forEach((k) => {
    const span = document.createElement("span");
    span.className = "fp-cat-legend";
    span.innerHTML = `<i class="bar-sample" style="background:${CATEGORY_COLORS[k]};"></i> <span>${getCategoryLabel(k)}</span>`;
    box.insertBefore(span, note);
  });
}

async function loadFingerprintData() {
  if (fingerprintData) return fingerprintData;
  const res = await fetch(`./data/quran_fingerprints.json?v=${Date.now()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  fingerprintData = await res.json();
  populateFingerprintSelect();
  renderFingerprintLegend();
  return fingerprintData;
}

function populateFingerprintSelect() {
  const select = document.getElementById("fpSurahSelect");
  if (!select || !fingerprintData) return;
  const dict = I18N[currentLang];
  const current = select.value || "1";
  select.innerHTML = "";
  for (let i = 1; i <= 114; i++) {
    const s = fingerprintData.surahs[String(i)];
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = dict.fpOption(i, getSurahName(i), s.num_verses);
    select.appendChild(opt);
  }
  select.value = current;
}

function updateInspectorCard(it, isLocked = false) {
  if (!it) return;
  const dict = I18N[currentLang];
  const hint = document.getElementById("inspectorHint");
  if (hint) hint.style.display = "none";
  openVerseWindow(true);
  const badge = isLocked
    ? `<span style="background:#c59b27; color:#102a22; padding:2px 8px; border-radius:6px; font-size:0.75rem; font-weight:700;">${dict.fpLocked}</span>`
    : "";
  document.getElementById("inspectorContent").innerHTML = `
    <div class="verse-card" style="border-right: 4px solid ${CATEGORY_COLORS[it.category]};">
      <div class="verse-header" style="display:flex; justify-content:space-between; align-items:center;">
        <span class="verse-ref">${it.title}</span>
        ${badge}
      </div>
      <div style="font-size:0.82rem; color:#475569; margin:4px 0;">
        <strong>${dict.fpLength}:</strong> ${it.lengthLabel} | <strong>${dict.fpContent}:</strong> ${getCategoryLabel(it.category)}
      </div>
      <div class="verse-text" style="margin-top:8px; font-size:1.08rem;">${it.text}</div>
      ${renderVerseExplanation(it)}
      ${it.ref ? `<div class="fp-explain"><div class="fp-ex-title">${dict.tafsirTitle}</div><div class="fp-tafsir" data-ref="${it.ref}">…</div><div class="fp-ex-note">${dict.tafsirSource}</div></div>` : ""}
    </div>
  `;
  fillTafsir();
}

// Explains a verse line: why it got its colour (rule + the words that triggered
// it), the mix of signals across all four colours, and what its thickness means.
// al-Tafsir al-Muyassar, loaded once on first use and shown under the verse.
let tafsirData = null;
let tafsirLoading = null;
function fillTafsir() {
  const el = document.querySelector(".fp-tafsir");
  if (!el) return;
  const show = () => {
    const cur = document.querySelector(".fp-tafsir");
    if (cur) cur.textContent = (tafsirData && tafsirData.verses[cur.dataset.ref]) || "—";
  };
  if (tafsirData) return show();
  if (!tafsirLoading) {
    tafsirLoading = fetch("./data/tafsir_muyassar.json")
      .then((r) => r.json())
      .then((d) => { tafsirData = d; })
      .catch(() => { tafsirLoading = null; });
  }
  tafsirLoading.then(show);
}

function renderVerseExplanation(it) {
  if (!it.why) return "";
  const dict = I18N[currentLang];
  const chips = (label, words, cat) =>
    words && words.length
      ? `<div class="fp-ev-row"><span class="fp-ev-label" style="color:${CATEGORY_COLORS[cat]}">${label}:</span> ${words
          .map((w) => `<span class="fp-ev-word">${w}</span>`)
          .join(" ")}</div>`
      : "";
  const why = it.why;
  const evidence =
    chips(dict.evImperatives, why.imperatives, "directive") +
    chips(dict.evWarn, why.warn_words, "warning") +
    chips(dict.evVerbs, why.verbs, "verbal") +
    chips(dict.evNouns, why.nouns, "nominal");

  const order = ["nominal", "verbal", "directive", "warning"];
  const mixHtml = it.mix
    ? `<div class="fp-mix-bar">${order
        .filter((k) => it.mix[k] > 0)
        .map((k) => `<i style="width:${it.mix[k]}%; background:${CATEGORY_COLORS[k]}" title="${getCategoryLabel(k)} ${it.mix[k]}%"></i>`)
        .join("")}</div>
       <div class="fp-mix-legend">${order
         .map((k) => `<span><b style="background:${CATEGORY_COLORS[k]}"></b>${getCategoryLabel(k)} ${it.mix[k]}%</span>`)
         .join("")}</div>
       <div class="fp-ex-note">${dict.mixNote}</div>`
    : `<div class="fp-ex-note">${dict.mixEmpty}</div>`;

  const terms = it.topTerms || [];
  const thickHtml = terms.length
    ? `<div>${dict.thickVal(it.densityPct || 0)}</div>
       <div class="fp-ex-note">${dict.thickWhy} ${terms.map((t) => `<span class="fp-ev-word">${t.w}</span>`).join(" ")}</div>`
    : `<div class="fp-ex-note">${dict.thickEmpty}</div>`;

  let meaningHtml = "";
  if (it.meaning) {
    const sc = it.meaning.scores;
    const keys = Object.keys(sc).filter((k) => sc[k] > 0).sort((a, b) => sc[b] - sc[a]);
    meaningHtml = `
      <div class="fp-ex-title">${dict.whyTitle}</div>
      <div><span class="fp-cat-dot" style="background:${CATEGORY_COLORS[it.category]}"></span><b>${getCategoryLabel(it.category)}</b>: ${it.meaning.reason}</div>
      <div class="fp-mix-bar">${keys.map((k) => `<i style="width:${sc[k]}%; background:${CATEGORY_COLORS[k]}" title="${getCategoryLabel(k)} ${sc[k]}%"></i>`).join("")}</div>
      <div class="fp-mix-legend">${keys.map((k) => `<span><b style="background:${CATEGORY_COLORS[k]}"></b>${getCategoryLabel(k)} ${sc[k]}%</span>`).join("")}</div>
      <div class="fp-ex-note">${dict.meaningTitle}: ${dict.meaningNote}</div>
      <div class="fp-ex-title" style="margin-top:12px">${dict.grammarTitle}</div>`;
  }
  const grammarCat = it.grammarCategory || it.category;
  return `
    <div class="fp-explain">
      ${meaningHtml || `<div class="fp-ex-title">${dict.whyTitle}</div>`}
      <div><span class="fp-cat-dot" style="background:${CATEGORY_COLORS[grammarCat]}"></span>${getCategoryLabel(grammarCat)}: ${dict.whyRule[why.rule] || ""}</div>
      ${evidence}
      <div class="fp-ex-note">${dict.whyPriority}</div>
      <div class="fp-ex-title">${dict.mixTitle}</div>
      ${mixHtml}
      <div class="fp-ex-title">${dict.thickTitle}</div>
      ${thickHtml}
    </div>
  `;
}

function drawBarsOnCanvas(items, isWholeQuran = false) {
  currentCanvasItems = items;
  currentIsWholeQuran = isWholeQuran;

  const canvas = document.getElementById("voiceprintCanvas");
  if (!canvas) return -1;
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(240, rect.width || 800);
  const height = Math.max(360, rect.height || 440);

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  ctx.fillStyle = "#fdfcfb";
  ctx.fillRect(0, 0, width, height);

  const midY = height / 2;
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(28, midY);
  ctx.lineTo(width - 28, midY);
  ctx.stroke();

  const count = items.length;
  const padX = 36;
  const usableW = width - padX * 2;
  const baseStep = usableW / Math.max(count, 1);
  const maxVal = Math.max(...items.map((d) => Number(d.lengthVal) || 1), 1);
  const maxDensity = Math.max(...items.map((d) => Number(d.densityVal) || 0.001), 0.001);
  const maxHalfH = height * 0.40;

  const useLens = hoverMouseX !== null && count > 25;
  const lensRadius = 95;
  const lensStrength = 3.2;

  const weights = items.map((_, idx) => {
    if (!useLens) return 1;
    const baseX = width - padX - (idx + 0.5) * baseStep;
    const dist = Math.abs(baseX - hoverMouseX);
    if (dist >= lensRadius) return 1;
    const factor = 0.5 * (1 + Math.cos((Math.PI * dist) / lensRadius));
    return 1 + lensStrength * factor;
  });

  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const scaleUnit = usableW / Math.max(totalWeight, 1);

  renderedBarsMeta = [];
  let cursorRight = width - padX;
  let closestIdx = -1;
  let minCursorDist = Infinity;

  items.forEach((item, idx) => {
    const slotW = weights[idx] * scaleUnit;
    const x = cursorRight - slotW / 2;
    cursorRight -= slotW;

    if (hoverMouseX !== null) {
      const d = Math.abs(x - hoverMouseX);
      if (d < minCursorDist) {
        minCursorDist = d;
        closestIdx = idx;
      }
    }

    const boost = useLens ? (weights[idx] - 1) / lensStrength : 0;
    const val = Number(item.lengthVal) || 1;
    const normLen = Math.pow(val / maxVal, 0.72);
    const halfH = Math.min(height * 0.46, Math.max(12, normLen * maxHalfH * (1 + 0.16 * boost)));

    const normThick = (Number(item.densityVal) || 0.001) / maxDensity;
    const baseThick = Math.min(baseStep * 0.72, isWholeQuran ? 4.5 : 14);
    const lineW = Math.max(1.6, baseThick * (0.35 + 0.65 * normThick)) + boost * 3.2;

    renderedBarsMeta.push({
      idx,
      x,
      halfH,
      lineW,
      boost,
      hitHalfW: Math.max(slotW / 2, 4),
      item
    });
  });

  renderedBarsMeta.forEach((bar) => {
    const isActive = bar.idx === closestIdx || bar.idx === lockedBarIndex;

    if (isActive) {
      ctx.strokeStyle = "rgba(197, 155, 39, 0.28)";
      ctx.lineWidth = bar.lineW + 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(bar.x, midY - bar.halfH - 4);
      ctx.lineTo(bar.x, midY + bar.halfH + 4);
      ctx.stroke();
    }

    ctx.strokeStyle = CATEGORY_COLORS[bar.item.category] || "#1b4d3e";
    ctx.globalAlpha = hoverMouseX !== null && bar.boost < 0.05 && !isActive ? 0.55 : 1.0;
    ctx.lineWidth = isActive ? bar.lineW + 1.5 : bar.lineW;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(bar.x, midY - bar.halfH);
    ctx.lineTo(bar.x, midY + bar.halfH);
    ctx.stroke();
    ctx.globalAlpha = 1.0;
  });

  if (useLens) {
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.strokeRect(
      Math.max(24, hoverMouseX - lensRadius),
      14,
      Math.min(width - 48, lensRadius * 2),
      height - 28
    );
    ctx.restore();
  }

  return closestIdx;
}

function renderSurahFingerprint(surahId) {
  if (!fingerprintData) return;
  const profile = fingerprintData.surahs[String(surahId)];
  if (!profile) return;
  const dict = I18N[currentLang];
  const surahName = getSurahName(Number(surahId));

  hoverMouseX = null;
  lockedBarIndex = null;

  const items = profile.verses.map((v) => ({
    title: dict.fpVerseTitle(surahName, v.v),
    ref: `${surahId}:${v.v}`,
    lengthVal: v.chars || v.words || 1,
    lengthLabel: dict.fpVerseLen(v.chars || 0, v.words),
    category: v.category || "nominal",
    // A verse with no lexical words (e.g. الم) has density 0 and must draw thin;
    // the old "|| 0.05" fallback made such verses the thickest line in the Surah.
    densityVal: v.density ?? 0,
    densityPct: v.density_pct,
    mix: v.mix,
    why: v.why,
    meaning: v.meaning,
    grammarCategory: v.grammar_category,
    topTerms: v.top_terms,
    text: v.text || ""
  }));

  drawBarsOnCanvas(items, false);

  const stemsBadges = profile.distinctive_stems
    .map((s) => `<span class="fp-stem-chip">${s.stem} (${s.count})</span>`)
    .join(" ");

  const closest = profile.closest_surah;
  document.getElementById("fpSummaryMetrics").innerHTML = `
    <div class="stat-box">
      <div class="stat-title">${dict.fpLines}</div>
      <div class="stat-val">${dict.fpVersesWords(profile.num_verses, profile.total_words)}</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">${dict.fpBalance}</div>
      <div class="stat-val">${dict.statRatioVal(Math.round(profile.noun_ratio * 100), Math.round(profile.verb_ratio * 100))}</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">${dict.fpShift}</div>
      <div class="stat-val">${profile.shift_verse ? dict.fpShiftVal(profile.shift_verse) : dict.fpStable}</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">${dict.fpClosest}</div>
      <div class="stat-val">${getSurahName(closest.id)} (${Math.round(closest.similarity * 100)}%)</div>
    </div>
    <div class="stat-box" style="grid-column: 1 / -1;">
      <div class="stat-title">${dict.fpDistinctive}</div>
      <div style="margin-top:4px;">${stemsBadges}</div>
    </div>
  `;

  document.getElementById("statusOverlay").textContent = dict.fpSurahStatus(surahName, profile.num_verses);
}

function renderWholeQuranFingerprint() {
  if (!fingerprintData) return;
  const dict = I18N[currentLang];

  hoverMouseX = null;
  lockedBarIndex = null;

  const items = [];
  for (let s = 1; s <= 114; s++) {
    const prof = fingerprintData.surahs[String(s)];
    const totalChars = prof.verses.reduce((acc, v) => acc + (v.chars || v.words || 1), 0);
    // لون السورة = الصنف الأكثر بين آياتها (بنفس تصنيف بصمة السورة الواحدة)
    // وليس مقارنة الأسماء بالأفعال، لأن الأسماء تغلب دائماً في العربية فتصير كل السور خضراء
    const catCounts = {};
    prof.verses.forEach((v) => {
      const c = v.category || "nominal";
      catCounts[c] = (catCounts[c] || 0) + 1;
    });
    const cat = Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "nominal";
    items.push({
      title: `${s}. ${getSurahName(s)}`,
      lengthVal: totalChars,
      lengthLabel: dict.fpSurahLen(prof.num_verses, totalChars),
      category: cat,
      densityVal: prof.distinctive_stems[0]?.score || 0.1,
      text: dict.fpTwin(getSurahName(prof.closest_surah.id), Math.round(prof.closest_surah.similarity * 100))
    });
  }

  drawBarsOnCanvas(items, true);

  const stats = fingerprintData.macro_stats;
  const pText = formatPValue(stats);
  document.getElementById("fpSummaryMetrics").innerHTML = `
    <div class="stat-box">
      <div class="stat-title">${dict.fpSeqCorr}</div>
      <div class="stat-val">${stats.mean_sequential_similarity}</div>
    </div>
    <div class="stat-box">
      <div class="stat-title">${dict.fpPValue}</div>
      <div class="stat-val"><bdi dir="ltr">${pText}</bdi> (${dict.fpTrials(stats.trials)})</div>
    </div>
  `;

  document.getElementById("statusOverlay").textContent =
    dict.fpQuranStatus(stats.mean_sequential_similarity, pText);
}

const vpCanvas = document.getElementById("voiceprintCanvas");
if (vpCanvas) {
  vpCanvas.addEventListener("mousemove", (e) => {
    if (!currentCanvasItems.length) return;
    const rect = vpCanvas.getBoundingClientRect();
    hoverMouseX = e.clientX - rect.left;
    const closestIdx = drawBarsOnCanvas(currentCanvasItems, currentIsWholeQuran);

    if (closestIdx >= 0 && renderedBarsMeta[closestIdx]) {
      vpCanvas.style.cursor = "pointer";
      if (lockedBarIndex === null) {
        updateInspectorCard(renderedBarsMeta[closestIdx].item, false);
      }
    } else {
      vpCanvas.style.cursor = "default";
    }
  });

  vpCanvas.addEventListener("click", () => {
    if (hoverMouseX === null || !renderedBarsMeta.length) return;
    let best = null;
    let minD = Infinity;
    renderedBarsMeta.forEach((b) => {
      const d = Math.abs(b.x - hoverMouseX);
      if (d < minD) {
        minD = d;
        best = b;
      }
    });
    if (best) {
      lockedBarIndex = lockedBarIndex === best.idx ? null : best.idx;
      drawBarsOnCanvas(currentCanvasItems, currentIsWholeQuran);
      updateInspectorCard(best.item, lockedBarIndex !== null);
    }
  });

  vpCanvas.addEventListener("mouseleave", () => {
    hoverMouseX = null;
    if (currentCanvasItems.length) {
      drawBarsOnCanvas(currentCanvasItems, currentIsWholeQuran);
    }
  });
}

// ==========================================
// البحث الدلالي المفاهيمي والتنقل بين التبويبات
// ==========================================
let semanticsData = null;
let offlineSemantics = null;

async function ensureSemanticsData() {
  if (semanticsData) return semanticsData;
  const res = await fetch(`./data/quran_semantics.json?v=${Date.now()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  semanticsData = await res.json();
  return semanticsData;
}

// كلمة البحث في أعلى القائمة الجانبية، لتكون لقطة الشاشة كاملة
function setPanelQuery(kind, term, sub = "") {
  const box = document.getElementById("panelQuery");
  if (!box) return;
  if (!term) {
    box.hidden = true;
    return;
  }
  const dict = I18N[currentLang];
  box.hidden = false;
  document.getElementById("panelQueryKind").textContent = kind === "root" ? dict.pqRoot : dict.pqConcept;
  document.getElementById("panelQueryTerm").textContent = term;
  document.getElementById("panelQuerySub").textContent = sub ? `${dict.pqTyped}: ${sub}` : "";
}

function showSemanticWelcomeBoard(opts = {}) {
  setPanelQuery();
  const dict = I18N[currentLang];
  const boardTitle = opts.title || dict.semWelcomeTitle;
  const boardSub = opts.sub || dict.semWelcomeSub;
  const runPick = opts.run || runSemanticSearch;
  if (cy) {
    cy.stop(true, true);
    cy.elements().remove();
  }
  resetInspectorPanel();

  const statusEl = document.getElementById("statusOverlay");
  if (statusEl) {
    // لا نكرر التعليمات فوق الرسم: هي مكتوبة في اللوحة وفي شريط البحث
    statusEl.textContent = "";
  }

  const statsEl = document.getElementById("corpusStatsContent");
  if (statsEl) {
    statsEl.innerHTML = `
      <div class="stat-box" style="grid-column: span 2;">
        <div class="stat-title">${dict.semModeTitle}</div>
        <div class="stat-val" style="font-size:0.95rem; color:#c86d3b;">${dict.semSuggested}</div>
      </div>
      <div class="stat-box">
        <div class="stat-title">${dict.semTools}</div>
        <div class="stat-val">${dict.semToolsVal}</div>
      </div>
      <div class="stat-box">
        <div class="stat-title">${dict.semState}</div>
        <div class="stat-val">${dict.semStateVal}</div>
      </div>
    `;
  }

  let board = document.getElementById("semanticWelcomeBoard");
  const cyDiv = document.getElementById("cy");
  if (!board && cyDiv && cyDiv.parentElement) {
    board = document.createElement("div");
    board.id = "semanticWelcomeBoard";
    cyDiv.parentElement.appendChild(board);
  }

  if (board) {
    const starterCards = opts.cards || dict.starterCards;
    const textAlign = dict.dir === "rtl" ? "right" : "left";

    // تبدأ اللوحة أسفل شريط الأدوات حتى يبقى شريط الحالة ظاهراً
    board.style.cssText = `
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      left: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 18px;
      padding: 24px;
      background: rgba(250, 248, 244, 0.96);
      border-radius: 10px;
      z-index: 25;
      overflow-y: auto;
      max-width: none;
      max-height: none;
    `;

    board.innerHTML = `
      <div style="text-align:center; max-width:540px;">
        <div style="font-size:1.15rem; font-weight:700; color:#231b17; margin-bottom:4px;">${boardTitle}</div>
        <div style="font-size:0.88rem; color:#6e6259;">${boardSub}</div>
      </div>
      <div class="starter-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:14px; width:100%; max-width:540px;">
        ${starterCards
          .map(
            (c) => `
          <button type="button" class="starter-card" data-query="${c.query}" style="
            text-align:${textAlign};
            background:#ffffff;
            border:1.5px solid #e2d6c6;
            border-radius:14px;
            padding:16px 18px;
            cursor:pointer;
            box-shadow:0 4px 14px rgba(35,27,23,0.05);
            transition:transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
          ">
            <div style="font-size:1.05rem; font-weight:700; color:#c86d3b; margin-bottom:4px;">${c.title}</div>
            <div style="font-size:0.8rem; color:#574d45; line-height:1.45;">${c.subtitle}</div>
          </button>`
          )
          .join("")}
      </div>
    `;

    board.querySelectorAll(".starter-card").forEach((card) => {
      card.addEventListener("mouseenter", () => {
        card.style.borderColor = "#c86d3b";
        card.style.transform = "translateY(-2px)";
        card.style.boxShadow = "0 8px 20px rgba(200,109,59,0.14)";
      });
      card.addEventListener("mouseleave", () => {
        card.style.borderColor = "#e2d6c6";
        card.style.transform = "translateY(0)";
        card.style.boxShadow = "0 4px 14px rgba(35,27,23,0.05)";
      });
      card.addEventListener("click", () => {
        const q = card.getAttribute("data-query");
        const input = document.getElementById("searchInput");
        if (input) input.value = q;
        runPick(q);
      });
    });

    // مكتبة المفاهيم الحديثة الجاهزة (في البحث الدلالي فقط)
    if (!opts.cards) renderConceptLibrary(board);
  }
}

async function switchDashboardView(view) {
  activeDashboardView = view;
  currentAppMode = view;
  clearStageForModeSwitch();

  document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === view);
  });

  const searchBarContainer = document.getElementById("searchBarContainer");
  const lexicalChips = document.getElementById("lexicalChips");
  const semanticChips = document.getElementById("semanticChips");
  const explorerControls = document.getElementById("explorerControls");
  const morphFiltersBox = document.getElementById("morphFiltersBox");
  const fpSidebar = document.getElementById("fingerprintSidebar");
  const cyDiv = document.getElementById("cy");
  const zoomCtrls = document.getElementById("explorerZoomControls");
  const explorerLegend = document.getElementById("explorerLegend");
  const fpLegend = document.getElementById("fingerprintLegend");
  const kpiStrip = document.getElementById("corpusStatsContent");

  const welcomeBoard = document.getElementById("semanticWelcomeBoard");
  if (welcomeBoard) welcomeBoard.style.display = "none";

  applyViewChrome();

  if (view === "fingerprint") {
    if (searchBarContainer) searchBarContainer.style.display = "none";
    if (kpiStrip) kpiStrip.style.display = "none";
    if (explorerControls) explorerControls.style.display = "none";
    if (fpSidebar) fpSidebar.style.display = "block";
    if (cyDiv) cyDiv.style.display = "none";
    if (zoomCtrls) zoomCtrls.style.display = "none";
    if (explorerLegend) explorerLegend.style.display = "none";
    if (fpLegend) fpLegend.style.display = "flex";
    if (vpCanvas) vpCanvas.style.display = "block";

    // عمود الآية ثابت بجانب البصمة طوال العرض، فلا يتغير حجمها عند المرور بالفأرة
    const fpHint = document.getElementById("inspectorHint");
    if (fpHint) {
      fpHint.textContent = I18N[currentLang].fpHoverHint;
      fpHint.style.display = "block";
    }
    openVerseWindow();

    await loadFingerprintData();
    if (currentFpSubMode === "surah") {
      renderSurahFingerprint(Number(document.getElementById("fpSurahSelect").value || 1));
    } else {
      renderWholeQuranFingerprint();
    }
    return;
  }

  const lexHint = document.getElementById("inspectorHint");
  if (lexHint) lexHint.innerHTML = I18N[currentLang].inspectorHint;
  if (searchBarContainer) searchBarContainer.style.display = "flex";
  if (kpiStrip) kpiStrip.style.display = "flex";
  if (explorerControls) {
    explorerControls.style.display = "flex";
    explorerControls.style.flexDirection = "column";
    explorerControls.style.flex = "0 0 auto";
    explorerControls.style.minHeight = "0";
  }
  if (fpSidebar) fpSidebar.style.display = "none";
  if (vpCanvas) vpCanvas.style.display = "none";
  if (cyDiv) cyDiv.style.display = "block";
  if (zoomCtrls) zoomCtrls.style.display = "flex";
  if (explorerLegend) explorerLegend.style.display = "flex";
  if (fpLegend) fpLegend.style.display = "none";
  if (cy) cy.resize();

  if (view === "semantic") {
    if (lexicalChips) lexicalChips.style.display = "none";
    if (semanticChips) semanticChips.style.display = "flex";
    if (morphFiltersBox) (morphFiltersBox.closest("details") || morphFiltersBox).style.display = "none";
    showSemanticWelcomeBoard();
  } else {
    if (lexicalChips) lexicalChips.style.display = "flex";
    if (semanticChips) semanticChips.style.display = "none";
    if (morphFiltersBox) {
      morphFiltersBox.style.display = "block";
      const group = morphFiltersBox.closest("details");
      if (group) group.style.display = "";
    }
    showLexicalHome();
  }
}

async function renderConceptLibrary(board) {
  let data;
  try {
    data = await loadOfflineSemantics();
  } catch (_) {
    return;
  }
  const dict = I18N[currentLang];
  const modern = (data.concepts || []).filter((c) => c.domain);
  if (!modern.length || board.style.display === "none") return;
  const titleOf = (c) => (currentLang === "en" ? c.title_en : currentLang === "tr" ? c.title_tr : c.title) || c.title;
  const groups = {};
  modern.forEach((c) => (groups[c.domain] = groups[c.domain] || []).push(c));
  const lib = document.createElement("div");
  lib.className = "concept-library";
  lib.innerHTML = `
    <div class="concept-library-head">${dict.libTitle(modern.length)}</div>
    ${Object.keys(groups)
      .map(
        (d) => `
      <div class="concept-domain">
        <div class="concept-domain-title">${(dict.libDomains || {})[d] || d}</div>
        <div class="concept-chips">
          ${groups[d]
            .map((c) => `<button type="button" class="concept-chip" data-q="${c.title}">${titleOf(c)} <small>${c.matches.length}</small></button>`)
            .join("")}
        </div>
      </div>`
      )
      .join("")}
  `;
  lib.querySelectorAll(".concept-chip").forEach((b) =>
    b.addEventListener("click", () => {
      const input = document.getElementById("searchInput");
      if (input) input.value = b.textContent.replace(/\s*\d+\s*$/, "").trim();
      runSemanticSearch(b.dataset.q);
    })
  );
  board.style.justifyContent = "flex-start";
  board.appendChild(lib);
}

// في الشجرة والمربع: لا نصغّر أكثر من حد القراءة؛ الرسم الكبير يُسحب بالفأرة
function fitSpacious() {
  cy.fit(undefined, 44);
  // النتائج الصغيرة لا تُكبَّر حتى تصير الدوائر ضخمة
  if (cy.zoom() > 1) {
    cy.zoom(1);
    cy.center();
  }
  // الرسم كله يظهر دائماً؛ الشكل نفسه موزّع بنسبة المساحة فيبقى مقروءاً
  if (false) {
    const bb = cy.elements().boundingBox();
    cy.zoom(0.62);
    // نبدأ من جهة القراءة: يميناً بالعربية ويساراً بغيرها
    const fitsX = bb.w * 0.62 <= cy.width() - 40;
    const isRtl = document.documentElement.dir === "rtl";
    const x = fitsX
      ? cy.width() / 2 - ((bb.x1 + bb.x2) / 2) * 0.62
      : isRtl
      ? cy.width() - 30 - bb.x2 * 0.62
      : 30 - bb.x1 * 0.62;
    cy.pan({ x, y: 30 - bb.y1 * 0.62 });
  }
  applyReadableLabels();
}

// تبديل شكل الرسم: خلية نحل / شجرة / مربع مرتب
function applyGraphLayoutMode(mode) {
  graphLayoutMode = mode;
  localStorage.setItem("graphLayoutMode", mode);
  const sel = document.getElementById("layoutModeSelect");
  if (sel) sel.value = mode;
  if (!cy || !cy.nodes('[type="surah"]').length) return;
  const reopen = selectedSurahId;
  cy.stop(true, true);
  cy.nodes('[type="verse"], [id^="vhead_"]').remove();
  cy.elements().removeClass("dimmed focused-surah");
  window._lastExpandedSurah = null;
  window._lastExpandedPos = null;
  const lay = cy.layout(surahRingLayoutOptions());
  lay.on("layoutstop", () => {
    fitSpacious();
    if (reopen && currentMatchesBySurah[reopen]) expandSurahNode(reopen);
  });
  lay.run();
}
document.getElementById("layoutModeSelect")?.addEventListener("change", (e) => applyGraphLayoutMode(e.target.value));
if (document.getElementById("layoutModeSelect")) document.getElementById("layoutModeSelect").value = graphLayoutMode;

// الصفحة الرئيسية للبحث الصرفي: بطاقات أمثلة بدل تشغيل بحث تلقائي
function showLexicalHome() {
  setPanelQuery();
  const dict = I18N[currentLang];
  showSemanticWelcomeBoard({
    cards: dict.lexStarterCards,
    title: dict.lexWelcomeTitle,
    sub: dict.lexWelcomeSub,
    status: dict.lexStatusPrompt,
    run: runSearch
  });
}

// الرجوع إلى الصفحة الرئيسية من الشعار أو زر البيت
function goHome() {
  setPanelQuery();
  const view = activeDashboardView === "fingerprint" ? "lexical" : activeDashboardView;
  switchDashboardView(view);
}
document.querySelector(".brand-header")?.addEventListener("click", goHome);
document.getElementById("homeBtn")?.addEventListener("click", goHome);

document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
  btn.addEventListener("click", () => switchDashboardView(btn.dataset.view));
});

const fpSurahSelectEl = document.getElementById("fpSurahSelect");
if (fpSurahSelectEl) {
  fpSurahSelectEl.addEventListener("change", (e) => {
    renderSurahFingerprint(Number(e.target.value));
  });
}

const fpSurahModeBtn = document.getElementById("fpSurahModeBtn");
if (fpSurahModeBtn) {
  fpSurahModeBtn.addEventListener("click", () => {
    currentFpSubMode = "surah";
    fpSurahModeBtn.classList.add("active");
    document.getElementById("fpQuranModeBtn")?.classList.remove("active");
    const box = document.getElementById("fpSurahSelectorBox");
    if (box) box.style.display = "block";
    renderSurahFingerprint(Number(document.getElementById("fpSurahSelect")?.value || 1));
  });
}

const fpQuranModeBtn = document.getElementById("fpQuranModeBtn");
if (fpQuranModeBtn) {
  fpQuranModeBtn.addEventListener("click", () => {
    currentFpSubMode = "quran";
    fpQuranModeBtn.classList.add("active");
    document.getElementById("fpSurahModeBtn")?.classList.remove("active");
    const box = document.getElementById("fpSurahSelectorBox");
    if (box) box.style.display = "none";
    renderWholeQuranFingerprint();
  });
}

function setExploreLoading(isLoading) {
  const dict = I18N[currentLang];
  const btn = document.getElementById("searchBtn");
  const statusEl = document.getElementById("statusOverlay");

  if (btn) {
    if (isLoading) {
      btn.disabled = true;
      btn.classList.add("is-loading");
      btn.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span><span>${dict.semLoadingBtn}</span>`;
    } else {
      btn.disabled = false;
      btn.classList.remove("is-loading");
      btn.textContent = dict.searchBtn;
    }
  }

  if (statusEl && isLoading) {
    statusEl.textContent = dict.semLoadingStatus;
  }
}

// ==========================================
// النسخة الثابتة (GitHub Pages): مفاهيم محفوظة مسبقاً عند غياب خادم الذكاء الاصطناعي
// ==========================================
async function loadOfflineSemantics() {
  if (offlineSemantics) return offlineSemantics;
  const res = await fetch("./data/semantic_offline.json?v=20261212p");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  offlineSemantics = await res.json();
  return offlineSemantics;
}

function normalizeConceptKey(text) {
  return normalizeArabic(text || "")
    .toLowerCase()
    .replace(/ة/g, "ه")
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => (t.length > 3 && t.startsWith("ال") ? t.slice(2) : t))
    .join(" ");
}

// خطأ إملائي بحرف واحد (مثل «ناست» بدل «ناسا») لا يمنع التطابق
function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

function findOfflineConcept(query, concepts) {
  const q = normalizeConceptKey(query);
  if (!q) return null;
  const qTokens = new Set(q.split(" "));
  let best = null;
  let bestScore = 0;

  concepts.forEach((c) => {
    (c.aliases || []).forEach((alias) => {
      const a = normalizeConceptKey(alias);
      if (!a) return;
      let score = 0;
      if (a === q) score = 3;
      else if (qTokens.has(a) || (a.length >= 4 && q.includes(a))) score = 2;
      else if (q.length >= 4 && a.length >= 4 && Math.abs(q.length - a.length) <= 1 && editDistance(q, a) <= 1) score = 2;
      else if (q.length >= 4 && a.includes(q)) score = 1;
      const richer = best && score === bestScore && (c.matches || []).length > (best.matches || []).length;
      if (score > bestScore || richer) {
        bestScore = score;
        best = c;
      }
    });
  });
  if (best) best._matchScore = bestScore;
  return best;
}

async function fetchSemanticPayload(query) {
  // المفاهيم الجاهزة (شواهدها مُتحقق منها مسبقاً) تُعرض فوراً عند التطابق الواضح
  try {
    const catalog = await loadOfflineSemantics();
    const ready = findOfflineConcept(query, catalog.concepts || []);
    if (ready && ready._matchScore >= 2 && (ready.matches || []).length) {
      return { query, title: ready.title, description: ready.description, matches: ready.matches, ready: true };
    }
  } catch (_) {
    /* نكمل إلى الخادم */
  }
  let serverReached = false;
  try {
    const res = await fetch(SEMANTIC_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, max_results: 18 })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    serverReached = true;
    const data = await res.json();
    if (Array.isArray(data.matches) && data.matches.length) return data;
    throw new Error("no matches");
  } catch (serverErr) {
    // الخادم غير متاح (مثل GitHub Pages): نستخدم المفاهيم المحفوظة مسبقاً
    const offline = await loadOfflineSemantics();
    const concept = findOfflineConcept(query, offline.concepts || []);
    if (concept) {
      return {
        query,
        title: concept.title,
        description: concept.description,
        matches: concept.matches,
        offline: true
      };
    }
    const err = new Error("offline");
    err.serverReached = serverReached;
    err.offlineList = (offline.concepts || []).map((c) => c.title);
    err.cause = serverErr;
    throw err;
  }
}

async function runSemanticSearch(rawQuery) {
  const query = (rawQuery || "").trim();
  if (!query) return;
  const dict = I18N[currentLang];
  const reqId = ++latestSemanticReqId;

  setExploreLoading(true);

  const welcomeBoard = document.getElementById("semanticWelcomeBoard");
  if (welcomeBoard) {
    welcomeBoard.style.display = "none";
  }

  try {
    const data = await fetchSemanticPayload(query);
    if (reqId !== latestSemanticReqId) return;
    lastSemanticPayload = data;
    lastSemanticQuery = query;
    renderSemanticResults(data, query);
  } catch (err) {
    if (reqId !== latestSemanticReqId) return;
    console.error("Semantic search error:", err);
    const statusEl = document.getElementById("statusOverlay");
    if (statusEl) {
      statusEl.textContent = err.serverReached
        ? dict.semNoVerified
        : err.offlineList
        ? dict.semNoOffline(err.offlineList.join("، "))
        : dict.semError(err.message);
    }
  } finally {
    if (reqId === latestSemanticReqId) setExploreLoading(false);
  }
}

function renderSemanticResults(data, query, keep = {}) {
  const dict = I18N[currentLang];
  const matches = Array.isArray(data.matches) ? data.matches : [];

  const welcomeBoard = document.getElementById("semanticWelcomeBoard");
  if (welcomeBoard) welcomeBoard.style.display = "none";

  currentMatchesBySurah = {};
  const allOccs = [];

  matches.forEach((m) => {
    const sId = Number(m.s);
    const vId = Number(m.v);
    const occ = {
      s: sId,
      v: vId,
      w: query,
      stem: data.title || query,
      tag: (m.morph_tags && m.morph_tags[0]) || "SEMANTIC",
      role: m.match_type === "conceptual_inference" ? dict.semInference : dict.semExpansion,
      pos: "",
      pfn: "",
      cm: "",
      isSemantic: true,
      semanticMeta: m
    };
    allOccs.push(occ);
    if (!currentMatchesBySurah[sId]) currentMatchesBySurah[sId] = [];
    currentMatchesBySurah[sId].push(occ);
  });

  const surahIds = Object.keys(currentMatchesBySurah)
    .map(Number)
    .sort((a, b) => (currentMatchesBySurah[b].length || 0) - (currentMatchesBySurah[a].length || 0));

  updateCorpusStats(allOccs);
  renderSurahColumnList(surahIds);
  resetVerseListPanel();
  resetInspectorPanel();

  const statusEl = document.getElementById("statusOverlay");
  const statusText =
    data.offline ? dict.semOfflineTag.replace(/^\s*[·•\-–—]?\s*/, "") : "";
  if (statusEl) statusEl.textContent = statusText;
  setPanelQuery("concept", data.title || query, data.title && normalizeConceptKey(data.title) !== normalizeConceptKey(query) ? query : "");

  if (!cy) return;

  const elements = [conceptNodeElement(query)];
  surahIds.forEach((sId) => {
    const count = currentMatchesBySurah[sId].length;
    elements.push({
      data: {
        id: `s_${sId}`,
        label: `${getSurahName(sId)}\n(${count})`,
        type: "surah",
        surahId: sId,
        size: Math.min(86, 64 + count * 1.5)
      }
    });
    elements.push({
      data: {
        id: `e_c_${sId}`,
        source: "concept",
        target: `s_${sId}`,
        edgeType: "hierarchy",
        label: `${count}`
      }
    });
  });

  cy.stop(true, true);
  cy.elements().remove();
  cy.add(elements);

  const lay = cy.layout(surahRingLayoutOptions());
  lay.on("layoutstop", () => {
    cy.resize();
    fitSpacious();
    // فتح السورة التي تحوي أقوى شاهد (أو السورة المختارة سابقاً) لتعبئة قائمة الآيات
    const focusSurah =
      keep.surahId && currentMatchesBySurah[keep.surahId] ? keep.surahId : allOccs[0] && allOccs[0].s;
    if (!focusSurah) return;
    expandSurahNode(focusSurah);
    const focusOcc =
      (keep.occ && currentMatchesBySurah[focusSurah].find((o) => o.v === keep.occ.v)) ||
      (allOccs[0] && allOccs[0].s === focusSurah ? allOccs[0] : null);
    if (focusOcc) showVerseContext(focusSurah, focusOcc.v, focusOcc);
    if (statusEl) statusEl.textContent = statusText;
  });
  lay.run();
}


// ==========================================
// نافذة الآية، بطاقة المعلومات، وعدسة التكبير
// ==========================================
function openVerseWindow(compact = false) {
  const win = document.getElementById("contextColumn");
  if (!win) return;
  win.classList.add("open");
  // العمود جانبي ثابت: نحدّث حجم الرسم فوراً حتى لا يتداخل شيء
  if (cy && activeDashboardView !== "fingerprint") cy.resize();
}

function closeVerseWindow() {
  document.getElementById("contextColumn")?.classList.remove("open");
  if (cy && activeDashboardView !== "fingerprint") cy.resize();
}

function refitStage() {
  if (activeDashboardView === "fingerprint") {
    if (currentCanvasItems && currentCanvasItems.length) drawBarsOnCanvas(currentCanvasItems, currentIsWholeQuran);
  } else if (cy) {
    cy.resize();
    cy.fit(cy.elements(), 44);
    applyReadableLabels();
  }
}

// عمود الآية: ثابت بجانب الرسم، ويمكن سحبه من شريط عنوانه ليصبح نافذة حرة،
// وزر التثبيت يعيده إلى مكانه بجانب الرسم
(function enableVerseWindowMove() {
  const win = document.getElementById("contextColumn");
  const head = win && win.querySelector(".verse-window-head");
  const stage = document.getElementById("stageArea");
  const dockBtn = document.getElementById("verseWindowDock");
  if (!win || !head || !stage) return;
  let start = null;
  head.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button") || !stage.contains(win)) return;
    const wr = win.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    start = { x: e.clientX, y: e.clientY, left: wr.left - sr.left, top: wr.top - sr.top, moved: false };
    head.setPointerCapture(e.pointerId);
  });
  head.addEventListener("pointermove", (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!start.moved && Math.hypot(dx, dy) < 6) return;
    if (!start.moved) {
      start.moved = true;
      win.style.height = `${Math.min(win.offsetHeight, stage.clientHeight - 16)}px`;
      win.classList.add("floating", "dragging");
      setTimeout(refitStage, 30);
    }
    const left = Math.max(0, Math.min(stage.clientWidth - win.offsetWidth, start.left + dx));
    const top = Math.max(0, Math.min(stage.clientHeight - 120, start.top + dy));
    win.style.left = `${left}px`;
    win.style.top = `${top}px`;
  });
  const stop = () => {
    start = null;
    win.classList.remove("dragging");
  };
  head.addEventListener("pointerup", stop);
  head.addEventListener("pointercancel", stop);
  dockBtn?.addEventListener("click", () => {
    win.classList.remove("floating");
    win.style.left = win.style.top = win.style.height = "";
    setTimeout(refitStage, 30);
  });
})();

// كلما تغيّر حجم مساحة الرسم (فتح عمود الآية أو إغلاقه) نعيد ضبط الرسم والبصمة
(function watchStageSize() {
  const main = document.getElementById("stageMain");
  if (!main || typeof ResizeObserver === "undefined") return;
  let t = null;
  new ResizeObserver(() => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (activeDashboardView === "fingerprint") {
        if (currentCanvasItems) drawBarsOnCanvas(currentCanvasItems, currentIsWholeQuran);
      } else if (cy) {
        // مساحة الرسم تغيّرت: نعيد احتواء الشبكة كاملة فيها
        cy.resize();
        fitSpacious();
      }
    }, 60);
  }).observe(main);
})();

document.getElementById("verseWindowClose")?.addEventListener("click", () => {
  closeVerseWindow();
});

// احتواء العناصر مع ترك مساحة للنافذة المفتوحة فوق الرسم
function fitAvoidingVerseWindow(eles, padding = 60) {
  if (!cy) return;
  cy.resize();
  cy.fit(eles, padding);
  // لا نكبّر أكثر من اللازم عندما تكون الآيات قليلة
  if (cy.zoom() > 1.1) {
    const bb = eles.renderedBoundingBox();
    cy.zoom({ level: 1.1, renderedPosition: { x: (bb.x1 + bb.x2) / 2, y: (bb.y1 + bb.y2) / 2 } });
    cy.center(eles);
  }
}

function showGraphTooltip(node, pos) {
  const tip = document.getElementById("graphTooltip");
  if (!tip || lensActive) return;
  const dict = I18N[currentLang];
  const type = node.data("type");
  let html = "";
  if (type === "surah") {
    const sId = node.data("surahId");
    const count = (currentMatchesBySurah[sId] || []).length;
    html = `<strong>${dict.surahPrefix(sId, getSurahName(sId))}</strong>${dict.ttMatches(count)}`;
  } else if (type === "verse") {
    const sId = node.data("surahId");
    const vId = node.data("verseId");
    const text = (quranData && quranData.verses[`${sId}:${vId}`]) || "";
    const short = text.length > 110 ? `${text.slice(0, 110)}…` : text;
    html = `<strong>${dict.ttVerse(getSurahName(sId), vId)}</strong><div class="tt-verse">${short}</div>`;
  } else {
    const title = activeDashboardView === "semantic" && lastSemanticPayload ? lastSemanticPayload.title : "";
    html = `<strong>${node.data("label")}</strong>${title && title !== node.data("label") ? title : ""}`;
  }
  tip.innerHTML = html;
  tip.style.display = "block";
  moveGraphTooltip(pos);
}

function moveGraphTooltip(pos) {
  const tip = document.getElementById("graphTooltip");
  const stage = document.getElementById("stageArea");
  if (!tip || !stage || tip.style.display !== "block" || !pos) return;
  const maxX = stage.clientWidth - tip.offsetWidth - 8;
  const maxY = stage.clientHeight - tip.offsetHeight - 8;
  tip.style.left = `${Math.max(8, Math.min(maxX, pos.x + 16))}px`;
  tip.style.top = `${Math.max(8, Math.min(maxY, pos.y + 16))}px`;
}

function hideGraphTooltip() {
  const tip = document.getElementById("graphTooltip");
  if (tip) tip.style.display = "none";
}

let lensActive = false;
const LENS_SIZE = 190;
const LENS_ZOOM = 2.2;

function setLensActive(on) {
  lensActive = on;
  const btn = document.getElementById("lensToggleBtn");
  const stage = document.getElementById("stageArea");
  const lens = document.getElementById("graphLens");
  btn?.classList.toggle("active", on);
  btn?.setAttribute("aria-pressed", on ? "true" : "false");
  stage?.classList.toggle("lens-on", on);
  if (!on && lens) lens.style.display = "none";
  hideGraphTooltip();
}

document.getElementById("lensToggleBtn")?.addEventListener("click", () => setLensActive(!lensActive));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && lensActive) setLensActive(false);
});

// ترسم العدسة نسخة مكبرة مما تحت المؤشر من طبقات الرسم الظاهرة
function drawLens(clientX, clientY) {
  const stage = document.getElementById("stageArea");
  const lens = document.getElementById("graphLens");
  if (!stage || !lens) return;

  const sources = [];
  const vp = document.getElementById("voiceprintCanvas");
  if (vp && vp.style.display !== "none") {
    sources.push(vp);
  } else {
    document.querySelectorAll("#cy canvas").forEach((c) => sources.push(c));
  }
  if (!sources.length) return;

  const stageRect = stage.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  if (lens.width !== LENS_SIZE * dpr) {
    lens.width = LENS_SIZE * dpr;
    lens.height = LENS_SIZE * dpr;
  }
  const ctx = lens.getContext("2d");
  ctx.save();
  ctx.clearRect(0, 0, lens.width, lens.height);
  ctx.fillStyle = "#fdfbf8";
  ctx.fillRect(0, 0, lens.width, lens.height);

  const half = LENS_SIZE / (2 * LENS_ZOOM);
  sources.forEach((src) => {
    const r = src.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const scaleX = src.width / r.width;
    const scaleY = src.height / r.height;
    const sx = (clientX - r.left - half) * scaleX;
    const sy = (clientY - r.top - half) * scaleY;
    ctx.drawImage(src, sx, sy, half * 2 * scaleX, half * 2 * scaleY, 0, 0, lens.width, lens.height);
  });
  ctx.restore();

  lens.style.display = "block";
  lens.style.left = `${clientX - stageRect.left - LENS_SIZE / 2}px`;
  lens.style.top = `${clientY - stageRect.top - LENS_SIZE / 2}px`;
}

const stageAreaEl = document.getElementById("stageArea");
if (stageAreaEl) {
  stageAreaEl.addEventListener("mousemove", (e) => {
    if (!lensActive) return;
    if (e.target.closest && e.target.closest(".verse-window, .semantic-welcome-board")) {
      document.getElementById("graphLens").style.display = "none";
      return;
    }
    requestAnimationFrame(() => drawLens(e.clientX, e.clientY));
  });
  stageAreaEl.addEventListener("mouseleave", () => {
    const lens = document.getElementById("graphLens");
    if (lens) lens.style.display = "none";
  });
}

// إعادة احتواء الشبكة عند تغيير حجم النافذة
let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (cy && activeDashboardView !== "fingerprint") {
      cy.resize();
      if (!cy.nodes('[type="verse"]').length) fitSpacious();
    }
  }, 150);
});

Object.assign(I18N.ar, { semNoVerified: "لم أجد شواهد قرآنية مؤكدة لهذا المفهوم. جرّبي صياغة أخرى أو اختاري من المفاهيم الجاهزة." });
Object.assign(I18N.en, { semNoVerified: "No verified Quranic evidence was found for this concept. Try another wording or pick a ready concept." });
Object.assign(I18N.tr, { semNoVerified: "Bu kavram için doğrulanmış ayet bulunamadı. Başka bir ifade deneyin veya hazır kavramlardan seçin." });
Object.assign(I18N.ar, { surahBadge: (s, o) => `${s} سورة، ${o} موضع`, verseBadge: (n) => `${n} آية` });
Object.assign(I18N.en, { surahBadge: (s, o) => `${s} surahs, ${o} places`, verseBadge: (n) => `${n} verses` });
Object.assign(I18N.tr, { surahBadge: (s, o) => `${s} sure, ${o} yer`, verseBadge: (n) => `${n} ayet` });
Object.assign(I18N.ar, {
  homeTitle: "الصفحة الرئيسية",
  lexWelcomeTitle: "ابدأ البحث الصرفي والجذري",
  lexWelcomeSub: "اكتب جذراً أو كلمة في شريط البحث، أو اختر أحد الأمثلة لترى مواضعها في سور القرآن.",
  lexStatusPrompt: "اختر مثالاً أو اكتب جذراً في شريط البحث",
  lexStarterCards: [
    { query: "رحم", title: "رحم", subtitle: "الرحمة ومشتقاتها في القرآن" },
    { query: "صبر", title: "صبر", subtitle: "الصبر والثبات" },
    { query: "علم", title: "علم", subtitle: "العلم والمعرفة" },
    { query: "نور", title: "نور", subtitle: "النور والهداية" },
    { query: "قلب", title: "قلب", subtitle: "القلب ومعانيه" },
    { query: "عدل", title: "عدل", subtitle: "العدل والإنصاف" }
  ]
});
Object.assign(I18N.en, {
  homeTitle: "Home",
  lexWelcomeTitle: "Start a root and morphology search",
  lexWelcomeSub: "Type a root or word in the search bar, or pick an example to see where it occurs across the surahs.",
  lexStatusPrompt: "Pick an example or type a root in the search bar",
  lexStarterCards: [
    { query: "رحم", title: "رحم", subtitle: "Mercy and its derivatives" },
    { query: "صبر", title: "صبر", subtitle: "Patience and steadfastness" },
    { query: "علم", title: "علم", subtitle: "Knowledge" },
    { query: "نور", title: "نور", subtitle: "Light and guidance" },
    { query: "قلب", title: "قلب", subtitle: "The heart" },
    { query: "عدل", title: "عدل", subtitle: "Justice" }
  ]
});
Object.assign(I18N.tr, {
  homeTitle: "Ana sayfa",
  lexWelcomeTitle: "Kök ve morfoloji aramasına başlayın",
  lexWelcomeSub: "Arama çubuğuna bir kök veya kelime yazın ya da surelerdeki yerlerini görmek için bir örnek seçin.",
  lexStatusPrompt: "Bir örnek seçin veya arama çubuğuna bir kök yazın",
  lexStarterCards: [
    { query: "رحم", title: "رحم", subtitle: "Rahmet" },
    { query: "صبر", title: "صبر", subtitle: "Sabır" },
    { query: "علم", title: "علم", subtitle: "İlim" },
    { query: "نور", title: "نور", subtitle: "Nur ve hidayet" },
    { query: "قلب", title: "قلب", subtitle: "Kalp" },
    { query: "عدل", title: "عدل", subtitle: "Adalet" }
  ]
});
Object.assign(I18N.ar, {
  libTitle: (n) => `مكتبة المفاهيم الحديثة (${n} مفهوماً): اختاري مفهوماً لعرض شواهده`,
  libDomains: { tech: "التقنية والمعرفة", science: "العلوم", environment: "البيئة", psychology: "النفس", health: "الصحة", society: "المجتمع والأسرة", economy: "الاقتصاد والعمل", governance: "الحكم والقيادة", ethics: "القيم والأخلاق" }
});
Object.assign(I18N.en, {
  libTitle: (n) => `Modern concepts library (${n} concepts): pick one to see its verses`,
  libDomains: { tech: "Technology", science: "Science", environment: "Environment", psychology: "Psychology", health: "Health", society: "Society and family", economy: "Economy and work", governance: "Governance and leadership", ethics: "Values and ethics" }
});
Object.assign(I18N.tr, {
  libTitle: (n) => `Modern kavramlar kütüphanesi (${n} kavram): ayetlerini görmek için birini seçin`,
  libDomains: { tech: "Teknoloji", science: "Bilim", environment: "Çevre", psychology: "Psikoloji", health: "Sağlık", society: "Toplum ve aile", economy: "Ekonomi ve iş", governance: "Yönetim ve liderlik", ethics: "Değerler ve ahlak" }
});
Object.assign(I18N.ar, { treeBucket: (id, n) => ({ b1: "عشرون موضعاً فأكثر", b2: "من عشرة إلى تسعة عشر", b3: "من خمسة إلى تسعة", b4: "من اثنين إلى أربعة", b5: "موضع واحد" })[id] + `\n(${n})` });
Object.assign(I18N.en, { treeBucket: (id, n) => ({ b1: "20+ places", b2: "10–19 places", b3: "5–9 places", b4: "2–4 places", b5: "1 place" })[id] + `\n${n} surahs` });
Object.assign(I18N.tr, { treeBucket: (id, n) => ({ b1: "20+ yer", b2: "10–19 yer", b3: "5–9 yer", b4: "2–4 yer", b5: "1 yer" })[id] + `\n${n} sure` });
Object.assign(I18N.ar, { pqRoot: "الجذر", pqConcept: "المفهوم", pqTyped: "كُتب" });
Object.assign(I18N.en, { pqRoot: "Root", pqConcept: "Concept", pqTyped: "typed" });
Object.assign(I18N.tr, { pqRoot: "Kök", pqConcept: "Kavram", pqTyped: "yazılan" });
Object.assign(I18N.ar, { layoutHoneycomb: "خلية نحل", layoutTree: "شجرة", layoutGrid: "مربع مرتب", layoutTitle: "شكل الرسم" });
Object.assign(I18N.en, { layoutHoneycomb: "Honeycomb", layoutTree: "Tree", layoutGrid: "Tidy grid", layoutTitle: "Graph layout" });
Object.assign(I18N.tr, { layoutHoneycomb: "Petek", layoutTree: "Ağaç", layoutGrid: "Düzenli ızgara", layoutTitle: "Grafik düzeni" });
Object.assign(I18N.ar, { pickSurah: "اختر سورة…", pickVerse: "اختر سورة أولاً" });
Object.assign(I18N.en, { pickSurah: "Choose a surah…", pickVerse: "Choose a surah first" });
Object.assign(I18N.tr, { pickSurah: "Bir sure seçin…", pickVerse: "Önce bir sure seçin" });
Object.assign(I18N.ar, { dockWindow: "إرجاع العمود إلى جانب الرسم" });
Object.assign(I18N.en, { dockWindow: "Dock beside the graph" });
Object.assign(I18N.tr, { dockWindow: "Grafiğin yanına sabitle" });
Object.assign(I18N.ar, { fpHoverHint: "مرّري الفأرة على أي خط في البصمة لعرض آيته هنا، واضغطي لتثبيتها." });
Object.assign(I18N.en, { fpHoverHint: "Hover over any line of the fingerprint to see its verse here; click to pin it." });
Object.assign(I18N.tr, { fpHoverHint: "Ayetini burada görmek için parmak izindeki bir çizginin üzerine gelin; sabitlemek için tıklayın." });

init();
