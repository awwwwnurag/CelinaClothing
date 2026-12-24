import { createFirestoreModel } from '../utils/firestoreModel.js';

const Notification = createFirestoreModel('Notification', 'notifications', {
  refs: {
    user: 'User'
  },
  defaults: {
    type: 'order',
    title: '',
    message: '',
    orderId: '',
    link: '',
    isRead: false
  }
});

export default Notification;
