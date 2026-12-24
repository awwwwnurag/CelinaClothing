import Razorpay from 'razorpay';
import calculateOrderPricing from '../utils/calculateOrderPricing.js';

// @desc    Create Razorpay Order (amount calculated strictly server-side)
// @route   POST /api/payment/razorpay/order
// @access  Private
const createRazorpayOrder = async (req, res, next) => {
  const { orderItems, couponCode, rewardPointsToRedeem = 0 } = req.body;

  if (!Array.isArray(orderItems) || orderItems.length === 0) {
    res.status(400);
    return next(new Error('orderItems are required to calculate payment amount'));
  }

  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;

  if (!key_id || !key_secret) {
    res.status(500);
    return next(new Error('Razorpay API keys are not configured on the server'));
  }

  try {
    const pricing = await calculateOrderPricing({
      orderItems,
      couponCode,
      rewardPointsToRedeem,
      userId: req.user?._id
    });

    if (pricing.amountPaise < 100) {
      res.status(400);
      return next(new Error('Minimum online payment amount is ₹1.00'));
    }

    const razorpay = new Razorpay({
      key_id,
      key_secret
    });

    const options = {
      amount: pricing.amountPaise, // authoritative server-calculated amount in paise
      currency: 'INR',
      receipt: `receipt_order_${Date.now()}`
    };

    const order = await razorpay.orders.create(options);
    res.status(201).json({
      ...order,
      calculatedTotal: pricing.totalPrice
    });
  } catch (error) {
    res.status(error.statusCode || 500);
    next(error);
  }
};

// @desc    Get Razorpay Key
// @route   GET /api/payment/razorpay/key
// @access  Public
const getRazorpayKey = async (req, res, next) => {
  res.json({ key: process.env.RAZORPAY_KEY_ID || '' });
};

export { createRazorpayOrder, getRazorpayKey };
