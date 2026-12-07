import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { deleteReservation, getReservations, updateReservationStatus } from '../../services/reservationService';
import { currentLocale } from '../../i18n';
import { apiErrorMessage } from '../../utils/apiErrors';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { ReservationStatusBadge } from '../../components/common/Badges';

const pad = (n) => String(n).padStart(2, '0');
// Datum als "yyyy-MM-dd" in lokaler Zeit (wie im Backend gespeichert)
const isoDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};
const parseDate = (value) => {
  const [y, m, d] = String(value).split('-').map(Number);
  return new Date(y, m - 1, d);
};

const FILTERS = ['upcoming', 'today', 'pending', 'all'];

// Anfrage-Parameter je Filter; ohne from/to liefert das Backend heute bis heute + 60 Tage
const filterParams = (filter) => {
  const now = new Date();
  if (filter === 'today') return { from: isoDate(now), to: isoDate(now) };
  if (filter === 'pending') return { status: 'PENDING' };
  if (filter === 'all') return { from: isoDate(addDays(now, -365)), to: isoDate(addDays(now, 365)) };
  return {};
};

// Überschrift einer Gruppe: Heute / Morgen / Gestern / Wochentag, darunter das Datum
const groupTitle = (value, t) => {
  const date = parseDate(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((date - today) / 86400000);
  const sub = new Intl.DateTimeFormat(currentLocale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  if (diff === 0) return { title: t('reservations.today'), sub };
  if (diff === 1) return { title: t('reservations.tomorrow'), sub };
  if (diff === -1) return { title: t('reservations.yesterday'), sub };
  return { title: new Intl.DateTimeFormat(currentLocale(), { weekday: 'long' }).format(date), sub };
};

const ACTIVE = ['PENDING', 'CONFIRMED'];

const Reservations = () => {
  const { t } = useTranslation();
  const [filter, setFilter] = useState('upcoming');
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  // Nur die Antwort der letzten Anfrage übernehmen (Filterwechsel, automatische Aktualisierung)
  const requestRef = useRef(0);

  const load = useCallback(async (silent = false) => {
    const request = ++requestRef.current;
    if (!silent) setLoading(true);
    try {
      const data = await getReservations(filterParams(filter));
      if (request !== requestRef.current) return;
      setReservations(Array.isArray(data) ? data : []);
      setFailed(false);
    } catch {
      if (request !== requestRef.current || silent) return;
      setFailed(true);
      toast.error(t('reservations.loadError'));
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [filter, t]);

  // Laden beim Filterwechsel, danach still jede Minute
  useEffect(() => {
    load();
    const timer = setInterval(() => load(true), 60000);
    return () => clearInterval(timer);
  }, [load]);

  const groups = useMemo(() => {
    const sorted = [...reservations].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    const map = new Map();
    sorted.forEach((r) => {
      if (!map.has(r.date)) map.set(r.date, []);
      map.get(r.date).push(r);
    });
    return [...map.entries()];
  }, [reservations]);

  const notifyChanged = () => window.dispatchEvent(new Event('reservations-changed'));

  const changeStatus = async (reservation, status) => {
    setBusyId(reservation.id);
    try {
      const updated = await updateReservationStatus(reservation.id, status);
      setReservations((list) => list.map((r) => (r.id === reservation.id ? { ...r, ...(updated || {}), status } : r)));
      toast.success(t('reservations.statusUpdated'));
      notifyChanged();
    } catch (error) {
      toast.error(apiErrorMessage(error, t));
    } finally {
      setBusyId(null);
    }
  };

  const closeDialog = useCallback(() => setToDelete(null), []);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteReservation(toDelete.id);
      setReservations((list) => list.filter((r) => r.id !== toDelete.id));
      toast.success(t('reservations.deleted'));
      setToDelete(null);
      notifyChanged();
    } catch (error) {
      toast.error(apiErrorMessage(error, t));
    } finally {
      setDeleting(false);
    }
  };

  const today = isoDate(new Date());

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t('reservations.title')}</h1>
          <p>{t('reservations.subtitle')}</p>
        </div>
        <button type="button" className="btn btn-light" onClick={() => load()} disabled={loading}>
          <i className="bi bi-arrow-clockwise"></i>{t('common.refresh')}
        </button>
      </div>

      <section className="card-x">
        <div className="filter-pills pb-3">
          {FILTERS.map((key) => (
            <button key={key} type="button" className={`filter-pill ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>
              {t(`reservations.filters.${key}`)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="loading-block"><span className="spinner-border" role="status"></span></div>
        ) : failed ? (
          <div className="empty-state">
            <i className="bi bi-cloud-slash"></i>
            <p>{t('reservations.loadError')}</p>
            <button type="button" className="btn btn-soft" onClick={() => load()}>
              <i className="bi bi-arrow-clockwise"></i>{t('website.retry')}
            </button>
          </div>
        ) : groups.length === 0 ? (
          <div className="empty-state"><i className="bi bi-calendar-x"></i>{t('reservations.empty')}</div>
        ) : null}
      </section>

      {!loading && !failed && groups.map(([date, items]) => {
        const { title, sub } = groupTitle(date, t);
        const guests = items.filter((r) => ACTIVE.includes(r.status)).reduce((sum, r) => sum + (Number(r.guests) || 0), 0);
        return (
          <section key={date} className={`card-x mt-3 ${date < today ? 'reservation-past' : ''}`}>
            <div className="card-x-header">
              <div>
                <h2>{title}</h2>
                <p className="sub">{sub}</p>
              </div>
              <span className="badge-x neutral no-dot"><i className="bi bi-people"></i>{t('reservations.guestsTotal', { count: guests })}</span>
            </div>
            <div className="table-scroll">
              <table className="table-x reservation-table">
                <thead>
                  <tr>
                    <th>{t('reservations.time')}</th>
                    <th>{t('reservations.guests')}</th>
                    <th>{t('reservations.guest')}</th>
                    <th>{t('reservations.note')}</th>
                    <th>{t('reservations.statusLabel')}</th>
                    <th>{t('reservations.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((r) => {
                    const busy = busyId === r.id;
                    return (
                      <tr key={r.id}>
                        <td className="nowrap"><span className="reservation-time"><bdi>{r.time}</bdi></span></td>
                        <td className="nowrap"><i className="bi bi-people"></i> <strong>{r.guests}</strong></td>
                        <td>
                          <p className="cell-title">{r.name}</p>
                          {r.phone && (
                            <p className="cell-sub">
                              <a href={`tel:${r.phone.replace(/[^\d+]/g, '')}`} className="link-btn"><bdi>{r.phone}</bdi></a>
                            </p>
                          )}
                          {r.email && <p className="cell-sub"><a href={`mailto:${r.email}`} className="link-btn"><bdi>{r.email}</bdi></a></p>}
                        </td>
                        <td>{r.note ? <p className="reservation-note">{r.note}</p> : <span className="text-muted">–</span>}</td>
                        <td><ReservationStatusBadge status={r.status} /></td>
                        <td>
                          <div className="actions flex-wrap">
                            {r.status !== 'CONFIRMED' && (
                              <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => changeStatus(r, 'CONFIRMED')}>
                                <i className="bi bi-check-lg"></i>{t('reservations.confirm')}
                              </button>
                            )}
                            {r.status === 'PENDING' && (
                              <button type="button" className="btn btn-sm btn-light" disabled={busy} onClick={() => changeStatus(r, 'DECLINED')}>
                                <i className="bi bi-x-lg"></i>{t('reservations.decline')}
                              </button>
                            )}
                            {r.status === 'CONFIRMED' && (
                              <button type="button" className="btn btn-sm btn-light" disabled={busy} onClick={() => changeStatus(r, 'CANCELLED')}>
                                <i className="bi bi-slash-circle"></i>{t('reservations.cancel')}
                              </button>
                            )}
                            <button type="button" className="action-btn danger" title={t('common.delete')} aria-label={t('common.delete')}
                              disabled={busy} onClick={() => setToDelete(r)}>
                              <i className="bi bi-trash3"></i>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      {toDelete && (
        <ConfirmDialog
          title={t('reservations.deleteTitle')}
          text={t('reservations.deleteText', { name: toDelete.name, date: groupTitle(toDelete.date, t).sub, time: toDelete.time })}
          confirmLabel={t('common.delete')}
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={closeDialog}
        />
      )}
    </>
  );
};

export default Reservations;
