package in.MoProjekt.foodweb.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import in.MoProjekt.foodweb.entity.OrderEntity;
import in.MoProjekt.foodweb.io.OrderItem;
import in.MoProjekt.foodweb.io.OrderRequest;
import in.MoProjekt.foodweb.io.PaymentResponse;
import in.MoProjekt.foodweb.repository.OrderRepository;
import in.MoProjekt.foodweb.service.OrderService;
import in.MoProjekt.foodweb.service.PaymentMethod;
import in.MoProjekt.foodweb.service.PaymentService;
import in.MoProjekt.foodweb.service.UserService;

@ExtendWith(MockitoExtension.class)
class OrderControllerTest {

    @Mock private OrderService orderService;
    @Mock private PaymentService paymentService;
    @Mock private UserService userService;
    @Mock private OrderRepository orderRepository;
    private OrderController controller;

    private final OrderRequest request = OrderRequest.builder()
            .orderedItems(List.of(OrderItem.builder().foodId("p1").quantity(1).build())).build();

    @BeforeEach
    void setUp() {
        controller = new OrderController(orderService, paymentService, userService, orderRepository);
    }

    @Test
    void cashOrderCreatesNoStripeSession() throws Exception {
        when(orderService.createOrderWithPayment(request))
                .thenReturn(OrderEntity.builder().id("o1").paymentMethod(PaymentMethod.CASH).build());

        PaymentResponse response = controller.createOrder(request);

        assertEquals("o1", response.getOrderId());
        assertNull(response.getPaymentUrl());
        verify(paymentService, never()).createPaymentLink(any());
    }

    @Test
    void cardOrderUsesStripe() throws Exception {
        OrderEntity order = OrderEntity.builder().id("o2").paymentMethod(PaymentMethod.CARD).build();
        PaymentResponse stripe = new PaymentResponse();
        stripe.setOrderId("o2");
        stripe.setPaymentUrl("https://checkout.stripe.com/c/pay/x");
        when(orderService.createOrderWithPayment(request)).thenReturn(order);
        when(paymentService.createPaymentLink(order)).thenReturn(stripe);

        assertSame(stripe, controller.createOrder(request));
    }
}
