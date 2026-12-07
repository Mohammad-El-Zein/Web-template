import axios from "axios";
import { API_URL } from "../config";

// Sichtbare Bewertungen, sortiert; Text nur in der gewünschten Sprache, z. B. { "ar": "..." }
export const fetchReviews = async (lang) => {
  const response = await axios.get(`${API_URL}/reviews`, { params: { lang } });
  return response.data;
};

// Google-Bewertungen über das Backend (Places API). null, wenn nichts eingerichtet ist (Antwort 204) oder bei Fehlern.
// Antwort: { rating, total, mapsUrl, reviews: [{ author, authorPhotoUrl, rating, text, relativeTime, publishTime }] }
export const fetchGoogleReviews = async (lang) => {
  try {
    const response = await axios.get(`${API_URL}/reviews/google`, { params: { lang } });
    return response.status === 200 && response.data && typeof response.data === "object" ? response.data : null;
  } catch {
    return null;
  }
};
