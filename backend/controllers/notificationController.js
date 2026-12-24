import User from '../models/User.js';
import Notification from '../models/Notification.js';
import sendEmail from '../utils/sendEmail.js';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// Reusable helper for controllers (non-blocking order/status notifications)
export const createUserNotification = async ({ userId, type = 'order', title, message, orderId = '', link = '/orders' }) => {
  if (!userId || !title || !message) return null;
  try {
    return await Notification.create({
      user: String(userId),
      type,
      title,
      message,
      orderId: orderId ? String(orderId) : '',
      link,
      isRead: false
    });
  } catch (err) {
    console.error('Failed to create notification:', err.message);
    return null;
  }
};

// @desc    Get logged-in user's in-app notifications
// @route   GET /api/notifications/my
// @access  Private
export const getMyNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ user: req.user._id.toString() })
      .sort({ createdAt: -1 })
      .limit(50);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ notifications, unreadCount });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark a single notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
export const markNotificationRead = async (req, res, next) => {
  try {
    const notif = await Notification.findById(req.params.id);
    if (!notif) {
      res.status(404);
      return next(new Error('Notification not found'));
    }
    if (String(notif.user) !== String(req.user._id) && req.user.role !== 'Admin') {
      res.status(403);
      return next(new Error('Not authorized'));
    }
    notif.isRead = true;
    await notif.save();
    res.json(notif);
  } catch (error) {
    next(error);
  }
};

// @desc    Mark all notifications as read for current user
// @route   PUT /api/notifications/read-all
// @access  Private
export const markAllNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { user: req.user._id.toString(), isRead: false },
      { $set: { isRead: true } }
    );
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Send promotional or system notification (in-app + email via Nodemailer)
// @route   POST /api/notifications
// @access  Private/Admin
export const sendNotification = async (req, res, next) => {
  const { type, title, message, targetUser } = req.body;

  if (!type || !title || !message) {
    res.status(400);
    return next(new Error('Type, title, and message are required'));
  }

  try {
    let recipients = [];

    if (targetUser && String(targetUser).trim() && String(targetUser).toLowerCase() !== 'all') {
      const target = String(targetUser).trim();
      if (target.includes('@')) {
        const foundByEmail = await User.findOne({ email: target }).select('email name');
        recipients = foundByEmail ? [foundByEmail] : [{ _id: null, email: target, name: 'Valued Customer' }];
      } else {
        const foundUser = await User.findById(target).select('email name');
        if (!foundUser) {
          res.status(404);
          return next(new Error('Target user not found'));
        }
        recipients = [foundUser];
      }
    } else {
      const customers = await User.find({ role: 'Customer', isActive: true }).select('email name');
      recipients = customers;
    }

    // Create real in-app notifications for all matched registered users
    const inAppUsers = recipients.filter((r) => r._id);
    if (inAppUsers.length > 0) {
      await Notification.insertMany(
        inAppUsers.map((u) => ({
          user: String(u._id),
          type: String(type).toLowerCase(),
          title,
          message,
          link: '/profile?tab=notifications',
          isRead: false
        }))
      );
    }

    const normalizedType = String(type).trim().toLowerCase();
    const isEmailType = normalizedType === 'email' || normalizedType === 'promo' || normalizedType === 'newsletter';

    if (isEmailType && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      const emailRecipients = recipients.filter((c) => c.email);
      const safeTitle = escapeHtml(title);
      const safeMessage = escapeHtml(message).replace(/\n/g, '<br/>');

      const results = await Promise.allSettled(
        emailRecipients.map((recipient) =>
          sendEmail({
            to: recipient.email,
            subject: title,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9f9f9; border-radius: 8px;">
                <div style="text-align: center; margin-bottom: 24px;">
                  <h1 style="color: #0B1A30; font-size: 26px; letter-spacing: 4px; margin: 0;">CELINA</h1>
                </div>
                <div style="background: #ffffff; padding: 28px; border-radius: 8px; border: 1px solid #e5e7eb;">
                  <h2 style="color: #111827; margin-top: 0;">${safeTitle}</h2>
                  <p style="color: #4b5563; line-height: 1.6;">Hello <strong>${escapeHtml(recipient.name || 'Customer')}</strong>,</p>
                  <p style="color: #374151; line-height: 1.6;">${safeMessage}</p>
                </div>
                <p style="text-align: center; color: #9ca3af; font-size: 11px; margin-top: 20px;">
                  © ${new Date().getFullYear()} Celina. All rights reserved.
                </p>
              </div>
            `
          })
        )
      );

      const sentCount = results.filter((r) => r.status === 'fulfilled').length;
      const failedCount = results.length - sentCount;

      return res.json({
        success: sentCount > 0 || failedCount === 0,
        deliveryMode: 'in-app+email',
        inAppCount: inAppUsers.length,
        sentCount,
        failedCount,
        message: `Notification "${title}" delivered in-app to ${inAppUsers.length} user(s) and emailed to ${sentCount} recipient(s)${failedCount ? ` (${failedCount} failed)` : ''}.`
      });
    }

    return res.json({
      success: true,
      deliveryMode: 'in-app',
      inAppCount: inAppUsers.length,
      message: `In-app notification "${title}" sent to ${inAppUsers.length} user(s).`
    });
  } catch (error) {
    next(error);
  }
};
