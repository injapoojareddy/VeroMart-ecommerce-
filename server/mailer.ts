import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { db } from './db.ts';
import type { EmailRecord, Order, ReturnInfo, User } from './types.ts';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTransporter() {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  if (!smtpUser || !smtpPass) return null;

  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const port = parseInt(process.env.SMTP_PORT || '465', 10);

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });
}

async function sendEmail({
  to,
  recipientName,
  subject,
  type,
  html,
  metadata = {},
}: {
  to: string;
  recipientName: string;
  subject: string;
  type: string;
  html: string;
  metadata?: Record<string, unknown>;
}): Promise<EmailRecord> {
  const emailRecord: EmailRecord = {
    id: `eml_${crypto.randomUUID().slice(0, 8)}`,
    to,
    recipientName,
    subject,
    type,
    status: 'sent',
    body: html,
    sentAt: new Date().toISOString(),
    metadata,
  };

  await db.addEmail(emailRecord);

  const transporter = getTransporter();
  const smtpUser = process.env.SMTP_USER?.trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();

  if (transporter && smtpUser) {
    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('SMTP timeout (8000ms)')), 8000)
      );
      const sendPromise = transporter.sendMail({
        from: `"VeroMart" <${smtpUser}>`,
        to,
        subject,
        html,
      });
      const info = await Promise.race([sendPromise, timeoutPromise]);
      emailRecord.deliveryInfo = {
        service: 'smtp',
        messageId: (info as { messageId?: string }).messageId,
        delivered: true,
      };
    } catch (err) {
      emailRecord.deliveryInfo = {
        service: 'smtp',
        error: err instanceof Error ? err.message : 'SMTP error',
        delivered: false,
      };
    }
  } else if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'VeroMart <onboarding@resend.dev>',
          to: [to],
          subject,
          html,
        }),
      });
      const data = (await res.json()) as { id?: string };
      emailRecord.deliveryInfo = {
        service: 'resend',
        id: data.id,
        delivered: Boolean(data.id),
      };
    } catch (err) {
      emailRecord.deliveryInfo = {
        service: 'resend',
        error: err instanceof Error ? err.message : 'Resend error',
        delivered: false,
      };
    }
  }

  return emailRecord;
}

export async function sendRegistrationPendingEmail(user: User): Promise<EmailRecord> {
  const safeName = escapeHtml(user.name);
  const safeEmail = escapeHtml(user.email);
  const safePhone = user.phone ? escapeHtml(user.phone) : '';
  const safeCity = user.address?.city ? escapeHtml(user.address.city) : '';
  const safeState = user.address?.state ? escapeHtml(user.address.state) : '';

  const customerHtml = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#0f172a;padding:28px 24px;text-align:center;color:#ffffff;">
        <h1 style="margin:0;font-size:20px;font-weight:700;">VeroMart Registration Received</h1>
        <p style="margin:6px 0 0;font-size:13px;color:#cbd5e1;">Account Verification in Progress</p>
      </div>
      <div style="padding:24px;color:#334155;line-height:1.6;font-size:14px;">
        <p>Hello <strong>${safeName}</strong>,</p>
        <p>Thank you for registering with <strong>VeroMart</strong>. Your account request has been logged and queued for store administrator review.</p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:18px 0;">
          <p style="margin:0;font-weight:700;color:#b45309;">Status: Pending Admin Approval</p>
          <p style="margin:6px 0 0;font-size:13px;">Email: <strong>${safeEmail}</strong></p>
          ${safePhone ? `<p style="margin:4px 0 0;font-size:13px;">Phone: ${safePhone}</p>` : ''}
          ${safeCity ? `<p style="margin:4px 0 0;font-size:13px;">Location: ${safeCity}${safeState ? `, ${safeState}` : ''}</p>` : ''}
        </div>
        <p>Once approved by our team, you will receive an activation confirmation email and full checkout access.</p>
      </div>
    </div>
  `;

  const customerRecord = await sendEmail({
    to: user.email,
    recipientName: user.name,
    subject: 'Registration received — pending admin approval · VeroMart',
    type: 'admin_approval_request',
    html: customerHtml,
    metadata: { userId: user.id },
  });

  const adminEmail = process.env.SMTP_USER?.trim() || 'admin@veromart.in';
  if (user.email.toLowerCase() !== adminEmail.toLowerCase()) {
    const adminHtml = `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:#0f172a;padding:22px 24px;color:#ffffff;">
          <h2 style="margin:0;font-size:18px;">New Customer Pending Verification</h2>
          <p style="margin:4px 0 0;font-size:13px;color:#94a3b8;">VeroMart Admin Notification</p>
        </div>
        <div style="padding:24px;color:#334155;font-size:14px;line-height:1.6;">
          <p>A new customer account requires review in the Admin Panel:</p>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin:14px 0;">
            <p style="margin:0 0 6px;"><strong>Name:</strong> ${safeName}</p>
            <p style="margin:0 0 6px;"><strong>Email:</strong> ${safeEmail}</p>
            <p style="margin:0;"><strong>Phone:</strong> ${safePhone || 'Not provided'}</p>
          </div>
          <p style="font-size:13px;color:#64748b;">Open Admin &gt; Customers to approve or decline this profile.</p>
        </div>
      </div>
    `;
    await sendEmail({
      to: adminEmail,
      recipientName: 'VeroMart Administrator',
      subject: `[Admin Alert] New registration: ${user.name}`,
      type: 'admin_registration_alert',
      html: adminHtml,
      metadata: { userId: user.id },
    });
  }

  return customerRecord;
}

export async function sendAccountApprovedEmail(user: User, baseUrl = ''): Promise<EmailRecord> {
  const safeName = escapeHtml(user.name);
  const safeEmail = escapeHtml(user.email);
  const loginUrl = baseUrl ? `${escapeHtml(baseUrl)}?login_email=${encodeURIComponent(user.email)}` : '#';

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#065f46;padding:28px 24px;text-align:center;color:#ffffff;">
        <h1 style="margin:0;font-size:20px;font-weight:700;">Account Approved</h1>
        <p style="margin:6px 0 0;font-size:13px;color:#d1fae5;">Your VeroMart profile is now active</p>
      </div>
      <div style="padding:24px;color:#334155;line-height:1.6;font-size:14px;">
        <p>Hello <strong>${safeName}</strong>,</p>
        <p>Great news — our administrator has verified and approved your customer account (<strong>${safeEmail}</strong>).</p>
        <p>You can now sign in, apply promo codes like <strong>WELCOME10</strong> or <strong>VERO25</strong>, and place orders with live shipment tracking.</p>
        <div style="margin:24px 0;text-align:center;">
          <a href="${loginUrl}" style="background:#059669;color:#ffffff;text-decoration:none;padding:10px 24px;border-radius:8px;font-weight:600;display:inline-block;">Sign In to VeroMart</a>
        </div>
      </div>
    </div>
  `;

  return sendEmail({
    to: user.email,
    recipientName: user.name,
    subject: 'Account Approved — Welcome to VeroMart',
    type: 'account_approved',
    html,
    metadata: { userId: user.id },
  });
}

export async function sendAccountRejectedEmail(user: User, reason: string): Promise<EmailRecord> {
  const safeName = escapeHtml(user.name);
  const safeReason = escapeHtml(reason);

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#991b1b;padding:24px;text-align:center;color:#ffffff;">
        <h1 style="margin:0;font-size:20px;font-weight:700;">Account Verification Update</h1>
      </div>
      <div style="padding:24px;color:#334155;line-height:1.6;font-size:14px;">
        <p>Hello <strong>${safeName}</strong>,</p>
        <p>Your recent registration could not be approved at this time.</p>
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:14px;margin:16px 0;color:#991b1b;">
          <strong>Reason:</strong> ${safeReason}
        </div>
        <p>Please contact support or re-register with updated contact information.</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: user.email,
    recipientName: user.name,
    subject: 'Account Verification Status — VeroMart',
    type: 'account_rejected',
    html,
    metadata: { userId: user.id },
  });
}

export async function sendVerificationTokenLinkEmail(
  user: User,
  token: string,
  baseUrl = ''
): Promise<EmailRecord> {
  const safeName = escapeHtml(user.name);
  const verifyLink = `${escapeHtml(baseUrl)}/api/auth/verify-token?token=${encodeURIComponent(token)}`;

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#0f172a;padding:24px;text-align:center;color:#ffffff;">
        <h1 style="margin:0;font-size:20px;font-weight:700;">Verify Your Email Address</h1>
      </div>
      <div style="padding:24px;color:#334155;line-height:1.6;font-size:14px;">
        <p>Hello <strong>${safeName}</strong>,</p>
        <p>Use the verification link below to activate your VeroMart customer account immediately:</p>
        <div style="margin:24px 0;text-align:center;">
          <a href="${verifyLink}" style="background:#d97706;color:#ffffff;text-decoration:none;padding:10px 24px;border-radius:8px;font-weight:600;display:inline-block;">Verify Email Account</a>
        </div>
        <p style="font-size:12px;color:#64748b;">Token reference: <code>${escapeHtml(token)}</code></p>
      </div>
    </div>
  `;

  return sendEmail({
    to: user.email,
    recipientName: user.name,
    subject: 'Verify your VeroMart email address',
    type: 'email_verification_link',
    html,
    metadata: { userId: user.id },
  });
}

export async function sendOrderConfirmationEmail(order: Order): Promise<EmailRecord> {
  const safeName = escapeHtml(order.customerName);
  const rows = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;">${escapeHtml(item.name)} × ${item.quantity}</td>
        <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">₹${(
          item.price * item.quantity
        ).toLocaleString('en-IN')}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#0f172a;padding:24px;color:#ffffff;">
        <h1 style="margin:0;font-size:20px;font-weight:700;">Order Confirmed · ${escapeHtml(order.id)}</h1>
        <p style="margin:6px 0 0;font-size:13px;color:#cbd5e1;">Tracking: ${escapeHtml(order.trackingNumber)} · ${escapeHtml(order.deliveryPartner)}</p>
      </div>
      <div style="padding:24px;color:#334155;line-height:1.6;font-size:14px;">
        <p>Hello <strong>${safeName}</strong>,</p>
        <p>Thank you for shopping with VeroMart. Your payment via <strong>${escapeHtml(order.paymentMethod)}</strong> has been recorded.</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px;">
          ${rows}
          ${
            order.discount > 0
              ? `<tr><td style="padding:8px 0;color:#059669;">Coupon (${escapeHtml(order.coupon || '')})</td><td style="padding:8px 0;text-align:right;color:#059669;font-family:monospace;">-₹${order.discount.toLocaleString('en-IN')}</td></tr>`
              : ''
          }
          <tr>
            <td style="padding:8px 0;">Shipping</td>
            <td style="padding:8px 0;text-align:right;font-family:monospace;">${order.shippingFee === 0 ? 'FREE' : `₹${order.shippingFee}`}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;">GST (18%)</td>
            <td style="padding:8px 0;text-align:right;font-family:monospace;">₹${order.tax.toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td style="padding:12px 0 0;font-weight:700;font-size:15px;">Total Paid</td>
            <td style="padding:12px 0 0;text-align:right;font-weight:700;font-size:15px;font-family:monospace;">₹${order.totalAmount.toLocaleString('en-IN')}</td>
          </tr>
        </table>
      </div>
    </div>
  `;

  return sendEmail({
    to: order.customerEmail,
    recipientName: order.customerName,
    subject: `Order Confirmed ${order.id} · VeroMart`,
    type: 'order_confirmation',
    html,
    metadata: { orderId: order.id },
  });
}

export async function sendDeliveryStatusUpdateEmail(
  order: Order,
  status: string,
  note: string
): Promise<EmailRecord> {
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#0f172a;padding:22px 24px;color:#ffffff;">
        <h2 style="margin:0;font-size:18px;">Shipment Update · ${escapeHtml(order.id)}</h2>
        <p style="margin:4px 0 0;font-size:13px;color:#cbd5e1;">Tracking #${escapeHtml(order.trackingNumber)}</p>
      </div>
      <div style="padding:24px;color:#334155;font-size:14px;line-height:1.6;">
        <p>Hello <strong>${escapeHtml(order.customerName)}</strong>,</p>
        <p>Your shipment status is now: <strong style="text-transform:uppercase;color:#d97706;">${escapeHtml(status.replace(/_/g, ' '))}</strong></p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin:14px 0;">
          ${escapeHtml(note)}
        </div>
      </div>
    </div>
  `;

  return sendEmail({
    to: order.customerEmail,
    recipientName: order.customerName,
    subject: `Shipment Update (${status.replace(/_/g, ' ')}) — ${order.id} · VeroMart`,
    type: 'delivery_status_update',
    html,
    metadata: { orderId: order.id, status },
  });
}

export async function sendReturnConfirmationEmail(
  order: Order,
  returnInfo: ReturnInfo
): Promise<EmailRecord> {
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#0f172a;padding:22px 24px;color:#ffffff;">
        <h2 style="margin:0;font-size:18px;">Return Request Approved · ${escapeHtml(returnInfo.returnId)}</h2>
      </div>
      <div style="padding:24px;color:#334155;font-size:14px;line-height:1.6;">
        <p>Hello <strong>${escapeHtml(order.customerName)}</strong>,</p>
        <p>Your ${returnInfo.resolution === 'replace' ? 'replacement' : 'return & refund'} request for order <strong>${escapeHtml(order.id)}</strong> has been scheduled.</p>
        <p><strong>Pickup Window:</strong> ${escapeHtml(returnInfo.pickupSlot)}</p>
        <p><strong>Reason:</strong> ${escapeHtml(returnInfo.reason)}</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: order.customerEmail,
    recipientName: order.customerName,
    subject: `Return Confirmed ${returnInfo.returnId} · VeroMart`,
    type: 'return_confirmation',
    html,
    metadata: { orderId: order.id, returnId: returnInfo.returnId },
  });
}

export async function sendRefundConfirmationEmail(
  order: Order,
  refund: { amount: number; reason: string; refundId: string }
): Promise<EmailRecord> {
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#065f46;padding:22px 24px;color:#ffffff;">
        <h2 style="margin:0;font-size:18px;">Refund Initiated · ${escapeHtml(refund.refundId)}</h2>
      </div>
      <div style="padding:24px;color:#334155;font-size:14px;line-height:1.6;">
        <p>Hello <strong>${escapeHtml(order.customerName)}</strong>,</p>
        <p>A refund of <strong>₹${refund.amount.toLocaleString('en-IN')}</strong> for order <strong>${escapeHtml(order.id)}</strong> has been initiated.</p>
        <p><strong>Details:</strong> ${escapeHtml(refund.reason)}</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: order.customerEmail,
    recipientName: order.customerName,
    subject: `Refund Initiated for ${order.id} · VeroMart`,
    type: 'refund_confirmation',
    html,
    metadata: { orderId: order.id, refundId: refund.refundId },
  });
}

export async function sendOrderCancellationEmail(order: Order): Promise<EmailRecord> {
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#7f1d1d;padding:22px 24px;color:#ffffff;">
        <h2 style="margin:0;font-size:18px;">Order Cancelled · ${escapeHtml(order.id)}</h2>
      </div>
      <div style="padding:24px;color:#334155;font-size:14px;line-height:1.6;">
        <p>Hello <strong>${escapeHtml(order.customerName)}</strong>,</p>
        <p>Your order <strong>${escapeHtml(order.id)}</strong> has been cancelled and inventory has been released. Any completed payment of <strong>₹${order.totalAmount.toLocaleString('en-IN')}</strong> has been marked for refund.</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: order.customerEmail,
    recipientName: order.customerName,
    subject: `Order Cancelled ${order.id} · VeroMart`,
    type: 'order_cancellation',
    html,
    metadata: { orderId: order.id },
  });
}
