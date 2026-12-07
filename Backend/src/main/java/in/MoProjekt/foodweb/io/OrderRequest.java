package in.MoProjekt.foodweb.io;

import java.util.List;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class OrderRequest {
    private List<OrderItem> orderedItems;
    private String userAddress;
    private double amount;
    private String email;
    private String phoneNumber;
    private String orderStatus;
    // "DELIVERY" oder "PICKUP", optional (Standard: DELIVERY)
    private String orderType;
    // Vorbestellung als ISO-8601-Zeitpunkt, z. B. "2026-12-06T17:30:00Z"; leer = so schnell wie möglich
    private String scheduledFor;
    // "CARD" oder "CASH", optional (Standard: CARD)
    private String paymentMethod;
}