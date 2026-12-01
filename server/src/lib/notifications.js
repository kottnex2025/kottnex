function getAdminEmails() {
  return String(process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);
}

function getAdminPhones() {
  return String(process.env.ADMIN_PHONES || "")
    .split(",")
    .map((phone) => phone.trim())
    .filter(Boolean);
}

function isBrevoReady() {
  return Boolean(process.env.BREVO_API_KEY && process.env.NOTIFICATION_FROM_EMAIL);
}

function isTwilioReady() {
  return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);
}

async function sendBrevoEmail({ to, subject, htmlContent }) {
  if (!isBrevoReady() || to.length === 0) {
    return { skipped: true, channel: "email" };
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "content-type": "application/json",
      accept: "application/json"
    },
    body: JSON.stringify({
      sender: {
        name: process.env.NOTIFICATION_FROM_NAME || "KOTTNEX",
        email: process.env.NOTIFICATION_FROM_EMAIL
      },
      to: to.map((email) => ({ email })),
      subject,
      htmlContent
    })
  });

  if (!response.ok) {
    throw new Error(`Brevo email failed with ${response.status}`);
  }

  return { sent: true, channel: "email" };
}

async function sendTwilioMessage({ to, from, body }) {
  if (!isTwilioReady() || !from || to.length === 0) {
    return { skipped: true, channel: "twilio" };
  }

  const auth = Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");

  await Promise.all(to.map(async (phone) => {
    const params = new URLSearchParams({ From: from, To: phone, Body: body });
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`, {
      method: "POST",
      headers: {
        authorization: `Basic ${auth}`,
        "content-type": "application/x-www-form-urlencoded"
      },
      body: params
    });

    if (!response.ok) {
      throw new Error(`Twilio message failed with ${response.status}`);
    }
  }));

  return { sent: true, channel: "twilio" };
}

function asWhatsappNumber(phone) {
  return String(phone || "").startsWith("whatsapp:") ? phone : `whatsapp:${phone}`;
}

function orderHtml(order) {
  const address = [
    order.shippingAddress.address,
    order.shippingAddress.city,
    order.shippingAddress.state,
    order.shippingAddress.pinCode
  ].filter(Boolean).join(", ");

  return `
    <h2>Order ${order.id} confirmed</h2>
    <p>Total: Rs. ${order.total}</p>
    <p>Status: ${order.status}</p>
    <p>Customer: ${order.shippingAddress.fullName}</p>
    <p>Phone: ${order.shippingAddress.phone}</p>
    <p>Address: ${address}</p>
  `;
}

export async function notifyOrderPlaced(order, user = {}) {
  const customerEmail = user.email ? [user.email] : [];
  const adminEmails = getAdminEmails();
  const adminPhones = getAdminPhones();
  const customerPhone = order.shippingAddress.phone ? [order.shippingAddress.phone] : [];
  const message = `KOTTNEX order ${order.id} confirmed. Total: Rs. ${order.total}. Status: ${order.status}.`;

  const jobs = [
    sendBrevoEmail({
      to: customerEmail,
      subject: `KOTTNEX order ${order.id} confirmed`,
      htmlContent: orderHtml(order)
    }),
    sendBrevoEmail({
      to: adminEmails,
      subject: `New KOTTNEX order ${order.id}`,
      htmlContent: orderHtml(order)
    }),
    sendTwilioMessage({
      to: customerPhone,
      from: process.env.TWILIO_SMS_FROM,
      body: message
    }),
    sendTwilioMessage({
      to: adminPhones.map(asWhatsappNumber),
      from: process.env.TWILIO_WHATSAPP_FROM,
      body: message
    }),
    sendTwilioMessage({
      to: customerPhone.map(asWhatsappNumber),
      from: process.env.TWILIO_WHATSAPP_FROM,
      body: message
    })
  ];

  const results = await Promise.allSettled(jobs);
  results.forEach((result) => {
    if (result.status === "rejected") {
      console.error("Order notification failed:", result.reason.message);
    }
  });
}
