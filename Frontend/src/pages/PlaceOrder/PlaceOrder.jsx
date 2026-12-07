import React, { useContext, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./PlaceOrder.css";
import { StoreContext } from "../../context/StoreContext";
import { buildCartItems, calculateCartTotals } from "../../util/cartUtils";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { createOrder } from "../../service/orderService";
import { useSettings } from "../../context/settingsContext";
import { orderErrorCode, orderErrorMessage } from "../../util/orderErrors";
import OrderNotice from "../../components/OrderNotice/OrderNotice";
import { useOrderAvailability } from "../../components/OrderNotice/useOrderAvailability";
import { clearCartData } from "../../service/cartService";
import { preorderDays, preorderInstant, preorderTimes } from "../../util/preorder";
import { addDays, formatDay, formatPrice, localDate } from "../../util/format";

const ORDER_TYPES = ["DELIVERY", "PICKUP"];

// Wandelt name/description IMMER sicher in String um
const safeText = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object")
    return value.de || Object.values(value)[0] || "";
  return "";
};

const PlaceOrder = () => {
  const { foodList, quantities, token, setQuantities } = useContext(StoreContext);
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const navigate = useNavigate();
  const { settings, reloadSettings, now } = useSettings();
  const { ordering } = settings;
  const { blocked, reason } = useOrderAvailability();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [zip, setZip] = useState("");
  const [country, setCountry] = useState("");
  const [state, setState] = useState("");
  // Lieferung oder Abholung; Auswahl nur, wenn beides möglich ist
  const [chosenType, setChosenType] = useState("DELIVERY");
  const [submitting, setSubmitting] = useState(false);
  // Sofort oder Vorbestellung (Tag + Uhrzeit in Ortszeit des Restaurants)
  const [wantsLater, setWantsLater] = useState(false);
  const [preDay, setPreDay] = useState("");
  const [preTime, setPreTime] = useState("");
  // Bezahlung: online (Stripe) oder bar
  const [chosenPayment, setChosenPayment] = useState("CARD");

  const showTypeChoice = ordering.deliveryEnabled && ordering.pickupEnabled;
  const orderType = showTypeChoice ? chosenType : ordering.deliveryEnabled ? "DELIVERY" : "PICKUP";
  const isDelivery = orderType === "DELIVERY";

  // Geschlossen, aber Vorbestellung möglich: dann nur "Später"
  const days = useMemo(() => (ordering.preorderEnabled ? preorderDays(settings, now) : []), [settings, now, ordering.preorderEnabled]);
  const closedButPreorder = blocked && reason === "closed" && days.length > 0;
  const later = closedButPreorder || (wantsLater && days.length > 0);
  const day = days.includes(preDay) ? preDay : days[0] || "";
  const times = useMemo(() => (day ? preorderTimes(settings, day, now) : []), [settings, day, now]);
  const time = times.includes(preTime) ? preTime : times[0] || "";
  const today = localDate(settings.openingHours.timeZone, now);
  const dayLabel = (d) => {
    const text = formatDay(d, lang, { weekday: "short", day: "numeric", month: "short" });
    if (d === today) return `${t("reservation.today")} · ${text}`;
    if (d === addDays(today, 1)) return `${t("reservation.tomorrow")} · ${text}`;
    return text;
  };

  const paymentMethods = [ordering.cardEnabled && "CARD", ordering.cashEnabled && "CASH"].filter(Boolean);
  const paymentMethod = paymentMethods.includes(chosenPayment) ? chosenPayment : paymentMethods[0] || "CARD";
  const orderBlocked = blocked && !closedButPreorder;

  // Normale Gerichte und selbst gebaute Pizzen
  const cartItems = buildCartItems(foodList, quantities, settings.pizzaBuilder);

  const { subtotal, shipping, total, minReached, missing } = calculateCartTotals(
    cartItems,
    quantities,
    { deliveryFee: ordering.deliveryFee, minOrderAmount: ordering.minOrderAmount, orderType }
  );

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!token) {
      alert(t("messages.loginRequired"));
      return;
    }

    setSubmitting(true);
    try {
      const orderedItems = cartItems.map((item) => ({
        foodId: item.id,
        quantity: quantities[item.id],
        price: item.price,
        name: safeText(item.name),
        description: safeText(item.description),
        imageUrl: item.imageUrl,
        category: item.category,
      }));

      const orderRequest = {
        orderedItems,
        // Bei Abholung wird keine Adresse gebraucht
        userAddress: isDelivery ? `${address}, ${zip}` : "",
        amount: total,
        email,
        phoneNumber,
        orderStatus: "PENDING",
        orderType,
        paymentMethod,
        scheduledFor: later && day && time ? preorderInstant(settings, day, time) : null,
      };

      const response = await createOrder(orderRequest, token);

      if (response.paymentUrl) {
        window.location.href = response.paymentUrl;
      } else if (paymentMethod === "CASH") {
        // Barzahlung: keine Zahlungsseite, Warenkorb leeren und Bestätigung zeigen
        await clearCartData(token);
        setQuantities({});
        navigate(`/payment/success/${response.orderId}?cash=1`);
      }
    } catch (error) {
      toast.error(orderErrorMessage(error, t));
      // Einstellungen könnten sich geändert haben (z. B. Mindestbestellwert) -> neu laden
      if (orderErrorCode(error)) reloadSettings();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="fx-page">
      <div className="fx-wrap">
        <header className="fx-page-head">
          <span className="fx-tag">{t("pages.orderTag")}</span>
          <h1 className="fx-h1">{t("placeOrder.title")}</h1>
        </header>

        <div className="fx-checkout">
          {/* FORMULAR */}
          <div>
            {!closedButPreorder && <OrderNotice />}
            <form onSubmit={handleSubmit} className="fx-card fx-checkout-form">
              <h2 className="fx-h3">{t("placeOrder.detailsTitle")}</h2>

              <div className="fx-form-grid">
                {/* LIEFERUNG ODER ABHOLUNG */}
                {showTypeChoice && (
                  <div className="fx-field fx-span-6">
                    <span className="fx-field-label">{t("orderType.label")}</span>
                    <div className="order-type-options" role="radiogroup" aria-label={t("orderType.label")}>
                      {ORDER_TYPES.map((type) => (
                        <button
                          key={type}
                          type="button"
                          role="radio"
                          aria-checked={orderType === type}
                          className={`order-type-option ${orderType === type ? "active" : ""}`}
                          onClick={() => setChosenType(type)}
                        >
                          <i className={`bi ${type === "DELIVERY" ? "bi-truck" : "bi-bag"}`} aria-hidden="true"></i>
                          {t(`orderType.${type}`)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {!isDelivery && (
                  <p className="order-type-hint fx-span-6">{t("orderType.pickupHint")}</p>
                )}

                <div className="fx-field fx-span-3">
                  <label htmlFor="po-first">{t("placeOrder.firstName")}</label>
                  <input
                    id="po-first"
                    type="text"
                    className="form-control"
                    placeholder={t("placeOrder.firstNamePlaceholder")}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    autoComplete="given-name"
                    required
                  />
                </div>

                <div className="fx-field fx-span-3">
                  <label htmlFor="po-last">{t("placeOrder.lastName")}</label>
                  <input
                    id="po-last"
                    type="text"
                    className="form-control"
                    placeholder={t("placeOrder.lastNamePlaceholder")}
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    autoComplete="family-name"
                    required
                  />
                </div>

                <div className="fx-field fx-span-3">
                  <label htmlFor="po-email">{t("placeOrder.email")}</label>
                  <input
                    id="po-email"
                    type="email"
                    className="form-control"
                    placeholder={t("placeOrder.emailPlaceholder")}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>

                <div className="fx-field fx-span-3">
                  <label htmlFor="po-phone">{t("placeOrder.phone")}</label>
                  <input
                    id="po-phone"
                    type="tel"
                    className="form-control"
                    placeholder={t("placeOrder.phonePlaceholder")}
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    autoComplete="tel"
                    required
                  />
                </div>

                {/* Adresse nur bei Lieferung */}
                {isDelivery && (
                  <>
                    <div className="fx-field fx-span-6">
                      <label htmlFor="po-address">{t("placeOrder.address")}</label>
                      <input
                        id="po-address"
                        type="text"
                        className="form-control"
                        placeholder={t("placeOrder.addressPlaceholder")}
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        autoComplete="street-address"
                        required
                      />
                    </div>

                    <div className="fx-field fx-span-2">
                      <label htmlFor="po-country">{t("placeOrder.country")}</label>
                      <select
                        id="po-country"
                        className="form-select"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        required
                      >
                        <option value="">{t("placeOrder.countryPlaceholder")}</option>
                        <option value="Deutschland">{t("placeOrder.a")}</option>
                      </select>
                    </div>

                    <div className="fx-field fx-span-2">
                      <label htmlFor="po-state">{t("placeOrder.state")}</label>
                      <select
                        id="po-state"
                        className="form-select"
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        required
                      >
                        <option value="">{t("placeOrder.statePlaceholder")}</option>
                        <option value="Nordrhein-Westfalen">{t("placeOrder.b")}</option>
                      </select>
                    </div>

                    <div className="fx-field fx-span-2">
                      <label htmlFor="po-zip">{t("placeOrder.zip")}</label>
                      <input
                        id="po-zip"
                        type="text"
                        className="form-control"
                        placeholder={t("placeOrder.zipPlaceholder")}
                        value={zip}
                        onChange={(e) => setZip(e.target.value)}
                        autoComplete="postal-code"
                        required
                      />
                    </div>
                  </>
                )}

                {/* WANN: sofort oder Vorbestellung */}
                {days.length > 0 && (
                  <div className="fx-field fx-span-6">
                    <span className="fx-field-label">{t("checkout.whenTitle")}</span>
                    {closedButPreorder ? (
                      <p className="order-type-hint">{t("checkout.closedNowPreorder")}</p>
                    ) : (
                      <div className="fx-choice" role="radiogroup" aria-label={t("checkout.whenTitle")}>
                        <button type="button" role="radio" aria-checked={!later} className={!later ? "is-on" : ""} onClick={() => setWantsLater(false)}>
                          <i className="bi bi-lightning-charge" aria-hidden="true"></i>
                          <span><b>{t("checkout.asap")}</b><small>{t("checkout.asapHint", { minutes: ordering.preparationMinutes })}</small></span>
                        </button>
                        <button type="button" role="radio" aria-checked={later} className={later ? "is-on" : ""} onClick={() => setWantsLater(true)}>
                          <i className="bi bi-clock" aria-hidden="true"></i>
                          <span><b>{t("checkout.later")}</b><small>{t("checkout.laterHint")}</small></span>
                        </button>
                      </div>
                    )}
                    {later && (
                      <div className="fx-preorder">
                        <label className="fx-field">
                          <span className="fx-field-label">{t("checkout.pickDay")}</span>
                          <select className="form-select" value={day} onChange={(e) => setPreDay(e.target.value)}>
                            {days.map((d) => <option key={d} value={d}>{dayLabel(d)}</option>)}
                          </select>
                        </label>
                        <label className="fx-field">
                          <span className="fx-field-label">{t("checkout.pickTime")}</span>
                          <select className="form-select" value={time} onChange={(e) => setPreTime(e.target.value)} dir="ltr">
                            {times.map((tm) => <option key={tm} value={tm}>{tm}</option>)}
                          </select>
                        </label>
                      </div>
                    )}
                  </div>
                )}

                {/* BEZAHLUNG */}
                {paymentMethods.length > 0 && (
                  <div className="fx-field fx-span-6">
                    <span className="fx-field-label">{t("checkout.paymentTitle")}</span>
                    <div className="fx-choice" role="radiogroup" aria-label={t("checkout.paymentTitle")}>
                      {paymentMethods.map((method) => (
                        <button
                          key={method}
                          type="button"
                          role="radio"
                          aria-checked={paymentMethod === method}
                          className={paymentMethod === method ? "is-on" : ""}
                          onClick={() => setChosenPayment(method)}
                        >
                          <i className={`bi ${method === "CARD" ? "bi-credit-card" : "bi-cash-coin"}`} aria-hidden="true"></i>
                          <span>
                            <b>{method === "CARD" ? t("checkout.payCard") : t("checkout.payCash")}</b>
                            <small>{method === "CARD" ? t("checkout.payCardHint") : isDelivery ? t("checkout.payCashDelivery") : t("checkout.payCashPickup")}</small>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* ABSCHICKEN */}
                <div className="fx-span-6 fx-checkout-submit">
                  {cartItems.length > 0 && !minReached && (
                    <p className="fx-hint cart-min-order">
                      <i className="bi bi-info-circle" aria-hidden="true"></i>
                      <span>
                        {t("cart.minOrderMissing", {
                          min: formatPrice(ordering.minOrderAmount, lang),
                          missing: formatPrice(missing, lang),
                        })}
                      </span>
                    </p>
                  )}
                  <button
                    className="fx-btn fx-btn-primary fx-btn-block placeorder-btn"
                    type="submit"
                    disabled={cartItems.length === 0 || !minReached || orderBlocked || submitting || (later && !time)}
                  >
                    {paymentMethod === "CASH" ? t("checkout.submitCash") : t("placeOrder.submit")}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* ÜBERSICHT */}
          <aside className="fx-card fx-summary">
            <h2 className="fx-h3 fx-checkout-summary-title">
              <span>{t("cart.title")}</span>
              <span className="fx-checkout-count">{cartItems.length}</span>
            </h2>

            <ul className="fx-checkout-items">
              {cartItems.map((item) => (
                <li key={item.id}>
                  <div>
                    <span className="fx-checkout-name">{safeText(item.name)}</span>
                    <small>{t("cart.quantity")}: {quantities[item.id]}</small>
                  </div>
                  <span className="fx-num">{formatPrice(item.price * quantities[item.id], lang)}</span>
                </li>
              ))}
            </ul>

            <dl className="fx-summary-lines">
              <div>
                <dt>{t("cart.shipping")}</dt>
                <dd className="fx-num">{formatPrice(subtotal === 0 ? 0 : shipping, lang)}</dd>
              </div>
              <div className="fx-summary-total">
                <dt>{t("cart.total")}</dt>
                <dd className="fx-num">{formatPrice(total, lang)}</dd>
              </div>
            </dl>
          </aside>
        </div>
      </div>
    </main>
  );
};

export default PlaceOrder;
