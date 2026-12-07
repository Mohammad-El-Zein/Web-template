import React from "react";
import { useTranslation } from "react-i18next";
import { useRestaurant } from "../../util/useRestaurant";
import { ArabicLine, ArchLines, SplitTitle } from "../Orient/Orient";
import ReservationForm from "./ReservationForm";
import "./ReservationPanel.css";

// Schwarze Karte: Foto des Restaurants im Torbogen + Überschrift + Reservierungsformular
const ReservationPanel = ({ headingLevel = "h2" }) => {
  const { t } = useTranslation();
  const r = useRestaurant();
  const photo = r.aboutImages[0] || "";
  const Heading = headingLevel;

  return (
    <div className={`fx-panel ${photo ? "" : "no-photo"}`} data-reveal>
      <div className="fx-panel-pat fx-star-pat" aria-hidden="true"></div>
      {photo && (
        <div className="fx-photo">
          <ArchLines />
          <div className="fx-photo-in fx-arch"><img src={photo} alt={r.name} loading="lazy" /></div>
        </div>
      )}
      <div className="fx-panel-body">
        <ArabicLine>احجز طاولتك</ArabicLine>
        <Heading className="fx-h2"><SplitTitle text={t("home.reserveTitle")} /></Heading>
        <p className="fx-sub">{t("home.reserveText")}</p>
        <ReservationForm />
      </div>
    </div>
  );
};

export default ReservationPanel;
