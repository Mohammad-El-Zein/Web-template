package in.MoProjekt.foodweb.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import in.MoProjekt.foodweb.io.GoogleReviewsResponse;
import in.MoProjekt.foodweb.service.GoogleReviewsService;
import lombok.AllArgsConstructor;

// Öffentlich lesbar (siehe SecurityConfig: GET /api/reviews/google)
@RestController
@RequestMapping("/api/reviews/google")
@AllArgsConstructor
public class GoogleReviewsController {

    private final GoogleReviewsService googleReviewsService;

    // 204 = nicht eingerichtet oder Google gerade nicht erreichbar (und nichts im Cache)
    @GetMapping
    public ResponseEntity<GoogleReviewsResponse> readGoogleReviews(@RequestParam(defaultValue = "de") String lang) {
        return googleReviewsService.getReviews(lang)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }
}
