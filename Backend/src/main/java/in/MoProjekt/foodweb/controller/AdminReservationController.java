package in.MoProjekt.foodweb.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import in.MoProjekt.foodweb.entity.ReservationEntity;
import in.MoProjekt.foodweb.service.ReservationService;
import lombok.AllArgsConstructor;

// Nur für Admins (siehe SecurityConfig: /api/admin/**)
@RestController
@RequestMapping("/api/admin/reservations")
@AllArgsConstructor
public class AdminReservationController {

    private final ReservationService reservationService;

    // Sortiert nach Datum und Uhrzeit; ohne from/to: heute bis heute + 60 Tage
    @GetMapping
    public List<ReservationEntity> readAll(@RequestParam(required = false) String from,
                                           @RequestParam(required = false) String to,
                                           @RequestParam(required = false) String status) {
        return reservationService.readReservations(from, to, status);
    }

    @PatchMapping("/{id}/status")
    public ReservationEntity updateStatus(@PathVariable String id, @RequestBody Map<String, String> body) {
        return reservationService.updateStatus(id, body.get("status"));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        reservationService.deleteReservation(id);
    }
}
