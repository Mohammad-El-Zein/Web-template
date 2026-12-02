import React from "react";

// Gezeichnete Zutaten für den Pizza-Baukasten (viewBox 40x40). "look" kommt aus dem Admin-Panel.
const ART = {
  salami: (
    <>
      <circle cx="20" cy="20" r="17" fill="#b3262e" />
      <circle cx="20" cy="20" r="17" fill="none" stroke="#8a1820" strokeWidth="2" />
      <circle cx="13" cy="15" r="2.2" fill="#f2c9bf" /><circle cx="24" cy="12" r="1.6" fill="#f2c9bf" />
      <circle cx="26" cy="24" r="2.4" fill="#f2c9bf" /><circle cx="15" cy="27" r="1.8" fill="#f2c9bf" />
      <circle cx="20" cy="20" r="1.3" fill="#f2c9bf" />
    </>
  ),
  sucuk: (
    <>
      <circle cx="20" cy="20" r="15" fill="#7a1d1a" />
      <circle cx="20" cy="20" r="15" fill="none" stroke="#4e100e" strokeWidth="2.5" />
      <circle cx="15" cy="16" r="1.6" fill="#d98f6b" /><circle cx="25" cy="18" r="1.3" fill="#d98f6b" />
      <circle cx="19" cy="26" r="1.5" fill="#d98f6b" />
    </>
  ),
  ham: (
    <>
      <path d="M5 12 Q8 5 20 6 Q34 6 35 15 Q37 28 26 33 Q14 37 7 29 Q2 21 5 12Z" fill="#f0a3a6" />
      <path d="M9 14 Q20 10 30 16" stroke="#f7c9cb" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M10 24 Q19 21 28 26" stroke="#f7c9cb" strokeWidth="2" fill="none" strokeLinecap="round" />
    </>
  ),
  mushroom: (
    <>
      <path d="M4 20 Q4 5 20 5 Q36 5 36 20 Q30 23 26 21 L27 34 Q20 37 13 34 L14 21 Q10 23 4 20Z" fill="#d8c3a5" />
      <path d="M4 20 Q4 5 20 5 Q36 5 36 20" fill="none" stroke="#8a6a4a" strokeWidth="2.5" />
      <path d="M17 22 L17 32 M23 22 L23 32" stroke="#b89a78" strokeWidth="1.5" />
    </>
  ),
  olive: (
    <>
      <circle cx="20" cy="20" r="13" fill="#1d1d1b" />
      <circle cx="20" cy="20" r="5.5" fill="#f3d9a0" />
      <circle cx="16" cy="15" r="2.2" fill="#ffffff" opacity="0.25" />
    </>
  ),
  pepper: (
    <path d="M6 28 Q8 8 30 7 Q35 8 33 12 Q16 14 12 30 Q8 33 6 28Z" fill="#3c9a3a" stroke="#2a7428" strokeWidth="1.5" />
  ),
  onion: (
    <>
      <path d="M6 24 Q6 7 20 6 Q34 7 34 24" fill="none" stroke="#9b4f9a" strokeWidth="4" strokeLinecap="round" />
      <path d="M12 24 Q12 13 20 12 Q28 13 28 24" fill="none" stroke="#d7a6d6" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  corn: (
    <>
      <path d="M12 12 Q20 6 28 12 Q31 22 25 28 Q20 31 15 28 Q9 22 12 12Z" fill="#f6c635" />
      <path d="M15 14 Q20 11 24 14" stroke="#fbe38a" strokeWidth="2" fill="none" strokeLinecap="round" />
    </>
  ),
  tomato: (
    <>
      <circle cx="20" cy="20" r="16" fill="#e2392b" />
      <circle cx="20" cy="20" r="11.5" fill="#f2604f" />
      <path d="M20 9 L20 31 M9 20 L31 20" stroke="#e2392b" strokeWidth="2" />
      <circle cx="14" cy="14" r="1.4" fill="#f9d36b" /><circle cx="26" cy="14" r="1.4" fill="#f9d36b" />
      <circle cx="14" cy="26" r="1.4" fill="#f9d36b" /><circle cx="26" cy="26" r="1.4" fill="#f9d36b" />
    </>
  ),
  basil: (
    <>
      <path d="M5 30 Q8 8 34 6 Q32 30 5 30Z" fill="#2f8f3a" />
      <path d="M7 28 Q18 18 31 9" stroke="#56b562" strokeWidth="1.6" fill="none" />
    </>
  ),
  spinach: (
    <>
      <path d="M6 32 Q4 12 22 5 Q38 6 32 22 Q26 34 6 32Z" fill="#1f5e2a" />
      <path d="M8 30 Q18 20 28 10" stroke="#3f8a4a" strokeWidth="1.6" fill="none" />
    </>
  ),
  chili: (
    <>
      <path d="M8 30 Q10 14 26 10 Q32 9 31 14 Q20 18 14 32 Q10 35 8 30Z" fill="#d61f1f" />
      <path d="M27 11 Q30 5 35 5" stroke="#3c8a2e" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  jalapeno: (
    <>
      <circle cx="20" cy="20" r="13" fill="#4f9a2f" />
      <circle cx="20" cy="20" r="8" fill="#c8e3a1" />
      <circle cx="18" cy="18" r="1.4" fill="#f4f0c8" /><circle cx="23" cy="20" r="1.4" fill="#f4f0c8" />
      <circle cx="19" cy="23" r="1.4" fill="#f4f0c8" />
    </>
  ),
  pineapple: (
    <>
      <path d="M6 30 L20 6 L34 30Z" fill="#f7d24a" stroke="#e0a91c" strokeWidth="2" strokeLinejoin="round" />
      <path d="M14 24 L26 24 M17 18 L23 18" stroke="#fbe79a" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  tuna: (
    <>
      <path d="M6 18 Q10 8 22 9 Q34 10 33 21 Q30 31 18 31 Q7 29 6 18Z" fill="#c9a08a" />
      <path d="M11 15 Q18 18 16 26 M21 12 Q26 18 23 28" stroke="#e5c7b4" strokeWidth="2" fill="none" strokeLinecap="round" />
    </>
  ),
  cheese: (
    <path d="M6 18 Q5 7 16 8 Q22 3 29 9 Q37 12 34 22 Q36 32 25 33 Q18 37 12 31 Q3 28 6 18Z" fill="#fff6d8" stroke="#f1dc9a" strokeWidth="1.5" />
  ),
  egg: (
    <>
      <path d="M5 20 Q4 6 19 6 Q35 5 35 19 Q36 34 20 34 Q5 34 5 20Z" fill="#ffffff" stroke="#efe6d6" strokeWidth="1.5" />
      <circle cx="21" cy="19" r="8" fill="#f7b52b" />
      <circle cx="18" cy="16" r="2.2" fill="#fcd77a" />
    </>
  ),
  shrimp: (
    <>
      <path d="M30 10 Q36 22 26 31 Q16 37 9 29 L14 25 Q19 30 24 26 Q30 20 25 13Z" fill="#f28c5b" />
      <path d="M27 14 L22 17 M28 20 L23 21 M26 26 L21 25" stroke="#fbc3a2" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  chicken: (
    <>
      <path d="M8 14 Q12 6 24 8 Q34 10 32 22 Q30 32 18 31 Q6 29 8 14Z" fill="#d9a066" />
      <path d="M13 15 Q20 13 26 17 M12 23 Q19 21 27 24" stroke="#b37a43" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </>
  ),
  broccoli: (
    <>
      <path d="M18 24 L16 35 L24 35 L22 24Z" fill="#8bc26a" />
      <circle cx="13" cy="17" r="7" fill="#2e7d32" /><circle cx="27" cy="17" r="7" fill="#2e7d32" />
      <circle cx="20" cy="11" r="7.5" fill="#388e3c" /><circle cx="20" cy="21" r="6" fill="#2e7d32" />
    </>
  ),
};

// Mit Foto (imageUrl aus dem Admin-Panel, freigestellt) wird das Foto gezeigt, sonst die Zeichnung
const ToppingArt = ({ look, imageUrl, className }) =>
  imageUrl ? (
    <img src={imageUrl} alt="" className={className} draggable="false" loading="lazy" />
  ) : (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
      {ART[look] || ART.cheese}
    </svg>
  );

export default ToppingArt;
