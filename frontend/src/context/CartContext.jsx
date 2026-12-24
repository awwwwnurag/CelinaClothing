import React, { createContext, useState, useEffect, useContext } from 'react';
import axiosInstance from '../utils/axiosInstance';
import SettingsContext from './SettingsContext';

export const CartContext = createContext();

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const CartProvider = ({ children }) => {
  const { settings } = useContext(SettingsContext);
  const [cartItems, setCartItems] = useState([]);
  const [wishlistItems, setWishlistItems] = useState([]);
  const [couponCode, setCouponCode] = useState('');
  const [discountType, setDiscountType] = useState('');
  const [discountValue, setDiscountValue] = useState(0);

  // Load from LocalStorage on mount
  useEffect(() => {
    const storedCart = localStorage.getItem('evara_cart');
    const storedWishlist = localStorage.getItem('evara_wishlist');
    if (storedCart) setCartItems(JSON.parse(storedCart));
    if (storedWishlist) setWishlistItems(JSON.parse(storedWishlist));
  }, []);

  // Sync to LocalStorage
  const saveCart = (items) => {
    setCartItems(items);
    localStorage.setItem('evara_cart', JSON.stringify(items));
  };

  const saveWishlist = (items) => {
    setWishlistItems(items);
    localStorage.setItem('evara_wishlist', JSON.stringify(items));
  };

  // Add item to Cart
  const addToCart = (product, size, color, qty = 1) => {
    const existing = cartItems.find(
      (item) => item.product === product._id && item.size === size && item.color === color
    );

    let newItems;
    if (existing) {
      newItems = cartItems.map((item) =>
        item.product === product._id && item.size === size && item.color === color
          ? { ...item, quantity: Math.min(product.stock, item.quantity + qty) }
          : item
      );
    } else {
      newItems = [
        ...cartItems,
        {
          product: product._id,
          name: product.name,
          price: product.price,
          image: typeof product.images[0] === 'string' ? product.images[0] : (product.images[0]?.url || '/placeholder.jpg'),
          discount: product.discount || 0,
          size,
          color,
          quantity: qty,
          stock: product.stock
        }
      ];
    }
    saveCart(newItems);
  };

  // Remove item from Cart
  const removeFromCart = (productId, size, color) => {
    const newItems = cartItems.filter(
      (item) => !(item.product === productId && item.size === size && item.color === color)
    );
    saveCart(newItems);
  };

  // Update item quantity in Cart
  const updateQty = (productId, size, color, qty) => {
    const newItems = cartItems.map((item) =>
      item.product === productId && item.size === size && item.color === color
        ? { ...item, quantity: Math.max(1, Math.min(item.stock, qty)) }
        : item
    );
    saveCart(newItems);
  };

  // Clear Cart
  const clearCart = () => {
    saveCart([]);
    setCouponCode('');
    setDiscountType('');
    setDiscountValue(0);
  };

  // Remove applied coupon
  const removeCoupon = () => {
    setCouponCode('');
    setDiscountType('');
    setDiscountValue(0);
  };

  // Add/Remove from Wishlist
  const toggleWishlist = (product) => {
    const exists = wishlistItems.some((item) => item._id === product._id);
    let newItems;
    if (exists) {
      newItems = wishlistItems.filter((item) => item._id !== product._id);
    } else {
      newItems = [...wishlistItems, product];
    }
    saveWishlist(newItems);
  };

  // Apply Coupon (matches backend /api/coupons/validate contract + sends auth token)
  const applyCoupon = async (code) => {
    try {
      const normalizedCode = code.toUpperCase().trim();
      const res = await axiosInstance.post('/api/coupons/validate', {
        code: normalizedCode,
        cartTotal: itemsPrice
      });
      const coupon = res.data?.coupon || res.data;
      setCouponCode(coupon.code);
      setDiscountType(coupon.discountType);
      setDiscountValue(Number(coupon.discountValue) || 0);
      return { success: true, message: res.data?.message || `Coupon ${coupon.code} applied successfully!` };
    } catch (err) {
      console.error('Failed to validate coupon:', err);
      const msg = err.response?.data?.message || 'Failed to validate coupon.';
      return { success: false, message: msg };
    }
  };

  // Price calculations (mirrors backend calculateOrderPricing.js to the exact paisa)
  const itemsPrice = round2(
    cartItems.reduce((sum, item) => {
      const unitPrice = round2(Number(item.price) * (1 - ((Number(item.discount) || 0) / 100)));
      return sum + unitPrice * Number(item.quantity);
    }, 0)
  );

  // Apply dynamic coupon discount
  let promoDiscount = 0;
  if (couponCode) {
    if (discountType === 'Percentage') {
      promoDiscount = round2(itemsPrice * (Number(discountValue) / 100));
    } else if (discountType === 'Fixed') {
      promoDiscount = round2(Math.min(Number(discountValue), itemsPrice));
    }
  }
  const subtotal = round2(Math.max(0, itemsPrice - promoDiscount));

  // Shipping logic synced with global Settings (falls back to 1299 / 99)
  const freeShippingLimit = Number(settings?.freeShippingLimit ?? 1299);
  const standardShipping = Number(settings?.shippingCharges ?? 99);
  const shippingPrice =
    subtotal > freeShippingLimit ||
    (couponCode && discountType === 'FreeShipping') ||
    cartItems.length === 0
      ? 0
      : round2(standardShipping);
  const taxPrice = round2(subtotal * 0.12); // 12% GST
  const totalPrice = round2(subtotal + shippingPrice + taxPrice);

  return (
    <CartContext.Provider
      value={{
        cartItems,
        wishlistItems,
        couponCode,
        discountType,
        discountValue,
        addToCart,
        removeFromCart,
        updateQty,
        clearCart,
        toggleWishlist,
        applyCoupon,
        removeCoupon,
        prices: {
          itemsPrice,
          promoDiscount,
          shippingPrice,
          taxPrice,
          totalPrice
        }
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
export default CartContext;
