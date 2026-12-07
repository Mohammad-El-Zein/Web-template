package in.MoProjekt.foodweb.service;

import java.util.Set;

// Online mit Karte (Stripe) oder bar bei Abholung / Lieferung (fehlt der Wert, gilt CARD)
public final class PaymentMethod {

    public static final String CARD = "CARD";
    public static final String CASH = "CASH";

    public static final Set<String> ALL = Set.of(CARD, CASH);

    private PaymentMethod() {
    }
}
