"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Camera,
  Download,
  ExternalLink,
  Eye,
  FlipHorizontal,
  Grid3x3,
  HelpCircle,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  SwitchCamera,
  Timer,
  Trash2,
  VideoOff,
} from "lucide-react";
import type { Language } from "@/app/context/language-context";
import {
  CAMERA_FILTER_PRESETS,
  FILTER_CATEGORY_LABELS,
  NEUTRAL_TUNE,
  buildCssFilter,
  type CameraFilterCategory,
  type CameraFilterPreset,
  type ManualTune,
  type NanoBananaPresetId,
} from "./camera-filters";

export type { NanoBananaPresetId };

export type CameraAspectRatio = "16:9" | "4:3" | "1:1" | "9:16";

const ASPECT_RATIO_VALUES: Record<CameraAspectRatio, number> = {
  "16:9": 16 / 9,
  "4:3": 4 / 3,
  "1:1": 1,
  "9:16": 9 / 16,
};

const ASPECT_VIEWFINDER_CLASSES: Record<CameraAspectRatio, string> = {
  "16:9": "aspect-video max-h-[60dvh] sm:max-h-[460px]",
  "4:3": "aspect-[4/3] max-h-[60dvh] sm:max-h-[460px]",
  "1:1": "aspect-square max-h-[60dvh] max-w-[460px] mx-auto",
  "9:16": "aspect-[9/16] max-h-[65dvh] max-w-[340px] mx-auto",
};

const FAVORITES_STORAGE_KEY = "aura.camera.favorites";

export type CameraPermissionState =
  | "checking"
  | "prompt"
  | "granted"
  | "denied"
  | "unsupported"
  | "insecure";

export type CameraErrorKind =
  | "denied"
  | "not_found"
  | "in_use"
  | "overconstrained"
  | "insecure"
  | "unknown";

export type CameraGuidePlatform = "chrome" | "safari" | "pi";

interface CapturedPhoto {
  id: string;
  dataUrl: string;
  preset: NanoBananaPresetId;
  width: number;
  height: number;
  createdAt: string;
}

export interface AiCameraStudioPanelProps {
  lang: Language;
  isMinimized?: boolean;
  onRunVisionMcp?: (args: Record<string, string | number | boolean>) => void;
}

const STUDIO_LABELS: Record<
  Language,
  {
    filtersCount: string;
    intensity: string;
    adjust: string;
    reset: string;
    grid: string;
    compare: string;
    pin: string;
    unpin: string;
    brightness: string;
    contrast: string;
    saturation: string;
    warmth: string;
    blur: string;
    vignette: string;
    noPinned: string;
  }
> = {
  en: {
    filtersCount: "24 Pro Filters",
    intensity: "Intensity",
    adjust: "Tune",
    reset: "Reset",
    grid: "Grid",
    compare: "Hold Original",
    pin: "Pin filter",
    unpin: "Unpin filter",
    brightness: "Brightness",
    contrast: "Contrast",
    saturation: "Saturation",
    warmth: "Warmth",
    blur: "Soft Blur",
    vignette: "Vignette",
    noPinned: "Tap ★ on any filter to pin your favorites here.",
  },
  ar: {
    filtersCount: "24 فلتر احترافي",
    intensity: "القوة",
    adjust: "تعديل دقيق",
    reset: "إعادة ضبط",
    grid: "شبكة",
    compare: "اضغط للأصلي",
    pin: "تثبيت الفلتر",
    unpin: "إلغاء التثبيت",
    brightness: "السطوع",
    contrast: "التباين",
    saturation: "التشبع",
    warmth: "الدفء",
    blur: "نعومة",
    vignette: "تعتيم الحواف",
    noPinned: "اضغط ★ على أي فلتر لتثبيته في المفضلة.",
  },
  zh: {
    filtersCount: "24 款专业滤镜",
    intensity: "强度",
    adjust: "微调",
    reset: "重置",
    grid: "网格",
    compare: "按住对比原图",
    pin: "收藏滤镜",
    unpin: "取消收藏",
    brightness: "亮度",
    contrast: "对比度",
    saturation: "饱和度",
    warmth: "暖色调",
    blur: "柔焦",
    vignette: "暗角",
    noPinned: "点击任意滤镜上的 ★ 将其固定在此处。",
  },
  hi: {
    filtersCount: "24 प्रो फ़िल्टर",
    intensity: "तीव्रता",
    adjust: "ट्यून",
    reset: "रीसेट",
    grid: "ग्रिड",
    compare: "मूल देखें",
    pin: "फ़िल्टर पिन करें",
    unpin: "पिन हटाएं",
    brightness: "चमक",
    contrast: "कंट्रास्ट",
    saturation: "सैचुरेशन",
    warmth: "गर्माहट",
    blur: "सॉफ्ट ब्लर",
    vignette: "विनेट",
    noPinned: "यहाँ जोड़ने के लिए किसी फ़िल्टर पर ★ दबाएँ।",
  },
};

interface CameraCopy {
  nativeTab: string;
  templateTab: string;
  statusLabels: Record<CameraPermissionState, string>;
  privacyTitle: string;
  privacyBody: string;
  enableBtn: string;
  retryBtn: string;
  stopBtn: string;
  flipBtn: string;
  mirrorBtn: string;
  timerBtn: string;
  captureBtn: string;
  uploadBtn: string;
  analyzeMcpBtn: string;
  guideToggleBtn: string;
  guideTitle: string;
  platformTabs: Record<CameraGuidePlatform, string>;
  platformSteps: Record<CameraGuidePlatform, readonly string[]>;
  errorTitles: Record<CameraErrorKind, string>;
  errorBodies: Record<CameraErrorKind, string>;
  templateNotice: string;
  templateBackBtn: string;
  templateOpenExt: string;
  galleryTitle: string;
  galleryEmpty: string;
  downloadLabel: string;
  removeLabel: string;
  presetsLabel: string;
  liveReadyHint: string;
}

const CAMERA_COPY: Record<Language, CameraCopy> = {
  en: {
    nativeTab: "Live AI Camera",
    templateTab: "Nano Banana v0 Template",
    statusLabels: {
      checking: "Checking Camera",
      prompt: "Permission Prompt Ready",
      granted: "Camera Granted",
      denied: "Camera Blocked",
      unsupported: "Camera Unavailable",
      insecure: "HTTPS Required",
    },
    privacyTitle: "Local-First WebRTC Camera & Nano Banana Studio",
    privacyBody:
      "Frames stay inside your browser canvas and are never uploaded unless you click Download or Analyze via MCP.",
    enableBtn: "Enable Camera",
    retryBtn: "Retry Camera",
    stopBtn: "Stop Camera",
    flipBtn: "Flip Lens",
    mirrorBtn: "Mirror",
    timerBtn: "Timer",
    captureBtn: "Capture Photo",
    uploadBtn: "Upload Photo Instead",
    analyzeMcpBtn: "Analyze via MCP Vision",
    guideToggleBtn: "Permission Help",
    guideTitle: "Camera Permission & Troubleshooting Guide",
    platformTabs: {
      chrome: "Chrome / Desktop",
      safari: "Safari / iOS",
      pi: "Pi Browser",
    },
    platformSteps: {
      chrome: [
        "1. Click the padlock or camera icon in the address bar next to axiomid.app.",
        "2. Set Camera permission to 'Allow', then click 'Retry Camera' below.",
        "3. On macOS, check System Settings → Privacy & Security → Camera for your browser.",
      ],
      safari: [
        "1. Tap the 'AA' or Site Settings icon in the Safari address bar → Website Settings.",
        "2. Switch Camera from 'Deny' or 'Ask' to 'Allow' and reload if needed.",
        "3. On iOS, ensure Settings → Safari → Camera is set to Ask or Allow.",
      ],
      pi: [
        "1. Inside Pi Browser, tap the top-right menu (⋮) → Site Permissions → Camera.",
        "2. Grant Camera permission to https://axiomid.app and return to AuraOS.",
        "3. On Android/iOS, confirm Pi Browser itself has OS-level Camera permission.",
      ],
    },
    errorTitles: {
      denied: "Camera Permission Denied",
      not_found: "No Camera Device Detected",
      in_use: "Camera In Use by Another App",
      overconstrained: "Requested Resolution Unsupported",
      insecure: "Secure Context (HTTPS) Required",
      unknown: "Could Not Access Camera",
    },
    errorBodies: {
      denied:
        "Your browser or OS blocked camera access. Follow the platform steps below to allow Camera for axiomid.app, or upload a photo.",
      not_found:
        "No webcam or front/rear camera was found on this device. Connect a camera or use Upload Photo Instead.",
      in_use:
        "Another application or tab (Zoom, Meet, FaceTime) holds the camera lock. Close it and click Retry Camera.",
      overconstrained:
        "This lens did not accept HD constraints. Click Retry Camera for automatic safe resolution fallback.",
      insecure:
        "Browsers require HTTPS (or localhost) for WebRTC getUserMedia camera streaming.",
      unknown:
        "Camera initialization failed unexpectedly. Check device permissions or upload an image file.",
    },
    templateNotice:
      "Note: nano-banana-cam-20b129f6b2088fb9.v0.build preview may prompt for Vercel authentication. Use Live AI Camera anytime with zero login.",
    templateBackBtn: "Switch to Live AI Camera",
    templateOpenExt: "Open v0 Template ↗",
    galleryTitle: "Nano Banana Captures",
    galleryEmpty: "Capture from the live lens or upload a photo to preview Nano Banana presets.",
    downloadLabel: "Download PNG",
    removeLabel: "Remove capture",
    presetsLabel: "Nano Banana Filter Presets",
    liveReadyHint: "Live hardware stream active — click Capture Photo to freeze & style a frame.",
  },
  ar: {
    nativeTab: "الكاميرا الذكية المباشرة",
    templateTab: "قالب Nano Banana v0",
    statusLabels: {
      checking: "جارٍ فحص الكاميرا",
      prompt: "جاهز لطلب الإذن",
      granted: "إذن الكاميرا مفعّل",
      denied: "الكاميرا محجوبة",
      unsupported: "الكاميرا غير متوفرة",
      insecure: "يتطلب HTTPS",
    },
    privacyTitle: "استوديو الكاميرا المحلي — خصوصية كاملة داخل المتصفح",
    privacyBody:
      "تبقى الصور محلياً في متصفحك ولا يتم رفعها أبداً إلا إذا اخترت التنزيل أو التحليل عبر MCP.",
    enableBtn: "تشغيل الكاميرا",
    retryBtn: "إعادة المحاولة",
    stopBtn: "إيقاف الكاميرا",
    flipBtn: "تبديل العدسة",
    mirrorBtn: "انعكاس",
    timerBtn: "مؤقت",
    captureBtn: "التقاط صورة",
    uploadBtn: "رفع صورة بدلاً من ذلك",
    analyzeMcpBtn: "تحليل عبر MCP Vision",
    guideToggleBtn: "دليل أذونات الكاميرا",
    guideTitle: "دليل تفعيل وحل مشكلات أذونات الكاميرا",
    platformTabs: {
      chrome: "Chrome / سطح المكتب",
      safari: "Safari / iOS",
      pi: "متصفح Pi",
    },
    platformSteps: {
      chrome: [
        "١. اضغط على أيقونة القفل أو الكاميرا في شريط العنوان بجوار axiomid.app.",
        "٢. غيّر إذن الكاميرا إلى «سماح / Allow» ثم اضغط «إعادة المحاولة» بالأسفل.",
        "٣. على macOS، تأكد من السماح للمتصفح في إعدادات النظام ← الخصوصية والأمان ← الكاميرا.",
      ],
      safari: [
        "١. اضغط على أيقونة «AA» أو إعدادات الموقع في شريط Safari ← إعدادات الموقع.",
        "٢. بدّل الكاميرا من «رفض» إلى «سماح / Allow» وأعد تحميل النافذة إذا لزم.",
        "٣. في iPhone/iPad: الإعدادات ← Safari ← الكاميرا ← اختر «سؤال» أو «سماح».",
      ],
      pi: [
        "١. داخل متصفح Pi، افتح القائمة (⋮) ← أذونات الموقع ← الكاميرا.",
        "٢. امنح إذن الكاميرا للنطاق https://axiomid.app ثم ارجع إلى AuraOS.",
        "٣. تأكد من منح تطبيق Pi Browser نفسه صلاحية الكاميرا في إعدادات الهاتف.",
      ],
    },
    errorTitles: {
      denied: "تم رفض إذن الكاميرا",
      not_found: "لم يتم العثور على كاميرا متصلة",
      in_use: "الكاميرا قيد الاستخدام في تطبيق آخر",
      overconstrained: "دقة الكاميرا المطلوبة غير مدعومة",
      insecure: "يلزم اتصال آمن HTTPS لتشغيل الكاميرا",
      unknown: "تعذّر الوصول إلى الكاميرا",
    },
    errorBodies: {
      denied:
        "قام المتصفح أو النظام بحظر الكاميرا. اتبع الخطوات أدناه لمنح الإذن لموقع axiomid.app أو ارفع صورة مباشرة.",
      not_found:
        "لا توجد كاميرا ويب متصلة بهذا الجهاز. وصّل كاميرا أو استخدم خيار رفع صورة من الجهاز.",
      in_use:
        "تطبيق أو تبويب آخر (مثل Zoom أو Meet) يستخدم الكاميرا حالياً. أغلقه ثم اضغط إعادة المحاولة.",
      overconstrained:
        "العدسة لم تقبل الدقة العالية. اضغط إعادة المحاولة للتبديل التلقائي إلى الوضع المتوافق.",
      insecure:
        "تتطلب المتصفحات نطاق HTTPS آمن (أو localhost) لتشغيل البث المباشر للكاميرا.",
      unknown:
        "حدث خطأ غير متوقع أثناء تشغيل الكاميرا. راجع أذونات المتصفح أو ارفع صورة محلية.",
    },
    templateNotice:
      "ملاحظة: رابط المعاينة nano-banana-cam-20b129f6b2088fb9.v0.build قد يطلب تسجيل دخول Vercel. استخدم «الكاميرا الذكية المباشرة» هنا فوراً بدون أي تسجيل.",
    templateBackBtn: "العودة للكاميرا المباشرة",
    templateOpenExt: "فتح قالب v0 في تبويب ↗",
    galleryTitle: "لقطات Nano Banana",
    galleryEmpty: "التقط صورة من العدسة المباشرة أو ارفع صورة لتجربة فلاتر Nano Banana.",
    downloadLabel: "تنزيل PNG",
    removeLabel: "حذف اللقطة",
    presetsLabel: "فلاتر Nano Banana",
    liveReadyHint: "البث المباشر نشط — اضغط «التقاط صورة» لتجميد الإطار وتطبيق الفلتر.",
  },
  zh: {
    nativeTab: "实时 AI 相机",
    templateTab: "Nano Banana v0 模板",
    statusLabels: {
      checking: "检测相机中",
      prompt: "等待授权",
      granted: "相机已授权",
      denied: "相机被阻止",
      unsupported: "相机不可用",
      insecure: "需要 HTTPS",
    },
    privacyTitle: "本地优先 WebRTC 相机与 Nano Banana 工作室",
    privacyBody: "画面仅在本地浏览器画布中处理，除非点击下载或 MCP 视觉分析，否则不会上传。",
    enableBtn: "开启相机",
    retryBtn: "重试相机",
    stopBtn: "停止相机",
    flipBtn: "切换镜头",
    mirrorBtn: "镜像",
    timerBtn: "定时",
    captureBtn: "拍照",
    uploadBtn: "改为上传照片",
    analyzeMcpBtn: "MCP 视觉分析",
    guideToggleBtn: "权限指南",
    guideTitle: "相机权限与故障排查指南",
    platformTabs: {
      chrome: "Chrome / 桌面",
      safari: "Safari / iOS",
      pi: "Pi 浏览器",
    },
    platformSteps: {
      chrome: [
        "1. 点击地址栏 axiomid.app 旁的锁或相机图标。",
        "2. 将相机权限设为「允许」，然后点击下方「重试相机」。",
        "3. macOS 用户请在 系统设置 → 隐私与安全性 → 相机 中允许浏览器。",
      ],
      safari: [
        "1. 点击 Safari 地址栏「大小」图标 → 网站设置。",
        "2. 将相机从「拒绝/询问」改为「允许」。",
        "3. iOS 设备请在 设置 → Safari 浏览器 → 相机 中开启权限。",
      ],
      pi: [
        "1. 在 Pi 浏览器中打开右上角菜单 (⋮) → 网站权限 → 相机。",
        "2. 允许 https://axiomid.app 使用相机后返回 AuraOS。",
        "3. 确认手机系统已授予 Pi Browser 应用相机权限。",
      ],
    },
    errorTitles: {
      denied: "相机权限被拒绝",
      not_found: "未检测到相机设备",
      in_use: "相机正被其他应用占用",
      overconstrained: "分辨率不受支持",
      insecure: "需要安全上下文 (HTTPS)",
      unknown: "无法访问相机",
    },
    errorBodies: {
      denied: "浏览器或系统阻止了相机访问。请按下方步骤为 axiomid.app 开启权限，或上传本地照片。",
      not_found: "未找到可用摄像头。请连接相机设备或点击「改为上传照片」。",
      in_use: "其他程序或标签页正在使用摄像头，请关闭后重试。",
      overconstrained: "当前镜头不支持高清参数，点击「重试相机」将自动回退到兼容分辨率。",
      insecure: "浏览器要求在 HTTPS 或 localhost 环境下才能启动 WebRTC 相机。",
      unknown: "相机初始化失败，请检查权限或使用本地图片上传。",
    },
    templateNotice:
      "提示：nano-banana-cam-20b129f6b2088fb9.v0.build 预览可能要求 Vercel 登录。可随时使用无需登录的「实时 AI 相机」。",
    templateBackBtn: "切换回实时 AI 相机",
    templateOpenExt: "新窗口打开 v0 模板 ↗",
    galleryTitle: "Nano Banana 照片集",
    galleryEmpty: "点击拍照或上传照片即可应用 Nano Banana 滤镜。",
    downloadLabel: "下载 PNG",
    removeLabel: "删除照片",
    presetsLabel: "Nano Banana 风格滤镜",
    liveReadyHint: "相机流已激活 — 点击「拍照」定格并保存滤镜画作。",
  },
  hi: {
    nativeTab: "लाइव AI कैमरा",
    templateTab: "Nano Banana v0 टेम्पलेट",
    statusLabels: {
      checking: "कैमरा जांच रहा है",
      prompt: "अनुमति के लिए तैयार",
      granted: "कैमरा स्वीकृत",
      denied: "कैमरा अवरुद्ध",
      unsupported: "कैमरा अनुपलब्ध",
      insecure: "HTTPS आवश्यक",
    },
    privacyTitle: "लोकल-फर्स्ट WebRTC कैमरा और Nano Banana स्टूडियो",
    privacyBody:
      "फोटो आपके ब्राउज़र में ही रहते हैं और डाउनलोड या MCP विज़न विश्लेषण के बिना कहीं अपलोड नहीं होते।",
    enableBtn: "कैमरा चालू करें",
    retryBtn: "पुनः प्रयास करें",
    stopBtn: "कैमरा रोकें",
    flipBtn: "लेंस बदलें",
    mirrorBtn: "मिरर",
    timerBtn: "टाइमर",
    captureBtn: "फोटो खींचें",
    uploadBtn: "फोटो अपलोड करें",
    analyzeMcpBtn: "MCP विज़न से जांचें",
    guideToggleBtn: "अनुमति सहायता",
    guideTitle: "कैमरा अनुमति और समस्या निवारण गाइड",
    platformTabs: {
      chrome: "Chrome / डेस्कटॉप",
      safari: "Safari / iOS",
      pi: "Pi ब्राउज़र",
    },
    platformSteps: {
      chrome: [
        "1. एड्रेस बार में axiomid.app के पास लॉक या कैमरा आइकन पर क्लिक करें।",
        "2. कैमरा अनुमति को 'Allow' करें और नीचे 'पुनः प्रयास करें' दबाएं।",
        "3. macOS पर System Settings → Privacy & Security → Camera जांचें।",
      ],
      safari: [
        "1. Safari एड्रेस बार में 'AA' आइकन → Website Settings पर टैप करें।",
        "2. Camera को 'Allow' पर सेट करें।",
        "3. iOS पर Settings → Safari → Camera में अनुमति सक्षम करें।",
      ],
      pi: [
        "1. Pi Browser में ऊपर-दाएं मेनू (⋮) → Site Permissions → Camera खोलें।",
        "2. https://axiomid.app को कैमरा अनुमति दें।",
        "3. सुनिश्चित करें कि फोन सेटिंग्स में Pi Browser के पास कैमरा एक्सेस है।",
      ],
    },
    errorTitles: {
      denied: "कैमरा अनुमति अस्वीकृत",
      not_found: "कोई कैमरा डिवाइस नहीं मिला",
      in_use: "कैमरा किसी अन्य ऐप में व्यस्त है",
      overconstrained: "कैमरा रिज़ॉल्यूशन असमर्थित",
      insecure: "सुरक्षित HTTPS कनेक्शन आवश्यक",
      unknown: "कैमरा एक्सेस विफल",
    },
    errorBodies: {
      denied:
        "ब्राउज़र या OS ने कैमरा एक्सेस रोक दिया है। नीचे दिए गए चरण अपनाएं या स्थानीय फोटो अपलोड करें।",
      not_found: "इस डिवाइस पर कोई कैमरा नहीं मिला। कैमरा जोड़ें या 'फोटो अपलोड करें' चुनें।",
      in_use: "कोई अन्य ऐप या टैब कैमरा उपयोग कर रहा है। उसे बंद करके पुनः प्रयास करें।",
      overconstrained: "HD रिज़ॉल्यूशन समर्थित नहीं है — सुरक्षित फ़ॉलबैक के लिए पुनः प्रयास करें।",
      insecure: "वेब कैमरा चलाने के लिए HTTPS (या localhost) आवश्यक है।",
      unknown: "कैमरा शुरू करने में त्रुटि हुई। अनुमति जांचें या फोटो अपलोड करें।",
    },
    templateNotice:
      "नोट: nano-banana-cam-20b129f6b2088fb9.v0.build प्रीव्यू में Vercel लॉगिन मांगा जा सकता है। बिना लॉगिन के 'लाइव AI कैमरा' का उपयोग करें।",
    templateBackBtn: "लाइव AI कैमरा पर लौटें",
    templateOpenExt: "v0 टेम्पलेट खोलें ↗",
    galleryTitle: "Nano Banana कैप्चर",
    galleryEmpty: "फोटो खींचें या अपलोड करें और Nano Banana प्रीसेट आज़माएं।",
    downloadLabel: "PNG डाउनलोड करें",
    removeLabel: "हटाएं",
    presetsLabel: "Nano Banana फ़िल्टर प्रीसेट",
    liveReadyHint: "लाइव कैमरा चालू है — फ़िल्टर के साथ सेव करने के लिए 'फोटो खींचें' दबाएं।",
  },
};

function mapMediaError(err: unknown): CameraErrorKind {
  const name =
    typeof err === "object" && err !== null && "name" in err
      ? String((err as { name: unknown }).name)
      : "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "denied";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "not_found";
    case "NotReadableError":
    case "TrackStartError":
      return "in_use";
    case "OverconstrainedError":
      return "overconstrained";
    case "SecurityError":
      return "insecure";
    default:
      return "unknown";
  }
}

function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore already-stopped track cleanup failures
    }
  }
}

function safePlayVideo(videoEl: HTMLVideoElement | null): void {
  if (!videoEl || typeof videoEl.play !== "function") return;
  try {
    const playPromise = videoEl.play();
    if (playPromise && typeof playPromise.catch === "function") {
      void playPromise.catch(() => {});
    }
  } catch {
    // Ignore autoplay restriction or unimplemented media play in headless DOM
  }
}

const emptySubscribe = () => () => {};

function getEnvCapabilitiesSnapshot(): string {
  if (typeof window === "undefined") return "ok:chrome";
  const insecure = window.isSecureContext === false;
  const unsupported = typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia;
  const ua = typeof navigator !== "undefined" && typeof navigator.userAgent === "string" ? navigator.userAgent : "";
  const platform: CameraGuidePlatform = /PiBrowser/i.test(ua)
    ? "pi"
    : /Safari/i.test(ua) && !/Chrome|Chromium/i.test(ua)
      ? "safari"
      : "chrome";
  const cap = insecure ? "insecure" : unsupported ? "unsupported" : "ok";
  return `${cap}:${platform}`;
}

const MAX_CAPTURE_DIM = 1280;

const STATIC_VIGNETTE_BG = "radial-gradient(circle at center, transparent 38%, #000 100%)";

const CAMERA_FILTER_PRESETS_BY_ID = new Map<NanoBananaPresetId, CameraFilterPreset>(
  CAMERA_FILTER_PRESETS.map((item) => [item.id, item]),
);

const PRESET_SWATCH_STYLES = new Map<NanoBananaPresetId, React.CSSProperties>(
  CAMERA_FILTER_PRESETS.map((item) => [item.id, { background: item.swatch }]),
);

const DEFAULT_FAVORITES: NanoBananaPresetId[] = ["nano-banana", "cyber-aura"];

function readInitialFavorites(): NanoBananaPresetId[] {
  if (typeof window === "undefined") return DEFAULT_FAVORITES;
  try {
    const saved = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!saved) return DEFAULT_FAVORITES;
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return DEFAULT_FAVORITES;
    return parsed.filter((id): id is NanoBananaPresetId =>
      CAMERA_FILTER_PRESETS_BY_ID.has(id as NanoBananaPresetId),
    );
  } catch {
    return DEFAULT_FAVORITES;
  }
}

const FILTER_CATEGORIES = [
  "all",
  "favorites",
  "signature",
  "film",
  "cinema",
  "mono",
  "neon",
] as const;

interface CameraPresetChipProps {
  item: CameraFilterPreset;
  label: string;
  selected: boolean;
  pinned: boolean;
  visible: boolean;
  pinLabel: string;
  unpinLabel: string;
  onSelect: (id: NanoBananaPresetId) => void;
  onToggleFavorite: (id: NanoBananaPresetId) => void;
}

const CameraPresetChip = memo(function CameraPresetChip({
  item,
  label,
  selected,
  pinned,
  visible,
  pinLabel,
  unpinLabel,
  onSelect,
  onToggleFavorite,
}: CameraPresetChipProps) {
  return (
    <div
      hidden={!visible}
      className={visible ? "group/chip relative shrink-0" : "hidden"}
    >
      <button
        type="button"
        data-testid={`camera-preset-${item.id}`}
        aria-pressed={selected}
        onClick={() => onSelect(item.id)}
        className={`flex w-[86px] flex-col items-center gap-1 rounded-xl border p-1.5 font-sans text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
          selected
            ? `${item.badgeColor} ring-1 ring-inset ring-white/35`
            : "border-white/10 bg-white/[0.04] text-white/70 hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
        }`}
      >
        <span
          aria-hidden="true"
          className="h-8 w-full rounded-lg border border-white/15 shadow-inner"
          style={PRESET_SWATCH_STYLES.get(item.id)}
        />
        <span className="line-clamp-1 w-full text-center leading-tight">
          {label}
        </span>
      </button>
      <button
        type="button"
        data-testid={`camera-preset-pin-${item.id}`}
        aria-label={pinned ? unpinLabel : pinLabel}
        title={pinned ? unpinLabel : pinLabel}
        onClick={() => onToggleFavorite(item.id)}
        className={`absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-black/65 transition-opacity focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
          pinned
            ? "opacity-100 text-amber-300"
            : "opacity-0 group-hover/chip:opacity-100 text-white/70 hover:text-amber-200"
        }`}
      >
        <Star className={`h-2.5 w-2.5 ${pinned ? "fill-amber-300" : ""}`} aria-hidden="true" />
      </button>
    </div>
  );
});

interface CameraFiltersStudioProps {
  lang: Language;
  preset: NanoBananaPresetId;
  intensity: number;
  tune: ManualTune;
  presetsLabel: string;
  analyzeMcpBtn: string;
  onSelectPreset: (id: NanoBananaPresetId) => void;
  onIntensityChange: (value: number) => void;
  onTuneChange: React.Dispatch<React.SetStateAction<ManualTune>>;
  onResetTune: () => void;
  onTriggerVisionMcp?: () => void;
}

const CameraFiltersStudio = memo(function CameraFiltersStudio({
  lang,
  preset,
  intensity,
  tune,
  presetsLabel,
  analyzeMcpBtn,
  onSelectPreset,
  onIntensityChange,
  onTuneChange,
  onResetTune,
  onTriggerVisionMcp,
}: CameraFiltersStudioProps) {
  const studio = STUDIO_LABELS[lang];
  const [filterCategory, setFilterCategory] = useState<CameraFilterCategory>("all");
  const [favorites, setFavorites] = useState<NanoBananaPresetId[]>(readInitialFavorites);
  const [tuneOpen, setTuneOpen] = useState(false);

  const initialFavoritesRef = useRef<NanoBananaPresetId[]>(favorites);
  const pendingFavoritesRef = useRef<NanoBananaPresetId[] | null>(null);
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (favorites === initialFavoritesRef.current) return;
    if (persistTimerRef.current !== null) {
      clearTimeout(persistTimerRef.current);
    }
    const snapshot = favorites;
    pendingFavoritesRef.current = snapshot;
    persistTimerRef.current = setTimeout(() => {
      persistTimerRef.current = null;
      pendingFavoritesRef.current = null;
      try {
        window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(snapshot));
      } catch {
        // Ignore storage quota errors
      }
    }, 0);
  }, [favorites]);

  useEffect(() => {
    return () => {
      if (persistTimerRef.current !== null) {
        clearTimeout(persistTimerRef.current);
        persistTimerRef.current = null;
      }
      const pending = pendingFavoritesRef.current;
      if (pending !== null) {
        pendingFavoritesRef.current = null;
        try {
          window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(pending));
        } catch {
          // Ignore storage quota errors
        }
      }
    };
  }, []);

  const toggleFavorite = useCallback((id: NanoBananaPresetId) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }, []);

  const favoritesSet = useMemo(() => new Set(favorites), [favorites]);

  const visibleCount = useMemo(() => {
    if (filterCategory === "all") return CAMERA_FILTER_PRESETS.length;
    if (filterCategory === "favorites") return favoritesSet.size;
    let count = 0;
    for (const item of CAMERA_FILTER_PRESETS) {
      if (item.category === filterCategory) count += 1;
    }
    return count;
  }, [favoritesSet, filterCategory]);

  return (
    <div
      data-testid="camera-filters-studio"
      className="space-y-2.5 rounded-2xl border border-white/12 bg-[#0a0d16]/95 p-3 shadow-lg [contain:layout_style_paint]"
    >
      {/* Category Tabs + Tune / Reset / Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5" role="tablist" aria-label={presetsLabel}>
          {FILTER_CATEGORIES.map((cat) => {
            const active = filterCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`camera-filter-cat-${cat}`}
                onClick={() => setFilterCategory(cat)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-sans text-[10.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70 ${
                  active
                    ? "border-amber-300/50 bg-amber-400/20 text-amber-100"
                    : "border-white/10 bg-white/[0.04] text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                {cat === "favorites" ? (
                  <>
                    <Star className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{FILTER_CATEGORY_LABELS[lang][cat]} ({favorites.length})</span>
                  </>
                ) : (
                  FILTER_CATEGORY_LABELS[lang][cat]
                )}
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="hidden sm:inline font-mono text-[9.5px] text-white/45">{studio.filtersCount}</span>
          <button
            type="button"
            data-testid="camera-tune-toggle-btn"
            aria-pressed={tuneOpen}
            onClick={() => setTuneOpen((o) => !o)}
            className={`inline-flex min-h-7 items-center gap-1 rounded-full border px-2.5 py-1 font-sans text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 ${
              tuneOpen
                ? "border-cyan-300/50 bg-cyan-400/20 text-cyan-100"
                : "border-white/15 bg-white/[0.06] text-white/75 hover:bg-white/12 hover:text-white"
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
            {studio.adjust}
          </button>
          {onTriggerVisionMcp && (
            <button
              type="button"
              data-testid="camera-mcp-vision-btn"
              onClick={onTriggerVisionMcp}
              className="inline-flex min-h-7 items-center justify-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {analyzeMcpBtn}
            </button>
          )}
          <a
            href="https://camera.axiomid.app"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-7 items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 font-mono text-[10px] text-white/75 transition-colors hover:bg-white/[0.14] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            camera.axiomid.app
            <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Live Color-Mood Swatch Preset Strip (all 24 chips stay mounted to eliminate tab-switch DOM churn) */}
      {visibleCount === 0 && (
        <p className="py-2 text-center font-sans text-[11px] text-white/50">{studio.noPinned}</p>
      )}
      <div
        className={
          visibleCount === 0
            ? "hidden"
            : "-mx-1 flex items-stretch gap-2 overflow-x-auto px-1 pb-1 [contain:layout_style]"
        }
      >
        {CAMERA_FILTER_PRESETS.map((item) => {
          const isPinned = favoritesSet.has(item.id);
          const isVisible =
            filterCategory === "all"
              ? true
              : filterCategory === "favorites"
                ? isPinned
                : item.category === filterCategory;
          return (
            <CameraPresetChip
              key={item.id}
              item={item}
              label={item.label[lang]}
              selected={preset === item.id}
              pinned={isPinned}
              visible={isVisible}
              pinLabel={studio.pin}
              unpinLabel={studio.unpin}
              onSelect={onSelectPreset}
              onToggleFavorite={toggleFavorite}
            />
          );
        })}
      </div>

      {/* Filter Intensity Slider (always mounted to prevent layout shift when toggling Original) */}
      <div
        className={`flex items-center gap-3 px-1 transition-opacity ${
          preset === "original" ? "opacity-40" : "opacity-100"
        }`}
      >
        <label htmlFor="camera-intensity-range" className="shrink-0 font-mono text-[10px] text-white/65">
          {studio.intensity}
        </label>
        <input
          id="camera-intensity-range"
          data-testid="camera-intensity-slider"
          type="range"
          min={0}
          max={100}
          disabled={preset === "original"}
          value={preset === "original" ? 0 : intensity}
          onChange={(e) => onIntensityChange(Number(e.target.value))}
          className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-400 disabled:cursor-not-allowed"
        />
        <span className="w-8 text-right font-mono text-[10px] tabular-nums text-amber-200">
          {preset === "original" ? "0%" : `${intensity}%`}
        </span>
      </div>

      {/* Expandable Fine-Tune Adjustments Panel */}
      {tuneOpen && (
        <div
          data-testid="camera-tune-panel"
          className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3"
        >
          {(
            [
              { key: "brightness", label: studio.brightness, min: -0.3, max: 0.3, step: 0.02 },
              { key: "contrast", label: studio.contrast, min: -0.3, max: 0.4, step: 0.02 },
              { key: "saturate", label: studio.saturation, min: -0.6, max: 0.8, step: 0.04 },
              { key: "warmth", label: studio.warmth, min: 0, max: 0.6, step: 0.02 },
              { key: "blur", label: studio.blur, min: 0, max: 2.5, step: 0.1 },
              { key: "vignette", label: studio.vignette, min: -0.2, max: 0.5, step: 0.02 },
            ] as const
          ).map((ctrl) => (
            <label key={ctrl.key} className="flex flex-col gap-1 font-mono text-[9.5px] text-white/70">
              <span className="flex justify-between">
                <span>{ctrl.label}</span>
                <span className="text-cyan-200 tabular-nums">{tune[ctrl.key].toFixed(2)}</span>
              </span>
              <input
                type="range"
                min={ctrl.min}
                max={ctrl.max}
                step={ctrl.step}
                value={tune[ctrl.key]}
                onChange={(e) =>
                  onTuneChange((prev) => ({ ...prev, [ctrl.key]: Number(e.target.value) }))
                }
                className="h-1 cursor-pointer appearance-none rounded-full bg-white/15 accent-cyan-400"
              />
            </label>
          ))}
          <div className="col-span-2 sm:col-span-3 flex justify-end pt-1">
            <button
              type="button"
              data-testid="camera-tune-reset-btn"
              onClick={onResetTune}
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-sans text-[10px] text-white/75 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              {studio.reset}
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

interface CameraGalleryProps {
  photos: CapturedPhoto[];
  galleryTitle: string;
  galleryEmpty: string;
  downloadLabel: string;
  removeLabel: string;
  onRemovePhoto: (photo: CapturedPhoto) => void;
}

const CameraGallery = memo(function CameraGallery({
  photos,
  galleryTitle,
  galleryEmpty,
  downloadLabel,
  removeLabel,
  onRemovePhoto,
}: CameraGalleryProps) {
  return (
    <div data-testid="camera-gallery" className="space-y-2 [contain:layout_style_paint]">
      <div className="px-1 font-mono text-[10px] uppercase tracking-wider text-white/55">
        {galleryTitle} ({photos.length})
      </div>
      {photos.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-black/45 p-3 text-center font-sans text-[11px] text-white/50">
          {galleryEmpty}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {photos.map((photo) => (
            <div
              key={photo.id}
              className="group relative overflow-hidden rounded-2xl border border-white/15 bg-black/70"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.dataUrl}
                alt={`Nano Banana ${photo.preset}`}
                decoding="async"
                className="h-24 w-full object-cover"
              />
              <div className="flex items-center justify-between gap-1 bg-black/75 px-2.5 py-1 text-[10px]">
                <a
                  href={photo.dataUrl}
                  download={`aura-${photo.preset}-${photo.id}.png`}
                  aria-label={downloadLabel}
                  className="inline-flex items-center gap-1 font-mono text-cyan-300 hover:text-cyan-200"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  PNG
                </a>
                <button
                  type="button"
                  aria-label={removeLabel}
                  onClick={() => onRemovePhoto(photo)}
                  className="rounded p-0.5 text-white/55 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-300"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});

function encodeCanvasAsync(
  canvas: HTMLCanvasElement,
  onEncoded: (url: string, isObjectUrl: boolean) => void,
): void {
  const canUseBlob =
    typeof canvas.toBlob === "function" &&
    typeof URL !== "undefined" &&
    typeof URL.createObjectURL === "function";

  if (canUseBlob) {
    try {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            onEncoded(URL.createObjectURL(blob), true);
            return;
          }
          try {
            onEncoded(canvas.toDataURL("image/png"), false);
          } catch {
            // Ignore tainted/unimplemented canvas encoding failure
          }
        },
        "image/png",
      );
      return;
    } catch {
      // Fallback to synchronous toDataURL when toBlob is not implemented (e.g. headless DOM)
    }
  }

  try {
    onEncoded(canvas.toDataURL("image/png"), false);
  } catch {
    // Ignore tainted/unimplemented canvas encoding failure
  }
}

export const AiCameraStudioPanel = memo(function AiCameraStudioPanel({
  lang,
  isMinimized = false,
  onRunVisionMcp,
}: AiCameraStudioPanelProps) {
  const copy = CAMERA_COPY[lang];
  const envSnap = useSyncExternalStore(emptySubscribe, getEnvCapabilitiesSnapshot, () => "ok:chrome");
  const [capState, detectedPlatform] = envSnap.split(":") as ["ok" | "insecure" | "unsupported", CameraGuidePlatform];
  const [permState, setPermState] = useState<CameraPermissionState>("checking");
  const [errorKind, setErrorKind] = useState<CameraErrorKind | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [manualGuidePlatform, setManualGuidePlatform] = useState<CameraGuidePlatform | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [mirrored, setMirrored] = useState(true);
  const [timerSeconds, setTimerSeconds] = useState<0 | 3>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [preset, setPreset] = useState<NanoBananaPresetId>("nano-banana");
  const [intensity, setIntensity] = useState(100);
  const [tune, setTune] = useState<ManualTune>(NEUTRAL_TUNE);
  const [aspectRatio, setAspectRatio] = useState<CameraAspectRatio>("16:9");
  const [showGrid, setShowGrid] = useState(false);
  const [comparingOriginal, setComparingOriginal] = useState(false);
  const [studioReady, setStudioReady] = useState(false);

  useEffect(() => {
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const rafId = requestAnimationFrame(() => {
      timerId = setTimeout(() => {
        setStudioReady(true);
      }, 0);
    });
    return () => {
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
    };
  }, []);
  const [cameraActive, setCameraActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const studio = STUDIO_LABELS[lang];

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingCaptureRafsRef = useRef<Set<number>>(new Set());
  const pendingCaptureTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blobUrlsRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef(true);
  const captureFrameRef = useRef<() => void>(() => {});
  const userTriggeredRef = useRef(false);
  const presetRef = useRef<NanoBananaPresetId>(preset);
  const facingModeRef = useRef<"user" | "environment">(facingMode);
  const photosCountRef = useRef<number>(photos.length);

  useEffect(() => {
    presetRef.current = preset;
    facingModeRef.current = facingMode;
    photosCountRef.current = photos.length;
  }, [preset, facingMode, photos.length]);

  const handleResetTune = useCallback(() => {
    setTune(NEUTRAL_TUNE);
    setIntensity(100);
  }, []);

  const handleTriggerVisionMcp = useMemo(() => {
    if (!onRunVisionMcp) return undefined;
    return () =>
      onRunVisionMcp({
        preset: presetRef.current,
        facingMode: facingModeRef.current,
        captures: photosCountRef.current,
        mode: "nano-banana-studio",
      });
  }, [onRunVisionMcp]);

  const revokeBlobUrl = useCallback((url: string) => {
    if (!url.startsWith("blob:")) return;
    blobUrlsRef.current.delete(url);
    if (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore already-revoked object URLs
      }
    }
  }, []);

  const guidePlatform = manualGuidePlatform ?? detectedPlatform;
  const effectivePermState: CameraPermissionState =
    capState === "insecure" ? "insecure" : capState === "unsupported" ? "unsupported" : permState;

  const clearShutterTimer = useCallback(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    setCountdown(null);
  }, []);

  const cancelPendingCaptures = useCallback(() => {
    for (const rafId of pendingCaptureRafsRef.current) {
      cancelAnimationFrame(rafId);
    }
    pendingCaptureRafsRef.current.clear();
    for (const timerId of pendingCaptureTimersRef.current) {
      clearTimeout(timerId);
    }
    pendingCaptureTimersRef.current.clear();
  }, []);

  const stopHardwareStream = useCallback(() => {
    cancelPendingCaptures();
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [cancelPendingCaptures]);

  const releaseStream = useCallback(() => {
    clearShutterTimer();
    stopHardwareStream();
    setCameraActive(false);
  }, [clearShutterTimer, stopHardwareStream]);

  // Probe Permissions API asynchronously after first paint when browser supports secure getUserMedia
  useEffect(() => {
    if (capState !== "ok" || !studioReady) return;
    let cancelled = false;
    let permStatus: PermissionStatus | null = null;

    const probePermissions = async () => {
      try {
        if (navigator.permissions?.query) {
          const queryDescriptor = { name: "camera" } as unknown as PermissionDescriptor;
          permStatus = await navigator.permissions.query(queryDescriptor);
          if (cancelled) return;
          if (!userTriggeredRef.current) {
            if (
              permStatus.state === "granted" ||
              permStatus.state === "denied" ||
              permStatus.state === "prompt"
            ) {
              setPermState(permStatus.state);
              if (permStatus.state === "denied") {
                setErrorKind("denied");
                setGuideOpen(true);
              }
            } else {
              setPermState("prompt");
            }
          }
          permStatus.onchange = () => {
            if (!permStatus || cancelled) return;
            setPermState(permStatus.state);
            if (permStatus.state === "denied") {
              setErrorKind("denied");
              setGuideOpen(true);
            } else if (permStatus.state === "granted") {
              setErrorKind(null);
            }
          };
          return;
        }
      } catch {
        // Safari/Firefox may reject query({ name: 'camera' }) -> fallback cleanly to prompt
      }
      if (!cancelled && !userTriggeredRef.current) {
        setPermState("prompt");
      }
    };

    void probePermissions();
    return () => {
      cancelled = true;
      if (permStatus) {
        permStatus.onchange = null;
      }
    };
  }, [capState, studioReady]);

  // Release camera tracks immediately when window minimizes or unmounts (privacy LED off)
  useEffect(() => {
    if (!isMinimized) return;
    stopHardwareStream();
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        setCountdown(null);
        setCameraActive(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isMinimized, stopHardwareStream]);

  useEffect(() => {
    mountedRef.current = true;
    const activeBlobUrls = blobUrlsRef.current;
    return () => {
      mountedRef.current = false;
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      if (flashTimerRef.current !== null) {
        clearTimeout(flashTimerRef.current);
      }
      if (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        for (const url of activeBlobUrls) {
          try {
            URL.revokeObjectURL(url);
          } catch {
            // Ignore cleanup failures
          }
        }
      }
      activeBlobUrls.clear();
      stopHardwareStream();
    };
  }, [stopHardwareStream]);

  const attachStream = useCallback((stream: MediaStream) => {
    cancelPendingCaptures();
    stopMediaStream(streamRef.current);
    streamRef.current = stream;
    setCameraActive(true);
    setPermState("granted");
    setErrorKind(null);
    setGuideOpen(false);
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      safePlayVideo(videoRef.current);
    }
  }, [cancelPendingCaptures]);

  // Re-attach srcObject if video element mounts right after cameraActive toggles true
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      safePlayVideo(videoRef.current);
    }
  }, [cameraActive]);

  const startCamera = useCallback(
    async (requestedFacing: "user" | "environment" = facingMode) => {
      userTriggeredRef.current = true;
      if (typeof window !== "undefined" && window.isSecureContext === false) {
        setPermState("insecure");
        setErrorKind("insecure");
        setGuideOpen(true);
        return;
      }
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setPermState("unsupported");
        setErrorKind("not_found");
        setGuideOpen(true);
        return;
      }

      setStarting(true);
      setErrorKind(null);
      releaseStream();

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        attachStream(stream);
      } catch (firstErr) {
        const firstKind = mapMediaError(firstErr);
        if (firstKind === "overconstrained") {
          try {
            const fallbackStream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
            attachStream(fallbackStream);
            setStarting(false);
            return;
          } catch (retryErr) {
            const retryKind = mapMediaError(retryErr);
            setErrorKind(retryKind);
            if (retryKind === "denied") setPermState("denied");
            setGuideOpen(true);
            setStarting(false);
            return;
          }
        }
        setErrorKind(firstKind);
        if (firstKind === "denied") {
          setPermState("denied");
        } else if (firstKind === "insecure") {
          setPermState("insecure");
        }
        setGuideOpen(true);
      } finally {
        setStarting(false);
      }
    },
    [attachStream, facingMode, releaseStream],
  );

  const activePreset = useMemo(
    () => CAMERA_FILTER_PRESETS_BY_ID.get(preset) ?? CAMERA_FILTER_PRESETS[1],
    [preset],
  );
  const { cssFilter: computedCssFilter, vignette: computedVignette } = useMemo(
    () => buildCssFilter(activePreset, intensity, tune),
    [activePreset, intensity, tune],
  );
  const effectiveCssFilter = comparingOriginal ? "none" : computedCssFilter;
  const effectiveVignette = comparingOriginal ? 0 : computedVignette;

  // Defer live <video> CSS filter pipeline switches past the click's first paint so
  // preset button selection paints in <10ms without blocking INP on Skia/GPU shader rebuilds.
  const [appliedVideoFilter, setAppliedVideoFilter] = useState<string>(effectiveCssFilter);
  const appliedVideoFilterRef = useRef<string>(effectiveCssFilter);

  useEffect(() => {
    if (effectiveCssFilter === appliedVideoFilterRef.current) return;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const rafId = requestAnimationFrame(() => {
      timerId = setTimeout(() => {
        appliedVideoFilterRef.current = effectiveCssFilter;
        setAppliedVideoFilter(effectiveCssFilter);
      }, 0);
    });
    return () => {
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
    };
  }, [effectiveCssFilter]);

  const handleRemovePhoto = useCallback(
    (photo: CapturedPhoto) => {
      revokeBlobUrl(photo.dataUrl);
      setPhotos((prev) => prev.filter((item) => item.id !== photo.id));
    },
    [revokeBlobUrl],
  );

  const captureFrameNow = useCallback(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !cameraActive) return;

    // Immediate low-cost shutter flash on click frame; defer heavy canvas blit & off-thread PNG encoding
    setShutterFlash(true);
    if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setShutterFlash(false);
    }, 120);

    const expectedStream = streamRef.current;
    const activeAspect = aspectRatio;
    const activeFilter = computedCssFilter;
    const activeVignette = computedVignette;
    const activeFacing = facingMode;
    const activeMirrored = mirrored;
    const activePresetId = preset;

    let rafRan = false;
    let rafId = 0;
    rafId = requestAnimationFrame(() => {
      rafRan = true;
      pendingCaptureRafsRef.current.delete(rafId);
      let timerRan = false;
      let timerId: ReturnType<typeof setTimeout> | null = null;
      timerId = setTimeout(() => {
        timerRan = true;
        if (timerId !== null) pendingCaptureTimersRef.current.delete(timerId);
        const currentVideo = videoRef.current;
        if (!mountedRef.current || !currentVideo || streamRef.current !== expectedStream) return;

        const srcW = currentVideo.videoWidth > 0 ? currentVideo.videoWidth : 1280;
        const srcH = currentVideo.videoHeight > 0 ? currentVideo.videoHeight : 720;
        const targetRatio = ASPECT_RATIO_VALUES[activeAspect];
        const srcRatio = srcW / srcH;

        let sx = 0;
        let sy = 0;
        let sw = srcW;
        let sh = srcH;
        if (srcRatio > targetRatio) {
          sw = Math.round(srcH * targetRatio);
          sx = Math.round((srcW - sw) / 2);
        } else if (srcRatio < targetRatio) {
          sh = Math.round(srcW / targetRatio);
          sy = Math.round((srcH - sh) / 2);
        }

        const scale = Math.min(1, MAX_CAPTURE_DIM / Math.max(sw, sh));
        const outW = Math.max(1, Math.round(sw * scale));
        const outH = Math.max(1, Math.round(sh * scale));

        const canvas = document.createElement("canvas");
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        if (typeof ctx.save === "function") ctx.save();
        if (activeFilter !== "none") {
          ctx.filter = activeFilter;
        }
        if (activeMirrored && activeFacing === "user") {
          ctx.translate(outW, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(currentVideo, sx, sy, sw, sh, 0, 0, outW, outH);
        if (typeof ctx.restore === "function") ctx.restore();

        if (
          activeVignette > 0.01 &&
          typeof ctx.createRadialGradient === "function" &&
          typeof ctx.fillRect === "function"
        ) {
          const outer = Math.hypot(outW, outH) * 0.56;
          const grad = ctx.createRadialGradient(outW / 2, outH / 2, outer * 0.38, outW / 2, outH / 2, outer);
          grad.addColorStop(0, "rgba(0,0,0,0)");
          grad.addColorStop(1, `rgba(0,0,0,${activeVignette.toFixed(2)})`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, outW, outH);
        }

        encodeCanvasAsync(canvas, (encodedUrl, isObjectUrl) => {
          if (!mountedRef.current) {
            if (isObjectUrl) revokeBlobUrl(encodedUrl);
            return;
          }
          if (isObjectUrl) {
            blobUrlsRef.current.add(encodedUrl);
          }
          const photo: CapturedPhoto = {
            id: `cam-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            dataUrl: encodedUrl,
            preset: activePresetId,
            width: outW,
            height: outH,
            createdAt: new Date().toISOString(),
          };
          setPhotos((prev) => {
            const next = [photo, ...prev];
            if (next.length > 12) {
              for (const evicted of next.slice(12)) {
                revokeBlobUrl(evicted.dataUrl);
              }
            }
            return next.slice(0, 12);
          });
        });
      }, 0);
      if (!timerRan && timerId !== null) {
        pendingCaptureTimersRef.current.add(timerId);
      }
    });
    if (!rafRan) {
      pendingCaptureRafsRef.current.add(rafId);
    }
  }, [aspectRatio, cameraActive, computedCssFilter, computedVignette, facingMode, mirrored, preset, revokeBlobUrl]);

  useEffect(() => {
    captureFrameRef.current = captureFrameNow;
  }, [captureFrameNow]);

  const handleCaptureClick = () => {
    if (!cameraActive || countdown !== null) return;
    if (timerSeconds === 0) {
      captureFrameNow();
      return;
    }
    let remaining = timerSeconds;
    setCountdown(remaining);
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    timerIntervalRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
        setCountdown(null);
        captureFrameRef.current();
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  };

  const handleFlipCamera = () => {
    const nextFacing = facingMode === "user" ? "environment" : "user";
    setFacingMode(nextFacing);
    setMirrored(nextFacing === "user");
    if (cameraActive) {
      void startCamera(nextFacing);
    }
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) return;
      setPhotos((prev) => {
        const next: CapturedPhoto[] = [
          {
            id: `up-${Date.now()}`,
            dataUrl: result,
            preset,
            width: 1024,
            height: 1024,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ];
        if (next.length > 12) {
          for (const evicted of next.slice(12)) {
            revokeBlobUrl(evicted.dataUrl);
          }
        }
        return next.slice(0, 12);
      });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const statusTone =
    effectivePermState === "granted"
      ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
      : effectivePermState === "denied" || effectivePermState === "insecure"
        ? "border-rose-400/35 bg-rose-500/15 text-rose-200"
        : effectivePermState === "unsupported"
          ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
          : "border-cyan-400/35 bg-cyan-500/15 text-cyan-200";

  return (
    <div data-testid="ai-camera-studio" className="ph-no-capture space-y-3 [contain:layout_style]">
      {/* Hidden File Input Fallback (gallery picker independent of live camera) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadFile}
        data-testid="camera-file-input"
        className="hidden"
      />

      {/* Nano Banana Cam Liquid-Glass Full-Bleed Viewfinder */}
      <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-black shadow-xl select-none [contain:layout_style_paint]">
        {/* Top Floating Liquid-Glass Overlay Bar */}
        <div className="pointer-events-auto absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent p-3.5 sm:p-4">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#101422]/92 text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]">
              <Camera className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <span className="block font-sans text-xs font-semibold tracking-tight text-white">
                {copy.nativeTab}
              </span>
              <span
                data-testid="camera-permission-status"
                className={`mt-0.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold ${statusTone}`}
              >
                {effectivePermState === "granted" ? (
                  <ShieldCheck className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                )}
                {copy.statusLabels[effectivePermState]}
              </span>
            </div>
          </div>

          {/* Right Circular Liquid-Glass Controls (Upload / Flip / Help / Open External) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="camera-upload-trigger-top"
              aria-label={copy.uploadBtn}
              title={copy.uploadBtn}
              onClick={() => fileInputRef.current?.click()}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/[0.14] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition-colors hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
            </button>
            {cameraActive && (
              <button
                type="button"
                data-testid="camera-flip-btn"
                aria-label={copy.flipBtn}
                title={copy.flipBtn}
                onClick={handleFlipCamera}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/[0.14] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition-colors hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                <SwitchCamera className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              data-testid="camera-guide-toggle-btn"
              aria-label={copy.guideToggleBtn}
              title={copy.guideToggleBtn}
              onClick={() => setGuideOpen((open) => !open)}
              className={`flex h-10 w-10 items-center justify-center rounded-full border text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                guideOpen
                  ? "border-amber-300/60 bg-amber-400/25 text-amber-100"
                  : "border-white/20 bg-white/[0.14] hover:bg-white/20"
              }`}
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Viewfinder Stage */}
        {cameraActive ? (
          <div
            className={`relative flex w-full items-center justify-center overflow-hidden bg-black ${ASPECT_VIEWFINDER_CLASSES[aspectRatio]}`}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              data-testid="ai-camera-video"
              className="h-full w-full object-cover"
              style={{
                filter: appliedVideoFilter,
                transform: mirrored && facingMode === "user" ? "scaleX(-1) translateZ(0)" : "translateZ(0)",
              }}
            />
            <div
              aria-hidden="true"
              data-testid="camera-vignette-overlay"
              className="pointer-events-none absolute inset-0"
              style={{
                background: STATIC_VIGNETTE_BG,
                opacity: effectiveVignette > 0.01 ? effectiveVignette : 0,
              }}
            />
            {showGrid && (
              <div
                aria-hidden="true"
                data-testid="camera-rule-grid"
                className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
              >
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="border border-white/20" />
                ))}
              </div>
            )}
            {shutterFlash && (
              <div
                aria-hidden="true"
                data-testid="camera-shutter-flash"
                className="pointer-events-none absolute inset-0 z-30 bg-white/35"
              />
            )}
            {countdown !== null && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/65">
                <span className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-white/80 bg-[#101422]/92 font-mono text-4xl font-bold text-white shadow-2xl">
                  {countdown}
                </span>
              </div>
            )}

            {/* Top-center Live Aspect & Grid Overlay */}
            <div className="pointer-events-auto absolute top-14 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/15 bg-black/65 p-1">
              {(["16:9", "4:3", "1:1", "9:16"] as const).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  data-testid={`camera-ratio-${ratio.replace(":", "x")}`}
                  aria-pressed={aspectRatio === ratio}
                  onClick={() => setAspectRatio(ratio)}
                  className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold transition-colors ${
                    aspectRatio === ratio ? "bg-white/25 text-white" : "text-white/60 hover:text-white"
                  }`}
                >
                  {ratio}
                </button>
              ))}
              <button
                type="button"
                data-testid="camera-grid-toggle-btn"
                aria-pressed={showGrid}
                aria-label={studio.grid}
                title={studio.grid}
                onClick={() => setShowGrid((g) => !g)}
                className={`ml-0.5 flex h-5 w-5 items-center justify-center rounded-full transition-colors ${
                  showGrid ? "bg-amber-400/30 text-amber-200" : "text-white/65 hover:text-white"
                }`}
              >
                <Grid3x3 className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="camera-compare-btn"
                aria-label={studio.compare}
                aria-pressed={comparingOriginal}
                title={studio.compare}
                onPointerDown={() => setComparingOriginal(true)}
                onPointerUp={() => setComparingOriginal(false)}
                onPointerLeave={() => setComparingOriginal(false)}
                onPointerCancel={() => setComparingOriginal(false)}
                onBlur={() => setComparingOriginal(false)}
                onKeyDown={(e) => {
                  if (e.key === " " || e.key === "Enter") {
                    e.preventDefault();
                    setComparingOriginal(true);
                  }
                }}
                onKeyUp={(e) => {
                  if (e.key === " " || e.key === "Enter") {
                    e.preventDefault();
                    setComparingOriginal(false);
                  }
                }}
                className={`flex h-5 w-5 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                  comparingOriginal ? "bg-cyan-400/30 text-cyan-200" : "text-white/65 hover:text-white"
                }`}
              >
                <Eye className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>

            {/* Bottom Floating Liquid-Glass Shutter Dock */}
            <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-4 pt-10 pb-5 sm:pb-6">
              <div className="flex items-center justify-center gap-4 sm:gap-6">
                <button
                  type="button"
                  onClick={() => setMirrored((m) => !m)}
                  aria-pressed={mirrored}
                  aria-label={copy.mirrorBtn}
                  title={copy.mirrorBtn}
                  className={`flex h-11 w-11 items-center justify-center rounded-full border transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                    mirrored
                      ? "border-cyan-300/60 bg-cyan-400/20 text-cyan-100"
                      : "border-white/20 bg-white/[0.14] text-white/80 hover:bg-white/20"
                  }`}
                >
                  <FlipHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>

                {/* Primary Centered Liquid-Glass Shutter Button */}
                <button
                  type="button"
                  data-testid="camera-capture-btn"
                  aria-label={copy.captureBtn}
                  title={copy.captureBtn}
                  disabled={countdown !== null}
                  onClick={handleCaptureClick}
                  className="group flex h-[72px] w-[72px] items-center justify-center rounded-full border-2 border-white/70 bg-white/[0.16] shadow-[0_12px_36px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,255,255,0.45)] transition-transform hover:scale-105 hover:bg-white/25 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/50 disabled:opacity-50 sm:h-20 sm:w-20"
                >
                  <span className="h-12 w-12 rounded-full bg-white shadow-md transition-transform group-active:scale-90 sm:h-14 sm:w-14" />
                </button>

                <button
                  type="button"
                  onClick={() => setTimerSeconds((t) => (t === 0 ? 3 : 0))}
                  aria-pressed={timerSeconds === 3}
                  aria-label={`${copy.timerBtn}: ${timerSeconds}s`}
                  title={`${copy.timerBtn}: ${timerSeconds}s`}
                  className={`flex h-11 w-11 flex-col items-center justify-center rounded-full border font-mono text-[9px] font-bold transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                    timerSeconds === 3
                      ? "border-amber-300/60 bg-amber-400/25 text-amber-100"
                      : "border-white/20 bg-white/[0.14] text-white/80 hover:bg-white/20"
                  }`}
                >
                  <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{timerSeconds}s</span>
                </button>

                <button
                  type="button"
                  data-testid="camera-stop-btn"
                  aria-label={copy.stopBtn}
                  title={copy.stopBtn}
                  onClick={releaseStream}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-rose-400/45 bg-rose-500/20 text-rose-100 transition-colors hover:bg-rose-500/35 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/70"
                >
                  <VideoOff className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-2.5 text-center font-mono text-[10px] text-white/70">
                {activePreset.label[lang]} · {copy.liveReadyHint}
              </p>
            </div>
          </div>
        ) : (
          <div className="relative flex min-h-[340px] flex-col items-center justify-center gap-4 bg-[#070a12] px-5 pt-20 pb-10 text-center sm:min-h-[380px]">
            <div className="flex h-20 w-20 items-center justify-center rounded-full border border-white/25 bg-white/[0.14] text-white shadow-md">
              {starting ? (
                <RefreshCw className="h-8 w-8 animate-spin text-amber-200" aria-hidden="true" />
              ) : (
                <Camera className="h-8 w-8 text-amber-200" aria-hidden="true" />
              )}
            </div>
            <div className="max-w-md space-y-1.5">
              <h3 className="font-sans text-base font-semibold text-white">
                {errorKind ? copy.errorTitles[errorKind] : copy.privacyTitle}
              </h3>
              <p className="font-sans text-xs leading-relaxed text-white/65">
                {errorKind ? copy.errorBodies[errorKind] : copy.privacyBody}
              </p>
            </div>
            <div className="flex w-full max-w-xs flex-col items-stretch justify-center gap-2.5 pt-1 sm:w-auto sm:max-w-none sm:flex-row sm:items-center">
              <button
                type="button"
                disabled={starting}
                data-testid="camera-enable-btn"
                onClick={() => void startCamera(facingMode)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/35 bg-white/[0.16] px-6 py-2.5 font-sans text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-colors hover:bg-white/25 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-50"
              >
                {starting ? (
                  <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Camera className="h-4 w-4" aria-hidden="true" />
                )}
                {errorKind ? copy.retryBtn : copy.enableBtn}
              </button>
              <button
                type="button"
                data-testid="camera-upload-trigger"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.12] px-5 py-2.5 font-sans text-sm font-medium text-white/85 transition-colors hover:bg-white/[0.18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                {copy.uploadBtn}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Camera Permission Recovery Guide */}
      {(guideOpen || errorKind !== null || effectivePermState === "denied") && (
        <div
          data-testid="camera-permission-guide"
          className="rounded-2xl border border-white/15 bg-[#101422]/92 p-3.5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-sans text-xs font-semibold text-white">
              <ShieldAlert className="h-4 w-4 text-amber-300" aria-hidden="true" />
              {copy.guideTitle}
            </span>
            <div className="flex items-center gap-1">
              {(["chrome", "safari", "pi"] as const).map((platform) => (
                <button
                  key={platform}
                  type="button"
                  data-testid={`camera-guide-tab-${platform}`}
                  onClick={() => setManualGuidePlatform(platform)}
                  className={`rounded-full border px-2.5 py-1 font-mono text-[10px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 ${
                    guidePlatform === platform
                      ? "border-white/40 bg-white/20 text-white"
                      : "border-white/10 bg-black/40 text-white/65 hover:text-white"
                  }`}
                >
                  {copy.platformTabs[platform]}
                </button>
              ))}
            </div>
          </div>
          <ul className="space-y-1 font-sans text-[11px] text-white/80">
            {copy.platformSteps[guidePlatform].map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Defer below-the-fold Filters Studio + Gallery past first paint so opening Camera stays well under 200ms INP */}
      {studioReady ? (
        <>
      {/* 24 Pro Nano Banana Filters Studio (isolated memo boundary so ★ pin / category tab clicks never re-render <video>) */}
      <CameraFiltersStudio
        lang={lang}
        preset={preset}
        intensity={intensity}
        tune={tune}
        presetsLabel={copy.presetsLabel}
        analyzeMcpBtn={copy.analyzeMcpBtn}
        onSelectPreset={setPreset}
        onIntensityChange={setIntensity}
        onTuneChange={setTune}
        onResetTune={handleResetTune}
        onTriggerVisionMcp={handleTriggerVisionMcp}
      />

      {/* Captured Photo Gallery */}
      <CameraGallery
        photos={photos}
        galleryTitle={copy.galleryTitle}
        galleryEmpty={copy.galleryEmpty}
        downloadLabel={copy.downloadLabel}
        removeLabel={copy.removeLabel}
        onRemovePhoto={handleRemovePhoto}
      />
        </>
      ) : (
        <div
          data-testid="camera-studio-skeleton"
          aria-hidden="true"
          className="min-h-[210px] rounded-2xl border border-white/10 bg-[#0a0d16]/80 [contain:layout_style_paint]"
        />
      )}
    </div>
  );
});
