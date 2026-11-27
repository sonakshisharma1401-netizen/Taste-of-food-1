import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  UtensilsCrossed,
  ShoppingBag,
  User,
  Menu as MenuIcon,
  X,
  MapPin,
  ShieldCheck,
  CalendarCheck,
  LogIn,
  LogOut,
  ChevronDown,
  Cake,
  Phone,
  Bell,
  Package,
  Loader2
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface NavbarProps {
  onOpenAuth: (promptMessage?: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenAuth }) => {
  const {
    user,
    firebaseAuthUser,
    isLoadingAuth,
    businessSettings,
    logout,
    cartCount,
    loginWithGoogle,
    isLoggingInGoogle
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isVerifiedOwner = Boolean(firebaseAuthUser && user?.role === 'admin');
  const activeCoupons = businessSettings.coupons.filter((c) => c.isActive);
  const topCoupon = activeCoupons[0];

  const handleQuickGoogleLogin = async () => {
    try {
      await loginWithGoogle();
    } catch {
      // If popup blocked or failed, open full AuthModal so user sees detailed error / email fallback
      onOpenAuth();
    }
  };

  const handleLogout = async () => {
    setUserDropdownOpen(false);
    setMobileMenuOpen(false);
    await logout();
    navigate('/');
  };

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Food Menu', path: '/menu' },
    { name: 'Student Thalis', path: '/subscriptions' },
    { name: 'Birthday & Catering', path: '/catering', badge: 'Special' },
    { name: 'About Us', path: '/about' },
    { name: 'Contact', path: '/contact' }
  ];

  const isActive = (path: string) => {
    if (path === '/' && location.pathname === '/') return true;
    if (path !== '/' && location.pathname.startsWith(path)) return true;
    return false;
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FFFDF9]/95 backdrop-blur-md border-b border-amber-900/10 shadow-xs">
      {/* Top student announcement bar */}
      <div className="bg-gradient-to-r from-amber-700 via-orange-600 to-emerald-800 text-white text-xs py-1.5 px-4 font-medium">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="bg-amber-400 text-amber-950 font-bold px-2 py-0.5 rounded-full text-[10px] uppercase tracking-wide">
              Dehradun Hub
            </span>
            <span className="hidden sm:inline">
              Serving UPES, Graphic Era, DIT & All Dehradun PGs • Owner: {businessSettings.ownerName}
            </span>
            <span className="sm:hidden">Dehradun Student Tiffin & Catering</span>
          </div>
          <div className="flex items-center gap-3">
            <a
              href={`tel:+91${businessSettings.phone}`}
              className="flex items-center gap-1 text-white hover:text-amber-200 transition-colors font-bold"
            >
              <Phone className="w-3.5 h-3.5 text-amber-300" />
              <span>+91 {businessSettings.phone}</span>
            </a>
          </div>
        </div>
      </div>

      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center text-white shadow-md shadow-orange-500/20 group-hover:scale-105 transition-transform">
              <UtensilsCrossed className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-stone-900">
                  {businessSettings.restaurantName === 'Taste of Food' ? (
                    <>
                      Taste of <span className="text-orange-600">Food</span>
                    </>
                  ) : (
                    businessSettings.restaurantName
                  )}
                </span>
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-600" />
              </div>
              <p className="text-[10px] sm:text-[11px] font-semibold text-stone-700 tracking-wider uppercase hidden xs:block">
                {businessSettings.tagline}
              </p>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <div className="hidden lg:flex items-center gap-1 xl:gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`px-3 py-2 rounded-xl text-sm font-semibold transition-colors relative ${
                  isActive(link.path)
                    ? 'bg-orange-50 text-orange-600 font-bold'
                    : 'text-stone-700 hover:text-orange-600 hover:bg-stone-50'
                }`}
              >
                <span>{link.name}</span>
                {link.badge && (
                  <span className="ml-1 bg-orange-600 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full uppercase">
                    {link.badge}
                  </span>
                )}
              </Link>
            ))}
            {isVerifiedOwner && (
              <Link
                to="/admin"
                className="ml-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200 transition-colors flex items-center gap-1"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Owner Dashboard
              </Link>
            )}
          </div>

          {/* Actions: Notifications, Cart, User Profile, Auth */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="relative p-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors"
                title="Campus Notifications & Alerts"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5 text-stone-700" />
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-orange-600 rounded-full ring-2 ring-white animate-pulse" />
              </button>

              {notificationsOpen && (
                <div
                  className="absolute right-0 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 mt-2 w-80 sm:w-96 bg-white rounded-3xl shadow-2xl border border-stone-200 p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150 space-y-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                    <div className="flex items-center gap-1.5 font-black text-xs text-stone-900">
                      <Bell className="w-3.5 h-3.5 text-orange-600" />
                      <span>Campus Food Announcements</span>
                    </div>
                    <button
                      onClick={() => setNotificationsOpen(false)}
                      className="text-stone-400 hover:text-stone-600 text-xs font-bold"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="space-y-2 text-xs divide-y divide-stone-100">
                    <div className="pt-2 first:pt-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span className="font-bold text-stone-900">
                          {topCoupon ? `${topCoupon.code} Promo Code Live` : 'Student Offers Live'}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-600">
                        {topCoupon
                          ? `Get ${topCoupon.discountPercent}% off up to ₹${topCoupon.maxDiscount} on orders above ₹${topCoupon.minOrder} using code `
                          : 'Use promo code '}
                        <strong>{topCoupon?.code || 'STUDENT99'}</strong>.
                      </p>
                    </div>

                    <div className="pt-2 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-orange-500" />
                        <span className="font-bold text-stone-900">Hostel Tiffin Delivery Schedule</span>
                      </div>
                      <p className="text-[11px] text-stone-600">
                        Lunch boxes leave kitchen at 12:15 PM (Arrive 12:45-1:30 PM). Dinner arrives 7:45-8:45 PM.
                      </p>
                    </div>

                    <div className="pt-2 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-purple-500" />
                        <span className="font-bold text-stone-900">Birthday Catering Booking</span>
                      </div>
                      <p className="text-[11px] text-stone-600">
                        Planning a hostel or PG birthday? Free warmers and cutlery included for 20+ guests!
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-stone-100 text-center">
                    <Link
                      to="/menu"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-[11px] text-orange-600 font-bold hover:underline"
                    >
                      Explore Today's Specials →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Cart Button */}
            <Link
              to="/cart"
              className="relative p-2.5 rounded-xl bg-amber-50 text-stone-800 hover:bg-orange-100 transition-colors border border-amber-200/60 flex items-center gap-2"
              title="View Cart"
            >
              <ShoppingBag className="w-5 h-5 text-orange-600" />
              <span className="hidden sm:inline text-xs font-bold text-stone-800">Cart</span>
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-orange-600 text-white text-[11px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow-xs animate-pulse">
                  {cartCount}
                </span>
              )}
            </Link>

            {/* User Dropdown / Google Sign-In */}
            {isLoadingAuth ? (
              <div className="px-3 py-2 rounded-xl bg-stone-100 text-stone-500 flex items-center gap-2 text-xs font-semibold">
                <Loader2 className="w-4 h-4 animate-spin text-orange-600" />
                <span className="hidden sm:inline">Checking...</span>
              </div>
            ) : user && firebaseAuthUser ? (
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-sm font-medium transition-colors"
                >
                  <img
                    src={
                      user.photoURL ||
                      user.avatarUrl ||
                      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80'
                    }
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover ring-2 ring-orange-500/40"
                  />
                  <span className="max-w-[90px] truncate hidden sm:inline font-bold">
                    {user.name.split(' ')[0]}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-stone-500" />
                </button>

                {/* Dropdown Menu */}
                {userDropdownOpen && (
                  <div
                    className="absolute right-0 mt-2 w-68 bg-white rounded-2xl shadow-xl border border-stone-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150"
                    onClick={() => setUserDropdownOpen(false)}
                  >
                    <div className="px-4 py-2.5 border-b border-stone-100 flex items-center gap-3">
                      <img
                        src={
                          user.photoURL ||
                          user.avatarUrl ||
                          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80'
                        }
                        alt={user.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border border-orange-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-black text-stone-900 truncate">{user.name}</p>
                        <p className="text-[11px] text-stone-500 truncate">{user.email}</p>
                        <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[140px]">{user.area || 'Dehradun'}</span>
                        </div>
                      </div>
                    </div>

                    <Link
                      to="/dashboard?tab=profile"
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 hover:bg-orange-50 hover:text-orange-700 font-medium"
                    >
                      <User className="w-4 h-4 text-orange-600" />
                      My Profile
                    </Link>

                    <Link
                      to="/dashboard?tab=orders"
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 hover:bg-orange-50 hover:text-orange-700 font-medium"
                    >
                      <Package className="w-4 h-4 text-amber-600" />
                      My Orders
                    </Link>

                    <Link
                      to="/dashboard?tab=profile#addresses"
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 hover:bg-orange-50 hover:text-orange-700 font-medium"
                    >
                      <MapPin className="w-4 h-4 text-rose-600" />
                      My Addresses
                    </Link>

                    <Link
                      to="/dashboard?tab=subscriptions"
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 hover:bg-orange-50 hover:text-orange-700 font-medium"
                    >
                      <CalendarCheck className="w-4 h-4 text-emerald-600" />
                      My Meal Subscriptions
                    </Link>

                    <Link
                      to="/catering"
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 hover:bg-orange-50 hover:text-orange-700 font-medium"
                    >
                      <Cake className="w-4 h-4 text-purple-600" />
                      Birthday & Catering
                    </Link>

                    {isVerifiedOwner && (
                      <Link
                        to="/admin"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-emerald-800 bg-emerald-50/70 hover:bg-emerald-100 font-bold"
                      >
                        <ShieldCheck className="w-4 h-4 text-emerald-700" />
                        Owner Dashboard
                      </Link>
                    )}

                    <div className="border-t border-stone-100 my-1"></div>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50 font-bold"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isLoggingInGoogle}
                  onClick={handleQuickGoogleLogin}
                  className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-amber-50 hover:border-orange-300 text-stone-800 font-bold text-xs shadow-xs transition-all disabled:opacity-60"
                >
                  {isLoggingInGoogle ? (
                    <Loader2 className="w-4 h-4 animate-spin text-orange-600" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z" />
                      <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
                    </svg>
                  )}
                  <span>Sign in with Google</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth()}
                  className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-orange-600/20 transition-all hover:scale-102"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign In</span>
                </button>
              </div>
            )}

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle mobile menu"
              className="lg:hidden p-2 rounded-xl text-stone-700 hover:bg-stone-100"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <MenuIcon className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-stone-200 bg-[#FFFDF9] px-4 pt-3 pb-6 space-y-2 shadow-lg animate-in slide-in-from-top duration-200">
          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-4 py-3 rounded-xl text-base font-semibold ${
                isActive(link.path)
                  ? 'bg-orange-500 text-white'
                  : 'text-stone-800 hover:bg-orange-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span>{link.name}</span>
                {link.badge && (
                  <span className="bg-amber-400 text-stone-900 text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
                    {link.badge}
                  </span>
                )}
              </div>
            </Link>
          ))}

          {user && firebaseAuthUser && (
            <>
              <Link
                to="/dashboard?tab=profile"
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-3 rounded-xl text-base font-semibold text-stone-800 hover:bg-orange-50 flex items-center gap-2"
              >
                <User className="w-5 h-5 text-orange-600" />
                My Profile & Orders
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full px-4 py-3 rounded-xl text-base font-bold text-red-600 bg-red-50 hover:bg-red-100 flex items-center gap-2"
              >
                <LogOut className="w-5 h-5" />
                Sign Out
              </button>
            </>
          )}

          {isVerifiedOwner && (
            <Link
              to="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="px-4 py-3 rounded-xl text-base font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 flex items-center gap-2"
            >
              <ShieldCheck className="w-5 h-5 text-emerald-700" />
              Owner Dashboard
            </Link>
          )}

          {!isLoadingAuth && !firebaseAuthUser && (
            <div className="pt-2 space-y-2">
              <button
                type="button"
                disabled={isLoggingInGoogle}
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleQuickGoogleLogin();
                }}
                className="w-full py-3 rounded-xl border-2 border-stone-200 bg-white text-stone-900 font-black text-sm flex items-center justify-center gap-2.5 shadow-xs"
              >
                {isLoggingInGoogle ? (
                  <Loader2 className="w-4 h-4 animate-spin text-orange-600" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z" />
                    <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth();
                }}
                className="w-full py-3 rounded-xl bg-orange-600 text-white font-bold text-center flex items-center justify-center gap-2 shadow-md"
              >
                <LogIn className="w-5 h-5" />
                Sign In with Email / Register
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
