package in.MoProjekt.foodweb.service;

import java.time.DayOfWeek;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import in.MoProjekt.foodweb.entity.SiteSettingsEntity;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.Contact;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.Feature;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.GoogleReviews;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.OpeningHours;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.Ordering;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.PizzaBuilder;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.Reservations;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.TimeSlot;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.Topping;

// Startinhalt (FlavorHaus-Demo), wird angelegt, wenn noch kein Dokument existiert.
// Texte stammen aus Frontend/public/locales/{de,en,ar}/translation.json.
public final class SiteSettingsDefaults {

    // Standardwerte für Felder, die in älteren Dokumenten fehlen (null)
    public static final boolean PREORDER_ENABLED = true;
    public static final int PREORDER_DAYS_AHEAD = 2;
    public static final int PREPARATION_MINUTES = 30;
    public static final boolean CASH_ENABLED = true;
    public static final boolean CARD_ENABLED = true;

    public static final boolean RESERVATIONS_ENABLED = true;
    public static final int SLOT_MINUTES = 30;
    public static final int MAX_GUESTS = 10;
    public static final int MAX_DAYS_AHEAD = 30;
    public static final int MAX_GUESTS_PER_SLOT = 30;
    public static final int MIN_LEAD_MINUTES = 60;
    public static final int LAST_SLOT_BEFORE_CLOSE_MINUTES = 60;

    private SiteSettingsDefaults() {
    }

    public static SiteSettingsEntity create(int year) {
        return SiteSettingsEntity.builder()
                .id(SiteSettingsEntity.SINGLETON_ID)
                .restaurantName("FlavorHaus")
                .slogan(texts(
                        "Bestell dein Lieblingsessen direkt bei uns.",
                        "Order your favorite meals directly from us.",
                        "اطلب وجباتك المفضلة مباشرة منا."))
                .logoUrl("")
                .faviconUrl("")
                .primaryColor("#9a401c")
                .accentColor("#f6ba20")
                .heroTitle(texts("FLAVOR HAUS", "FLAVOR HAUS", "FLAVOR HAUS"))
                .heroSubtitle(texts(
                        "Premium-Qualität, faire Preise und schnelle Lieferung garantiert",
                        "Premium quality, fair prices and fast delivery guaranteed",
                        "جودة عالية، أسعار عادلة وتوصيل سريع مضمون"))
                .heroImageUrl("")
                .features(new ArrayList<>(List.of(
                        feature("Frische Zutaten", "Wir verwenden nur die frischesten Zutaten für unsere Gerichte.",
                                "Fresh Ingredients", "We use only the freshest ingredients for our dishes.",
                                "مكونات طازجة", "نستخدم أطزج المكونات فقط في أطباقنا."),
                        feature("Schnelle Lieferung", "Erhalte deine Bestellung in max 25 Minuten.",
                                "Fast Delivery", "Receive your order in a maximum of 25 minutes.",
                                "توصيل سريع", "استلم طلبك خلال 25 دقيقة كحد أقصى."),
                        feature("Professioneller Service", "Schnell, freundlich und zuverlässig.",
                                "Professional Service", "Fast, friendly and reliable.",
                                "خدمة احترافية", "سريعة، ودودة وموثوقة."),
                        feature("Parkmöglichkeiten", "Praktische Parkplätze stehen dir jederzeit zur Verfügung.",
                                "Parking Options", "Convenient parking spaces are always available.",
                                "مواقف للسيارات", "تتوفر دائماً أماكن مريحة لركن السيارات."))))
                .aboutTitle(texts("Über uns", "About us", "من نحن"))
                .aboutText(texts(
                        "Frische Küche mit Zutaten aus der Region. Bei uns wird jedes Gericht frisch zubereitet.",
                        "Fresh cooking with local ingredients. Every dish is freshly prepared in our kitchen.",
                        "مطبخ طازج بمكونات من المنطقة. نحضّر كل طبق عندنا طازجاً."))
                .aboutImageUrl("")
                .aboutImages(new ArrayList<>())
                .contact(Contact.builder()
                        .address("").phone("").email("").whatsapp("").googleMapsUrl("")
                        .socialLinks(new LinkedHashMap<>())
                        .build())
                .openingHours(OpeningHours.builder()
                        .timeZone("Europe/Berlin")
                        .days(everyDay("11:00", "22:00"))
                        .build())
                .ordering(Ordering.builder()
                        .deliveryFee(3.0)
                        .minOrderAmount(0.0)
                        .pickupEnabled(true)
                        .deliveryEnabled(true)
                        // Demo nimmt rund um die Uhr Bestellungen an
                        .ordersOnlyDuringOpeningHours(false)
                        .preorderEnabled(PREORDER_ENABLED)
                        .preorderDaysAhead(PREORDER_DAYS_AHEAD)
                        .preparationMinutes(PREPARATION_MINUTES)
                        .cashEnabled(CASH_ENABLED)
                        .cardEnabled(CARD_ENABLED)
                        .build())
                .reservations(reservations())
                .googleReviews(googleReviews())
                .enabledLanguages(new ArrayList<>(List.of("de", "en", "ar")))
                .defaultLanguage("de")
                .pizzaBuilder(pizzaBuilder())
                .imprint(texts("", "", ""))
                .privacyPolicy(texts("", "", ""))
                .footerText(texts(
                        "© " + year + " FlavorHaus. Alle Rechte vorbehalten.",
                        "© " + year + " FlavorHaus. All rights reserved.",
                        "© " + year + " FlavorHaus. جميع الحقوق محفوظة."))
                .build();
    }

    private static Map<String, String> texts(String de, String en, String ar) {
        Map<String, String> texts = new LinkedHashMap<>();
        texts.put("de", de);
        texts.put("en", en);
        texts.put("ar", ar);
        return texts;
    }

    // Pizza-Baukasten ist anfangs deaktiviert, die Grundpizza wählt der Admin
    public static PizzaBuilder pizzaBuilder() {
        return PizzaBuilder.builder()
                .enabled(false)
                .baseFoodId("")
                .maxToppings(8)
                .toppings(new ArrayList<>(List.of(
                        topping("salami", "Salami", "Salami", "سلامي", 1.50, "salami"),
                        topping("schinken", "Schinken", "Ham", "جامبون", 1.50, "ham"),
                        topping("champignons", "Champignons", "Mushrooms", "فطر", 1.00, "mushroom"),
                        topping("oliven", "Oliven", "Olives", "زيتون", 1.00, "olive"),
                        topping("paprika", "Paprika", "Bell peppers", "فلفل حلو", 1.00, "pepper"),
                        topping("zwiebeln", "Zwiebeln", "Onions", "بصل", 1.00, "onion"),
                        topping("mais", "Mais", "Corn", "ذرة", 1.00, "corn"),
                        topping("tomaten", "Tomaten", "Tomatoes", "طماطم", 1.00, "tomato"),
                        topping("peperoni", "Peperoni", "Hot peppers", "فلفل حار", 1.00, "chili"),
                        topping("ananas", "Ananas", "Pineapple", "أناناس", 1.50, "pineapple"),
                        topping("thunfisch", "Thunfisch", "Tuna", "تونة", 2.00, "tuna"),
                        topping("extra-kaese", "Extra Käse", "Extra cheese", "جبنة إضافية", 1.50, "cheese"))))
                .build();
    }

    public static Reservations reservations() {
        return Reservations.builder()
                .enabled(RESERVATIONS_ENABLED)
                .slotMinutes(SLOT_MINUTES)
                .maxGuests(MAX_GUESTS)
                .maxDaysAhead(MAX_DAYS_AHEAD)
                .maxGuestsPerSlot(MAX_GUESTS_PER_SLOT)
                .minLeadMinutes(MIN_LEAD_MINUTES)
                .lastSlotBeforeCloseMinutes(LAST_SLOT_BEFORE_CLOSE_MINUTES)
                .build();
    }

    // Google-Bewertungen sind aus, bis der Admin eine Place ID einträgt
    public static GoogleReviews googleReviews() {
        return GoogleReviews.builder().enabled(false).placeId("").build();
    }

    // Fehlende (null) neue Felder mit Standardwerten füllen, z. B. bei älteren Dokumenten
    public static void fillMissing(SiteSettingsEntity s) {
        Ordering o = s.getOrdering();
        if (o != null) {
            if (o.getPreorderEnabled() == null) o.setPreorderEnabled(PREORDER_ENABLED);
            if (o.getPreorderDaysAhead() == null) o.setPreorderDaysAhead(PREORDER_DAYS_AHEAD);
            if (o.getPreparationMinutes() == null) o.setPreparationMinutes(PREPARATION_MINUTES);
            if (o.getCashEnabled() == null) o.setCashEnabled(CASH_ENABLED);
            if (o.getCardEnabled() == null) o.setCardEnabled(CARD_ENABLED);
        }
        if (s.getReservations() == null) s.setReservations(new Reservations());
        Reservations r = s.getReservations();
        if (r.getEnabled() == null) r.setEnabled(RESERVATIONS_ENABLED);
        if (r.getSlotMinutes() == null) r.setSlotMinutes(SLOT_MINUTES);
        if (r.getMaxGuests() == null) r.setMaxGuests(MAX_GUESTS);
        if (r.getMaxDaysAhead() == null) r.setMaxDaysAhead(MAX_DAYS_AHEAD);
        if (r.getMaxGuestsPerSlot() == null) r.setMaxGuestsPerSlot(MAX_GUESTS_PER_SLOT);
        if (r.getMinLeadMinutes() == null) r.setMinLeadMinutes(MIN_LEAD_MINUTES);
        if (r.getLastSlotBeforeCloseMinutes() == null) r.setLastSlotBeforeCloseMinutes(LAST_SLOT_BEFORE_CLOSE_MINUTES);
        if (s.getGoogleReviews() == null) s.setGoogleReviews(new GoogleReviews());
        GoogleReviews g = s.getGoogleReviews();
        if (g.getEnabled() == null) g.setEnabled(false);
        g.setPlaceId(g.getPlaceId() == null ? "" : g.getPlaceId().trim());
    }

    private static Topping topping(String id, String de, String en, String ar, double price, String look) {
        return Topping.builder()
                .id(id)
                .name(texts(de, en, ar))
                .price(price)
                .look(look)
                .active(true)
                .build();
    }

    private static Feature feature(String titleDe, String textDe, String titleEn, String textEn,
                                   String titleAr, String textAr) {
        return Feature.builder()
                .title(texts(titleDe, titleEn, titleAr))
                .text(texts(textDe, textEn, textAr))
                .build();
    }

    private static Map<String, List<TimeSlot>> everyDay(String open, String close) {
        Map<String, List<TimeSlot>> days = new LinkedHashMap<>();
        for (DayOfWeek day : DayOfWeek.values()) {
            days.put(day.name(), new ArrayList<>(List.of(new TimeSlot(open, close))));
        }
        return days;
    }
}
