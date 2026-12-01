import Razorpay from "razorpay";

export function isRazorpayConfigured() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || "");
  const hasCredentials = Boolean(keyId && process.env.RAZORPAY_KEY_SECRET);

  // Keep a public deployment from exposing Razorpay's test checkout. Test
  // keys remain usable locally, while production waits for approved live keys.
  return hasCredentials && (process.env.NODE_ENV !== "production" || keyId.startsWith("rzp_live_"));
}

export function getRazorpayKeyId() {
  return process.env.RAZORPAY_KEY_ID || "";
}

export function getRazorpayClient() {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
}
