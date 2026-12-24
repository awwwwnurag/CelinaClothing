import { createFirestoreModel } from '../utils/firestoreModel.js';

const Category = createFirestoreModel('Category', 'categories', {
  uniqueFields: ['name'],
  trimFields: ['name'],
  cacheTtlMs: 5 * 60 * 1000,
  defaults: {
    image: { public_id: '', url: '' },
    order: 0,
    isActive: true
  }
});

export default Category;
