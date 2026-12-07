package in.MoProjekt.foodweb.service;

import java.time.Clock;
import java.time.DateTimeException;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalTime;
import java.time.Year;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;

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
import in.MoProjekt.foodweb.exception.SettingsValidationException;
import in.MoProjekt.foodweb.repository.FoodRepository;
import in.MoProjekt.foodweb.repository.SiteSettingsRepository;
import in.MoProjekt.foodweb.util.UrlCheck;
import lombok.AllArgsConstructor;

@Service
@AllArgsConstructor
public class SiteSettingsServiceImpl implements SiteSettingsService {

    public static final List<String> SUPPORTED_LANGUAGES = List.of("de", "en", "ar");

    private static final int MAX_NAME_LENGTH = 100;
    private static final int MAX_SHORT_TEXT = 200;
    private static final int MAX_LONG_TEXT = 5000;
    private static final int MAX_LEGAL_TEXT = 20000;
    private static final int MAX_FEATURES = 8;
    private static final int MAX_ABOUT_IMAGES = 10;
    private static final int MAX_SLOTS_PER_DAY = 5;
    private static final int MAX_SOCIAL_LINKS = 10;
    private static final double MAX_AMOUNT = 1000;
    private static final int MAX_TOPPINGS = 40;
    private static final int MAX_TOPPINGS_PER_PIZZA = 15;
    private static final int MAX_TOPPING_NAME = 40;
    private static final double MAX_TOPPING_PRICE = 50;
    private static final Set<String> TOPPING_LOOKS = Set.of(
            "salami", "ham", "mushroom", "olive", "pepper", "onion", "corn", "tomato", "basil", "chili",
            "pineapple", "tuna", "cheese", "spinach", "jalapeno", "egg", "shrimp", "sucuk", "chicken", "broccoli");

    private static final Pattern HEX_COLOR = Pattern.compile("^#[0-9a-fA-F]{6}$");
    private static final Pattern TIME = Pattern.compile("^([01]\\d|2[0-3]):[0-5]\\d$");
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
    private static final Pattern SOCIAL_KEY = Pattern.compile("^[a-z0-9_-]{1,30}$");
    // Kein '.', '$', '~' oder '+': die Id ist Teil des Warenkorb-Schlüssels (MongoDB-Map-Key)
    private static final Pattern TOPPING_ID = Pattern.compile("^[a-z0-9-]{1,30}$");
    // Google Place IDs bestehen nur aus Buchstaben, Ziffern, '_' und '-' (Teil der Places-URL)
    private static final Pattern PLACE_ID = Pattern.compile("^[A-Za-z0-9_-]{0,300}$");
    private static final Set<Integer> SLOT_MINUTES = Set.of(15, 30, 60);

    private final SiteSettingsRepository siteSettingsRepository;
    private final Clock clock;
    private final FoodRepository foodRepository;

    @Override
    public SiteSettingsEntity getSettings() {
        // Fallback, falls das Dokument (noch) fehlt
        SiteSettingsEntity settings = siteSettingsRepository.findById(SiteSettingsEntity.SINGLETON_ID)
                .orElseGet(this::defaults);
        // Ältere Dokumente haben nur aboutImageUrl -> als Liste ausliefern (nicht speichern)
        if (settings.getAboutImages() == null || settings.getAboutImages().isEmpty()) {
            settings.setAboutImages(notBlank(settings.getAboutImageUrl())
                    ? new ArrayList<>(List.of(settings.getAboutImageUrl().trim()))
                    : new ArrayList<>());
        }
        // Ältere Dokumente ohne Pizza-Baukasten -> deaktivierter Standard (nicht speichern)
        if (settings.getPizzaBuilder() == null) {
            settings.setPizzaBuilder(SiteSettingsDefaults.pizzaBuilder());
        }
        // Neue Felder (Vorbestellung, Zahlarten, Reservierungen, Google) fehlen in älteren Dokumenten
        SiteSettingsDefaults.fillMissing(settings);
        return settings;
    }

    @Override
    public SiteSettingsEntity updateSettings(SiteSettingsEntity settings) {
        if (settings == null) {
            throw new SettingsValidationException("", "Settings are missing");
        }
        normalize(settings);
        validate(settings);
        settings.setId(SiteSettingsEntity.SINGLETON_ID);
        settings.setUpdatedAt(Date.from(clock.instant()));
        return siteSettingsRepository.save(settings);
    }

    @Override
    public void createDefaultsIfMissing() {
        if (!siteSettingsRepository.existsById(SiteSettingsEntity.SINGLETON_ID)) {
            siteSettingsRepository.save(defaults());
        }
    }

    @Override
    public boolean isOpenNow() {
        return isOpenAt(getSettings().getOpeningHours(), clock.instant());
    }

    private SiteSettingsEntity defaults() {
        return SiteSettingsDefaults.create(Year.now(clock).getValue());
    }

    // Prüft die Zeitfenster von heute und Zeitfenster von gestern, die über Mitternacht gehen
    public static boolean isOpenAt(OpeningHours hours, Instant instant) {
        if (hours == null || hours.getDays() == null) {
            return false;
        }
        ZonedDateTime local = instant.atZone(ZoneId.of(hours.getTimeZone()));
        LocalTime now = local.toLocalTime();
        DayOfWeek today = local.getDayOfWeek();

        for (TimeSlot slot : hours.getDays().getOrDefault(today.name(), List.of())) {
            LocalTime open = LocalTime.parse(slot.getOpen());
            LocalTime close = LocalTime.parse(slot.getClose());
            boolean overnight = close.isBefore(open);
            if (!now.isBefore(open) && (overnight || now.isBefore(close))) {
                return true;
            }
        }
        for (TimeSlot slot : hours.getDays().getOrDefault(today.minus(1).name(), List.of())) {
            LocalTime open = LocalTime.parse(slot.getOpen());
            LocalTime close = LocalTime.parse(slot.getClose());
            if (close.isBefore(open) && now.isBefore(close)) {
                return true;
            }
        }
        return false;
    }

    // Fehlende Listen/Maps durch leere ersetzen, fehlende Wochentage = geschlossen
    private void normalize(SiteSettingsEntity s) {
        if (s.getFeatures() == null) s.setFeatures(new ArrayList<>());
        if (s.getContact() == null) s.setContact(new Contact());
        if (s.getContact().getSocialLinks() == null) s.getContact().setSocialLinks(new LinkedHashMap<>());
        if (s.getEnabledLanguages() == null) s.setEnabledLanguages(new ArrayList<>());
        if (s.getOpeningHours() != null) {
            Map<String, List<TimeSlot>> days = s.getOpeningHours().getDays() != null
                    ? new LinkedHashMap<>(s.getOpeningHours().getDays())
                    : new LinkedHashMap<>();
            for (DayOfWeek day : DayOfWeek.values()) {
                if (days.get(day.name()) == null) {
                    days.put(day.name(), new ArrayList<>());
                }
            }
            s.getOpeningHours().setDays(days);
        }
        if (s.getPizzaBuilder() != null) {
            if (s.getPizzaBuilder().getToppings() == null) s.getPizzaBuilder().setToppings(new ArrayList<>());
            if (s.getPizzaBuilder().getBaseFoodId() == null) s.getPizzaBuilder().setBaseFoodId("");
            s.getPizzaBuilder().setBaseFoodId(s.getPizzaBuilder().getBaseFoodId().trim());
        }
        if (s.getRestaurantName() != null) s.setRestaurantName(s.getRestaurantName().trim());
        normalizeAboutImages(s);
        // Fehlende neue Felder (ältere Admin-Versionen) = Standardwerte
        SiteSettingsDefaults.fillMissing(s);
    }

    // Leere Einträge entfernen; ohne Liste gilt aboutImageUrl (ältere Clients); aboutImageUrl = erstes Foto
    private void normalizeAboutImages(SiteSettingsEntity s) {
        List<String> images = new ArrayList<>();
        if (s.getAboutImages() != null) {
            for (String url : s.getAboutImages()) {
                if (notBlank(url)) images.add(url.trim());
            }
        }
        if (images.isEmpty() && notBlank(s.getAboutImageUrl())) {
            images.add(s.getAboutImageUrl().trim());
        }
        s.setAboutImages(images);
        s.setAboutImageUrl(images.isEmpty() ? "" : images.get(0));
    }

    private void validate(SiteSettingsEntity s) {
        if (s.getRestaurantName() == null || s.getRestaurantName().isBlank()) {
            fail("restaurantName", "Restaurant name is required");
        }
        maxLength("restaurantName", s.getRestaurantName(), MAX_NAME_LENGTH);
        texts("slogan", s.getSlogan(), MAX_SHORT_TEXT);
        url("logoUrl", s.getLogoUrl());
        url("faviconUrl", s.getFaviconUrl());

        color("primaryColor", s.getPrimaryColor());
        color("accentColor", s.getAccentColor());

        texts("heroTitle", s.getHeroTitle(), MAX_SHORT_TEXT);
        texts("heroSubtitle", s.getHeroSubtitle(), MAX_SHORT_TEXT);
        url("heroImageUrl", s.getHeroImageUrl());
        if (s.getFeatures().size() > MAX_FEATURES) {
            fail("features", "At most " + MAX_FEATURES + " features are allowed");
        }
        for (int i = 0; i < s.getFeatures().size(); i++) {
            Feature feature = s.getFeatures().get(i);
            String field = "features[" + i + "]";
            if (feature == null) {
                fail(field, "Feature is missing");
            }
            texts(field + ".title", feature.getTitle(), MAX_SHORT_TEXT);
            texts(field + ".text", feature.getText(), MAX_LONG_TEXT);
            url(field + ".imageUrl", feature.getImageUrl());
        }

        texts("aboutTitle", s.getAboutTitle(), MAX_SHORT_TEXT);
        texts("aboutText", s.getAboutText(), MAX_LONG_TEXT);
        // Liste zuerst prüfen, aboutImageUrl ist daraus abgeleitet (erstes Foto)
        if (s.getAboutImages().size() > MAX_ABOUT_IMAGES) {
            fail("aboutImages", "At most " + MAX_ABOUT_IMAGES + " about images are allowed");
        }
        for (int i = 0; i < s.getAboutImages().size(); i++) {
            url("aboutImages[" + i + "]", s.getAboutImages().get(i));
        }
        url("aboutImageUrl", s.getAboutImageUrl());

        validateContact(s.getContact());
        validateOpeningHours(s.getOpeningHours());
        validateOrdering(s.getOrdering());
        validateReservations(s.getReservations());
        validateGoogleReviews(s.getGoogleReviews());
        validateLanguages(s.getEnabledLanguages(), s.getDefaultLanguage());
        validatePizzaBuilder(s.getPizzaBuilder());

        texts("imprint", s.getImprint(), MAX_LEGAL_TEXT);
        texts("privacyPolicy", s.getPrivacyPolicy(), MAX_LEGAL_TEXT);
        texts("footerText", s.getFooterText(), MAX_SHORT_TEXT);
    }

    private void validateContact(Contact contact) {
        maxLength("contact.address", contact.getAddress(), 300);
        maxLength("contact.phone", contact.getPhone(), 50);
        maxLength("contact.whatsapp", contact.getWhatsapp(), 50);
        maxLength("contact.email", contact.getEmail(), MAX_SHORT_TEXT);
        if (notBlank(contact.getEmail()) && !EMAIL.matcher(contact.getEmail()).matches()) {
            fail("contact.email", "Invalid email address");
        }
        url("contact.googleMapsUrl", contact.getGoogleMapsUrl());
        if (contact.getSocialLinks().size() > MAX_SOCIAL_LINKS) {
            fail("contact.socialLinks", "At most " + MAX_SOCIAL_LINKS + " social links are allowed");
        }
        for (Map.Entry<String, String> link : contact.getSocialLinks().entrySet()) {
            if (link.getKey() == null || !SOCIAL_KEY.matcher(link.getKey()).matches()) {
                fail("contact.socialLinks", "Invalid social network name: " + link.getKey());
            }
            url("contact.socialLinks." + link.getKey(), link.getValue());
        }
    }

    private void validateOpeningHours(OpeningHours hours) {
        if (hours == null) {
            fail("openingHours", "Opening hours are required");
        }
        if (!notBlank(hours.getTimeZone())) {
            fail("openingHours.timeZone", "Time zone is required");
        }
        try {
            ZoneId.of(hours.getTimeZone());
        } catch (DateTimeException ex) {
            fail("openingHours.timeZone", "Unknown time zone: " + hours.getTimeZone());
        }
        Set<String> weekdays = new HashSet<>();
        for (DayOfWeek day : DayOfWeek.values()) {
            weekdays.add(day.name());
        }
        for (Map.Entry<String, List<TimeSlot>> day : hours.getDays().entrySet()) {
            String field = "openingHours.days." + day.getKey();
            if (!weekdays.contains(day.getKey())) {
                fail(field, "Unknown weekday: " + day.getKey());
            }
            if (day.getValue().size() > MAX_SLOTS_PER_DAY) {
                fail(field, "At most " + MAX_SLOTS_PER_DAY + " time slots per day are allowed");
            }
            for (int i = 0; i < day.getValue().size(); i++) {
                TimeSlot slot = day.getValue().get(i);
                String slotField = field + "[" + i + "]";
                if (slot == null) {
                    fail(slotField, "Time slot is missing");
                }
                time(slotField + ".open", slot.getOpen());
                time(slotField + ".close", slot.getClose());
                if (slot.getOpen().equals(slot.getClose())) {
                    fail(slotField, "Opening and closing time must differ");
                }
            }
        }
    }

    private void validateOrdering(Ordering ordering) {
        if (ordering == null) {
            fail("ordering", "Ordering settings are required");
        }
        amount("ordering.deliveryFee", ordering.getDeliveryFee());
        amount("ordering.minOrderAmount", ordering.getMinOrderAmount());
        range("ordering.preorderDaysAhead", ordering.getPreorderDaysAhead(), 0, 14);
        range("ordering.preparationMinutes", ordering.getPreparationMinutes(), 10, 180);
        if (!ordering.getCashEnabled() && !ordering.getCardEnabled()) {
            fail("ordering.cashEnabled", "At least one payment method (cash or card) must be enabled");
        }
    }

    private void validateReservations(Reservations r) {
        if (!SLOT_MINUTES.contains(r.getSlotMinutes())) {
            fail("reservations.slotMinutes", "Slot length must be 15, 30 or 60 minutes");
        }
        range("reservations.maxGuests", r.getMaxGuests(), 1, 50);
        range("reservations.maxDaysAhead", r.getMaxDaysAhead(), 1, 180);
        range("reservations.maxGuestsPerSlot", r.getMaxGuestsPerSlot(), 1, 500);
        range("reservations.minLeadMinutes", r.getMinLeadMinutes(), 0, 1440);
        range("reservations.lastSlotBeforeCloseMinutes", r.getLastSlotBeforeCloseMinutes(), 0, 240);
    }

    private void validateGoogleReviews(GoogleReviews g) {
        if (!PLACE_ID.matcher(g.getPlaceId()).matches()) {
            fail("googleReviews.placeId", "Place ID may only contain letters, digits, _ and - (max 300 characters)");
        }
    }

    private void validateLanguages(List<String> enabled, String defaultLanguage) {
        if (enabled.isEmpty()) {
            fail("enabledLanguages", "At least one language must be enabled");
        }
        if (new HashSet<>(enabled).size() != enabled.size()) {
            fail("enabledLanguages", "Languages must not repeat");
        }
        for (String language : enabled) {
            if (!SUPPORTED_LANGUAGES.contains(language)) {
                fail("enabledLanguages", "Unsupported language: " + language);
            }
        }
        if (defaultLanguage == null || !enabled.contains(defaultLanguage)) {
            fail("defaultLanguage", "Default language must be one of the enabled languages");
        }
    }

    // null = Baukasten deaktiviert
    private void validatePizzaBuilder(PizzaBuilder builder) {
        if (builder == null) {
            return;
        }
        if (builder.getMaxToppings() < 1 || builder.getMaxToppings() > MAX_TOPPINGS_PER_PIZZA) {
            fail("pizzaBuilder.maxToppings", "Max toppings must be between 1 and " + MAX_TOPPINGS_PER_PIZZA);
        }
        maxLength("pizzaBuilder.baseFoodId", builder.getBaseFoodId(), MAX_NAME_LENGTH);
        if (builder.isEnabled()) {
            if (!notBlank(builder.getBaseFoodId())) {
                fail("pizzaBuilder.baseFoodId", "Base pizza is required");
            }
            if (!foodRepository.existsById(builder.getBaseFoodId())) {
                fail("pizzaBuilder.baseFoodId", "Unknown food: " + builder.getBaseFoodId());
            }
        }
        List<Topping> toppings = builder.getToppings();
        if (toppings.size() > MAX_TOPPINGS) {
            fail("pizzaBuilder.toppings", "At most " + MAX_TOPPINGS + " toppings are allowed");
        }
        Set<String> ids = new HashSet<>();
        for (int i = 0; i < toppings.size(); i++) {
            Topping topping = toppings.get(i);
            String field = "pizzaBuilder.toppings[" + i + "]";
            if (topping == null) {
                fail(field, "Topping is missing");
            }
            if (topping.getId() == null || !TOPPING_ID.matcher(topping.getId()).matches()) {
                fail(field + ".id", "Id may only contain a-z, 0-9 and - (max 30 characters)");
            }
            if (!ids.add(topping.getId())) {
                fail(field + ".id", "Topping id must be unique: " + topping.getId());
            }
            if (topping.getName() == null || !notBlank(topping.getName().get("de"))) {
                fail(field + ".name.de", "German name is required");
            }
            texts(field + ".name", topping.getName(), MAX_TOPPING_NAME);
            amount(field + ".price", topping.getPrice(), MAX_TOPPING_PRICE);
            if (topping.getLook() == null || !TOPPING_LOOKS.contains(topping.getLook())) {
                fail(field + ".look", "Unknown look: " + topping.getLook());
            }
            url(field + ".imageUrl", topping.getImageUrl());
        }
    }

    // Mehrsprachiger Text: nur de/en/ar erlaubt, jede Sprache mit Höchstlänge
    private void texts(String field, Map<String, String> texts, int maxLength) {
        if (texts == null) {
            return;
        }
        for (Map.Entry<String, String> text : texts.entrySet()) {
            if (!SUPPORTED_LANGUAGES.contains(text.getKey())) {
                fail(field, "Unsupported language: " + text.getKey());
            }
            maxLength(field + "." + text.getKey(), text.getValue(), maxLength);
        }
    }

    private void url(String field, String url) {
        maxLength(field, url, UrlCheck.MAX_URL_LENGTH);
        if (!UrlCheck.isAllowed(url)) {
            fail(field, "URL must start with http://, https:// or /");
        }
    }

    private void color(String field, String color) {
        if (color == null || !HEX_COLOR.matcher(color).matches()) {
            fail(field, "Color must be a hex value like #9a401c");
        }
    }

    private void time(String field, String time) {
        if (time == null || !TIME.matcher(time).matches()) {
            fail(field, "Time must have the format HH:mm");
        }
    }

    private void amount(String field, double value) {
        amount(field, value, MAX_AMOUNT);
    }

    private void amount(String field, double value, double max) {
        if (Double.isNaN(value) || value < 0 || value > max) {
            fail(field, "Amount must be between 0 and " + (int) max);
        }
    }

    private void range(String field, int value, int min, int max) {
        if (value < min || value > max) {
            fail(field, "Value must be between " + min + " and " + max);
        }
    }

    private void maxLength(String field, String value, int maxLength) {
        if (value != null && value.length() > maxLength) {
            fail(field, "Text is too long (max " + maxLength + " characters)");
        }
    }

    private boolean notBlank(String value) {
        return value != null && !value.isBlank();
    }

    private void fail(String field, String message) {
        throw new SettingsValidationException(field, message);
    }
}
