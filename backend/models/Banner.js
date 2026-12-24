import { createFirestoreModel } from '../utils/firestoreModel.js';

const Banner = createFirestoreModel('Banner', 'banners', {
  trimFields: ['title', 'subtitle', 'buttonText'],
  cacheTtlMs: 5 * 60 * 1000,
  defaults: {
    buttonText: 'Shop Now',
    link: '/shop',
    isActive: true
  }
});

export default Banner;
