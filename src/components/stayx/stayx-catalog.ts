import type { Language } from "@/app/context/language-context";

export type StayXCategory = "stays" | "flights" | "packages" | "concierge";
export type StayXCurrency = "USD" | "KWD" | "PI";
export type StayXCabin = "economy" | "premium_economy" | "business" | "first";
export type BookingKind = "stay" | "flight" | "package";
export type CardBrand = "visa" | "mastercard" | "amex" | "discover";
export type AlphaTravelTheme = "dark" | "light";
export type TravelSortMode = "recommended" | "price_asc" | "rating_desc" | "distance_asc";
export type TravelPaymentMethod =
  | "zelle"
  | "credit_card"
  | "pay_at_property"
  | "pi_escrow"
  | "invoice_hold";

export interface CityHub {
  code: string;
  xoteloLocationKey: string;
  centerLat: number;
  centerLng: number;
  city: Record<Language, string>;
  country: Record<Language, string>;
}

export const CITY_HUBS: readonly CityHub[] = [
  {
    code: "DXB",
    xoteloLocationKey: "g295424",
    centerLat: 25.1972,
    centerLng: 55.2744,
    city: { en: "Dubai", ar: "دبي", zh: "迪拜", hi: "दुबई" },
    country: { en: "UAE", ar: "الإمارات", zh: "阿联酋", hi: "यूएई" },
  },
  {
    code: "KWI",
    xoteloLocationKey: "g294003",
    centerLat: 29.3759,
    centerLng: 47.9774,
    city: { en: "Kuwait City", ar: "الكويت", zh: "科威特城", hi: "कुवैत सिटी" },
    country: { en: "Kuwait", ar: "الكويت", zh: "科威特", hi: "कुवैत" },
  },
  {
    code: "JED",
    xoteloLocationKey: "g293993",
    centerLat: 21.4225,
    centerLng: 39.8262,
    city: { en: "Makkah", ar: "مكة المكرمة", zh: "麦加", hi: "मक्का" },
    country: { en: "Saudi Arabia", ar: "السعودية", zh: "沙特阿拉伯", hi: "सऊदी अरब" },
  },
  {
    code: "CAI",
    xoteloLocationKey: "g294201",
    centerLat: 30.0444,
    centerLng: 31.2357,
    city: { en: "Cairo", ar: "القاهرة", zh: "开罗", hi: "काहिरा" },
    country: { en: "Egypt", ar: "مصر", zh: "埃及", hi: "मिस्र" },
  },
  {
    code: "IST",
    xoteloLocationKey: "g293974",
    centerLat: 41.0082,
    centerLng: 28.9784,
    city: { en: "Istanbul", ar: "إسطنبول", zh: "伊斯坦布尔", hi: "इस्तांबुल" },
    country: { en: "Türkiye", ar: "تركيا", zh: "土耳其", hi: "तुर्किये" },
  },
  {
    code: "LHR",
    xoteloLocationKey: "g186338",
    centerLat: 51.5074,
    centerLng: -0.1278,
    city: { en: "London", ar: "لندن", zh: "伦敦", hi: "लंदन" },
    country: { en: "United Kingdom", ar: "المملكة المتحدة", zh: "英国", hi: "यूनाइटेड किंगडम" },
  },
  {
    code: "DOH",
    xoteloLocationKey: "g294009",
    centerLat: 25.2854,
    centerLng: 51.531,
    city: { en: "Doha", ar: "الدوحة", zh: "多哈", hi: "दोहा" },
    country: { en: "Qatar", ar: "قطر", zh: "卡塔尔", hi: "कतर" },
  },
  {
    code: "RUH",
    xoteloLocationKey: "g293995",
    centerLat: 24.7136,
    centerLng: 46.6753,
    city: { en: "Riyadh", ar: "الرياض", zh: "利雅得", hi: "रियाद" },
    country: { en: "Saudi Arabia", ar: "السعودية", zh: "沙特阿拉伯", hi: "सऊदी अरब" },
  },
  {
    code: "JFK",
    xoteloLocationKey: "g60763",
    centerLat: 40.758,
    centerLng: -73.9855,
    city: { en: "New York", ar: "نيويورك", zh: "纽约", hi: "न्यूयॉर्क" },
    country: { en: "USA", ar: "الولايات المتحدة", zh: "美国", hi: "अमेरिका" },
  },
  {
    code: "CDG",
    xoteloLocationKey: "g187147",
    centerLat: 48.8566,
    centerLng: 2.3522,
    city: { en: "Paris", ar: "باريس", zh: "巴黎", hi: "पेरिस" },
    country: { en: "France", ar: "فرنسا", zh: "法国", hi: "फ्रांस" },
  },
];

export const CITY_HUB_BY_CODE: Readonly<Record<string, CityHub>> = Object.fromEntries(
  CITY_HUBS.map((hub) => [hub.code, hub]),
);

export function computeDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const rKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(rKm * c * 10) / 10;
}

export function toBookingScore(fiveStarRating: number): {
  score10: string;
  tier: "exceptional" | "superb" | "veryGood" | "pleasant";
} {
  const normalized = Math.max(0, Math.min(5, fiveStarRating));
  const score = Math.min(9.9, Math.round(normalized * 2 * 10) / 10);
  const score10 = score.toFixed(1);
  if (normalized >= 4.7) return { score10, tier: "exceptional" };
  if (normalized >= 4.4) return { score10, tier: "superb" };
  if (normalized >= 4.0) return { score10, tier: "veryGood" };
  return { score10, tier: "pleasant" };
}

export interface LiveCurrencyRates {
  usd: 1;
  kwd: number | null;
  piUsd: number | null;
  piPerUsd: number | null;
  updatedAt: string;
}

export interface OtaQuote {
  provider: string;
  rateUsd: number;
}

export interface StayListing {
  id: string;
  hotelKey?: string;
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
  imageUrl?: string;
  tripAdvisorUrl?: string;
  bestOta?: string;
  otaQuotes?: readonly OtaQuote[];
  geo?: { lat: number; lng: number };
  distanceKm?: number;
  highestOtaRateUsd?: number;
  savingsUsd?: number;
  savingsPercent?: number;
}

export interface FlightLayoverSummary {
  airport: string;
  duration: string;
  overnight?: boolean;
}

export interface FlightListing {
  id: string;
  kind: "flight";
  originCode: string;
  originCity: Record<Language, string>;
  destCode: string;
  destCity: Record<Language, string>;
  airline: string;
  airlineCode?: string;
  flightNumber: string;
  returnFlightNumber?: string;
  departTime: string;
  arriveTime: string;
  departureDate?: string;
  returnDate?: string;
  returnDepartTime?: string;
  returnArriveTime?: string;
  returnDuration?: string;
  returnStops?: number;
  duration: string;
  stops: number;
  cabin: StayXCabin;
  baggageKg: number;
  priceUsd: number;
  seller?: string;
  liveProvider?: "google_flights_fli" | "aviasales_gds";
  aircraft?: string;
  returnAircraft?: string;
  legroom?: string;
  layovers?: readonly FlightLayoverSummary[];
  returnLayovers?: readonly FlightLayoverSummary[];
  emissionsTag?: "lower" | "typical" | "higher";
  emissionsDeltaPct?: number;
  oneWay?: boolean;
  bookUrl?: string;
  badge?: "cheapest" | "direct_best" | null;
  accentGradient: string;
}

export interface PackageListing {
  id: string;
  kind: "package";
  cityCode?: string;
  destination: Record<Language, string>;
  title: Record<Language, string>;
  includes: Record<Language, string>;
  nights: number;
  rating: number;
  priceUsd: number;
  hotelName?: string;
  airline?: string;
  liveSource?: string;
  accentGradient: string;
}

export type BookableItem = StayListing | FlightListing | PackageListing;

export function getCurrencyMeta(
  currency: StayXCurrency,
  rates?: LiveCurrencyRates | null,
): { rate: number | null; symbol: string; decimals: number } {
  if (currency === "USD") {
    return { rate: 1, symbol: "$", decimals: 0 };
  }
  if (currency === "KWD") {
    return {
      rate: rates?.kwd && rates.kwd > 0 ? rates.kwd : null,
      symbol: "KWD ",
      decimals: 2,
    };
  }
  return {
    rate: rates?.piPerUsd && rates.piPerUsd > 0 ? rates.piPerUsd : null,
    symbol: "π ",
    decimals: 1,
  };
}

export function convertUsdPrice(
  amountUsd: number,
  currency: StayXCurrency,
  rates?: LiveCurrencyRates | null,
): number {
  const cfg = getCurrencyMeta(currency, rates);
  if (cfg.rate === null) {
    return Math.round(amountUsd);
  }
  const raw = amountUsd * cfg.rate;
  const factor = 10 ** cfg.decimals;
  return Math.round(raw * factor) / factor;
}

export function formatStayXPrice(
  amountUsd: number,
  currency: StayXCurrency,
  rates?: LiveCurrencyRates | null,
): string {
  const cfg = getCurrencyMeta(currency, rates);
  if (cfg.rate === null) {
    return `$${Math.round(amountUsd).toLocaleString("en-US")}`;
  }
  const val = convertUsdPrice(amountUsd, currency, rates);
  return `${cfg.symbol}${val.toLocaleString("en-US", {
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals,
  })}`;
}

export interface StayXCopy {
  brandName: string;
  brandSubtitle: string;
  searchPlaceholder: string;
  allDestinations: string;
  originLabel: string;
  whereToLabel: string;
  swapLocationsLabel: string;
  searchBtn: string;
  roundTripLabel: string;
  oneWayLabel: string;
  guestsIncrementLabel: string;
  guestsDecrementLabel: string;
  checkInSearchLabel: string;
  checkOutSearchLabel: string;
  refreshLiveBtn: string;
  liveFeedBadge: string;
  loadingLiveOffers: string;
  noLiveOffers: string;
  liveErrorTitle: string;
  retryBtn: string;
  cabinEconomy: string;
  cabinPremiumEconomy: string;
  cabinBusiness: string;
  cabinFirst: string;
  tabStays: string;
  tabFlights: string;
  tabPackages: string;
  tabConcierge: string;
  myBookings: string;
  perNight: string;
  perPassenger: string;
  perPackage: string;
  nonStop: string;
  stopsLabel: string;
  superhost: string;
  instantBook: string;
  reserveBtn: string;
  bookFlightBtn: string;
  bookPackageBtn: string;
  guestsLabel: string;
  bedroomsLabel: string;
  baggageLabel: string;
  nightsLabel: string;
  reviewsLabel: string;
  liveRatesCompareLabel: string;
  emailBadge: string;
  conciergeTitle: string;
  conciergeSubtitle: string;
  conciergePlaceholder: string;
  conciergeAskBtn: string;
  connectAiBtn: string;
  drawerTitle: string;
  guestNameLabel: string;
  guestEmailLabel: string;
  whatsappLabel: string;
  whatsappHint: string;
  checkInLabel: string;
  checkOutLabel: string;
  guestsCountLabel: string;
  notesLabel: string;
  paymentMethodLabel: string;
  payZelle: string;
  payZelleDesc: string;
  payCreditCard: string;
  payCreditCardDesc: string;
  zelleSenderLabel: string;
  zelleSenderPlaceholder: string;
  cardBrandLabel: string;
  cardholderNameLabel: string;
  cardLast4Label: string;
  pciSecurityNotice: string;
  confirmBookingBtn: string;
  submittingBtn: string;
  bookingConfirmedTitle: string;
  bookingRefLabel: string;
  emailAlertSentLabel: string;
  emailAlertQueuedLabel: string;
  closeBtn: string;
  noBookingsYet: string;
  ownerContactNotice: string;
  // Filter & Sort Bar
  sortLabel: string;
  sortRecommended: string;
  sortPriceLow: string;
  sortTopRated: string;
  sortClosest: string;
  filterTopRated: string;
  filterBreakfast: string;
  filterDirectOnly: string;
  filterSavedOnly: string;
  showTotalToggle: string;
  totalForNights: string;
  viewSplitMap: string;
  viewGridOnly: string;
  themeLight: string;
  themeDark: string;
  // Cards, Map & Hotel Detail Modal
  guestFavorite: string;
  savePercentBadge: string;
  kmFromCenter: string;
  scoreExceptional: string;
  scoreSuperb: string;
  scoreVeryGood: string;
  scorePleasant: string;
  viewDealBtn: string;
  openMapsBtn: string;
  allOtaRatesTitle: string;
  priceCalendarTitle: string;
  cheapDaysLabel: string;
  averageDaysLabel: string;
  peakDaysLabel: string;
  clickDateHint: string;
  bestDealTag: string;
  reserveThisRateBtn: string;
  moreOtasLabel: string;
  mapTitle: string;
  // Flights
  outboundLegLabel: string;
  returnLegLabel: string;
  cheapestTag: string;
  bestDirectTag: string;
  totalForTravelers: string;
  selectFlightBtn: string;
  flightDatesCalendarTitle: string;
  flightDatesClickHint: string;
  openGoogleFlightsBtn: string;
  lowerEmissionsTag: string;
  layoverViaLabel: string;
  airportSearchPlaceholder: string;
  // Checkout & Voucher
  tripSummaryTitle: string;
  priceBreakdownLabel: string;
  otaSavingsRow: string;
  quickRequestsLabel: string;
  reqLateCheckIn: string;
  reqHighFloor: string;
  reqAirportTransfer: string;
  reqWindowSeat: string;
  reqHalalMeal: string;
  copyRefBtn: string;
  copiedLabel: string;
  printVoucherBtn: string;
  chatConciergeWhatsappBtn: string;
}

export const STAYX_I18N: Record<Language, StayXCopy> = {
  en: {
    brandName: "Alpha Travel",
    brandSubtitle: "Live Hotels, Real-Time Flight Tickets & Personal Concierge",
    searchPlaceholder: "Filter live results by hotel name, airline, or airport code...",
    allDestinations: "All Destinations",
    originLabel: "From",
    whereToLabel: "Where to",
    swapLocationsLabel: "Swap origin and destination",
    searchBtn: "Search",
    roundTripLabel: "Round-trip",
    oneWayLabel: "One-way",
    guestsIncrementLabel: "Add guest",
    guestsDecrementLabel: "Remove guest",
    checkInSearchLabel: "Check-in",
    checkOutSearchLabel: "Check-out",
    refreshLiveBtn: "Refresh Live",
    liveFeedBadge: "LIVE OTA & GDS RATES",
    loadingLiveOffers: "Fetching live hotel rates & flight tickets...",
    noLiveOffers: "No live offers match your filters. Try adjusting dates or filters.",
    liveErrorTitle: "Live travel feed temporarily unreachable.",
    retryBtn: "Retry",
    cabinEconomy: "Economy",
    cabinPremiumEconomy: "Premium Eco",
    cabinBusiness: "Business",
    cabinFirst: "First",
    tabStays: "Stays & Hotels",
    tabFlights: "Flight Tickets",
    tabPackages: "Live Packages",
    tabConcierge: "AI Concierge",
    myBookings: "My Requests",
    perNight: "/ night",
    perPassenger: "/ traveler",
    perPackage: "/ package",
    nonStop: "Non-stop",
    stopsLabel: "stops",
    superhost: "Top Rated",
    instantBook: "Live Rate",
    reserveBtn: "Reserve",
    bookFlightBtn: "Book Ticket",
    bookPackageBtn: "Book Package",
    guestsLabel: "guests",
    bedroomsLabel: "bedrooms",
    baggageLabel: "baggage",
    nightsLabel: "nights",
    reviewsLabel: "reviews",
    liveRatesCompareLabel: "Live OTA comparison",
    emailBadge: "Concierge Email · travel@axiomid.app",
    conciergeTitle: "Alpha Travel AI Architect ($0 BYOK)",
    conciergeSubtitle: "Uses the live hotels & flights loaded above to plan your exact itinerary.",
    conciergePlaceholder: "e.g. Build a 4-day trip plan using the cheapest live flight & top hotel...",
    conciergeAskBtn: "Generate Itinerary",
    connectAiBtn: "Connect Free AI (1-Click)",
    drawerTitle: "Request Alpha Travel Reservation",
    guestNameLabel: "Traveler Full Name",
    guestEmailLabel: "Confirmation Email",
    whatsappLabel: "WhatsApp Number (with country code)",
    whatsappHint: "Used by Alpha Travel concierge to confirm & finalize your live booking.",
    checkInLabel: "Check-in / Departure Date",
    checkOutLabel: "Check-out Date",
    guestsCountLabel: "Guests",
    notesLabel: "Special Requests (room type, seat preference, meal, luggage)",
    paymentMethodLabel: "Preferred Payment Method",
    payZelle: "Zelle Money Transfer",
    payZelleDesc: "Send transfer after concierge confirms live availability on WhatsApp",
    payCreditCard: "Credit Card (Secure Payment Link)",
    payCreditCardDesc: "We send a secure PCI-compliant checkout link via WhatsApp / Email",
    zelleSenderLabel: "Zelle Sender Name / Email (optional)",
    zelleSenderPlaceholder: "e.g. John Doe or sender@email.com",
    cardBrandLabel: "Card Network",
    cardholderNameLabel: "Cardholder Name (optional)",
    cardLast4Label: "Last 4 Digits Only (optional)",
    pciSecurityNotice:
      "For your security (PCI-DSS), never enter your full card number or CVV here. Our concierge will send an encrypted payment link or Zelle details on WhatsApp.",
    confirmBookingBtn: "Request to Book & Notify Concierge",
    submittingBtn: "Sending request to Alpha Travel Concierge...",
    bookingConfirmedTitle: "Reservation Request Received!",
    bookingRefLabel: "Booking Reference",
    emailAlertSentLabel: "Email notification delivered to concierge",
    emailAlertQueuedLabel: "Request saved — concierge email delivery pending",
    closeBtn: "Done",
    noBookingsYet: "No reservation requests in this browser session yet.",
    ownerContactNotice:
      "Our team will message you on WhatsApp to confirm live availability and complete payment.",
    sortLabel: "Sort",
    sortRecommended: "Best Value",
    sortPriceLow: "Price: Low to High",
    sortTopRated: "Top Rated",
    sortClosest: "Closest to Center",
    filterTopRated: "4.5+ Guest Favorite",
    filterBreakfast: "Breakfast included",
    filterDirectOnly: "Non-stop only",
    filterSavedOnly: "Saved",
    showTotalToggle: "Display total price",
    totalForNights: "total for",
    viewSplitMap: "Split Map",
    viewGridOnly: "Grid",
    themeLight: "Light",
    themeDark: "Dark",
    guestFavorite: "Guest Favorite",
    savePercentBadge: "Save",
    kmFromCenter: "km from center",
    scoreExceptional: "Exceptional",
    scoreSuperb: "Superb",
    scoreVeryGood: "Very Good",
    scorePleasant: "Good",
    viewDealBtn: "View Deal",
    openMapsBtn: "Google Maps",
    allOtaRatesTitle: "Live OTA Price Comparison",
    priceCalendarTitle: "Cheapest Dates Calendar (Live Heatmap)",
    cheapDaysLabel: "Cheap",
    averageDaysLabel: "Average",
    peakDaysLabel: "Peak",
    clickDateHint: "Tap any date to update your check-in",
    bestDealTag: "Best Price",
    reserveThisRateBtn: "Reserve Best Rate",
    moreOtasLabel: "OTAs",
    mapTitle: "Live Price Map",
    outboundLegLabel: "Outbound",
    returnLegLabel: "Return",
    cheapestTag: "Cheapest",
    bestDirectTag: "Best Direct",
    totalForTravelers: "total for",
    selectFlightBtn: "Select Flight",
    flightDatesCalendarTitle: "Google Flights Cheapest Dates (fli MCP)",
    flightDatesClickHint: "Tap any date bar to switch your departure date",
    openGoogleFlightsBtn: "Google Flights",
    lowerEmissionsTag: "Less CO₂",
    layoverViaLabel: "via",
    airportSearchPlaceholder: "Airport or city (3,000+ IATA)...",
    tripSummaryTitle: "Your Trip Summary",
    priceBreakdownLabel: "Price breakdown",
    otaSavingsRow: "Live OTA savings vs highest rate",
    quickRequestsLabel: "Quick requests (1-tap)",
    reqLateCheckIn: "Late check-in",
    reqHighFloor: "High floor",
    reqAirportTransfer: "Airport pickup",
    reqWindowSeat: "Window seat",
    reqHalalMeal: "Halal meal",
    copyRefBtn: "Copy Ref",
    copiedLabel: "Copied!",
    printVoucherBtn: "Print Voucher",
    chatConciergeWhatsappBtn: "Concierge Email Active",
  },
  ar: {
    brandName: "ألفا ترافل",
    brandSubtitle: "أسعار فنادق وتذاكر طيران مباشرة لحظياً مع خدمة حجز شخصية",
    searchPlaceholder: "تصفية النتائج الحية حسب اسم الفندق أو شركة الطيران أو المطار...",
    allDestinations: "كل الوجهات",
    originLabel: "المغادرة من",
    whereToLabel: "إلى أين؟",
    swapLocationsLabel: "عكس مطار المغادرة والوجهة",
    searchBtn: "بحث",
    roundTripLabel: "ذهاب وعودة",
    oneWayLabel: "ذهاب فقط",
    guestsIncrementLabel: "إضافة مسافر",
    guestsDecrementLabel: "تقليل مسافر",
    checkInSearchLabel: "الوصول",
    checkOutSearchLabel: "المغادرة",
    refreshLiveBtn: "تحديث الأسعار",
    liveFeedBadge: "أسعار مباشرة حية",
    loadingLiveOffers: "جاري جلب أسعار الفنادق وتذاكر الطيران المباشرة...",
    noLiveOffers: "لا توجد عروض مطابقة للفلاتر الحالية. جرّب تعديل التواريخ أو الفلاتر.",
    liveErrorTitle: "تعذّر الاتصال بمصدر الأسعار المباشرة مؤقتاً.",
    retryBtn: "إعادة المحاولة",
    cabinEconomy: "اقتصادية",
    cabinPremiumEconomy: "اقتصادية مميزة",
    cabinBusiness: "رجال أعمال",
    cabinFirst: "أولى",
    tabStays: "الفنادق والإقامات",
    tabFlights: "تذاكر الطيران",
    tabPackages: "باقات مباشرة",
    tabConcierge: "مستشار السفر الذكي",
    myBookings: "طلباتي",
    perNight: "/ ليلة",
    perPassenger: "/ مسافر",
    perPackage: "/ باقة",
    nonStop: "رحلة مباشرة",
    stopsLabel: "توقف",
    superhost: "تقييم ممتاز",
    instantBook: "سعر مباشر",
    reserveBtn: "احجز الآن",
    bookFlightBtn: "اطلب التذكرة",
    bookPackageBtn: "اطلب الباقة",
    guestsLabel: "ضيوف",
    bedroomsLabel: "غرف",
    baggageLabel: "أمتعة",
    nightsLabel: "ليالٍ",
    reviewsLabel: "تقييم",
    liveRatesCompareLabel: "مقارنة الأسعار المباشرة",
    emailBadge: "بريد الحجوزات · travel@axiomid.app",
    conciergeTitle: "مهندس الرحلات الذكي ألفا ترافل (مجاني BYOK)",
    conciergeSubtitle: "يبني خطة رحلتك باستخدام الفنادق والرحلات الحية المعروضة أمامك.",
    conciergePlaceholder: "مثال: اقترح لي خطة 4 أيام باستخدام أرخص رحلة مباشرة وأفضل فندق...",
    conciergeAskBtn: "صمّم خطة الرحلة",
    connectAiBtn: "ربط الذكاء الاصطناعي المجاني",
    drawerTitle: "إرسال طلب حجز — ألفا ترافل",
    guestNameLabel: "الاسم الكامل للمسافر",
    guestEmailLabel: "البريد الإلكتروني للتأكيد",
    whatsappLabel: "رقم واتساب (مع رمز الدولة)",
    whatsappHint: "للتواصل معك عبر واتساب وتأكيد التوفر الفعلي وإتمام الدفع.",
    checkInLabel: "تاريخ الوصول / المغادرة",
    checkOutLabel: "تاريخ المغادرة (للفنادق)",
    guestsCountLabel: "المسافرون",
    notesLabel: "ملاحظات خاصة (نوع الغرفة، مقعد نافذة، أمتعة إضافية)",
    paymentMethodLabel: "طريقة الدفع المفضلة",
    payZelle: "تحويل مالي عبر Zelle",
    payZelleDesc: "تحويل بنكي مباشر بعد تأكيد التوفر الفعلي على واتساب",
    payCreditCard: "بطاقة ائتمان (رابط دفع آمن)",
    payCreditCardDesc: "نرسل لك رابط دفع إلكتروني آمن ومشفّر عبر واتساب أو البريد",
    zelleSenderLabel: "اسم أو بريد مرسل Zelle (اختياري)",
    zelleSenderPlaceholder: "مثال: Mohamed أو name@email.com",
    cardBrandLabel: "نوع البطاقة",
    cardholderNameLabel: "الاسم على البطاقة (اختياري)",
    cardLast4Label: "آخر 4 أرقام فقط (اختياري)",
    pciSecurityNotice:
      "لحمايتك وأمان بياناتك (PCI-DSS)، يُمنع إدخال رقم البطاقة الكامل أو رمز CVV هنا. سيتم إرسال رابط دفع آمن ومشفّر أو بيانات Zelle عبر واتساب.",
    confirmBookingBtn: "تأكيد طلب الحجز وإرسال الإشعار",
    submittingBtn: "جاري تسجيل الطلب وإرسال الإشعار...",
    bookingConfirmedTitle: "تم استلام طلب حجزك بنجاح!",
    bookingRefLabel: "رقم مرجع الطلب",
    emailAlertSentLabel: "تم إرسال إشعار الحجز إلى بريد الإدارة بنجاح",
    emailAlertQueuedLabel: "تم حفظ الطلب — إرسال البريد قيد المتابعة",
    closeBtn: "تم",
    noBookingsYet: "لا توجد طلبات حجز مسجلة في هذه الجلسة بعد.",
    ownerContactNotice: "سيتواصل معك فريق ألفا ترافل عبر واتساب لتأكيد السعر النهائي وإتمام الدفع.",
    sortLabel: "الفرز",
    sortRecommended: "الأفضل قيمة",
    sortPriceLow: "السعر: الأقل للأعلى",
    sortTopRated: "الأعلى تقييماً",
    sortClosest: "الأقرب للمركز",
    filterTopRated: "4.5+ مفضّل الضيوف",
    filterBreakfast: "شامل الإفطار",
    filterDirectOnly: "مباشر فقط",
    filterSavedOnly: "المفضلة",
    showTotalToggle: "عرض السعر الإجمالي",
    totalForNights: "الإجمالي لعدد",
    viewSplitMap: "خريطة الأسعار",
    viewGridOnly: "الشبكة",
    themeLight: "نهاري",
    themeDark: "ليلي",
    guestFavorite: "مفضّل الضيوف",
    savePercentBadge: "وفّر",
    kmFromCenter: "كم عن المركز",
    scoreExceptional: "استثنائي",
    scoreSuperb: "ممتاز جداً",
    scoreVeryGood: "جيد جداً",
    scorePleasant: "جيد",
    viewDealBtn: "التفاصيل والعروض",
    openMapsBtn: "خرائط جوجل",
    allOtaRatesTitle: "مقارنة جميع منصات الحجز الحية",
    priceCalendarTitle: "تقويم الأيام الأرخص سعراً (مباشر)",
    cheapDaysLabel: "أرخص",
    averageDaysLabel: "متوسط",
    peakDaysLabel: "مرتفع",
    clickDateHint: "اضغط على أي يوم لتحديث تاريخ الوصول",
    bestDealTag: "أفضل سعر",
    reserveThisRateBtn: "احجز أفضل عرض",
    moreOtasLabel: "منصات",
    mapTitle: "خريطة الأسعار الحية",
    outboundLegLabel: "الذهاب",
    returnLegLabel: "العودة",
    cheapestTag: "الأرخص",
    bestDirectTag: "أفضل مباشر",
    totalForTravelers: "الإجمالي لـ",
    selectFlightBtn: "اختيار الرحلة",
    flightDatesCalendarTitle: "أرخص تواريخ السفر من Google Flights (fli MCP)",
    flightDatesClickHint: "اضغط على أي عمود تاريخ لتحديث موعد رحلتك فوراً",
    openGoogleFlightsBtn: "Google Flights",
    lowerEmissionsTag: "انبعاثات أقل",
    layoverViaLabel: "عبر",
    airportSearchPlaceholder: "ابحث عن أي مطار أو مدينة (+3000 مطار)...",
    tripSummaryTitle: "ملخص رحلتك",
    priceBreakdownLabel: "تفصيل السعر",
    otaSavingsRow: "وفرت مقارنة بأعلى منصة حجز",
    quickRequestsLabel: "طلبات سريعة بنقرة واحدة",
    reqLateCheckIn: "تسجيل دخول متأخر",
    reqHighFloor: "طابق مرتفع",
    reqAirportTransfer: "استقبال من المطار",
    reqWindowSeat: "مقعد نافذة",
    reqHalalMeal: "وجبة حلال",
    copyRefBtn: "نسخ الرقم",
    copiedLabel: "تم النسخ!",
    printVoucherBtn: "طباعة القسيمة",
    chatConciergeWhatsappBtn: "إشعار الإدارة مفعّل",
  },
  zh: {
    brandName: "Alpha 旅行",
    brandSubtitle: "实时酒店房价、真实机票报价与专属礼宾预订",
    searchPlaceholder: "按酒店名称、航空公司或机场代码筛选实时结果...",
    allDestinations: "全部目的地",
    originLabel: "出发地",
    whereToLabel: "目的地",
    swapLocationsLabel: "交换出发地与目的地",
    searchBtn: "搜索",
    roundTripLabel: "往返",
    oneWayLabel: "单程",
    guestsIncrementLabel: "增加旅客",
    guestsDecrementLabel: "减少旅客",
    checkInSearchLabel: "入住日期",
    checkOutSearchLabel: "退房日期",
    refreshLiveBtn: "刷新实时价",
    liveFeedBadge: "实时 OTA 与航司报价",
    loadingLiveOffers: "正在获取实时酒店房价与机票报价...",
    noLiveOffers: "没有符合筛选条件的实时报价，请尝试调整日期或筛选。",
    liveErrorTitle: "暂时无法连接实时旅行数据源。",
    retryBtn: "重试",
    cabinEconomy: "经济舱",
    cabinPremiumEconomy: "超级经济舱",
    cabinBusiness: "商务舱",
    cabinFirst: "头等舱",
    tabStays: "酒店与民宿",
    tabFlights: "实时机票",
    tabPackages: "实时套餐",
    tabConcierge: "AI 行程管家",
    myBookings: "我的申请",
    perNight: "/ 晚",
    perPassenger: "/ 乘客",
    perPackage: "/ 套餐",
    nonStop: "直飞",
    stopsLabel: "次中转",
    superhost: "高分精选",
    instantBook: "实时价",
    reserveBtn: "申请预订",
    bookFlightBtn: "预订机票",
    bookPackageBtn: "预订套餐",
    guestsLabel: "位旅客",
    bedroomsLabel: "间卧室",
    baggageLabel: "行李额",
    nightsLabel: "晚",
    reviewsLabel: "条评价",
    liveRatesCompareLabel: "实时平台比价",
    emailBadge: "预订礼宾邮箱 · travel@axiomid.app",
    conciergeTitle: "Alpha 旅行零成本 AI 规划师",
    conciergeSubtitle: "基于上方加载的实时酒店与航班为您定制行程。",
    conciergePlaceholder: "例如：结合最低价实时航班与高分酒店规划 4 天行程...",
    conciergeAskBtn: "生成专属行程",
    connectAiBtn: "一键连接免费 AI",
    drawerTitle: "提交 Alpha 旅行预订申请",
    guestNameLabel: "旅客全名",
    guestEmailLabel: "确认电子邮箱",
    whatsappLabel: "WhatsApp 号码（含国家区号）",
    whatsappHint: "我们将通过 WhatsApp 联系您确认实时房态/票价并完成支付。",
    checkInLabel: "入住 / 出发日期",
    checkOutLabel: "退房日期",
    guestsCountLabel: "旅客人数",
    notesLabel: "特殊要求（房型、靠窗座位、行李等）",
    paymentMethodLabel: "首选支付方式",
    payZelle: "Zelle 转账",
    payZelleDesc: "礼宾在 WhatsApp 确认实时余位后通过 Zelle 转账",
    payCreditCard: "信用卡（安全支付链接）",
    payCreditCardDesc: "我们将通过 WhatsApp / 邮件发送 PCI 安全支付链接",
    zelleSenderLabel: "Zelle 付款人姓名 / 邮箱（可选）",
    zelleSenderPlaceholder: "例如：Zhang Wei 或 name@email.com",
    cardBrandLabel: "卡组织",
    cardholderNameLabel: "持卡人姓名（可选）",
    cardLast4Label: "仅卡号后 4 位（可选）",
    pciSecurityNotice:
      "为保障资金安全（PCI-DSS），请勿在此输入完整卡号或 CVV。我们将通过 WhatsApp 发送加密支付链接或 Zelle 收款信息。",
    confirmBookingBtn: "提交预订申请并通知管理员",
    submittingBtn: "正在提交并发送邮件通知...",
    bookingConfirmedTitle: "预订申请已收到！",
    bookingRefLabel: "预订编号",
    emailAlertSentLabel: "邮件通知已成功投递至管理员邮箱",
    emailAlertQueuedLabel: "申请已保存，邮件通知待处理",
    closeBtn: "完成",
    noBookingsYet: "当前浏览器会话暂无预订申请。",
    ownerContactNotice: "我们的团队将通过 WhatsApp 与您确认最终价格并协助付款。",
    sortLabel: "排序",
    sortRecommended: "综合推荐",
    sortPriceLow: "价格：从低到高",
    sortTopRated: "评分最高",
    sortClosest: "距市中心最近",
    filterTopRated: "4.5+ 旅客首选",
    filterBreakfast: "含早餐",
    filterDirectOnly: "仅直飞",
    filterSavedOnly: "已收藏",
    showTotalToggle: "显示总价",
    totalForNights: "总计",
    viewSplitMap: "地图分屏",
    viewGridOnly: "网格",
    themeLight: "浅色",
    themeDark: "深色",
    guestFavorite: "旅客最爱",
    savePercentBadge: "省",
    kmFromCenter: "公里距中心",
    scoreExceptional: "极佳",
    scoreSuperb: "超棒",
    scoreVeryGood: "非常好",
    scorePleasant: "良好",
    viewDealBtn: "查看详情与比价",
    openMapsBtn: "谷歌地图",
    allOtaRatesTitle: "全部实时 OTA 平台比价",
    priceCalendarTitle: "低价日期日历（实时热力图）",
    cheapDaysLabel: "低价",
    averageDaysLabel: "常规",
    peakDaysLabel: "高峰",
    clickDateHint: "点击任意日期更新入住时间",
    bestDealTag: "最低价",
    reserveThisRateBtn: "预订最低价",
    moreOtasLabel: "家平台",
    mapTitle: "实时价格地图",
    outboundLegLabel: "去程",
    returnLegLabel: "返程",
    cheapestTag: "最便宜",
    bestDirectTag: "最佳直飞",
    totalForTravelers: "总计",
    selectFlightBtn: "选择航班",
    flightDatesCalendarTitle: "Google Flights 最低价日期日历 (fli MCP)",
    flightDatesClickHint: "点击任意日期柱即时更新出发日期",
    openGoogleFlightsBtn: "Google Flights",
    lowerEmissionsTag: "低碳排",
    layoverViaLabel: "经停",
    airportSearchPlaceholder: "输入任意机场或城市（3000+ IATA）...",
    tripSummaryTitle: "行程摘要",
    priceBreakdownLabel: "价格明细",
    otaSavingsRow: "较最高平台节省",
    quickRequestsLabel: "快捷偏好（一键添加）",
    reqLateCheckIn: "延迟入住",
    reqHighFloor: "高层房间",
    reqAirportTransfer: "接机服务",
    reqWindowSeat: "靠窗座位",
    reqHalalMeal: "清真餐食",
    copyRefBtn: "复制编号",
    copiedLabel: "已复制！",
    printVoucherBtn: "打印凭证",
    chatConciergeWhatsappBtn: "礼宾通知已启用",
  },
  hi: {
    brandName: "अल्फ़ा ट्रैवल",
    brandSubtitle: "लाइव होटल दरें, रियल-टाइम फ़्लाइट टिकट और व्यक्तिगत कंसियर्ज",
    searchPlaceholder: "होटल नाम, एयरलाइन या एयरपोर्ट कोड से लाइव परिणाम फ़िल्टर करें...",
    allDestinations: "सभी गंतव्य",
    originLabel: "कहाँ से",
    whereToLabel: "कहाँ जाना है?",
    swapLocationsLabel: "प्रस्थान और गंतव्य बदलें",
    searchBtn: "खोजें",
    roundTripLabel: "राउंड-ट्रिप",
    oneWayLabel: "वन-वे",
    guestsIncrementLabel: "यात्री जोड़ें",
    guestsDecrementLabel: "यात्री घटाएँ",
    checkInSearchLabel: "चेक-इन",
    checkOutSearchLabel: "चेक-आउट",
    refreshLiveBtn: "लाइव रीफ़्रेश",
    liveFeedBadge: "लाइव OTA और GDS दरें",
    loadingLiveOffers: "लाइव होटल और फ़्लाइट दरें लोड हो रही हैं...",
    noLiveOffers: "फ़िल्टर से मेल खाने वाला कोई लाइव ऑफ़र नहीं मिला। तारीखें या फ़िल्टर बदलें।",
    liveErrorTitle: "लाइव ट्रैवल फ़ीड अस्थायी रूप से अनुपलब्ध है।",
    retryBtn: "पुनः प्रयास करें",
    cabinEconomy: "इकोनॉमी",
    cabinPremiumEconomy: "प्रीमियम इको",
    cabinBusiness: "बिज़नेस",
    cabinFirst: "फ़र्स्ट",
    tabStays: "होटल और स्टे",
    tabFlights: "फ़्लाइट टिकट",
    tabPackages: "लाइव पैकेज",
    tabConcierge: "AI कंसियर्ज",
    myBookings: "मेरे अनुरोध",
    perNight: "/ रात",
    perPassenger: "/ यात्री",
    perPackage: "/ पैकेज",
    nonStop: "नॉन-स्टॉप",
    stopsLabel: "स्टॉप",
    superhost: "शीर्ष रेटेड",
    instantBook: "लाइव दर",
    reserveBtn: "बुक करें",
    bookFlightBtn: "टिकट बुक करें",
    bookPackageBtn: "पैकेज बुक करें",
    guestsLabel: "मेहमान",
    bedroomsLabel: "बेडरूम",
    baggageLabel: "बैगेज",
    nightsLabel: "रातें",
    reviewsLabel: "समीक्षाएँ",
    liveRatesCompareLabel: "लाइव OTA तुलना",
    emailBadge: "कंसियर्ज ईमेल · travel@axiomid.app",
    conciergeTitle: "अल्फ़ा ट्रैवल AI आर्किटेक्ट ($0 BYOK)",
    conciergeSubtitle: "ऊपर लोड किए गए लाइव होटल और फ़्लाइट्स के साथ आपकी यात्रा योजना बनाता है।",
    conciergePlaceholder: "उदाहरण: सबसे सस्ती लाइव फ़्लाइट और शीर्ष होटल के साथ 4 दिन का प्लान बनाएं...",
    conciergeAskBtn: "यात्रा योजना बनाएं",
    connectAiBtn: "मुफ़्त AI कनेक्ट करें",
    drawerTitle: "अल्फ़ा ट्रैवल बुकिंग अनुरोध",
    guestNameLabel: "यात्री का पूरा नाम",
    guestEmailLabel: "पुष्टि ईमेल पता",
    whatsappLabel: "WhatsApp नंबर (कंट्री कोड सहित)",
    whatsappHint: "उपलब्धता की पुष्टि और भुगतान पूरा करने के लिए कंसियर्ज WhatsApp पर संपर्क करेगा।",
    checkInLabel: "चेक-इन / प्रस्थान तिथि",
    checkOutLabel: "चेक-आउट तिथि",
    guestsCountLabel: "यात्री",
    notesLabel: "विशेष अनुरोध (कमरे का प्रकार, सीट पसंद, बैगेज)",
    paymentMethodLabel: "पसंदीदा भुगतान विधि",
    payZelle: "Zelle मनी ट्रांसफ़र",
    payZelleDesc: "WhatsApp पर पुष्टि के बाद सीधे Zelle ट्रांसफ़र भेजें",
    payCreditCard: "क्रेडिट कार्ड (सुरक्षित भुगतान लिंक)",
    payCreditCardDesc: "हम WhatsApp / ईमेल द्वारा सुरक्षित PCI भुगतान लिंक भेजते हैं",
    zelleSenderLabel: "Zelle प्रेषक नाम / ईमेल (वैकल्पिक)",
    zelleSenderPlaceholder: "उदाहरण: Rahul Sharma या name@email.com",
    cardBrandLabel: "कार्ड नेटवर्क",
    cardholderNameLabel: "कार्डधारक नाम (वैकल्पिक)",
    cardLast4Label: "केवल अंतिम 4 अंक (वैकल्पिक)",
    pciSecurityNotice:
      "आपकी सुरक्षा (PCI-DSS) के लिए, यहाँ कभी भी पूरा कार्ड नंबर या CVV दर्ज न करें। हमारा कंसियर्ज WhatsApp पर सुरक्षित भुगतान लिंक या Zelle विवरण भेजेगा।",
    confirmBookingBtn: "बुकिंग अनुरोध सबमिट करें",
    submittingBtn: "अल्फ़ा ट्रैवल कंसियर्ज को भेजा जा रहा है...",
    bookingConfirmedTitle: "बुकिंग अनुरोध प्राप्त हुआ!",
    bookingRefLabel: "बुकिंग संदर्भ संख्या",
    emailAlertSentLabel: "कंसियर्ज ईमेल अलर्ट सफलतापूर्वक भेजा गया",
    emailAlertQueuedLabel: "अनुरोध सहेजा गया — ईमेल डिलीवरी लंबित",
    closeBtn: "पूर्ण",
    noBookingsYet: "इस ब्राउज़र सत्र में अभी तक कोई बुकिंग अनुरोध नहीं है।",
    ownerContactNotice: "हमारी टीम लाइव उपलब्धता की पुष्टि और भुगतान के लिए WhatsApp पर संपर्क करेगी।",
    sortLabel: "क्रमबद्ध करें",
    sortRecommended: "सर्वोत्तम मूल्य",
    sortPriceLow: "कीमत: कम से अधिक",
    sortTopRated: "शीर्ष रेटेड",
    sortClosest: "केंद्र के सबसे करीब",
    filterTopRated: "4.5+ गेस्ट फ़ेवरिट",
    filterBreakfast: "नाश्ता शामिल",
    filterDirectOnly: "केवल नॉन-स्टॉप",
    filterSavedOnly: "सहेजे गए",
    showTotalToggle: "कुल कीमत दिखाएँ",
    totalForNights: "कुल",
    viewSplitMap: "मैप व्यू",
    viewGridOnly: "ग्रिड",
    themeLight: "लाइट",
    themeDark: "डार्क",
    guestFavorite: "गेस्ट फ़ेवरिट",
    savePercentBadge: "बचाएँ",
    kmFromCenter: "किमी केंद्र से",
    scoreExceptional: "असाधारण",
    scoreSuperb: "शानदार",
    scoreVeryGood: "बहुत अच्छा",
    scorePleasant: "अच्छा",
    viewDealBtn: "डील और तुलना देखें",
    openMapsBtn: "Google Maps",
    allOtaRatesTitle: "सभी लाइव OTA दरों की तुलना",
    priceCalendarTitle: "सबसे सस्ती तारीखों का कैलेंडर (लाइव)",
    cheapDaysLabel: "सस्ता",
    averageDaysLabel: "औसत",
    peakDaysLabel: "महँगा",
    clickDateHint: "चेक-इन अपडेट करने के लिए किसी भी तारीख पर क्लिक करें",
    bestDealTag: "सर्वोत्तम दर",
    reserveThisRateBtn: "सर्वोत्तम दर बुक करें",
    moreOtasLabel: "OTAs",
    mapTitle: "लाइव मूल्य मानचित्र",
    outboundLegLabel: "जाने वाली",
    returnLegLabel: "वापसी",
    cheapestTag: "सबसे सस्ती",
    bestDirectTag: "सर्वोत्तम सीधी",
    totalForTravelers: "कुल",
    selectFlightBtn: "फ़्लाइट चुनें",
    flightDatesCalendarTitle: "Google Flights सबसे सस्ती तारीखें (fli MCP)",
    flightDatesClickHint: "प्रस्थान तिथि बदलने के लिए किसी भी तारीख पर टैप करें",
    openGoogleFlightsBtn: "Google Flights",
    lowerEmissionsTag: "कम CO₂",
    layoverViaLabel: "वाया",
    airportSearchPlaceholder: "कोई भी एयरपोर्ट या शहर (3,000+ IATA)...",
    tripSummaryTitle: "आपकी यात्रा का सारांश",
    priceBreakdownLabel: "कीमत विवरण",
    otaSavingsRow: "उच्चतम दर से बचत",
    quickRequestsLabel: "त्वरित अनुरोध (1-टैप)",
    reqLateCheckIn: "लेट चेक-इन",
    reqHighFloor: "ऊँची मंज़िल",
    reqAirportTransfer: "एयरपोर्ट पिकअप",
    reqWindowSeat: "विंडो सीट",
    reqHalalMeal: "हलाल भोजन",
    copyRefBtn: "रेफ़ कॉपी करें",
    copiedLabel: "कॉपी हो गया!",
    printVoucherBtn: "वाउचर प्रिंट करें",
    chatConciergeWhatsappBtn: "कंसियर्ज अलर्ट सक्रिय",
  },
};
