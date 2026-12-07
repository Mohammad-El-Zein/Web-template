package in.MoProjekt.foodweb.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import in.MoProjekt.foodweb.entity.FoodEntity;
import in.MoProjekt.foodweb.entity.OrderEntity;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.OpeningHours;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.TimeSlot;
import in.MoProjekt.foodweb.exception.OrderRejectedException;
import in.MoProjekt.foodweb.io.OrderItem;
import in.MoProjekt.foodweb.io.OrderRequest;
import in.MoProjekt.foodweb.repository.CartRepository;
import in.MoProjekt.foodweb.repository.FoodRepository;
import in.MoProjekt.foodweb.repository.OrderRepository;

@ExtendWith(MockitoExtension.class)
class OrderServiceImplTest {

    @Mock private OrderRepository orderRepository;
    @Mock private FoodRepository foodRepository;
    @Mock private UserService userService;
    @Mock private SiteSettingsService siteSettingsService;
    @Mock private PizzaBuilderService pizzaBuilderService;
    @Mock private CartRepository cartRepository;
    @InjectMocks private OrderServiceImpl orderService;

    // Mittwoch, 15.01.2025, 12:00 Uhr in Berlin
    private final Clock clock = Clock.fixed(Instant.parse("2025-01-15T11:00:00Z"), ZoneOffset.UTC);

    // Neue Felder (Vorbestellung, Zahlarten) bleiben null wie in älteren Einstellungen
    private SiteSettingsEntity.Ordering ordering;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(orderService, "clock", clock);
        ordering = SiteSettingsEntity.Ordering.builder()
                .deliveryFee(3.0).minOrderAmount(0).pickupEnabled(true).deliveryEnabled(true)
                .ordersOnlyDuringOpeningHours(false).build();
        lenient().when(siteSettingsService.getSettings())
                .thenAnswer(inv -> SiteSettingsEntity.builder().ordering(ordering).openingHours(openingHours()).build());
    }

    // Mi/Do 11:00-14:30 und 17:00-22:00, Fr 18:00-02:00, Sa 12:00-22:00, So geschlossen
    private OpeningHours openingHours() {
        Map<String, List<TimeSlot>> days = new LinkedHashMap<>();
        days.put("WEDNESDAY", List.of(new TimeSlot("11:00", "14:30"), new TimeSlot("17:00", "22:00")));
        days.put("THURSDAY", List.of(new TimeSlot("11:00", "14:30"), new TimeSlot("17:00", "22:00")));
        days.put("FRIDAY", List.of(new TimeSlot("18:00", "02:00")));
        days.put("SATURDAY", List.of(new TimeSlot("12:00", "22:00")));
        days.put("SUNDAY", List.of());
        return new OpeningHours("Europe/Berlin", days);
    }

    private void pizzaInDatabase() {
        FoodEntity pizza = FoodEntity.builder().id("p1").name(Map.of("de", "Pizza")).price(12.90).category("Pizza").build();
        when(foodRepository.findById("p1")).thenReturn(Optional.of(pizza));
    }

    private void orderCanBeSaved() {
        when(userService.findByUserId()).thenReturn("u1");
        when(orderRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    private OrderRequest pizzaOrder(int quantity, String orderType) {
        OrderItem item = OrderItem.builder().foodId("p1").quantity(quantity).build();
        return OrderRequest.builder().orderedItems(List.of(item)).orderType(orderType).build();
    }

    @Test
    void amountIsCalculatedFromDatabasePrices() throws Exception {
        pizzaInDatabase();
        orderCanBeSaved();

        // Browser schickt manipulierten Preis und Betrag
        OrderItem item = OrderItem.builder().foodId("p1").quantity(2).price(0.01).build();
        OrderRequest request = OrderRequest.builder().orderedItems(List.of(item)).amount(0.01).orderStatus("DELIVERED").build();

        OrderEntity order = orderService.createOrderWithPayment(request);

        assertEquals(28.80, order.getAmount(), 0.0001);
        assertEquals(12.90, order.getOrderedItems().get(0).getPrice(), 0.0001);
        assertEquals("Pizza", order.getOrderedItems().get(0).getName());
        assertEquals("PENDING", order.getOrderStatus());
        assertEquals("PENDING", order.getPaymentStatus());
        assertEquals("u1", order.getUserId());
        assertEquals(OrderType.DELIVERY, order.getOrderType());
    }

    @Test
    void invalidQuantityIsRejected() {
        OrderItem item = OrderItem.builder().foodId("p1").quantity(0).build();
        OrderRequest request = OrderRequest.builder().orderedItems(List.of(item)).build();
        assertThrows(ResponseStatusException.class, () -> orderService.createOrderWithPayment(request));
    }

    @Test
    void deliveryFeeComesFromSettings() throws Exception {
        ordering.setDeliveryFee(4.50);
        pizzaInDatabase();
        orderCanBeSaved();

        OrderEntity order = orderService.createOrderWithPayment(pizzaOrder(1, null));

        assertEquals(17.40, order.getAmount(), 0.0001);
        assertEquals(4.50, order.getDeliveryFee(), 0.0001);
    }

    @Test
    void pickupHasNoDeliveryFee() throws Exception {
        pizzaInDatabase();
        orderCanBeSaved();

        OrderEntity order = orderService.createOrderWithPayment(pizzaOrder(1, OrderType.PICKUP));

        assertEquals(12.90, order.getAmount(), 0.0001);
        assertEquals(OrderType.PICKUP, order.getOrderType());
    }

    @Test
    void orderBelowMinimumIsRejected() throws Exception {
        ordering.setMinOrderAmount(15.0);
        pizzaInDatabase();

        OrderRejectedException ex = assertThrows(OrderRejectedException.class,
                () -> orderService.createOrderWithPayment(pizzaOrder(1, null)));
        assertEquals(OrderRejectedException.MIN_ORDER_NOT_REACHED, ex.getCode());
        assertEquals(15.0, ex.getDetails().get("minOrderAmount"));
        verify(orderRepository, never()).save(any());

        // Liefergebühr zählt nicht zum Mindestbestellwert, 2 Pizzen = 25,80 € reichen
        orderCanBeSaved();
        assertEquals(28.80, orderService.createOrderWithPayment(pizzaOrder(2, null)).getAmount(), 0.0001);
    }

    @Test
    void closedRestaurantRejectsOrdersOnlyWhenEnabled() throws Exception {
        when(siteSettingsService.isOpenNow()).thenReturn(false);
        ordering.setOrdersOnlyDuringOpeningHours(true);

        OrderRejectedException ex = assertThrows(OrderRejectedException.class,
                () -> orderService.createOrderWithPayment(pizzaOrder(1, null)));
        assertEquals(OrderRejectedException.RESTAURANT_CLOSED, ex.getCode());

        // Schalter aus: Bestellung trotz geschlossenem Restaurant möglich
        ordering.setOrdersOnlyDuringOpeningHours(false);
        pizzaInDatabase();
        orderCanBeSaved();
        assertEquals(15.90, orderService.createOrderWithPayment(pizzaOrder(1, null)).getAmount(), 0.0001);
    }

    @Test
    void disabledOrderTypesAreRejected() {
        ordering.setDeliveryEnabled(false);
        OrderRejectedException delivery = assertThrows(OrderRejectedException.class,
                () -> orderService.createOrderWithPayment(pizzaOrder(1, OrderType.DELIVERY)));
        assertEquals(OrderRejectedException.DELIVERY_DISABLED, delivery.getCode());

        ordering.setDeliveryEnabled(true);
        ordering.setPickupEnabled(false);
        OrderRejectedException pickup = assertThrows(OrderRejectedException.class,
                () -> orderService.createOrderWithPayment(pizzaOrder(1, OrderType.PICKUP)));
        assertEquals(OrderRejectedException.PICKUP_DISABLED, pickup.getCode());
    }

    @Test
    void unknownOrderTypeIsRejected() {
        assertThrows(ResponseStatusException.class,
                () -> orderService.createOrderWithPayment(pizzaOrder(1, "DRONE")));
    }

    @Test
    void customPizzaUsesServerPriceAndKeepsKey() throws Exception {
        orderCanBeSaved();
        FoodEntity base = FoodEntity.builder().id("p1").name(Map.of("de", "Pizza")).price(8.50).category("Pizza").build();
        when(pizzaBuilderService.isCustom("p1~salami")).thenReturn(true);
        when(pizzaBuilderService.resolve("p1~salami"))
                .thenReturn(new PizzaBuilderService.CustomPizza("p1~salami", base, 10.00, "Pizza + Salami"));

        OrderItem item = OrderItem.builder().foodId("p1~salami").quantity(2).price(0.01).build();
        OrderEntity order = orderService.createOrderWithPayment(
                OrderRequest.builder().orderedItems(List.of(item)).build());

        OrderItem saved = order.getOrderedItems().get(0);
        assertEquals("p1~salami", saved.getFoodId());
        assertEquals(10.00, saved.getPrice(), 0.0001);
        assertEquals("Pizza + Salami", saved.getName());
        assertEquals("Pizza", saved.getCategory());
        assertEquals(23.00, order.getAmount(), 0.0001);
        verify(foodRepository, never()).findById(any());
    }

    // ---- Vorbestellung ----

    private void preorderSettings(int daysAhead) {
        ordering.setPreorderEnabled(true);
        ordering.setPreorderDaysAhead(daysAhead);
        ordering.setPreparationMinutes(30);
    }

    private OrderRequest scheduledOrder(String scheduledFor) {
        OrderItem item = OrderItem.builder().foodId("p1").quantity(1).build();
        return OrderRequest.builder().orderedItems(List.of(item)).orderType(OrderType.PICKUP).scheduledFor(scheduledFor).build();
    }

    private void assertInvalidTime(String scheduledFor) {
        OrderRejectedException ex = assertThrows(OrderRejectedException.class,
                () -> orderService.createOrderWithPayment(scheduledOrder(scheduledFor)), scheduledFor);
        assertEquals(OrderRejectedException.PREORDER_INVALID_TIME, ex.getCode());
    }

    @Test
    void preorderTooEarlyIsRejected() throws Exception {
        preorderSettings(2);
        assertInvalidTime("2025-01-15T11:20:00Z");   // 12:20, nur 20 Minuten Vorlauf
        assertInvalidTime("2025-01-15T10:00:00Z");   // Vergangenheit
        verify(orderRepository, never()).save(any());

        // jetzt + 30 Minuten - 1 Minute Spielraum ist erlaubt
        pizzaInDatabase();
        orderCanBeSaved();
        OrderEntity order = orderService.createOrderWithPayment(scheduledOrder("2025-01-15T11:29:00Z"));
        assertEquals(Instant.parse("2025-01-15T11:29:00Z"), order.getScheduledFor().toInstant());
    }

    @Test
    void preorderOutsideOpeningHoursIsRejected() {
        preorderSettings(2);
        assertInvalidTime("2025-01-15T14:00:00Z");   // Mi 15:00, Mittagspause
        assertInvalidTime("2025-01-15T21:00:00Z");   // Mi 22:00, Schluss zählt nicht mehr
        assertInvalidTime("2025-01-16T07:00:00Z");   // Do 08:00
        assertInvalidTime("15.01.2025 18:00");       // kein ISO-8601
    }

    @Test
    void preorderTooFarAheadIsRejected() throws Exception {
        preorderSettings(2);
        assertInvalidTime("2025-01-18T12:00:00Z");   // Sa 13:00, 3 Tage voraus
        assertInvalidTime("2025-01-18T00:00:00Z");   // Sa 01:00 (Freitag-Schicht), Datum ist aber Samstag

        ordering.setPreorderDaysAhead(0);
        assertInvalidTime("2025-01-16T17:00:00Z");   // morgen, aber nur heute erlaubt

        pizzaInDatabase();
        orderCanBeSaved();
        ordering.setPreorderDaysAhead(2);
        assertEquals(Instant.parse("2025-01-17T18:00:00Z"),
                orderService.createOrderWithPayment(scheduledOrder("2025-01-17T18:00:00Z")).getScheduledFor().toInstant());
        // Zeitfenster über Mitternacht zählt (Fr 18:00-02:00 -> Sa 01:00)
        ordering.setPreorderDaysAhead(3);
        assertEquals(Instant.parse("2025-01-18T00:00:00Z"),
                orderService.createOrderWithPayment(scheduledOrder("2025-01-18T01:00:00+01:00")).getScheduledFor().toInstant());
    }

    @Test
    void closedNowButScheduledIsAllowed() throws Exception {
        preorderSettings(2);
        ordering.setOrdersOnlyDuringOpeningHours(true);
        lenient().when(siteSettingsService.isOpenNow()).thenReturn(false);

        // Ohne Wunschzeit bleibt RESTAURANT_CLOSED
        OrderRejectedException closed = assertThrows(OrderRejectedException.class,
                () -> orderService.createOrderWithPayment(pizzaOrder(1, OrderType.PICKUP)));
        assertEquals(OrderRejectedException.RESTAURANT_CLOSED, closed.getCode());

        pizzaInDatabase();
        orderCanBeSaved();
        OrderEntity order = orderService.createOrderWithPayment(scheduledOrder("2025-01-15T16:30:00.000Z"));
        assertEquals(Date.from(Instant.parse("2025-01-15T16:30:00Z")), order.getScheduledFor());
        assertEquals(OrderStatus.PENDING, order.getOrderStatus());
    }

    @Test
    void disabledPreorderIsRejected() {
        preorderSettings(2);
        ordering.setPreorderEnabled(false);
        OrderRejectedException ex = assertThrows(OrderRejectedException.class,
                () -> orderService.createOrderWithPayment(scheduledOrder("2025-01-15T16:30:00Z")));
        assertEquals(OrderRejectedException.PREORDER_DISABLED, ex.getCode());
    }

    @Test
    void orderWithoutScheduledForIsAsap() throws Exception {
        pizzaInDatabase();
        orderCanBeSaved();
        OrderEntity order = orderService.createOrderWithPayment(scheduledOrder("  "));
        assertEquals(null, order.getScheduledFor());
        assertEquals(Instant.parse("2025-01-15T11:00:00Z"), order.getCreatedAt().toInstant());
    }

    // ---- Zahlart ----

    private OrderRequest paidWith(String paymentMethod) {
        OrderItem item = OrderItem.builder().foodId("p1").quantity(1).build();
        return OrderRequest.builder().orderedItems(List.of(item)).paymentMethod(paymentMethod).build();
    }

    @Test
    void cashOrderStaysUnpaidAndClearsCart() throws Exception {
        pizzaInDatabase();
        orderCanBeSaved();

        OrderEntity order = orderService.createOrderWithPayment(paidWith(PaymentMethod.CASH));

        assertEquals(PaymentMethod.CASH, order.getPaymentMethod());
        assertEquals(OrderStatus.PAYMENT_PENDING, order.getPaymentStatus());
        assertEquals(OrderStatus.PENDING, order.getOrderStatus());
        verify(cartRepository).deleteByUserId("u1");
    }

    @Test
    void missingPaymentMethodMeansCard() throws Exception {
        pizzaInDatabase();
        orderCanBeSaved();

        OrderEntity order = orderService.createOrderWithPayment(paidWith(null));

        assertEquals(PaymentMethod.CARD, order.getPaymentMethod());
        // Warenkorb wird bei Karte erst nach der Zahlung geleert (PaymentServiceImpl)
        verify(cartRepository, never()).deleteByUserId(any());
    }

    @Test
    void disabledPaymentMethodsAreRejected() {
        ordering.setCashEnabled(false);
        OrderRejectedException cash = assertThrows(OrderRejectedException.class,
                () -> orderService.createOrderWithPayment(paidWith(PaymentMethod.CASH)));
        assertEquals(OrderRejectedException.PAYMENT_METHOD_DISABLED, cash.getCode());

        ordering.setCashEnabled(true);
        ordering.setCardEnabled(false);
        OrderRejectedException card = assertThrows(OrderRejectedException.class,
                () -> orderService.createOrderWithPayment(paidWith(null)));
        assertEquals(OrderRejectedException.PAYMENT_METHOD_DISABLED, card.getCode());

        assertThrows(ResponseStatusException.class, () -> orderService.createOrderWithPayment(paidWith("PAYPAL")));
        verify(orderRepository, never()).save(any());
    }

    // ---- Küche ----

    private OrderEntity kitchenOrder(String id, String method, String paymentStatus, String createdAt, String scheduledFor) {
        return OrderEntity.builder().id(id).paymentMethod(method).PaymentStatus(paymentStatus)
                .orderStatus(OrderStatus.PENDING)
                .createdAt(Date.from(Instant.parse(createdAt)))
                .scheduledFor(scheduledFor == null ? null : Date.from(Instant.parse(scheduledFor)))
                .build();
    }

    @Test
    void kitchenShowsCashAndPaidOrdersByTime() {
        when(orderRepository.findByOrderStatusIn(List.of(OrderStatus.PENDING, OrderStatus.PREPARING, OrderStatus.READY)))
                .thenReturn(List.of(
                        kitchenOrder("cash", PaymentMethod.CASH, "PENDING", "2025-01-15T10:00:00Z", null),
                        kitchenOrder("card-paid", PaymentMethod.CARD, "PAID", "2025-01-15T09:00:00Z", null),
                        kitchenOrder("card-unpaid", PaymentMethod.CARD, "PENDING", "2025-01-15T08:00:00Z", null),
                        kitchenOrder("old-unpaid", null, "PENDING", "2025-01-15T07:00:00Z", null),
                        kitchenOrder("old-paid", null, "PAID", "2025-01-15T09:30:00Z", null),
                        kitchenOrder("preorder", PaymentMethod.CASH, "PENDING", "2025-01-15T06:00:00Z", "2025-01-15T17:00:00Z"),
                        kitchenOrder("preorder-early", PaymentMethod.CARD, "PAID", "2025-01-15T10:30:00Z", "2025-01-15T08:30:00Z")));

        List<String> ids = orderService.getKitchenOrders().stream().map(OrderEntity::getId).collect(Collectors.toList());

        assertEquals(List.of("preorder-early", "card-paid", "old-paid", "cash", "preorder"), ids);
    }

    @Test
    void readyIsAValidOrderStatus() {
        OrderEntity order = OrderEntity.builder().id("o1").orderStatus(OrderStatus.PREPARING).build();
        when(orderRepository.findById("o1")).thenReturn(Optional.of(order));
        when(orderRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        assertEquals("READY", orderService.updateOrderStatus("o1", "READY").getOrderStatus());
    }
}

