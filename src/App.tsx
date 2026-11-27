/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AuthModal } from './components/AuthModal';
import { Home } from './pages/Home';
import { MenuPage } from './pages/MenuPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { SubscriptionsPage } from './pages/SubscriptionsPage';
import { DashboardPage } from './pages/DashboardPage';
import { AdminPage } from './pages/AdminPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { CateringPage } from './pages/CateringPage';

// Scroll to top helper on route change
function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function MainLayout() {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPromptMessage, setAuthPromptMessage] = useState<string | undefined>(undefined);

  const openAuthModal = (promptMessage?: string) => {
    setAuthPromptMessage(promptMessage);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setAuthModalOpen(false);
    setAuthPromptMessage(undefined);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFDF9] text-stone-900 selection:bg-orange-100 selection:text-orange-950">
      <ScrollToTop />
      <Navbar onOpenAuth={openAuthModal} />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home onOpenAuth={openAuthModal} />} />
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage onOpenAuth={openAuthModal} />} />
          <Route path="/subscriptions" element={<SubscriptionsPage onOpenAuth={openAuthModal} />} />
          <Route path="/catering" element={<CateringPage />} />
          <Route path="/dashboard" element={<DashboardPage onOpenAuth={openAuthModal} />} />
          <Route path="/admin" element={<AdminPage onOpenAuth={() => openAuthModal()} />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          {/* Catch-all redirect to Home */}
          <Route path="*" element={<Home onOpenAuth={openAuthModal} />} />
        </Routes>
      </main>

      <Footer />
      <AuthModal
        isOpen={authModalOpen}
        onClose={closeAuthModal}
        promptMessage={authPromptMessage}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <MainLayout />
      </BrowserRouter>
    </AppProvider>
  );
}
