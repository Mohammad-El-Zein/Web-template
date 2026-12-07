package in.MoProjekt.foodweb.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import in.MoProjekt.foodweb.entity.ReservationEntity;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.Reservations;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.TimeSlot;
import in.MoProjekt.foodweb.exception.ReservationException;
import in.MoProjekt.foodweb.io.ReservationRequest;
import in.MoProjekt.foodweb.io.ReservationResponse;
import in.MoProjekt.foodweb.io.ReservationSlotsResponse;
import in.MoProjekt.foodweb.repository.ReservationRepository;
import lombok.AllArgsConstructor;

@Service
@AllArgsConstructor
public class ReservationServiceImpl implements ReservationService {

    private static final int MAX_NAME_LENGTH = 80;
    private static final int MIN_PHONE_LENGTH = 5;
    private static final int MAX_PHONE_LENGTH = 30;
    private static final int MAX_EMAIL_LENGTH = 200;
    private static final int MAX_NOTE_LENGTH = 500;
    private static final int ADMIN_DEFAULT_DAYS = 60;
    private static final int MINUTES_PER_DAY = 24 * 60;

    private static final Pattern DATE = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final ReservationRepository reservationRepository;
    private final SiteSettingsService siteSettingsService;
    private final Clock clock;

    @Override
    public ReservationSlotsResponse getSlots(String date) {
        SiteSettingsEntity settings = siteSettingsService.getSettings();
        if (!settings.getReservations().getEnabled()) {
            return new ReservationSlotsResponse(date, false, false, List.of());
        }
        LocalDate day = bookableDate(date, settings);
        if (openingSlots(settings, day).isEmpty()) {
            return new ReservationSlotsResponse(day.toString(), true, false, List.of());
        }
        int maxGuestsPerSlot = settings.getReservations().getMaxGuestsPerSlot();
        Map<String, Integer> booked = bookedGuests(day);
        List<ReservationSlotsResponse.Slot> slots = new ArrayList<>();
        for (Map.Entry<String, Boolean> slot : slotTimes(settings, day).entrySet()) {
            boolean available = slot.getValue() && booked.getOrDefault(slot.getKey(), 0) < maxGuestsPerSlot;
            slots.add(new ReservationSlotsResponse.Slot(slot.getKey(), available));
        }
        return new ReservationSlotsResponse(day.toString(), true, true, slots);
    }

    // synchronized: zwei gleichzeitige Anfragen sollen ein Zeitfenster nicht überbuchen
    @Override
    public synchronized ReservationResponse createReservation(ReservationRequest request) {
        SiteSettingsEntity settings = siteSettingsService.getSettings();
        Reservations rules = settings.getReservations();
        if (!rules.getEnabled()) {
            throw new ReservationException(ReservationException.RESERVATIONS_DISABLED, "Reservations are currently not available");
        }
        String name = trimToNull(request.getName());
        String phone = trimToNull(request.getPhone());
        String email = trimToNull(request.getEmail());
        String note = trimToNull(request.getNote());
        if (name == null || name.length() > MAX_NAME_LENGTH) {
            throw ReservationException.invalidInput("name", "Name must have 1 to " + MAX_NAME_LENGTH + " characters");
        }
        if (phone == null || phone.length() < MIN_PHONE_LENGTH || phone.length() > MAX_PHONE_LENGTH) {
            throw ReservationException.invalidInput("phone",
                    "Phone must have " + MIN_PHONE_LENGTH + " to " + MAX_PHONE_LENGTH + " characters");
        }
        if (email != null && (email.length() > MAX_EMAIL_LENGTH || !EMAIL.matcher(email).matches())) {
            throw ReservationException.invalidInput("email", "Invalid email address");
        }
        if (note != null && note.length() > MAX_NOTE_LENGTH) {
            throw ReservationException.invalidInput("note", "Note is too long (max " + MAX_NOTE_LENGTH + " characters)");
        }
        int guests = request.getGuests() == null ? 0 : request.getGuests();
        if (guests < 1 || guests > rules.getMaxGuests()) {
            throw new ReservationException(ReservationException.TOO_MANY_GUESTS,
                    "Guests must be between 1 and " + rules.getMaxGuests());
        }
        LocalDate day = bookableDate(request.getDate(), settings);
        String time = request.getTime();
        Boolean inTime = time == null ? null : slotTimes(settings, day).get(time);
        if (inTime == null || !inTime) {
            throw new ReservationException(ReservationException.INVALID_SLOT, "Time is not an available slot");
        }
        if (bookedGuests(day).getOrDefault(time, 0) + guests > rules.getMaxGuestsPerSlot()) {
            throw new ReservationException(ReservationException.SLOT_FULL, "Not enough free seats at this time");
        }

        ReservationEntity saved = reservationRepository.save(ReservationEntity.builder()
                .name(name)
                .phone(phone)
                .email(email)
                .date(day.toString())
                .time(time)
                .guests(guests)
                .note(note)
                .status(ReservationStatus.PENDING)
                .createdAt(Date.from(clock.instant()))
                .build());
        return ReservationResponse.builder()
                .id(saved.getId())
                .name(saved.getName())
                .date(saved.getDate())
                .time(saved.getTime())
                .guests(saved.getGuests())
                .status(saved.getStatus())
                .build();
    }

    @Override
    public List<ReservationEntity> readReservations(String from, String to, String status) {
        LocalDate today = today(siteSettingsService.getSettings());
        LocalDate fromDate = isBlank(from) ? today : parseDate(from);
        LocalDate toDate = isBlank(to) ? today.plusDays(ADMIN_DEFAULT_DAYS) : parseDate(to);
        if (!isBlank(status) && !ReservationStatus.ALL.contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid reservation status");
        }
        return reservationRepository.findInDateRange(fromDate.toString(), toDate.toString(), Sort.by("date", "time"))
                .stream()
                .filter(reservation -> isBlank(status) || status.equals(reservation.getStatus()))
                .collect(Collectors.toList());
    }

    @Override
    public ReservationEntity updateStatus(String id, String status) {
        if (status == null || !ReservationStatus.ALL.contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid reservation status");
        }
        ReservationEntity reservation = findById(id);
        reservation.setStatus(status);
        return reservationRepository.save(reservation);
    }

    @Override
    public void deleteReservation(String id) {
        reservationRepository.delete(findById(id));
    }

    // Zeitfenster des Tages: ab Öffnung alle slotMinutes bis einschließlich Schließzeit - lastSlotBeforeCloseMinutes,
    // bei Öffnungszeiten über Mitternacht nur bis 23:59 dieses Tages.
    // Wert = Zeitfenster beginnt nicht vor jetzt + minLeadMinutes
    private Map<String, Boolean> slotTimes(SiteSettingsEntity settings, LocalDate day) {
        Reservations rules = settings.getReservations();
        ZoneId zone = ZoneId.of(settings.getOpeningHours().getTimeZone());
        Instant earliest = clock.instant().plus(Duration.ofMinutes(rules.getMinLeadMinutes()));
        // TreeMap: sortiert nach Uhrzeit, überlappende Öffnungszeiten ergeben keine doppelten Zeitfenster
        Map<String, Boolean> slots = new TreeMap<>();
        for (TimeSlot opening : openingSlots(settings, day)) {
            int open = minutes(opening.getOpen());
            int close = minutes(opening.getClose());
            if (close < open) {
                close += MINUTES_PER_DAY;
            }
            int last = Math.min(close - rules.getLastSlotBeforeCloseMinutes(), MINUTES_PER_DAY - 1);
            for (int start = open; start <= last; start += rules.getSlotMinutes()) {
                LocalTime time = LocalTime.of(start / 60, start % 60);
                boolean inTime = !ZonedDateTime.of(day, time, zone).toInstant().isBefore(earliest);
                slots.put(time.toString(), inTime);
            }
        }
        return slots;
    }

    private List<TimeSlot> openingSlots(SiteSettingsEntity settings, LocalDate day) {
        Map<String, List<TimeSlot>> days = settings.getOpeningHours().getDays();
        List<TimeSlot> slots = days == null ? null : days.get(day.getDayOfWeek().name());
        return slots == null ? List.of() : slots;
    }

    // Gäste aller offenen und bestätigten Reservierungen pro Uhrzeit
    private Map<String, Integer> bookedGuests(LocalDate day) {
        return reservationRepository.findByDateAndStatusIn(day.toString(), ReservationStatus.ACTIVE).stream()
                .collect(Collectors.groupingBy(ReservationEntity::getTime,
                        Collectors.summingInt(ReservationEntity::getGuests)));
    }

    // Datum zwischen heute und heute + maxDaysAhead (Zeitzone des Restaurants)
    private LocalDate bookableDate(String date, SiteSettingsEntity settings) {
        LocalDate day = parseDate(date);
        LocalDate today = today(settings);
        if (day.isBefore(today) || day.isAfter(today.plusDays(settings.getReservations().getMaxDaysAhead()))) {
            throw new ReservationException(ReservationException.INVALID_DATE, "Date is not bookable");
        }
        return day;
    }

    private LocalDate parseDate(String date) {
        if (date == null || !DATE.matcher(date).matches()) {
            throw new ReservationException(ReservationException.INVALID_DATE, "Date must have the format yyyy-MM-dd");
        }
        try {
            return LocalDate.parse(date);
        } catch (DateTimeParseException ex) {
            throw new ReservationException(ReservationException.INVALID_DATE, "Date must have the format yyyy-MM-dd");
        }
    }

    private LocalDate today(SiteSettingsEntity settings) {
        return LocalDate.ofInstant(clock.instant(), ZoneId.of(settings.getOpeningHours().getTimeZone()));
    }

    private int minutes(String time) {
        LocalTime parsed = LocalTime.parse(time);
        return parsed.getHour() * 60 + parsed.getMinute();
    }

    private ReservationEntity findById(String id) {
        return reservationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Reservation not found"));
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
