package in.MoProjekt.foodweb.exception;

import java.util.Map;

// Reservierung abgelehnt (HTTP 400). Der Code wird im Frontend in de/en/ar übersetzt.
public class ReservationException extends ApiException {

    public static final String RESERVATIONS_DISABLED = "RESERVATIONS_DISABLED";
    public static final String INVALID_DATE = "INVALID_DATE";
    public static final String INVALID_SLOT = "INVALID_SLOT";
    public static final String SLOT_FULL = "SLOT_FULL";
    public static final String TOO_MANY_GUESTS = "TOO_MANY_GUESTS";
    public static final String INVALID_INPUT = "INVALID_INPUT";

    public ReservationException(String code, String message) {
        this(code, message, Map.of());
    }

    private ReservationException(String code, String message, Map<String, Object> details) {
        super(code, message, details);
    }

    // field nennt das betroffene Feld, z. B. "name" oder "email"
    public static ReservationException invalidInput(String field, String message) {
        return new ReservationException(INVALID_INPUT, message, Map.of("field", field));
    }
}
