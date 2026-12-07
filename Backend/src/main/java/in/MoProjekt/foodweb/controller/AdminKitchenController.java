package in.MoProjekt.foodweb.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import in.MoProjekt.foodweb.entity.OrderEntity;
import in.MoProjekt.foodweb.service.OrderService;
import lombok.AllArgsConstructor;

// Küchenansicht, nur für Admins (siehe SecurityConfig: /api/admin/**).
// Status ändern wie gehabt über PATCH /api/admin/orders/{id}/status
@RestController
@RequestMapping("/api/admin/kitchen")
@AllArgsConstructor
public class AdminKitchenController {

    private final OrderService orderService;

    @GetMapping("/orders")
    public List<OrderEntity> getKitchenOrders() {
        return orderService.getKitchenOrders();
    }
}
