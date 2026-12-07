package in.MoProjekt.foodweb.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import in.MoProjekt.foodweb.entity.FoodEntity;
import in.MoProjekt.foodweb.entity.OrderEntity;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity;
import in.MoProjekt.foodweb.exception.OrderRejectedException;
import in.MoProjekt.foodweb.io.OrderItem;
import in.MoProjekt.foodweb.io.OrderRequest;
import in.MoProjekt.foodweb.repository.CartRepository;
import in.MoProjekt.foodweb.repository.FoodRepository;
import in.MoProjekt.foodweb.repository.OrderRepository;

@Service
public class OrderServiceImpl implements OrderService{

    private static final int MAX_QUANTITY_PER_ITEM = 50;
    // Küche sieht nur offene Bestellungen
    private static final List<String> KITCHEN_STATUSES =
            List.of(OrderStatus.PENDING, OrderStatus.PREPARING, OrderStatus.READY);

    @Autowired
    private OrderRepository orderRepository;
    @Autowired
    private FoodRepository foodRepository;
    @Autowired
    private UserService userService;

    @Autowired
    private SiteSettingsService siteSettingsService;
    @Autowired
    private PizzaBuilderService pizzaBuilderService;
    @Autowired
    private CartRepository cartRepository;
    @Autowired
    private Clock clock;

    @Override
    public OrderEntity createOrderWithPayment(OrderRequest request) throws Exception {
        if (request.getOrderedItems() == null || request.getOrderedItems().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Order has no items");
        }

        // Liefergebühr, Mindestbestellwert und Öffnungszeiten kommen aus den Website-Einstellungen
        SiteSettingsEntity settings = siteSettingsService.getSettings();
        SiteSettingsEntity.Ordering ordering = settings.getOrdering();
        String orderType = request.getOrderType() == null ? OrderType.DELIVERY : request.getOrderType();
        checkOrderType(orderType, ordering);
        String paymentMethod = request.getPaymentMethod() == null ? PaymentMethod.CARD : request.getPaymentMethod();
        checkPaymentMethod(paymentMethod, ordering);
        Instant scheduledFor = scheduledFor(request.getScheduledFor(), settings);
        // Mit gültiger Vorbestellung darf auch bei geschlossenem Restaurant bestellt werden
        if (scheduledFor == null && ordering.isOrdersOnlyDuringOpeningHours() && !siteSettingsService.isOpenNow()) {
            throw new OrderRejectedException(OrderRejectedException.RESTAURANT_CLOSED, "Restaurant is currently closed");
        }

        // Preise und Namen kommen aus der Datenbank, nicht vom Browser
        List<OrderItem> items = new ArrayList<>();
        double subtotal = 0;
        for (OrderItem requested : request.getOrderedItems()) {
            if (requested.getQuantity() < 1 || requested.getQuantity() > MAX_QUANTITY_PER_ITEM) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid quantity");
            }
            // Pizza-Baukasten: Preis = Grundpizza + Toppings, foodId bleibt der zusammengesetzte Schlüssel
            if (pizzaBuilderService.isCustom(requested.getFoodId())) {
                PizzaBuilderService.CustomPizza pizza = pizzaBuilderService.resolve(requested.getFoodId());
                FoodEntity base = pizza.base();
                items.add(OrderItem.builder()
                        .foodId(pizza.key())
                        .quantity(requested.getQuantity())
                        .price(pizza.price())
                        .name(pizza.name())
                        .description(germanText(base.getDescription()))
                        .category(base.getCategory())
                        .imageUrl(base.getImageUrl())
                        .build());
                subtotal += pizza.price() * requested.getQuantity();
                continue;
            }
            FoodEntity food = foodRepository.findById(requested.getFoodId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown food: " + requested.getFoodId()));

            items.add(OrderItem.builder()
                    .foodId(food.getId())
                    .quantity(requested.getQuantity())
                    .price(food.getPrice())
                    .name(germanText(food.getName()))
                    .description(germanText(food.getDescription()))
                    .category(food.getCategory())
                    .imageUrl(food.getImageUrl())
                    .build());
            subtotal += food.getPrice() * requested.getQuantity();
        }
        // Mindestbestellwert gilt für die Zwischensumme ohne Liefergebühr
        if (subtotal < ordering.getMinOrderAmount()) {
            throw new OrderRejectedException(OrderRejectedException.MIN_ORDER_NOT_REACHED,
                    String.format(Locale.ROOT, "Minimum order amount is %.2f EUR", ordering.getMinOrderAmount()),
                    Map.of("minOrderAmount", ordering.getMinOrderAmount()));
        }
        double deliveryFee = OrderType.PICKUP.equals(orderType) ? 0 : ordering.getDeliveryFee();
        double amount = Math.round((subtotal + deliveryFee) * 100) / 100.0;

        OrderEntity newOrder = convertToEntity(request);
        newOrder.setOrderedItems(items);
        newOrder.setAmount(amount);
        newOrder.setOrderType(orderType);
        newOrder.setDeliveryFee(deliveryFee);
        newOrder.setOrderStatus(OrderStatus.PENDING);
        newOrder.setPaymentStatus(OrderStatus.PAYMENT_PENDING);
        newOrder.setPaymentMethod(paymentMethod);
        newOrder.setScheduledFor(scheduledFor == null ? null : Date.from(scheduledFor));
        String loggedInUserId = userService.findByUserId();
        newOrder.setUserId(loggedInUserId);
        newOrder.setCreatedAt(Date.from(clock.instant()));
        OrderEntity saved = orderRepository.save(newOrder);
        // Barzahlung: keine Stripe-Zahlung, Bestellung ist sofort aufgegeben -> Warenkorb leeren
        if (PaymentMethod.CASH.equals(paymentMethod)) {
            cartRepository.deleteByUserId(loggedInUserId);
        }
        return saved;
    }

    // Offene Bestellungen für die Küche: bar bezahlt (bei Übergabe) oder online schon bezahlt,
    // sortiert nach Wunschzeit (Vorbestellung) bzw. Eingang
    @Override
    public List<OrderEntity> getKitchenOrders() {
        return orderRepository.findByOrderStatusIn(KITCHEN_STATUSES).stream()
                .filter(order -> PaymentMethod.CASH.equals(order.getPaymentMethod())
                        || OrderStatus.PAYMENT_PAID.equals(order.getPaymentStatus()))
                .sorted(Comparator.comparing(
                        (OrderEntity order) -> order.getScheduledFor() != null ? order.getScheduledFor() : order.getCreatedAt(),
                        Comparator.nullsLast(Comparator.naturalOrder())))
                .collect(Collectors.toList());
    }

    @Override
    public List<OrderEntity> getAllOrders() {
        return orderRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
    }

    @Override
    public OrderEntity updateOrderStatus(String orderId, String orderStatus) {
        if (orderStatus == null || !OrderStatus.ALL.contains(orderStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid order status");
        }
        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        order.setOrderStatus(orderStatus);
        return orderRepository.save(order);
    }

    private void checkOrderType(String orderType, SiteSettingsEntity.Ordering ordering) {
        if (!OrderType.ALL.contains(orderType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid order type");
        }
        if (OrderType.DELIVERY.equals(orderType) && !ordering.isDeliveryEnabled()) {
            throw new OrderRejectedException(OrderRejectedException.DELIVERY_DISABLED, "Delivery is currently not available");
        }
        if (OrderType.PICKUP.equals(orderType) && !ordering.isPickupEnabled()) {
            throw new OrderRejectedException(OrderRejectedException.PICKUP_DISABLED, "Pickup is currently not available");
        }
    }

    private void checkPaymentMethod(String paymentMethod, SiteSettingsEntity.Ordering ordering) {
        if (!PaymentMethod.ALL.contains(paymentMethod)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid payment method");
        }
        // null (ältere Einstellungen) = erlaubt
        boolean disabled = PaymentMethod.CASH.equals(paymentMethod)
                ? Boolean.FALSE.equals(ordering.getCashEnabled())
                : Boolean.FALSE.equals(ordering.getCardEnabled());
        if (disabled) {
            throw new OrderRejectedException(OrderRejectedException.PAYMENT_METHOD_DISABLED,
                    "Payment method " + paymentMethod + " is currently not available");
        }
    }

    // Vorbestellung prüfen: frühestens jetzt + Zubereitungszeit, höchstens preorderDaysAhead Tage im Voraus,
    // innerhalb der Öffnungszeiten (auch Zeitfenster über Mitternacht). null = so schnell wie möglich
    private Instant scheduledFor(String value, SiteSettingsEntity settings) {
        if (value == null || value.isBlank()) {
            return null;
        }
        SiteSettingsEntity.Ordering ordering = settings.getOrdering();
        if (Boolean.FALSE.equals(ordering.getPreorderEnabled())) {
            throw new OrderRejectedException(OrderRejectedException.PREORDER_DISABLED, "Pre-orders are currently not available");
        }
        Instant scheduledFor;
        try {
            scheduledFor = OffsetDateTime.parse(value.trim()).toInstant();
        } catch (DateTimeParseException ex) {
            throw invalidTime("Pre-order time must be an ISO-8601 timestamp");
        }
        Instant now = clock.instant();
        // 1 Minute Spielraum, weil der Browser die Zeit vorher ausrechnet
        if (scheduledFor.isBefore(now.plus(Duration.ofMinutes(ordering.getPreparationMinutes() - 1L)))) {
            throw invalidTime("Pre-order time is too early");
        }
        SiteSettingsEntity.OpeningHours hours = settings.getOpeningHours();
        if (!SiteSettingsServiceImpl.isOpenAt(hours, scheduledFor)) {
            throw invalidTime("Pre-order time is outside the opening hours");
        }
        ZoneId zone = ZoneId.of(hours.getTimeZone());
        LocalDate lastDay = LocalDate.ofInstant(now, zone).plusDays(ordering.getPreorderDaysAhead());
        if (LocalDate.ofInstant(scheduledFor, zone).isAfter(lastDay)) {
            throw invalidTime("Pre-order time is too far ahead");
        }
        return scheduledFor;
    }

    private OrderRejectedException invalidTime(String message) {
        return new OrderRejectedException(OrderRejectedException.PREORDER_INVALID_TIME, message);
    }

    private String germanText(Object value) {
        if (value instanceof Map<?, ?> map) {
            Object de = map.get("de");
            if (de != null) return de.toString();
            return map.values().stream().findFirst().map(Object::toString).orElse("");
        }
        return value != null ? value.toString() : "";
    }

    private OrderEntity convertToEntity(OrderRequest request){
        return OrderEntity.builder()
            .userAddress(request.getUserAddress())
            .email(request.getEmail())
            .phoneNumber(request.getPhoneNumber())
            .build();
    }
}
