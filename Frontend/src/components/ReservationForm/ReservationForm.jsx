import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSettings } from "../../context/settingsContext";
import { createReservation, fetchReservationSlots } from "../../service/reservationService";
import { addDays, formatDay, localDate, localMinutes, toMinutes } from "../../util/format";
import "./ReservationForm.css";

const DAY_CHIPS = 5;
const ERROR_CODES = ["RESERVATIONS_DISABLED", "INVALID_DATE", "INVALID_SLOT", "SLOT_FULL", "TOO_MANY_GUESTS", "INVALID_INPUT"];

// Tischreservierung in zwei Schritten: 1. Tag, Uhrzeit, Personen  2. Name und Telefon. Für dunklen Hintergrund gestaltet.
const ReservationForm = () => {
  const { t, i18n } = useTranslation();
  const { settings } = useSettings();
  const lang = i18n.language;
  const config = settings.reservations;
  const timeZone = settings.openingHours.timeZone;
  const today = localDate(timeZone);
  const lastDay = addDays(today, config.maxDaysAhead);

  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState(null);
  const [closed, setClosed] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [time, setTime] = useState("");
  const [guests, setGuests] = useState(2);
  const [step, setStep] = useState("pick");
  const [form, setForm] = useState({ name: "", phone: "", email: "", note: "" });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const firstLoad = useRef(true);

  // Heute schon vorbei (Uhrzeit vor jetzt + Vorlauf): nicht anzeigen statt durchgestrichen
  const visibleSlots = (list, day) => {
    if (day !== today) return list;
    const earliest = localMinutes(timeZone) + config.minLeadMinutes;
    return list.filter((s) => s.available || toMinutes(s.time) >= earliest);
  };

  // Freie Uhrzeiten des gewählten Tages laden
  useEffect(() => {
    if (!config.enabled) return undefined;
    let cancelled = false;
    setSlots(null);
    setLoadError(false);
    fetchReservationSlots(date)
      .then((data) => {
        if (cancelled) return;
        const list = visibleSlots(Array.isArray(data?.slots) ? data.slots : [], date);
        // Beim ersten Laden: heute nichts mehr frei, dann gleich morgen zeigen
        const wasFirst = firstLoad.current;
        firstLoad.current = false;
        if (wasFirst && date === today && !list.some((s) => s.available) && addDays(today, 1) <= lastDay) {
          setDate(addDays(today, 1));
          return;
        }
        setClosed(data?.open === false);
        setSlots(list);
        setTime((current) => (list.some((s) => s.time === current && s.available) ? current : ""));
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, reload, config.enabled]);

  if (!config.enabled) return null;

  const days = Array.from({ length: DAY_CHIPS }, (_, i) => addDays(today, i)).filter((d) => d <= lastDay);
  const dayName = (d, i) => (i === 0 ? t("reservation.today") : i === 1 ? t("reservation.tomorrow") : formatDay(d, lang, { weekday: "short" }));
  const longDate = (d) => formatDay(d, lang, { weekday: "long", day: "numeric", month: "long" });
  const available = (slots || []).filter((s) => s.available);
  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      const result = await createReservation({
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        note: form.note.trim() || null,
        date,
        time,
        guests,
      });
      setDone(result || { name: form.name, date, time, guests });
      setStep("done");
    } catch (err) {
      const code = err?.response?.data?.code;
      if (err?.response?.status === 429) setError(t("reservation.errors.RATE_LIMITED"));
      else if (!err?.response) setError(t("orderErrors.network"));
      else setError(t(`reservation.errors.${ERROR_CODES.includes(code) ? code : "generic"}`));
      // Uhrzeit inzwischen vergeben: Liste neu laden und zurück zur Auswahl
      if (code === "SLOT_FULL" || code === "INVALID_SLOT") {
        setStep("pick");
        setReload((n) => n + 1);
      }
    } finally {
      setSending(false);
    }
  };

  if (step === "done" && done) {
    return (
      <div className="fx-rf fx-rf-done" role="status">
        <span className="fx-rf-check" aria-hidden="true"><i className="bi bi-check-lg"></i></span>
        <h3 className="fx-rf-done-title">{t("reservation.doneTitle", { name: done.name || form.name })}</h3>
        <p>{t("reservation.doneText", { guests: done.guests ?? guests, date: longDate(done.date || date), time: done.time || time })}</p>
        <button
          type="button"
          className="fx-btn fx-btn-line"
          onClick={() => {
            setDone(null);
            setStep("pick");
            setTime("");
            setReload((n) => n + 1);
          }}
        >
          {t("reservation.again")}
        </button>
      </div>
    );
  }

  if (step === "details") {
    return (
      <form className="fx-rf" onSubmit={submit}>
        <p className="fx-rf-summary">
          <i className="bi bi-calendar-check" aria-hidden="true"></i>
          {t("reservation.summary", { guests, date: longDate(date), time })}
          <button type="button" className="fx-rf-change" onClick={() => setStep("pick")}>{t("reservation.change")}</button>
        </p>
        <div className="fx-rf-fields">
          <label className="fx-rf-field">
            <span>{t("reservation.name")}</span>
            <input value={form.name} onChange={update("name")} required maxLength={80} autoComplete="name" />
          </label>
          <label className="fx-rf-field">
            <span>{t("reservation.phone")}</span>
            <input value={form.phone} onChange={update("phone")} required minLength={5} maxLength={30} type="tel" autoComplete="tel" dir="ltr" />
          </label>
          <label className="fx-rf-field">
            <span>{t("reservation.email")} <small>{t("reservation.optional")}</small></span>
            <input value={form.email} onChange={update("email")} type="email" maxLength={120} autoComplete="email" dir="ltr" />
          </label>
          <label className="fx-rf-field fx-rf-wide">
            <span>{t("reservation.note")} <small>{t("reservation.optional")}</small></span>
            <textarea value={form.note} onChange={update("note")} maxLength={500} rows={2} placeholder={t("reservation.notePlaceholder")} />
          </label>
        </div>
        {error && <p className="fx-rf-error" role="alert">{error}</p>}
        <div className="fx-rf-row">
          <button type="button" className="fx-btn fx-btn-line" onClick={() => setStep("pick")}>{t("reservation.back")}</button>
          <button type="submit" className="fx-btn fx-btn-gold fx-rf-grow" disabled={sending}>
            {sending ? t("reservation.sending") : t("reservation.submit")}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="fx-rf">
      <p className="fx-rf-label" id="fx-rf-day">{t("reservation.day")}</p>
      <div className="fx-rf-pick" role="group" aria-labelledby="fx-rf-day">
        {days.map((d, i) => (
          <button key={d} type="button" className={d === date ? "is-on" : ""} aria-pressed={d === date} onClick={() => setDate(d)}>
            {dayName(d, i)}
            <small>{formatDay(d, lang, { day: "numeric", month: "short" })}</small>
          </button>
        ))}
        <label className={`fx-rf-other ${days.includes(date) ? "" : "is-on"}`}>
          <i className="bi bi-calendar3" aria-hidden="true"></i>
          <span className="visually-hidden">{t("reservation.otherDay")}</span>
          <input
            type="date"
            min={today}
            max={lastDay}
            value={date}
            onChange={(e) => e.target.value && e.target.value >= today && e.target.value <= lastDay && setDate(e.target.value)}
            aria-label={t("reservation.otherDay")}
          />
        </label>
      </div>

      <p className="fx-rf-label" id="fx-rf-time">{t("reservation.time")}</p>
      {loadError ? (
        <p className="fx-rf-info">
          {t("reservation.loadError")}{" "}
          <button type="button" className="fx-rf-change" onClick={() => setReload((n) => n + 1)}>{t("reservation.retry")}</button>
        </p>
      ) : slots === null ? (
        <p className="fx-rf-info">{t("reservation.loading")}</p>
      ) : closed ? (
        <p className="fx-rf-info">{t("reservation.closedDay")}</p>
      ) : slots.length === 0 ? (
        <p className="fx-rf-info">{t(date === today ? "reservation.noneToday" : "reservation.closedDay")}</p>
      ) : available.length === 0 ? (
        <p className="fx-rf-info">{t("reservation.fullDay")}</p>
      ) : (
        <div className="fx-rf-pick fx-rf-times" role="group" aria-labelledby="fx-rf-time">
          {slots.map((s) => (
            <button
              key={s.time}
              type="button"
              dir="ltr"
              className={`${s.time === time ? "is-on" : ""} ${s.available ? "" : "is-off"}`}
              disabled={!s.available}
              aria-pressed={s.time === time}
              onClick={() => setTime(s.time)}
            >
              {s.time}
            </button>
          ))}
        </div>
      )}

      {error && <p className="fx-rf-error" role="alert">{error}</p>}

      <div className="fx-rf-row">
        <div className="fx-rf-step">
          <span>{t("reservation.guests", { count: guests })}</span>
          <button type="button" onClick={() => setGuests((g) => Math.max(1, g - 1))} disabled={guests <= 1} aria-label={t("reservation.lessGuests")}>−</button>
          <button type="button" onClick={() => setGuests((g) => Math.min(config.maxGuests, g + 1))} disabled={guests >= config.maxGuests} aria-label={t("reservation.moreGuests")}>+</button>
        </div>
        <button
          type="button"
          className="fx-btn fx-btn-gold fx-rf-grow"
          disabled={!time}
          onClick={() => { setError(""); setStep("details"); }}
        >
          {time ? t("reservation.next") : t("reservation.pickTime")}
        </button>
      </div>
    </div>
  );
};

export default ReservationForm;
