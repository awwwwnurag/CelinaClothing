import { createFirestoreModel } from '../utils/firestoreModel.js';

const Brand = createFirestoreModel('Brand', 'brands', {
  uniqueFields: ['name'],
  trimFields: ['name'],
  cacheTtlMs: 5 * 60 * 1000
});

export default Brand;
