import type { Language } from "@/app/context/language-context";

export type StayXCategory = "stays" | "flights" | "packages" | "concierge";
export type StayXCurrency = "USD" | "KWD" | "PI";
export type BookingKind = "stay" | "flight" | "package";

export interface StayListing {
  id: string;
  kind: "stay";
  cityCode: string;
  country: Record<Language, string>;
  city: Record<Language, string>;
  title: Record<Language, string>;
  propertyType: Record<Language, string>;
  rating: number;
  reviews: number;
  maxGuests: number;
  bedrooms: number;
  pricePerNightUsd: number;
  superhost?: boolean;
  instantBook?: boolean;
  accentGradient: string;
  amenities: readonly string[];
}

export interface FlightListing {
  id: string;
  kind: "flight";
  originCode: string;
  originCity: Record<Language, string>;
  destCode: string;
  destCity: Record<Language, string>;
  airline: string;
  flightNumber: string;
  departTime: string;
  arriveTime: string;
  duration: string;
  stops: number;
  cabin: "economy" | "business" | "first";
  baggageKg: number;
  priceUsd: number;
  accentGradient: string;
}

export interface PackageListing {
  id: string;
  kind: "package";
  destination: Record<Language, string>;
  title: Record<Language, string>;
  includes: Record<Language, string>;
  nights: number;
  rating: number;
  priceUsd: number;
  accentGradient: string;
}

export type BookableItem = StayListing | FlightListing | PackageListing;

const CURRENCY_RATES: Record<StayXCurrency, { rate: number; symbol: string; decimals: number }> = {
  USD: { rate: 1, symbol: "$", decimals: 0 },
  KWD: { rate: 0.307, symbol: "KWD ", decimals: 1 },
  PI: { rate: 1.6, symbol: "π ", decimals: 1 },
};

export function convertUsdPrice(amountUsd: number, currency: StayXCurrency): number {
  const cfg = CURRENCY_RATES[currency];
  const raw = amountUsd * cfg.rate;
  const factor = 10 ** cfg.decimals;
  return Math.round(raw * factor) / factor;
}

export function formatStayXPrice(amountUsd: number, currency: StayXCurrency): string {
  const cfg = CURRENCY_RATES[currency];
  const val = convertUsdPrice(amountUsd, currency);
  return `${cfg.symbol}${val.toLocaleString("en-US", {
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals,
  })}`;
}

export const STAY_LISTINGS: readonly StayListing[] = [
  {
    id: "stay-kwi-marina",
    kind: "stay",
    cityCode: "KWI",
    country: { en: "Kuwait", ar: "الكويت", zh: "科威特", hi: "कुवैत" },
    city: { en: "Kuwait City", ar: "مدينة الكويت", zh: "科威特城", hi: "कुवैत सिटी" },
    title: {
      en: "Marina Crescent Panoramic Sea Penthouse",
      ar: "بنتهاوس بانورامي مطل على الخليج — مارينا كريسنت",
      zh: "海滨新月湾全景顶层公寓",
      hi: "मरीना क्रिसेंट पैनोरमिक सी पेंटहाउस",
    },
    propertyType: { en: "Luxury Penthouse", ar: "بنتهاوس فاخر", zh: "豪华顶层套房", hi: "लक्ज़री पेंटहाउस" },
    rating: 4.96,
    reviews: 184,
    maxGuests: 6,
    bedrooms: 3,
    pricePerNightUsd: 260,
    superhost: true,
    instantBook: true,
    accentGradient: "from-rose-500/35 via-amber-500/20 to-cyan-500/20",
    amenities: ["Sea View", "Private Pool", "Fast Wi-Fi", "Airport Pickup"],
  },
  {
    id: "stay-dxb-downtown",
    kind: "stay",
    cityCode: "DXB",
    country: { en: "UAE", ar: "الإمارات", zh: "阿联酋", hi: "यूएई" },
    city: { en: "Dubai", ar: "دبي", zh: "迪拜", hi: "दुबई" },
    title: {
      en: "Downtown Burj View Sky Residence & Infinity Pool",
      ar: "إقامة سكاي مطلة على برج خليفة مع مسبح إنفينيتي",
      zh: "迪拜市中心哈利法塔景观无边泳池豪宅",
      hi: "डाउनटाउन बुर्ज व्यू स्काई रेजिडेंस",
    },
    propertyType: { en: "Sky Villa", ar: "فيلا سماوية", zh: "空中别墅", hi: "स्काई विला" },
    rating: 4.94,
    reviews: 312,
    maxGuests: 5,
    bedrooms: 2,
    pricePerNightUsd: 320,
    superhost: true,
    instantBook: true,
    accentGradient: "from-amber-500/35 via-orange-500/20 to-purple-500/20",
    amenities: ["Burj View", "Infinity Pool", "Concierge 24/7", "Free Parking"],
  },
  {
    id: "stay-makkah-royal",
    kind: "stay",
    cityCode: "JED",
    country: { en: "Saudi Arabia", ar: "السعودية", zh: "沙特阿拉伯", hi: "सऊदी अरब" },
    city: { en: "Makkah", ar: "مكة المكرمة", zh: "麦加", hi: "मक्का" },
    title: {
      en: "Abraj Royal Sanctuary View Executive Suite",
      ar: "جناح تنفيذي مطل مباشرة على الحرم المكي الشريف",
      zh: "麦加皇家钟塔圣寺景观行政套房",
      hi: "अबराज रॉयल हरम व्यू एग्जीक्यूटिव सुइट",
    },
    propertyType: { en: "5-Star Hotel Suite", ar: "جناح فندقي 5 نجوم", zh: "五星级酒店套房", hi: "5-स्टार होटल सुइट" },
    rating: 4.98,
    reviews: 429,
    maxGuests: 4,
    bedrooms: 2,
    pricePerNightUsd: 295,
    superhost: true,
    instantBook: true,
    accentGradient: "from-emerald-500/35 via-amber-500/20 to-teal-500/20",
    amenities: ["Haram View", "Breakfast Included", "Direct Haram Access", "24/7 Room Service"],
  },
  {
    id: "stay-cai-nile",
    kind: "stay",
    cityCode: "CAI",
    country: { en: "Egypt", ar: "مصر", zh: "埃及", hi: "मिस्र" },
    city: { en: "Cairo", ar: "القاهرة", zh: "开罗", hi: "काहिरा" },
    title: {
      en: "Zamalek Nile Front Boutique Suite & Terrace",
      ar: "جناح بوتيك الزمالك المطل على النيل مباشرة مع تراس خاص",
      zh: "开罗扎马雷克尼罗河畔精品露台套房",
      hi: "ज़मालेक नाइल फ्रंट बुटीक सुइट",
    },
    propertyType: { en: "Boutique Hotel", ar: "فندق بوتيك", zh: "精品酒店", hi: "बुटीक होटल" },
    rating: 4.89,
    reviews: 215,
    maxGuests: 3,
    bedrooms: 1,
    pricePerNightUsd: 145,
    superhost: true,
    instantBook: true,
    accentGradient: "from-cyan-500/35 via-blue-500/20 to-amber-500/20",
    amenities: ["Nile Terrace", "Breakfast Included", "Fast Wi-Fi", "Late Checkout"],
  },
  {
    id: "stay-ist-bosphorus",
    kind: "stay",
    cityCode: "IST",
    country: { en: "Türkiye", ar: "تركيا", zh: "土耳其", hi: "तुर्किये" },
    city: { en: "Istanbul", ar: "إسطنبول", zh: "伊斯坦布尔", hi: "इस्तांबुल" },
    title: {
      en: "Bebek Bosphorus Waterfront Designer Loft",
      ar: "لوفت مصمم على مضيق البوسفور مباشرة — بيبيك",
      zh: "伊斯坦布尔博斯普鲁斯海峡水岸设计阁楼",
      hi: "बेबेक बोस्फोरस वॉटरफ्रंट डिज़ाइनर लॉफ्ट",
    },
    propertyType: { en: "Waterfront Loft", ar: "شقة بحرية", zh: "海景阁楼", hi: "वॉटरफ्रंट लॉफ्ट" },
    rating: 4.92,
    reviews: 178,
    maxGuests: 4,
    bedrooms: 2,
    pricePerNightUsd: 190,
    superhost: false,
    instantBook: true,
    accentGradient: "from-indigo-500/35 via-rose-500/20 to-amber-500/20",
    amenities: ["Bosphorus View", "Espresso Bar", "Smart Check-in", "Workspace"],
  },
  {
    id: "stay-lon-mayfair",
    kind: "stay",
    cityCode: "LHR",
    country: { en: "United Kingdom", ar: "المملكة المتحدة", zh: "英国", hi: "यूनाइटेड किंगडम" },
    city: { en: "London", ar: "لندن", zh: "伦敦", hi: "लंदन" },
    title: {
      en: "Mayfair Park Lane Townhouse Residence",
      ar: "إقامة تاون هاوس كلاسيكية في مايفير بارك لين",
      zh: "伦敦梅费尔海德公园联排公寓",
      hi: "मेफेयर पार्क लेन टाउनहाउस रेजिडेंस",
    },
    propertyType: { en: "Serviced Apartment", ar: "شقة فندقية مخدومة", zh: "服务式公寓", hi: "सर्विस्ड अपार्टमेंट" },
    rating: 4.91,
    reviews: 146,
    maxGuests: 4,
    bedrooms: 2,
    pricePerNightUsd: 380,
    superhost: true,
    instantBook: true,
    accentGradient: "from-violet-500/35 via-sky-500/20 to-emerald-500/20",
    amenities: ["Hyde Park Walk", "Concierge", "Heating & AC", "Kitchen"],
  },
];

export const FLIGHT_LISTINGS: readonly FlightListing[] = [
  {
    id: "flt-kwi-dxb-ek",
    kind: "flight",
    originCode: "KWI",
    originCity: { en: "Kuwait City", ar: "الكويت", zh: "科威特城", hi: "कुवैत सिटी" },
    destCode: "DXB",
    destCity: { en: "Dubai", ar: "دبي", zh: "迪拜", hi: "दुबई" },
    airline: "Emirates",
    flightNumber: "EK 856",
    departTime: "09:25",
    arriveTime: "12:10",
    duration: "1h 45m",
    stops: 0,
    cabin: "economy",
    baggageKg: 30,
    priceUsd: 185,
    accentGradient: "from-rose-500/25 to-amber-500/20",
  },
  {
    id: "flt-kwi-cai-ku",
    kind: "flight",
    originCode: "KWI",
    originCity: { en: "Kuwait City", ar: "الكويت", zh: "科威特城", hi: "कुवैत सिटी" },
    destCode: "CAI",
    destCity: { en: "Cairo", ar: "القاهرة", zh: "开罗", hi: "काहिरा" },
    airline: "Kuwait Airways",
    flightNumber: "KU 541",
    departTime: "11:30",
    arriveTime: "13:35",
    duration: "3h 05m",
    stops: 0,
    cabin: "economy",
    baggageKg: 32,
    priceUsd: 240,
    accentGradient: "from-sky-500/25 to-cyan-500/20",
  },
  {
    id: "flt-kwi-jed-sv",
    kind: "flight",
    originCode: "KWI",
    originCity: { en: "Kuwait City", ar: "الكويت", zh: "科威特城", hi: "कुवैत सिटी" },
    destCode: "JED",
    destCity: { en: "Jeddah (Makkah)", ar: "جدة (مكة)", zh: "吉达 (麦加)", hi: "जेद्दाह (मक्का)" },
    airline: "Saudia",
    flightNumber: "SV 511",
    departTime: "15:10",
    arriveTime: "17:30",
    duration: "2h 20m",
    stops: 0,
    cabin: "economy",
    baggageKg: 23,
    priceUsd: 210,
    accentGradient: "from-emerald-500/25 to-teal-500/20",
  },
  {
    id: "flt-kwi-ist-tk",
    kind: "flight",
    originCode: "KWI",
    originCity: { en: "Kuwait City", ar: "الكويت", zh: "科威特城", hi: "कुवैत सिटी" },
    destCode: "IST",
    destCity: { en: "Istanbul", ar: "إسطنبول", zh: "伊斯坦布尔", hi: "इस्तांबुल" },
    airline: "Turkish Airlines",
    flightNumber: "TK 773",
    departTime: "07:45",
    arriveTime: "11:35",
    duration: "3h 50m",
    stops: 0,
    cabin: "business",
    baggageKg: 40,
    priceUsd: 690,
    accentGradient: "from-red-500/25 to-amber-500/20",
  },
  {
    id: "flt-kwi-lhr-ku",
    kind: "flight",
    originCode: "KWI",
    originCity: { en: "Kuwait City", ar: "الكويت", zh: "科威特城", hi: "कुवैत सिटी" },
    destCode: "LHR",
    destCity: { en: "London Heathrow", ar: "لندن هيثرو", zh: "伦敦希思罗", hi: "लंदन हीथ्रो" },
    airline: "Kuwait Airways",
    flightNumber: "KU 101",
    departTime: "09:35",
    arriveTime: "14:15",
    duration: "6h 40m",
    stops: 0,
    cabin: "business",
    baggageKg: 46,
    priceUsd: 1290,
    accentGradient: "from-violet-500/25 to-sky-500/20",
  },
];

export const PACKAGE_LISTINGS: readonly PackageListing[] = [
  {
    id: "pkg-umrah-vip",
    kind: "package",
    destination: { en: "Makkah & Madinah", ar: "مكة المكرمة والمدينة المنورة", zh: "麦加与麦地那", hi: "मक्का और मदीना" },
    title: {
      en: "5-Night Sanctuary VIP Umrah Flight + 5★ Suite Package",
      ar: "باقة عمرة VIP لمدة 5 ليالٍ شاملة الطيران وجناح مطل على الحرم",
      zh: "5晚五星级圣寺景观套房与往返机票尊享套餐",
      hi: "5-रात VIP उमराह फ़्लाइट + 5★ हरम सुइट पैकेज",
    },
    includes: {
      en: "Direct KWI⇄JED Flights + Haram View Suite + Private Haramain Train + Breakfast",
      ar: "طيران مباشر الكويت⇄جدة + جناح مطل على الحرم + قطار الحرمين + إفطار",
      zh: "直飞往返机票 + 圣寺景观套房 + 高铁接驳 + 早餐",
      hi: "सीधी KWI⇄JED फ़्लाइट + हरम व्यू सुइट + ट्रेन ट्रांसफर + नाश्ता",
    },
    nights: 5,
    rating: 4.99,
    priceUsd: 1490,
    accentGradient: "from-emerald-500/35 via-amber-500/20 to-cyan-500/20",
  },
  {
    id: "pkg-dubai-weekend",
    kind: "package",
    destination: { en: "Dubai Downtown", ar: "دبي داون تاون", zh: "迪拜市中心", hi: "दुबई डाउनटाउन" },
    title: {
      en: "3-Night Dubai Sky Villa + Direct Emirates Flights",
      ar: "عطلة دبي 3 ليالٍ في سكاي فيلا مع طيران الإمارات المباشر",
      zh: "3晚迪拜空中别墅 + 阿联酋航空直飞套餐",
      hi: "3-रात दुबई स्काई विला + सीधी अमीरात फ़्लाइट",
    },
    includes: {
      en: "Round-trip Flights + Burj View Villa + VIP Chauffeur Transfer",
      ar: "تذاكر ذهاب وعودة + فيلا مطلة على البرج + استقبال مطار VIP",
      zh: "往返机票 + 哈利法塔景观别墅 + 专车接机",
      hi: "राउंड-ट्रिप फ़्लाइट + बुर्ज व्यू विला + VIP एयरपोर्ट ट्रांसफर",
    },
    nights: 3,
    rating: 4.95,
    priceUsd: 1090,
    accentGradient: "from-rose-500/35 via-amber-500/20 to-purple-500/20",
  },
  {
    id: "pkg-bosphorus-escape",
    kind: "package",
    destination: { en: "Istanbul Bosphorus", ar: "إسطنبول البوسفور", zh: "伊斯坦布尔博斯普鲁斯", hi: "इस्तांबुल बोस्फोरस" },
    title: {
      en: "4-Night Istanbul Waterfront Loft + Flights & Private Yacht Cruise",
      ar: "رحلة إسطنبول 4 ليالٍ على البوسفور شاملة الطيران وجولة يخت خاصة",
      zh: "4晚伊斯坦布尔海峡阁楼 + 机票与私人游艇巡游",
      hi: "4-रात इस्तांबुल बोस्फोरस लॉफ्ट + फ़्लाइट और प्राइवेट यॉट क्रूज़",
    },
    includes: {
      en: "Non-stop Flights + Bebek Loft + Private Bosphorus Sunset Yacht",
      ar: "طيران مباشر + لوفت بيبيك البحري + جولة يخت غروب خاصة",
      zh: "直飞机票 + 海景设计阁楼 + 私人日落游艇",
      hi: "सीधी फ़्लाइट + बेबेक लॉफ्ट + प्राइवेट बोस्फोरस सनसेट क्रूज़",
    },
    nights: 4,
    rating: 4.93,
    priceUsd: 1180,
    accentGradient: "from-indigo-500/35 via-rose-500/20 to-amber-500/20",
  },
];

export interface StayXCopy {
  brandSubtitle: string;
  searchPlaceholder: string;
  allDestinations: string;
  tabStays: string;
  tabFlights: string;
  tabPackages: string;
  tabConcierge: string;
  myBookings: string;
  perNight: string;
  perPassenger: string;
  perPackage: string;
  nonStop: string;
  superhost: string;
  instantBook: string;
  reserveBtn: string;
  bookFlightBtn: string;
  bookPackageBtn: string;
  guestsLabel: string;
  bedroomsLabel: string;
  baggageLabel: string;
  nightsLabel: string;
  emailBadge: string;
  conciergeTitle: string;
  conciergeSubtitle: string;
  conciergePlaceholder: string;
  conciergeAskBtn: string;
  connectAiBtn: string;
  drawerTitle: string;
  guestNameLabel: string;
  guestEmailLabel: string;
  guestPhoneLabel: string;
  checkInLabel: string;
  checkOutLabel: string;
  guestsCountLabel: string;
  notesLabel: string;
  paymentMethodLabel: string;
  payAtProperty: string;
  payPiEscrow: string;
  payInvoiceHold: string;
  confirmBookingBtn: string;
  submittingBtn: string;
  bookingConfirmedTitle: string;
  bookingRefLabel: string;
  emailAlertSentLabel: string;
  closeBtn: string;
  noBookingsYet: string;
}

export const STAYX_I18N: Record<Language, StayXCopy> = {
  en: {
    brandSubtitle: "AI Travel Agency · Hotels, Flights & Cloudflare Email Concierge",
    searchPlaceholder: "Search city, hotel, airline, or airport (e.g. Dubai, Makkah, Cairo, LHR)...",
    allDestinations: "All Destinations",
    tabStays: "Stays & Hotels",
    tabFlights: "Flight Tickets",
    tabPackages: "VIP Packages",
    tabConcierge: "AI Concierge",
    myBookings: "Bookings",
    perNight: "/ night",
    perPassenger: "/ traveler",
    perPackage: "/ package",
    nonStop: "Non-stop",
    superhost: "Superhost",
    instantBook: "Instant Confirm",
    reserveBtn: "Reserve Stay",
    bookFlightBtn: "Book Ticket",
    bookPackageBtn: "Book Package",
    guestsLabel: "guests",
    bedroomsLabel: "bedrooms",
    baggageLabel: "baggage",
    nightsLabel: "nights",
    emailBadge: "Cloudflare Email Routing · travel@axiomid.app",
    conciergeTitle: "StayX AI Travel Architect ($0 BYOK)",
    conciergeSubtitle: "Describe your destination, budget, and dates — your browser AI builds a custom itinerary.",
    conciergePlaceholder: "e.g. Plan a 4-day family trip from Kuwait to Dubai under $1,200 with Burj views...",
    conciergeAskBtn: "Generate Itinerary",
    connectAiBtn: "Connect Free AI (1-Click)",
    drawerTitle: "Complete Your StayX Reservation",
    guestNameLabel: "Traveler Full Name",
    guestEmailLabel: "Confirmation Email",
    guestPhoneLabel: "Contact Phone (included in booking voucher)",
    checkInLabel: "Check-in / Departure Date",
    checkOutLabel: "Check-out Date",
    guestsCountLabel: "Guests / Travelers",
    notesLabel: "Special Requests (late check-in, seat preference, halal meal)",
    paymentMethodLabel: "Settlement Preference",
    payAtProperty: "Pay on Confirmation / Arrival",
    payPiEscrow: "Pi Network Sovereign Escrow (π)",
    payInvoiceHold: "Agency Invoice Hold (travel@axiomid.app)",
    confirmBookingBtn: "Confirm Booking & Dispatch Email Alert",
    submittingBtn: "Confirming & Sending via Cloudflare Email...",
    bookingConfirmedTitle: "Reservation Confirmed!",
    bookingRefLabel: "Booking Reference",
    emailAlertSentLabel: "Cloudflare Email Alert Dispatched",
    closeBtn: "Done",
    noBookingsYet: "No reservations recorded in this session yet.",
  },
  ar: {
    brandSubtitle: "وكالة السفر الذكية · حجز الفنادق وتذاكر الطيران عبر Cloudflare Email",
    searchPlaceholder: "ابحث عن مدينة أو فندق أو مطار (مثل: دبي، مكة، القاهرة، لندن، إسطنبول)...",
    allDestinations: "كل الوجهات",
    tabStays: "الفنادق والإقامات",
    tabFlights: "تذاكر الطيران",
    tabPackages: "باقات السفر",
    tabConcierge: "مستشار السفر الذكي",
    myBookings: "الحجوزات",
    perNight: "/ ليلة",
    perPassenger: "/ مسافر",
    perPackage: "/ باقة",
    nonStop: "رحلة مباشرة",
    superhost: "مضيف متميز",
    instantBook: "تأكيد فوري",
    reserveBtn: "احجز الإقامة",
    bookFlightBtn: "احجز التذكرة",
    bookPackageBtn: "احجز الباقة",
    guestsLabel: "ضيوف",
    bedroomsLabel: "غرف نوم",
    baggageLabel: "أمتعة",
    nightsLabel: "ليالٍ",
    emailBadge: "تنبيهات Cloudflare Email · travel@axiomid.app",
    conciergeTitle: "مهندس الرحلات الذكي StayX (مجاني BYOK)",
    conciergeSubtitle: "اكتب وجهتك وميزانيتك وتواريخ السفر ليصمم المساعد خطة رحلتك الكاملة فوراً.",
    conciergePlaceholder: "مثال: خطط رحلة عائلية 4 أيام من الكويت إلى دبي أو مكة مع فندق مطل وطيران مباشر...",
    conciergeAskBtn: "صمّم خطة الرحلة",
    connectAiBtn: "ربط الذكاء الاصطناعي المجاني",
    drawerTitle: "إتمام حجز السفر أو الفندق — StayX",
    guestNameLabel: "الاسم الكامل للمسافر",
    guestEmailLabel: "البريد الإلكتروني للتأكيد",
    guestPhoneLabel: "رقم الهاتف للتواصل (يُرفق في إشعار الحجز)",
    checkInLabel: "تاريخ الوصول / المغادرة",
    checkOutLabel: "تاريخ المغادرة (للفنادق)",
    guestsCountLabel: "عدد المسافرين / الضيوف",
    notesLabel: "ملاحظات خاصة (تسجيل دخول متأخر، مقعد نافذة، إطلالة محددة)",
    paymentMethodLabel: "طريقة التسوية المفضلة",
    payAtProperty: "الدفع عند التأكيد / الوصول",
    payPiEscrow: "ضمان شبكة Pi السيادي (π)",
    payInvoiceHold: "حجز وكالة مبدئي عبر البريد (travel@axiomid.app)",
    confirmBookingBtn: "تأكيد الحجز وإرسال التنبيه البريدي",
    submittingBtn: "جاري تأكيد الحجز وإرسال البريد عبر Cloudflare...",
    bookingConfirmedTitle: "تم تأكيد حجزك بنجاح!",
    bookingRefLabel: "رقم مرجع الحجز",
    emailAlertSentLabel: "حالة تنبيه البريد عبر Cloudflare",
    closeBtn: "تم",
    noBookingsYet: "لا توجد حجوزات مسجلة بعد.",
  },
  zh: {
    brandSubtitle: "AI 智能旅行社 · 全球酒店、机票与 Cloudflare 邮件通知",
    searchPlaceholder: "搜索城市、酒店、航空公司或机场代码 (如 Dubai, Makkah, LHR)...",
    allDestinations: "全部目的地",
    tabStays: "酒店与民宿",
    tabFlights: "特价机票",
    tabPackages: "尊享套餐",
    tabConcierge: "AI 行程管家",
    myBookings: "我的预订",
    perNight: "/ 晚",
    perPassenger: "/ 乘客",
    perPackage: "/ 套餐",
    nonStop: "直飞",
    superhost: "超赞房东",
    instantBook: "即时确认",
    reserveBtn: "预订住宿",
    bookFlightBtn: "预订机票",
    bookPackageBtn: "预订套餐",
    guestsLabel: "位房客",
    bedroomsLabel: "间卧室",
    baggageLabel: "行李额",
    nightsLabel: "晚",
    emailBadge: "Cloudflare 邮件路由 · travel@axiomid.app",
    conciergeTitle: "StayX 零成本 AI 行程规划师",
    conciergeSubtitle: "输入目的地、预算与出行天数，浏览器端 AI 为您定制专属行程。",
    conciergePlaceholder: "例如：规划从科威特飞往迪拜的 4 天家庭旅行，预算 $1200 以内...",
    conciergeAskBtn: "生成专属行程",
    connectAiBtn: "一键连接免费 AI",
    drawerTitle: "确认您的 StayX 旅行预订",
    guestNameLabel: "旅客全名",
    guestEmailLabel: "确认电子邮箱",
    guestPhoneLabel: "联系电话 (写入预订通知邮件)",
    checkInLabel: "入住 / 出发日期",
    checkOutLabel: "退房日期",
    guestsCountLabel: "旅客人数",
    notesLabel: "特殊要求 (延迟退房、靠窗座位等)",
    paymentMethodLabel: "结算方式",
    payAtProperty: "到店 / 确认后付款",
    payPiEscrow: "Pi Network 托管结算 (π)",
    payInvoiceHold: "旅行社账单预留 (travel@axiomid.app)",
    confirmBookingBtn: "确认预订并发送 Cloudflare 邮件通知",
    submittingBtn: "正在提交预订并投递邮件...",
    bookingConfirmedTitle: "预订已确认！",
    bookingRefLabel: "预订编号",
    emailAlertSentLabel: "Cloudflare 邮件通知状态",
    closeBtn: "完成",
    noBookingsYet: "暂无预订记录。",
  },
  hi: {
    brandSubtitle: "AI ट्रैवल एजेंसी · होटल, फ़्लाइट टिकट और Cloudflare ईमेल अलर्ट",
    searchPlaceholder: "शहर, होटल, एयरलाइन या एयरपोर्ट खोजें (जैसे Dubai, Makkah, Cairo, LHR)...",
    allDestinations: "सभी गंतव्य",
    tabStays: "होटल और स्टे",
    tabFlights: "फ़्लाइट टिकट",
    tabPackages: "VIP पैकेज",
    tabConcierge: "AI कंसियर्ज",
    myBookings: "बुकिंग्स",
    perNight: "/ रात",
    perPassenger: "/ यात्री",
    perPackage: "/ पैकेज",
    nonStop: "नॉन-स्टॉप",
    superhost: "सुपरहोस्ट",
    instantBook: "तुरंत पुष्टि",
    reserveBtn: "स्टे बुक करें",
    bookFlightBtn: "टिकट बुक करें",
    bookPackageBtn: "पैकेज बुक करें",
    guestsLabel: "मेहमान",
    bedroomsLabel: "बेडरूम",
    baggageLabel: "बैगेज",
    nightsLabel: "रातें",
    emailBadge: "Cloudflare ईमेल रूटिंग · travel@axiomid.app",
    conciergeTitle: "StayX AI यात्रा योजनाकार ($0 BYOK)",
    conciergeSubtitle: "अपना गंतव्य, बजट और तारीखें लिखें — AI तुरंत कस्टम यात्रा योजना बनाएगा।",
    conciergePlaceholder: "उदाहरण: कुवैत से दुबई 4 दिन की पारिवारिक यात्रा की योजना बनाएं...",
    conciergeAskBtn: "यात्रा योजना बनाएं",
    connectAiBtn: "मुफ़्त AI कनेक्ट करें",
    drawerTitle: "अपनी StayX बुकिंग पूरी करें",
    guestNameLabel: "यात्री का पूरा नाम",
    guestEmailLabel: "पुष्टि ईमेल पता",
    guestPhoneLabel: "संपर्क फ़ोन (बुकिंग ईमेल में शामिल)",
    checkInLabel: "चेक-इन / प्रस्थान तिथि",
    checkOutLabel: "चेक-आउट तिथि",
    guestsCountLabel: "यात्रियों की संख्या",
    notesLabel: "विशेष अनुरोध",
    paymentMethodLabel: "भुगतान विकल्प",
    payAtProperty: "आगमन / पुष्टि पर भुगतान",
    payPiEscrow: "Pi Network एस्क्रो (π)",
    payInvoiceHold: "एजेंसी इनवॉइस होल्ड (travel@axiomid.app)",
    confirmBookingBtn: "बुकिंग कन्फ़र्म करें और ईमेल अलर्ट भेजें",
    submittingBtn: "Cloudflare ईमेल के माध्यम से भेजा जा रहा है...",
    bookingConfirmedTitle: "बुकिंग कन्फ़र्म हो गई!",
    bookingRefLabel: "बुकिंग संदर्भ संख्या",
    emailAlertSentLabel: "Cloudflare ईमेल अलर्ट स्थिति",
    closeBtn: "पूर्ण",
    noBookingsYet: "अभी तक कोई बुकिंग दर्ज नहीं है।",
  },
};
