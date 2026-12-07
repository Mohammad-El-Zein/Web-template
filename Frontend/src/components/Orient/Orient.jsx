import React from "react";
import { splitTitle } from "../../util/splitTitle";
import "./Orient.css";

// Formen des orientalischen Designs: Torbogen (clip-path + Linie), achtzackiger Stern, Krone.
// OrientDefs wird einmal in App.jsx eingebunden, die anderen Teile verweisen per <use> darauf.
export const OrientDefs = () => (
  <svg width="0" height="0" className="fx-defs" aria-hidden="true" focusable="false">
    <defs>
      <clipPath id="fx-arch" clipPathUnits="objectBoundingBox">
        <path d="M0,1 V.4 C0,.19 .25,.07 .5,0 C.75,.07 1,.19 1,.4 V1 Z" />
      </clipPath>
      <symbol id="fx-archline" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M0,100 V40 C0,19 25,7 50,0 C75,7 100,19 100,40 V100" fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
      </symbol>
      <symbol id="fx-star8" viewBox="0 0 24 24">
        <path fill="currentColor" d="M12 1l2.6 5.1L20 4l-2.1 5.4L23 12l-5.1 2.6L20 20l-5.4-2.1L12 23l-2.6-5.1L4 20l2.1-5.4L1 12l5.1-2.6L4 4l5.4 2.1z" />
      </symbol>
      <symbol id="fx-crown" viewBox="0 0 64 42">
        <path fill="currentColor" d="M4 33 8 11l12 13L32 5l12 19 12-13 4 22z" />
        <rect fill="currentColor" x="4" y="35" width="56" height="5" rx="1.5" />
        <circle fill="currentColor" cx="8" cy="9" r="3.4" />
        <circle fill="currentColor" cx="32" cy="4" r="3.4" />
        <circle fill="currentColor" cx="56" cy="9" r="3.4" />
      </symbol>
    </defs>
  </svg>
);

// Goldene Bogenlinie um einen Torbogen (liegt absolut über dem Elternelement)
export const ArchLines = ({ className = "" }) => (
  <svg className={`fx-archlines ${className}`} aria-hidden="true" focusable="false">
    <use href="#fx-archline" />
  </svg>
);

export const Star = ({ className = "" }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <use href="#fx-star8" />
  </svg>
);

export const Crown = ({ className = "" }) => (
  <svg className={className} viewBox="0 0 64 42" aria-hidden="true" focusable="false">
    <use href="#fx-crown" />
  </svg>
);

// Kleiner Stern mit zwei Linien unter einer Überschrift
export const Ornament = ({ className = "" }) => (
  <div className={`fx-orn ${className}`} aria-hidden="true">
    <Star />
  </div>
);

// Trenner zwischen zwei Bereichen
export const Separator = () => (
  <div className="fx-wrap fx-sep" aria-hidden="true">
    <Star />
  </div>
);

// Arabische Zierzeile (in allen Sprachen sichtbar)
export const ArabicLine = ({ children, className = "" }) => (
  <span className={`fx-arabic ${className}`} lang="ar" dir="rtl">
    {children}
  </span>
);

export const SplitTitle = ({ text }) => {
  const [first, second] = splitTitle(text);
  return (
    <>
      {first}
      {second && <> <em>{second}</em></>}
    </>
  );
};
