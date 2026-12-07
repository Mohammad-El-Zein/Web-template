import { useEffect, useState } from 'react';
import { getSettings } from '../services/settingsService';

// Ohne hochgeladenes Logo: Anfangsbuchstabe des Restaurants in der Akzentfarbe
const initialLogo = (name = '', color = '#d4a440') => {
  const letter = (name.trim().charAt(0) || '').toUpperCase().replace(/[&<>"']/g, '');
  const fill = /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : '#d4a440';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#111"/><text x="32" y="44" font-family="Georgia,serif" font-size="36" font-weight="700" text-anchor="middle" fill="${fill}">${letter}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

// Name und Logo des Restaurants aus den Website-Einstellungen (einmal laden, dann für alle Komponenten merken)
let cached = null;
let request = null;

const load = () => {
  if (!request) {
    request = getSettings()
      .then((s) => {
        const name = s.restaurantName || 'Restaurant';
        cached = { name, logo: s.logoUrl || initialLogo(name, s.accentColor) };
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
  const [branding, setBranding] = useState(cached || { name: '', logo: initialLogo() });

  useEffect(() => {
    let active = true;
    load().then((b) => { if (active && b) setBranding(b); });
    return () => { active = false; };
  }, []);

  return branding;
};
