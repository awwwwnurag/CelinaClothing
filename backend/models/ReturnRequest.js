import { createFirestoreModel } from '../utils/firestoreModel.js';

const ReturnRequest = createFirestoreModel('ReturnRequest', 'returnRequests', {
  refs: {
    order: 'Order',
    user: 'User',
    resolvedBy: 'User'
  },
  subdocumentIdFields: ['items'],
  defaults: {
    type: 'Return',
    status: 'Pending',
    items: [],
    reasonDetail: '',
    exchangeForSize: '',
    exchangeForColor: '',
    adminNote: '',
    refundMethod: 'None',
    refundAmount: 0,
    storeCreditIssued: 0,
    pickupAddress: '',
    returnTrackingNumber: ''
  }
});

export default ReturnRequest;
