package in.MoProjekt.foodweb.io;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

// Google-Bewertungen des Restaurants (Places API), fehlende Texte = ""
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class GoogleReviewsResponse {
    // Durchschnitt, null wenn Google noch keinen hat
    private Double rating;
    private int total;
    private String mapsUrl;
    private List<Review> reviews;

    @Data
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class Review {
        private String author;
        private String authorPhotoUrl;
        private int rating;
        private String text;
        // z. B. "vor 2 Wochen" (in der angefragten Sprache)
        private String relativeTime;
        // ISO-8601, z. B. "2026-11-20T18:04:11Z"
        private String publishTime;
    }
}
