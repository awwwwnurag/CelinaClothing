import { createFirestoreModel } from '../utils/firestoreModel.js';

const Coupon = createFirestoreModel('Coupon', 'coupons', {
  uniqueFields: ['code'],
  trimFields: ['code'],
  uppercaseFields: ['code'],
  defaults: {
    discountValue: 0,
    minPurchaseAmount: 0,
    usageLimit: null,
    usedCount: 0,
    isActive: true
  }
});

export default Coupon;
