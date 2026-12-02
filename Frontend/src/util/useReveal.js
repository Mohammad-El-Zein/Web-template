import { useEffect } from "react";

// Elemente mit data-reveal gleiten beim Scrollen weich herein (Klasse is-in, Styles in ui.css).
// deps: neu suchen, sobald nachgeladene Inhalte (Gerichte, Kategorien …) erscheinen.
export const useReveal = (deps) => {
  useEffect(() => {
    const items = [...document.querySelectorAll("[data-reveal]:not(.is-in)")];
    if (!items.length) return undefined;
    if (!("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-in"));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    items.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
};
