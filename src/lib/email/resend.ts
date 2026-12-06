import { Resend } from 'resend';

function getResend() {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('RESEND_API_KEY is not configured.');
  return new Resend(key);
}

export async function sendBirthdayEmail(input: {
  to: string;
  subject: string;
  html: string;
  from: string;
  idempotencyKey: string;
}) {
  const resend = getResend();
  const response = await resend.emails.send(
    {
      from: input.from,
      to: input.to,
      subject: input.subject,
      html: input.html,
    },
    { idempotencyKey: input.idempotencyKey },
  );

  if (response.error) {
    throw new Error(response.error.message || 'Resend send failed');
  }
  return { id: response.data?.id ?? null };
}

export async function sendTestEmail(input: { to: string; subject: string; html: string; from: string }) {
  const resend = getResend();
  const response = await resend.emails.send({
    from: input.from,
    to: input.to,
    subject: input.subject,
    html: input.html,
  });
  if (response.error) throw new Error(response.error.message || 'Resend send failed');
  return { id: response.data?.id ?? null };
}
