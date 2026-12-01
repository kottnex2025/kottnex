import crypto from "crypto";
import { getRazorpayClient, getRazorpayKeyId, isRazorpayConfigured } from "../config/razorpay.js";
import { findUserById, readOrders, writeOrders } from "../src/lib/mongoStore.js";
import { notifyOrderPlaced } from "../src/lib/notifications.js";
import { restoreOrderStock } from "../src/lib/inventory.js";

function signaturesMatch(expectedSignature, receivedSignature) {
  const expected = Buffer.from(expectedSignature);
  const received = Buffer.from(receivedSignature || "");
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

async function markOrderPaid({ orderId, razorpayOrderId, razorpayPaymentId, amount, user }) {
  const orders = await readOrders();
  const index = orders.findIndex((order) => String(order.id) === String(orderId));
  if (index === -1) throw new Error("Order not found.");
  if (orders[index].razorpay_order_id !== razorpayOrderId) throw new Error("Payment order does not match this checkout.");
  if (orders[index].paymentStatus === "Success") return orders[index];
  if (orders[index].status !== "Pending Payment" || orders[index].paymentStatus !== "Pending") throw new Error("This order is not awaiting payment.");
  if (amount !== undefined && Number(amount) !== Math.round(Number(orders[index].total || 0) * 100)) throw new Error("Payment amount does not match this checkout.");

  const paidAt = new Date().toISOString();
  orders[index] = {
    ...orders[index],
    status: "Paid",
    paymentStatus: "Success",
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: razorpayPaymentId,
    paymentDate: paidAt,
    updatedAt: paidAt,
    timeline: [...(orders[index].timeline || []), { status: "Paid", note: "Razorpay payment verified", actor: "System", createdAt: paidAt }]
  };
  await writeOrders(orders);
  notifyOrderPlaced(orders[index], user).catch((error) => {
    console.error("Order notification dispatch failed:", error.message);
  });
  return orders[index];
}

export function getRazorpayConfig(_req, res) {
  if (!isRazorpayConfigured()) return res.status(503).json({ message: "Razorpay is not configured." });
  res.json({ keyId: getRazorpayKeyId() });
}

export async function createRazorpayOrder(req, res, next) {
  try {
    const amount = Math.round(Number(req.body.amount) * 100);
    if (!isRazorpayConfigured()) return res.status(503).json({ message: "Razorpay is not configured." });
    if (!Number.isInteger(amount) || amount < 100) return res.status(400).json({ message: "A valid payment amount is required." });

    const order = (await readOrders()).find((item) => String(item.id) === String(req.body.orderId) && String(item.userId) === String(req.user.id));
    if (!order) return res.status(404).json({ message: "Order not found." });
    if (order.paymentMethod !== "Razorpay" || order.status !== "Pending Payment" || order.paymentStatus !== "Pending") return res.status(400).json({ message: "This order cannot be paid using Razorpay." });
    if (amount !== Math.round(Number(order.total || 0) * 100)) return res.status(400).json({ message: "Payment amount does not match the order total." });

    const gatewayOrder = await getRazorpayClient().orders.create({
      amount,
      currency: "INR",
      receipt: `KNX_${Date.now()}`,
      notes: { kottnexOrderId: String(req.body.orderId || "") }
    });

    const orders = await readOrders();
    const orderIndex = orders.findIndex((item) => String(item.id) === String(order.id));
    orders[orderIndex] = {
      ...orders[orderIndex],
      razorpay_order_id: gatewayOrder.id,
      updatedAt: new Date().toISOString()
    };
    await writeOrders(orders);

    res.status(201).json({ order_id: gatewayOrder.id, amount: gatewayOrder.amount, currency: gatewayOrder.currency });
  } catch (error) {
    next(error);
  }
}

export async function verifyRazorpayPayment(req, res, next) {
  try {
    const { orderId, razorpay_order_id: razorpayOrderId, razorpay_payment_id: razorpayPaymentId, razorpay_signature: razorpaySignature } = req.body;
    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) return res.status(400).json({ message: "Incomplete payment verification details." });
    if (!isRazorpayConfigured()) return res.status(503).json({ message: "Razorpay is not configured." });

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest("hex");
    if (!signaturesMatch(expectedSignature, razorpaySignature)) return res.status(400).json({ success: false, message: "Payment signature verification failed." });

    const order = (await readOrders()).find((item) => String(item.id) === String(orderId) && String(item.userId) === String(req.user.id));
    if (!order) return res.status(404).json({ message: "Order not found." });
    const paidOrder = await markOrderPaid({ orderId, razorpayOrderId, razorpayPaymentId, user: req.user });
    res.json({ success: true, order: paidOrder });
  } catch (error) {
    next(error);
  }
}

export async function handleRazorpayWebhook(req, res) {
  try {
    if (!process.env.RAZORPAY_WEBHOOK_SECRET) return res.status(503).json({ message: "Razorpay webhook is not configured." });
    if (!Buffer.isBuffer(req.body)) return res.status(400).json({ message: "Invalid webhook payload." });
    const signature = req.headers["x-razorpay-signature"];
    const expectedSignature = crypto.createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET).update(req.body).digest("hex");
    if (!signaturesMatch(expectedSignature, signature)) return res.status(400).json({ message: "Invalid webhook signature." });

    const payload = JSON.parse(req.body.toString("utf8"));
    const payment = payload?.payload?.payment?.entity;
    const orderId = payment?.notes?.kottnexOrderId;
    if (!orderId || !payment?.order_id) return res.status(200).json({ received: true });

    if (payload.event === "payment.captured") {
      const user = await findUserById((await readOrders()).find((order) => String(order.id) === String(orderId))?.userId);
      await markOrderPaid({ orderId, razorpayOrderId: payment.order_id, razorpayPaymentId: payment.id, amount: payment.amount, user: user || {} });
    }

    if (payload.event === "payment.failed") {
      const orders = await readOrders();
      const index = orders.findIndex((order) => String(order.id) === String(orderId) && order.razorpay_order_id === payment.order_id && order.paymentStatus === "Pending");
      if (index !== -1) {
        const failedAt = new Date().toISOString();
        const stockRestored = await restoreOrderStock(orders[index]);
        orders[index] = {
          ...orders[index], status: "Payment Failed", paymentStatus: "Failed", fulfillmentStatus: "Payment Failed",
          stockRestoredAt: stockRestored ? failedAt : orders[index].stockRestoredAt,
          timeline: [...(orders[index].timeline || []), { status: "Payment Failed", note: "Razorpay reported a failed payment", actor: "Razorpay", createdAt: failedAt }], updatedAt: failedAt
        };
        await writeOrders(orders);
      }
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error("Razorpay webhook failed:", error.message);
    res.status(500).json({ message: "Webhook processing failed." });
  }
}
