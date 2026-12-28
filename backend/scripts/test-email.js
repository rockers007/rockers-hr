// Tests the SMTP settings in backend/.env.
//   node scripts/test-email.js                  check connection and login only
//   node scripts/test-email.js you@example.com  also send a test message
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const nodemailer = require('nodemailer');

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;

async function main() {
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    throw new Error('SMTP_HOST, SMTP_USER and SMTP_PASS must be set in backend/.env');
  }
  const port = parseInt(SMTP_PORT || '587', 10);
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
  });

  await transporter.verify();
  console.log(`OK: connected and logged in to ${SMTP_HOST}:${port}`);

  const to = process.argv[2];
  if (!to) return;
  const info = await transporter.sendMail({
    from: SMTP_FROM || SMTP_USER,
    to,
    subject: 'Rockers HR test email',
    text: 'If you can read this, outgoing email works.',
  });
  console.log(`Accepted: ${info.accepted.join(', ') || 'none'}`);
  console.log(`Rejected: ${info.rejected.join(', ') || 'none'}`);
}

main().catch((err) => {
  console.error(`FAILED: ${err.code || ''} ${err.message}`);
  process.exitCode = 1;
});
