import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { getKitchenOrders, updateOrderStatus } from '../../services/orderService';
import { currentLocale, formatPrice, localizedText } from '../../i18n';
import { useBranding } from '../../hooks/useBranding';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const POLL_MS = 10000;
// Vorbestellungen, die in höchstens 30 Minuten fällig sind, werden hervorgehoben
const DUE_SOON_MS = 30 * 60000;
// So lange blinkt eine neue Bestellung
const FLASH_MS = 12000;
const SOUND_KEY = 'kitchenSound';

const COLUMNS = [
  { status: 'PENDING', key: 'new', icon: 'bi-bell' },
  { status: 'PREPARING', key: 'preparing', icon: 'bi-fire' },
  { status: 'READY', key: 'ready', icon: 'bi-check2-circle' },
];
const KITCHEN_STATUSES = COLUMNS.map((column) => column.status);

// Ohne Angabe (ältere Bestellungen) gilt Lieferung, wie im Backend
const isPickup = (order) => order.orderType === 'PICKUP';
const shortId = (id = '') => id.slice(-5).toUpperCase();
// Als eigener Textabschnitt (LRI … PDI), damit „#“ auch in arabischen Sätzen vor der Nummer steht
const isolated = (text) => `\u2066${text}\u2069`;

// Nächster Schritt: PENDING -> PREPARING -> READY -> DELIVERED (Abholung) bzw. OUT_FOR_DELIVERY (Lieferung)
const nextStep = (order) => {
  if (order.orderStatus === 'PREPARING') return { status: 'READY', label: 'kitchen.done', icon: 'bi-check-lg' };
  if (order.orderStatus === 'READY') {
    return isPickup(order)
      ? { status: 'DELIVERED', label: 'kitchen.pickedUp', icon: 'bi-bag-check' }
      : { status: 'OUT_FOR_DELIVERY', label: 'kitchen.outForDelivery', icon: 'bi-truck' };
  }
  return { status: 'PREPARING', label: 'kitchen.accept', icon: 'bi-hand-thumbs-up' };
};

const readSound = () => {
  try {
    return localStorage.getItem(SOUND_KEY) === '1';
  } catch {
    return false;
  }
};

const writeSound = (on) => {
  try {
    localStorage.setItem(SOUND_KEY, on ? '1' : '0');
  } catch {
    // Speicher nicht verfügbar (z. B. privates Fenster)
  }
};

// Kurzer Dreiklang über die Web Audio API (keine Audiodatei nötig)
const playChime = (ctx) => {
  const start = ctx.currentTime + 0.02;
  [784, 988, 1319].forEach((frequency, index) => {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const at = start + index * 0.16;
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.7);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.75);
  });
};

const timeFormat = () => new Intl.DateTimeFormat(currentLocale(), { hour: '2-digit', minute: '2-digit', hour12: false });

// Heute nur die Uhrzeit, sonst mit Wochentag und Datum
const preorderTime = (date, now) => {
  const time = timeFormat().format(date);
  if (date.toDateString() === now.toDateString()) return time;
  const day = new Intl.DateTimeFormat(currentLocale(), { weekday: 'short', day: '2-digit', month: '2-digit' }).format(date);
  return `${day} ${time}`;
};

const OrderCard = ({ order, now, fresh, busy, onAdvance, onCancel }) => {
  const { t } = useTranslation();
  const pickup = isPickup(order);
  const cash = order.paymentMethod === 'CASH';
  const step = nextStep(order);
  const minutes = order.createdAt ? Math.max(0, Math.floor((now - new Date(order.createdAt)) / 60000)) : null;
  const scheduled = order.scheduledFor ? new Date(order.scheduledFor) : null;
  const dueSoon = !!scheduled && scheduled - now <= DUE_SOON_MS;
  const age = minutes === null ? '' : minutes < 60
    ? t('kitchen.minutes', { count: minutes })
    : t('kitchen.hoursMinutes', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });

  return (
    <article className={`kitchen-card ${fresh ? 'fresh' : ''} ${dueSoon ? 'due' : ''}`}>
      <div className="kitchen-card-head">
        <span className="kitchen-number"><bdi>#{shortId(order.id)}</bdi></span>
        <span className="kitchen-type">
          <i className={`bi ${pickup ? 'bi-bag' : 'bi-truck'}`}></i>{t(pickup ? 'kitchen.pickup' : 'kitchen.delivery')}
        </span>
        {age && <span className="kitchen-age" title={t('kitchen.age')}><i className="bi bi-stopwatch"></i><bdi>{age}</bdi></span>}
      </div>

      <div className={`kitchen-when ${scheduled ? (dueSoon ? 'due' : 'later') : 'asap'}`}>
        <i className={`bi ${scheduled ? 'bi-alarm' : 'bi-lightning-charge-fill'}`}></i>
        {scheduled ? t('kitchen.preorder', { time: preorderTime(scheduled, now) }) : t('kitchen.asap')}
      </div>

      <ul className="kitchen-items">
        {(order.orderedItems || []).map((item, index) => (
          <li key={index}><span className="qty" dir="ltr">{item.quantity}×</span><span>{localizedText(item.name)}</span></li>
        ))}
      </ul>

      {!pickup && (order.userAddress || order.phoneNumber) && (
        <div className="kitchen-delivery">
          {order.userAddress && <p><i className="bi bi-geo-alt"></i><span>{order.userAddress}</span></p>}
          {order.phoneNumber && (
            <p><i className="bi bi-telephone"></i><a href={`tel:${order.phoneNumber.replace(/[^\d+]/g, '')}`}><bdi>{order.phoneNumber}</bdi></a></p>
          )}
        </div>
      )}

      <div className="kitchen-card-foot">
        <span className={`kitchen-pay ${cash ? 'cash' : 'paid'}`}>
          <i className={`bi ${cash ? 'bi-cash-coin' : 'bi-credit-card'}`}></i>{t(cash ? 'kitchen.cash' : 'kitchen.paid')}
        </span>
        <span className="kitchen-total">{formatPrice(order.amount)}</span>
      </div>

      <div className="kitchen-actions">
        <button type="button" className="kitchen-next" disabled={busy} onClick={() => onAdvance(order, step.status)}>
          {busy ? <span className="spinner-border spinner-inline" aria-hidden="true"></span> : <i className={`bi ${step.icon}`}></i>}
          {t(step.label)}
        </button>
        <button type="button" className="kitchen-cancel" disabled={busy} onClick={() => onCancel(order)}>
          <i className="bi bi-x-circle"></i>{t('kitchen.cancel')}
        </button>
      </div>
    </article>
  );
};

// Vollbild-Ansicht für die Küche (Tablet oder Monitor), fragt alle 10 Sekunden neue Bestellungen ab
const Kitchen = () => {
  const { t } = useTranslation();
  const { name } = useBranding();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const [fresh, setFresh] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [toCancel, setToCancel] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [soundOn, setSoundOn] = useState(readSound);
  const [audioReady, setAudioReady] = useState(false);
  const [fullscreen, setFullscreen] = useState(() => !!document.fullscreenElement);

  const audioRef = useRef(null);
  const soundRef = useRef(false);
  // Bereits gesehene Bestellungen; null = noch nie geladen (dann kein Ton für den Anfangsbestand)
  const knownRef = useRef(null);
  // Nur die Antwort der letzten Abfrage übernehmen
  const requestRef = useRef(0);

  // Uhr und Minuten seit Eingang laufen live mit
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Browser erlauben Ton erst nach einer Berührung; Kontext anlegen bzw. fortsetzen
  const unlockAudio = useCallback(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioRef.current) {
      const created = new AudioCtx();
      created.onstatechange = () => {
        if (audioRef.current === created) setAudioReady(created.state === 'running');
      };
      audioRef.current = created;
    }
    const ctx = audioRef.current;
    if (ctx.state !== 'running') ctx.resume().then(() => setAudioReady(ctx.state === 'running')).catch(() => {});
    setAudioReady(ctx.state === 'running');
    return ctx;
  }, []);

  useEffect(() => {
    soundRef.current = soundOn && audioReady;
  }, [soundOn, audioReady]);

  // Ton war eingeschaltet: bei der ersten Berührung wieder freigeben
  useEffect(() => {
    if (!soundOn || audioReady) return undefined;
    unlockAudio();
    const onGesture = () => unlockAudio();
    document.addEventListener('pointerdown', onGesture);
    document.addEventListener('keydown', onGesture);
    return () => {
      document.removeEventListener('pointerdown', onGesture);
      document.removeEventListener('keydown', onGesture);
    };
  }, [soundOn, audioReady, unlockAudio]);

  useEffect(() => () => {
    audioRef.current?.close().catch(() => {});
    audioRef.current = null;
  }, []);

  const soundActive = soundOn && audioReady;

  const toggleSound = () => {
    if (soundActive) {
      setSoundOn(false);
      writeSound(false);
      return;
    }
    setSoundOn(true);
    writeSound(true);
    // Probeton als Bestätigung
    const ctx = unlockAudio();
    ctx?.resume().then(() => playChime(ctx)).catch(() => {});
  };

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    try {
      const data = await getKitchenOrders();
      if (request !== requestRef.current) return;
      const list = Array.isArray(data) ? data : [];
      const known = knownRef.current;
      if (known) {
        const added = list.map((order) => order.id).filter((id) => !known.has(id));
        if (added.length > 0) {
          setFresh((current) => [...current, ...added]);
          setTimeout(() => setFresh((current) => current.filter((id) => !added.includes(id))), FLASH_MS);
          if (soundRef.current && audioRef.current) playChime(audioRef.current);
        }
      }
      knownRef.current = new Set([...(known || []), ...list.map((order) => order.id)]);
      setOrders(list);
      setFailed(false);
      setUpdatedAt(new Date());
    } catch {
      if (request === requestRef.current) setFailed(true);
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  // Bildschirm nicht abschalten lassen (falls unterstützt); nach Tab-Wechsel neu anfordern
  useEffect(() => {
    let lock = null;
    let active = true;
    const request = async () => {
      try {
        if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
        lock = await navigator.wakeLock.request('screen');
        if (!active) lock.release().catch(() => {});
      } catch {
        // nicht unterstützt oder verweigert
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') request();
    };
    request();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      lock?.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = () => {
    try {
      const action = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      Promise.resolve(action).catch(() => {});
    } catch {
      // Vollbild nicht möglich
    }
  };

  const changeStatus = async (order, status) => {
    setBusyId(order.id);
    // Eine laufende Abfrage würde den alten Stand zurückbringen
    requestRef.current += 1;
    try {
      const updated = await updateOrderStatus(order.id, status);
      requestRef.current += 1;
      const next = { ...order, ...(updated || {}), orderStatus: updated?.orderStatus || status };
      setOrders((list) => (KITCHEN_STATUSES.includes(next.orderStatus)
        ? list.map((o) => (o.id === order.id ? next : o))
        : list.filter((o) => o.id !== order.id)));
      return true;
    } catch {
      toast.error(t('orders.statusError'));
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const closeCancel = useCallback(() => setToCancel(null), []);

  const confirmCancel = async () => {
    setCancelling(true);
    const ok = await changeStatus(toCancel, 'CANCELLED');
    setCancelling(false);
    if (ok) setToCancel(null);
  };

  const canFullscreen = !!document.fullscreenEnabled;

  return (
    <div className="kitchen">
      <header className="kitchen-bar">
        <div className="kitchen-brand">
          <i className="bi bi-fire"></i>
          <div>
            <strong>{t('kitchen.title')}</strong>
            {name && <span>{name}</span>}
          </div>
        </div>
        <div className="kitchen-clock" role="timer" aria-label={t('kitchen.clock')}><bdi>{timeFormat().format(now)}</bdi></div>
        <div className="kitchen-tools">
          <button type="button" className={`kitchen-tool ${soundActive ? 'on' : 'attention'}`} aria-pressed={soundActive}
            onClick={toggleSound}>
            <i className={`bi ${soundActive ? 'bi-volume-up-fill' : 'bi-volume-mute-fill'}`}></i>
            <span>{t(soundActive ? 'kitchen.soundOn' : 'kitchen.enableSound')}</span>
          </button>
          {canFullscreen && (
            <button type="button" className="kitchen-tool" onClick={toggleFullscreen}>
              <i className={`bi ${fullscreen ? 'bi-fullscreen-exit' : 'bi-arrows-fullscreen'}`}></i>
              <span>{t(fullscreen ? 'kitchen.exitFullscreen' : 'kitchen.fullscreen')}</span>
            </button>
          )}
        </div>
      </header>

      {failed && updatedAt && (
        <div className="kitchen-alert" role="alert">
          <i className="bi bi-wifi-off"></i>
          <span>{t('kitchen.offlineSince', { time: timeFormat().format(updatedAt) })}</span>
        </div>
      )}

      {loading ? (
        <div className="kitchen-empty"><span className="spinner-border" role="status"></span></div>
      ) : !updatedAt ? (
        <div className="kitchen-empty" role="alert">
          <i className="bi bi-wifi-off"></i>
          <p>{t('kitchen.offline')}</p>
          <span>{t('kitchen.retrying')}</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="kitchen-empty">
          <i className="bi bi-cup-hot"></i>
          <p>{t('kitchen.empty')}</p>
          <span>{t('kitchen.emptyHint')}</span>
        </div>
      ) : (
        <div className="kitchen-columns">
          {COLUMNS.map((column) => {
            const list = orders.filter((order) => (order.orderStatus || 'PENDING') === column.status);
            return (
              <section key={column.status} className={`kitchen-col kitchen-col-${column.key}`}>
                <h2 className="kitchen-col-title">
                  <i className={`bi ${column.icon}`}></i>{t(`kitchen.columns.${column.key}`)}
                  <span className="kitchen-count">{list.length}</span>
                </h2>
                <div className="kitchen-col-body">
                  {list.length === 0 && <p className="kitchen-col-empty">{t('kitchen.columnEmpty')}</p>}
                  {list.map((order) => (
                    <OrderCard key={order.id} order={order} now={now} fresh={fresh.includes(order.id)}
                      busy={busyId === order.id} onAdvance={changeStatus} onCancel={setToCancel} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {toCancel && (
        <ConfirmDialog
          icon="bi-x-octagon"
          title={t('kitchen.cancelTitle', { number: isolated(`#${shortId(toCancel.id)}`) })}
          text={toCancel.paymentStatus === 'PAID' ? `${t('kitchen.cancelText')} ${t('kitchen.cancelRefund')}` : t('kitchen.cancelText')}
          confirmLabel={t('kitchen.cancelConfirm')}
          busy={cancelling}
          onConfirm={confirmCancel}
          onCancel={closeCancel}
        />
      )}
    </div>
  );
};

export default Kitchen;
