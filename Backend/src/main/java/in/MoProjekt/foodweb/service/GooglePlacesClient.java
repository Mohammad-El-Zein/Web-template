package in.MoProjekt.foodweb.service;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// Zugang zur Google Places API (New). Ohne GOOGLE_PLACES_API_KEY ist die Funktion aus.
// Der Schlüssel wird nur im Header gesendet, nie geloggt oder zurückgegeben.
@Component
public class GooglePlacesClient {

    private static final String PLACES_URL = "https://places.googleapis.com/v1/places/";
    private static final String FIELD_MASK = "rating,userRatingCount,googleMapsUri,reviews";
    private static final Duration TIMEOUT = Duration.ofSeconds(10);

    private final String apiKey;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();

    public GooglePlacesClient(@Value("${google.places.api-key:}") String apiKey) {
        this.apiKey = apiKey;
    }

    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    // Rohes JSON des Ortes; HTTP-Status außer 200 -> IOException
    public String fetchPlace(String placeId, String lang) throws IOException, InterruptedException {
        URI uri = URI.create(PLACES_URL + URLEncoder.encode(placeId, StandardCharsets.UTF_8)
                + "?languageCode=" + URLEncoder.encode(lang, StandardCharsets.UTF_8));
        HttpRequest request = HttpRequest.newBuilder(uri)
                .timeout(TIMEOUT)
                .header("X-Goog-Api-Key", apiKey)
                .header("X-Goog-FieldMask", FIELD_MASK)
                .GET()
                .build();
        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IOException("Google Places API answered with HTTP " + response.statusCode());
        }
        return response.body();
    }
}
