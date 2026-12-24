import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Grid3x3, Heart, ShoppingCart, User, X, ChevronRight, LogOut } from 'lucide-react';
import CartContext from '../context/CartContext';
import AuthContext from '../context/AuthContext';

export const MobileBottomNav = () => {
  const location = useLocation();
  const { cartItems, wishlistItems } = React.useContext(CartContext);
  const { user, logout } = React.useContext(AuthContext);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const navItems = [
    { path: '/home', icon: Home, label: 'Home' },
    { path: '/shop', icon: Grid3x3, label: 'Categories', isCategories: true },
    { path: '/wishlist', icon: Heart, label: 'Wishlist', count: wishlistItems.length },
    { path: '/checkout', icon: ShoppingCart, label: 'Cart', count: cartItems.length },
    { path: '/profile', icon: User, label: 'Profile' },
  ];

  const categoryLinks = [
    { label: 'CATALOGUE', to: '/shop' },
    { label: 'MEN', to: '/shop?gender=Men' },
    { label: 'WOMEN', to: '/shop?gender=Women' },
    { label: 'KIDS', to: '/shop?gender=Kids' },
    { label: 'FAVOURITE', to: '/wishlist', count: wishlistItems.length },
  ];

  // Close sheet on route change
  useEffect(() => {
    setCategoriesOpen(false);
  }, [location.pathname, location.search]);

  // Close sheet on Escape key
  useEffect(() => {
    if (!categoriesOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setCategoriesOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [categoriesOpen]);

  const isActive = (item) => {
    if (item.isCategories) {
      return categoriesOpen || location.pathname.startsWith('/shop');
    }
    if (item.path === '/home') return location.pathname === '/home';
    return location.pathname.startsWith(item.path);
  };

  return (
    <>
      {/* Backdrop for Categories bottom sheet */}
      {categoriesOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-[1100] lg:hidden"
          onClick={() => setCategoriesOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Categories slide-up sheet above bottom bar */}
      <div
        className={`fixed left-0 right-0 bottom-16 bg-white dark:bg-gray-900 rounded-t-2xl shadow-2xl border-t border-gray-200 dark:border-gray-800 z-[1200] lg:hidden font-Poppins transition-transform duration-300 ease-out ${
          categoriesOpen ? 'translate-y-0' : 'translate-y-full pointer-events-none'
        }`}
        aria-hidden={!categoriesOpen}
      >
        <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-gray-100 dark:border-gray-800">
          <h3 className="text-sm font-black uppercase tracking-wider text-gray-900 dark:text-white">
            Categories
          </h3>
          <button
            type="button"
            onClick={() => setCategoriesOpen(false)}
            className="p-1 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition"
            aria-label="Close Categories"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="px-5 py-2 flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
          {categoryLinks.map((link) => (
            <Link
              key={link.label}
              to={link.to}
              onClick={() => setCategoriesOpen(false)}
              className="flex items-center justify-between py-3.5 text-sm font-bold uppercase tracking-tight text-black dark:text-white hover:text-brand-burgundy transition-colors"
            >
              <span className="flex items-center gap-2">
                {link.label}
                {link.count > 0 && (
                  <span className="bg-brand-burgundy text-white text-[10px] font-bold rounded-full px-1.5 py-0.5 leading-none">
                    {link.count > 9 ? '9+' : link.count}
                  </span>
                )}
              </span>
              <ChevronRight size={16} className="text-gray-400" />
            </Link>
          ))}
        </nav>

        <div className="px-5 pt-2 pb-4">
          {user ? (
            <button
              type="button"
              onClick={() => {
                setCategoriesOpen(false);
                logout();
              }}
              className="w-full border border-red-500 text-red-500 rounded-md py-2.5 font-bold uppercase tracking-wider text-xs flex justify-center items-center gap-2 hover:bg-red-50 transition"
            >
              <LogOut size={14} /> LOGOUT
            </button>
          ) : (
            <Link
              to="/login"
              onClick={() => setCategoriesOpen(false)}
              className="block w-full bg-black text-white py-3 rounded-md font-bold uppercase text-xs tracking-wider text-center hover:bg-neutral-800 transition"
            >
              SIGN UP / LOGIN
            </Link>
          )}
        </div>
      </div>

      {/* Bottom Navigation Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 z-[1300] lg:hidden">
        <div className="flex justify-around items-center h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);

            if (item.isCategories) {
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setCategoriesOpen((prev) => !prev)}
                  className={`flex flex-col items-center justify-center flex-1 h-full relative transition-colors ${
                    active ? 'text-brand-burgundy' : 'text-gray-500 dark:text-gray-400'
                  }`}
                  aria-expanded={categoriesOpen}
                  aria-label="Categories"
                >
                  <Icon size={22} />
                  <span className="text-[10px] mt-1 font-medium">{item.label}</span>
                </button>
              );
            }

            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setCategoriesOpen(false)}
                className={`flex flex-col items-center justify-center flex-1 h-full relative transition-colors ${
                  active ? 'text-brand-burgundy' : 'text-gray-500 dark:text-gray-400'
                }`}
              >
                <div className="relative">
                  <Icon size={22} />
                  {item.count > 0 && (
                    <span className="absolute -top-2 -right-2 bg-brand-burgundy text-white text-[10px] font-bold rounded-full h-4 w-4 flex items-center justify-center">
                      {item.count > 9 ? '9+' : item.count}
                    </span>
                  )}
                </div>
                <span className="text-[10px] mt-1 font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
};
