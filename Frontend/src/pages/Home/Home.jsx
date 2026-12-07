import React, { useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { useTranslation } from "react-i18next";
import { StoreContext } from "../../context/StoreContext";
import { useCategories } from "../../context/categoriesContext";
import { localized } from "../../util/settings";
import { useRestaurant } from "../../util/useRestaurant";
import { useReveal } from "../../util/useReveal";
import { formatPrice } from "../../util/format";
import { fetchGoogleReviews, fetchReviews } from "../../service/reviewService";
import FoodImage from "../../components/FoodImage/FoodImage";
import ReservationPanel from "../../components/ReservationForm/ReservationPanel";
import ReviewsMarquee from "../../components/ReviewsMarquee/ReviewsMarquee";
import { ArabicLine, ArchLines, Ornament, Separator, SplitTitle } from "../../components/Orient/Orient";
import "./Home.css";

const MENU_COUNT = 4;

// Zierzeilen über den Überschriften (arabisch, in allen Sprachen gleich)
const AR = {
  hello: "أهلاً وسهلاً",
  order: "اطلب الآن",
  menu: "قائمة الطعام",
  reviews: "آراء ضيوفنا",
  visit: "زورونا",
};

const Icon = ({ name }) => <i className={`bi ${name}`} aria-hidden="true"></i>;

// Startseite im orientalischen Stil: schwarzer Startbereich mit Torbogen, darunter durchgehend Weiß
// mit schwarzen Inseln (Bestellarten, Speisekarte, Reservierung, Bewertungen, Besuch)
const Home = () => {
  const { t } = useTranslation();
  const { foodList, increaseQty, quantities } = useContext(StoreContext);
  const { categories } = useCategories();
  const r = useRestaurant();
  const { settings, lang } = r;
  const ordering = settings.ordering;
  const [ownReviews, setOwnReviews] = useState([]);
  const [google, setGoogle] = useState(null);
  const [menuTab, setMenuTab] = useState("popular");
  const [heroFailed, setHeroFailed] = useState(false);

  // Google-Bewertungen (wenn eingerichtet), sonst die eigenen aus dem Admin-Panel
  useEffect(() => {
    let cancelled = false;
    fetchGoogleReviews(lang).then((data) => { if (!cancelled) setGoogle(data); });
    fetchReviews(lang)
      .then((list) => { if (!cancelled) setOwnReviews(Array.isArray(list) ? list : []); })
      .catch(() => { if (!cancelled) setOwnReviews([]); });
    return () => { cancelled = true; };
  }, [lang]);

  const arrow = lang === "ar" ? "bi-arrow-left" : "bi-arrow-right";
  const heroTitle = localized(settings.heroTitle, lang) || r.name;
  const subtitle = localized(settings.heroSubtitle, lang);
  const features = (settings.features || [])
    .map((f) => ({ title: localized(f?.title, lang), text: localized(f?.text, lang) }))
    .filter((f) => f.title || f.text);
  const googleRating = google?.rating ? Number(google.rating) : 0;
  const ratingText = googleRating.toLocaleString(lang === "ar" ? "ar-u-nu-latn" : lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const facts = [
    googleRating > 0 && { key: "google", title: ratingText, stars: true, text: t("home.onGoogle") },
    ...features.slice(0, googleRating > 0 ? 2 : 3).map((f, i) => ({ key: `f${i}`, ...f })),
  ].filter(Boolean);
  // Dritter Vorteil als Schild am Torbogen, wenn oben nur zwei Platz haben
  const badge = googleRating > 0 ? features[2] : null;
  const showReservations = settings.reservations?.enabled;

  // Gerichte für die Speisekarte: "Beliebt" = je das erste Gericht der ersten Kategorien
  const menuTabs = categories.slice(0, 4);
  const shownDishes = useMemo(() => {
    if (menuTab !== "popular") return foodList.filter((f) => f.categoryId === menuTab).slice(0, MENU_COUNT);
    const picks = categories.map((c) => foodList.find((f) => f.categoryId === c.id)).filter(Boolean);
    const rest = foodList.filter((f) => !picks.includes(f));
    return [...picks, ...rest].slice(0, MENU_COUNT);
  }, [menuTab, foodList, categories]);
  // Gericht für die Karte "Hunger bekommen?": eines mit Foto, das oben nicht gezeigt wird
  const hungryDish = foodList.find((f) => f.imageUrl && !shownDishes.includes(f)) || foodList.find((f) => f.imageUrl);

  // Öffnungszeiten kurz: "Täglich 11:00–23:00", sonst heute
  const slotTexts = r.days.map((d) => d.slots);
  const sameEveryDay = slotTexts.every((s) => s && s === slotTexts[0]);
  const hoursText = sameEveryDay
    ? t("home.daily", { slots: slotTexts[0] })
    : r.todaySlots ? `${t("home.today")} ${r.todaySlots}` : t("home.closedToday");
  const addressLine = (r.contact.address || "").split("\n").map((l) => l.trim()).filter(Boolean).join(", ");

  const modes = [
    ordering.pickupEnabled && {
      key: "pickup", icon: "bi-bag", title: t("home.modePickup"), text: t("home.modePickupText"),
      meta: t("home.modePickupMeta", { minutes: ordering.preparationMinutes }),
    },
    ordering.deliveryEnabled && {
      key: "delivery", icon: "bi-bicycle", title: t("home.modeDelivery"), text: t("home.modeDeliveryText"), highlight: true,
      meta: ordering.minOrderAmount > 0
        ? t("home.modeDeliveryMin", { amount: formatPrice(ordering.minOrderAmount, lang) })
        : ordering.deliveryFee > 0 ? t("home.modeDeliveryFee", { fee: formatPrice(ordering.deliveryFee, lang) }) : t("home.modeDeliveryFree"),
    },
    ordering.preorderEnabled && {
      key: "preorder", icon: "bi-clock", title: t("home.modePreorder"), text: t("home.modePreorderText"),
      meta: ordering.preorderDaysAhead > 0 ? t("home.modePreorderMeta", { count: ordering.preorderDaysAhead }) : t("home.modePreorderToday"),
    },
  ].filter(Boolean);
  const payments = [
    ...(ordering.cardEnabled ? ["Visa", "Mastercard", "Apple Pay", "Google Pay"] : []),
    ...(ordering.cashEnabled ? [t("home.cash")] : []),
  ];

  const add = (food) => {
    increaseQty(food.id);
    toast.success(t("messages.addedToCart"), { autoClose: 2000 });
  };

  const fromGoogle = Boolean(google?.reviews?.length);
  const reviews = fromGoogle
    ? google.reviews.map((rv) => ({ author: rv.author, photoUrl: rv.authorPhotoUrl, rating: rv.rating, text: rv.text, when: rv.relativeTime }))
    : ownReviews.map((rv) => ({ author: rv.authorName, photoUrl: rv.photoUrl, rating: rv.rating, text: localized(rv.text, lang), when: "" }));

  useReveal([foodList.length, categories.length, reviews.length]);

  return (
    <main className="fx-home">
      {/* ---------- Start: schwarz, Torbogen mit Gericht ---------- */}
      <section className="fx-hero">
        <div className="fx-hero-pat fx-star-pat" aria-hidden="true"></div>
        <div className="fx-wrap fx-hero-grid">
          <div className="fx-hero-text">
            <ArabicLine className="fx-hero-hello fx-enter">{AR.hello}</ArabicLine>
            <h1 className="fx-hero-title fx-enter fx-d2"><SplitTitle text={heroTitle} /></h1>
            {r.slogan && <p className="fx-hero-lead fx-enter fx-d3">{r.slogan}</p>}
            <div className="fx-hero-actions fx-enter fx-d3">
              <Link to="/explore" className="fx-btn fx-btn-gold">
                {t("home.orderNow")} <Icon name={arrow} />
              </Link>
              {showReservations ? (
                <Link to="/reservieren" className="fx-btn fx-btn-line">{t("home.reserveTable")}</Link>
              ) : r.phoneHref ? (
                <a href={`tel:${r.phoneHref}`} className="fx-btn fx-btn-line" dir="ltr"><Icon name="bi-telephone" /> {r.contact.phone}</a>
              ) : null}
            </div>
            {facts.length > 0 && (
              <div className="fx-facts fx-enter fx-d4">
                {facts.map((f) => (
                  <div key={f.key}>
                    <strong>
                      {f.title}
                      {f.stars && <span className="fx-hero-stars" aria-hidden="true"> ★★★★★</span>}
                    </strong>
                    {f.text}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="fx-stage fx-enter fx-d2" aria-hidden="true">
            <div className="fx-archbox">
              <ArchLines className="fx-lines-outer" />
              <ArchLines />
              <div className="fx-archbox-in fx-arch">
                <div className="fx-archbox-pat fx-star-pat"></div>
                <svg className="fx-rosette" viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth=".8">
                  <rect x="40" y="40" width="120" height="120" />
                  <rect x="40" y="40" width="120" height="120" transform="rotate(45 100 100)" />
                  <rect x="62" y="62" width="76" height="76" />
                  <rect x="62" y="62" width="76" height="76" transform="rotate(45 100 100)" />
                  <circle cx="100" cy="100" r="96" />
                  <circle cx="100" cy="100" r="86" strokeDasharray="2 5" />
                  <circle cx="100" cy="100" r="30" />
                </svg>
                <svg className="fx-lantern" viewBox="0 0 60 160" fill="none" stroke="var(--accent-on-dark)" strokeWidth="1.4">
                  <line x1="30" y1="0" x2="30" y2="40" />
                  <circle cx="30" cy="44" r="4" />
                  <path d="M17 62 Q30 44 43 62 Z" fill="var(--accent)" />
                  <ellipse cx="30" cy="86" rx="13" ry="20" fill="rgba(255,196,96,.55)" stroke="none" />
                  <path d="M15 64 H45 L49 78 L45 110 H15 L11 78 Z" fill="rgba(255,206,120,.12)" />
                  <path d="M15 64 L30 110 M45 64 L30 110 M11 78 H49" opacity=".55" />
                  <path d="M17 110 H43 L37 121 H23 Z" fill="var(--accent)" />
                  <line x1="30" y1="121" x2="30" y2="132" />
                </svg>
              </div>
              {settings.heroImageUrl && !heroFailed && (
                <img className="fx-plate" src={settings.heroImageUrl} alt="" onError={() => setHeroFailed(true)} />
              )}
              {r.hasHours && (
                <div className="fx-hero-tag fx-tag-open">
                  <b className={r.isOpenNow ? "is-open" : ""}>{r.isOpenNow ? t("home.openNow") : t("home.closedNow")}</b>
                  <span dir="ltr">{r.todaySlots ? `${t("home.today")} ${r.todaySlots}` : t("home.closedToday")}</span>
                </div>
              )}
              {badge && (
                <div className="fx-hero-tag fx-tag-badge">
                  <span className="fx-tag-icon"><Icon name="bi-fire" /></span>
                  <div><b>{badge.title}</b><span>{badge.text}</span></div>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="fx-arcade" style={{ "--c": "var(--fx-bg)" }} aria-hidden="true"></div>
      </section>

      {/* ---------- Bestellarten ---------- */}
      {modes.length > 0 && (
        <section className="fx-block" id="bestellen">
          <div className="fx-wrap">
            <div className="fx-title" data-reveal>
              <ArabicLine>{AR.order}</ArabicLine>
              <h2 className="fx-h2"><SplitTitle text={t("home.orderTitle")} /></h2>
              {subtitle && <p className="fx-sub">{subtitle}</p>}
              <Ornament />
            </div>
            <div className={`fx-modes count-${modes.length}`}>
              {modes.map((m, i) => (
                <Link key={m.key} to="/explore" className="fx-mode-wrap" data-reveal style={{ "--i": i }}>
                  <ArchLines />
                  <div className={`fx-mode fx-arch ${m.highlight ? "is-dark" : ""}`}>
                    <span className="fx-mode-icon"><Icon name={m.icon} /></span>
                    <h3>{m.title}</h3>
                    <p>{m.text}</p>
                    <span className="fx-mode-meta">{m.meta}</span>
                  </div>
                </Link>
              ))}
            </div>
            {payments.length > 0 && (
              <div className="fx-pay" data-reveal>
                <span>{t("home.payWith")}</span>
                {payments.map((p) => <span key={p} className="fx-pay-badge">{p}</span>)}
              </div>
            )}
          </div>
        </section>
      )}

      <Separator />

      {/* ---------- Speisekarte ---------- */}
      {foodList.length > 0 && (
        <section className="fx-block" id="speisekarte">
          <div className="fx-wrap">
            <div className="fx-menu-head" data-reveal>
              <div>
                <ArabicLine>{AR.menu}</ArabicLine>
                <h2 className="fx-h2">{t("home.menuTitle")}</h2>
              </div>
              {menuTabs.length > 1 && (
                <div className="fx-chips" role="group" aria-label={t("home.menuTitle")}>
                  {[{ id: "popular", label: t("home.popular") }, ...menuTabs.map((c) => ({ id: c.id, label: localized(c.name, lang) }))].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className={menuTab === tab.id ? "is-on" : ""}
                      aria-pressed={menuTab === tab.id}
                      onClick={() => setMenuTab(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="fx-dishes">
              {shownDishes.map((food) => {
                const name = localized(food.name, lang);
                const qty = quantities[food.id] || 0;
                return (
                  <article key={food.id} className="fx-dish">
                    <Link to={`/food/${food.id}`} className="fx-window" aria-label={name}>
                      <div className="fx-window-in fx-arch"></div>
                      <ArchLines />
                      {food.imageUrl && <FoodImage src={food.imageUrl} alt="" loading="lazy" />}
                    </Link>
                    <h3><Link to={`/food/${food.id}`}>{name}</Link></h3>
                    <p>{localized(food.description, lang)}</p>
                    <div className="fx-dish-row">
                      <span className="fx-dish-price">{formatPrice(food.price, lang)}</span>
                      <button type="button" className="fx-dish-add" onClick={() => add(food)} aria-label={`${name}: ${t("card.addToCart")}`}>
                        {qty > 0 ? <span className="fx-num">{qty}</span> : <Icon name="bi-plus-lg" />}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="fx-more">
              <Link to="/explore" className="fx-btn fx-btn-outline">
                {t("home.fullMenu")} <Icon name={arrow} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ---------- Reservierung: schwarze Karte ---------- */}
      {showReservations && (
        <section className="fx-block fx-res" id="reservieren">
          <div className="fx-wrap">
            <ReservationPanel />
          </div>
        </section>
      )}

      {/* ---------- Bewertungen ---------- */}
      {reviews.length > 0 && (
        <section className="fx-block fx-reviews" id="bewertungen">
          <div className="fx-wrap">
            <div className="fx-title" data-reveal>
              <ArabicLine>{AR.reviews}</ArabicLine>
              <h2 className="fx-h2"><SplitTitle text={t("home.reviewsTitle")} /></h2>
              {googleRating > 0 && (
                <a className="fx-score" href={google.mapsUrl || r.mapsUrl || undefined} target="_blank" rel="noopener noreferrer">
                  <span className="fx-score-g" aria-hidden="true">
                    <svg width="24" height="24" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>
                  </span>
                  <b>{ratingText}</b>
                  <span>
                    <span className="fx-score-stars" aria-hidden="true">★★★★★</span>
                    <small>{t("home.googleCount", { count: Number(google.total) || 0 })}</small>
                  </span>
                </a>
              )}
            </div>
          </div>
          <ReviewsMarquee reviews={reviews} source={fromGoogle ? "google" : "own"} />
        </section>
      )}

      <Separator />

      {/* ---------- Besuch ---------- */}
      <section className="fx-block fx-visit" id="kontakt">
        <div className="fx-wrap fx-visit-grid">
          <div data-reveal>
            <ArabicLine>{AR.visit}</ArabicLine>
            <h2 className="fx-h2"><SplitTitle text={r.aboutTitle || t("home.visitTitle")} /></h2>
            {r.aboutText && <p className="fx-sub fx-visit-text">{r.aboutText}</p>}
            <dl className="fx-info">
              {addressLine && <div><dt>{t("contactInfo.address")}</dt><dd>{addressLine}</dd></div>}
              {r.hasHours && <div><dt>{t("hours.title")}</dt><dd>{hoursText}</dd></div>}
              {r.phoneHref && <div><dt>{t("home.phone")}</dt><dd><a href={`tel:${r.phoneHref}`} dir="ltr">{r.contact.phone}</a></dd></div>}
            </dl>
            <div className="fx-visit-actions">
              {r.mapsUrl && <a href={r.mapsUrl} target="_blank" rel="noopener noreferrer" className="fx-btn fx-btn-gold">{t("home.route")}</a>}
              {r.phoneHref && <a href={`tel:${r.phoneHref}`} className="fx-btn fx-btn-outline">{t("home.call")}</a>}
            </div>
          </div>
          {hungryDish && (
            <Link to={`/food/${hungryDish.id}`} className="fx-hungry-wrap" data-reveal>
              <ArchLines />
              <div className="fx-hungry fx-arch">
                <FoodImage src={hungryDish.imageUrl} alt="" loading="lazy" />
                <h3>{t("home.hungry")}</h3>
                <p>{localized(hungryDish.name, lang)} · {formatPrice(hungryDish.price, lang)}</p>
                <span className="fx-btn fx-btn-gold">{t("home.orderNow")} <Icon name={arrow} /></span>
              </div>
            </Link>
          )}
        </div>
      </section>
    </main>
  );
};

export default Home;
