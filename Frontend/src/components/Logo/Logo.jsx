import React from "react";
import { useSettings } from "../../context/settingsContext";
import { Crown } from "../Orient/Orient";
import "./Logo.css";

// Logo aus den Einstellungen, sonst Schriftzug: Krone + Restaurantname in Schreibschrift
const Logo = ({ className = "" }) => {
  const { settings } = useSettings();

  if (settings.logoUrl) {
    return <img src={settings.logoUrl} alt={settings.restaurantName} className={`fx-logo-img ${className}`} />;
  }
  return (
    <span className={`fx-logo-text ${className}`}>
      <Crown className="fx-logo-mark" />
      <span className="fx-logo-name">{settings.restaurantName}</span>
    </span>
  );
};

export default Logo;
