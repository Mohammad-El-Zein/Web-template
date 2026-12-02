import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSettings } from "../../context/settingsContext";
import { askAssistant } from "../../service/chatService";
import "./ChatAssistant.css";

// Höchstens so viele Nachrichten gehen an den Server (Backend erlaubt 12, ungerade Anzahl, beginnt mit Kunde)
const MAX_HISTORY = 11;
const MAX_LENGTH = 1000;
const SUGGESTIONS = ["popular", "light", "sport", "hours"];

// Nur Nachrichten, die erfolgreich beantwortet wurden, plus die neue Frage
const historyFor = (messages, question) => {
  const answered = messages.filter((m) => !m.error && !m.pending);
  const list = [...answered, { role: "user", content: question }];
  const start = list.length - MAX_HISTORY;
  return list.slice(start > 0 ? start + (start % 2) : 0).map(({ role, content }) => ({ role, content }));
};

// Schwebender KI-Chat: beantwortet Fragen zu Speisekarte, Öffnungszeiten, Bestellung und gibt Empfehlungen
const ChatAssistant = () => {
  const { t, i18n } = useTranslation();
  const { settings } = useSettings();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const send = async (text) => {
    const question = text.trim().slice(0, MAX_LENGTH);
    if (!question || busy) return;
    const history = historyFor(messages, question);
    setInput("");
    setBusy(true);
    setMessages((list) => [...list, { role: "user", content: question }, { role: "assistant", content: "", pending: true }]);
    try {
      const reply = await askAssistant(history, i18n.language);
      setMessages((list) => [...list.slice(0, -1), { role: "assistant", content: reply }]);
    } catch (error) {
      const status = error?.response?.status;
      const key = status === 429 ? "chat.errorLimit" : status === 503 ? "chat.errorOff" : "chat.error";
      // Frage und Fehler bleiben sichtbar, gehen aber nicht in den Verlauf für die nächste Anfrage
      setMessages((list) => [
        ...list.slice(0, -2),
        { role: "user", content: question, error: true },
        { role: "assistant", content: t(key), error: true },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (event) => {
    event.preventDefault();
    send(input);
  };

  return (
    <div className={`fx-chat ${open ? "is-open" : ""}`}>
      {open && (
        <section className="fx-chat-panel" role="dialog" aria-label={t("chat.title")}>
          <header className="fx-chat-head">
            <span className="fx-chat-avatar" aria-hidden="true"><i className="bi bi-stars"></i></span>
            <div>
              <p className="fx-chat-title">{t("chat.title")}</p>
              <p className="fx-chat-sub">{settings.restaurantName}</p>
            </div>
            <button type="button" className="fx-chat-close" onClick={() => setOpen(false)} aria-label={t("chat.close")}>
              <i className="bi bi-x-lg" aria-hidden="true"></i>
            </button>
          </header>

          <div className="fx-chat-list" ref={listRef} aria-live="polite">
            <p className="fx-chat-msg is-assistant">{t("chat.welcome", { name: settings.restaurantName })}</p>
            {messages.map((message, i) => (
              <p
                key={i}
                className={`fx-chat-msg is-${message.role} ${message.error ? "is-error" : ""} ${message.pending ? "is-pending" : ""}`}
              >
                {message.pending ? <span className="fx-chat-dots" aria-label={t("chat.thinking")}><i></i><i></i><i></i></span> : message.content}
              </p>
            ))}
            {messages.length === 0 && (
              <div className="fx-chat-chips">
                {SUGGESTIONS.map((key) => (
                  <button key={key} type="button" onClick={() => send(t(`chat.suggest.${key}`))}>
                    {t(`chat.suggest.${key}`)}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form className="fx-chat-form" onSubmit={onSubmit}>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t("chat.placeholder")}
              maxLength={MAX_LENGTH}
              aria-label={t("chat.placeholder")}
            />
            <button type="submit" disabled={busy || !input.trim()} aria-label={t("chat.send")}>
              <i className="bi bi-send-fill" aria-hidden="true"></i>
            </button>
          </form>
          <p className="fx-chat-note">{t("chat.note")}</p>
        </section>
      )}

      <button
        type="button"
        className="fx-chat-toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? t("chat.close") : t("chat.open")}
      >
        <i className={`bi ${open ? "bi-x-lg" : "bi-chat-dots-fill"}`} aria-hidden="true"></i>
        {!open && <span className="fx-chat-toggle-label">{t("chat.open")}</span>}
      </button>
    </div>
  );
};

export default ChatAssistant;
