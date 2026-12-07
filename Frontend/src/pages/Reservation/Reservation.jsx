import React from "react";
import { useTranslation } from "react-i18next";
import { useRestaurant } from "../../util/useRestaurant";
import { useReveal } from "../../util/useReveal";
import ReservationPanel from "../../components/ReservationForm/ReservationPanel";
import "./Reservation.css";

// Seite /reservieren: schwarze Reservierungskarte; ausgeschaltet -> Hinweis mit Telefonnummer
const Reservation = () => {
  const { t } = useTranslation();
  const r = useRestaurant();
  useReveal([]);

  return (
    <main className="fx-page fx-reservation-page">
      <div className="fx-wrap">
        {r.settings.reservations?.enabled ? (
          <ReservationPanel headingLevel="h1" />
        ) : (
          <div className="fx-empty">
            <h1 className="fx-h3">{t("reservation.disabledTitle")}</h1>
            {r.phoneHref && (
              <p>
                {t("reservation.disabledText")}{" "}
                <a href={`tel:${r.phoneHref}`} dir="ltr">{r.contact.phone}</a>
              </p>
            )}
          </div>
        )}
      </div>
    </main>
  );
};

export default Reservation;
