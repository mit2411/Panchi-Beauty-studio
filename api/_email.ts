import nodemailer from 'nodemailer';

export const STUDIO_NAME = 'Panchi Beauty Studio';
export const STUDIO_ADDRESS =
  'Panchi Beauty Studio, 1 423 1, Shala Pol, Kachhiyawad, Godhra, Godhra-389001, Gujarat';
export const STUDIO_PHONE = '+91 8511284869';
export const STUDIO_EMAIL = 'panchibridalstudio@gmail.com';

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface SendStudioEmailParams {
  targetEmail: string;
  ownerEmail: string;
  bookingId: string;
  bookingCode: string;
  customerName: string;
  serviceName: string;
  servicePrice: number;
  bookingDate: string;
  timeSlot: string;
  phone: string;
  notes?: string;
  stage?: 'received' | 'owner_confirmed';
}

export async function dispatchBookingEmail(params: SendStudioEmailParams): Promise<{
  sent: boolean;
  configured?: boolean;
  provider?: string;
  to?: string;
  message?: string;
  error?: string;
}> {
  const {
    targetEmail,
    ownerEmail,
    bookingId,
    bookingCode,
    customerName,
    serviceName,
    servicePrice,
    bookingDate,
    timeSlot,
    phone,
    notes = '',
    stage = 'received',
  } = params;

  const isOutstationBooking = notes.startsWith('[OUTSTATION MARRIAGE BOOKING]');
  const isOwnerConfirmedEmail = stage === 'owner_confirmed';
  const invoiceNumber = `INV-PBS-${bookingCode}`;
  const serviceList = serviceName
    .split(' • ')
    .map((s) => s.trim())
    .filter(Boolean);
  const serviceDisplayText =
    serviceList.length > 1 ? serviceList.join(', ') : serviceName;
  const serviceDisplayHtml =
    serviceList.length > 1
      ? serviceList.map((item) => escapeHtml(item)).join('<br/>')
      : escapeHtml(serviceName);
  const formattedPrice = `₹${Math.max(0, Number(servicePrice || 0)).toLocaleString('en-IN')} onwards`;

  const subject = isOwnerConfirmedEmail
    ? isOutstationBooking
      ? `Confirmed ✓ Outstation Marriage Booking (${bookingCode}) — ${STUDIO_NAME}`
      : `Booking Confirmed ✓ (${bookingCode}) — ${STUDIO_NAME}`
    : isOutstationBooking
      ? `Outstation Marriage Request Received (${bookingCode}) — ${STUDIO_NAME}`
      : `Booking Request Received (${bookingCode}) — ${STUDIO_NAME}`;

  const introLineText = isOwnerConfirmedEmail
    ? `Great news! The Studio Owner has ticked Confirm on your appointment in ${STUDIO_NAME}. Your Booking ID is now Confirmed ✓.`
    : `Thank you for booking with ${STUDIO_NAME}! Your booking request has been saved with Booking ID ${bookingCode}. Once the Studio Owner ticks Confirm, your status will switch to Confirmed ✓.`;

  const textBody = [
    `Hello ${customerName},`,
    ``,
    introLineText,
    ``,
    `Invoice No.: ${invoiceNumber}`,
    `Booking ID: ${bookingCode}`,
    `Service${serviceList.length > 1 ? 's' : ''}: ${serviceDisplayText}`,
    isOutstationBooking ? '' : `Starting Price: ${formattedPrice}`,
    `Date & Time: ${bookingDate} at ${timeSlot}`,
    `Phone: ${phone}`,
    notes ? `Notes: ${notes}` : '',
    ``,
    `Please show Booking ID ${bookingCode} (or your login ID) at our studio reception when you visit.`,
    ``,
    `Studio Address: ${STUDIO_ADDRESS}`,
    `Contact: ${STUDIO_PHONE} | ${STUDIO_EMAIL}`,
    ``,
    `Warm regards,`,
    `${STUDIO_NAME}`,
  ]
    .filter(Boolean)
    .join('\n');

  const emailHeaderTag = isOwnerConfirmedEmail
    ? 'Owner Verified & Confirmed ✓'
    : 'Booking Request Received';

  const introHtml = isOwnerConfirmedEmail
    ? 'Great news! The Studio Owner has ticked <strong>Confirm ✓</strong> on your appointment. Please keep your Booking ID handy for quick reception check-in at our studio.'
    : 'Your appointment request has been saved in our system. Once the Studio Owner ticks <strong>Confirm</strong>, your booking status will switch to <strong>Confirmed ✓</strong>.';

  const htmlBody = `
  <div style="background-color:#FAF7F2;padding:32px 16px;font-family:Georgia,serif;color:#241C1B;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E5D5C5;border-radius:12px;overflow:hidden;">
      <div style="background:#181312;padding:24px 28px;border-bottom:2px solid #C7A76C;">
        <p style="margin:0 0 4px 0;font-family:Arial,sans-serif;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#D9B97D;">${escapeHtml(emailHeaderTag)}</p>
        <h1 style="margin:0;font-size:24px;color:#FFFFFF;font-weight:600;">${escapeHtml(STUDIO_NAME)}</h1>
      </div>
      <div style="padding:28px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#241C1B;">
        <p style="margin-top:0;">Hello <strong>${escapeHtml(customerName)}</strong>,</p>
        <p>${introHtml}</p>
        <div style="background:#F9F1F2;border:1px solid #E5D5C5;border-radius:8px;padding:18px;margin:20px 0;">
          <p style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;letter-spacing:1.2px;color:#A68246;font-weight:700;">Appointment Details</p>
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <tr>
              <td style="padding:5px 0;color:#5F4F4D;">Invoice No.</td>
              <td style="padding:5px 0;text-align:right;font-weight:700;color:#241C1B;font-family:monospace;font-size:13px;">${escapeHtml(invoiceNumber)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#5F4F4D;">Booking ID</td>
              <td style="padding:5px 0;text-align:right;font-weight:700;color:#8C3949;font-family:monospace;font-size:15px;">${escapeHtml(bookingCode)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#5F4F4D;vertical-align:top;">Service${serviceList.length > 1 ? `s (${serviceList.length})` : ''}</td>
              <td style="padding:5px 0;text-align:right;font-weight:600;line-height:1.45;">${serviceDisplayHtml}</td>
            </tr>
            ${
              isOutstationBooking
                ? ''
                : `<tr>
              <td style="padding:5px 0;color:#5F4F4D;">Estimated Price</td>
              <td style="padding:5px 0;text-align:right;font-weight:600;">${escapeHtml(formattedPrice)}</td>
            </tr>`
            }
            <tr>
              <td style="padding:5px 0;color:#5F4F4D;">Date</td>
              <td style="padding:5px 0;text-align:right;font-weight:600;">${escapeHtml(bookingDate)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#5F4F4D;">Time Slot</td>
              <td style="padding:5px 0;text-align:right;font-weight:600;">${escapeHtml(timeSlot)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#5F4F4D;">Phone</td>
              <td style="padding:5px 0;text-align:right;">${escapeHtml(phone)}</td>
            </tr>
          </table>
          ${
            notes
              ? `<p style="margin:12px 0 0 0;padding-top:10px;border-top:1px solid #E7DCD6;font-size:12px;color:#5F4F4D;line-height:1.55;"><strong>${isOutstationBooking ? 'Outstation Marriage & Venue Details:' : 'Notes:'}</strong><br/>${escapeHtml(notes).replace(/\r?\n/g, '<br/>')}</p>`
              : ''
          }
        </div>
        <p style="font-size:12px;color:#5F4F4D;margin-bottom:4px;"><strong>Studio Address:</strong> ${escapeHtml(STUDIO_ADDRESS)}</p>
        <p style="font-size:12px;color:#5F4F4D;margin-top:0;"><strong>Studio Phone:</strong> ${escapeHtml(STUDIO_PHONE)}</p>
        <p style="font-size:11px;color:#8C7A77;margin-top:20px;margin-bottom:0;">Reference ID: ${escapeHtml(bookingId)}</p>
      </div>
    </div>
  </div>`;

  return sendEmailMessage({
    to: targetEmail,
    bcc: targetEmail.toLowerCase() !== ownerEmail ? ownerEmail : undefined,
    subject,
    text: textBody,
    html: htmlBody,
  });
}

function stripEnvQuotes(raw: string | undefined): string {
  let val = (raw || '').trim();
  if (
    (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
    (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

export interface EmailSendResult {
  sent: boolean;
  configured?: boolean;
  provider?: string;
  to?: string;
  message?: string;
  error?: string;
}

export async function sendEmailMessage(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
  bcc?: string;
}): Promise<EmailSendResult> {
  const { to, subject, text, html, bcc } = params;

  const gmailUser = stripEnvQuotes(process.env.GMAIL_USER || process.env.SMTP_USER);
  const rawPass = stripEnvQuotes(process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS);
  const smtpHost = stripEnvQuotes(process.env.SMTP_HOST) || 'smtp.gmail.com';
  const configuredPort = Number(stripEnvQuotes(process.env.SMTP_PORT) || 465);
  const isGmail = smtpHost.toLowerCase().includes('gmail');
  const smtpPass = isGmail ? rawPass.replace(/\s+/g, '') : rawPass;

  const rawResendKey = stripEnvQuotes(process.env.RESEND_API_KEY);
  const resendApiKey =
    rawResendKey &&
    !rawResendKey.toUpperCase().includes('YOUR_') &&
    rawResendKey.length >= 16
      ? rawResendKey
      : '';

  const errors: string[] = [];

  // 1) Prefer Gmail / SMTP first (works for any recipient email — no Resend setup needed)
  if (gmailUser && smtpPass) {
    const primaryPort =
      Number.isFinite(configuredPort) && configuredPort > 0 ? configuredPort : 465;
    const portsToTry = isGmail
      ? Array.from(new Set([primaryPort, primaryPort === 465 ? 587 : 465]))
      : [primaryPort];

    const rawEmailFrom = stripEnvQuotes(process.env.EMAIL_FROM);
    const fromHeader =
      rawEmailFrom && (!isGmail || rawEmailFrom.toLowerCase().includes(gmailUser.toLowerCase()))
        ? rawEmailFrom
        : `${STUDIO_NAME} <${gmailUser}>`;

    for (const port of portsToTry) {
      try {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port,
          secure: port === 465,
          auth: {
            user: gmailUser,
            pass: smtpPass,
          },
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 15000,
        });

        const info = await transporter.sendMail({
          from: fromHeader,
          to,
          bcc,
          replyTo: STUDIO_EMAIL,
          subject,
          text,
          html,
        });

        if (
          Array.isArray(info.rejected) &&
          info.rejected.length > 0 &&
          (!Array.isArray(info.accepted) || info.accepted.length === 0)
        ) {
          return {
            sent: false,
            configured: true,
            error: `Mail server rejected recipient address (${to}). Please check the email spelling and try again.`,
          };
        }

        return { sent: true, provider: 'smtp', to };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'SMTP send failed';
        errors.push(`SMTP:${port} -> ${message}`);
        const lower = message.toLowerCase();
        // If credentials themselves are rejected, don't waste time retrying another port
        if (
          lower.includes('invalid login') ||
          lower.includes('username and password not accepted') ||
          lower.includes('badcredentials') ||
          lower.includes('535')
        ) {
          return {
            sent: false,
            configured: true,
            error:
              'Gmail login rejected. Please check GMAIL_USER and enter your 16-letter Google App Password (from Security -> 2-Step Verification -> App passwords) in Vercel Environment Variables, then redeploy.',
          };
        }
      }
    }
  }

  // 2) Optional fallback: Resend API (only if configured and SMTP wasn't set or couldn't connect)
  if (resendApiKey) {
    try {
      const fromAddress =
        stripEnvQuotes(process.env.EMAIL_FROM) || `${STUDIO_NAME} <onboarding@resend.dev>`;

      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [to],
          reply_to: STUDIO_EMAIL,
          subject,
          text,
          html,
        }),
      });

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        errors.push(`Resend (${resp.status}): ${errText.slice(0, 160)}`);
      } else {
        return { sent: true, provider: 'resend', to };
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Resend send failed');
    }
  }

  if (errors.length > 0) {
    return {
      sent: false,
      configured: true,
      error: errors.join(' | '),
    };
  }

  return {
    sent: false,
    configured: false,
    message:
      'Email sender not configured yet. Add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel Environment Variables (Resend is NOT required) and redeploy.',
  };
}

export async function sendSignupOtpEmail(params: {
  targetEmail: string;
  fullName: string;
  code: string;
}): Promise<EmailSendResult> {
  const { targetEmail, fullName, code } = params;
  const safeName = escapeHtml(fullName.trim() || 'Guest');
  const safeCode = escapeHtml(code.trim());
  const subject = `Your ${STUDIO_NAME} Verification Code`;
  const text = [
    `Hello ${fullName.trim() || 'Guest'},`,
    ``,
    `Welcome to ${STUDIO_NAME}!`,
    `Your 6-digit email verification code is: ${code.trim()}`,
    ``,
    `This code expires in 10 minutes. For your security, please do not share this code with anyone.`,
    `If you did not request this account, you can safely ignore this email.`,
    ``,
    `${STUDIO_NAME}`,
    `Shala Pol, Kachhiyawad, Godhra - 389001, Gujarat`,
    `Call: 8511284869`,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify Your Email - ${escapeHtml(STUDIO_NAME)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FAF7F2;font-family:Arial,'Helvetica Neue',Helvetica,sans-serif;color:#241C1B;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FAF7F2;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;background-color:#FFFFFF;border:1px solid #E5D5C5;border-radius:14px;overflow:hidden;">
          <tr>
            <td align="center" style="background-color:#6E2937;padding:30px 24px 26px;border-bottom:3px solid #C7A76C;">
              <img
                src="https://panchibeautystudio.vercel.app/assets/aistudio/123_b55fc1ce.jpeg"
                alt="${escapeHtml(STUDIO_NAME)}"
                width="64"
                height="64"
                style="display:block;width:64px;height:64px;border-radius:50%;object-fit:cover;border:2px solid #C7A76C;background-color:#141414;margin:0 auto 14px;"
              />
              <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:600;color:#FFFFFF;letter-spacing:0.4px;">
                ${escapeHtml(STUDIO_NAME)}
              </h1>
              <p style="margin:6px 0 0;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#F3E5C8;">
                Hair &bull; Make-Up &bull; Nail Art &bull; Skin Studio
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 28px 26px;text-align:center;">
              <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#8C3949;">
                Email Verification
              </p>
              <h2 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:600;color:#241C1B;">
                Confirm Your Account
              </h2>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.65;color:#5F4F4D;">
                Hello <strong style="color:#241C1B;">${safeName}</strong>, welcome to <strong style="color:#241C1B;">${escapeHtml(STUDIO_NAME)}</strong>! Enter the 6-digit verification code below to verify your email address and activate your account.
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 24px;">
                <tr>
                  <td align="center" style="background-color:#F9F1F2;border:1.5px dashed #C7A76C;border-radius:10px;padding:22px 16px;">
                    <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#8C3949;">
                      Your Verification Code
                    </p>
                    <p style="margin:0;font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:700;letter-spacing:8px;color:#6E2937;line-height:1.2;">
                      ${safeCode}
                    </p>
                    <p style="margin:10px 0 0;font-size:11px;color:#7A6A67;">
                      Valid for 10 minutes
                    </p>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 18px;font-size:12px;line-height:1.6;color:#7A6A67;">
                For your security, please do not share this code with anyone.
                If you did not request this account, you can safely ignore this email.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px auto 0;">
                <tr>
                  <td align="center" style="background-color:#8C3949;border-radius:8px;">
                    <a
                      href="https://panchibeautystudio.vercel.app/login"
                      style="display:inline-block;padding:12px 26px;font-size:13px;font-weight:600;color:#FFFFFF;text-decoration:none;letter-spacing:0.3px;"
                    >
                      Visit ${escapeHtml(STUDIO_NAME)}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 28px;">
              <div style="height:1px;background-color:#EFE6E3;"></div>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px 26px;background-color:#FDFBF8;text-align:center;">
              <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#241C1B;">
                Shala Pol, Kachhiyawad, Godhra - 389001, Gujarat
              </p>
              <p style="margin:0 0 10px;font-size:11px;color:#7A6A67;line-height:1.6;">
                Open Daily &middot; 10:00 AM &ndash; 8:00 PM &nbsp;|&nbsp;
                Call: <a href="tel:+918511284869" style="color:#8C3949;text-decoration:none;">8511284869</a>
              </p>
              <p style="margin:0;font-size:11px;color:#8C7A77;">
                <a href="https://panchibeautystudio.vercel.app" style="color:#8C3949;text-decoration:none;">Website</a>
                &nbsp;&bull;&nbsp;
                <a href="https://www.instagram.com/yogu_makeup__artist" style="color:#8C3949;text-decoration:none;">@yogu_makeup__artist</a>
              </p>
              <p style="margin:12px 0 0;font-size:10px;color:#A59693;">
                &copy; 2026 ${escapeHtml(STUDIO_NAME)}. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return sendEmailMessage({
    to: targetEmail,
    subject,
    text,
    html,
  });
}
