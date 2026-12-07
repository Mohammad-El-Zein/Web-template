// Hilfsfunktionen für die Website-Einstellungen (ohne React)

export const LANGS = ['de', 'en', 'ar'];
export const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
export const PAGES = ['general', 'home', 'about', 'contact', 'ordering', 'reservations', 'pizza', 'legal'];

// Gleiche Grenzen wie im Backend (SiteSettingsServiceImpl)
export const LIMITS = { name: 100, short: 200, long: 5000, legal: 20000, url: 500, address: 300, phone: 50 };
export const MAX_FEATURES = 8;
export const MAX_SLOTS = 5;
export const MAX_SOCIAL_LINKS = 10;
export const MAX_ABOUT_IMAGES = 10;
export const MAX_TOPPINGS = 40;
export const MAX_TOPPINGS_PER_PIZZA = 15;
export const MAX_TOPPING_PRICE = 50;
export const TOPPING_NAME_LIMIT = 40;
// Ganzzahlige Felder mit erlaubtem Bereich [min, max], gleiche Grenzen wie im Backend
export const NUMBER_LIMITS = {
  'ordering.preorderDaysAhead': [0, 14],
  'ordering.preparationMinutes': [10, 180],
  'reservations.maxGuests': [1, 50],
  'reservations.maxDaysAhead': [1, 180],
  'reservations.maxGuestsPerSlot': [1, 500],
  'reservations.minLeadMinutes': [0, 1440],
  'reservations.lastSlotBeforeCloseMinutes': [0, 240],
};
// Erlaubte Länge eines Reservierungs-Zeitfensters in Minuten
export const SLOT_MINUTES = [15, 30, 60];
// Aussehen der Zutat auf der animierten Pizza
export const TOPPING_LOOKS = [
  'salami', 'ham', 'mushroom', 'olive', 'pepper', 'onion', 'corn', 'tomato', 'basil', 'chili',
  'pineapple', 'tuna', 'cheese', 'spinach', 'jalapeno', 'egg', 'shrimp', 'sucuk', 'chicken', 'broccoli',
];
// POST /api/admin/translate nimmt höchstens 2000 Zeichen
export const TRANSLATE_LIMIT = 2000;

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

// Stabile Schlüssel für Listen (Reihenfolge änderbar), werden nicht gespeichert
let keyCounter = 0;
export const newKey = () => `k${(keyCounter += 1)}`;

const texts = (value) => ({ de: value?.de || '', en: value?.en || '', ar: value?.ar || '' });

export const emptyFeature = () => ({ _key: newKey(), title: texts(), text: texts(), imageUrl: '' });
export const emptySocialLink = () => ({ _key: newKey(), name: '', url: '' });

// Kennung aus dem deutschen Namen, z. B. "Extra Käse" -> "extra-kaese"; eindeutig gegenüber taken
export const toppingId = (name, taken = []) => {
  const base = (name || '').toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 30).replace(/-+$/, '') || 'zutat';
  let id = base;
  for (let n = 2; taken.includes(id); n += 1) id = `${base.slice(0, 29 - String(n).length)}-${n}`;
  return id;
};

// Neue Zutat; _autoId = Kennung folgt dem deutschen Namen, bis gespeichert wurde
export const emptyTopping = (taken = [], name = texts(), price = 1, look = 'cheese') => ({
  _key: newKey(), _autoId: true, id: toppingId(name.de, taken), name: texts(name), price, look, imageUrl: '', active: true,
});

// Vorschlag für "Standard-Zutaten einfügen": [Name, Preis, Aussehen]
const DEFAULT_TOPPINGS = [
  [{ de: 'Salami', en: 'Salami', ar: 'سلامي' }, 1.5, 'salami'],
  [{ de: 'Schinken', en: 'Ham', ar: 'جامبون' }, 1.5, 'ham'],
  [{ de: 'Champignons', en: 'Mushrooms', ar: 'فطر' }, 1, 'mushroom'],
  [{ de: 'Oliven', en: 'Olives', ar: 'زيتون' }, 1, 'olive'],
  [{ de: 'Paprika', en: 'Bell peppers', ar: 'فلفل حلو' }, 1, 'pepper'],
  [{ de: 'Zwiebeln', en: 'Onions', ar: 'بصل' }, 1, 'onion'],
  [{ de: 'Mais', en: 'Sweetcorn', ar: 'ذرة' }, 1, 'corn'],
  [{ de: 'Tomaten', en: 'Tomatoes', ar: 'طماطم' }, 1, 'tomato'],
  [{ de: 'Peperoni', en: 'Hot peppers', ar: 'فلفل حار' }, 1, 'chili'],
  [{ de: 'Ananas', en: 'Pineapple', ar: 'أناناس' }, 1.5, 'pineapple'],
  [{ de: 'Thunfisch', en: 'Tuna', ar: 'تونة' }, 2, 'tuna'],
  [{ de: 'Extra Käse', en: 'Extra cheese', ar: 'جبنة إضافية' }, 1.5, 'cheese'],
];

export const defaultToppings = () => DEFAULT_TOPPINGS.reduce((list, [name, price, look]) => (
  [...list, emptyTopping(list.map((tp) => tp.id), name, price, look)]
), []);

// Antwort vom Backend in eine vollständige, bearbeitbare Form bringen
export const normalize = (s = {}) => {
  const contact = s.contact || {};
  const hours = s.openingHours || {};
  const ordering = s.ordering || {};
  // Fehlt in älteren Daten
  const pizza = s.pizzaBuilder || {};
  const reservations = s.reservations || {};
  const googleReviews = s.googleReviews || {};
  const enabled = (s.enabledLanguages || []).filter((l) => LANGS.includes(l));
  return {
    restaurantName: s.restaurantName || '',
    slogan: texts(s.slogan),
    logoUrl: s.logoUrl || '',
    faviconUrl: s.faviconUrl || '',
    primaryColor: s.primaryColor || '',
    accentColor: s.accentColor || '',
    heroTitle: texts(s.heroTitle),
    heroSubtitle: texts(s.heroSubtitle),
    heroImageUrl: s.heroImageUrl || '',
    features: (s.features || []).map((f) => ({
      _key: newKey(), title: texts(f?.title), text: texts(f?.text), imageUrl: f?.imageUrl || '',
    })),
    aboutTitle: texts(s.aboutTitle),
    aboutText: texts(s.aboutText),
    // Fotos als Liste mit stabilen Schlüsseln; ältere Daten haben nur aboutImageUrl
    aboutImages: (s.aboutImages?.length ? s.aboutImages : [s.aboutImageUrl].filter(Boolean))
      .map((url) => ({ _key: newKey(), url })),
    contact: {
      address: contact.address || '',
      phone: contact.phone || '',
      email: contact.email || '',
      whatsapp: contact.whatsapp || '',
      googleMapsUrl: contact.googleMapsUrl || '',
      // Map -> Liste, damit der Name beim Tippen geändert werden kann
      socialLinks: Object.entries(contact.socialLinks || {}).map(([name, url]) => ({ _key: newKey(), name, url: url || '' })),
    },
    openingHours: {
      timeZone: hours.timeZone || 'Europe/Berlin',
      days: Object.fromEntries(DAYS.map((day) => [
        day, (hours.days?.[day] || []).map((slot) => ({ open: slot?.open || '', close: slot?.close || '' })),
      ])),
    },
    ordering: {
      deliveryFee: ordering.deliveryFee ?? 0,
      minOrderAmount: ordering.minOrderAmount ?? 0,
      pickupEnabled: ordering.pickupEnabled ?? true,
      deliveryEnabled: ordering.deliveryEnabled ?? true,
      ordersOnlyDuringOpeningHours: ordering.ordersOnlyDuringOpeningHours ?? false,
      preorderEnabled: ordering.preorderEnabled ?? true,
      preorderDaysAhead: ordering.preorderDaysAhead ?? 2,
      preparationMinutes: ordering.preparationMinutes ?? 30,
      cashEnabled: ordering.cashEnabled ?? true,
      cardEnabled: ordering.cardEnabled ?? true,
    },
    reservations: {
      enabled: reservations.enabled ?? true,
      slotMinutes: reservations.slotMinutes ?? 30,
      maxGuests: reservations.maxGuests ?? 10,
      maxDaysAhead: reservations.maxDaysAhead ?? 30,
      maxGuestsPerSlot: reservations.maxGuestsPerSlot ?? 30,
      minLeadMinutes: reservations.minLeadMinutes ?? 60,
      lastSlotBeforeCloseMinutes: reservations.lastSlotBeforeCloseMinutes ?? 60,
    },
    googleReviews: {
      enabled: googleReviews.enabled ?? false,
      placeId: googleReviews.placeId || '',
    },
    pizzaBuilder: {
      enabled: pizza.enabled ?? false,
      baseFoodId: pizza.baseFoodId || '',
      maxToppings: pizza.maxToppings ?? 8,
      // Gespeicherte Kennungen bleiben fest
      toppings: (pizza.toppings || []).map((tp) => ({
        _key: newKey(), _autoId: false, id: tp?.id || '', name: texts(tp?.name), price: tp?.price ?? 0,
        look: tp?.look || 'cheese', imageUrl: tp?.imageUrl || '', active: tp?.active ?? true,
      })),
    },
    enabledLanguages: enabled.length ? enabled : [...LANGS],
    defaultLanguage: s.defaultLanguage || 'de',
    imprint: texts(s.imprint),
    privacyPolicy: texts(s.privacyPolicy),
    footerText: texts(s.footerText),
  };
};

const toAmount = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

// Bearbeitete Form -> JSON für PUT /api/admin/settings
export const toPayload = (d) => ({
  ...d,
  // _key nur für die Bearbeitung, nicht speichern
  features: d.features.map((f) => ({ title: f.title, text: f.text, imageUrl: f.imageUrl })),
  // Noch nicht hochgeladene Fotos (url leer) fehlen hier; aboutImageUrl = erstes Foto für ältere Clients
  aboutImages: d.aboutImages.map((photo) => photo.url).filter(Boolean),
  aboutImageUrl: d.aboutImages.find((photo) => photo.url)?.url || '',
  contact: {
    ...d.contact,
    socialLinks: Object.fromEntries(d.contact.socialLinks
      .filter((link) => link.name.trim() || link.url.trim())
      .map((link) => [link.name.trim(), link.url.trim()])),
  },
  ordering: {
    ...d.ordering,
    deliveryFee: toAmount(d.ordering.deliveryFee),
    minOrderAmount: toAmount(d.ordering.minOrderAmount),
    preorderDaysAhead: toAmount(d.ordering.preorderDaysAhead),
    preparationMinutes: toAmount(d.ordering.preparationMinutes),
  },
  reservations: Object.fromEntries(Object.entries(d.reservations)
    .map(([key, value]) => [key, typeof value === 'boolean' ? value : toAmount(value)])),
  googleReviews: { ...d.googleReviews, placeId: d.googleReviews.placeId.trim() },
  pizzaBuilder: {
    ...d.pizzaBuilder,
    maxToppings: toAmount(d.pizzaBuilder.maxToppings),
    toppings: d.pizzaBuilder.toppings.map((tp) => ({
      id: tp.id, name: tp.name, price: toAmount(tp.price), look: tp.look, imageUrl: tp.imageUrl, active: tp.active,
    })),
  },
});

// Gespeicherte URL in den Entwurf schreiben; key = Feldname, "feature:<_key>", "about:<_key>" oder "topping:<_key>"
export const withImageUrl = (d, key, url) => {
  if (key.startsWith('topping:')) {
    const toppingKey = key.slice('topping:'.length);
    const toppings = d.pizzaBuilder.toppings.map((tp) => (tp._key === toppingKey ? { ...tp, imageUrl: url } : tp));
    return { ...d, pizzaBuilder: { ...d.pizzaBuilder, toppings } };
  }
  if (key.startsWith('feature:')) {
    const featureKey = key.slice('feature:'.length);
    return { ...d, features: d.features.map((f) => (f._key === featureKey ? { ...f, imageUrl: url } : f)) };
  }
  if (key.startsWith('about:')) {
    const photoKey = key.slice('about:'.length);
    return { ...d, aboutImages: d.aboutImages.map((p) => (p._key === photoKey ? { ...p, url } : p)) };
  }
  return { ...d, [key]: url };
};

// Wert über einen Pfad wie ['features', 2, 'title'] lesen
export const getIn = (object, path) => path.reduce((value, key) => value?.[key], object);

// Prüfung vor dem Speichern (das Backend prüft ebenfalls); liefert das erste ungültige Feld oder ''
export const invalidField = (d) => {
  const number = Object.keys(NUMBER_LIMITS).find((path) => {
    const value = getIn(d, path.split('.'));
    const [min, max] = NUMBER_LIMITS[path];
    const n = Number(value);
    return value === '' || !Number.isInteger(n) || n < min || n > max;
  });
  if (number) return number;
  // Mindestens eine Zahlungsart muss eingeschaltet bleiben
  if (!d.ordering.cashEnabled && !d.ordering.cardEnabled) return 'ordering.cashEnabled';
  return '';
};

// Fehlerfeld vom Backend (z. B. "features[2].title.en") -> Seite und Sprache
const PAGE_BY_FIELD = {
  restaurantName: 'general', slogan: 'general', logoUrl: 'general', faviconUrl: 'general',
  primaryColor: 'general', accentColor: 'general', enabledLanguages: 'general', defaultLanguage: 'general',
  heroTitle: 'home', heroSubtitle: 'home', heroImageUrl: 'home', features: 'home',
  aboutTitle: 'about', aboutText: 'about', aboutImageUrl: 'about', aboutImages: 'about',
  contact: 'contact', openingHours: 'contact', ordering: 'ordering', pizzaBuilder: 'pizza',
  reservations: 'reservations', googleReviews: 'contact',
  imprint: 'legal', privacyPolicy: 'legal', footerText: 'legal',
};

export const fieldLocation = (field = '') => {
  const root = field.split(/[.[]/)[0];
  const last = field.split('.').pop();
  return { page: PAGE_BY_FIELD[root] || 'general', lang: LANGS.includes(last) ? last : null };
};

// Übersetzten Fehlertext je nach Art des Feldes wählen (Backend schickt nur englische Meldungen)
export const settingsErrorText = (t, field = '', message = '') => {
  const max = message.match(/max (\d+)/);
  if (max && /too long/i.test(message)) return t('website.errors.tooLong', { max: max[1] });
  if (/Color$/.test(field)) return t('website.errors.color');
  if (/^openingHours\.days\.[A-Z]+\[\d+\]\.(open|close)$/.test(field)) return t('website.errors.time');
  if (/^openingHours\.days\.[A-Z]+\[\d+\]$/.test(field)) return t('website.errors.sameTime');
  if (/^openingHours\.days\.[A-Z]+$/.test(field)) return t('website.errors.tooManySlots', { max: MAX_SLOTS });
  if (field === 'openingHours.timeZone') return t('website.errors.timeZone');
  if (field === 'contact.email') return t('website.errors.email');
  if (NUMBER_LIMITS[field]) {
    const [min, max] = NUMBER_LIMITS[field];
    return t('website.errors.range', { min, max });
  }
  if (field === 'reservations.slotMinutes') return t('website.errors.slotMinutes');
  if (/^ordering\.(cashEnabled|cardEnabled|payment)/.test(field)) return t('website.errors.paymentMethods');
  if (field.startsWith('googleReviews.')) return t('website.errors.placeId');
  if (field.startsWith('ordering.')) return t('website.errors.amount');
  if (field === 'pizzaBuilder.baseFoodId') return t('website.errors.pizzaBaseFood');
  if (field === 'pizzaBuilder.maxToppings') return t('website.errors.pizzaMaxToppings', { max: MAX_TOPPINGS_PER_PIZZA });
  if (field === 'pizzaBuilder.toppings') return t('website.errors.tooManyToppings', { max: MAX_TOPPINGS });
  if (/^pizzaBuilder\.toppings\[\d+\]\.price$/.test(field)) return t('website.errors.toppingPrice', { max: MAX_TOPPING_PRICE });
  if (/^pizzaBuilder\.toppings\[\d+\]\.name/.test(field)) return t('website.errors.toppingName');
  if (/^pizzaBuilder\.toppings\[\d+\]\.look$/.test(field)) return t('website.errors.toppingLook');
  if (/^pizzaBuilder\.toppings\[\d+\]\.imageUrl$/.test(field)) return t('website.errors.url');
  if (/^pizzaBuilder\.toppings\[\d+\](\.id)?$/.test(field)) return t('website.errors.toppingId');
  if (field === 'contact.socialLinks') {
    return /name/i.test(message) ? t('website.errors.socialName') : t('website.errors.tooManySocial', { max: MAX_SOCIAL_LINKS });
  }
  if (field === 'aboutImages') return t('website.errors.tooManyPhotos', { max: MAX_ABOUT_IMAGES });
  if (/^aboutImages\[\d+\]$/.test(field)) return t('website.errors.url');
  if (/Url$/i.test(field) || field.startsWith('contact.socialLinks.')) return t('website.errors.url');
  if (field === 'restaurantName') return t('website.errors.nameRequired');
  if (field === 'enabledLanguages' || field === 'defaultLanguage') return t('website.errors.languages');
  if (field === 'features') return t('website.errors.tooManyFeatures', { max: MAX_FEATURES });
  return t('errors.SETTINGS_INVALID');
};
