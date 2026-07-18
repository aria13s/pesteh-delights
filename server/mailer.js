'use strict';

const nodemailer = require('nodemailer');

let _transporter = null;
let _testAccount = null;

/**
 * Lazily creates (and caches) a Nodemailer transporter.
 * Uses Ethereal auto-account when EMAIL_SERVICE=ethereal.
 */
async function getTransporter() {
  if (_transporter) return _transporter;

  if (process.env.EMAIL_SERVICE === 'ethereal') {
    _testAccount = await nodemailer.createTestAccount();
    _transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: _testAccount.user,
        pass: _testAccount.pass,
      },
    });
    console.log('✦  Ethereal test email account created:');
    console.log(`   User: ${_testAccount.user}`);
    console.log(`   Pass: ${_testAccount.pass}`);
    console.log(`   View emails at: https://ethereal.email`);
  } else {
    // Real SMTP (e.g. Gmail with App Password)
    _transporter = nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }

  return _transporter;
}

/**
 * Sends a new-order notification email to Leila.
 * @param {Object} order - The order row from the database
 * @returns {string|null} - Ethereal preview URL (or null for real email)
 */
async function sendOrderNotification(order) {
  try {
    const transporter = await getTransporter();

    const whatsappNumber = '19164774347';
    const whatsappMsg = encodeURIComponent(
      `Hello ${order.name}, I received your inquiry for ${order.sweet || 'a custom order'}. Let me know the details!`
    );
    const whatsappLink = `https://wa.me/${whatsappNumber}?text=${whatsappMsg}`;

    const info = await transporter.sendMail({
      from: `"Pesteh Delights System" <noreply@pestehdelights.com>`,
      to: process.env.NOTIFY_EMAIL,
      subject: `🌿 New Order Inquiry from ${order.name}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Georgia, serif; background: #0d0604; color: #f0dfc0; margin: 0; padding: 0; }
            .wrap { max-width: 560px; margin: 0 auto; padding: 40px 20px; }
            .header { text-align: center; padding: 30px; background: linear-gradient(135deg, #c9a227, #e8852a); border-radius: 12px; margin-bottom: 24px; }
            .header h1 { margin: 0; color: #1a0800; font-size: 1.5rem; }
            .card { background: rgba(255,220,160,0.08); border: 1px solid rgba(255,200,100,0.2); border-radius: 12px; padding: 24px; margin-bottom: 16px; }
            .label { font-size: 0.75rem; letter-spacing: 0.12em; text-transform: uppercase; color: #c9a227; margin-bottom: 4px; }
            .value { font-size: 1rem; color: #f0dfc0; }
            .btn { display: inline-block; padding: 12px 28px; background: linear-gradient(135deg, #c9a227, #e8852a); color: #1a0800; font-weight: bold; text-decoration: none; border-radius: 50px; margin-top: 20px; }
            .footer { text-align: center; font-size: 0.78rem; color: #7a6050; margin-top: 30px; }
          </style>
        </head>
        <body>
          <div class="wrap">
            <div class="header">
              <h1>🌿 New Order Inquiry</h1>
              <p style="margin:6px 0 0; color:#1a0800; font-size:0.9rem;">Pesteh Delights by Leila</p>
            </div>

            <div class="card">
              <div class="label">Customer Name</div>
              <div class="value">${order.name}</div>
            </div>

            ${order.phone ? `
            <div class="card">
              <div class="label">Phone / WhatsApp</div>
              <div class="value">${order.phone}</div>
            </div>` : ''}

            <div class="card">
              <div class="label">Interested In</div>
              <div class="value">${order.sweet || 'Not specified'}</div>
            </div>

            <div class="card">
              <div class="label">Message</div>
              <div class="value" style="line-height:1.7;">${(order.message || '(no message)').replace(/\n/g, '<br>')}</div>
            </div>

            <div style="text-align:center;">
              <a href="${whatsappLink}" class="btn">💬 Reply via WhatsApp</a>
            </div>

            <div class="footer">
              <p>Received: ${new Date(order.created_at).toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })} (Pacific Time)</p>
              <p>Order ID: #${order.id} · View all orders in your admin dashboard</p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    // Return preview URL for Ethereal (useful during development)
    if (process.env.EMAIL_SERVICE === 'ethereal') {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      console.log(`✦  Email preview: ${previewUrl}`);
      return previewUrl;
    }
    return null;
  } catch (err) {
    // Non-fatal — don't crash the server if email fails
    console.error('⚠  Email send failed:', err.message);
    return null;
  }
}

module.exports = { sendOrderNotification };
