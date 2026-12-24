import Product from '../models/Product.js';
import Coupon from '../models/Coupon.js';
import Settings from '../models/Settings.js';
import User from '../models/User.js';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const POINTS_PER_RUPEE = 10; // 10 reward points = ₹1 discount

/**
 * Recalculates order items, stock availability, coupon discount, shipping,
 * tax, reward points redemption, and grand total strictly from Firestore.
 */
const calculateOrderPricing = async ({ orderItems, couponCode = '', rewardPointsToRedeem = 0, userId = null }) => {
  if (!Array.isArray(orderItems) || orderItems.length === 0) {
    const err = new Error('No order items');
    err.statusCode = 400;
    throw err;
  }

  // Merge duplicate product quantities to enforce stock limits accurately
  const requestedQtyByProduct = new Map();
  const normalizedItems = [];
  let itemsPrice = 0;

  for (const rawItem of orderItems) {
    const qty = Number(rawItem.quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      const err = new Error('Item quantity must be a whole number of at least 1');
      err.statusCode = 400;
      throw err;
    }

    const product = await Product.findById(rawItem.product).bypassCache();
    if (!product || product.isActive === false) {
      const err = new Error(`Product not found or unavailable: ${rawItem.name || rawItem.product}`);
      err.statusCode = 404;
      throw err;
    }

    const totalRequested = (requestedQtyByProduct.get(product._id) || 0) + qty;
    if (product.stock < totalRequested) {
      const err = new Error(`Insufficient stock for "${product.name}". Only ${product.stock} left.`);
      err.statusCode = 400;
      throw err;
    }
    requestedQtyByProduct.set(product._id, totalRequested);

    const discountPct = Number(product.discount) || 0;
    const unitPrice = round2(Number(product.price) * (1 - discountPct / 100));
    itemsPrice += unitPrice * qty;

    const imageUrl =
      typeof product.images?.[0] === 'string'
        ? product.images[0]
        : (product.images?.[0]?.url || rawItem.image || '/placeholder.jpg');

    normalizedItems.push({
      name: product.name,
      quantity: qty,
      image: imageUrl,
      price: unitPrice,
      size: String(rawItem.size || 'M'),
      color: rawItem.color ? String(rawItem.color) : '',
      product: product._id
    });
  }

  itemsPrice = round2(itemsPrice);

  // Validate & apply coupon strictly on the server
  let appliedCoupon = null;
  let promoDiscount = 0;
  const normalizedCode = typeof couponCode === 'string' ? couponCode.trim().toUpperCase() : '';

  if (normalizedCode) {
    const coupon = await Coupon.findOne({ code: normalizedCode });
    if (!coupon) {
      const err = new Error('Invalid coupon code');
      err.statusCode = 400;
      throw err;
    }
    if (!coupon.isActive) {
      const err = new Error('Coupon code has been deactivated');
      err.statusCode = 400;
      throw err;
    }
    if (new Date(coupon.expiryDate) < new Date()) {
      const err = new Error('Coupon code has expired');
      err.statusCode = 400;
      throw err;
    }
    if (coupon.usageLimit !== null && coupon.usageLimit !== undefined && coupon.usedCount >= coupon.usageLimit) {
      const err = new Error('Coupon code usage limit has been reached');
      err.statusCode = 400;
      throw err;
    }
    if (itemsPrice < (Number(coupon.minPurchaseAmount) || 0)) {
      const err = new Error(`Minimum purchase amount of ₹${coupon.minPurchaseAmount} is required for coupon ${coupon.code}`);
      err.statusCode = 400;
      throw err;
    }

    appliedCoupon = coupon;
    if (coupon.discountType === 'Percentage') {
      promoDiscount = round2(itemsPrice * (Number(coupon.discountValue) / 100));
    } else if (coupon.discountType === 'Fixed') {
      promoDiscount = round2(Math.min(Number(coupon.discountValue), itemsPrice));
    }
  }

  const subtotal = round2(Math.max(0, itemsPrice - promoDiscount));

  // Shipping rules (matches CartContext defaults of free > 1299, else 99)
  const settings = await Settings.findOne({ key: 'global' });
  const freeShippingLimit = Number(settings?.freeShippingLimit ?? 1299);
  const standardShipping = Number(settings?.shippingCharges ?? 99);

  const isFreeShipping =
    subtotal > freeShippingLimit || appliedCoupon?.discountType === 'FreeShipping';
  const shippingPrice = isFreeShipping ? 0 : round2(standardShipping);

  const taxPrice = round2(subtotal * 0.12);
  const preRewardTotal = round2(subtotal + shippingPrice + taxPrice);

  // Validate & apply reward points redemption (10 points = ₹1)
  let rewardPointsUsed = 0;
  let rewardDiscount = 0;
  const requestedPoints = Math.max(0, Math.floor(Number(rewardPointsToRedeem) || 0));

  if (requestedPoints > 0) {
    if (!userId) {
      const err = new Error('Please log in to redeem reward points');
      err.statusCode = 401;
      throw err;
    }
    const buyer = await User.findById(userId);
    const availablePoints = Math.max(0, Math.floor(Number(buyer?.rewardPoints) || 0));
    if (requestedPoints > availablePoints) {
      const err = new Error(`You only have ${availablePoints} reward points available.`);
      err.statusCode = 400;
      throw err;
    }
    const maxRedeemablePoints = Math.floor(preRewardTotal * POINTS_PER_RUPEE);
    rewardPointsUsed = Math.min(requestedPoints, maxRedeemablePoints);
    rewardDiscount = round2(rewardPointsUsed / POINTS_PER_RUPEE);
  }

  const totalPrice = round2(Math.max(0, preRewardTotal - rewardDiscount));
  const amountPaise = Math.round(totalPrice * 100);
  // Earn 5 reward points per ₹100 spent
  const rewardPointsEarned = Math.floor((totalPrice / 100) * 5);

  return {
    normalizedItems,
    requestedQtyByProduct,
    appliedCoupon,
    promoDiscount,
    itemsPrice,
    shippingPrice,
    taxPrice,
    rewardPointsUsed,
    rewardDiscount,
    rewardPointsEarned,
    totalPrice,
    amountPaise
  };
};

export default calculateOrderPricing;
