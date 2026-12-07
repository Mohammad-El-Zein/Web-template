import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useTranslation } from 'react-i18next';
import Sidebar from './components/Layout/Sidebar';
import Topbar from './components/Layout/Topbar';
import Dashboard from './pages/Dashboard/Dashboard';
import Foods from './pages/Foods/Foods';
import FoodForm from './pages/FoodForm/FoodForm';
import Categories from './pages/Categories/Categories';
import CategoryForm from './pages/CategoryForm/CategoryForm';
import Reviews from './pages/Reviews/Reviews';
import ReviewForm from './pages/ReviewForm/ReviewForm';
import WebsiteLayout from './pages/Website/WebsiteLayout';
import General from './pages/Website/General';
import Home from './pages/Website/Home';
import About from './pages/Website/About';
import Contact from './pages/Website/Contact';
import Ordering from './pages/Website/Ordering';
import ReservationSettings from './pages/Website/ReservationSettings';
import PizzaBuilder from './pages/Website/PizzaBuilder';
import Legal from './pages/Website/Legal';
import Orders from './pages/Orders/Orders';
import Reservations from './pages/Reservations/Reservations';
import Kitchen from './pages/Kitchen/Kitchen';
import Profile from './pages/Profile/Profile';
import Login from './pages/Login/Login';
import { AdminContext } from './context/AdminContext';
import { clearToken, getToken } from './services/api';
import { getProfile } from './services/authService';

const pageTitleKey = (path) => {
  const websitePage = path.match(/^\/website\/(general|home|about|contact|ordering|reservations|pizza|legal)/);
  if (websitePage) return `website.${websitePage[1]}.title`;
  if (path.startsWith('/website')) return 'nav.websiteSection';
  if (path.startsWith('/foods/new')) return 'form.addTitle';
  if (path.match(/^\/foods\/[^/]+\/edit/)) return 'form.editTitle';
  if (path.startsWith('/foods')) return 'foods.title';
  if (path.startsWith('/categories/new')) return 'categoryForm.addTitle';
  if (path.match(/^\/categories\/[^/]+\/edit/)) return 'categoryForm.editTitle';
  if (path.startsWith('/categories')) return 'categories.title';
  if (path.startsWith('/reviews/new')) return 'reviewForm.addTitle';
  if (path.match(/^\/reviews\/[^/]+\/edit/)) return 'reviewForm.editTitle';
  if (path.startsWith('/reviews')) return 'reviews.title';
  if (path.startsWith('/orders')) return 'orders.title';
  if (path.startsWith('/reservations')) return 'reservations.title';
  if (path.startsWith('/profile')) return 'profile.title';
  return 'nav.dashboard';
};

const App = () => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const [loggedIn, setLoggedIn] = useState(!!getToken());
  const [profile, setProfile] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const logout = useCallback(() => {
    clearToken();
    setProfile(null);
    setLoggedIn(false);
  }, []);

  // Wird von api.js ausgelöst, wenn der Token abgelaufen ist
  useEffect(() => {
    const onForcedLogout = () => {
      setProfile(null);
      setLoggedIn(false);
      toast.error(t('session.expired'));
    };
    window.addEventListener('admin-logout', onForcedLogout);
    return () => window.removeEventListener('admin-logout', onForcedLogout);
  }, [t]);

  useEffect(() => {
    if (!loggedIn) return;
    getProfile().then(setProfile).catch(() => {});
  }, [loggedIn]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const contextValue = useMemo(() => ({ profile, setProfile, logout }), [profile, logout]);
  const toastPosition = i18n.dir() === 'rtl' ? 'top-left' : 'top-right';

  if (!loggedIn) {
    return (
      <>
        <ToastContainer position={toastPosition} rtl={i18n.dir() === 'rtl'} />
        <Login onLogin={() => setLoggedIn(true)} />
      </>
    );
  }

  // Küchenansicht im Vollbild, ohne Seitenleiste und Kopfzeile (Anmeldung trotzdem nötig)
  if (location.pathname.startsWith('/kitchen')) {
    return (
      <AdminContext.Provider value={contextValue}>
        <Kitchen />
        <ToastContainer position={toastPosition} rtl={i18n.dir() === 'rtl'} theme="dark" />
      </AdminContext.Provider>
    );
  }

  return (
    <AdminContext.Provider value={contextValue}>
      <div className="admin-shell">
        <Sidebar open={sidebarOpen} onNavigate={() => setSidebarOpen(false)} />
        <div className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(false)}></div>

        <div className="main-area">
          <Topbar title={t(pageTitleKey(location.pathname))} onMenuClick={() => setSidebarOpen(true)} />
          <main className="page">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/foods" element={<Foods />} />
              <Route path="/foods/new" element={<FoodForm />} />
              <Route path="/foods/:id/edit" element={<FoodForm />} />
              <Route path="/categories" element={<Categories />} />
              <Route path="/categories/new" element={<CategoryForm />} />
              <Route path="/categories/:id/edit" element={<CategoryForm />} />
              <Route path="/reviews" element={<Reviews />} />
              <Route path="/reviews/new" element={<ReviewForm />} />
              <Route path="/reviews/:id/edit" element={<ReviewForm />} />
              <Route path="/orders" element={<Orders />} />
              <Route path="/reservations" element={<Reservations />} />
              {/* Website-Inhalte: gemeinsamer Zustand im Layout, eine Seite pro Bereich */}
              <Route path="/website" element={<WebsiteLayout />}>
                <Route index element={<Navigate to="general" replace />} />
                <Route path="general" element={<General />} />
                <Route path="home" element={<Home />} />
                <Route path="about" element={<About />} />
                <Route path="contact" element={<Contact />} />
                <Route path="ordering" element={<Ordering />} />
                <Route path="reservations" element={<ReservationSettings />} />
                <Route path="pizza" element={<PizzaBuilder />} />
                <Route path="legal" element={<Legal />} />
              </Route>
              <Route path="/profile" element={<Profile />} />
              {/* alte Adressen */}
              <Route path="/add" element={<Navigate to="/foods/new" replace />} />
              <Route path="/list" element={<Navigate to="/foods" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </div>
      <ToastContainer position={toastPosition} rtl={i18n.dir() === 'rtl'} />
    </AdminContext.Provider>
  );
};

export default App;
