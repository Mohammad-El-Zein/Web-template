import React, { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBranding } from '../../hooks/useBranding';
import { WEBSITE_URL } from '../../constants';
import { getReservations } from '../../services/reservationService';

const Sidebar = ({ open, onNavigate }) => {
  const { t } = useTranslation();
  const { name, logo } = useBranding();
  const [pendingReservations, setPendingReservations] = useState(0);

  // Offene Reservierungsanfragen: beim Start, jede Minute und nach Änderungen auf der Reservierungsseite
  useEffect(() => {
    const refresh = () => getReservations({ status: 'PENDING' })
      .then((list) => setPendingReservations(Array.isArray(list) ? list.length : 0))
      .catch(() => {});
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener('reservations-changed', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('reservations-changed', refresh);
    };
  }, []);

  const link = (to, icon, label, end = false, badge = 0) => (
    <NavLink to={to} end={end} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} onClick={onNavigate}>
      <i className={`bi ${icon}`}></i>
      <span>{label}</span>
      {badge > 0 && <span className="sidebar-badge" title={t('reservations.pendingCount', { count: badge })}>{badge}</span>}
    </NavLink>
  );

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label={t('nav.menu')}>
      <NavLink to="/" className="sidebar-brand" onClick={onNavigate}>
        <img src={logo} alt="" />
        <span className="sidebar-brand-text">
          <strong>{name}</strong>
          <span>Admin</span>
        </span>
      </NavLink>

      <nav className="sidebar-nav">
        <div className="sidebar-section">{t('nav.main')}</div>
        {link('/', 'bi-grid-1x2', t('nav.dashboard'), true)}
        {link('/orders', 'bi-receipt', t('nav.orders'))}
        {link('/reservations', 'bi-calendar-check', t('nav.reservations'), false, pendingReservations)}
        {/* Küchenansicht im neuen Tab, z. B. für ein Tablet in der Küche */}
        <Link to="/kitchen" target="_blank" rel="noreferrer" className="sidebar-link" onClick={onNavigate}>
          <i className="bi bi-fire"></i>
          <span>{t('nav.kitchen')}</span>
          <i className="bi bi-box-arrow-up-right sidebar-link-ext" aria-hidden="true"></i>
        </Link>

        <div className="sidebar-section">{t('nav.websiteSection')}</div>
        {link('/website/general', 'bi-sliders', t('website.general.title'))}
        {link('/website/home', 'bi-house', t('website.home.title'))}
        {link('/website/about', 'bi-info-circle', t('website.about.title'))}
        {link('/website/contact', 'bi-clock', t('website.contact.title'))}
        {link('/website/ordering', 'bi-bag', t('website.ordering.title'))}
        {link('/website/reservations', 'bi-calendar2-week', t('website.reservations.title'))}
        {link('/website/pizza', 'bi-pie-chart', t('website.pizza.title'))}
        {link('/website/legal', 'bi-file-earmark-text', t('website.legal.title'))}

        <div className="sidebar-section">{t('nav.manage')}</div>
        {link('/foods', 'bi-egg-fried', t('nav.foods'), true)}
        {link('/foods/new', 'bi-plus-circle', t('nav.addFood'))}
        {link('/categories', 'bi-tags', t('nav.categories'))}
        {link('/reviews', 'bi-chat-quote', t('nav.reviews'))}
        {link('/profile', 'bi-person-circle', t('nav.profile'))}
      </nav>

      <div className="sidebar-footer">
        <a href={WEBSITE_URL} target="_blank" rel="noreferrer" className="sidebar-link">
          <i className="bi bi-box-arrow-up-right"></i>
          <span>{t('nav.website')}</span>
        </a>
      </div>
    </aside>
  );
};

export default Sidebar;
