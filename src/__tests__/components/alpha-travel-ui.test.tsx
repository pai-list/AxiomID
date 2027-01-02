/**
 * Component tests for Alpha Travel Airbnb + Booking.com UI/UX
 */

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const mockSetLanguage = jest.fn();
let currentLanguage: "en" | "ar" = "en";

jest.mock("@/app/context/language-context", () => ({
  useLanguage: () => ({
    language: currentLanguage,
    setLanguage: mockSetLanguage,
  }),
}));

jest.mock("@/hooks/useAuraEmbedMode", () => ({
  useAuraEmbedMode: () => ({ isEmbedded: false }),
}));

jest.mock("@/components/os/ConnectUserAIModal", () => ({
  ConnectUserAIModal: () => null,
}));

jest.mock("@/lib/ai/user-ai-store", () => ({
  AURA_USER_AI_CHANGE_EVENT: "aura-user-ai-change",
  getUserAIConfig: () => null,
  sendUserAIChat: jest.fn(),
}));

import { StayXAgencyApp } from "@/components/stayx/StayXAgencyApp";
import { InteractivePriceMap } from "@/components/stayx/InteractivePriceMap";
import { STAYX_I18N, type StayListing } from "@/components/stayx/stayx-catalog";

const MOCK_LIVE_RESPONSE = {
  rates: {
    usd: 1,
    kwd: 0.31,
    piUsd: 0.06,
    piPerUsd: 16.67,
    updatedAt: "2027-01-01T12:00:00.000Z",
  },
  stays: [
    {
      id: "xotelo-g295424-d10263885",
      hotelKey: "g295424-d10263885",
      kind: "stay",
      cityCode: "DXB",
      country: { en: "UAE", ar: "الإمارات", zh: "阿联酋", hi: "यूएई" },
      city: { en: "Dubai", ar: "دبي", zh: "迪拜", hi: "दुबई" },
      title: {
        en: "FIVE Palm Jumeirah Hotel",
        ar: "FIVE Palm Jumeirah Hotel",
        zh: "FIVE Palm Jumeirah Hotel",
        hi: "FIVE Palm Jumeirah Hotel",
      },
      propertyType: { en: "Hotel", ar: "Hotel", zh: "Hotel", hi: "Hotel" },
      rating: 4.8,
      reviews: 14144,
      maxGuests: 2,
      bedrooms: 1,
      pricePerNightUsd: 150,
      bestOta: "Algotels",
      highestOtaRateUsd: 250,
      savingsUsd: 100,
      savingsPercent: 40,
      otaQuotes: [
        { provider: "Algotels", rateUsd: 150 },
        { provider: "Booking.com", rateUsd: 250 },
      ],
      geo: { lat: 25.1044, lng: 55.1484 },
      distanceKm: 16.4,
      amenities: ["Breakfast included", "Algotels"],
      accentGradient: "from-sky-500/30 to-amber-500/20",
    },
  ],
  flights: [
    {
      id: "gflights-KWI-DXB-EK-858",
      kind: "flight",
      originCode: "KWI",
      originCity: { en: "Kuwait City", ar: "الكويت", zh: "科威特城", hi: "कुवैत सिटी" },
      destCode: "DXB",
      destCity: { en: "Dubai", ar: "دبي", zh: "迪拜", hi: "दुबई" },
      airline: "Emirates",
      airlineCode: "EK",
      flightNumber: "EK 858",
      returnFlightNumber: "EK 857",
      departTime: "07:50",
      arriveTime: "10:35",
      departureDate: "2027-01-08",
      returnDate: "2027-01-11",
      returnDepartTime: "05:55",
      returnArriveTime: "06:50",
      returnDuration: "1h 55m",
      returnStops: 0,
      duration: "1h 45m",
      stops: 0,
      cabin: "economy",
      baggageKg: 23,
      priceUsd: 169,
      seller: "Google Flights (fli MCP)",
      liveProvider: "google_flights_fli",
      aircraft: "Boeing 777",
      legroom: "32 in",
      emissionsTag: "lower",
      emissionsDeltaPct: -14,
      bookUrl: "https://www.google.com/travel/flights/booking?tfs=CBwQAhpA",
      oneWay: false,
      badge: "cheapest",
      accentGradient: "from-sky-500/30 to-amber-500/20",
    },
  ],
  packages: [],
  meta: {
    fetchedAt: "2027-01-01T12:00:00.000Z",
    checkIn: "2027-01-08",
    checkOut: "2027-01-11",
    nights: 3,
    origin: "KWI",
    city: "DXB",
    adults: 2,
    cabin: "economy",
    oneWay: false,
  },
};

describe("Alpha Travel Airbnb + Booking.com UI/UX", () => {
  beforeEach(() => {
    currentLanguage = "en";
    window.localStorage.clear();
    jest.spyOn(global, "fetch").mockImplementation(async (input) => {
      const parsed = new URL(String(input), "https://axiomid.app");
      if (parsed.pathname === "/api/alpha-travel/live") {
        return new Response(JSON.stringify(MOCK_LIVE_RESPONSE), { status: 200 });
      }
      if (parsed.pathname === "/api/alpha-travel/heatmap") {
        return new Response(
          JSON.stringify({
            hotelKey: "g295424-d10263885",
            checkOut: "2027-01-11",
            cheapDays: ["2027-01-10"],
            averageDays: ["2027-01-12"],
            highDays: ["2027-01-14"],
          }),
          { status: 200 },
        );
      }
      if (parsed.pathname === "/api/alpha-travel/bookings") {
        return new Response(JSON.stringify({ bookings: [] }), { status: 200 });
      }
      if (parsed.pathname === "/api/alpha-travel/flight-dates") {
        return new Response(
          JSON.stringify({
            origin: "KWI",
            destination: "DXB",
            cheapestDate: "2027-01-09",
            cheapestPriceUsd: 145,
            source: "Google Flights (fli MCP)",
            dates: [
              {
                date: "2027-01-08",
                return_date: "2027-01-11",
                price: 338,
                per_passenger_price: 169,
                currency: "USD",
                tier: "average",
              },
              {
                date: "2027-01-09",
                return_date: "2027-01-12",
                price: 290,
                per_passenger_price: 145,
                currency: "USD",
                tier: "cheap",
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (parsed.pathname === "/api/alpha-travel/airports") {
        return new Response(
          JSON.stringify({
            success: true,
            airports: [
              {
                code: "AMM",
                name: "Queen Alia International Airport",
                city: { en: "Amman", ar: "Amman", zh: "Amman", hi: "Amman" },
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response("Not found", { status: 404 });
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("renders hotel cards, split price map pins, theme toggle, total price switch, and wishlist", async () => {
    render(<StayXAgencyApp />);

    await waitFor(() => {
      expect(screen.getByTestId("alpha-travel-card-xotelo-g295424-d10263885")).toBeInTheDocument();
    });

    // Split Price Map pin visible by default
    expect(screen.getByTestId("alpha-travel-price-map")).toBeInTheDocument();
    expect(screen.getByTestId("map-pin-xotelo-g295424-d10263885")).toHaveTextContent("$150");

    // Total price toggle updates pin price (3 nights * $150 = $450)
    fireEvent.click(screen.getByTestId("alpha-travel-total-toggle"));
    expect(screen.getByTestId("map-pin-xotelo-g295424-d10263885")).toHaveTextContent("$450");

    // Wishlist heart toggle updates Saved count
    const heartBtn = screen.getByTestId("wishlist-btn-xotelo-g295424-d10263885");
    expect(heartBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(heartBtn);
    expect(heartBtn).toHaveAttribute("aria-pressed", "true");

    // Theme toggle switches dark -> light
    const root = screen.getByTestId("alpha-travel-root");
    expect(root).toHaveAttribute("data-theme", "dark");
    fireEvent.click(screen.getByTestId("alpha-travel-theme-toggle"));
    expect(root).toHaveAttribute("data-theme", "light");
  });

  it("opens hotel detail modal with OTA comparison & live price heatmap", async () => {
    render(<StayXAgencyApp />);

    await waitFor(() => {
      expect(screen.getByTestId("alpha-travel-card-xotelo-g295424-d10263885")).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole("button", { name: /view deal/i })[0]);

    await waitFor(() => {
      expect(screen.getByTestId("alpha-travel-stay-detail-modal")).toBeInTheDocument();
    });
    expect(screen.getByText(/Booking\.com/)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("01-10")).toBeInTheDocument();
    });
  });

  it("renders dual-leg flight cards and opens BookingDrawer with WhatsApp prefix chips", async () => {
    render(<StayXAgencyApp />);

    await waitFor(() => {
      expect(screen.getByTestId("alpha-travel-card-xotelo-g295424-d10263885")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("alpha-travel-tab-flights"));
    expect(screen.getByTestId("alpha-travel-flight-gflights-KWI-DXB-EK-858")).toBeInTheDocument();
    expect(screen.getByText("EK 858")).toBeInTheDocument();
    expect(screen.getByText("-14% CO₂")).toBeInTheDocument();
    expect(
      screen.getByTestId("alpha-travel-google-flights-link-gflights-KWI-DXB-EK-858"),
    ).toBeInTheDocument();
    expect(screen.getByText("05:55")).toBeInTheDocument();
    expect(screen.getByText("Cheapest")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId("alpha-travel-flight-dates-strip")).toBeInTheDocument();
    });
    expect(screen.getByTestId("flight-date-bar-2027-01-09")).toHaveTextContent("$145");
    expect(screen.getByTestId("alpha-travel-airport-lookup")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /select flight/i }));
    expect(screen.getByTestId("whatsapp-prefix-+965")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("whatsapp-prefix-+965"));
    expect(screen.getByPlaceholderText("+1 770 616 0211")).toHaveValue("+965");
  });

  it("renders Arabic RTL layout cleanly", async () => {
    currentLanguage = "ar";
    render(<StayXAgencyApp />);

    await waitFor(() => {
      expect(screen.getByTestId("alpha-travel-root")).toHaveAttribute("dir", "rtl");
    });
    expect(screen.getByText("ألفا ترافل")).toBeInTheDocument();
  });

  it("separates overlapping map pins that share identical GPS coordinates", () => {
    const baseStay = MOCK_LIVE_RESPONSE.stays[0] as StayListing;
    const sameGeo = { lat: 25.2048, lng: 55.2708 };
    const stays: StayListing[] = [
      { ...baseStay, id: "stay-pin-a", pricePerNightUsd: 257, geo: sameGeo },
      { ...baseStay, id: "stay-pin-b", pricePerNightUsd: 460, geo: sameGeo },
    ];

    render(
      <InteractivePriceMap
        stays={stays}
        selectedCity="DXB"
        currency="USD"
        rates={MOCK_LIVE_RESPONSE.rates}
        nights={3}
        showTotal={false}
        highlightedStayId={null}
        language="en"
        copy={STAYX_I18N.en}
        theme="light"
        onSelectPin={jest.fn()}
        onInspect={jest.fn()}
        onReserve={jest.fn()}
      />,
    );

    const pinA = screen.getByTestId("map-pin-stay-pin-a");
    const pinB = screen.getByTestId("map-pin-stay-pin-b");
    const dx = Math.abs(parseFloat(pinA.style.left) - parseFloat(pinB.style.left));
    const dy = Math.abs(parseFloat(pinA.style.top) - parseFloat(pinB.style.top));
    expect(dx > 0 || dy > 0).toBe(true);
    expect(dx >= 10 || dy >= 6).toBe(true);
  });

  it("maintains strict quad-lingual key parity across EN, AR, ZH, and HI in STAYX_I18N", () => {
    const enKeys = Object.keys(STAYX_I18N.en).sort();
    for (const locale of ["ar", "zh", "hi"] as const) {
      expect(Object.keys(STAYX_I18N[locale]).sort()).toEqual(enKeys);
      for (const val of Object.values(STAYX_I18N[locale])) {
        expect(typeof val).toBe("string");
        expect(val.trim().length).toBeGreaterThan(0);
      }
    }
  });
});
