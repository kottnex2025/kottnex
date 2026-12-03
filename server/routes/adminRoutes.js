import express from "express";
import multer from "multer";
import dotenv from "dotenv";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { v2 as cloudinary } from "cloudinary";
import Product from "../models/Product.js";
import { isDBConnected } from "../config/db.js";
import { readJsonFile, writeJsonFile } from "../src/lib/fileStore.js";
import { readOrders, readSettings, readUsers, writeOrders, writeSettings } from "../src/lib/mongoStore.js";
import { deleteCloudinaryImages, publicIdFromCloudinaryUrl } from "../src/lib/cloudinaryAssets.js";
import { requireAdmin, requireAuth } from "../src/middleware/authMiddleware.js";
import { createSlug } from "../utils/slug.js";

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const orderStatuses = ["Pending", "Confirmed", "Processing", "Packed", "Shipped", "Out For Delivery", "Delivered", "Cancelled", "Returned", "Refunded"];
const notificationStatuses = new Set(["Confirmed", "Packed", "Shipped", "Out For Delivery", "Delivered", "Cancelled", "Returned", "Refunded"]);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const maxUploadSizeMb = 15;
const allowedImageMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function hasValidImageSignature(file) {
  const buffer = file?.buffer;
  if (!Buffer.isBuffer(buffer)) return false;
  if (file.mimetype === "image/jpeg") return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (file.mimetype === "image/png") return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (file.mimetype === "image/webp") return buffer.length >= 12 && buffer.subarray(0, 4).toString() === "RIFF" && buffer.subarray(8, 12).toString() === "WEBP";
  return false;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxUploadSizeMb * 1024 * 1024, files: 20 },
  fileFilter(_req, file, callback) {
    if (!allowedImageMimeTypes.has(file.mimetype)) {
      callback(new Error("Only JPEG, PNG, and WebP images are allowed."));
      return;
    }

    callback(null, true);
  }
});

function handleUploadFiles(req, res, next) {
  upload.array("images", 20)(req, res, (error) => {
    if (!error) {
      if (req.files?.some((file) => !hasValidImageSignature(file))) {
        return res.status(400).json({ message: "One or more uploaded files are not valid images." });
      }
      next();
      return;
    }

    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ message: `Image is too large. Max ${maxUploadSizeMb}MB allowed.` });
      }

      if (error.code === "LIMIT_FILE_COUNT") {
        return res.status(400).json({ message: "You can upload up to 20 images at once." });
      }
    }

    return res.status(400).json({ message: error.message || "Unable to read uploaded images." });
  });
}

function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    return false;
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret
  });

  return true;
}

function getCategoryFolder(category) {
  const allowedFolders = {
    tshirt: "Tshirt",
    tshirts: "Tshirt",
    "t-shirt": "Tshirt",
    "t-shirts": "Tshirt",
    jeans: "Jeans",
    shirts: "Shirts",
    shirt: "Shirts",
    wallet: "Wallet",
    wallets: "Wallet"
  };
  const normalizedCategory = String(category || "").trim().toLowerCase();
  return (allowedFolders[normalizedCategory] || normalizedCategory || "other").toLowerCase();
}

function getCloudinaryFolder({ type, category, productSlug, color, section, slide }) {
  if (type === "hero") {
    return ["kotnex", "homepage", "banners", "hero", createSlug(slide || "slide")].join("/");
  }

  if (type === "offer") {
    return ["kotnex", "homepage", "banners", "offers"].join("/");
  }

  if (type === "collection") {
    return ["kotnex", "homepage", "banners", "collections"].join("/");
  }

  if (type === "seasonal") {
    return ["kotnex", "homepage", "banners", "seasonals"].join("/");
  }

  if (type === "category") {
    return ["kotnex", "homepage", "categories", getCategoryFolder(category || section)].join("/");
  }

  if (type === "section") {
    return ["kotnex", "homepage", "sections", createSlug(section || "featured")].join("/");
  }

  return [
    "kotnex",
    "products",
    getCategoryFolder(category),
    createSlug(productSlug || "product"),
    createSlug(color || "variant")
  ].join("/");
}

function uploadToCloudinary(file, folder) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        transformation: [{ quality: "auto", fetch_format: "auto" }]
      },
      (error, result) => {
        if (error) {
          reject(new Error(error.message || "Cloudinary upload failed."));
          return;
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id
        });
      }
    );

    stream.end(file.buffer);
  });
}

function toCsv(rows) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

function getProductStock(product) {
  return (product.variants || []).reduce(
    (total, variant) => total + (variant.sizes || []).reduce((sum, item) => sum + Number(item.stock || 0), 0),
    0
  );
}

function getOrderDateKey(order) {
  return new Date(order.createdAt || Date.now()).toISOString().slice(0, 10);
}

function getMonthKey(order) {
  return new Date(order.createdAt || Date.now()).toISOString().slice(0, 7);
}

function getOrderCustomer(order = {}) {
  const address = order.shippingAddress || {};
  return {
    name: address.fullName || order.customerName || order.name || "Customer",
    phone: address.phone || order.phone || "",
    email: order.customerEmail || order.email || "",
    address: [address.addressLine || address.address, address.city, address.state, address.postalCode || address.pinCode].filter(Boolean).join(", ")
  };
}

function normalizeOrder(order = {}) {
  const subtotal = Number(order.subtotal ?? (order.items || []).reduce((sum, item) => sum + Number(item.lineTotal ?? item.price * item.quantity ?? 0), 0));
  const shipping = Number(order.shipping ?? order.shippingFee ?? 0);
  const discount = Number(order.discount || 0);
  const tax = Number(order.tax || 0);
  const total = Number(order.total ?? subtotal + shipping + tax - discount);
  const status = order.status || "Pending";
  const timeline = Array.isArray(order.timeline) && order.timeline.length
    ? order.timeline
    : [{ status, note: "Order created", createdAt: order.createdAt || new Date().toISOString(), actor: "System" }];

  return {
    ...order,
    id: order.id || order._id?.toString?.(),
    status,
    fulfillmentStatus: order.fulfillmentStatus || (status === "Delivered" ? "Fulfilled" : status === "Cancelled" ? "Cancelled" : "Unfulfilled"),
    paymentStatus: order.paymentStatus || "Pending",
    paymentMethod: order.paymentMethod || "Cash on delivery",
    transactionId: order.transactionId || "",
    courier: order.courier || "",
    trackingNumber: order.trackingNumber || "",
    deliveryDate: order.deliveryDate || "",
    internalNotes: order.internalNotes ?? order.adminNote ?? "",
    subtotal,
    shipping,
    discount,
    tax,
    total,
    customer: getOrderCustomer(order),
    timeline
  };
}

function appendTimeline(order, status, note, actor = "Admin") {
  return [...(Array.isArray(order.timeline) ? order.timeline : []), { status, note, actor, createdAt: new Date().toISOString() }];
}

function maybeQueueOrderNotification(order, status) {
  if (!notificationStatuses.has(status)) return order.notifications || [];
  return [...(order.notifications || []), { type: status, channel: "email_whatsapp", message: `Order ${order.id} ${status.toLowerCase()}.`, queuedAt: new Date().toISOString() }];
}

function filterOrders(orders, query = {}) {
  const search = String(query.search || "").trim().toLowerCase();
  return orders.filter((order) => {
    const normalized = normalizeOrder(order);
    const customer = normalized.customer;
    const createdAt = new Date(order.createdAt || Date.now());
    if (search && ![normalized.id, customer.name, customer.phone].join(" ").toLowerCase().includes(search)) return false;
    if (query.status && query.status !== "All" && normalized.status !== query.status) return false;
    if (query.paymentStatus && query.paymentStatus !== "All" && normalized.paymentStatus !== query.paymentStatus) return false;
    if (query.fulfillmentStatus && query.fulfillmentStatus !== "All" && normalized.fulfillmentStatus !== query.fulfillmentStatus) return false;
    if (query.from && createdAt < new Date(query.from)) return false;
    if (query.to && createdAt > new Date(`${query.to}T23:59:59.999Z`)) return false;
    return true;
  });
}
function collectSettingImageIds(settings = {}) {
  const explicitIds = (settings.cloudinaryImages || []).map((image) => image.publicId).filter(Boolean);
  const imageUrls = [
    settings.banners?.hero,
    settings.banners?.heroMobile,
    settings.banners?.offer,
    settings.banners?.collection,
    ...(settings.heroSlides || []).flatMap((slide) => slide.images || []),
    ...(settings.categories || []).map((category) => category.image)
  ].filter(Boolean);
  const derivedIds = imageUrls.map(publicIdFromCloudinaryUrl).filter((publicId) => publicId.startsWith("kotnex/homepage/"));

  return [...new Set([...explicitIds, ...derivedIds])];
}

function defaultAdminSettings() {
  return {
    banners: {
      hero: "",
      heroMobile: "",
      heroTitle: "Explore shirts",
      heroSubtitle: "Premium seasonal edits curated for KOTTNEX.",
      heroButtonText: "Shop now",
      heroButtonLink: "/products",
      offer: "",
      offerTitle: "New Season New You",
      offerSubtitle: "Up to 40% Off",
      offerButtonText: "Shop Collection",
      offerButtonLink: "/products",
      collection: ""
    },
    heroSlides: [
      { title: "Explore shirts", subtitle: "Premium seasonal edits curated for KOTTNEX.", buttonText: "Shop shirts", buttonLink: "/products?category=Shirts", images: ["", "", ""] },
      { title: "Light layers", subtitle: "Breathable wardrobe staples for elevated daily dressing.", buttonText: "Shop women", buttonLink: "/products?gender=Women", images: ["", "", ""] },
      { title: "Built for movement", subtitle: "Sharp denim fits and versatile trousers for every plan.", buttonText: "View denim", buttonLink: "/products", images: ["", "", ""] }
    ],
    categories: [
      { title: "Jeans", href: "/products?category=Jeans", image: "" },
      { title: "Shirts", href: "/products?category=Shirts", image: "" },
      { title: "Trousers", href: "/products?category=Trousers", image: "" },
      { title: "Shoes", href: "/products?category=Shoes", image: "" }
    ],
    homepage: { newArrivals: true, trending: true, bestSellers: true, collections: true },
    roles: { superAdmin: [], admin: [], staff: [] },
    coupons: [
      { code: "KOTTNEX10", type: "Percent", value: 10, minimumOrder: 999, isActive: true }
    ],
    shipping: {
      carrier: "Manual",
      freeShippingAbove: 1499,
      defaultTrackingPrefix: "",
      codEnabled: true,
      prepaidEnabled: true
    },
    notifications: []
  };
}

export { defaultAdminSettings };

router.use(requireAuth, (req, res, next) => {
  // Customers may only request their own delivered-order invoice.
  if (req.method === "GET" && /^\/orders\/[^/]+\/invoice$/.test(req.path)) return next();
  return requireAdmin(req, res, next);
});

router.post("/uploads", handleUploadFiles, async (req, res) => {
  try {
    if (!req.files?.length) {
      return res.status(400).json({ message: "At least one image file is required." });
    }

    if (!configureCloudinary()) {
      return res.status(500).json({ message: "Cloudinary is not configured. Add CLOUDINARY_* keys in server/.env." });
    }

    const folder = getCloudinaryFolder({
      type: req.body.type,
      category: req.body.category,
      productSlug: req.body.productSlug || req.body.slug || req.body.title,
      color: req.body.color,
      section: req.body.section,
      slide: req.body.slide
    });
    const images = await Promise.all(req.files.map((file) => uploadToCloudinary(file, folder)));
    res.status(201).json({ images });
  } catch (error) {
    // Cloudinary's SDK often exposes provider failures only as an HTTP status
    // (for example, a 403 for an API key that lacks upload permission). Keep
    // secrets out of the log, but retain enough context to diagnose the
    // deployed environment from the hosting logs.
    const providerStatus = Number(error?.http_code || error?.statusCode || error?.status);
    console.error("Cloudinary upload failed", {
      message: error?.message || "Unknown Cloudinary upload error",
      status: Number.isInteger(providerStatus) ? providerStatus : undefined,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME || "not configured"
    });

    if (providerStatus === 403) {
      return res.status(502).json({
        message: "Cloudinary denied this upload (403). Check that Render uses an upload-enabled API key and secret from the same Cloudinary product environment."
      });
    }

    return res.status(502).json({ message: error?.message || "Cloudinary upload failed." });
  }
});

router.get("/summary", async (_req, res, next) => {
  try {
    const orders = await readOrders();
    const users = await readUsers();
    const products = isDBConnected() ? await Product.find() : await readJsonFile("products.json", []);
    const productCount = products.length;
    const revenue = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
    const pendingOrders = orders.filter((order) => !["Delivered", "Returned", "Cancelled"].includes(order.status)).length;
    const inventoryValue = products.reduce((sum, product) => sum + getProductStock(product) * Number(product.costPrice || product.price || 0), 0);
    const lowStockProducts = products
      .map((product) => ({ id: product._id || product.id, title: product.title || product.name, stock: getProductStock(product), threshold: Number(product.lowStockThreshold || 5) }))
      .filter((product) => product.stock < product.threshold);
    const topProducts = products
      .map((product) => ({ title: product.title || product.name, orders: product.analytics?.orders || product.salesCount || 0, revenue: product.analytics?.revenue || 0 }))
      .sort((a, b) => b.orders - a.orders)
      .slice(0, 5);
    const returnedOrders = orders.filter((order) => order.status === "Returned" || order.returnStatus === "Requested").map(normalizeOrder);
    const returnRequests = returnedOrders.length;
    const dailySales = orders.reduce((result, order) => {
      const key = getOrderDateKey(order);
      result[key] = (result[key] || 0) + Number(order.total || 0);
      return result;
    }, {});
    const monthlyRevenue = orders.reduce((result, order) => {
      const key = getMonthKey(order);
      result[key] = (result[key] || 0) + Number(order.total || 0);
      return result;
    }, {});
    const notifications = [
      ...orders
        .filter((order) => order.status === "Pending")
        .slice(0, 5)
        .map((order) => ({ type: "New Order", message: `${order.id} needs confirmation`, createdAt: order.createdAt })),
      ...lowStockProducts
        .slice(0, 5)
        .map((product) => ({ type: "Low Stock", message: `${product.title} is at ${product.stock}/${product.threshold}`, createdAt: new Date().toISOString() })),
      ...orders
        .filter((order) => order.status === "Returned")
        .slice(0, 5)
        .map((order) => ({ type: "Return Request", message: `${order.id} is marked returned`, createdAt: order.updatedAt || order.createdAt }))
    ];

    res.json({
      productCount,
      orderCount: orders.length,
      userCount: users.length,
      revenue,
      pendingOrders,
      inventoryValue,
      lowStockCount: lowStockProducts.length,
      lowStockProducts,
      topProducts,
      returnRequests,
      returnedOrders,
      dailySales: Object.entries(dailySales).map(([date, total]) => ({ date, total })).slice(-14),
      monthlyRevenue: Object.entries(monthlyRevenue).map(([month, total]) => ({ month, total })).slice(-12),
      notifications,
      conversionRate: orders.length ? Number(((orders.length / Math.max(1, products.reduce((sum, item) => sum + Number(item.analytics?.views || 0), 0))) * 100).toFixed(2)) : 0
    });
  } catch (error) {
    next(error);
  }
});

router.get("/orders", async (req, res, next) => {
  try {
    const orders = filterOrders(await readOrders(), req.query)
      .map(normalizeOrder)
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    res.json(orders);
  } catch (error) {
    next(error);
  }
});

router.put("/orders/bulk", async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
    const { status } = req.body;
    if (!ids.length) return res.status(400).json({ message: "Select at least one order." });
    if (!orderStatuses.includes(status)) return res.status(400).json({ message: "Invalid order status." });

    const orders = await readOrders();
    const updatedOrders = orders.map((order) => {
      if (!ids.includes(order.id)) return order;
      return {
        ...order,
        status,
        fulfillmentStatus: status === "Delivered" ? "Fulfilled" : status === "Cancelled" ? "Cancelled" : "Unfulfilled",
        timeline: appendTimeline(order, status, `Bulk status changed to ${status}`),
        notifications: maybeQueueOrderNotification(order, status),
        updatedAt: new Date().toISOString()
      };
    });

    await writeOrders(updatedOrders);
    res.json(updatedOrders.map(normalizeOrder).filter((order) => ids.includes(order.id)));
  } catch (error) {
    next(error);
  }
});

router.put("/orders/:id/status", async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!orderStatuses.includes(status)) return res.status(400).json({ message: "Invalid order status." });

    const orders = await readOrders();
    const orderIndex = orders.findIndex((order) => order.id === req.params.id);
    if (orderIndex === -1) return res.status(404).json({ message: "Order not found." });

    const order = orders[orderIndex];
    orders[orderIndex] = {
      ...order,
      status,
      fulfillmentStatus: status === "Delivered" ? "Fulfilled" : status === "Cancelled" ? "Cancelled" : "Unfulfilled",
      timeline: appendTimeline(order, status, `Status changed to ${status}`),
      notifications: maybeQueueOrderNotification(order, status),
      updatedAt: new Date().toISOString()
    };

    await writeOrders(orders);
    res.json(normalizeOrder(orders[orderIndex]));
  } catch (error) {
    next(error);
  }
});

router.put("/orders/:id", async (req, res, next) => {
  try {
    const orders = await readOrders();
    const orderIndex = orders.findIndex((order) => order.id === req.params.id);
    if (orderIndex === -1) return res.status(404).json({ message: "Order not found." });

    const current = orders[orderIndex];
    const status = req.body.status ?? current.status ?? "Pending";
    if (!orderStatuses.includes(status)) return res.status(400).json({ message: "Invalid order status." });
    const statusChanged = status !== current.status;
    orders[orderIndex] = {
      ...current,
      status,
      fulfillmentStatus: status === "Delivered" ? "Fulfilled" : status === "Cancelled" ? "Cancelled" : req.body.fulfillmentStatus || current.fulfillmentStatus || "Unfulfilled",
      paymentStatus: req.body.paymentStatus || current.paymentStatus || "Pending",
      returnStatus: req.body.returnStatus ?? current.returnStatus ?? "None",
      refundStatus: req.body.refundStatus ?? current.refundStatus ?? "None",
      trackingNumber: req.body.trackingNumber ?? current.trackingNumber ?? "",
      courier: req.body.courier ?? current.courier ?? "",
      deliveryDate: req.body.deliveryDate ?? current.deliveryDate ?? "",
      transactionId: req.body.transactionId ?? current.transactionId ?? "",
      internalNotes: req.body.internalNotes ?? req.body.adminNote ?? current.internalNotes ?? current.adminNote ?? "",
      adminNote: req.body.internalNotes ?? req.body.adminNote ?? current.adminNote ?? "",
      timeline: statusChanged
        ? appendTimeline(current, status, `Status changed to ${status}`)
        : appendTimeline(current, current.status || "Updated", "Order details updated"),
      notifications: statusChanged ? maybeQueueOrderNotification(current, status) : current.notifications || [],
      updatedAt: new Date().toISOString()
    };

    await writeOrders(orders);
    res.json(normalizeOrder(orders[orderIndex]));
  } catch (error) {
    next(error);
  }
});

router.delete("/orders/:id", async (req, res, next) => {
  try {
    const orders = await readOrders();
    const nextOrders = orders.filter((order) => order.id !== req.params.id);
    if (nextOrders.length === orders.length) return res.status(404).json({ message: "Order not found." });
    await writeOrders(nextOrders);
    res.json({ message: "Order deleted successfully." });
  } catch (error) {
    next(error);
  }
});

function escapeHtml(value = "") {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatInr(value = 0) {
  return `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatInvoiceDate(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function getInvoiceLogoDataUri() {
  try {
    const logoPath = path.resolve(__dirname, "../../client/src/assets/logo.png");
    return `data:image/png;base64,${readFileSync(logoPath).toString("base64")}`;
  } catch {
    return "";
  }
}

function getInvoiceSignatureDataUri() {
  try {
    const signaturePath = path.resolve(__dirname, "../../client/public/signature-transparent.png");
    return `data:image/png;base64,${readFileSync(signaturePath).toString("base64")}`;
  } catch {
    return "";
  }
}

function orderAddress(address = {}) {
  return [
    address.addressLine || address.address,
    address.city,
    address.state,
    address.country || "India",
    address.postalCode || address.pinCode
  ].filter(Boolean).join(", ");
}

router.get("/orders/:id/invoice", async (req, res, next) => {
  try {
    const order = normalizeOrder((await readOrders()).find((item) => item.id === req.params.id));
    if (!order.id) return res.status(404).send("Order not found.");
    const isAdmin = req.user?.role === "admin";
    if (!isAdmin && (String(order.userId) !== String(req.user?.id) || order.status !== "Delivered")) {
      return res.status(403).json({ message: "Invoice is available after delivery for the order owner only." });
    }
    const address = order.shippingAddress || {};
    const invoiceNumber = order.invoiceNumber || `INV-${String(order.id || "").replace(/^KNX-/, "KNX-")}`;
    const logoDataUri = getInvoiceLogoDataUri();
    const signatureDataUri = getInvoiceSignatureDataUri();
    const subtotal = Number(order.subtotal || 0);
    const discount = Number(order.discount || 0);
    const shipping = Number(order.shipping || order.shippingFee || 0);
    const tax = Number(order.tax || 0);
    const taxableValue = (order.items || []).reduce((sum, item) => {
      const lineValue = Number(item.taxableValue ?? item.lineTotal ?? 0);
      return sum + Math.max(0, lineValue - Number(item.taxAmount || 0));
    }, 0);
    const cgstRate = Number(order.cgstRate || 0);
    const sgstRate = Number(order.sgstRate || 0);
    const igstRate = Number(order.igstRate || 0);
    const cgstAmount = Number(order.cgstAmount || 0);
    const sgstAmount = Number(order.sgstAmount || 0);
    const igstAmount = Number(order.igstAmount || tax);
    const placeOfSupply = `${address.state || "Manual confirmation required"}${address.state ? " (" + (address.stateCode || "state code required") + ")" : ""}`;
    const codCharge = String(order.paymentMethod || "").toLowerCase().includes("cash") ? Number(order.codCharge || 0) : 0;
    const rows = (order.items || []).map((item, index) => {
      const unitPrice = Number(item.unitPrice || item.price || 0);
      const quantity = Number(item.quantity || 1);
      const lineTotal = Number(item.lineTotal || unitPrice * quantity);
      const itemTaxableValue = Math.max(0, Number(item.taxableValue ?? lineTotal) - Number(item.taxAmount || 0));
      const sku = item.sku || item.variantId || item.productId || `KOTT-${String(index + 1).padStart(3, "0")}`;
      return `<tr>
        <td><div class="product-text"><b>${escapeHtml(item.name || "Product")}</b><small>${escapeHtml(sku)}</small></div></td>
        <td>${escapeHtml(sku)}</td>
        <td>${escapeHtml(item.selectedColor || item.color || "-")}</td>
        <td>${escapeHtml(item.selectedSize || item.size || "-")}</td>
        <td>${escapeHtml(item.hsnCode || "Manual confirmation required")}</td>
        <td>${quantity} ${escapeHtml(item.unit || "Unit")}</td>
        <td>${formatInr(unitPrice)}</td>
        <td>${formatInr(itemTaxableValue)}</td>
      </tr>`;
    }).join("");

    res.type("html").send(`<!doctype html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>Invoice ${escapeHtml(invoiceNumber)}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
    *{box-sizing:border-box} body{margin:0;background:#f3f4f6;color:#111827;font-family:Inter,Arial,sans-serif}.toolbar{position:sticky;top:0;z-index:10;display:flex;justify-content:center;gap:10px;padding:12px;background:rgba(243,244,246,.88);backdrop-filter:blur(12px)}button{border:0;border-radius:999px;background:#111827;color:white;padding:10px 15px;font-weight:800;cursor:pointer}.ghost{background:white;color:#111827;border:1px solid #d1d5db}.page{width:210mm;min-height:297mm;margin:18px auto;background:white;padding:12mm;box-shadow:0 20px 60px rgba(15,23,42,.14)}.top{display:grid;grid-template-columns:1.2fr .8fr;gap:12px;align-items:start;border-bottom:2px solid #111827;padding-bottom:12px}.brand{display:flex;gap:10px}.logo{width:42px;height:42px;border-radius:10px;object-fit:contain;background:white}.logo-fallback{width:42px;height:42px;border-radius:10px;background:#111827;color:white;display:grid;place-items:center;font-weight:900;font-size:16px}.muted{color:#6b7280}.brand h1{margin:0;font-size:20px;letter-spacing:.08em}.brand p,.card p{margin:3px 0;font-size:9px;line-height:1.4}.invoice-title{text-align:right}.invoice-title h2{margin:0;font-size:25px}.grid{display:grid;gap:10px}.two{grid-template-columns:1fr 1fr}.card{border:1px solid #e5e7eb;border-radius:10px;padding:10px;background:#fff;box-shadow:none}.card h3{margin:0 0 7px;font-size:10px;text-transform:uppercase;letter-spacing:.12em}.kv{display:grid;grid-template-columns:1fr 1fr;gap:6px}.kv span{display:block;font-size:8px;font-weight:800;color:#6b7280;text-transform:uppercase}.kv b{font-size:10px}.section{margin-top:10px}table{width:100%;border-collapse:separate;border-spacing:0;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;font-size:9px}th{background:#f9fafb;color:#6b7280;text-transform:uppercase;letter-spacing:.06em;font-size:8px}th,td{padding:7px;border-bottom:1px solid #e5e7eb;text-align:left;vertical-align:middle}tr:last-child td{border-bottom:0}.product-text{min-width:120px}.product-text small{display:block;margin-top:2px;color:#6b7280}.summary{margin-left:auto;max-width:260px}.summary-row{display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #e5e7eb;font-size:10px}.summary-row.total{font-size:15px;font-weight:900;border:0}.signature{height:54px;border:1px dashed #cbd5e1;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:end;padding:5px;color:#6b7280;font-size:9px}.signature img{display:block;max-width:150px;max-height:36px;object-fit:contain;mix-blend-mode:multiply}.thanks{text-align:center;font-weight:900;font-size:13px}.note{text-align:center;color:#6b7280;font-size:8px;margin-top:7px}
    @media(max-width:700px){.page{width:auto;min-height:auto;margin:0;padding:14px}.top,.two,.three{grid-template-columns:1fr}.invoice-title{text-align:left}.toolbar{position:static;flex-wrap:wrap}table{display:block;overflow-x:auto}}
    @page{size:A4;margin:0}
    @media print{html,body{width:210mm;min-height:297mm;background:white}.toolbar{display:none}.page{width:210mm;min-height:297mm;margin:0;padding:12mm;box-shadow:none}.card{box-shadow:none}.section{break-inside:avoid}a{color:inherit;text-decoration:none}}
  </style>
</head>
<body>
  <div class="toolbar"><button onclick="window.print()">Print Invoice</button><button class="ghost" onclick="window.print()">Download PDF</button></div>
  <main class="page">
    <header class="top">
      <div class="brand">
        ${logoDataUri ? `<img class="logo" src="${logoDataUri}" alt="KOTTNEX logo"/>` : `<div class="logo-fallback">KX</div>`}
        <div>
          <h1>KOTTNEX</h1>
          <p><b>KOTTNEX Apparels Private Limited</b></p>
          <p class="muted">GSTIN: 19AAMCK9235A1ZE</p>
          <p class="muted">support@kottnex.com · +91 62915 03732 · www.kottnex.com</p>
          <p class="muted">18, Dent Mission Road, Khiddirpore, Kolkata, West Bengal - 700023</p>
        </div>
      </div>
      <div class="invoice-title">
        <h2>Tax Invoice</h2>
      </div>
    </header>

    <section class="section grid two">
      <div class="card"><h3>Invoice Information</h3><div class="kv">
        <p><span>Invoice Number</span><b>${escapeHtml(invoiceNumber)}</b></p><p><span>Order ID</span><b>${escapeHtml(order.id)}</b></p>
        <p><span>Payment ID</span><b>${escapeHtml(order.transactionId || "Not available")}</b></p><p><span>Invoice Date</span><b>${formatInvoiceDate(order.createdAt)}</b></p>
        <p><span>Order Date</span><b>${formatInvoiceDate(order.createdAt)}</b></p>
      </div></div>
      <div class="card"><h3>Customer Details</h3><div class="kv">
        <p><span>Full Name</span><b>${escapeHtml(order.customer.name)}</b></p><p><span>Phone</span><b>${escapeHtml(order.customer.phone || address.phone)}</b></p>
        <p><span>Email</span><b>${escapeHtml(order.customer.email || "Not available")}</b></p><p><span>PIN Code</span><b>${escapeHtml(address.pinCode || address.postalCode || "")}</b></p>
        <p><span>City</span><b>${escapeHtml(address.city || "")}</b></p><p><span>State / Country</span><b>${escapeHtml(`${address.state || ""}, ${address.country || "India"}`)}</b></p>
      </div><p><b>Billing Address:</b> ${escapeHtml(order.customer.address || orderAddress(address))}</p><p><b>Shipping Address:</b> ${escapeHtml(orderAddress(address))}</p></div>
    </section>

    <section class="section"><table><thead><tr><th>Product</th><th>SKU</th><th>Color</th><th>Size</th><th>HSN</th><th>Qty / Unit</th><th>Unit Price</th><th>Taxable Value</th></tr></thead><tbody>${rows}</tbody></table></section>

    <section class="section grid two">
      <div class="grid">
        <div class="card"><h3>Payment</h3><p><b>Method:</b> ${escapeHtml(order.paymentMethod)}</p><p><b>Transaction ID:</b> ${escapeHtml(order.transactionId || "Not available")}</p></div>
        <div class="card"><h3>Digital Signature</h3><div class="signature">${signatureDataUri ? `<img src="${signatureDataUri}" alt="Authorized signature"/>` : ""}<span>Authorized Signatory</span></div></div>
      </div>
      <div class="card summary"><h3>Price Summary</h3>
        <div class="summary-row"><span>Subtotal</span><b>${formatInr(subtotal)}</b></div>
        <div class="summary-row"><span>Coupon Discount</span><b>-${formatInr(order.couponDiscount ?? discount)}</b></div>
        <div class="summary-row"><span>Shipping Charge</span><b>${formatInr(shipping)}</b></div>
        <div class="summary-row"><span>Taxable Value</span><b>${formatInr(taxableValue)}</b></div>
        <div class="summary-row"><span>CGST (${cgstRate}%)</span><b>${formatInr(cgstAmount)}</b></div>
        <div class="summary-row"><span>SGST (${sgstRate}%)</span><b>${formatInr(sgstAmount)}</b></div>
        <div class="summary-row"><span>IGST (${igstRate}%)</span><b>${formatInr(igstAmount)}</b></div>
        <div class="summary-row"><span>Total Tax</span><b>${formatInr(tax)}</b></div>
        <div class="summary-row"><span>COD Charge</span><b>${formatInr(codCharge)}</b></div>
        <div class="summary-row total"><span>Grand Total</span><b>${formatInr(order.total)}</b></div>
      </div>
    </section>
    <section class="section card"><h3>GST Supply Details</h3><p><b>Place of Supply:</b> ${escapeHtml(placeOfSupply)}</p><p><b>Tax treatment:</b> CGST/SGST or IGST must be configured according to the applicable supply and product tax classification.</p></section>
    <p class="thanks">Thank you for shopping with KOTTNEX.</p>
    <p class="note">This is a computer generated invoice and does not require a physical signature.</p>
  </main>
</body>
</html>`);
  } catch (error) {
    next(error);
  }
});
router.get("/customers", async (_req, res, next) => {
  try {
    const [users, orders] = await Promise.all([readUsers(), readOrders()]);
    res.json(users.map((user) => {
      const userOrders = orders.filter((order) => order.userId === user.id);
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        totalOrders: userOrders.length,
        totalSpend: userOrders.reduce((sum, order) => sum + Number(order.total || 0), 0),
        orderHistory: userOrders
      };
    }));
  } catch (error) {
    next(error);
  }
});

router.get("/search", async (req, res, next) => {
  try {
    const query = String(req.query.q || "").toLowerCase();
    const [products, orders, users] = await Promise.all([
      isDBConnected() ? Product.find() : readJsonFile("products.json", []),
      readOrders(),
      readUsers()
    ]);
    res.json({
      products: products.filter((item) => [item.title, item.name, item.slug, item.category].join(" ").toLowerCase().includes(query)).slice(0, 8),
      orders: orders.filter((item) => [item.id, item.status, item.shippingAddress?.fullName].join(" ").toLowerCase().includes(query)).slice(0, 8),
      customers: users.filter((item) => [item.name, item.email].join(" ").toLowerCase().includes(query)).slice(0, 8)
    });
  } catch (error) {
    next(error);
  }
});

router.get("/exports/:type", async (req, res, next) => {
  try {
    const { type } = req.params;
    const data = {
      orders: await readOrders(),
      customers: await readUsers(),
      products: isDBConnected() ? await Product.find() : await readJsonFile("products.json", [])
    }[type];

    if (!data) return res.status(404).json({ message: "Export type not found." });

    const rows = data.map((item) => ({
      id: item._id || item.id,
      title: item.title || item.name || item.email || "",
      status: item.status || "",
      paymentStatus: item.paymentStatus || "",
      trackingNumber: item.trackingNumber || "",
      total: item.total || "",
      stock: item.variants ? getProductStock(item) : "",
      createdAt: item.createdAt || ""
    }));
    res.header("Content-Type", "text/csv");
    res.attachment(`${type}.csv`);
    res.send(toCsv(rows));
  } catch (error) {
    next(error);
  }
});

router.get("/settings", async (_req, res, next) => {
  try {
    res.json(await readSettings(defaultAdminSettings()));
  } catch (error) {
    next(error);
  }
});

router.put("/settings", async (req, res, next) => {
  try {
    const currentSettings = await readSettings(defaultAdminSettings());
    const removedImageIds = collectSettingImageIds(currentSettings).filter(
      (publicId) => !collectSettingImageIds(req.body).includes(publicId)
    );

    await writeSettings(req.body);
    if (removedImageIds.length) {
      await deleteCloudinaryImages(removedImageIds);
    }

    res.json(req.body);
  } catch (error) {
    next(error);
  }
});

export default router;






