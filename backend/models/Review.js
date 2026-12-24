import { createFirestoreModel } from '../utils/firestoreModel.js';

const Review = createFirestoreModel('Review', 'reviews', {
  refs: {
    product: 'Product',
    user: 'User'
  },
  compoundUniqueFields: [['product', 'user']],
  defaults: {
    images: [],
    isApproved: true,
    reply: ''
  }
});

export default Review;
