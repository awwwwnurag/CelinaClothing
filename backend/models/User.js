import bcrypt from 'bcryptjs';
import { createFirestoreModel } from '../utils/firestoreModel.js';

const User = createFirestoreModel('User', 'users', {
  defaults: {
    role: 'Customer',
    isActive: true,
    loginHistory: [],
    addresses: [],
    cards: [],
    storeCredit: 0,
    storeCreditHistory: [],
    rewardPoints: 0,
    rewardHistory: []
  },
  uniqueFields: ['email'],
  subdocumentIdFields: ['addresses', 'cards'],
  methods: {
    async matchPassword(enteredPassword) {
      if (!this.password || !enteredPassword) return false;
      return await bcrypt.compare(enteredPassword, this.password);
    }
  },
  beforeSave: async (doc, { isModified }) => {
    if (!isModified('password') || !doc.password) {
      return;
    }
    const salt = await bcrypt.genSalt(10);
    doc.password = await bcrypt.hash(doc.password, salt);
  }
});

export default User;
