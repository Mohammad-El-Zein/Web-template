package in.MoProjekt.foodweb.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import in.MoProjekt.foodweb.entity.SiteSettingsEntity.GoogleReviews;
import in.MoProjekt.foodweb.io.GoogleReviewsResponse;

// Google-Bewertungen über die Places API, 6 Stunden pro Sprache im Speicher zwischengespeichert
@Service
public class GoogleReviewsService {

    private static final Duration CACHE_DURATION = Duration.ofHours(6);
    private static final String DEFAULT_LANGUAGE = "de";

    private final GooglePlacesClient placesClient;
    private final SiteSettingsService siteSettingsService;
    private final Clock clock;
    private final ObjectMapper mapper = new ObjectMapper();
    // Schlüssel: placeId + Sprache
    private final Map<String, Cached> cache = new ConcurrentHashMap<>();

    private record Cached(GoogleReviewsResponse reviews, Instant loadedAt) {
    }

    public GoogleReviewsService(GooglePlacesClient placesClient, SiteSettingsService siteSettingsService, Clock clock) {
        this.placesClient = placesClient;
        this.siteSettingsService = siteSettingsService;
        this.clock = clock;
    }

    // Leer = nicht eingerichtet, oder Google nicht erreichbar und nichts im Cache (Antwort 204)
    public Optional<GoogleReviewsResponse> getReviews(String lang) {
        GoogleReviews config = siteSettingsService.getSettings().getGoogleReviews();
        if (!placesClient.isConfigured() || config == null || !Boolean.TRUE.equals(config.getEnabled())
                || config.getPlaceId() == null || config.getPlaceId().isBlank()) {
            return Optional.empty();
        }
        // Nur unterstützte Sprachen, damit der Cache nicht mit beliebigen Werten wächst
        String language = SiteSettingsServiceImpl.SUPPORTED_LANGUAGES.contains(lang) ? lang : DEFAULT_LANGUAGE;
        String placeId = config.getPlaceId().trim();
        String key = placeId + "|" + language;
        Instant now = clock.instant();
        Cached cached = cache.get(key);
        if (cached != null && now.isBefore(cached.loadedAt().plus(CACHE_DURATION))) {
            return Optional.of(cached.reviews());
        }
        try {
            GoogleReviewsResponse reviews = map(mapper.readTree(placesClient.fetchPlace(placeId, language)));
            cache.put(key, new Cached(reviews, now));
            return Optional.of(reviews);
        } catch (Exception ex) {
            if (ex instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            // Bei Fehlern den letzten Stand weiter ausliefern
            System.out.println("Google reviews could not be loaded: " + ex.getMessage());
            return cached == null ? Optional.empty() : Optional.of(cached.reviews());
        }
    }

    // Antwort der Places API (New) in unser Format übersetzen
    static GoogleReviewsResponse map(JsonNode place) {
        List<GoogleReviewsResponse.Review> reviews = new ArrayList<>();
        for (JsonNode review : place.path("reviews")) {
            String text = review.path("text").path("text").asText("");
            if (text.isBlank()) {
                text = review.path("originalText").path("text").asText("");
            }
            JsonNode author = review.path("authorAttribution");
            reviews.add(GoogleReviewsResponse.Review.builder()
                    .author(author.path("displayName").asText(""))
                    .authorPhotoUrl(author.path("photoUri").asText(""))
                    .rating(review.path("rating").asInt(0))
                    .text(text)
                    .relativeTime(review.path("relativePublishTimeDescription").asText(""))
                    .publishTime(review.path("publishTime").asText(""))
                    .build());
        }
        return GoogleReviewsResponse.builder()
                .rating(place.hasNonNull("rating") ? place.get("rating").asDouble() : null)
                .total(place.path("userRatingCount").asInt(0))
                .mapsUrl(place.path("googleMapsUri").asText(""))
                .reviews(reviews)
                .build();
    }
}
