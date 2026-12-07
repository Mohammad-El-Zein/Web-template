package in.MoProjekt.foodweb.entity;

import java.util.Date;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

// Tischreservierung von der Website, im Admin-Panel bestätigt oder abgelehnt
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "reservations")
public class ReservationEntity {

    @Id
    private String id;

    private String name;
    private String phone;
    // optional
    private String email;
    // "yyyy-MM-dd" und "HH:mm" in der Zeitzone des Restaurants
    private String date;
    private String time;
    private int guests;
    // optional
    private String note;
    // PENDING, CONFIRMED, DECLINED oder CANCELLED
    private String status;
    private Date createdAt;
}
