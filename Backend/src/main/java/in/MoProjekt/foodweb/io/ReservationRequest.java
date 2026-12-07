package in.MoProjekt.foodweb.io;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class ReservationRequest {
    private String name;
    private String phone;
    // optional
    private String email;
    // "yyyy-MM-dd"
    private String date;
    // "HH:mm", muss ein freies Zeitfenster aus GET /api/reservations/slots sein
    private String time;
    private Integer guests;
    // optional
    private String note;
}
