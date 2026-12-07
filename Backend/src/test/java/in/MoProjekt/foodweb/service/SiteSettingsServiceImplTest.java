package in.MoProjekt.foodweb.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Consumer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import in.MoProjekt.foodweb.entity.SiteSettingsEntity;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.TimeSlot;
import in.MoProjekt.foodweb.exception.SettingsValidationException;
import in.MoProjekt.foodweb.repository.FoodRepository;
import in.MoProjekt.foodweb.repository.SiteSettingsRepository;

@ExtendWith(MockitoExtension.class)
class SiteSettingsServiceImplTest {

    @Mock private SiteSettingsRepository repository;
    @Mock private FoodRepository foodRepository;

    // Mittwoch, 15.01.2025, 12:00 Uhr in Berlin
    private final Clock clock = Clock.fixed(Instant.parse("2025-01-15T11:00:00Z"), ZoneOffset.UTC);
    private SiteSettingsServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new SiteSettingsServiceImpl(repository, clock, foodRepository);
    }

    private SiteSettingsEntity valid() {
        return SiteSettingsDefaults.create(2025);
    }

    @Test
    void defaultsAreReturnedWhenNothingIsStored() {
        when(repository.findById("main")).thenReturn(Optional.empty());

        SiteSettingsEntity settings = service.getSettings();

        assertEquals("FlavorHaus", settings.getRestaurantName());
        assertEquals("#9a401c", settings.getPrimaryColor());
        assertEquals("#f6ba20", settings.getAccentColor());
        assertEquals(3.0, settings.getOrdering().getDeliveryFee(), 0.0001);
        assertFalse(settings.getOrdering().isOrdersOnlyDuringOpeningHours());
        assertEquals("Europe/Berlin", settings.getOpeningHours().getTimeZone());
        assertEquals(List.of(new TimeSlot("11:00", "22:00")), settings.getOpeningHours().getDays().get("SUNDAY"));
        assertEquals(4, settings.getFeatures().size());
        assertEquals("Über uns", settings.getAboutTitle().get("de"));
        assertEquals("© 2025 FlavorHaus. Alle Rechte vorbehalten.", settings.getFooterText().get("de"));
    }

    @Test
    void defaultsAreSavedOnlyIfMissing() {
        when(repository.existsById("main")).thenReturn(true);
        service.createDefaultsIfMissing();
        verify(repository, never()).save(any());

        when(repository.existsById("main")).thenReturn(false);
        service.createDefaultsIfMissing();
        ArgumentCaptor<SiteSettingsEntity> saved = ArgumentCaptor.forClass(SiteSettingsEntity.class);
        verify(repository).save(saved.capture());
        assertEquals("main", saved.getValue().getId());
    }

    @Test
    void validSettingsAreSavedAsSingleDocument() {
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        SiteSettingsEntity settings = valid();
        settings.setId("anderer");
        settings.getOpeningHours().getDays().remove("MONDAY");

        SiteSettingsEntity saved = service.updateSettings(settings);

        assertEquals("main", saved.getId());
        assertNotNull(saved.getUpdatedAt());
        // Fehlender Wochentag = geschlossen
        assertTrue(saved.getOpeningHours().getDays().get("MONDAY").isEmpty());
    }

    private void assertInvalid(String field, Consumer<SiteSettingsEntity> change) {
        SiteSettingsEntity settings = valid();
        change.accept(settings);
        SettingsValidationException ex = assertThrows(SettingsValidationException.class,
                () -> service.updateSettings(settings));
        assertEquals(field, ex.getField());
        verify(repository, never()).save(any());
    }

    @Test
    void colorsMustBeHex() {
        assertInvalid("primaryColor", s -> s.setPrimaryColor("red"));
        assertInvalid("accentColor", s -> s.setAccentColor("#f6ba2"));
    }

    @Test
    void textsAreLimited() {
        assertInvalid("restaurantName", s -> s.setRestaurantName(" "));
        assertInvalid("heroTitle.de", s -> s.setHeroTitle(Map.of("de", "x".repeat(201))));
        assertInvalid("aboutText", s -> s.setAboutText(Map.of("fr", "Bonjour")));
        assertInvalid("features", s -> {
            List<SiteSettingsEntity.Feature> features = new ArrayList<>();
            for (int i = 0; i < 9; i++) features.add(new SiteSettingsEntity.Feature());
            s.setFeatures(features);
        });
    }

    @Test
    void onlySupportedLanguages() {
        assertInvalid("enabledLanguages", s -> s.setEnabledLanguages(List.of("de", "fr")));
        assertInvalid("enabledLanguages", s -> s.setEnabledLanguages(List.of()));
        assertInvalid("defaultLanguage", s -> {
            s.setEnabledLanguages(List.of("en", "ar"));
            s.setDefaultLanguage("de");
        });
    }

    @Test
    void timesMustBeValid() {
        assertInvalid("openingHours.days.MONDAY[0].open",
                s -> s.getOpeningHours().getDays().put("MONDAY", List.of(new TimeSlot("25:00", "22:00"))));
        assertInvalid("openingHours.days.MONDAY[0].close",
                s -> s.getOpeningHours().getDays().put("MONDAY", List.of(new TimeSlot("11:00", "9:30"))));
        assertInvalid("openingHours.days.MONDAY[0]",
                s -> s.getOpeningHours().getDays().put("MONDAY", List.of(new TimeSlot("11:00", "11:00"))));
        assertInvalid("openingHours.days.FUNDAY", s -> s.getOpeningHours().getDays().put("FUNDAY", List.of()));
        assertInvalid("openingHours.timeZone", s -> s.getOpeningHours().setTimeZone("Mars/Base"));
    }

    @Test
    void urlsContactAndAmountsAreChecked() {
        assertInvalid("logoUrl", s -> s.setLogoUrl("javascript:alert(1)"));
        assertInvalid("contact.email", s -> s.getContact().setEmail("keine-mail"));
        assertInvalid("contact.socialLinks.instagram",
                s -> s.getContact().getSocialLinks().put("instagram", "data:text/html,x"));
        assertInvalid("ordering.deliveryFee", s -> s.getOrdering().setDeliveryFee(-1));
        assertInvalid("ordering.minOrderAmount", s -> s.getOrdering().setMinOrderAmount(Double.NaN));
    }

    @Test
    void oldDocumentWithOnlyAboutImageUrlIsReadAsList() {
        SiteSettingsEntity stored = valid();
        stored.setAboutImages(null);
        stored.setAboutImageUrl("https://img.example.com/site/about.webp");
        when(repository.findById("main")).thenReturn(Optional.of(stored));

        assertEquals(List.of("https://img.example.com/site/about.webp"), service.getSettings().getAboutImages());
        verify(repository, never()).save(any());
    }

    @Test
    void noAboutImagesGiveEmptyList() {
        when(repository.findById("main")).thenReturn(Optional.empty());
        assertTrue(service.getSettings().getAboutImages().isEmpty());
    }

    @Test
    void aboutImagesAreCleanedAndFirstOneBecomesAboutImageUrl() {
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        SiteSettingsEntity settings = valid();
        settings.setAboutImageUrl("https://img.example.com/site/alt.webp");
        settings.setAboutImages(new ArrayList<>(java.util.Arrays.asList(" /api/foods/images/a ", "", null, "https://img.example.com/site/b.webp")));

        SiteSettingsEntity saved = service.updateSettings(settings);

        assertEquals(List.of("/api/foods/images/a", "https://img.example.com/site/b.webp"), saved.getAboutImages());
        assertEquals("/api/foods/images/a", saved.getAboutImageUrl());
    }

    @Test
    void olderClientsSendingOnlyAboutImageUrlKeepThePhoto() {
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        SiteSettingsEntity settings = valid();
        settings.setAboutImages(null);
        settings.setAboutImageUrl("https://img.example.com/site/about.webp");

        assertEquals(List.of("https://img.example.com/site/about.webp"), service.updateSettings(settings).getAboutImages());

        // Alle Fotos entfernt -> beide Felder leer
        SiteSettingsEntity empty = valid();
        empty.setAboutImages(new ArrayList<>());
        empty.setAboutImageUrl("");
        SiteSettingsEntity saved = service.updateSettings(empty);
        assertTrue(saved.getAboutImages().isEmpty());
        assertEquals("", saved.getAboutImageUrl());
    }

    @Test
    void aboutImagesAreLimitedAndChecked() {
        List<String> eleven = new ArrayList<>();
        for (int i = 0; i < 11; i++) eleven.add("https://img.example.com/site/" + i + ".webp");
        assertInvalid("aboutImages", s -> s.setAboutImages(eleven));
        assertInvalid("aboutImages[1]", s -> s.setAboutImages(new ArrayList<>(List.of("https://ok.example.com/a.webp", "javascript:alert(1)"))));
        assertInvalid("aboutImages[0]", s -> s.setAboutImages(new ArrayList<>(List.of("//fremd.example.com/a.webp"))));
    }

    @Test
    void isOpenNowUsesStoredOpeningHours() {
        when(repository.findById("main")).thenReturn(Optional.of(valid()));
        assertTrue(service.isOpenNow());
    }

    @Test
    void missingPizzaBuilderComesBackAsDisabledDefault() {
        SiteSettingsEntity stored = valid();
        stored.setPizzaBuilder(null);
        when(repository.findById("main")).thenReturn(Optional.of(stored));

        SiteSettingsEntity.PizzaBuilder builder = service.getSettings().getPizzaBuilder();

        assertFalse(builder.isEnabled());
        assertEquals("", builder.getBaseFoodId());
        assertEquals(8, builder.getMaxToppings());
        assertEquals(12, builder.getToppings().size());
        verify(repository, never()).save(any());
    }

    @Test
    void pizzaBuilderMayBeNull() {
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        SiteSettingsEntity settings = valid();
        settings.setPizzaBuilder(null);
        service.updateSettings(settings);
    }

    @Test
    void pizzaBuilderIsChecked() {
        assertInvalid("pizzaBuilder.maxToppings", s -> s.getPizzaBuilder().setMaxToppings(16));
        assertInvalid("pizzaBuilder.baseFoodId", s -> s.getPizzaBuilder().setEnabled(true));
        assertInvalid("pizzaBuilder.baseFoodId", s -> {
            s.getPizzaBuilder().setEnabled(true);
            s.getPizzaBuilder().setBaseFoodId("gibts-nicht");
        });
        assertInvalid("pizzaBuilder.toppings[0].id", s -> s.getPizzaBuilder().getToppings().get(0).setId("sa.lami"));
        assertInvalid("pizzaBuilder.toppings[1].id", s -> s.getPizzaBuilder().getToppings().get(1).setId("salami"));
        assertInvalid("pizzaBuilder.toppings[0].name.de",
                s -> s.getPizzaBuilder().getToppings().get(0).setName(Map.of("en", "Salami")));
        assertInvalid("pizzaBuilder.toppings[0].name.en",
                s -> s.getPizzaBuilder().getToppings().get(0).setName(Map.of("de", "Salami", "en", "x".repeat(41))));
        assertInvalid("pizzaBuilder.toppings[0].price", s -> s.getPizzaBuilder().getToppings().get(0).setPrice(50.5));
        assertInvalid("pizzaBuilder.toppings[0].look", s -> s.getPizzaBuilder().getToppings().get(0).setLook("pizza"));
        assertInvalid("pizzaBuilder.toppings[0].imageUrl",
                s -> s.getPizzaBuilder().getToppings().get(0).setImageUrl("javascript:alert(1)"));
        assertInvalid("pizzaBuilder.toppings[1].imageUrl",
                s -> s.getPizzaBuilder().getToppings().get(1).setImageUrl("https://img.example.com/" + "x".repeat(500)));
        assertInvalid("pizzaBuilder.toppings", s -> {
            List<SiteSettingsEntity.Topping> toppings = new ArrayList<>();
            for (int i = 0; i < 41; i++) toppings.add(new SiteSettingsEntity.Topping());
            s.getPizzaBuilder().setToppings(toppings);
        });
    }

    @Test
    void toppingPhotoIsOptional() {
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        SiteSettingsEntity settings = valid();
        settings.getPizzaBuilder().getToppings().get(0).setImageUrl("https://img.example.com/salami.png");
        settings.getPizzaBuilder().getToppings().get(1).setImageUrl("");

        SiteSettingsEntity saved = service.updateSettings(settings);

        assertEquals("https://img.example.com/salami.png", saved.getPizzaBuilder().getToppings().get(0).getImageUrl());
        // Ohne Foto bleibt die Zeichnung
        assertNull(saved.getPizzaBuilder().getToppings().get(2).getImageUrl());
    }

    @Test
    void enabledPizzaBuilderNeedsExistingBaseFood() {
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(foodRepository.existsById("p1")).thenReturn(true);
        SiteSettingsEntity settings = valid();
        settings.getPizzaBuilder().setEnabled(true);
        settings.getPizzaBuilder().setBaseFoodId(" p1 ");

        assertEquals("p1", service.updateSettings(settings).getPizzaBuilder().getBaseFoodId());
    }

    @Test
    void defaultsContainNewFields() {
        SiteSettingsEntity defaults = valid();
        assertTrue(defaults.getOrdering().getPreorderEnabled());
        assertEquals(2, defaults.getOrdering().getPreorderDaysAhead());
        assertEquals(30, defaults.getOrdering().getPreparationMinutes());
        assertTrue(defaults.getOrdering().getCashEnabled());
        assertTrue(defaults.getOrdering().getCardEnabled());
        assertTrue(defaults.getReservations().getEnabled());
        assertEquals(30, defaults.getReservations().getSlotMinutes());
        assertFalse(defaults.getGoogleReviews().getEnabled());
        assertEquals("", defaults.getGoogleReviews().getPlaceId());
    }

    @Test
    void oldDocumentWithoutNewFieldsIsReadWithDefaults() {
        SiteSettingsEntity stored = valid();
        stored.getOrdering().setPreorderEnabled(null);
        stored.getOrdering().setPreorderDaysAhead(null);
        stored.getOrdering().setPreparationMinutes(null);
        stored.getOrdering().setCashEnabled(null);
        stored.getOrdering().setCardEnabled(null);
        stored.setReservations(null);
        stored.setGoogleReviews(null);
        when(repository.findById("main")).thenReturn(Optional.of(stored));

        SiteSettingsEntity settings = service.getSettings();

        assertTrue(settings.getOrdering().getPreorderEnabled());
        assertEquals(2, settings.getOrdering().getPreorderDaysAhead());
        assertEquals(30, settings.getOrdering().getPreparationMinutes());
        assertTrue(settings.getOrdering().getCashEnabled());
        assertTrue(settings.getOrdering().getCardEnabled());
        SiteSettingsEntity.Reservations reservations = settings.getReservations();
        assertTrue(reservations.getEnabled());
        assertEquals(30, reservations.getSlotMinutes());
        assertEquals(10, reservations.getMaxGuests());
        assertEquals(30, reservations.getMaxDaysAhead());
        assertEquals(30, reservations.getMaxGuestsPerSlot());
        assertEquals(60, reservations.getMinLeadMinutes());
        assertEquals(60, reservations.getLastSlotBeforeCloseMinutes());
        assertFalse(settings.getGoogleReviews().getEnabled());
        assertEquals("", settings.getGoogleReviews().getPlaceId());
        verify(repository, never()).save(any());
    }

    @Test
    void missingNewFieldsAreSavedWithDefaults() {
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        SiteSettingsEntity settings = valid();
        settings.getOrdering().setPreparationMinutes(null);
        settings.setReservations(new SiteSettingsEntity.Reservations());
        settings.getReservations().setMaxGuests(8);
        settings.setGoogleReviews(SiteSettingsEntity.GoogleReviews.builder().enabled(true).placeId(" ChIJ_ab-12 ").build());

        SiteSettingsEntity saved = service.updateSettings(settings);

        assertEquals(30, saved.getOrdering().getPreparationMinutes());
        assertEquals(8, saved.getReservations().getMaxGuests());
        assertEquals(30, saved.getReservations().getSlotMinutes());
        assertEquals("ChIJ_ab-12", saved.getGoogleReviews().getPlaceId());
    }

    @Test
    void newOrderingFieldsAreChecked() {
        assertInvalid("ordering.preorderDaysAhead", s -> s.getOrdering().setPreorderDaysAhead(15));
        assertInvalid("ordering.preorderDaysAhead", s -> s.getOrdering().setPreorderDaysAhead(-1));
        assertInvalid("ordering.preparationMinutes", s -> s.getOrdering().setPreparationMinutes(9));
        assertInvalid("ordering.preparationMinutes", s -> s.getOrdering().setPreparationMinutes(181));
        assertInvalid("ordering.cashEnabled", s -> {
            s.getOrdering().setCashEnabled(false);
            s.getOrdering().setCardEnabled(false);
        });
    }

    @Test
    void reservationAndGoogleSettingsAreChecked() {
        assertInvalid("reservations.slotMinutes", s -> s.getReservations().setSlotMinutes(20));
        assertInvalid("reservations.maxGuests", s -> s.getReservations().setMaxGuests(0));
        assertInvalid("reservations.maxGuests", s -> s.getReservations().setMaxGuests(51));
        assertInvalid("reservations.maxDaysAhead", s -> s.getReservations().setMaxDaysAhead(181));
        assertInvalid("reservations.maxGuestsPerSlot", s -> s.getReservations().setMaxGuestsPerSlot(501));
        assertInvalid("reservations.minLeadMinutes", s -> s.getReservations().setMinLeadMinutes(1441));
        assertInvalid("reservations.lastSlotBeforeCloseMinutes", s -> s.getReservations().setLastSlotBeforeCloseMinutes(241));
        assertInvalid("googleReviews.placeId", s -> s.getGoogleReviews().setPlaceId("../admin"));
    }
}
