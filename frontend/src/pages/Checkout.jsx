import React, { useState, useContext, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import CartContext from '../context/CartContext';
import AuthContext from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { CreditCard, CheckCircle, Copy, Check, ShoppingBag, ArrowRight, Sparkles, Tag, X, Award } from 'lucide-react';

export const Checkout = () => {
  const navigate = useNavigate();
  const { cartItems, prices, couponCode, clearCart, applyCoupon, removeCoupon } = useContext(CartContext);
  const { user } = useContext(AuthContext);
  const toast = useToast();

  // Coupon picker state
  const [couponInput, setCouponInput] = useState('');
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [couponsLoading, setCouponsLoading] = useState(false);
  const [showCouponList, setShowCouponList] = useState(false);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const couponBoxRef = useRef(null);

  // Reward points state (10 points = ₹1)
  const [availablePoints, setAvailablePoints] = useState(0);
  const [pointsInput, setPointsInput] = useState('');
  const [appliedPoints, setAppliedPoints] = useState(0);

  useEffect(() => {
    if (!user) {
      setAvailablePoints(0);
      setAppliedPoints(0);
      return;
    }
    const fetchPoints = async () => {
      try {
        const { data } = await axios.get('/api/users/profile');
        setAvailablePoints(Math.max(0, Math.floor(Number(data?.rewardPoints) || 0)));
      } catch (_) {
        setAvailablePoints(0);
      }
    };
    fetchPoints();
  }, [user]);

  const maxRedeemablePoints = Math.min(availablePoints, Math.floor(prices.totalPrice * 10));
  const effectivePointsUsed = Math.min(appliedPoints, maxRedeemablePoints);
  const rewardDiscount = Math.round((effectivePointsUsed / 10) * 100) / 100;
  const payableTotal = Math.max(0, Math.round((prices.totalPrice - rewardDiscount) * 100) / 100);

  const handleApplyPoints = (rawVal) => {
    const requested = Math.floor(Number(rawVal) || 0);
    if (requested <= 0) {
      toast.warning('Enter reward points to redeem.');
      return;
    }
    if (availablePoints <= 0) {
      toast.warning('You have no reward points available yet.');
      return;
    }
    if (requested > availablePoints) {
      toast.error(`You only have ${availablePoints} reward points available.`);
      return;
    }
    const capped = Math.min(requested, maxRedeemablePoints);
    setAppliedPoints(capped);
    setPointsInput(String(capped));
    toast.success(`Applied ${capped} points (-₹${(capped / 10).toFixed(2)})!`);
  };

  useEffect(() => {
    const fetchActiveCoupons = async () => {
      setCouponsLoading(true);
      try {
        const { data } = await axios.get('/api/coupons/active');
        setAvailableCoupons(Array.isArray(data) ? data : []);
      } catch (_) {
        setAvailableCoupons([]);
      } finally {
        setCouponsLoading(false);
      }
    };
    fetchActiveCoupons();
  }, []);

  useEffect(() => {
    if (!showCouponList) return;
    const handleOutside = (e) => {
      if (couponBoxRef.current && !couponBoxRef.current.contains(e.target)) {
        setShowCouponList(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showCouponList]);

  const handleApplyCouponCode = async (rawCode) => {
    const code = String(rawCode || couponInput).trim().toUpperCase();
    if (!code) {
      toast.warning('Please enter or select a coupon code.');
      return;
    }
    if (!user) {
      toast.warning('Please log in to apply a coupon code.');
      return;
    }
    setApplyingCoupon(true);
    try {
      const result = await applyCoupon(code);
      if (result.success) {
        toast.success(result.message);
        setCouponInput(code);
        setShowCouponList(false);
      } else {
        toast.error(result.message);
      }
    } finally {
      setApplyingCoupon(false);
    }
  };

  const formatCouponOffer = (c) => {
    if (c.discountType === 'Percentage') return `${c.discountValue}% OFF`;
    if (c.discountType === 'Fixed') return `₹${c.discountValue} OFF`;
    if (c.discountType === 'FreeShipping') return 'FREE SHIPPING';
    return 'OFFER';
  };

  // Address Form State
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('India');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [copiedOrderId, setCopiedOrderId] = useState(false);

  const handleCopyOrderId = async () => {
    if (!confirmedOrder?._id) return;
    try {
      await navigator.clipboard.writeText(confirmedOrder._id);
      setCopiedOrderId(true);
      setTimeout(() => setCopiedOrderId(false), 2000);
    } catch (_) {
      // Clipboard unavailable
    }
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (cartItems.length === 0) return;

    setLoading(true);
    setError('');

    try {
      // Map cartItems to backend expectations
      const orderItems = cartItems.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        image: item.image,
        price: item.price,
        size: item.size,
        product: item.product
      }));

      const orderPayload = {
        orderItems,
        shippingAddress: { address, city, postalCode, country },
        paymentMethod,
        itemsPrice: prices.itemsPrice,
        taxPrice: prices.taxPrice,
        shippingPrice: prices.shippingPrice,
        totalPrice: payableTotal,
        couponCode,
        rewardPointsToRedeem: effectivePointsUsed
      };

      const config = {
        headers: {
          'Content-Type': 'application/json',
          Authorization: user?.token ? `Bearer ${user.token}` : ''
        }
      };

      if (paymentMethod === 'Online') {
        const isScriptLoaded = await loadRazorpayScript();
        if (!isScriptLoaded) {
          setError('Failed to load Razorpay Checkout script. Check your internet connection.');
          setLoading(false);
          return;
        }

        // 1. Fetch Razorpay key ID from backend
        const { data: keyData } = await axios.get('/api/payment/razorpay/key', config);
        if (!keyData.key) {
          setError('Razorpay Key ID is not configured on the server.');
          setLoading(false);
          return;
        }

        // 2. Create Razorpay order on backend (server computes authoritative amount)
        const { data: rzpOrder } = await axios.post(
          '/api/payment/razorpay/order',
          { orderItems: orderPayload.orderItems, couponCode, rewardPointsToRedeem: effectivePointsUsed },
          config
        );

        // 3. Configure Razorpay checkout options
        const options = {
          key: keyData.key,
          amount: rzpOrder.amount,
          currency: rzpOrder.currency,
          name: 'Celina Clothing',
          description: 'Payment for E-Commerce Order',
          order_id: rzpOrder.id,
          handler: async (response) => {
            try {
              setLoading(true);
              const paidOrderPayload = {
                ...orderPayload,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpayOrderId: response.razorpay_order_id,
                razorpaySignature: response.razorpay_signature
              };

              const { data } = await axios.post('/api/orders', paidOrderPayload, config);
              setConfirmedOrder({
                _id: data._id,
                totalPrice: data.totalPrice ?? payableTotal,
                paymentMethod: 'Online',
                itemCount: data.orderItems?.length || cartItems.length,
                email: user?.email || '',
                rewardPointsEarned: data.rewardPointsEarned || 0
              });
              clearCart();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } catch (err) {
              setError(err.response?.data?.message || 'Failed to verify online payment.');
            } finally {
              setLoading(false);
            }
          },
          prefill: {
            name: user?.name || '',
            email: user?.email || '',
            contact: ''
          },
          theme: {
            color: '#0B1A30' // Celina brand Deep Navy color
          },
          modal: {
            ondismiss: () => {
              setLoading(false);
            }
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        // Cash on Delivery (COD) flow
        const { data } = await axios.post('/api/orders', orderPayload, config);
        setConfirmedOrder({
          _id: data._id,
          totalPrice: data.totalPrice ?? payableTotal,
          paymentMethod: 'COD',
          itemCount: data.orderItems?.length || cartItems.length,
          email: user?.email || '',
          rewardPointsEarned: data.rewardPointsEarned || 0
        });
        clearCart();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to place order. Try logging in again.');
    } finally {
      // Don't set loading false for online payment handler as it keeps running
      if (paymentMethod !== 'Online') {
        setLoading(false);
      }
    }
  };

  if (confirmedOrder) {
    const confettiDots = [
      { left: '8%', top: '18%', delay: '0s', size: 'w-2 h-2', color: 'bg-[#B08D57]' },
      { left: '18%', top: '10%', delay: '0.15s', size: 'w-1.5 h-3 rounded-sm rotate-12', color: 'bg-[#0B1A30]' },
      { left: '28%', top: '22%', delay: '0.25s', size: 'w-2 h-2', color: 'bg-emerald-500' },
      { left: '72%', top: '20%', delay: '0.1s', size: 'w-2 h-2', color: 'bg-[#B08D57]' },
      { left: '82%', top: '12%', delay: '0.3s', size: 'w-1.5 h-3 rounded-sm -rotate-12', color: 'bg-[#0B1A30]' },
      { left: '90%', top: '26%', delay: '0.2s', size: 'w-2 h-2', color: 'bg-emerald-500' },
      { left: '14%', top: '34%', delay: '0.4s', size: 'w-1.5 h-1.5', color: 'bg-[#B08D57]/70' },
      { left: '86%', top: '36%', delay: '0.35s', size: 'w-1.5 h-1.5', color: 'bg-[#B08D57]/70' }
    ];

    return (
      <div className="max-w-lg mx-auto px-4 py-12 sm:py-20 pb-28 md:pb-20 font-Poppins">
        <div className="relative overflow-hidden bg-white dark:bg-zinc-900 border border-[#B08D57]/30 rounded-2xl shadow-2xl p-6 sm:p-10 text-center space-y-6 order-confirm-card">
          {/* Celebratory floating particles */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {confettiDots.map((dot, idx) => (
              <span
                key={idx}
                className={`absolute rounded-full ${dot.size} ${dot.color} order-confetti`}
                style={{ left: dot.left, top: dot.top, animationDelay: dot.delay }}
              />
            ))}
          </div>

          {/* Animated checkmark crest */}
          <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-emerald-500/15 order-ripple" />
            <span className="absolute inset-2 rounded-full bg-[#B08D57]/15 order-ripple-delayed" />
            <svg className="relative w-20 h-20" viewBox="0 0 80 80" fill="none">
              <circle
                cx="40"
                cy="40"
                r="34"
                stroke="#0B1A30"
                strokeWidth="3"
                className="order-circle-draw"
              />
              <circle
                cx="40"
                cy="40"
                r="34"
                fill="#0B1A30"
                className="order-circle-fill"
              />
              <path
                d="M25 41.5L35 51.5L56 30.5"
                stroke="#B08D57"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="order-check-draw"
              />
            </svg>
          </div>

          {/* Title & subtitle */}
          <div className="relative space-y-2 order-fade-up" style={{ animationDelay: '0.35s' }}>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-[#B08D57]">
              <Sparkles size={12} /> {confirmedOrder.paymentMethod === 'Online' ? 'Payment Successful' : 'Order Placed'}
            </span>
            <h2 className="font-['Cinzel'] text-2xl sm:text-3xl text-[#0B1A30] dark:text-white tracking-wider uppercase">
              Thank You!
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
              Your order has been confirmed and is being prepared with care.
              {confirmedOrder.email && (
                <> A receipt has been sent to <span className="font-semibold text-gray-700 dark:text-gray-200">{confirmedOrder.email}</span>.</>
              )}
            </p>
          </div>

          {/* Order details summary */}
          <div
            className="relative bg-[#FAF7F0] dark:bg-zinc-800/70 border border-[#B08D57]/25 rounded-xl p-4 space-y-3 text-left order-fade-up"
            style={{ animationDelay: '0.5s' }}
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#B08D57]/20">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Order ID</span>
              <button
                type="button"
                onClick={handleCopyOrderId}
                className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#0B1A30] dark:text-white bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 px-2.5 py-1 rounded-md hover:border-[#B08D57] transition"
                title="Copy Order ID"
              >
                <span className="max-w-[155px] sm:max-w-none truncate">{confirmedOrder._id}</span>
                {copiedOrderId ? <Check size={13} className="text-emerald-600 shrink-0" /> : <Copy size={13} className="text-gray-400 shrink-0" />}
              </button>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-500 font-medium">Payment</span>
              <span className="font-bold text-[#0B1A30] dark:text-white">
                {confirmedOrder.paymentMethod === 'Online' ? 'Paid Online (Razorpay)' : 'Cash on Delivery'}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-500 font-medium">Items</span>
              <span className="font-bold text-[#0B1A30] dark:text-white">
                {confirmedOrder.itemCount} {confirmedOrder.itemCount === 1 ? 'item' : 'items'}
              </span>
            </div>
            <div className="flex justify-between text-sm pt-2 border-t border-[#B08D57]/20">
              <span className="font-bold text-gray-700 dark:text-gray-200">Total Paid</span>
              <span className="font-black text-[#0B1A30] dark:text-[#B08D57]">
                ₹{Number(confirmedOrder.totalPrice).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
            {confirmedOrder.rewardPointsEarned > 0 && (
              <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg py-1.5 px-2.5">
                <Award size={13} /> You earned {confirmedOrder.rewardPointsEarned} reward points!
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="relative flex flex-col sm:flex-row gap-3 pt-1 order-fade-up" style={{ animationDelay: '0.65s' }}>
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="flex-1 bg-[#0B1A30] hover:bg-[#B08D57] hover:text-[#0B1A30] text-white py-3.5 px-6 rounded-full text-xs font-bold uppercase tracking-wider transition flex items-center justify-center gap-2 shadow-md"
            >
              <ShoppingBag size={15} /> View My Orders
            </button>
            <Link
              to="/shop"
              className="flex-1 border border-[#B08D57] text-[#0B1A30] dark:text-[#B08D57] hover:bg-[#FAF7F0] dark:hover:bg-zinc-800 py-3.5 px-6 rounded-full text-xs font-bold uppercase tracking-wider transition flex items-center justify-center gap-2"
            >
              Continue Shopping <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        <style>{`
          .order-confirm-card {
            animation: orderCardIn 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
          }
          .order-circle-draw {
            stroke-dasharray: 220;
            stroke-dashoffset: 220;
            animation: orderDrawCircle 0.6s ease-out forwards;
          }
          .order-circle-fill {
            opacity: 0;
            transform-origin: center;
            animation: orderFillIn 0.35s ease-out 0.3s forwards;
          }
          .order-check-draw {
            stroke-dasharray: 56;
            stroke-dashoffset: 56;
            animation: orderDrawCheck 0.45s cubic-bezier(0.2, 0.9, 0.3, 1) 0.42s forwards;
          }
          .order-ripple {
            animation: orderRipple 1.8s ease-out 0.35s infinite;
          }
          .order-ripple-delayed {
            animation: orderRipple 1.8s ease-out 0.75s infinite;
          }
          .order-fade-up {
            opacity: 0;
            transform: translateY(12px);
            animation: orderFadeUp 0.45s ease-out forwards;
          }
          .order-confetti {
            opacity: 0;
            animation: orderConfettiPop 1.4s ease-out forwards;
          }
          @keyframes orderCardIn {
            from { opacity: 0; transform: scale(0.94) translateY(16px); }
            to { opacity: 1; transform: scale(1) translateY(0); }
          }
          @keyframes orderDrawCircle {
            to { stroke-dashoffset: 0; }
          }
          @keyframes orderFillIn {
            from { opacity: 0; transform: scale(0.85); }
            to { opacity: 1; transform: scale(1); }
          }
          @keyframes orderDrawCheck {
            to { stroke-dashoffset: 0; }
          }
          @keyframes orderRipple {
            0% { transform: scale(0.75); opacity: 0.7; }
            100% { transform: scale(1.35); opacity: 0; }
          }
          @keyframes orderFadeUp {
            to { opacity: 1; transform: translateY(0); }
          }
          @keyframes orderConfettiPop {
            0% { opacity: 0; transform: translateY(20px) scale(0.4); }
            35% { opacity: 1; transform: translateY(-10px) scale(1); }
            100% { opacity: 0; transform: translateY(-34px) scale(0.8) rotate(35deg); }
          }
        `}</style>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="font-display font-semibold text-2xl uppercase tracking-wider text-brand-burgundy">Your Cart is Empty</h2>
        <p className="text-sm text-gray-500">You must add some products before checking out.</p>
        <Link to="/shop" className="inline-block bg-brand-burgundy text-white px-8 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider">
          Explore Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* LEFT COLUMN: SHIPPING FORM (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-zinc-900 border border-brand-border dark:border-zinc-800 p-6 rounded-lg shadow-sm">
            <h3 className="font-display font-semibold text-lg uppercase tracking-wider text-brand-burgundy dark:text-white border-b border-brand-border dark:border-zinc-800 pb-3 mb-6">
              Shipping Address
            </h3>

            {error && <p className="text-sm text-red-500 font-bold mb-4">{error}</p>}

            <form id="checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs uppercase font-bold text-gray-500">First & Last Name</label>
                  <input
                    type="text"
                    required
                    defaultValue={user?.name || ''}
                    disabled
                    className="w-full text-sm p-3 border border-gray-300 dark:border-gray-700 dark:bg-zinc-800 rounded bg-gray-100 dark:text-gray-400 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs uppercase font-bold text-gray-500">Email Address</label>
                  <input
                    type="email"
                    required
                    defaultValue={user?.email || ''}
                    disabled
                    className="w-full text-sm p-3 border border-gray-300 dark:border-gray-700 dark:bg-zinc-800 rounded bg-gray-100 dark:text-gray-400 outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs uppercase font-bold text-gray-500">Street Address</label>
                <input
                  type="text"
                  required
                  placeholder="Apartment, suite, unit, block, street address..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full text-sm p-3 border border-gray-300 dark:border-gray-700 dark:bg-zinc-800 rounded outline-none text-brand-dark dark:text-white focus:border-brand-burgundy"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs uppercase font-bold text-gray-500">City</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Noida"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full text-sm p-3 border border-gray-300 dark:border-gray-700 dark:bg-zinc-800 rounded outline-none text-brand-dark dark:text-white focus:border-brand-burgundy"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs uppercase font-bold text-gray-500">Postal / ZIP Code</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 201301"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="w-full text-sm p-3 border border-gray-300 dark:border-gray-700 dark:bg-zinc-800 rounded outline-none text-brand-dark dark:text-white focus:border-brand-burgundy"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs uppercase font-bold text-gray-500">Country</label>
                  <input
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full text-sm p-3 border border-gray-300 dark:border-gray-700 dark:bg-zinc-800 rounded outline-none text-brand-dark dark:text-white focus:border-brand-burgundy"
                  />
                </div>
              </div>

              <div className="pt-6 border-t border-brand-border dark:border-zinc-800 mt-6">
                <h4 className="font-display font-semibold text-sm uppercase tracking-wider text-brand-burgundy dark:text-white mb-4">
                  Payment Method
                </h4>
                <div className="flex gap-4">
                  <label className="flex-grow border border-brand-border dark:border-zinc-700 p-4 rounded-lg flex items-center gap-3 cursor-pointer hover:border-brand-burgundy">
                    <input
                      type="radio"
                      name="payment"
                      value="COD"
                      checked={paymentMethod === 'COD'}
                      onChange={() => setPaymentMethod('COD')}
                      className="text-brand-burgundy"
                    />
                    <div>
                      <span className="block font-bold text-xs uppercase tracking-wider">Cash on Delivery (COD)</span>
                      <span className="text-[10px] text-gray-500">Pay cash/UPI when your order is delivered.</span>
                    </div>
                  </label>
                  <label className="flex-grow border border-brand-border dark:border-zinc-700 p-4 rounded-lg flex items-center gap-3 cursor-pointer hover:border-brand-burgundy">
                    <input
                      type="radio"
                      name="payment"
                      value="Online"
                      checked={paymentMethod === 'Online'}
                      onChange={() => setPaymentMethod('Online')}
                      className="text-brand-burgundy"
                    />
                    <div>
                      <span className="block font-bold text-xs uppercase tracking-wider flex items-center gap-1">
                        <CreditCard size={14} /> Cards / UPI / Wallet
                      </span>
                      <span className="text-[10px] text-gray-500">Secure online gateway transactions.</span>
                    </div>
                  </label>
                </div>
              </div>

            </form>
          </div>
        </div>

        {/* RIGHT COLUMN: ORDER SUMMARY (1 col) */}
        <div className="space-y-6">
          <div className="bg-brand-light dark:bg-zinc-800 border border-brand-border dark:border-zinc-700 p-6 rounded-lg">
            <h3 className="font-display font-semibold text-sm uppercase tracking-wider text-brand-burgundy dark:text-white border-b border-brand-border dark:border-zinc-700 pb-3 mb-4">
              Order Summary
            </h3>

            {/* Cart summary items */}
            <div className="max-h-[220px] overflow-y-auto pr-1 space-y-3 scrollbar-none mb-4">
              {cartItems.map((item, idx) => (
                <div key={idx} className="flex gap-3 justify-between items-center text-xs">
                  <div className="flex gap-2.5 items-center">
                    <img src={item.image} alt={item.name} className="w-8 h-11 object-cover rounded" />
                    <div>
                      <span className="block font-bold text-brand-burgundy dark:text-white line-clamp-1">{item.name}</span>
                      <span className="text-[10px] text-gray-500 font-semibold">{item.size} / {item.color} (x{item.quantity})</span>
                    </div>
                  </div>
                  <span className="font-bold text-brand-burgundy dark:text-red-400">
                    ₹{(item.price * (1 - (item.discount / 100)) * item.quantity).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>

            {/* Coupon Code Field & Available Coupons Dropdown */}
            <div ref={couponBoxRef} className="relative mb-4 pt-3 border-t border-brand-border dark:border-zinc-700">
              <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-2">
                <Tag size={12} className="text-[#B08D57]" /> Apply Coupon Code
              </label>

              {couponCode ? (
                <div className="flex items-center justify-between gap-2 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle size={15} className="text-emerald-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300 truncate">{couponCode} applied</p>
                      {prices.promoDiscount > 0 && (
                        <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                          You saved ₹{prices.promoDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      removeCoupon();
                      setCouponInput('');
                      toast.info('Coupon removed.');
                    }}
                    className="text-emerald-700 hover:text-red-600 p-1 transition"
                    aria-label="Remove coupon"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onFocus={() => setShowCouponList(true)}
                    onClick={() => setShowCouponList(true)}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyCouponCode(couponInput);
                      }
                    }}
                    placeholder="Enter or tap to view coupons"
                    className="flex-1 min-w-0 bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-700 focus:border-[#B08D57] rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wide outline-none text-[#0B1A30] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={applyingCoupon}
                    onClick={() => handleApplyCouponCode(couponInput)}
                    className="bg-[#0B1A30] hover:bg-[#B08D57] hover:text-[#0B1A30] disabled:opacity-60 text-white px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition shrink-0"
                  >
                    {applyingCoupon ? '...' : 'Apply'}
                  </button>
                </div>
              )}

              {/* Dropdown list of available active coupons */}
              {!couponCode && showCouponList && (
                <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-zinc-900 border border-[#B08D57]/30 rounded-xl shadow-2xl z-30 overflow-hidden">
                  <div className="px-3.5 py-2 bg-[#FAF7F0] dark:bg-zinc-800 border-b border-[#B08D57]/20 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#0B1A30] dark:text-[#B08D57]">
                      Available Coupons
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCouponList(false)}
                      className="text-gray-400 hover:text-gray-700 dark:hover:text-white"
                      aria-label="Close coupons"
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-gray-100 dark:divide-zinc-800">
                    {couponsLoading ? (
                      <p className="text-xs text-gray-400 text-center py-4">Loading coupons...</p>
                    ) : availableCoupons.length === 0 ? (
                      <p className="text-xs text-gray-400 text-center py-4">No active coupons right now.</p>
                    ) : (
                      availableCoupons.map((c) => {
                        const eligible = prices.itemsPrice >= (Number(c.minPurchaseAmount) || 0);
                        const shortfall = Math.max(0, (Number(c.minPurchaseAmount) || 0) - prices.itemsPrice);
                        return (
                          <button
                            key={c._id || c.code}
                            type="button"
                            disabled={applyingCoupon}
                            onClick={() => {
                              setCouponInput(c.code);
                              handleApplyCouponCode(c.code);
                            }}
                            className={`w-full text-left px-3.5 py-3 flex items-center justify-between gap-3 transition ${
                              eligible
                                ? 'hover:bg-[#FAF7F0] dark:hover:bg-zinc-800 cursor-pointer'
                                : 'opacity-65 hover:bg-gray-50 dark:hover:bg-zinc-800/50 cursor-pointer'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-mono font-bold bg-[#0B1A30] text-[#B08D57] px-2 py-0.5 rounded">
                                  {c.code}
                                </span>
                                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                  {formatCouponOffer(c)}
                                </span>
                              </div>
                              <p className="text-[10px] text-gray-500 mt-1">
                                {c.minPurchaseAmount > 0
                                  ? eligible
                                    ? `Min. order ₹${c.minPurchaseAmount}`
                                    : `Add ₹${shortfall.toLocaleString('en-IN', { maximumFractionDigits: 0 })} more (min. ₹${c.minPurchaseAmount})`
                                  : 'No minimum order'}
                              </p>
                            </div>
                            <span className={`text-[10px] font-bold uppercase tracking-wider shrink-0 ${eligible ? 'text-[#B08D57]' : 'text-gray-400'}`}>
                              {eligible ? 'Apply' : 'Locked'}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Reward Points Redemption (10 points = ₹1) */}
            {user && (
              <div className="mb-4 pt-3 border-t border-brand-border dark:border-zinc-700">
                <div className="flex items-center justify-between mb-2">
                  <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    <Award size={12} className="text-[#B08D57]" /> Reward Points (10 pts = ₹1)
                  </label>
                  <span className="text-[10px] font-bold text-[#0B1A30] dark:text-[#B08D57]">
                    {availablePoints} pts (₹{(availablePoints / 10).toFixed(2)})
                  </span>
                </div>

                {effectivePointsUsed > 0 ? (
                  <div className="flex items-center justify-between gap-2 bg-[#FAF7F0] dark:bg-zinc-900 border border-[#B08D57]/40 rounded-lg px-3 py-2">
                    <div className="text-xs font-bold text-[#0B1A30] dark:text-white">
                      {effectivePointsUsed} pts applied <span className="text-emerald-600">(-₹{rewardDiscount.toFixed(2)})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedPoints(0);
                        setPointsInput('');
                        toast.info('Reward points removed.');
                      }}
                      className="text-gray-500 hover:text-red-600 p-1 transition"
                      aria-label="Remove reward points"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="0"
                      max={maxRedeemablePoints}
                      value={pointsInput}
                      disabled={availablePoints <= 0}
                      onChange={(e) => setPointsInput(e.target.value)}
                      placeholder={availablePoints > 0 ? `Max ${maxRedeemablePoints}` : 'No points yet'}
                      className="flex-1 min-w-0 bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-700 focus:border-[#B08D57] rounded-lg px-3 py-2 text-xs font-semibold outline-none text-[#0B1A30] dark:text-white disabled:opacity-50"
                    />
                    {availablePoints > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApplyPoints(maxRedeemablePoints)}
                          className="border border-[#B08D57] text-[#0B1A30] dark:text-[#B08D57] hover:bg-[#FAF7F0] dark:hover:bg-zinc-900 px-2.5 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition shrink-0"
                        >
                          Max
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyPoints(pointsInput)}
                          className="bg-[#0B1A30] hover:bg-[#B08D57] hover:text-[#0B1A30] text-white px-3 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition shrink-0"
                        >
                          Apply
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Calculations breakdown */}
            <div className="space-y-2 text-xs font-semibold text-gray-700 dark:text-gray-300 border-t border-brand-border dark:border-zinc-700 pt-4">
              <div className="flex justify-between">
                <span>Items Subtotal</span>
                <span>₹{prices.itemsPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              {prices.promoDiscount > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Promo Coupon Discount</span>
                  <span>-₹{prices.promoDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping Cost</span>
                <span>{prices.shippingPrice === 0 ? "FREE" : `₹${prices.shippingPrice.toFixed(2)}`}</span>
              </div>
              <div className="flex justify-between">
                <span>Estimated GST (12%)</span>
                <span>₹{prices.taxPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              {rewardDiscount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Reward Points ({effectivePointsUsed} pts)</span>
                  <span>-₹{rewardDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              <hr className="border-brand-border dark:border-zinc-700" />
              <div className="flex justify-between text-sm font-bold text-brand-burgundy dark:text-white uppercase">
                <span>Total Amount</span>
                <span>₹{payableTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

            {/* Complete checkout button */}
            {user ? (
              <button
                type="submit"
                form="checkout-form"
                disabled={loading}
                className="w-full bg-brand-burgundy text-white hover:opacity-90 disabled:bg-gray-400 disabled:cursor-not-allowed py-3 rounded-full text-xs font-bold uppercase tracking-wider transition mt-6 flex justify-center items-center gap-2"
              >
                {loading ? 'Processing...' : 'Place Order (COD/Payment)'}
              </button>
            ) : (
              <div className="mt-6 text-center space-y-3">
                <p className="text-xs text-gray-500 font-semibold">Please log in to complete purchase.</p>
                <Link to="/login" className="block w-full bg-brand-burgundy text-white py-3 rounded-full text-xs font-bold uppercase tracking-wider">
                  Login / Register
                </Link>
              </div>
            )}

            <div className="mt-4 flex items-center justify-center gap-1.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
              <CheckCircle size={12} className="text-green-500" />
              <span>Safe & Secure checkout</span>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};
export default Checkout;
