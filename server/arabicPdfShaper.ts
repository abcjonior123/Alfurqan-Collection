// Pure-TypeScript Arabic & Urdu contextual reshaper + visual BIDI line reorderer for PDFKit.
// Allows DejaVuSans (which lacks OpenType GSUB shaping inside PDFKit) to render connected
// Arabic ayahs, Tajweed terms, and Urdu commentary alongside LTR English cleanly.

type GlyphForms = [isolated: number, final: number, initial?: number, medial?: number];

// [isolated, final, initial?, medial?]
// Omit initial/medial for right-joining-only letters (ا أ إ آ ة د ذ ر ز و ؤ ى ڈ ڑ ے ۂ ۃ ں).
const ARABIC_URDU_GLYPH_MAP: Record<number, GlyphForms> = {
  0x0621: [0xfe80, 0xfe80], // Hamza ء
  0x0622: [0xfe81, 0xfe82], // Alef Madda آ
  0x0623: [0xfe83, 0xfe84], // Alef Hamza Above أ
  0x0624: [0xfe85, 0xfe86], // Waw Hamza ؤ
  0x0625: [0xfe87, 0xfe88], // Alef Hamza Below إ
  0x0626: [0xfe89, 0xfe8a, 0xfe8b, 0xfe8c], // Yeh Hamza ئ
  0x0627: [0xfe8d, 0xfe8e], // Alef ا
  0x0628: [0xfe8f, 0xfe90, 0xfe91, 0xfe92], // Beh ب
  0x0629: [0xfe93, 0xfe94], // Teh Marbuta ة
  0x062a: [0xfe95, 0xfe96, 0xfe97, 0xfe98], // Teh ت
  0x062b: [0xfe99, 0xfe9a, 0xfe9b, 0xfe9c], // Theh ث
  0x062c: [0xfe9d, 0xfe9e, 0xfe9f, 0xfea0], // Jeem ج
  0x062d: [0xfea1, 0xfea2, 0xfea3, 0xfea4], // Hah ح
  0x062e: [0xfea5, 0xfea6, 0xfea7, 0xfea8], // Khah خ
  0x062f: [0xfea9, 0xfeaa], // Dal د
  0x0630: [0xfeab, 0xfeac], // Thal ذ
  0x0631: [0xfead, 0xfeae], // Reh ر
  0x0632: [0xfeaf, 0xfeb0], // Zain ز
  0x0633: [0xfeb1, 0xfeb2, 0xfeb3, 0xfeb4], // Seen س
  0x0634: [0xfeb5, 0xfeb6, 0xfeb7, 0xfeb8], // Sheen ش
  0x0635: [0xfeb9, 0xfeba, 0xfebb, 0xfebc], // Sad ص
  0x0636: [0xfebd, 0xfebe, 0xfebf, 0xfec0], // Dad ض
  0x0637: [0xfec1, 0xfec2, 0xfec3, 0xfec4], // Tah ط
  0x0638: [0xfec5, 0xfec6, 0xfec7, 0xfec8], // Zah ظ
  0x0639: [0xfec9, 0xfeca, 0xfecb, 0xfecc], // Ain ع
  0x063a: [0xfecd, 0xfece, 0xfecf, 0xfed0], // Ghain غ
  0x0640: [0x0640, 0x0640, 0x0640, 0x0640], // Tatweel ـ
  0x0641: [0xfed1, 0xfed2, 0xfed3, 0xfed4], // Feh ف
  0x0642: [0xfed5, 0xfed6, 0xfed7, 0xfed8], // Qaf ق
  0x0643: [0xfed9, 0xfeda, 0xfedb, 0xfedc], // Kaf ك
  0x0644: [0xfedd, 0xfede, 0xfedf, 0xfee0], // Lam ل
  0x0645: [0xfee1, 0xfee2, 0xfee3, 0xfee4], // Meem م
  0x0646: [0xfee5, 0xfee6, 0xfee7, 0xfee8], // Noon ن
  0x0647: [0xfee9, 0xfeea, 0xfeeb, 0xfeec], // Heh ه
  0x0648: [0xfeed, 0xfeee], // Waw و
  0x0649: [0xfeef, 0xfef0], // Alef Maksura ى
  0x064a: [0xfef1, 0xfef2, 0xfef3, 0xfef4], // Yeh ي
  // Extended Persian/Urdu letters (Presentation Forms-A supported by DejaVuSans)
  0x0679: [0xfb66, 0xfb67, 0xfb68, 0xfb69], // Tteh ٹ
  0x067e: [0xfb56, 0xfb57, 0xfb58, 0xfb59], // Peh پ
  0x0686: [0xfb7a, 0xfb7b, 0xfb7c, 0xfb7d], // Tcheh چ
  0x0688: [0xfb88, 0xfb89], // Ddal ڈ
  0x0691: [0xfb8c, 0xfb8d], // Rreh ڑ
  0x0698: [0xfb8a, 0xfb8b], // Jeh ژ
  0x06a9: [0xfb8e, 0xfb8f, 0xfb90, 0xfb91], // Keheh ک
  0x06af: [0xfb92, 0xfb93, 0xfb94, 0xfb95], // Gaf گ
  0x06ba: [0xfb9e, 0xfb9f], // Noon Ghunna ں
  0x06be: [0xfbaa, 0xfbab, 0xfbac, 0xfbad], // Doachashmee ھ
  0x06c1: [0xfba6, 0xfba7, 0xfba8, 0xfba9], // Heh Goal ہ
  0x06c2: [0xfba4, 0xfba5], // Heh Goal with Hamza ۂ
  0x06c3: [0xfba4, 0xfba5], // Teh Marbuta Goal ۃ
  0x06cc: [0xfbfc, 0xfbfd, 0xfbfe, 0xfbff], // Farsi/Urdu Yeh ی
  0x06d2: [0xfbae, 0xfbaf], // Yeh Barree ے
  0x06d3: [0xfbb0, 0xfbb1], // Yeh Barree with Hamza ۓ
  0x0671: [0xfb50, 0xfb51], // Alef Wasla ٱ
};

const LAM_ALEF_LIGATURES: Record<number, [isolated: number, final: number]> = {
  0x0622: [0xfef5, 0xfef6], // لآ
  0x0623: [0xfef7, 0xfef8], // لأ
  0x0625: [0xfef9, 0xfefa], // لإ
  0x0627: [0xfefb, 0xfefc], // لا
};

function isCombiningArabicMark(cp: number): boolean {
  return (
    (cp >= 0x0610 && cp <= 0x061a) ||
    (cp >= 0x064b && cp <= 0x065f) ||
    cp === 0x0670 ||
    (cp >= 0x06d6 && cp <= 0x06dc) ||
    (cp >= 0x06df && cp <= 0x06e4) ||
    (cp >= 0x06e7 && cp <= 0x06e8) ||
    (cp >= 0x06ea && cp <= 0x06ed)
  );
}

function isArabicOrUrduChar(cp: number): boolean {
  return (
    (cp >= 0x0600 && cp <= 0x06ff) ||
    (cp >= 0x0750 && cp <= 0x077f) ||
    (cp >= 0xfb50 && cp <= 0xfdff) ||
    (cp >= 0xfe70 && cp <= 0xfeff)
  );
}

function canConnectLeft(cp: number | undefined): boolean {
  if (cp === undefined) return false;
  const forms = ARABIC_URDU_GLYPH_MAP[cp];
  return Boolean(forms && forms[2] !== undefined && forms[3] !== undefined);
}

function canConnectRight(cp: number | undefined): boolean {
  if (cp === undefined) return false;
  const forms = ARABIC_URDU_GLYPH_MAP[cp];
  return Boolean(forms && forms[1] !== undefined);
}

function shapeArabicRun(run: string): string {
  // Group base glyphs with trailing combining marks so harakat follow visual glyph
  const clusters: Array<{ cp: number; marks: string }> = [];
  for (const ch of run) {
    const cp = ch.codePointAt(0)!;
    if (isCombiningArabicMark(cp) && clusters.length > 0) {
      clusters[clusters.length - 1].marks += ch;
    } else {
      clusters.push({ cp, marks: '' });
    }
  }

  const shapedClusters: string[] = [];
  for (let i = 0; i < clusters.length; i += 1) {
    const cur = clusters[i];
    const prevCp = i > 0 ? clusters[i - 1].cp : undefined;

    // Handle Lam + Alef ligature
    if (cur.cp === 0x0644 && i + 1 < clusters.length) {
      const next = clusters[i + 1];
      const lig = LAM_ALEF_LIGATURES[next.cp];
      if (lig) {
        const connectsPrev = canConnectLeft(prevCp);
        const shapedLig = String.fromCodePoint(connectsPrev ? lig[1] : lig[0]);
        shapedClusters.push(shapedLig + cur.marks + next.marks);
        i += 1;
        continue;
      }
    }

    const forms = ARABIC_URDU_GLYPH_MAP[cur.cp];
    if (!forms) {
      shapedClusters.push(String.fromCodePoint(cur.cp) + cur.marks);
      continue;
    }

    const nextCp = i + 1 < clusters.length ? clusters[i + 1].cp : undefined;
    const connectsPrev = canConnectLeft(prevCp) && canConnectRight(cur.cp);
    const connectsNext = forms[2] !== undefined && canConnectRight(nextCp);

    let outCp = forms[0];
    if (connectsPrev && connectsNext && forms[3] !== undefined) {
      outCp = forms[3];
    } else if (connectsPrev) {
      outCp = forms[1];
    } else if (connectsNext && forms[2] !== undefined) {
      outCp = forms[2];
    }
    shapedClusters.push(String.fromCodePoint(outCp) + cur.marks);
  }

  // Reverse cluster sequence for left-to-right PDF rendering
  return shapedClusters.reverse().join('');
}

export function containsArabicOrUrdu(text: string): boolean {
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (isArabicOrUrduChar(cp)) return true;
  }
  return false;
}

/**
 * Shapes Arabic/Urdu characters to contextual glyphs and reorders mixed RTL/LTR runs
 * into visual left-to-right order so PDFKit renders multilingual Arabic + Urdu + English cleanly.
 */
export function shapeMultilingualLineForPdf(line: string): string {
  if (!line || !containsArabicOrUrdu(line)) return line;

  // Tokenize into RTL (Arabic/Urdu + connecting spaces/punctuation inside RTL spans) vs LTR segments
  const tokens: Array<{ dir: 'rtl' | 'ltr' | 'neutral'; raw: string }> = [];
  for (const ch of line) {
    const cp = ch.codePointAt(0)!;
    let dir: 'rtl' | 'ltr' | 'neutral' = 'neutral';
    if (isArabicOrUrduChar(cp)) {
      dir = 'rtl';
    } else if (/[A-Za-z0-9]/.test(ch)) {
      dir = 'ltr';
    }
    const prev = tokens[tokens.length - 1];
    if (prev && prev.dir === dir) {
      prev.raw += ch;
    } else {
      tokens.push({ dir, raw: ch });
    }
  }

  // Resolve neutral tokens between two RTL tokens as RTL
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].dir !== 'neutral') continue;
    const prevDir = i > 0 ? tokens[i - 1].dir : undefined;
    const nextDir = i + 1 < tokens.length ? tokens[i + 1].dir : undefined;
    if (prevDir === 'rtl' && nextDir === 'rtl') {
      tokens[i].dir = 'rtl';
    } else if (prevDir === 'rtl' && !nextDir) {
      tokens[i].dir = 'rtl';
    } else if (!prevDir && nextDir === 'rtl') {
      tokens[i].dir = 'rtl';
    } else {
      tokens[i].dir = 'ltr';
    }
  }

  // Merge adjacent same-dir tokens
  const runs: Array<{ dir: 'rtl' | 'ltr'; text: string }> = [];
  for (const t of tokens) {
    const d = t.dir === 'rtl' ? 'rtl' : 'ltr';
    const last = runs[runs.length - 1];
    if (last && last.dir === d) {
      last.text += t.raw;
    } else {
      runs.push({ dir: d, text: t.raw });
    }
  }

  const shapedRuns = runs.map((r) => (r.dir === 'rtl' ? shapeArabicRun(r.text) : r.text));

  // If primary paragraph/line starts with RTL, reverse run order visually
  const primaryRtl = runs[0]?.dir === 'rtl';
  if (primaryRtl) {
    return shapedRuns.reverse().join('');
  }
  return shapedRuns.join('');
}

export function shapeMultilingualParagraphForPdf(text: string): string {
  return String(text || '')
    .split('\n')
    .map((ln) => shapeMultilingualLineForPdf(ln))
    .join('\n');
}
