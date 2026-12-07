package in.MoProjekt.foodweb.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import in.MoProjekt.foodweb.io.ReservationRequest;
import in.MoProjekt.foodweb.io.ReservationResponse;
import in.MoProjekt.foodweb.io.ReservationSlotsResponse;
import in.MoProjekt.foodweb.service.RateLimiter;
import in.MoProjekt.foodweb.service.ReservationService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.AllArgsConstructor;

// Öffentlich ohne Login (siehe SecurityConfig: /api/reservations)
@RestController
@RequestMapping("/api/reservations")
@AllArgsConstructor
public class ReservationController {

    // Schutz vor Spam: höchstens 10 Reservierungen pro Stunde und IP
    private static final int LIMIT_PER_HOUR = 10;

    private final ReservationService reservationService;
    private final RateLimiter rateLimiter;

    @GetMapping("/slots")
    public ReservationSlotsResponse slots(@RequestParam(required = false) String date) {
        return reservationService.getSlots(date);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ReservationResponse create(@RequestBody ReservationRequest request, HttpServletRequest httpRequest) {
        if (!rateLimiter.tryAcquire("reservation:" + clientIp(httpRequest), LIMIT_PER_HOUR)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests");
        }
        return reservationService.createReservation(request);
    }

    // Railway steht als Proxy davor, daher die echte IP aus dem Header lesen (wie im AiController)
    private String clientIp(HttpServletRequest request) {
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String[] parts = forwarded.split(",");
            return parts[parts.length - 1].trim();
        }
        return request.getRemoteAddr();
    }
}
