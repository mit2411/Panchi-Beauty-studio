import nodemailer from 'nodemailer';

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
}

interface BookingEmailPayload {
  bookingId?: string;
  bookingCode?: string;
  customerName?: string;
  serviceName?: string;
  servicePrice?: number;
  bookingDate?: string;
  timeSlot?: string;
  phone?: string;
  notes?: string;
  recipientEmail?: string;
  stage?: 'received' | 'owner_confirmed';
}

const DEFAULT_SUPABASE_URL = 'https://bxqfftpjnbbqggqhvkku.supabase.co';
const STUDIO_NAME = 'Panchi Beauty Studio';
const STUDIO_ADDRESS =
  'Panchi Beauty Studio, 1 423 1, Shala Pol, Kachhiyawad, Godhra, Godhra-389001, Gujarat';
const STUDIO_PHONE = '+91 8511284869';
const STUDIO_EMAIL = 'panchibridalstudio@gmail.com';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getHeader(req: ApiRequest, name: string): string {
  const val = req.headers[name.toLowerCase()] ?? req.headers[name];
  if (Array.isArray(val)) return val[0] || '';
  return val || '';
}

async function verifySupabaseUser(
  accessToken: string
): Promise<{ id: string; email: string } | null> {
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL
  )
    .trim()
    .replace(/\/+$/, '');
  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!supabaseUrl || !anonKey || !accessToken) {
    return null;
  }

  try {
    const resp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { id?: string; email?: string };
    if (!data?.id || !data?.email) return null;
    return { id: data.id, email: data.email };
  } catch {
    return null;
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ sent: false, error: 'Method not allowed' });
  }

  const authHeader = getHeader(req, 'authorization');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ sent: false, error: 'Authentication required' });
  }

  const verifiedUser = await verifySupabaseUser(token);
  if (!verifiedUser) {
    return res.status(401).json({ sent: false, error: 'Invalid or expired session token' });
  }

  let body: BookingEmailPayload = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as BookingEmailPayload;
    } catch {
      return res.status(400).json({ sent: false, error: 'Invalid JSON body' });
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body as BookingEmailPayload;
  }

  const bookingCode = String(body.bookingCode || '').trim().slice(0, 32);
  const bookingId = String(body.bookingId || '').trim().slice(0, 80);
  const customerName = String(body.customerName || 'Guest').trim().slice(0, 120);
  const serviceName = String(body.serviceName || 'Salon Service').trim().slice(0, 200);
  const servicePrice = Number(body.servicePrice || 0);
  const bookingDate = String(body.bookingDate || '').trim().slice(0, 40);
  const timeSlot = String(body.timeSlot || '').trim().slice(0, 40);
  const phone = String(body.phone || '').trim().slice(0, 25);
  const notes = String(body.notes || '').trim().slice(0, 1500);
  const isOutstationBooking = notes.startsWith('[OUTSTATION MARRIAGE BOOKING]');

  const ownerEmail = (
    process.env.ADMIN_EMAIL ||
    process.env.VITE_ADMIN_EMAIL ||
    STUDIO_EMAIL
  )
    .trim()
    .toLowerCase();

  // Only allow the owner to specify a custom customer recipientEmail; customers only receive at their verified email
  const isOwnerCaller = verifiedUser.email.toLowerCase() === ownerEmail;
  const targetEmail =
    isOwnerCaller && body.recipientEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.recipientEmail.trim())
      ? body.recipientEmail.trim()
      : verifiedUser.email;

  if (!bookingCode || !serviceName || !bookingDate || !timeSlot) {
    return res.status(400).json({ sent: false, error: 'Missing required booking details' });
  }

  const isOwnerConfirmedEmail = body.stage === 'owner_confirmed';
  const formattedPrice = `₹${Math.max(0, servicePrice).toLocaleString('en-IN')} onwards`;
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
    `Booking ID: ${bookingCode}`,
    `Service: ${serviceName}`,
    `Starting Price: ${formattedPrice}`,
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
              <td style="padding:5px 0;color:#5F4F4D;">Booking ID</td>
              <td style="padding:5px 0;text-align:right;font-weight:700;color:#8C3949;font-family:monospace;font-size:15px;">${escapeHtml(bookingCode)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#5F4F4D;">Service</td>
              <td style="padding:5px 0;text-align:right;font-weight:600;">${escapeHtml(serviceName)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;color:#5F4F4D;">Estimated Price</td>
              <td style="padding:5px 0;text-align:right;font-weight:600;">${escapeHtml(formattedPrice)}</td>
            </tr>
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

  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const gmailUser = (process.env.GMAIL_USER || process.env.SMTP_USER || '').trim();
  const gmailAppPassword = (
    process.env.GMAIL_APP_PASSWORD ||
    process.env.SMTP_PASS ||
    ''
  ).trim();
  const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const smtpPort = Number(process.env.SMTP_PORT || 465);

  if (resendApiKey) {
    try {
      const fromAddress = (
        process.env.EMAIL_FROM || `${STUDIO_NAME} <onboarding@resend.dev>`
      ).trim();

      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [targetEmail],
          reply_to: STUDIO_EMAIL,
          subject,
          text: textBody,
          html: htmlBody,
        }),
      });

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        return res.status(200).json({
          sent: false,
          configured: true,
          error: `Resend rejected request (${resp.status}): ${errText.slice(0, 160)}`,
        });
      }

      return res.status(200).json({ sent: true, provider: 'resend', to: targetEmail });
    } catch (err) {
      return res.status(200).json({
        sent: false,
        configured: true,
        error: err instanceof Error ? err.message : 'Resend send failed',
      });
    }
  }

  if (gmailUser && gmailAppPassword) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: gmailUser,
          pass: gmailAppPassword,
        },
      });

      const fromHeader = (
        process.env.EMAIL_FROM || `${STUDIO_NAME} <${gmailUser}>`
      ).trim();

      await transporter.sendMail({
        from: fromHeader,
        to: targetEmail,
        bcc: targetEmail.toLowerCase() !== ownerEmail ? ownerEmail : undefined,
        replyTo: STUDIO_EMAIL,
        subject,
        text: textBody,
        html: htmlBody,
      });

      return res.status(200).json({ sent: true, provider: 'smtp', to: targetEmail });
    } catch (err) {
      return res.status(200).json({
        sent: false,
        configured: true,
        error: err instanceof Error ? err.message : 'SMTP send failed',
      });
    }
  }

  return res.status(200).json({
    sent: false,
    configured: false,
    message:
      'Email sender not configured yet. Add GMAIL_USER and GMAIL_APP_PASSWORD (or RESEND_API_KEY) in Vercel Environment Variables.',
  });
}
