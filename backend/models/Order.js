import { createFirestoreModel } from '../utils/firestoreModel.js';

const Order = createFirestoreModel('Order', 'orders', {
  refs: {
    user: 'User'
  },
  defaults: {
    orderItems: [],
    paymentMethod: 'COD',
    itemsPrice: 0.0,
    taxPrice: 0.0,
    shippingPrice: 0.0,
    totalPrice: 0.0,
    isPaid: false,
    isDelivered: false,
    status: 'Processing',
    isRefunded: false,
    trackingNumber: '',
    carrier: '',
    couponCode: '',
    storeCreditUsed: 0,
    rewardPointsUsed: 0,
    rewardDiscount: 0,
    rewardPointsEarned: 0
  }
});

export default Order;
