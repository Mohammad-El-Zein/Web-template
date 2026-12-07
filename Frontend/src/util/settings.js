// Standardwerte, falls /api/settings nicht erreichbar ist
export const SUPPORTED_LANGUAGES = ["de", "en", "ar"];
export const WEEKDAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

export const DEFAULT_PRIMARY = "#0a0a0a";
export const DEFAULT_ACCENT = "#d4a440";

export const DEFAULT_SETTINGS = {
  restaurantName: "Restaurant",
  slogan: {
    de: "Bestell dein Lieblingsessen direkt bei uns.",
    en: "Order your favorite meals directly from us.",
    ar: "اطلب وجباتك المفضلة مباشرة منا.",
  },
  logoUrl: "",
  faviconUrl: "",
  primaryColor: DEFAULT_PRIMARY,
  accentColor: DEFAULT_ACCENT,
  ordering: {
    deliveryFee: 3,
    minOrderAmount: 0,
    pickupEnabled: true,
    deliveryEnabled: true,
    ordersOnlyDuringOpeningHours: false,
    preorderEnabled: true,
    preorderDaysAhead: 2,
    preparationMinutes: 30,
    cashEnabled: true,
    cardEnabled: true,
  },
  reservations: {
    enabled: true,
    slotMinutes: 30,
    maxGuests: 10,
    maxDaysAhead: 30,
    maxGuestsPerSlot: 30,
    minLeadMinutes: 60,
    lastSlotBeforeCloseMinutes: 60,
  },
  googleReviews: { enabled: false, placeId: "" },
  openingHours: {
    timeZone: "Europe/Berlin",
    days: Object.fromEntries(WEEKDAYS.map((day) => [day, [{ open: "11:00", close: "22:00" }]])),
  },
  enabledLanguages: [...SUPPORTED_LANGUAGES],
  defaultLanguage: "de",
};

const number = (value, fallback) => (Number.isFinite(Number(value)) && value !== null && value !== "" ? Number(value) : fallback);

// Fehlende oder kaputte Felder mit Standardwerten auffüllen, damit die Seite nie bricht
export const normalizeSettings = (data) => {
  const s = data && typeof data === "object" ? data : {};
  const d = DEFAULT_SETTINGS;
  const ordering = s.ordering || {};
  const reservations = s.reservations || {};
  const dr = d.reservations;
  const enabled = (Array.isArray(s.enabledLanguages) ? s.enabledLanguages : []).filter((l) => SUPPORTED_LANGUAGES.includes(l));
  const languages = enabled.length ? enabled : d.enabledLanguages;
  const days = s.openingHours?.days;
  return {
    ...s,
    restaurantName: s.restaurantName || d.restaurantName,
    slogan: s.slogan && typeof s.slogan === "object" ? s.slogan : d.slogan,
    logoUrl: s.logoUrl || "",
    faviconUrl: s.faviconUrl || "",
    primaryColor: s.primaryColor || d.primaryColor,
    accentColor: s.accentColor || d.accentColor,
    ordering: {
      deliveryFee: number(ordering.deliveryFee, d.ordering.deliveryFee),
      minOrderAmount: number(ordering.minOrderAmount, d.ordering.minOrderAmount),
      pickupEnabled: ordering.pickupEnabled ?? d.ordering.pickupEnabled,
      deliveryEnabled: ordering.deliveryEnabled ?? d.ordering.deliveryEnabled,
      ordersOnlyDuringOpeningHours: ordering.ordersOnlyDuringOpeningHours ?? d.ordering.ordersOnlyDuringOpeningHours,
      preorderEnabled: ordering.preorderEnabled ?? d.ordering.preorderEnabled,
      preorderDaysAhead: number(ordering.preorderDaysAhead, d.ordering.preorderDaysAhead),
      preparationMinutes: number(ordering.preparationMinutes, d.ordering.preparationMinutes),
      cashEnabled: ordering.cashEnabled ?? d.ordering.cashEnabled,
      cardEnabled: ordering.cardEnabled ?? d.ordering.cardEnabled,
    },
    reservations: {
      enabled: reservations.enabled ?? dr.enabled,
      slotMinutes: number(reservations.slotMinutes, dr.slotMinutes),
      maxGuests: number(reservations.maxGuests, dr.maxGuests),
      maxDaysAhead: number(reservations.maxDaysAhead, dr.maxDaysAhead),
      maxGuestsPerSlot: number(reservations.maxGuestsPerSlot, dr.maxGuestsPerSlot),
      minLeadMinutes: number(reservations.minLeadMinutes, dr.minLeadMinutes),
      lastSlotBeforeCloseMinutes: number(reservations.lastSlotBeforeCloseMinutes, dr.lastSlotBeforeCloseMinutes),
    },
    googleReviews: {
      enabled: Boolean(s.googleReviews?.enabled),
      placeId: s.googleReviews?.placeId || "",
    },
    openingHours: {
      timeZone: s.openingHours?.timeZone || d.openingHours.timeZone,
      days: days && typeof days === "object"
        ? Object.fromEntries(WEEKDAYS.map((day) => [day, Array.isArray(days[day]) ? days[day] : []]))
        : d.openingHours.days,
    },
    enabledLanguages: languages,
    defaultLanguage: languages.includes(s.defaultLanguage) ? s.defaultLanguage : languages[0],
  };
};

// Bilder für "Über uns": Liste aboutImages, sonst das einzelne aboutImageUrl, sonst keine
export const aboutImagesOf = (settings) => {
  const list = (Array.isArray(settings?.aboutImages) ? settings.aboutImages : [])
    .filter((url) => typeof url === "string" && url.trim());
  if (list.length) return list;
  return settings?.aboutImageUrl ? [settings.aboutImageUrl] : [];
};

// Text in der gewählten Sprache (sonst Englisch, sonst Deutsch)
export const localized = (texts, lang) => {
  if (!texts) return "";
  if (typeof texts === "string") return texts;
  return texts[lang] || texts.en || texts.de || "";
};
