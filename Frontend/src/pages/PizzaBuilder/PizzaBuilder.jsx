import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { StoreContext } from "../../context/StoreContext";
import { useSettings } from "../../context/settingsContext";
import FoodImage from "../../components/FoodImage/FoodImage";
import ToppingArt from "../../components/PizzaBuilder/ToppingArt";
import { LOOK_COUNT, LOOK_SIZE } from "../../components/PizzaBuilder/toppingLayout";
import { pizzaKey } from "../../util/cartUtils";
import "./PizzaBuilder.css";

const LEAVE_MS = 320;

// Gleichbleibende "Zufalls"-Zahlen je Zutat, damit die Stücke immer an denselben Stellen liegen
const seeded = (text) => {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
};

// Stücke einer Zutat verteilt auf der Pizza (Position in %, Drehung, Größe)
const piecesFor = (topping) => {
  const rand = seeded(topping.id);
  const count = LOOK_COUNT[topping.look] || 7;
  const size = LOOK_SIZE[topping.look] || 8;
  const offset = rand() * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => {
    // Gleichmäßig über die Fläche (Sonnenblumen-Muster), etwas verwackelt
    const radius = 34 * Math.sqrt((i + 0.5) / count) * (0.85 + rand() * 0.2);
    const angle = offset + i * 2.39996 + (rand() - 0.5) * 0.6;
    return {
      x: 50 + radius * Math.cos(angle),
      y: 50 + radius * Math.sin(angle),
      turn: Math.round(rand() * 360),
      size: size * (0.85 + rand() * 0.3),
    };
  });
};

const euro = (value) => `${Number(value).toFixed(2)} €`;

// Pizza-Baukasten: Grundpizza wählen ist vorgegeben, Zutaten antippen -> fallen animiert auf die Pizza
const PizzaBuilder = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { foodList, increaseQty } = useContext(StoreContext);
  const { settings } = useSettings();
  const builder = settings.pizzaBuilder;
  const [picked, setPicked] = useState([]);
  const [leaving, setLeaving] = useState([]);
  const [bump, setBump] = useState(0);
  const timers = useRef([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const base = foodList.find((food) => food.id === builder?.baseFoodId);
  const toppings = useMemo(() => (builder?.toppings || []).filter((topping) => topping.active), [builder]);
  const pieces = useMemo(() => Object.fromEntries(toppings.map((topping) => [topping.id, piecesFor(topping)])), [toppings]);
  const max = builder?.maxToppings || 8;

  if (!builder?.enabled) return <Navigate to="/explore" replace />;
  if (!base) {
    return <main className="fx-page"><div className="fx-wrap"><p className="fx-note">{t("builder.loading")}</p></div></main>;
  }

  const nameOf = (texts) => texts?.[lang] || texts?.de || "";
  const chosen = toppings.filter((topping) => picked.includes(topping.id));
  const total = Number(base.price) + chosen.reduce((sum, topping) => sum + Number(topping.price), 0);
  const full = picked.length >= max;

  const toggle = (id) => {
    if (picked.includes(id)) {
      setPicked((prev) => prev.filter((x) => x !== id));
      setLeaving((prev) => [...prev, id]);
      timers.current.push(setTimeout(() => setLeaving((prev) => prev.filter((x) => x !== id)), LEAVE_MS));
      return;
    }
    if (full) {
      toast.info(t("builder.limit", { count: max }), { autoClose: 2500 });
      return;
    }
    setLeaving((prev) => prev.filter((x) => x !== id));
    setPicked((prev) => [...prev, id]);
    setBump((n) => n + 1);
  };

  const addToCart = () => {
    increaseQty(pizzaKey(base.id, picked));
    const label = chosen.length ? `${nameOf(base.name)} + ${chosen.map((topping) => nameOf(topping.name)).join(", ")}` : nameOf(base.name);
    toast.success(`${t("messages.addedToCart")}: ${label}`, { autoClose: 2500 });
  };

  // Gerade entfernte Zutaten bleiben kurz sichtbar und fliegen weg
  const onPizza = toppings.filter((topping) => picked.includes(topping.id) || leaving.includes(topping.id));

  return (
    <main className="fx-page fx-builder-page">
      <div className="fx-wrap">
        <header className="fx-page-head">
          <Link to="/explore" className="fx-back">
            <i className={`bi ${i18n.dir() === "rtl" ? "bi-arrow-right" : "bi-arrow-left"}`} aria-hidden="true"></i>
            {t("builder.back")}
          </Link>
          <span className="fx-tag">{t("builder.tag")}</span>
          <h1 className="fx-h1">{t("builder.title")}</h1>
          <p className="fx-builder-lead">{t("builder.lead")}</p>
        </header>

        <div className="fx-builder">
          {/* Pizza mit den gewählten Zutaten */}
          <div className="fx-builder-stage-wrap">
            <div className="fx-builder-stage">
              <div className="fx-builder-board" aria-hidden="true"></div>
              <div key={bump} className={`fx-builder-pizza ${bump ? "is-bump" : ""}`}>
                <FoodImage src={base.imageUrl} alt={nameOf(base.name)} />
                {onPizza.map((topping, order) =>
                  (pieces[topping.id] || []).map((piece, i) => (
                    <span
                      key={`${topping.id}-${i}`}
                      className={`fx-piece ${leaving.includes(topping.id) ? "is-leaving" : ""}`}
                      style={{
                        "--x": `${piece.x}%`,
                        "--y": `${piece.y}%`,
                        "--s": `${piece.size}%`,
                        "--turn": `${piece.turn}deg`,
                        "--d": `${i * 45}ms`,
                        zIndex: order + 1,
                      }}
                    >
                      <ToppingArt look={topping.look} imageUrl={topping.imageUrl} />
                    </span>
                  ))
                )}
              </div>
            </div>
            <p className="fx-builder-base">
              {t("builder.base")}: <strong>{nameOf(base.name)}</strong> · {euro(base.price)}
            </p>
          </div>

          {/* Zutaten wählen */}
          <section className="fx-builder-panel" aria-labelledby="builder-toppings">
            <div className="fx-builder-panel-head">
              <h2 id="builder-toppings" className="fx-h3">{t("builder.toppings")}</h2>
              <span className={`fx-builder-count ${full ? "is-full" : ""}`}>
                {t("builder.count", { count: picked.length, max })}
              </span>
            </div>

            <ul className="fx-builder-list">
              {toppings.map((topping) => {
                const on = picked.includes(topping.id);
                return (
                  <li key={topping.id}>
                    <button
                      type="button"
                      className="fx-topping"
                      aria-pressed={on}
                      disabled={!on && full}
                      onClick={() => toggle(topping.id)}
                    >
                      <span className="fx-topping-art"><ToppingArt look={topping.look} imageUrl={topping.imageUrl} /></span>
                      <span className="fx-topping-name">{nameOf(topping.name)}</span>
                      <span className="fx-topping-price">+{euro(topping.price)}</span>
                      <i className={`bi ${on ? "bi-check-circle-fill" : "bi-plus-circle"} fx-topping-mark`} aria-hidden="true"></i>
                    </button>
                  </li>
                );
              })}
            </ul>

            {picked.length > 0 && (
              <button type="button" className="fx-link fx-builder-reset" onClick={() => picked.forEach(toggle)}>
                {t("builder.reset")}
              </button>
            )}

            {/* Auf dem Handy unten fixiert */}
            <div className="fx-builder-bar">
              <div className="fx-builder-total">
                <small>{t("builder.total")}</small>
                <strong className="fx-num" aria-live="polite">{euro(total)}</strong>
              </div>
              <button type="button" className="fx-btn fx-btn-primary" onClick={addToCart}>
                <i className="bi bi-bag-plus" aria-hidden="true"></i> {t("builder.add")}
              </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
};

export default PizzaBuilder;
