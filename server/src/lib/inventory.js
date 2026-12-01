import mongoose from "mongoose";
import Product from "../../models/Product.js";
import { isDBConnected } from "../../config/db.js";
import { readJsonFile, writeJsonFile } from "./fileStore.js";

const activeRestorations = new Set();

function getItemSize(item) {
  return item.selectedSize || item.size;
}

function normalizeQuantity(quantity) {
  const value = Number(quantity);
  if (!Number.isInteger(value) || value < 1 || value > 10) {
    throw new Error("Invalid item quantity.");
  }
  return value;
}

function recalculateProductSummary(product) {
  const variants = product.variants || [];
  const firstVariant = variants[0] || {};
  product.images = firstVariant.images || product.images || [];
  product.price = Number(firstVariant.price ?? product.price ?? 0);
  product.originalPrice = Number(firstVariant.originalPrice ?? product.originalPrice ?? 0);
  product.stock = variants.reduce((total, variant) => total + (variant.sizes || []).reduce((sum, sizeItem) => sum + Number(sizeItem.stock || 0), 0), 0);
  product.sizes = [...new Set(variants.flatMap((variant) => (variant.sizes || []).map((sizeItem) => sizeItem.size)))];
  product.colors = variants.map((variant) => variant.color);
}

async function restoreMongoOrderItems(items) {
  const touchedProducts = new Map();
  for (const item of items) {
    if (!mongoose.isValidObjectId(item.productId)) continue;
    const product = touchedProducts.get(String(item.productId)) || await Product.findById(item.productId);
    if (!product) continue;
    const variant = product.variants.id(item.variantId) || product.variants.find((entry) => entry.sku === item.variantId || entry.color === item.selectedColor);
    const sizeItem = variant?.sizes?.find((entry) => entry.size === getItemSize(item));
    if (!sizeItem) continue;
    sizeItem.stock = Number(sizeItem.stock || 0) + normalizeQuantity(item.quantity);
    recalculateProductSummary(product);
    touchedProducts.set(String(item.productId), product);
  }
  await Promise.all([...touchedProducts.values()].map((product) => product.save()));
}

async function restoreJsonOrderItems(items) {
  const products = await readJsonFile("products.json", []);
  for (const item of items) {
    const product = products.find((entry) => String(entry.id || entry._id || entry.slug) === String(item.productId));
    if (!product) continue;
    const variant = product.variants?.find((entry) => String(entry._id || entry.id || entry.sku || entry.color) === String(item.variantId) || entry.color === item.selectedColor);
    const sizeItem = variant?.sizes?.find((entry) => entry.size === getItemSize(item));
    if (sizeItem) {
      sizeItem.stock = Number(sizeItem.stock || 0) + normalizeQuantity(item.quantity);
      recalculateProductSummary(product);
    } else if (!product.variants?.length) {
      product.stock = Number(product.stock || 0) + normalizeQuantity(item.quantity);
    }
  }
  await writeJsonFile("products.json", products);
}

export async function restoreOrderStock(order) {
  const orderId = String(order.id || "");
  if (order.stockRestoredAt || !Array.isArray(order.items) || activeRestorations.has(orderId)) return false;
  activeRestorations.add(orderId);
  try {
    if (isDBConnected()) await restoreMongoOrderItems(order.items);
    else await restoreJsonOrderItems(order.items);
    return true;
  } finally {
    activeRestorations.delete(orderId);
  }
}
