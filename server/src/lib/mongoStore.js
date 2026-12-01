import { AdminSettingRecord, OrderRecord, ReviewRecord, UserRecord } from "../../models/DataCollections.js";
import { isDBConnected } from "../../config/db.js";
import { readJsonFile, writeJsonFile } from "./fileStore.js";

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function splitList(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function getConfiguredAdminUserIds() {
  return new Set(splitList(process.env.CLERK_ADMIN_USER_IDS));
}

function resolveStoredRole({ userId, existingUser, emailUser }) {
  if (getConfiguredAdminUserIds().has(String(userId || existingUser?.id || emailUser?.id || ""))) return "admin";
  // Emails and persisted roles must never grant production admin access.
  if (process.env.NODE_ENV === "production") return "customer";
  return existingUser?.role || emailUser?.role || "customer";
}

async function withResolvedRole(user) {
  if (!user) return null;

  const role = resolveStoredRole({
    userId: user.id,
    existingUser: user,
    emailUser: user,
    email: user.email
  });

  return {
    ...user,
    role
  };
}

function isKottnexOrderId(id) {
  return /^KNX-\d{8}-\d{5}$/.test(String(id || ""));
}

function isNewKottnexOrderId(id) {
  return /^KNX-\d{6,}$/.test(String(id || ""));
}

function formatOrderDate(value = new Date()) {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

function formatOrderId(dateKey, sequence) {
  return `KNX-${dateKey}-${String(sequence).padStart(5, "0")}`;
}

function ensureOrderSerialIds(orders) {
  let changed = false;
  const ordered = [...orders].sort((first, second) => new Date(first.createdAt || 0) - new Date(second.createdAt || 0));
  const idByRecord = new Map(ordered.map((order, index) => [String(order._id || order.id), `KNX-${800001 + index}`]));
  const normalized = orders.map((order) => {
    const id = idByRecord.get(String(order._id || order.id));
    const invoiceNumber = createInvoiceNumber(id);
    if (order.id === id && order.invoiceNumber === invoiceNumber) return order;
    changed = true;
    return { ...order, id, invoiceNumber };
  });

  return { orders: normalized, changed };
}

export async function createNextOrderId() {
  if (isDBConnected()) {
    const orderCount = await OrderRecord.countDocuments();
    await AdminSettingRecord.updateOne(
      { key: "order-counter-global", "value": { $lt: orderCount } },
      { $set: { value: orderCount } }
    );
    const counter = await AdminSettingRecord.findOneAndUpdate(
      { key: "order-counter-global" },
      { $inc: { value: 1 }, $setOnInsert: { key: "order-counter-global" } },
      { new: true, upsert: true }
    ).lean();
    return `KNX-${800000 + Number(counter?.value || 1)}`;
  }

  const orders = await readJsonFile("orders.json", []);
  const maxSequence = orders.reduce((max, order) => {
    const id = String(order.id || "");
    if (!isNewKottnexOrderId(id)) return max;
    return Math.max(max, Number(id.slice(4) || 0));
  }, 800000);
  return `KNX-${maxSequence + 1}`;
}

export function createInvoiceNumber(orderId) {
  const match = /^KNX-(\d+)$/.exec(String(orderId || ""));
  if (!match) return `INV-${orderId}`;
  return `INV-KNX-${match[1]}`;
}

export async function readUsers() {
  if (!isDBConnected()) {
    return readJsonFile("users.json", []);
  }

  const users = await UserRecord.find().lean();
  return Promise.all(
    users.map(({ _id, __v, ...user }) =>
      withResolvedRole({
        ...user,
        id: user.id || _id.toString()
      })
    )
  );
}

export async function findUserById(userId) {
  if (!userId) return null;

  if (!isDBConnected()) {
    const users = await readJsonFile("users.json", []);
    return withResolvedRole(users.find((user) => String(user.id) === String(userId)) || null);
  }

  const user = await UserRecord.findOne({ id: String(userId) }).lean();
  if (!user) return null;
  const { _id, __v, ...safeUser } = user;
  return withResolvedRole({
    ...safeUser,
    id: safeUser.id || _id.toString()
  });
}

export async function findUserByEmail(email) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) return null;

  if (!isDBConnected()) {
    const users = await readJsonFile("users.json", []);
    return withResolvedRole(users.find((user) => normalizeEmail(user.email) === normalizedEmail) || null);
  }

  const user = await UserRecord.findOne({ email: normalizedEmail }).lean();
  if (!user) return null;
  const { _id, __v, ...safeUser } = user;
  return withResolvedRole({
    ...safeUser,
    id: safeUser.id || _id.toString()
  });
}

export async function upsertAuthUser(authUser) {
  const id = String(authUser?.id || "").trim();
  const email = normalizeEmail(authUser?.email);

  if (!id && !email) return null;

  if (!isDBConnected()) {
    const users = await readJsonFile("users.json", []);
    const userIndex = users.findIndex(
      (user) => String(user.id) === id || (email && normalizeEmail(user.email) === email)
    );
    const emailUser = email ? users.find((user) => normalizeEmail(user.email) === email) : null;
    const existingUser = userIndex >= 0 ? users[userIndex] : {};
    const role = resolveStoredRole({ userId: id, existingUser, emailUser });
    const user = {
      ...existingUser,
      id: existingUser.id || id,
      email: existingUser.email || emailUser?.email || email,
      name: existingUser.name || emailUser?.name || authUser.name || email || "Customer",
      role,
      createdAt: existingUser.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (userIndex >= 0) {
      users[userIndex] = user;
    } else {
      users.push(user);
    }

    await writeJsonFile("users.json", users);
    return user;
  }

  const query = id && email ? { $or: [{ id }, { email }] } : id ? { id } : { email };
  const existingUser = await UserRecord.findOne(query).lean();
  const emailUser = email ? await UserRecord.findOne({ email }).lean() : null;
  const role = resolveStoredRole({ userId: id, existingUser, emailUser });
  const updatedUser = await UserRecord.findOneAndUpdate(
    query,
    {
      $setOnInsert: {
        createdAt: new Date().toISOString()
      },
      $set: {
        id: existingUser?.id || emailUser?.id || id,
        email: existingUser?.email || emailUser?.email || email,
        name: existingUser?.name || emailUser?.name || authUser.name || email || "Customer",
        role,
        updatedAt: new Date().toISOString()
      }
    },
    { upsert: true, new: true, lean: true }
  );

  const { _id, __v, ...safeUser } = updatedUser;
  return withResolvedRole({
    ...safeUser,
    id: safeUser.id || _id.toString()
  });
}

export async function writeUsers(users) {
  if (!isDBConnected()) {
    await writeJsonFile("users.json", users);
    return;
  }

  await UserRecord.deleteMany({});
  if (users.length) {
    await UserRecord.insertMany(users);
  }
}

export async function readOrders() {
  if (!isDBConnected()) {
    const orders = await readJsonFile("orders.json", []);
    const normalizedOrders = ensureOrderSerialIds(orders);
    if (normalizedOrders.changed) {
      await writeJsonFile("orders.json", normalizedOrders.orders);
    }
    return normalizedOrders.orders;
  }

  let orders = await OrderRecord.find().sort({ createdAt: 1 }).lean();
  const normalizedOrders = ensureOrderSerialIds(orders);
  if (normalizedOrders.changed) {
    await Promise.all(
      normalizedOrders.orders.map((order) =>
        OrderRecord.updateOne(
          { _id: order._id },
          { $set: { id: order.id, invoiceNumber: order.invoiceNumber } }
        )
      )
    );
    orders = await OrderRecord.find().sort({ createdAt: 1 }).lean();
  }

  return orders.map(({ _id, __v, ...order }) => ({
    ...order,
    id: order.id || _id.toString()
  }));
}

export async function writeOrders(orders) {
  if (!isDBConnected()) {
    await writeJsonFile("orders.json", orders);
    return;
  }

  await OrderRecord.deleteMany({});
  if (orders.length) {
    await OrderRecord.insertMany(orders);
  }
}

export async function readReviews() {
  if (!isDBConnected()) {
    return readJsonFile("reviews.json", []);
  }

  const reviews = await ReviewRecord.find().lean();
  return reviews.map(({ _id, __v, ...review }) => ({
    ...review,
    id: review.id || _id.toString()
  }));
}

export async function writeReviews(reviews) {
  if (!isDBConnected()) {
    await writeJsonFile("reviews.json", reviews);
    return;
  }

  await ReviewRecord.deleteMany({});
  if (reviews.length) {
    await ReviewRecord.insertMany(reviews);
  }
}

export async function readSettings(defaultSettings) {
  if (!isDBConnected()) {
    return readJsonFile("admin-settings.json", defaultSettings);
  }

  const settings = await AdminSettingRecord.findOne({ key: "admin-settings" }).lean();
  return settings?.value || defaultSettings;
}

export async function writeSettings(settings) {
  if (!isDBConnected()) {
    await writeJsonFile("admin-settings.json", settings);
    return;
  }

  await AdminSettingRecord.findOneAndUpdate(
    { key: "admin-settings" },
    { key: "admin-settings", value: settings },
    { upsert: true, new: true }
  );
}





