import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import { clerkMiddleware } from "@clerk/express";
import { rateLimit } from "express-rate-limit";
import { readJsonFile, writeJsonFile } from "./lib/fileStore.js";
import { createInvoiceNumber, createNextOrderId, findUserById, readOrders, readSettings, readUsers, writeOrders, writeUsers } from "./lib/mongoStore.js";
import { signToken } from "./lib/auth.js";
import { requireAuth } from "./middleware/authMiddleware.js";
import { notifyOrderPlaced } from "./lib/notifications.js";
import { restoreOrderStock } from "./lib/inventory.js";
import Product from "../models/Product.js";
import connectDB, { isDBConnected } from "../config/db.js";
import adminRoutes from "../routes/adminRoutes.js";
import { defaultAdminSettings } from "../routes/adminRoutes.js";
import productRoutes from "../routes/productRoutes.js";
import reviewRoutes from "../routes/reviewRoutes.js";
import paymentRoutes from "../routes/paymentRoutes.js";
import { handleRazorpayWebhook } from "../controllers/paymentController.js";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const PORT = Number(process.env.PORT) || 5000;
const isProduction = process.env.NODE_ENV === "production";
const clerkSecretKey = process.env.CLERK_SECRET_KEY;
const clerkPublishableKey = process.env.CLERK_PUBLISHABLE_KEY || process.env.VITE_CLERK_PUBLISHABLE_KEY;
function requireProductionConfig() {
  if (!isProduction) return;
  // Payments are optional during initial website verification. The payment
  // routes safely return 503 until Razorpay credentials are configured.
  const required = ["CLIENT_URL", "MONGO_URI", "CLERK_SECRET_KEY", "CLERK_PUBLISHABLE_KEY", "CLERK_AUTHORIZED_PARTIES", "CLERK_ADMIN_USER_IDS"];
  const missing = required.filter((name) => !String(process.env[name] || "").trim());
  if (missing.length) throw new Error(`Missing required production environment variables: ${missing.join(", ")}`);
  let clientUrl;
  try { clientUrl = new URL(process.env.CLIENT_URL); } catch { throw new Error("CLIENT_URL must be a valid HTTPS URL in production."); }
  if (clientUrl.protocol !== "https:") throw new Error("CLIENT_URL must use HTTPS in production.");
  if (!process.env.CLERK_SECRET_KEY.startsWith("sk_live_") || !clerkPublishableKey.startsWith("pk_live_")) throw new Error("Live Clerk keys are required in production.");
}
requireProductionConfig();
// Production is hosted behind one managed reverse proxy (Render/Railway/etc.).
// Override this explicitly only if the infrastructure has a different proxy depth.
if (isProduction) app.set("trust proxy", Number(process.env.TRUST_PROXY || 1));
const allowedOrigins = [
  process.env.CLIENT_URL,
  ...(!isProduction ? [
    "http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174",
    "http://localhost:5175", "http://127.0.0.1:5175", "http://localhost:5176", "http://127.0.0.1:5176",
    "http://localhost:5177", "http://127.0.0.1:5177", "http://localhost:5178", "http://127.0.0.1:5178"
  ] : [])
].filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin || allowedOrigins.includes(origin)) {
    return true;
  }

  return !isProduction && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
}

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Not allowed by CORS"));
    },
    credentials: true
  })
);
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (isProduction) res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});

// A local Vite session can fire several parallel requests on every hot reload.
// Keep abuse protection in production, but never block development work because
// all local traffic shares one loopback IP address.
const skipRateLimitInDevelopment = () => !isProduction;
const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 200, skip: skipRateLimitInDevelopment, standardHeaders: "draft-7", legacyHeaders: false, message: { message: "Too many requests. Please try again later." } });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, skip: skipRateLimitInDevelopment, standardHeaders: "draft-7", legacyHeaders: false, message: { message: "Too many sign-in attempts. Please try again later." } });
const checkoutLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, skip: skipRateLimitInDevelopment, standardHeaders: "draft-7", legacyHeaders: false, message: { message: "Too many checkout attempts. Please try again later." } });

app.post("/api/payment/webhook", express.raw({ type: "application/json", limit: "256kb" }), handleRazorpayWebhook);
app.use(express.json({ limit: "1mb" }));
app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter);
app.use("/api/orders", checkoutLimiter);
app.use("/api/payment", checkoutLimiter);
if (clerkSecretKey) {
  const clerkRequestMiddleware = clerkMiddleware({
    secretKey: clerkSecretKey,
    publishableKey: clerkPublishableKey
  });

  app.use((req, res, next) => {
    Promise.resolve(clerkRequestMiddleware(req, res, next)).catch(next);
  });
} else {
  console.warn("Clerk middleware skipped: CLERK_SECRET_KEY is not set.");
}

app.use((error, _req, res, next) => {
  const isClerkAuthError =
    error?.status === 401 ||
    error?.clerkError ||
    error?.errors?.some?.((item) => item?.code || item?.reason) ||
    String(error?.stack || "").includes("@clerk");

  if (isClerkAuthError) {
    console.warn("Clerk middleware auth warning:", error?.message || error);
    return next();
  }

  return next(error);
});

app.use("/api/products", productRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/payment", paymentRoutes);

app.get("/api/settings", async (_req, res) => {
  res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  res.json(await readSettings(defaultAdminSettings()));
});

app.get("/api/health", (_req, res) => {
  res.status(isDBConnected() ? 200 : 503).json({ status: isDBConnected() ? "ok" : "unavailable" });
});

function sanitizeUser(user) {
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

async function getUsers() {
  return readUsers();
}

async function saveUsers(users) {
  await writeUsers(users);
}

async function getOrders() {
  return readOrders();
}

async function saveOrders(orders) {
  await writeOrders(orders);
}

function getItemSize(item) {
  return item.selectedSize || item.size;
}

function getItemVariantId(item) {
  return item.variantId || item.selectedColor || item.color;
}

function normalizeOrderQuantity(quantity) {
  const normalizedQuantity = Number(quantity);
  if (!Number.isInteger(normalizedQuantity) || normalizedQuantity < 1 || normalizedQuantity > 10) {
    throw new Error("Invalid item quantity.");
  }

  return normalizedQuantity;
}

function normalizeOrderProductId(item) {
  const productId = String(item?.productId || "").trim();
  if (!mongoose.isValidObjectId(productId)) {
    throw new Error("Invalid product selected.");
  }

  return productId;
}

function isSaleActive(sale = {}) {
  const now = new Date();
  const startsAt = sale.startDate ? new Date(sale.startDate) : null;
  const endsAt = sale.endDate ? new Date(sale.endDate) : null;

  return Number(sale.salePrice || 0) > 0 && (!startsAt || startsAt <= now) && (!endsAt || endsAt >= now);
}

function getVerifiedUnitPrice(product, variant = {}) {
  if (isSaleActive(product.sale)) {
    return Number(product.sale.salePrice || 0);
  }

  if (Number(variant.salePrice || 0) > 0) {
    return Number(variant.salePrice);
  }

  return Number(variant.price ?? product.price ?? 0);
}

function assertOrderableProduct(product) {
  if (!product) {
    throw new Error("Product not found.");
  }

  const status = product.status || (product.isActive === false ? "Draft" : "Published");
  const visibility = product.visibility || "Visible";

  if (status !== "Published" || visibility !== "Visible") {
    throw new Error(`${product.title || product.name || "Product"} is not available for purchase.`);
  }
}

function normalizeShippingAddress(shippingAddress = {}) {
  const addressLine = String(shippingAddress.addressLine || shippingAddress.address || "").trim();
  const postalCode = String(shippingAddress.postalCode || shippingAddress.pinCode || "").trim();

  return {
    fullName: String(shippingAddress.fullName || "").trim(),
    addressLine,
    address: addressLine,
    city: String(shippingAddress.city || "").trim(),
    state: String(shippingAddress.state || "").trim(),
    postalCode,
    pinCode: postalCode,
    phone: String(shippingAddress.phone || "").trim()
  };
}

function getUserAddresses(user = {}) {
  return Array.isArray(user.addresses) ? user.addresses : [];
}

async function updateAccountUser(userId, update) {
  const users = await readUsers();
  const userIndex = users.findIndex((user) => String(user.id) === String(userId));
  if (userIndex === -1) return null;

  users[userIndex] = { ...users[userIndex], ...update, updatedAt: new Date().toISOString() };
  await writeUsers(users);
  return users[userIndex];
}

function calculateCouponDiscount(settings, subtotal, couponCode) {
  const code = String(couponCode || "").trim().toLowerCase();
  if (!code) return { coupon: null, discount: 0 };

  const coupon = (settings.coupons || []).find(
    (item) => String(item.code || "").toLowerCase() === code && item.isActive !== false
  );
  if (!coupon || subtotal < Number(coupon.minimumOrder || 0)) {
    return { coupon: null, discount: 0 };
  }

  const discount = coupon.type === "Flat"
    ? Math.min(subtotal, Number(coupon.value || 0))
    : Math.round((subtotal * Number(coupon.value || 0)) / 100);

  return { coupon, discount };
}

function normalizePaymentMethod(paymentMethod) {
  const allowedPaymentMethods = ["Cash on delivery", "Razorpay"];
  return allowedPaymentMethods.includes(paymentMethod) ? paymentMethod : "Cash on delivery";
}

function buildOrderAlerts(order) {
  const customerMessage = `KOTTNEX order ${order.id} confirmed. Total: Rs. ${order.total}. Status: ${order.status}.`;
  const adminMessage = `New KOTTNEX order ${order.id}: Rs. ${order.total}, ${order.items.length} item(s), ${order.shippingAddress.fullName}.`;

  return {
    customer: {
      emailSubject: `KOTTNEX order ${order.id} confirmed`,
      message: customerMessage,
      whatsappText: customerMessage
    },
    admin: {
      message: adminMessage,
      whatsappText: adminMessage
    }
  };
}

function recalculateProductSummary(product) {
  const variants = product.variants || [];
  const firstVariant = variants[0] || {};
  const stock = variants.reduce(
    (total, variant) => total + (variant.sizes || []).reduce((sum, sizeItem) => sum + Number(sizeItem.stock || 0), 0),
    0
  );

  product.images = firstVariant.images || product.images || [];
  product.price = Number(firstVariant.price ?? product.price ?? 0);
  product.originalPrice = Number(firstVariant.originalPrice ?? product.originalPrice ?? 0);
  product.stock = stock;
  product.sizes = [...new Set(variants.flatMap((variant) => (variant.sizes || []).map((sizeItem) => sizeItem.size)))];
  product.colors = variants.map((variant) => variant.color);
}

async function verifyMongoOrderItems(items) {
  const verifiedItems = [];
  const reservations = [];

  try {
  for (const item of items) {
    const productId = normalizeOrderProductId(item);
    const variantId = getItemVariantId(item);
    const selectedSize = getItemSize(item);
    const quantity = normalizeOrderQuantity(item.quantity);
    const product = await Product.findById(productId);

    if (!product) {
      throw new Error(`Product not found for ${item.name || productId}.`);
    }

    assertOrderableProduct(product);

    const variant = product.variants.id(variantId) || product.variants.find((entry) => entry.sku === variantId || entry.color === item.selectedColor);
    if (!variant) {
      throw new Error(`Variant not found for ${product.title}.`);
    }

    if (variant.isActive === false) {
      throw new Error(`${product.title} ${variant.color} is not available for purchase.`);
    }

    const sizeItem = variant.sizes.find((entry) => entry.size === selectedSize);
    if (!sizeItem) {
      throw new Error(`${selectedSize} is not available for ${product.title} ${variant.color}.`);
    }

    if (Number(sizeItem.stock || 0) < quantity) {
      throw new Error(`Only ${sizeItem.stock} left for ${product.title} ${variant.color} / ${selectedSize}.`);
    }

    const updated = await Product.updateOne(
      {
        _id: product._id,
        variants: {
          $elemMatch: {
            _id: variant._id,
            isActive: { $ne: false },
            sizes: { $elemMatch: { size: selectedSize, stock: { $gte: quantity } } }
          }
        }
      },
      {
        $inc: {
          stock: -quantity,
          "variants.$[variant].sizes.$[size].stock": -quantity
        }
      },
      {
        arrayFilters: [
          { "variant._id": variant._id },
          { "size.size": selectedSize, "size.stock": { $gte: quantity } }
        ]
      }
    );
    if (updated.modifiedCount !== 1) {
      throw new Error(`Only ${sizeItem.stock} left for ${product.title} ${variant.color} / ${selectedSize}.`);
    }
    reservations.push({ productId: product._id, variantId: variant._id, selectedSize, quantity });

    const unitPrice = getVerifiedUnitPrice(product, variant);
    verifiedItems.push({
      id: product._id.toString(),
      productId: product._id.toString(),
      variantId: variant._id?.toString?.() || variant.id || variant.color,
      // The invoice SKU belongs to the purchased size, not the colour variant.
      sku: sizeItem.sku || variant.sku || "",
      hsnCode: product.hsnCode || "",
      name: product.title,
      image: variant.images?.[0] || product.thumbnail || product.images?.[0] || "",
      selectedColor: variant.color || "",
      selectedSize,
      size: selectedSize,
      quantity,
      unitPrice,
      price: unitPrice,
      lineTotal: unitPrice * quantity
    });
  }
  return verifiedItems;
  } catch (error) {
    // Release every prior reservation if a later cart line cannot be reserved.
    await Promise.all(reservations.map((reservation) => Product.updateOne(
      { _id: reservation.productId },
      {
        $inc: {
          stock: reservation.quantity,
          "variants.$[variant].sizes.$[size].stock": reservation.quantity
        }
      },
      {
        arrayFilters: [
          { "variant._id": reservation.variantId },
          { "size.size": reservation.selectedSize }
        ]
      }
    )));
    throw error;
  }
}

async function verifyJsonOrderItems(items) {
  const storedProducts = await readJsonFile("products.json", []);
  const verifiedItems = [];

  for (const item of items) {
    const productId = String(item.productId || "").trim();
    const variantId = getItemVariantId(item);
    const selectedSize = getItemSize(item);
    const quantity = normalizeOrderQuantity(item.quantity);
    const product = storedProducts.find((entry) => entry.id === productId || entry._id === productId || entry.slug === productId);

    assertOrderableProduct(product);

    if (product.variants?.length) {
      const variant = product.variants.find((entry) => String(entry._id || entry.id || entry.sku || entry.color) === String(variantId) || entry.color === item.selectedColor);
      if (!variant) {
        throw new Error(`Variant not found for ${product.title || product.name}.`);
      }

      if (variant.isActive === false) {
        throw new Error(`${product.title || product.name} ${variant.color} is not available for purchase.`);
      }

      const sizeItem = variant.sizes?.find((entry) => entry.size === selectedSize);
      if (!sizeItem) {
        throw new Error(`${selectedSize} is not available for ${product.title || product.name} ${variant.color}.`);
      }

      if (Number(sizeItem.stock || 0) < quantity) {
        throw new Error(`Only ${sizeItem.stock} left for ${product.title || product.name} ${variant.color} / ${selectedSize}.`);
      }

      sizeItem.stock = Number(sizeItem.stock || 0) - quantity;
      recalculateProductSummary(product);
      const unitPrice = getVerifiedUnitPrice(product, variant);
      verifiedItems.push({
        id: product.id || product._id || product.slug,
        productId: product.id || product._id || product.slug,
        variantId: variant._id || variant.id || variant.color,
        // Retain the legacy variant SKU only as a fallback for older products.
        sku: sizeItem.sku || variant.sku || "",
        hsnCode: product.hsnCode || "",
        name: product.title || product.name,
        image: variant.images?.[0] || product.thumbnail || product.image || product.images?.[0] || "",
        selectedColor: variant.color || "",
        selectedSize,
        size: selectedSize,
        quantity,
        unitPrice,
        price: unitPrice,
        lineTotal: unitPrice * quantity
      });
      continue;
    }

    if (Number(product.stock || 0) < quantity) {
      throw new Error(`Only ${product.stock || 0} left for ${product.title || product.name}.`);
    }

    product.stock = Number(product.stock || 0) - quantity;
    const unitPrice = getVerifiedUnitPrice(product, {});
    verifiedItems.push({
      id: product.id || product._id || product.slug,
      productId: product.id || product._id || product.slug,
      variantId: "",
      hsnCode: product.hsnCode || "",
      name: product.title || product.name,
      image: product.thumbnail || product.image || product.images?.[0] || "",
      selectedColor: item.selectedColor || item.color || "",
      selectedSize,
      size: selectedSize,
      quantity,
      unitPrice,
      price: unitPrice,
      lineTotal: unitPrice * quantity
    });
  }

  await writeJsonFile("products.json", storedProducts);
  return verifiedItems;
}

async function verifyOrderItems(items) {
  return isDBConnected() ? verifyMongoOrderItems(items) : verifyJsonOrderItems(items);
}

function sanitizeOrderItems(items) {
  return items.map((item) => ({
    productId: item.productId,
    variantId: item.variantId,
    selectedColor: item.selectedColor,
    color: item.color,
    selectedSize: item.selectedSize,
    size: item.size,
    quantity: item.quantity
  }));
}

function calculateInclusiveGst(items, discount, deliveryState) {
  const subtotal = items.reduce((sum, item) => sum + Number(item.lineTotal || 0), 0);
  const isWestBengalSupply = String(deliveryState || "").trim().toLowerCase() === "west bengal";
  let allocatedDiscount = 0;
  let tax = 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  const taxedItems = items.map((item, index) => {
    const lineTotal = Number(item.lineTotal || 0);
    const lineDiscount = index === items.length - 1
      ? Math.max(0, Number(discount || 0) - allocatedDiscount)
      : Math.round((Number(discount || 0) * lineTotal / Math.max(subtotal, 1)) * 100) / 100;
    allocatedDiscount += lineDiscount;
    const taxableValue = Math.max(0, lineTotal - lineDiscount);
    const unitTransactionValue = taxableValue / Math.max(Number(item.quantity || 1), 1);
    const gstRate = unitTransactionValue <= 1000 ? 5 : 12;
    const lineTax = Math.round((taxableValue * gstRate / (100 + gstRate)) * 100) / 100;
    tax += lineTax;
    if (isWestBengalSupply) {
      cgstAmount += lineTax / 2;
      sgstAmount += lineTax / 2;
    } else {
      igstAmount += lineTax;
    }
    return { ...item, lineDiscount, taxableValue, gstRate, taxAmount: lineTax };
  });

  return {
    items: taxedItems,
    tax: Math.round(tax * 100) / 100,
    cgstRate: isWestBengalSupply ? 2.5 : 0,
    sgstRate: isWestBengalSupply ? 2.5 : 0,
    igstRate: isWestBengalSupply ? 0 : 5,
    cgstAmount: Math.round(cgstAmount * 100) / 100,
    sgstAmount: Math.round(sgstAmount * 100) / 100,
    igstAmount: Math.round(igstAmount * 100) / 100,
    taxIncluded: true
  };
}

app.get("/", (_req, res) => {
  res.json({
    name: "KOTTNEX API",
    status: "ok",
    routes: ["/api/products", "/api/auth/register", "/api/auth/login", "/api/orders"]
  });
});

app.post("/api/auth/register", async (req, res) => {
  if (isProduction) return res.status(404).json({ message: "This endpoint is not available." });
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: "Name, email and password are required." });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters long." });
  }

  const users = await getUsers();
  const normalizedEmail = String(email).trim().toLowerCase();
  const existingUser = users.find((user) => user.email === normalizedEmail);

  if (existingUser) {
    return res.status(409).json({ message: "Account already exists for this email." });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = {
    id: randomUUID(),
    name: String(name).trim(),
    email: normalizedEmail,
    role: "customer",
    passwordHash,
    createdAt: new Date().toISOString()
  };

  users.push(user);
  await saveUsers(users);

  const safeUser = sanitizeUser(user);
  const token = signToken({
    id: safeUser.id,
    name: safeUser.name,
    email: safeUser.email,
    role: safeUser.role
  });

  return res.status(201).json({ token, user: safeUser });
});

app.post("/api/auth/login", async (req, res) => {
  if (isProduction) return res.status(404).json({ message: "This endpoint is not available." });
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required." });
  }

  const users = await getUsers();
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = users.find((entry) => entry.email === normalizedEmail);

  if (!user) {
    return res.status(401).json({ message: "Invalid credentials." });
  }

  const isValidPassword = await bcrypt.compare(password, user.passwordHash);

  if (!isValidPassword) {
    return res.status(401).json({ message: "Invalid credentials." });
  }

  const safeUser = sanitizeUser(user);
  const token = signToken({
    id: safeUser.id,
    name: safeUser.name,
    email: safeUser.email,
    role: safeUser.role
  });

  return res.json({ token, user: safeUser });
});

app.get("/api/auth/me", requireAuth, async (req, res) => {
  const users = await getUsers();
  const user = users.find((entry) => entry.id === req.user.id);

  if (!user) {
    return res.json({ user: sanitizeUser(req.user) });
  }

  return res.json({ user: sanitizeUser(user) });
});

app.get("/api/account/addresses", requireAuth, async (req, res) => {
  const user = await findUserById(req.user.id);
  res.json(getUserAddresses(user));
});

app.post("/api/account/addresses", requireAuth, async (req, res) => {
  const address = normalizeShippingAddress(req.body);
  if (!address.fullName || !address.addressLine || !address.city || !address.state || !address.postalCode || !address.phone) {
    return res.status(400).json({ message: "Complete address is required." });
  }

  const savedAddress = { ...address, id: randomUUID(), createdAt: new Date().toISOString() };
  const currentUser = await findUserById(req.user.id);
  const updatedUser = await updateAccountUser(req.user.id, { addresses: [...getUserAddresses(currentUser), savedAddress] });
  if (!updatedUser) return res.status(404).json({ message: "User not found." });
  res.status(201).json(savedAddress);
});

app.delete("/api/account/addresses/:addressId", requireAuth, async (req, res) => {
  const user = await findUserById(req.user.id);
  const addresses = getUserAddresses(user);
  const nextAddresses = addresses.filter((address) => String(address.id) !== String(req.params.addressId));
  if (nextAddresses.length === addresses.length) return res.status(404).json({ message: "Address not found." });
  await updateAccountUser(req.user.id, { addresses: nextAddresses });
  res.status(204).end();
});

app.patch("/api/account/profile", requireAuth, async (req, res) => {
  const name = String(req.body.name || "").trim();
  const phone = String(req.body.phone || "").trim();
  if (!name) return res.status(400).json({ message: "Name is required." });
  const user = await updateAccountUser(req.user.id, { name, phone });
  if (!user) return res.status(404).json({ message: "User not found." });
  res.json(sanitizeUser(user));
});

app.get("/api/account/returns", requireAuth, async (req, res) => {
  const user = await findUserById(req.user.id);
  res.json(Array.isArray(user?.returns) ? user.returns : []);
});

app.post("/api/account/returns", requireAuth, async (req, res) => {
  const orderId = String(req.body.orderId || "").trim();
  const reason = String(req.body.reason || "").trim();
  if (!orderId || !reason) return res.status(400).json({ message: "Order and reason are required." });
  const order = (await getOrders()).find((item) => String(item.id) === orderId && String(item.userId) === String(req.user.id));
  if (!order) return res.status(404).json({ message: "Order not found." });
  if (order.status !== "Delivered") return res.status(400).json({ message: "Returns can be requested after delivery only." });
  const user = await findUserById(req.user.id);
  const request = { id: randomUUID(), orderId, reason, status: "Requested", createdAt: new Date().toISOString() };
  await updateAccountUser(req.user.id, { returns: [...(user?.returns || []), request] });
  const orders = await getOrders();
  const orderIndex = orders.findIndex((item) => String(item.id) === orderId && String(item.userId) === String(req.user.id));
  orders[orderIndex] = {
    ...orders[orderIndex],
    returnStatus: "Requested",
    timeline: [...(orders[orderIndex].timeline || []), { status: "Return Requested", note: reason, actor: "Customer", createdAt: request.createdAt }],
    updatedAt: request.createdAt
  };
  await saveOrders(orders);
  res.status(201).json(request);
});

app.post("/api/coupons/apply", requireAuth, async (req, res) => {
  const subtotal = Number(req.body.subtotal || 0);
  const settings = await readSettings(defaultAdminSettings());
  const { coupon, discount } = calculateCouponDiscount(settings, subtotal, req.body.couponCode);

  if (!coupon || discount <= 0) {
    return res.status(400).json({ message: "Invalid coupon or minimum order not met." });
  }

  res.json({ code: coupon.code, discount, total: Math.max(0, subtotal - discount) });
});

app.get("/api/orders/my", requireAuth, async (req, res) => {
  const orders = await getOrders();
  const userOrders = orders
    .filter((order) => order.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json(userOrders);
});

app.post("/api/orders/:id/cancel", requireAuth, async (req, res) => {
  const orders = await getOrders();
  const orderIndex = orders.findIndex((order) => String(order.id) === String(req.params.id) && String(order.userId) === String(req.user.id));
  if (orderIndex === -1) return res.status(404).json({ message: "Order not found." });

  const order = orders[orderIndex];
  if (order.paymentStatus === "Success") {
    return res.status(400).json({ message: "Paid orders cannot be cancelled online. Please contact support for assistance." });
  }
  if (["Delivered", "Cancelled", "Returned", "Refunded", "Payment Failed"].includes(order.status)) {
    return res.status(400).json({ message: "This order can no longer be cancelled." });
  }
  if (!["Pending Payment", "Pending", "Confirmed", "Processing"].includes(order.status)) {
    return res.status(400).json({ message: "This order can no longer be cancelled online." });
  }

  const createdAt = new Date().toISOString();
  const isPaymentFailure = order.paymentMethod === "Razorpay" && req.body?.paymentFailure === true;
  const stockRestored = await restoreOrderStock(order);
  orders[orderIndex] = {
    ...order,
    status: isPaymentFailure ? "Payment Failed" : "Cancelled",
    paymentStatus: isPaymentFailure ? "Failed" : order.paymentStatus,
    fulfillmentStatus: isPaymentFailure ? "Payment Failed" : "Cancelled",
    stockRestoredAt: stockRestored ? createdAt : order.stockRestoredAt,
    timeline: [...(Array.isArray(order.timeline) ? order.timeline : []), { status: isPaymentFailure ? "Payment Failed" : "Cancelled", note: isPaymentFailure ? "Razorpay payment was cancelled or failed" : "Cancelled by customer", actor: isPaymentFailure ? "System" : "Customer", createdAt }],
    updatedAt: createdAt
  };
  await saveOrders(orders);
  res.json(orders[orderIndex]);
});

app.post("/api/orders", requireAuth, async (req, res) => {
  const { items, shippingAddress, paymentMethod, couponCode, legalConsent, marketingConsent } = req.body;
  const normalizedAddress = normalizeShippingAddress(shippingAddress);

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "At least one cart item is required." });
  }

  if (!normalizedAddress.fullName || !normalizedAddress.addressLine || !normalizedAddress.city || !normalizedAddress.state || !normalizedAddress.postalCode || !normalizedAddress.phone) {
    return res.status(400).json({ message: "Complete shipping details are required." });
  }
  if (!legalConsent?.accepted || !legalConsent?.acceptedAt || !legalConsent?.policyVersion) {
    return res.status(400).json({ message: "Acceptance of the required policies is required." });
  }

  let verifiedItems = [];
  try {
    verifiedItems = await verifyOrderItems(sanitizeOrderItems(items));
  } catch (error) {
    return res.status(409).json({ message: error.message || "Selected stock is no longer available." });
  }

  const subtotal = verifiedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const settings = await readSettings(defaultAdminSettings());
  const { coupon, discount } = calculateCouponDiscount(settings, subtotal, couponCode);
  const gst = calculateInclusiveGst(verifiedItems, discount, normalizedAddress.state);
  const total = Math.max(0, subtotal - discount);
  const orders = await getOrders();
  const orderId = await createNextOrderId();
  const order = {
    id: orderId,
    invoiceNumber: createInvoiceNumber(orderId),
    userId: req.user.id,
    items: gst.items,
    shippingAddress: normalizedAddress,
    paymentMethod: normalizePaymentMethod(paymentMethod),
    couponCode: coupon && discount > 0 ? coupon.code : "",
    discount,
    couponDiscount: discount,
    legalConsent: { accepted: true, acceptedAt: String(legalConsent.acceptedAt), policyVersion: String(legalConsent.policyVersion) },
    marketingConsent: { optedIn: Boolean(marketingConsent?.optedIn), updatedAt: String(marketingConsent?.updatedAt || new Date().toISOString()) },
    subtotal,
    tax: gst.tax,
    cgstRate: gst.cgstRate,
    sgstRate: gst.sgstRate,
    igstRate: gst.igstRate,
    cgstAmount: gst.cgstAmount,
    sgstAmount: gst.sgstAmount,
    igstAmount: gst.igstAmount,
    taxIncluded: gst.taxIncluded,
    total,
    status: paymentMethod === "Razorpay" ? "Pending Payment" : "Processing",
    paymentStatus: paymentMethod === "Razorpay" ? "Pending" : "Pending",
    timeline: [{ status: paymentMethod === "Razorpay" ? "Pending Payment" : "Processing", note: "Order received", actor: "System", createdAt: new Date().toISOString() }],
    createdAt: new Date().toISOString()
  };

  order.alerts = buildOrderAlerts(order);

  orders.push(order);
  try {
    await saveOrders(orders);
  } catch (error) {
    // Inventory was reserved before persistence; never leave it reserved if the order write fails.
    await restoreOrderStock(order).catch((restoreError) => {
      console.error("Unable to release stock after failed order persistence:", restoreError.message);
    });
    throw error;
  }
  if (order.paymentMethod === "Cash on delivery") {
    notifyOrderPlaced(order, req.user).catch((error) => {
      console.error("Order notification dispatch failed:", error.message);
    });
  }

  return res.status(201).json(order);
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: "Something went wrong on the server." });
});

try {
  await connectDB();

  const server = app.listen(PORT, () => {
    console.log(`KOTTNEX API running on http://localhost:${PORT}`);
  });

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      console.error(`Port ${PORT} is already in use. Stop the existing server or set a different PORT in server/.env.`);
      process.exit(1);
    }

    console.error(error);
    process.exit(1);
  });
} catch (error) {
  console.error("Server startup failed:", error?.message || error);
  process.exit(1);
}


