import mongoose from "mongoose";
import { randomUUID } from "crypto";
import Product from "../models/Product.js";
import { products as fallbackProducts } from "../src/data/products.js";
import { readJsonFile, writeJsonFile } from "../src/lib/fileStore.js";
import { isDBConnected } from "../config/db.js";
import { createSlug } from "../utils/slug.js";
import { collectCloudinaryPublicIds, deleteCloudinaryImages } from "../src/lib/cloudinaryAssets.js";

const PRODUCT_STORE_FILE = "products.json";

function normalizeProduct(product) {
  const raw = typeof product.toObject === "function" ? product.toObject() : product;
  const now = new Date();
  const sale = raw.sale || {};
  const saleStarts = sale.startDate ? new Date(sale.startDate) : null;
  const saleEnds = sale.endDate ? new Date(sale.endDate) : null;
  const isSaleActive =
    Number(sale.salePrice || 0) > 0 &&
    (!saleStarts || saleStarts <= now) &&
    (!saleEnds || saleEnds >= now);
  const id = raw._id?.toString?.() || raw.id || raw.slug;
  const title = raw.title || raw.name;
  const variants = (raw.variants || []).map((variant) => ({
    ...variant,
    _id: variant._id?.toString?.() || variant._id,
    id: variant._id?.toString?.() || variant.id,
    images: variant.images || [],
    sizes: variant.sizes || []
  }));
  const firstVariant = variants[0];
  const images = raw.images?.length ? raw.images : firstVariant?.images?.length ? firstVariant.images : raw.image ? [raw.image] : [];
  const basePrice = firstVariant?.price ?? raw.price ?? 0;
  const price = isSaleActive ? Number(sale.salePrice) : basePrice;
  const originalPrice = firstVariant?.originalPrice ?? raw.originalPrice ?? raw.oldPrice ?? 0;
  const stock = variants.length
    ? variants.reduce((total, variant) => total + (variant.sizes || []).reduce((sum, item) => sum + Number(item.stock || 0), 0), 0)
    : Number(raw.stock || 0);

  return {
    ...raw,
    _id: raw._id?.toString?.() || raw._id,
    id,
    title,
    name: title,
    slug: raw.slug || createSlug(title || id),
    brand: raw.brand || "KOTTNEX",
    highlights: raw.highlights || [],
    fabric: raw.fabric || "",
    fit: raw.fit || "",
    washCare: raw.washCare || "",
    manufacturer: raw.manufacturer || "KOTTNEX Apparels Private Limited",
    hsnCode: raw.hsnCode || "",
    specifications: raw.specifications || {},
    tags: raw.tags || [],
    weight: Number(raw.weight || 0),
    shippingInfo: raw.shippingInfo || { freeShipping: false, estimatedDeliveryDays: 0 },
    returnPolicy: raw.returnPolicy?.returnAvailable === false
      ? raw.returnPolicy
      : { ...(raw.returnPolicy || {}), returnAvailable: true, returnWindowDays: 10 },
    seo: raw.seo || {},
    thumbnail: raw.thumbnail || images[0] || "",
    status: raw.status || (raw.isActive === false ? "Draft" : "Published"),
    visibility: raw.visibility || "Visible",
    lowStockThreshold: Number(raw.lowStockThreshold ?? 5),
    sale: { ...sale, isActive: isSaleActive },
    collections: raw.collections || [],
    relatedProducts: raw.relatedProducts || [],
    crossSellProducts: raw.crossSellProducts || [],
    couponEligible: raw.couponEligible ?? true,
    excludeFromDiscounts: raw.excludeFromDiscounts ?? false,
    costPrice: Number(raw.costPrice || 0),
    profit: Number(price || 0) - Number(raw.costPrice || 0),
    inventoryValue: stock * Number(raw.costPrice || price || 0),
    analytics: raw.analytics || { views: 0, wishlistCount: 0, cartCount: 0, orders: 0, revenue: 0 },
    variants,
    images,
    image: raw.thumbnail || images[0] || "",
    price,
    originalPrice: isSaleActive ? basePrice : originalPrice,
    oldPrice: originalPrice,
    stock,
    sizes: variants.length ? [...new Set(variants.flatMap((variant) => (variant.sizes || []).map((item) => item.size)))] : raw.sizes || [],
    colors: variants.length ? variants.map((variant) => variant.color) : raw.colors || [],
    isFeatured: Boolean(raw.isFeatured ?? raw.featured),
    featured: Boolean(raw.isFeatured ?? raw.featured),
    isNewArrival: Boolean(raw.isNewArrival ?? raw.tags?.includes("new")),
    isTrending: Boolean(raw.isTrending),
    salesCount: Number(raw.salesCount || 0),
    rating: Number(raw.rating || 0),
    reviewCount: Number(raw.reviewCount || 0)
  };
}

function isAdminRequest(req) {
  return req.user?.role === "admin";
}

function isPublicProduct(product) {
  return product.status === "Published" && product.visibility === "Visible" && Number(product.stock || 0) > 0;
}

function seedProducts() {
  return fallbackProducts.map((product) => ({
    id: product.id,
    title: product.name,
    slug: createSlug(product.name),
    description: product.description,
    category: product.category,
    gender: product.gender,
    images: [product.image],
    price: product.price,
    originalPrice: product.oldPrice || 0,
    stock: product.stock,
    sizes: product.sizes || [],
    colors: product.colors || [],
    isNewArrival: product.tags?.includes("new") || false,
    isTrending: false,
    isFeatured: product.featured || false,
    salesCount: 0,
    rating: Number(product.rating || 0),
    reviewCount: Number(product.reviewCount || 0),
    createdAt: new Date().toISOString()
  }));
}

async function getStoredProducts() {
  return readJsonFile(PRODUCT_STORE_FILE, seedProducts());
}

async function saveStoredProducts(products) {
  await writeJsonFile(PRODUCT_STORE_FILE, products);
}

function buildProductPayload(body, existingProduct = {}) {
  const title = body.title || body.name || existingProduct.title || existingProduct.name;
  const variants = body.variants || existingProduct.variants || [];
  const firstVariant = variants[0] || {};
  const images = body.images || firstVariant.images || (body.image ? [body.image] : existingProduct.images) || [];
  const activeImageUrls = new Set([
    ...images,
    body.thumbnail,
    ...(variants || []).flatMap((variant) => variant.images || [])
  ].filter(Boolean));
  const cloudinaryImages = (body.cloudinaryImages ?? existingProduct.cloudinaryImages ?? []).filter(
    (image) => image?.publicId && (!image.url || activeImageUrls.has(image.url))
  );

  return {
    ...existingProduct,
    ...body,
    title,
    slug: createSlug(body.slug || existingProduct.slug || title),
    images,
    description: body.description ?? existingProduct.description,
    category: body.category ?? existingProduct.category,
    gender: body.gender ?? existingProduct.gender,
    brand: body.brand ?? existingProduct.brand ?? "KOTTNEX",
    highlights: body.highlights ?? existingProduct.highlights ?? [],
    fabric: body.fabric ?? existingProduct.fabric ?? "",
    fit: body.fit ?? existingProduct.fit ?? "",
    washCare: body.washCare ?? existingProduct.washCare ?? "",
    manufacturer: body.manufacturer ?? existingProduct.manufacturer ?? "KOTTNEX Apparels Private Limited",
    hsnCode: body.hsnCode ?? existingProduct.hsnCode ?? "",
    specifications: body.specifications ?? existingProduct.specifications ?? {},
    tags: body.tags ?? existingProduct.tags ?? [],
    weight: Number(body.weight ?? existingProduct.weight ?? 0),
    shippingInfo: body.shippingInfo ?? existingProduct.shippingInfo ?? {},
    returnPolicy: body.returnPolicy ?? existingProduct.returnPolicy ?? {},
    seo: body.seo ?? existingProduct.seo ?? {},
    thumbnail: body.thumbnail ?? existingProduct.thumbnail ?? images[0] ?? "",
    status: body.status ?? existingProduct.status ?? "Draft",
    visibility: body.visibility ?? existingProduct.visibility ?? "Visible",
    lowStockThreshold: Number(body.lowStockThreshold ?? existingProduct.lowStockThreshold ?? 5),
    sale: body.sale ?? existingProduct.sale ?? {},
    collections: body.collections ?? existingProduct.collections ?? [],
    relatedProducts: body.relatedProducts ?? existingProduct.relatedProducts ?? [],
    crossSellProducts: body.crossSellProducts ?? existingProduct.crossSellProducts ?? [],
    couponEligible: Boolean(body.couponEligible ?? existingProduct.couponEligible ?? true),
    excludeFromDiscounts: Boolean(body.excludeFromDiscounts ?? existingProduct.excludeFromDiscounts ?? false),
    costPrice: Number(body.costPrice ?? existingProduct.costPrice ?? 0),
    analytics: body.analytics ?? existingProduct.analytics ?? {},
    variants,
    cloudinaryImages,
    price: firstVariant.price !== undefined ? Number(firstVariant.price) : body.price !== undefined ? Number(body.price) : existingProduct.price,
    originalPrice: firstVariant.originalPrice !== undefined ? Number(firstVariant.originalPrice) : body.originalPrice !== undefined ? Number(body.originalPrice) : body.oldPrice !== undefined ? Number(body.oldPrice) : existingProduct.originalPrice || 0,
    stock: variants.length ? variants.reduce((total, variant) => total + (variant.sizes || []).reduce((sum, item) => sum + Number(item.stock || 0), 0), 0) : body.stock !== undefined ? Number(body.stock) : existingProduct.stock || 0,
    sizes: variants.length ? [...new Set(variants.flatMap((variant) => (variant.sizes || []).map((item) => item.size)))] : body.sizes || existingProduct.sizes || [],
    colors: variants.length ? variants.map((variant) => variant.color) : body.colors || existingProduct.colors || [],
    isNewArrival: Boolean(body.isNewArrival ?? existingProduct.isNewArrival),
    isTrending: Boolean(body.isTrending ?? existingProduct.isTrending),
    isFeatured: Boolean(body.isFeatured ?? body.featured ?? existingProduct.isFeatured),
    salesCount: Number(body.salesCount ?? existingProduct.salesCount ?? 0),
    createdAt: existingProduct.createdAt || new Date().toISOString()
  };
}

function getMongoWriteErrorMessage(error) {
  if (error?.name === "ValidationError") {
    return Object.values(error.errors || {}).map((item) => item.message).filter(Boolean).join(" ") || error.message;
  }

  if (error?.name === "CastError") {
    return `Invalid ${error.path || "value"}.`;
  }

  return "";
}

function validateProductPayload(product) {
  const requiredFields = ["title", "category", "gender", "brand"];
  const missingField = requiredFields.find((field) => product[field] === undefined || product[field] === null || product[field] === "");

  if (missingField) {
    return `${missingField} is required.`;
  }

  if (!Array.isArray(product.variants) || product.variants.length === 0) {
    return "At least one product variant is required.";
  }

  if (Number(product.weight) <= 0) {
    return "Product weight is required.";
  }

  if (Number(product.costPrice) <= 0) {
    return "Cost price is required.";
  }

  for (const variant of product.variants) {
    if (!variant.color || !variant.images?.length || Number(variant.price) <= 0 || Number(variant.originalPrice) <= 0) {
      return "Each variant needs color, selling price, MRP, and images.";
    }

    if (!variant.sizes?.length || variant.sizes.some((item) => !item.size || Number(item.stock) < 0)) {
      return "Each variant needs sizes with valid stock.";
    }
  }

  return "";
}

export async function createProduct(req, res, next) {
  try {
    const payload = {
      ...req.body,
      slug: req.body.slug || createSlug(req.body.title)
    };

    if (!isDBConnected()) {
      const products = await getStoredProducts();
      const product = buildProductPayload({ ...payload, id: randomUUID() });
      const errorMessage = validateProductPayload(product);

      if (errorMessage) {
        return res.status(400).json({ message: errorMessage });
      }

      if (products.some((item) => item.slug === product.slug)) {
        return res.status(409).json({ message: "Product slug already exists." });
      }

      products.push(product);
      await saveStoredProducts(products);

      return res.status(201).json(normalizeProduct(product));
    }

    const product = await Product.create(payload);

    return res.status(201).json(normalizeProduct(product));
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Product slug already exists." });
    }

    const writeErrorMessage = getMongoWriteErrorMessage(error);
    if (writeErrorMessage) {
      return res.status(400).json({ message: writeErrorMessage });
    }

    return next(error);
  }
}

export async function getProducts(req, res, next) {
  try {
    const { category, featured, gender, isNewArrival, isTrending, search } = req.query;
    const canViewPrivateProducts = isAdminRequest(req);

    if (!isDBConnected()) {
      let result = (await getStoredProducts()).map(normalizeProduct);

      if (!canViewPrivateProducts) {
        result = result.filter(isPublicProduct);
      }

      if (category) {
        result = result.filter((product) => product.category.toLowerCase() === String(category).toLowerCase());
      }

      if (gender) {
        result = result.filter((product) => product.gender?.toLowerCase() === String(gender).toLowerCase());
      }

      if (featured === "true") {
        result = result.filter((product) => product.featured);
      }

      if (isNewArrival === "true") {
        result = result.filter((product) => product.isNewArrival);
      }

      if (isTrending === "true") {
        result = result.filter((product) => product.isTrending);
      }

      if (search) {
        const query = String(search).toLowerCase();
        result = result.filter((product) =>
          [product.name, product.category, product.description, ...(product.tags || [])].join(" ").toLowerCase().includes(query)
        );
      }

      if (!req.headers.authorization) res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
      return res.json(result);
    }

    const filter = {};
    if (!canViewPrivateProducts) {
      filter.status = "Published";
      filter.visibility = "Visible";
      filter.stock = { $gt: 0 };
    }

    if (category) filter.category = new RegExp(`^${String(category)}$`, "i");
    if (gender) filter.gender = new RegExp(`^${String(gender)}$`, "i");
    if (featured === "true") filter.isFeatured = true;
    if (isNewArrival === "true") filter.isNewArrival = true;
    if (isTrending === "true") filter.isTrending = true;
    if (search) {
      filter.$or = [
        { title: new RegExp(String(search), "i") },
        { description: new RegExp(String(search), "i") },
        { category: new RegExp(String(search), "i") }
      ];
    }

    const products = await Product.find(filter).sort({ createdAt: -1 });

    if (!req.headers.authorization) res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    return res.json(products.map(normalizeProduct));
  } catch (error) {
    return next(error);
  }
}

export async function getProductBySlug(req, res, next) {
  try {
    const { slug } = req.params;

    if (!isDBConnected()) {
      const product = (await getStoredProducts()).map(normalizeProduct).find((item) => item.slug === slug || item.id === slug);

      if (!product) {
        return res.status(404).json({ message: "Product not found." });
      }

      if (!isAdminRequest(req) && !isPublicProduct(product)) {
        return res.status(404).json({ message: "Product not found." });
      }

      return res.json(product);
    }

    const query = mongoose.isValidObjectId(slug) ? { $or: [{ slug }, { _id: slug }] } : { slug };
    const product = await Product.findOne(query);

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    const normalizedProduct = normalizeProduct(product);
    if (!isAdminRequest(req) && !isPublicProduct(normalizedProduct)) {
      return res.status(404).json({ message: "Product not found." });
    }

    return res.json(normalizedProduct);
  } catch (error) {
    return next(error);
  }
}

export async function updateProduct(req, res, next) {
  try {
    if (!isDBConnected()) {
      const products = await getStoredProducts();
      const productIndex = products.findIndex((item) => item.id === req.params.id);

      if (productIndex === -1) {
        return res.status(404).json({ message: "Product not found." });
      }

      const updatedProduct = buildProductPayload(req.body, products[productIndex]);
      const errorMessage = validateProductPayload(updatedProduct);

      if (errorMessage) {
        return res.status(400).json({ message: errorMessage });
      }

      if (products.some((item) => item.id !== updatedProduct.id && item.slug === updatedProduct.slug)) {
        return res.status(409).json({ message: "Product slug already exists." });
      }

      const removedImageIds = collectCloudinaryPublicIds(products[productIndex]).filter(
        (publicId) => !collectCloudinaryPublicIds(updatedProduct).includes(publicId)
      );
      if (removedImageIds.length) {
        await deleteCloudinaryImages(removedImageIds);
      }

      products[productIndex] = updatedProduct;
      await saveStoredProducts(products);

      return res.json(normalizeProduct(updatedProduct));
    }

    const payload = { ...req.body };

    if (payload.title && !payload.slug) {
      payload.slug = createSlug(payload.title);
    } else if (payload.slug) {
      payload.slug = createSlug(payload.slug);
    }

    const existingProduct = await Product.findById(req.params.id);

    if (!existingProduct) {
      return res.status(404).json({ message: "Product not found." });
    }

    const product = await Product.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true
    });

    const removedImageIds = collectCloudinaryPublicIds(existingProduct).filter(
      (publicId) => !collectCloudinaryPublicIds(product).includes(publicId)
    );
    if (removedImageIds.length) {
      await deleteCloudinaryImages(removedImageIds);
    }

    return res.json(normalizeProduct(product));
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Product slug already exists." });
    }

    const writeErrorMessage = getMongoWriteErrorMessage(error);
    if (writeErrorMessage) {
      return res.status(400).json({ message: writeErrorMessage });
    }

    return next(error);
  }
}

export async function deleteProduct(req, res, next) {
  try {
    if (!isDBConnected()) {
      const products = await getStoredProducts();
      const productIndex = products.findIndex((item) => item.id === req.params.id);

      if (productIndex === -1) {
        return res.status(404).json({ message: "Product not found." });
      }

      const [product] = products.splice(productIndex, 1);
      await saveStoredProducts(products);
      const cloudinaryResult = await deleteCloudinaryImages(collectCloudinaryPublicIds(product));

      return res.json({ message: "Product deleted successfully.", cloudinary: cloudinaryResult });
    }

    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    const cloudinaryResult = await deleteCloudinaryImages(collectCloudinaryPublicIds(product));

    return res.json({ message: "Product deleted successfully.", cloudinary: cloudinaryResult });
  } catch (error) {
    return next(error);
  }
}
