import express from 'express';
import {
  sendNotification,
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead
} from '../controllers/notificationController.js';
import { protect, admin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/')
  .post(protect, admin, sendNotification);

router.route('/my')
  .get(protect, getMyNotifications);

router.route('/read-all')
  .put(protect, markAllNotificationsRead);

router.route('/:id/read')
  .put(protect, markNotificationRead);

export default router;
