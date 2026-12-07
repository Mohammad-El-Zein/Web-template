import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import "./ReviewsMarquee.css";

// Foto der Person, sonst (oder wenn es nicht lädt) der erste Buchstabe
const Avatar = ({ name = "", photoUrl }) => {
  const [failed, setFailed] = useState(false);
  if (photoUrl && !failed) {
    return <img src={photoUrl} alt="" className="fx-rev-avatar" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
  }
  return <span className="fx-rev-avatar" aria-hidden="true">{name.trim().charAt(0).toUpperCase() || "?"}</span>;
};

const Stars = ({ rating }) => {
  const value = Math.min(5, Math.max(0, Math.round(Number(rating) || 0)));
  return (
    <span className="fx-rev-stars" role="img" aria-label={`${value}/5`}>
      {"★".repeat(value)}<span aria-hidden="true">{"★".repeat(5 - value)}</span>
    </span>
  );
};

// Bewertungen als Laufband (läuft von selbst, hält bei Hover an). reviews: [{ author, photoUrl, rating, text, when }]
// source "google": Hinweis "Bewertungen von Google" (Pflicht bei Google-Inhalten)
const ReviewsMarquee = ({ reviews = [], source = "own" }) => {
  const { t } = useTranslation();
  const list = reviews.filter((r) => r.text);
  if (list.length === 0) return null;

  // Genug Karten für eine volle Breite, dann einmal verdoppelt für die Endlosschleife
  const base = [];
  while (base.length < 6) base.push(...list);
  const seconds = Math.max(30, base.length * 7);

  const card = (review, i, hidden) => (
    <figure key={`${hidden ? "b" : "a"}-${i}`} className="fx-rev" aria-hidden={hidden || undefined}>
      <span className="fx-rev-q" aria-hidden="true">“</span>
      <blockquote>{review.text}</blockquote>
      <Stars rating={review.rating} />
      <figcaption>
        <Avatar name={review.author} photoUrl={review.photoUrl} />
        <span>
          <b>{review.author}</b>
          {review.when && <small>{review.when}</small>}
        </span>
      </figcaption>
    </figure>
  );

  return (
    <div className="fx-marquee">
      <div className="fx-marquee-track" style={{ "--duration": `${seconds}s` }}>
        {base.map((r, i) => card(r, i, i >= list.length))}
        {base.map((r, i) => card(r, i + base.length, true))}
      </div>
      {source === "google" && <p className="fx-marquee-note">{t("home.reviewsFromGoogle")}</p>}
    </div>
  );
};

export default ReviewsMarquee;
