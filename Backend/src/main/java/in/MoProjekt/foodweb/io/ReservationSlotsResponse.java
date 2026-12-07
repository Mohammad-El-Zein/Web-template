package in.MoProjekt.foodweb.io;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

// Zeitfenster eines Tages für die Reservierung
@Data
@AllArgsConstructor
@NoArgsConstructor
public class ReservationSlotsResponse {
    private String date;
    // false = Reservierungen sind ausgeschaltet
    private boolean enabled;
    // false = Restaurant hat an diesem Tag geschlossen
    private boolean open;
    private List<Slot> slots;

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    public static class Slot {
        // "HH:mm"
        private String time;
        private boolean available;
    }
}
