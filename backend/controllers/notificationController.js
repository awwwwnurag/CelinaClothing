import User from '../models/User.js';
import sendEmail from '../utils/sendEmail.js';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// @desc    Send promotional or system notification (email via Nodemailer)
// @route   POST /api/notifications
// @access  Private/Admin
export const sendNotification = async (req, res, next) => {
  const { type, title, message, targetUser } = req.body;

  if (!type || !title || !message) {
    res.status(400);
    return next(new Error('Type, title, and message are required'));
  }

  try {
    const normalizedType = String(type).trim().toLowerCase();
    const isEmailType = normalizedType === 'email' || normalizedType === 'promo' || normalizedType === 'newsletter';

    if (isEmailType && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      let recipients = [];

      if (targetUser && String(targetUser).trim() && String(targetUser).toLowerCase() !== 'all') {
        const target = String(targetUser).trim();
        if (target.includes('@')) {
          recipients = [{ email: target, name: 'Valued Customer' }];
        } else {
          const foundUser = await User.findById(target).select('email name');
          if (!foundUser || !foundUser.email) {
            res.status(404);
            return next(new Error('Target user not found'));
          }
          recipients = [foundUser];
        }
      } else {
        const customers = await User.find({ role: 'Customer', isActive: true }).select('email name');
        recipients = customers.filter((c) => c.email);
      }

      if (recipients.length === 0) {
        return res.json({
          success: true,
          sentCount: 0,
          failedCount: 0,
          message: 'No matching recipients found.'
        });
      }

      const safeTitle = escapeHtml(title);
      const safeMessage = escapeHtml(message).replace(/\n/g, '<br/>');

      const results = await Promise.allSettled(
        recipients.map((recipient) =>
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
        deliveryMode: 'email',
        sentCount,
        failedCount,
        message: `Email notification "${title}" sent to ${sentCount} recipient(s)${failedCount ? ` (${failedCount} failed)` : ''}.`
      });
    }

    // Fallback when SMTP credentials aren't configured or for non-email channels
    console.log(`Notification queued (simulated): Type: ${type}, Title: ${title}, Target: ${targetUser || 'All Users'}`);
    return res.json({
      success: true,
      deliveryMode: 'simulated',
      message: isEmailType
        ? `Notification "${title}" logged (configure EMAIL_USER and EMAIL_PASS in backend/.env for live email delivery).`
        : `Notification "${title}" of type ${type} queued for ${targetUser || 'all registered customers'} (configure a push/SMS provider for live delivery).`
    });
  } catch (error) {
    next(error);
  }
};
