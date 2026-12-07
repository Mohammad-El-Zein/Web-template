package in.MoProjekt.foodweb.service;

import java.util.Set;

// Mögliche Werte für status einer Reservierung
public final class ReservationStatus {

    public static final String PENDING = "PENDING";
    public static final String CONFIRMED = "CONFIRMED";
    public static final String DECLINED = "DECLINED";
    public static final String CANCELLED = "CANCELLED";

    public static final Set<String> ALL = Set.of(PENDING, CONFIRMED, DECLINED, CANCELLED);

    // Diese Reservierungen belegen Plätze im Zeitfenster
    public static final Set<String> ACTIVE = Set.of(PENDING, CONFIRMED);

    private ReservationStatus() {
    }
}
