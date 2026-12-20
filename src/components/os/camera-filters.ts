import type { Language } from "@/app/context/language-context";

export type CameraFilterCategory =
  | "all"
  | "favorites"
  | "signature"
  | "film"
  | "cinema"
  | "mono"
  | "neon";

export type NanoBananaPresetId =
  | "original"
  | "nano-banana"
  | "golden-hour"
  | "crystal-clarity"
  | "soft-glow"
  | "polaroid"
  | "kodak-portra"
  | "fuji-superia"
  | "vintage-70s"
  | "sepia-archive"
  | "faded-matte"
  | "teal-orange"
  | "warm-cinema"
  | "moody-forest"
  | "arctic-blue"
  | "desert-mirage"
  | "studio-bw"
  | "noir-high-key"
  | "silver-gelatin"
  | "soft-charcoal"
  | "cyber-aura"
  | "neon-noir"
  | "vaporwave"
  | "emerald-matrix";

export interface FilterAdjustments {
  brightness: number; // 0.5 .. 1.5 (neutral 1)
  contrast: number; // 0.5 .. 1.7 (neutral 1)
  saturate: number; // 0 .. 2.2 (neutral 1)
  sepia: number; // 0 .. 1 (neutral 0)
  grayscale: number; // 0 .. 1 (neutral 0)
  hueRotate: number; // -180 .. 180 deg (neutral 0)
  blur: number; // 0 .. 4 px (neutral 0)
  vignette: number; // 0 .. 0.85 (neutral 0)
}

export const NEUTRAL_ADJUSTMENTS: FilterAdjustments = {
  brightness: 1,
  contrast: 1,
  saturate: 1,
  sepia: 0,
  grayscale: 0,
  hueRotate: 0,
  blur: 0,
  vignette: 0,
};

export interface CameraFilterPreset {
  id: NanoBananaPresetId;
  category: Exclude<CameraFilterCategory, "all" | "favorites">;
  swatch: string;
  badgeColor: string;
  params: FilterAdjustments;
  label: Record<Language, string>;
}

export const FILTER_CATEGORY_LABELS: Record<Language, Record<CameraFilterCategory, string>> = {
  en: {
    all: "All",
    favorites: "Pinned",
    signature: "Signature",
    film: "Film & Retro",
    cinema: "Cinematic",
    mono: "Monochrome",
    neon: "Neon & Cyber",
  },
  ar: {
    all: "الكل",
    favorites: "المفضلة",
    signature: "المميزة",
    film: "فيلم وريترو",
    cinema: "سينمائي",
    mono: "أحادي اللون",
    neon: "نيون وسايبر",
  },
  zh: {
    all: "全部",
    favorites: "收藏",
    signature: "精选",
    film: "胶片复古",
    cinema: "电影感",
    mono: "黑白",
    neon: "霓虹赛博",
  },
  hi: {
    all: "सभी",
    favorites: "पसंदीदा",
    signature: "सिग्नेचर",
    film: "फ़िल्म रेट्रो",
    cinema: "सिनेमैटिक",
    mono: "ब्लैक एंड व्हाइट",
    neon: "नियॉन साइबर",
  },
};

export const CAMERA_FILTER_PRESETS: readonly CameraFilterPreset[] = [
  // Signature (5)
  {
    id: "original",
    category: "signature",
    swatch: "linear-gradient(135deg, #cbd5e1 0%, #64748b 100%)",
    badgeColor: "border-white/30 bg-white/15 text-white",
    params: { ...NEUTRAL_ADJUSTMENTS },
    label: { en: "Original", ar: "الأصلي", zh: "原图", hi: "मूल" },
  },
  {
    id: "nano-banana",
    category: "signature",
    swatch: "linear-gradient(135deg, #fde047 0%, #f59e0b 55%, #fb7185 100%)",
    badgeColor: "border-amber-400/50 bg-amber-500/20 text-amber-100",
    params: { ...NEUTRAL_ADJUSTMENTS, saturate: 1.48, contrast: 1.12, brightness: 1.06, sepia: 0.16, vignette: 0.18 },
    label: { en: "Nano Banana Pop", ar: "نانو بنانا بوب", zh: "Nano 香蕉流行", hi: "नैनो बनाना पॉप" },
  },
  {
    id: "golden-hour",
    category: "signature",
    swatch: "linear-gradient(135deg, #fdba74 0%, #f59e0b 50%, #9a3412 100%)",
    badgeColor: "border-orange-300/50 bg-orange-500/20 text-orange-100",
    params: { ...NEUTRAL_ADJUSTMENTS, brightness: 1.07, contrast: 1.08, saturate: 1.32, sepia: 0.28, hueRotate: -8, vignette: 0.22 },
    label: { en: "Golden Hour", ar: "الساعة الذهبية", zh: "黄金时刻", hi: "गोल्डन आवर" },
  },
  {
    id: "crystal-clarity",
    category: "signature",
    swatch: "linear-gradient(135deg, #7dd3fc 0%, #e0f2fe 50%, #38bdf8 100%)",
    badgeColor: "border-sky-300/50 bg-sky-500/20 text-sky-100",
    params: { ...NEUTRAL_ADJUSTMENTS, brightness: 1.05, contrast: 1.22, saturate: 1.18, hueRotate: 4 },
    label: { en: "Crystal Clarity", ar: "وضوح كريستالي", zh: "晶透清晰", hi: "क्रिस्टल क्लैरिटी" },
  },
  {
    id: "soft-glow",
    category: "signature",
    swatch: "linear-gradient(135deg, #fbcfe8 0%, #fef3c7 50%, #c4b5fd 100%)",
    badgeColor: "border-pink-200/50 bg-pink-400/20 text-pink-100",
    params: { ...NEUTRAL_ADJUSTMENTS, brightness: 1.1, contrast: 0.94, saturate: 1.14, blur: 0.6, vignette: 0.14 },
    label: { en: "Soft Glow", ar: "توهّج ناعم", zh: "柔光美颜", hi: "सॉफ्ट ग्लो" },
  },

  // Film & Retro (6)
  {
    id: "polaroid",
    category: "film",
    swatch: "linear-gradient(135deg, #fed7aa 0%, #d97706 60%, #78350f 100%)",
    badgeColor: "border-amber-300/45 bg-amber-500/18 text-amber-100",
    params: { ...NEUTRAL_ADJUSTMENTS, sepia: 0.34, contrast: 0.96, saturate: 1.15, brightness: 1.05, vignette: 0.28 },
    label: { en: "Retro Polaroid", ar: "بولارويد كلاسيك", zh: "复古拍立得", hi: "रेट्रो पोलरॉइड" },
  },
  {
    id: "kodak-portra",
    category: "film",
    swatch: "linear-gradient(135deg, #fde68a 0%, #fb923c 55%, #be123c 100%)",
    badgeColor: "border-rose-300/45 bg-rose-500/18 text-rose-100",
    params: { ...NEUTRAL_ADJUSTMENTS, brightness: 1.06, contrast: 1.04, saturate: 1.18, sepia: 0.2, hueRotate: -4, vignette: 0.16 },
    label: { en: "Portra 400", ar: "بورترا 400", zh: "柯达 Portra 400", hi: "पोर्ट्रा 400" },
  },
  {
    id: "fuji-superia",
    category: "film",
    swatch: "linear-gradient(135deg, #6ee7b7 0%, #059669 55%, #0f766e 100%)",
    badgeColor: "border-emerald-300/45 bg-emerald-500/18 text-emerald-100",
    params: { ...NEUTRAL_ADJUSTMENTS, brightness: 1.02, contrast: 1.12, saturate: 1.24, hueRotate: 12, sepia: 0.08, vignette: 0.2 },
    label: { en: "Fuji Superia", ar: "فوجي سوبيريا", zh: "富士 Superia", hi: "फ़ूजी सुपीरिया" },
  },
  {
    id: "vintage-70s",
    category: "film",
    swatch: "linear-gradient(135deg, #fcd34d 0%, #b45309 50%, #451a03 100%)",
    badgeColor: "border-yellow-400/45 bg-yellow-600/20 text-yellow-100",
    params: { ...NEUTRAL_ADJUSTMENTS, sepia: 0.52, contrast: 0.92, saturate: 0.9, brightness: 0.98, hueRotate: -12, vignette: 0.36 },
    label: { en: "Vintage 70s", ar: "كلاسيك السبعينات", zh: "70 年代复古", hi: "विंटेज 70s" },
  },
  {
    id: "sepia-archive",
    category: "film",
    swatch: "linear-gradient(135deg, #d6d3d1 0%, #a8a29e 45%, #57534e 100%)",
    badgeColor: "border-stone-300/45 bg-stone-500/20 text-stone-100",
    params: { ...NEUTRAL_ADJUSTMENTS, sepia: 0.88, contrast: 1.08, brightness: 0.96, vignette: 0.42 },
    label: { en: "Sepia Archive", ar: "أرشيف سيبيا", zh: "棕褐档案", hi: "सीपिया आर्काइव" },
  },
  {
    id: "faded-matte",
    category: "film",
    swatch: "linear-gradient(135deg, #94a3b8 0%, #64748b 50%, #334155 100%)",
    badgeColor: "border-slate-300/45 bg-slate-500/20 text-slate-100",
    params: { ...NEUTRAL_ADJUSTMENTS, contrast: 0.84, brightness: 1.08, saturate: 0.82, sepia: 0.14, vignette: 0.24 },
    label: { en: "Faded Matte", ar: "مات باهت", zh: "褪色哑光", hi: "फ़ेड मैट" },
  },

  // Cinematic (5)
  {
    id: "teal-orange",
    category: "cinema",
    swatch: "linear-gradient(135deg, #06b6d4 0%, #0e7490 45%, #f97316 100%)",
    badgeColor: "border-cyan-300/45 bg-cyan-500/20 text-cyan-100",
    params: { ...NEUTRAL_ADJUSTMENTS, contrast: 1.24, saturate: 1.3, hueRotate: -10, sepia: 0.12, vignette: 0.32 },
    label: { en: "Teal & Orange", ar: "تيل وبرتقالي", zh: "青橙电影", hi: "टील और ऑरेंज" },
  },
  {
    id: "warm-cinema",
    category: "cinema",
    swatch: "linear-gradient(135deg, #fb923c 0%, #b45309 55%, #1c1917 100%)",
    badgeColor: "border-amber-400/45 bg-amber-600/20 text-amber-100",
    params: { ...NEUTRAL_ADJUSTMENTS, contrast: 1.2, brightness: 0.96, saturate: 1.15, sepia: 0.3, vignette: 0.4 },
    label: { en: "Warm Cinema", ar: "سينما دافئة", zh: "暖调影院", hi: "वॉर्म सिनेमा" },
  },
  {
    id: "moody-forest",
    category: "cinema",
    swatch: "linear-gradient(135deg, #34d399 0%, #065f46 55%, #022c22 100%)",
    badgeColor: "border-emerald-400/45 bg-emerald-600/20 text-emerald-100",
    params: { ...NEUTRAL_ADJUSTMENTS, contrast: 1.18, brightness: 0.92, saturate: 0.85, hueRotate: 18, vignette: 0.45 },
    label: { en: "Moody Forest", ar: "غابة داكنة", zh: "森系暗调", hi: "मूडी फ़ॉरेस्ट" },
  },
  {
    id: "arctic-blue",
    category: "cinema",
    swatch: "linear-gradient(135deg, #bae6fd 0%, #0284c7 55%, #1e3a8a 100%)",
    badgeColor: "border-sky-400/45 bg-sky-600/20 text-sky-100",
    params: { ...NEUTRAL_ADJUSTMENTS, contrast: 1.15, brightness: 1.02, saturate: 0.88, hueRotate: 175, vignette: 0.28 },
    label: { en: "Arctic Blue", ar: "أزرق قطبي", zh: "极地冷蓝", hi: "आर्कटिक ब्लू" },
  },
  {
    id: "desert-mirage",
    category: "cinema",
    swatch: "linear-gradient(135deg, #fde68a 0%, #d97706 50%, #7c2d12 100%)",
    badgeColor: "border-orange-400/45 bg-orange-600/20 text-orange-100",
    params: { ...NEUTRAL_ADJUSTMENTS, contrast: 1.16, brightness: 1.04, saturate: 1.38, sepia: 0.36, hueRotate: -14, vignette: 0.3 },
    label: { en: "Desert Mirage", ar: "سراب الصحراء", zh: "大漠幻境", hi: "डेज़र्ट मिराज" },
  },

  // Monochrome (4)
  {
    id: "studio-bw",
    category: "mono",
    swatch: "linear-gradient(135deg, #f8fafc 0%, #64748b 50%, #0f172a 100%)",
    badgeColor: "border-slate-300/50 bg-slate-500/20 text-slate-100",
    params: { ...NEUTRAL_ADJUSTMENTS, grayscale: 1, contrast: 1.3, brightness: 1.04, vignette: 0.2 },
    label: { en: "Studio B&W", ar: "استوديو أبيض وأسود", zh: "影棚黑白", hi: "स्टूडियो B&W" },
  },
  {
    id: "noir-high-key",
    category: "mono",
    swatch: "linear-gradient(135deg, #e2e8f0 0%, #334155 45%, #020617 100%)",
    badgeColor: "border-zinc-300/50 bg-zinc-600/25 text-zinc-100",
    params: { ...NEUTRAL_ADJUSTMENTS, grayscale: 1, contrast: 1.58, brightness: 0.9, vignette: 0.52 },
    label: { en: "Noir Dramatic", ar: "نوار درامي", zh: "黑色电影", hi: "नोयर ड्रामेटिक" },
  },
  {
    id: "silver-gelatin",
    category: "mono",
    swatch: "linear-gradient(135deg, #f1f5f9 0%, #94a3b8 55%, #1e293b 100%)",
    badgeColor: "border-slate-200/45 bg-slate-400/18 text-slate-100",
    params: { ...NEUTRAL_ADJUSTMENTS, grayscale: 0.96, contrast: 1.18, brightness: 1.08, sepia: 0.08, vignette: 0.26 },
    label: { en: "Silver Gelatin", ar: "جيلاتين فضي", zh: "银盐胶片", hi: "सिल्वर जिलेटिन" },
  },
  {
    id: "soft-charcoal",
    category: "mono",
    swatch: "linear-gradient(135deg, #cbd5e1 0%, #475569 60%, #1e293b 100%)",
    badgeColor: "border-gray-300/45 bg-gray-500/20 text-gray-100",
    params: { ...NEUTRAL_ADJUSTMENTS, grayscale: 1, contrast: 0.92, brightness: 1.06, vignette: 0.34 },
    label: { en: "Soft Charcoal", ar: "فحمي ناعم", zh: "柔炭灰阶", hi: "सॉफ्ट चारकोल" },
  },

  // Neon & Cyber (4)
  {
    id: "cyber-aura",
    category: "neon",
    swatch: "linear-gradient(135deg, #22d3ee 0%, #6366f1 55%, #a855f7 100%)",
    badgeColor: "border-cyan-400/50 bg-cyan-500/20 text-cyan-100",
    params: { ...NEUTRAL_ADJUSTMENTS, contrast: 1.22, saturate: 1.4, hueRotate: 165, vignette: 0.3 },
    label: { en: "Cyber Aura", ar: "هالة سايبر", zh: "赛博光环", hi: "साइबर ऑरा" },
  },
  {
    id: "neon-noir",
    category: "neon",
    swatch: "linear-gradient(135deg, #f472b6 0%, #9333ea 55%, #1e1b4b 100%)",
    badgeColor: "border-pink-400/50 bg-pink-500/20 text-pink-100",
    params: { ...NEUTRAL_ADJUSTMENTS, contrast: 1.38, brightness: 0.92, saturate: 1.5, hueRotate: -25, vignette: 0.42 },
    label: { en: "Neon Noir", ar: "نيون نوار", zh: "霓虹暗夜", hi: "नियॉन नोयर" },
  },
  {
    id: "vaporwave",
    category: "neon",
    swatch: "linear-gradient(135deg, #f0abfc 0%, #38bdf8 55%, #34d399 100%)",
    badgeColor: "border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-100",
    params: { ...NEUTRAL_ADJUSTMENTS, contrast: 1.15, brightness: 1.06, saturate: 1.65, hueRotate: -55, vignette: 0.24 },
    label: { en: "Vaporwave", ar: "فيبورويف", zh: "蒸汽波", hi: "वेपरवेव" },
  },
  {
    id: "emerald-matrix",
    category: "neon",
    swatch: "linear-gradient(135deg, #4ade80 0%, #059669 55%, #022c22 100%)",
    badgeColor: "border-green-400/50 bg-emerald-500/20 text-emerald-100",
    params: { ...NEUTRAL_ADJUSTMENTS, contrast: 1.32, brightness: 0.94, saturate: 1.45, hueRotate: 85, vignette: 0.4 },
    label: { en: "Emerald Matrix", ar: "ماتريكس زمردي", zh: "翡翠矩阵", hi: "एमराल्ड मैट्रिक्स" },
  },
];

export interface ManualTune {
  brightness: number; // -0.3 .. +0.3
  contrast: number; // -0.3 .. +0.4
  saturate: number; // -0.6 .. +0.8
  warmth: number; // 0 .. 0.6 (sepia boost)
  blur: number; // 0 .. 2.5 px
  vignette: number; // -0.2 .. +0.5
}

export const NEUTRAL_TUNE: ManualTune = {
  brightness: 0,
  contrast: 0,
  saturate: 0,
  warmth: 0,
  blur: 0,
  vignette: 0,
};

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function buildCssFilter(
  preset: CameraFilterPreset,
  intensityPct: number,
  tune: ManualTune,
): { cssFilter: string; vignette: number } {
  const t = clamp(intensityPct, 0, 100) / 100;
  const p = preset.params;
  const b = clamp(1 + (p.brightness - 1) * t + tune.brightness, 0.4, 1.8);
  const c = clamp(1 + (p.contrast - 1) * t + tune.contrast, 0.4, 2.0);
  const s = clamp(1 + (p.saturate - 1) * t + tune.saturate, 0, 2.4);
  const sep = clamp(p.sepia * t + tune.warmth, 0, 1);
  const gray = clamp(p.grayscale * t, 0, 1);
  const hue = Math.round(p.hueRotate * t);
  const blur = clamp(p.blur * t + tune.blur, 0, 4);
  const vignette = clamp(p.vignette * t + tune.vignette, 0, 0.85);

  const parts: string[] = [];
  if (Math.abs(b - 1) > 0.005) parts.push(`brightness(${b.toFixed(2)})`);
  if (Math.abs(c - 1) > 0.005) parts.push(`contrast(${c.toFixed(2)})`);
  if (Math.abs(s - 1) > 0.005) parts.push(`saturate(${s.toFixed(2)})`);
  if (sep > 0.005) parts.push(`sepia(${sep.toFixed(2)})`);
  if (gray > 0.005) parts.push(`grayscale(${gray.toFixed(2)})`);
  if (hue !== 0) parts.push(`hue-rotate(${hue}deg)`);
  if (blur > 0.05) parts.push(`blur(${blur.toFixed(1)}px)`);

  return {
    cssFilter: parts.length > 0 ? parts.join(" ") : "none",
    vignette,
  };
}
