package in.MoProjekt.foodweb.io;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

// Antwort an die Website nach dem Reservieren (ohne Kontaktdaten)
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class ReservationResponse {
    private String id;
    private String name;
    private String date;
    private String time;
    private int guests;
    private String status;
}
