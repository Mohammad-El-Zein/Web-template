import React, { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { StoreContext } from "../../context/StoreContext";
import { useCategories } from "../../context/categoriesContext";
import { localized } from "../../util/settings";
import { useRestaurant } from "../../util/useRestaurant";
import FannedCarousel from "../../components/FannedCarousel/FannedCarousel";
import AboutSlideshow from "../../components/AboutSlideshow/AboutSlideshow";
import HoursList from "../../components/HoursList/HoursList";
import ReviewsSlider from "../../components/ReviewsSlider/ReviewsSlider";
import FoodImage from "../../components/FoodImage/FoodImage";
import { fetchReviews } from "../../service/reviewService";
import { useReveal } from "../../util/useReveal";
import { tiltHandlers } from "../../util/tilt";
import "./Home.css";

const POPULAR_COUNT = 8;

// Startseite: Startbild mit Pizzafoto, beliebte Gerichte, Kategorien, Über uns, Öffnungszeiten & Kontakt, Bewertungen
const Home = () => {
  const { t } = useTranslation();
  const { foodList } = useContext(StoreContext);
  const { categories } = useCategories();
  const r = useRestaurant();
  const { settings, lang } = r;
  const [heroFailed, setHeroFailed] = useState(false);
  const [reviews, setReviews] = useState([]);
  // Handy/Tablet: erst nur ein paar Kategorien, der Rest per Knopf
  const [allCategories, setAllCategories] = useState(false);

  // Bewertungen aus dem Admin-Panel in der aktuellen Sprache; bei Fehlern bleibt der Bereich ausgeblendet
  useEffect(() => {
    let cancelled = false;
    fetchReviews(lang)
      .then((list) => { if (!cancelled) setReviews(Array.isArray(list) ? list : []); })
      .catch(() => { if (!cancelled) setReviews([]); });
    return () => { cancelled = true; };
  }, [lang]);
  const arrow = lang === "ar" ? "bi-arrow-left" : "bi-arrow-right";

  const heroTitle = localized(settings.heroTitle, lang) || r.name;
  const subtitle = localized(settings.heroSubtitle, lang);
  const heroImage = !heroFailed && settings.heroImageUrl;
  // Letztes Wort der Überschrift in der Akzentfarbe
  const titleWords = heroTitle.trim().split(/\s+/);
  const titleEnd = titleWords.length > 1 ? titleWords.pop() : "";
  // Kleine Zeile über der Überschrift: Name des Restaurants
  const kicker = r.name;
  const features = (settings.features || []).filter((f) => localized(f?.title, lang) || localized(f?.text, lang));

  // Über uns: eigener Titel als Überschrift, sonst wird der erste Satz des Textes zur Überschrift
  const ownTitle = r.aboutTitle && r.aboutTitle.trim().toLowerCase() !== t("about.title").toLowerCase();
  const [firstSentence, ...moreSentences] = (r.aboutText || "").split(/(?<=[.!?؟])\s+/);
  const aboutLead = ownTitle ? r.aboutTitle : firstSentence || r.aboutTitle;
  const aboutRest = ownTitle ? r.aboutText : moreSentences.join(" ");
  const showAbout = r.aboutText || r.aboutImages.length > 0;

  const contactItems = [
    r.phoneHref && { key: "call", label: t("home.call"), value: r.contact.phone, href: `tel:${r.phoneHref}`, ltr: true },
    r.contact.email && { key: "write", label: t("home.write"), value: r.contact.email, href: `mailto:${r.contact.email}` },
    r.contact.address && { key: "route", label: r.mapsUrl ? t("home.route") : t("contactInfo.address"), value: r.contact.address, href: r.mapsUrl },
  ].filter(Boolean);

  useReveal([foodList.length, categories.length, reviews.length, showAbout, r.hasHours]);

  return (
    <main className="fx-home">
      {/* ---------- Startbild: echtes Foto, Pizza rechts, Text links ---------- */}
      <section className={`fx-hero ${heroImage ? "has-photo" : ""}`}>
        {heroImage && <img src={heroImage} alt="" className="fx-hero-img" onError={() => setHeroFailed(true)} />}
        <div className="fx-hero-shade" aria-hidden="true"></div>
        <div className="fx-wrap fx-hero-grid">
          <div className="fx-hero-content">
            {kicker && <p className="fx-kicker">{kicker}</p>}
            <h1 className="fx-hero-title">
              {titleWords.join(" ")}
              {titleEnd && <> <span className="fx-hero-accent">{titleEnd}</span></>}
            </h1>
            {r.slogan && <p className="fx-hero-lead">{r.slogan}</p>}
            <div className="fx-hero-actions">
              <Link to="/explore" className="fx-btn fx-btn-primary on-photo">{t("home.orderNow")}</Link>
              {r.phoneHref && (
                <a href={`tel:${r.phoneHref}`} className="fx-hero-phone" dir="ltr">
                  <i className="bi bi-telephone-fill" aria-hidden="true"></i>
                  {r.contact.phone}
                </a>
              )}
              {categories.length > 0 && (
                <a href="#menu" className="fx-link fx-link-light">
                  {t("home.seeMenu")} <i className={`bi ${arrow}`} aria-hidden="true"></i>
                </a>
              )}
            </div>
            {r.hasHours && (
              <p className={`fx-hero-hours ${r.isOpenNow ? "is-open" : ""}`}>
                <span dir="ltr">{r.todaySlots ? `${t("home.today")} ${r.todaySlots}` : t("home.closedToday")}</span>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ---------- Vorteile aus den Einstellungen ---------- */}
      {features.length > 0 && (
        <section className="fx-features" aria-label={heroTitle} data-reveal>
          <div className="fx-wrap fx-features-grid">
            {features.map((feature, i) => (
              <div className="fx-feature" key={i}>
                {feature.imageUrl && <FoodImage src={feature.imageUrl} alt="" className="fx-feature-img" />}
                <div>
                  <h3 className="fx-feature-title">{localized(feature.title, lang)}</h3>
                  <p className="fx-feature-text">{localized(feature.text, lang)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ---------- Beliebte Gerichte ---------- */}
      {foodList.length > 0 && (
        <section className="fx-section fx-popular">
          <div className="fx-wrap fx-head" data-reveal>
            <div>
              <span className="fx-tag">{t("home.popularTag")}</span>
              <h2 className="fx-h2">{t("home.popularTitle")}</h2>
            </div>
            {subtitle && <p className="fx-note fx-popular-note">{subtitle}</p>}
          </div>
          <div data-reveal>
            <FannedCarousel foods={foodList.slice(0, POPULAR_COUNT)} />
          </div>
        </section>
      )}

      {/* ---------- Kategorien ---------- */}
      {categories.length > 0 && (
        <section className="fx-section fx-categories" id="menu">
          <div className="fx-wrap">
            <div className="fx-head" data-reveal>
              <div>
                <span className="fx-tag">{t("home.categoriesTag")}</span>
                <h2 className="fx-h2">{t("home.categoriesTitle")}</h2>
              </div>
              <Link to="/explore" state={{ category: "All" }} className="fx-link">
                {t("home.fullMenu")} <i className={`bi ${arrow}`} aria-hidden="true"></i>
              </Link>
            </div>
            <div id="fx-category-tiles" className={`fx-tiles ${allCategories ? "" : "is-collapsed"}`}>
              {categories.map((category, i) => (
                <Link
                  key={category.id}
                  to="/explore"
                  state={{ category: category.id }}
                  className={`fx-tile ${i === 0 ? "is-feature" : ""}`}
                  data-reveal
                  style={{ "--i": Math.min(i, 8) }}
                  {...tiltHandlers}
                >
                  <span className="fx-tile-count">
                    {t("home.dishCount", { count: foodList.filter((f) => f.categoryId === category.id).length })}
                  </span>
                  {category.imageUrl && <FoodImage src={category.imageUrl} alt="" loading="lazy" />}
                  <span className="fx-tile-name">{localized(category.name, lang)}</span>
                </Link>
              ))}
            </div>
            {categories.length > 5 && (
              <button
                type="button"
                className="fx-btn fx-btn-outline fx-tiles-more"
                aria-expanded={allCategories}
                aria-controls="fx-category-tiles"
                onClick={() => setAllCategories((open) => !open)}
              >
                {allCategories ? t("home.lessCategories") : t("home.allCategories", { count: categories.length })}
                <i className={`bi ${allCategories ? "bi-chevron-up" : "bi-chevron-down"}`} aria-hidden="true"></i>
              </button>
            )}
          </div>
        </section>
      )}

      {/* ---------- Über uns ---------- */}
      {showAbout && (
        <section className={`fx-about ${r.aboutImages.length ? "" : "no-photo"}`} data-reveal>
          {r.aboutImages.length > 0 && <AboutSlideshow images={r.aboutImages} alt={r.aboutTitle || r.name} className="fx-about-photo" />}
          <div className="fx-about-panel">
            <span className="fx-tag fx-tag-outline">{t("about.title")}</span>
            {aboutLead && <h2 className="fx-h2">{aboutLead}</h2>}
            {aboutRest && <p className="fx-pre">{aboutRest}</p>}
            <p className="fx-signature">— {t("home.team", { name: r.name })}</p>
            <Link to="/about" className="fx-link">
              {t("home.aboutMore")} <i className={`bi ${arrow}`} aria-hidden="true"></i>
            </Link>
          </div>
        </section>
      )}

      {/* ---------- Öffnungszeiten & Kontakt ---------- */}
      {(r.hasHours || contactItems.length > 0) && (
        <section className="fx-section fx-visit" id="visit">
          <div className="fx-wrap">
            {r.hasHours && (
              <div className="fx-visit-grid" data-reveal>
                <div>
                  <span className="fx-tag">{t("home.today")}</span>
                  <p className="fx-today" dir={r.todaySlots ? "ltr" : undefined}>
                    {r.todaySlots
                      ? r.todaySlots.split(", ").map((slot) => <span key={slot}>{slot}</span>)
                      : t("hours.closed")}
                  </p>
                  <p className={`fx-status ${r.isOpenNow ? "is-open" : ""}`}>
                    {r.isOpenNow ? t("home.openNow") : t("home.closedNow")}
                  </p>
                </div>
                <div>
                  <p className="fx-label fx-label-muted">{t("hours.title")}</p>
                  <HoursList days={r.days} />
                </div>
              </div>
            )}

            {contactItems.length > 0 && (
              <div className="fx-contact-row" data-reveal>
                {contactItems.map((item) => {
                  const content = (
                    <>
                      <span className="fx-label">{item.label}</span>
                      <strong className="fx-pre" dir={item.ltr ? "ltr" : undefined}>{item.value}</strong>
                    </>
                  );
                  return item.href
                    ? <a key={item.key} href={item.href} {...(item.key === "route" ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{content}</a>
                    : <div key={item.key}>{content}</div>;
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ---------- Bewertungen (ohne sichtbare Bewertungen ausgeblendet) ---------- */}
      <ReviewsSlider reviews={reviews} />
    </main>
  );
};

export default Home;
