package in.MoProjekt.foodweb.entity;

import java.util.List;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import in.MoProjekt.foodweb.io.OrderItem;
import in.MoProjekt.foodweb.service.PaymentMethod;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Document(collection = "orders")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderEntity {
    @Id
    private String id;
    private String userId;
    private String userAddress;
    private String phoneNumber;
    private String email;
    private List<OrderItem> orderedItems;
    private double amount;
    private String orderType;
    private double deliveryFee;
    private String PaymentStatus;
    private String stripeOrderId;
    private String stripeSignature;
    private String orderStatus;
    private String stripeSessionId;
    private java.util.Date createdAt;
    // Vorbestellung: gewünschter Abhol-/Lieferzeitpunkt, null = so schnell wie möglich
    private java.util.Date scheduledFor;
    // "CARD" oder "CASH"
    private String paymentMethod;

    // Ältere Bestellungen ohne Zahlart wurden alle mit Karte (Stripe) bezahlt
    public String getPaymentMethod() {
        return paymentMethod == null ? PaymentMethod.CARD : paymentMethod;
    }
}