import { useEffect, useState } from 'react';
import { getSettings } from '../services/settingsService';
import fallbackLogo from '../assets/brand-logo.png';

// Name und Logo des Restaurants aus den Website-Einstellungen (einmal laden, dann für alle Komponenten merken)
let cached = null;
let request = null;

const load = () => {
  if (!request) {
    request = getSettings()
      .then((s) => {
        cached = { name: s.restaurantName || 'Restaurant', logo: s.logoUrl || fallbackLogo };
        document.title = `${cached.name} – Admin`;
        return cached;
      })
      .catch(() => {
        request = null;
        return null;
      });
  }
  return request;
};

export const useBranding = () => {
  const [branding, setBranding] = useState(cached || { name: '', logo: fallbackLogo });

  useEffect(() => {
    let active = true;
    load().then((b) => { if (active && b) setBranding(b); });
    return () => { active = false; };
  }, []);

  return branding;
};
