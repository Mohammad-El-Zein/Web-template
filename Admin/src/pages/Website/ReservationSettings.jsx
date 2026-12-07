import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useWebsite } from './WebsiteContext';
import { FieldError, NumberField, SwitchRow } from './WebsiteFields';
import { SLOT_MINUTES } from './settingsForm';

// Tischreservierung auf der Website; die Zeitfenster richten sich nach den Öffnungszeiten
const ReservationSettings = () => {
  const { t } = useTranslation();
  const { draft, change, hasError } = useWebsite();
  const { reservations } = draft;
  const set = (key) => (value) => change((d) => { d.reservations[key] = value; });
  const minutes = t('website.units.minutes');

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t('website.reservations.title')}</h1>
          <p>{t('website.reservations.subtitle')}</p>
        </div>
      </div>

      <div className="form-grid">
        <section className="card-x">
          <div className="card-x-header"><h2>{t('website.reservations.timesTitle')}</h2></div>
          <div className="card-x-body">
            <SwitchRow id="res-enabled" label={t('website.reservations.enabled')} hint={t('website.reservations.enabledHint')}
              checked={reservations.enabled} onChange={set('enabled')} />
            <div className="row g-3 mt-1">
              <div className="col-sm-6">
                <div className="mb-3">
                  <label htmlFor="res-slot" className="form-label">{t('website.reservations.slotMinutes')}</label>
                  <select id="res-slot" className={`form-select ${hasError('reservations.slotMinutes') ? 'invalid' : ''}`}
                    value={reservations.slotMinutes} onChange={(e) => set('slotMinutes')(Number(e.target.value))}>
                    {SLOT_MINUTES.map((value) => <option key={value} value={value}>{value} {minutes}</option>)}
                  </select>
                  <p className="form-hint">{t('website.reservations.slotMinutesHint')}</p>
                  <FieldError path="reservations.slotMinutes" />
                </div>
              </div>
              <div className="col-sm-6">
                <NumberField id="res-days" label={t('website.reservations.maxDaysAhead')} hint={t('website.reservations.maxDaysAheadHint')}
                  path="reservations.maxDaysAhead" unit={t('website.units.days')}
                  value={reservations.maxDaysAhead} onChange={set('maxDaysAhead')} />
              </div>
              <div className="col-sm-6">
                <NumberField id="res-lead" label={t('website.reservations.minLead')} hint={t('website.reservations.minLeadHint')}
                  path="reservations.minLeadMinutes" unit={minutes}
                  value={reservations.minLeadMinutes} onChange={set('minLeadMinutes')} />
              </div>
              <div className="col-sm-6">
                <NumberField id="res-last" label={t('website.reservations.lastSlot')} hint={t('website.reservations.lastSlotHint')}
                  path="reservations.lastSlotBeforeCloseMinutes" unit={minutes}
                  value={reservations.lastSlotBeforeCloseMinutes} onChange={set('lastSlotBeforeCloseMinutes')} />
              </div>
            </div>
            <p className="form-hint mb-0">
              <i className="bi bi-clock"></i> {t('website.reservations.hoursHint')}{' '}
              <Link to="/website/contact" className="link-btn">{t('website.contact.title')}</Link>
            </p>
          </div>
        </section>

        <section className="card-x">
          <div className="card-x-header"><h2>{t('website.reservations.capacityTitle')}</h2></div>
          <div className="card-x-body">
            <NumberField id="res-guests" label={t('website.reservations.maxGuests')} hint={t('website.reservations.maxGuestsHint')}
              path="reservations.maxGuests" unit={t('website.units.guests')}
              value={reservations.maxGuests} onChange={set('maxGuests')} />
            <NumberField id="res-slot-guests" label={t('website.reservations.maxGuestsPerSlot')}
              hint={t('website.reservations.maxGuestsPerSlotHint')} path="reservations.maxGuestsPerSlot" unit={t('website.units.guests')}
              value={reservations.maxGuestsPerSlot} onChange={set('maxGuestsPerSlot')} />
          </div>
        </section>
      </div>
    </>
  );
};

export default ReservationSettings;
