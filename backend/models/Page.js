import { createFirestoreModel } from '../utils/firestoreModel.js';

const Page = createFirestoreModel('Page', 'pages', {
  uniqueFields: ['slug'],
  trimFields: ['slug'],
  cacheTtlMs: 5 * 60 * 1000,
  defaults: {
    isActive: true
  }
});

export default Page;
