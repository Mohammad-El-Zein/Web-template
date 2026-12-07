package in.MoProjekt.foodweb.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.stream.Collectors;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Sort;
import org.springframework.web.server.ResponseStatusException;

import in.MoProjekt.foodweb.entity.ReservationEntity;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.TimeSlot;
import in.MoProjekt.foodweb.exception.ReservationException;
import in.MoProjekt.foodweb.io.ReservationRequest;
import in.MoProjekt.foodweb.io.ReservationResponse;
import in.MoProjekt.foodweb.io.ReservationSlotsResponse;
import in.MoProjekt.foodweb.repository.ReservationRepository;

@ExtendWith(MockitoExtension.class)
class ReservationServiceImplTest {

    @Mock private ReservationRepository repository;
    @Mock private SiteSettingsService siteSettingsService;

    // Mittwoch, 15.01.2025, 12:00 Uhr in Berlin
    private final Clock clock = Clock.fixed(Instant.parse("2025-01-15T11:00:00Z"), ZoneOffset.UTC);
    private SiteSettingsEntity settings;
    private ReservationServiceImpl service;

    @BeforeEach
    void setUp() {
        // Standard: 30-Minuten-Raster, max. 10 Gäste, 30 Tage, 30 Gäste pro Zeitfenster, 60 Min. Vorlauf,
        // letztes Zeitfenster 60 Min. vor Schluss
        settings = SiteSettingsDefaults.create(2025);
        Map<String, List<TimeSlot>> days = new LinkedHashMap<>();
        days.put("WEDNESDAY", List.of(new TimeSlot("11:00", "14:30"), new TimeSlot("17:00", "22:00")));
        days.put("THURSDAY", List.of(new TimeSlot("17:00", "22:00"), new TimeSlot("11:00", "14:30")));
        days.put("FRIDAY", List.of(new TimeSlot("18:00", "02:00")));
        days.put("SUNDAY", List.of());
        settings.getOpeningHours().setDays(days);
        lenient().when(siteSettingsService.getSettings()).thenReturn(settings);
        lenient().when(repository.findByDateAndStatusIn(anyString(), any())).thenReturn(List.of());
        service = new ReservationServiceImpl(repository, siteSettingsService, clock);
    }

    private List<String> times(ReservationSlotsResponse response) {
        return response.getSlots().stream().map(ReservationSlotsResponse.Slot::getTime).collect(Collectors.toList());
    }

    private boolean available(ReservationSlotsResponse response, String time) {
        return response.getSlots().stream().filter(s -> s.getTime().equals(time)).findFirst().orElseThrow().isAvailable();
    }

    private ReservationEntity booked(String time, int guests, String status) {
        return ReservationEntity.builder().date("2025-01-16").time(time).guests(guests).status(status).build();
    }

    @Test
    void normalDayHasSortedSlotsUntilOneHourBeforeClosing() {
        ReservationSlotsResponse response = service.getSlots("2025-01-16");

        assertTrue(response.isEnabled());
        assertTrue(response.isOpen());
        assertEquals("2025-01-16", response.getDate());
        assertEquals(List.of("11:00", "11:30", "12:00", "12:30", "13:00", "13:30",
                "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00"), times(response));
        assertTrue(response.getSlots().stream().allMatch(ReservationSlotsResponse.Slot::isAvailable));
    }

    @Test
    void slotLengthAndLastSlotComeFromSettings() {
        settings.getReservations().setSlotMinutes(60);
        settings.getReservations().setLastSlotBeforeCloseMinutes(0);

        assertEquals(List.of("11:00", "12:00", "13:00", "14:00", "17:00", "18:00", "19:00", "20:00", "21:00", "22:00"),
                times(service.getSlots("2025-01-16")));
    }

    @Test
    void closedDayHasNoSlots() {
        ReservationSlotsResponse sunday = service.getSlots("2025-01-19");
        assertTrue(sunday.isEnabled());
        assertFalse(sunday.isOpen());
        assertTrue(sunday.getSlots().isEmpty());

        // Wochentag fehlt = geschlossen
        assertFalse(service.getSlots("2025-01-20").isOpen());
    }

    @Test
    void slotPastMidnightEndsAt2359OfThatDate() {
        List<String> friday = times(service.getSlots("2025-01-17"));

        assertEquals("18:00", friday.get(0));
        assertEquals("23:30", friday.get(friday.size() - 1));
        assertEquals(12, friday.size());
    }

    @Test
    void slotsBeforeLeadTimeAreNotAvailable() {
        // Heute 12:00, Vorlauf 60 Minuten -> ab 13:00 buchbar
        ReservationSlotsResponse today = service.getSlots("2025-01-15");

        assertFalse(available(today, "11:00"));
        assertFalse(available(today, "12:30"));
        assertTrue(available(today, "13:00"));
        assertTrue(available(today, "13:30"));
        assertTrue(available(today, "17:00"));
    }

    @Test
    void fullSlotIsNotAvailable() {
        when(repository.findByDateAndStatusIn(eq("2025-01-16"), eq(ReservationStatus.ACTIVE))).thenReturn(List.of(
                booked("19:00", 20, ReservationStatus.PENDING),
                booked("19:00", 10, ReservationStatus.CONFIRMED),
                booked("19:30", 29, ReservationStatus.CONFIRMED)));

        ReservationSlotsResponse response = service.getSlots("2025-01-16");

        assertFalse(available(response, "19:00"));
        assertTrue(available(response, "19:30"));
    }

    @Test
    void disabledReservationsReturnEmptyResponse() {
        settings.getReservations().setEnabled(false);

        ReservationSlotsResponse response = service.getSlots("2025-01-16");

        assertFalse(response.isEnabled());
        assertFalse(response.isOpen());
        assertTrue(response.getSlots().isEmpty());
    }

    @Test
    void datesOutsideTheBookingWindowAreRejected() {
        for (String date : List.of("2025-01-14", "2025-02-15", "16.01.2025", "2025-02-30", "")) {
            ReservationException ex = assertThrows(ReservationException.class, () -> service.getSlots(date), date);
            assertEquals(ReservationException.INVALID_DATE, ex.getCode());
        }
        assertThrows(ReservationException.class, () -> service.getSlots(null));
        // Heute + 30 Tage ist noch erlaubt
        assertTrue(service.getSlots("2025-02-14").isEnabled());
    }

    private ReservationRequest.ReservationRequestBuilder validRequest() {
        return ReservationRequest.builder()
                .name("  Lena Khalil ").phone("0231 123456").email("lena@example.com")
                .date("2025-01-16").time("19:00").guests(4).note("Fensterplatz");
    }

    private void assertRejected(String code, Consumer<ReservationRequest.ReservationRequestBuilder> change) {
        ReservationRequest.ReservationRequestBuilder request = validRequest();
        change.accept(request);
        ReservationException ex = assertThrows(ReservationException.class,
                () -> service.createReservation(request.build()));
        assertEquals(code, ex.getCode());
        verify(repository, never()).save(any());
    }

    private void assertInvalidInput(String field, Consumer<ReservationRequest.ReservationRequestBuilder> change) {
        ReservationRequest.ReservationRequestBuilder request = validRequest();
        change.accept(request);
        ReservationException ex = assertThrows(ReservationException.class,
                () -> service.createReservation(request.build()));
        assertEquals(ReservationException.INVALID_INPUT, ex.getCode());
        assertEquals(field, ex.getDetails().get("field"));
        verify(repository, never()).save(any());
    }

    @Test
    void validReservationIsSavedAsPending() {
        when(repository.save(any())).thenAnswer(inv -> {
            ReservationEntity entity = inv.getArgument(0);
            entity.setId("r1");
            return entity;
        });

        ReservationResponse response = service.createReservation(validRequest().email(" ").note(null).build());

        assertEquals("r1", response.getId());
        assertEquals("Lena Khalil", response.getName());
        assertEquals("2025-01-16", response.getDate());
        assertEquals("19:00", response.getTime());
        assertEquals(4, response.getGuests());
        assertEquals(ReservationStatus.PENDING, response.getStatus());
        ArgumentCaptor<ReservationEntity> saved = ArgumentCaptor.forClass(ReservationEntity.class);
        verify(repository).save(saved.capture());
        assertEquals("0231 123456", saved.getValue().getPhone());
        assertEquals(null, saved.getValue().getEmail());
        assertEquals(Instant.parse("2025-01-15T11:00:00Z"), saved.getValue().getCreatedAt().toInstant());
    }

    @Test
    void disabledReservationsAreRejected() {
        settings.getReservations().setEnabled(false);
        assertRejected(ReservationException.RESERVATIONS_DISABLED, r -> { });
    }

    @Test
    void inputIsValidated() {
        assertInvalidInput("name", r -> r.name("  "));
        assertInvalidInput("name", r -> r.name("x".repeat(81)));
        assertInvalidInput("phone", r -> r.phone("1234"));
        assertInvalidInput("phone", r -> r.phone("1".repeat(31)));
        assertInvalidInput("phone", r -> r.phone(null));
        assertInvalidInput("email", r -> r.email("lena@"));
        assertInvalidInput("note", r -> r.note("x".repeat(501)));
    }

    @Test
    void guestsMustBeWithinLimit() {
        assertRejected(ReservationException.TOO_MANY_GUESTS, r -> r.guests(0));
        assertRejected(ReservationException.TOO_MANY_GUESTS, r -> r.guests(11));
        assertRejected(ReservationException.TOO_MANY_GUESTS, r -> r.guests(null));
    }

    @Test
    void dateAndSlotAreValidated() {
        assertRejected(ReservationException.INVALID_DATE, r -> r.date("2025-01-14"));
        assertRejected(ReservationException.INVALID_DATE, r -> r.date("2025-02-15"));
        assertRejected(ReservationException.INVALID_DATE, r -> r.date("morgen"));
        // Kein Zeitfenster (Mittagspause, nach letztem Zeitfenster, kein Raster)
        assertRejected(ReservationException.INVALID_SLOT, r -> r.time("15:00"));
        assertRejected(ReservationException.INVALID_SLOT, r -> r.time("21:30"));
        assertRejected(ReservationException.INVALID_SLOT, r -> r.time("19:15"));
        assertRejected(ReservationException.INVALID_SLOT, r -> r.time(null));
        // Geschlossener Tag
        assertRejected(ReservationException.INVALID_SLOT, r -> r.date("2025-01-19"));
        // Heute vor Ablauf des Vorlaufs
        assertRejected(ReservationException.INVALID_SLOT, r -> r.date("2025-01-15").time("12:30"));
    }

    @Test
    void fullSlotIsRejected() {
        when(repository.findByDateAndStatusIn(eq("2025-01-16"), eq(ReservationStatus.ACTIVE)))
                .thenReturn(List.of(booked("19:00", 25, ReservationStatus.CONFIRMED)));

        assertRejected(ReservationException.SLOT_FULL, r -> r.guests(6));

        // 25 + 5 = 30 passt genau
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        assertEquals(5, service.createReservation(validRequest().guests(5).build()).getGuests());
    }

    @Test
    void adminListDefaultsToNext60DaysAndFiltersStatus() {
        when(repository.findInDateRange(eq("2025-01-15"), eq("2025-03-16"), any(Sort.class))).thenReturn(List.of(
                booked("18:00", 2, ReservationStatus.PENDING),
                booked("19:00", 4, ReservationStatus.CONFIRMED)));

        assertEquals(2, service.readReservations(null, null, null).size());
        List<ReservationEntity> pending = service.readReservations(null, "", "PENDING");
        assertEquals(1, pending.size());
        assertEquals("18:00", pending.get(0).getTime());

        assertThrows(ResponseStatusException.class, () -> service.readReservations(null, null, "UNKNOWN"));
        ReservationException ex = assertThrows(ReservationException.class,
                () -> service.readReservations("01.01.2025", null, null));
        assertEquals(ReservationException.INVALID_DATE, ex.getCode());
    }

    @Test
    void adminStatusMustBeKnown() {
        assertThrows(ResponseStatusException.class, () -> service.updateStatus("r1", "DONE"));
        when(repository.findById("r1")).thenReturn(java.util.Optional.of(booked("19:00", 2, ReservationStatus.PENDING)));
        when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        assertEquals(ReservationStatus.CONFIRMED, service.updateStatus("r1", "CONFIRMED").getStatus());
    }
}
