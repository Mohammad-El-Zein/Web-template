package in.MoProjekt.foodweb.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import in.MoProjekt.foodweb.entity.SiteSettingsEntity;
import in.MoProjekt.foodweb.io.GoogleReviewsResponse;

@ExtendWith(MockitoExtension.class)
class GoogleReviewsServiceTest {

    private static final String PLACE_JSON = """
            {
              "rating": 4.6,
              "userRatingCount": 1234,
              "googleMapsUri": "https://maps.google.com/?cid=123",
              "reviews": [
                {
                  "rating": 5,
                  "text": { "text": "Sehr lecker!", "languageCode": "de" },
                  "originalText": { "text": "Very tasty!", "languageCode": "en" },
                  "relativePublishTimeDescription": "vor 2 Wochen",
                  "publishTime": "2026-11-20T18:04:11Z",
                  "authorAttribution": { "displayName": "Lena K.", "photoUri": "https://lh3.googleusercontent.com/a/x" }
                },
                {
                  "rating": 4,
                  "originalText": { "text": "ممتاز", "languageCode": "ar" },
                  "relativePublishTimeDescription": "vor einem Monat",
                  "publishTime": "2026-11-01T10:00:00Z",
                  "authorAttribution": { "displayName": "Omar" }
                }
              ]
            }
            """;

    @Mock private GooglePlacesClient placesClient;
    @Mock private SiteSettingsService siteSettingsService;

    private MutableClock clock;
    private SiteSettingsEntity settings;
    private GoogleReviewsService service;

    // Uhr, die der Test vorstellen kann (Cache-Dauer)
    private static class MutableClock extends Clock {
        private Instant now = Instant.parse("2026-12-06T12:00:00Z");

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    @BeforeEach
    void setUp() {
        clock = new MutableClock();
        settings = SiteSettingsDefaults.create(2026);
        settings.getGoogleReviews().setEnabled(true);
        settings.getGoogleReviews().setPlaceId("ChIJabc123");
        lenient().when(siteSettingsService.getSettings()).thenReturn(settings);
        lenient().when(placesClient.isConfigured()).thenReturn(true);
        service = new GoogleReviewsService(placesClient, siteSettingsService, clock);
    }

    @Test
    void placeIsMappedToOurFormat() throws Exception {
        when(placesClient.fetchPlace("ChIJabc123", "de")).thenReturn(PLACE_JSON);

        GoogleReviewsResponse reviews = service.getReviews("de").orElseThrow();

        assertEquals(4.6, reviews.getRating(), 0.0001);
        assertEquals(1234, reviews.getTotal());
        assertEquals("https://maps.google.com/?cid=123", reviews.getMapsUrl());
        assertEquals(2, reviews.getReviews().size());
        GoogleReviewsResponse.Review first = reviews.getReviews().get(0);
        assertEquals("Lena K.", first.getAuthor());
        assertEquals("https://lh3.googleusercontent.com/a/x", first.getAuthorPhotoUrl());
        assertEquals(5, first.getRating());
        assertEquals("Sehr lecker!", first.getText());
        assertEquals("vor 2 Wochen", first.getRelativeTime());
        assertEquals("2026-11-20T18:04:11Z", first.getPublishTime());
        // Ohne übersetzten Text -> Originaltext, fehlendes Foto -> ""
        GoogleReviewsResponse.Review second = reviews.getReviews().get(1);
        assertEquals("ممتاز", second.getText());
        assertEquals("", second.getAuthorPhotoUrl());
    }

    @Test
    void placeWithoutRatingOrReviews() throws Exception {
        when(placesClient.fetchPlace("ChIJabc123", "en")).thenReturn("{}");

        GoogleReviewsResponse reviews = service.getReviews("en").orElseThrow();

        assertNull(reviews.getRating());
        assertEquals(0, reviews.getTotal());
        assertTrue(reviews.getReviews().isEmpty());
    }

    @Test
    void notConfiguredGivesNothing() throws Exception {
        when(placesClient.isConfigured()).thenReturn(false);
        assertTrue(service.getReviews("de").isEmpty());

        when(placesClient.isConfigured()).thenReturn(true);
        settings.getGoogleReviews().setEnabled(false);
        assertTrue(service.getReviews("de").isEmpty());

        settings.getGoogleReviews().setEnabled(true);
        settings.getGoogleReviews().setPlaceId(" ");
        assertTrue(service.getReviews("de").isEmpty());

        verify(placesClient, never()).fetchPlace(any(), any());
    }

    @Test
    void resultIsCachedPerLanguageForSixHours() throws Exception {
        when(placesClient.fetchPlace("ChIJabc123", "de")).thenReturn(PLACE_JSON);
        when(placesClient.fetchPlace("ChIJabc123", "ar")).thenReturn("{\"rating\": 4.0}");

        GoogleReviewsResponse first = service.getReviews("de").orElseThrow();
        clock.now = clock.now.plus(Duration.ofHours(5));
        assertSame(first, service.getReviews("de").orElseThrow());
        assertEquals(4.0, service.getReviews("ar").orElseThrow().getRating(), 0.0001);
        verify(placesClient, times(1)).fetchPlace("ChIJabc123", "de");

        // Nach 6 Stunden neu laden
        clock.now = clock.now.plus(Duration.ofHours(1));
        service.getReviews("de");
        verify(placesClient, times(2)).fetchPlace("ChIJabc123", "de");
    }

    @Test
    void unknownLanguageFallsBackToGerman() throws Exception {
        when(placesClient.fetchPlace("ChIJabc123", "de")).thenReturn(PLACE_JSON);
        assertTrue(service.getReviews("xx").isPresent());
    }

    @Test
    void errorServesLastCachedValueOrNothing() throws Exception {
        when(placesClient.fetchPlace("ChIJabc123", "de"))
                .thenReturn(PLACE_JSON)
                .thenThrow(new IOException("Google Places API answered with HTTP 503"));
        when(placesClient.fetchPlace("ChIJabc123", "en"))
                .thenThrow(new IOException("Google Places API answered with HTTP 403"));

        GoogleReviewsResponse cached = service.getReviews("de").orElseThrow();
        clock.now = clock.now.plus(Duration.ofHours(7));
        assertSame(cached, service.getReviews("de").orElseThrow());

        // Nichts im Cache -> 204
        assertTrue(service.getReviews("en").isEmpty());
    }
}
