import express from "express";
import multer from "multer";
import { randomUUID } from "crypto";
import { v2 as cloudinary } from "cloudinary";
import mongoose from "mongoose";
import Product from "../models/Product.js";
import { isDBConnected } from "../config/db.js";
import { readJsonFile, writeJsonFile } from "../src/lib/fileStore.js";
import { readOrders, readReviews, writeReviews } from "../src/lib/mongoStore.js";
import { requireAuth } from "../src/middleware/authMiddleware.js";
import { createSlug } from "../utils/slug.js";

const router = express.Router();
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
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter(_req, file, callback) {
    if (!allowedImageMimeTypes.has(file.mimetype)) return callback(new Error("Only JPEG, PNG, and WebP images are allowed."));
    callback(null, true);
  }
});

function handleReviewFiles(req, res, next) {
  upload.array("images", 5)(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ message: "Image is too large. Max 5MB allowed." });
    }
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_COUNT") {
      return res.status(400).json({ message: "You can upload up to 5 images." });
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

function uploadReviewImage(file, productId) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: ["kotnex", "reviews", createSlug(productId || "product")].join("/"),
        resource_type: "image",
        transformation: [{ quality: "auto", fetch_format: "auto" }]
      },
      (error, result) => {
        if (error) {
          reject(new Error(error.message || "Cloudinary upload failed."));
          return;
        }

        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );

    stream.end(file.buffer);
  });
}

function getProductId(product) {
  return String(product?._id || product?.id || product?.slug || "");
}

function sameProduct(product, productId) {
  return [product?._id, product?.id, product?.slug].filter(Boolean).some((value) => String(value) === String(productId));
}

async function findProduct(productId) {
  if (isDBConnected()) {
    const query = mongoose.isValidObjectId(productId)
      ? { $or: [{ _id: productId }, { slug: productId }] }
      : { slug: productId };
    return Product.findOne(query);
  }

  const products = await readJsonFile("products.json", []);
  return products.find((product) => sameProduct(product, productId));
}

async function updateProductRating(productId, publishedReviews) {
  const matchingReviews = publishedReviews.filter((review) => String(review.productId) === String(productId));
  const reviewCount = matchingReviews.length;
  const rating = reviewCount
    ? Number((matchingReviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviewCount).toFixed(1))
    : 0;

  if (isDBConnected() && mongoose.isValidObjectId(productId)) {
    await Product.findByIdAndUpdate(productId, { rating, reviewCount });
    return;
  }

  const products = await readJsonFile("products.json", []);
  const nextProducts = products.map((product) =>
    sameProduct(product, productId) ? { ...product, rating, reviewCount } : product
  );
  await writeJsonFile("products.json", nextProducts);
}

function userBoughtProduct(orders, userId, productId) {
  return orders.some((order) =>
    String(order.userId) === String(userId) &&
    (order.items || []).some((item) =>
      [item.productId, item.id, item.slug].filter(Boolean).some((value) => String(value) === String(productId))
    )
  );
}

function publicReview(review) {
  return {
    id: review.id,
    productId: review.productId,
    productName: review.productName,
    productImage: review.productImage,
    customerName: review.customerName,
    rating: review.rating,
    title: review.title,
    comment: review.comment,
    images: review.images || [],
    createdAt: review.createdAt,
    verifiedPurchase: Boolean(review.verifiedPurchase)
  };
}

router.get("/featured", async (_req, res, next) => {
  try {
    const reviews = (await readReviews())
      .filter((review) => review.status === "Published")
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 8)
      .map(publicReview);

    res.set("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    res.json(reviews);
  } catch (error) {
    next(error);
  }
});

router.get("/mine", requireAuth, async (req, res, next) => {
  try {
    const reviews = (await readReviews())
      .filter((review) => String(review.userId) === String(req.user.id))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(publicReview);

    res.json(reviews);
  } catch (error) {
    next(error);
  }
});

router.get("/product/:productId", async (req, res, next) => {
  try {
    const product = await findProduct(req.params.productId);
    const productIds = [req.params.productId, getProductId(product), product?.slug].filter(Boolean).map(String);
    const reviews = (await readReviews())
      .filter((review) => review.status === "Published" && productIds.includes(String(review.productId)))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(publicReview);

    res.json(reviews);
  } catch (error) {
    next(error);
  }
});

router.post("/", requireAuth, handleReviewFiles, async (req, res, next) => {
  try {
    if (req.files?.some((file) => !hasValidImageSignature(file))) {
      return res.status(400).json({ message: "One or more uploaded files are not valid images." });
    }
    const productId = String(req.body.productId || "").trim();
    const rating = Number(req.body.rating || 0);
    const comment = String(req.body.comment || "").trim();

    if (!productId || rating < 1 || rating > 5 || !comment) {
      return res.status(400).json({ message: "Product, rating, and review comment are required." });
    }
    if (comment.length > 2000 || String(req.body.title || "").trim().length > 150) {
      return res.status(400).json({ message: "Review title or comment is too long." });
    }

    const [product, orders, existingReviews] = await Promise.all([
      findProduct(productId),
      readOrders(),
      readReviews()
    ]);

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    const canonicalProductId = getProductId(product);
    if (!userBoughtProduct(orders, req.user.id, canonicalProductId) && !userBoughtProduct(orders, req.user.id, productId)) {
      return res.status(403).json({ message: "Only verified buyers can review this product." });
    }

    const alreadyReviewed = existingReviews.some(
      (review) => String(review.userId) === String(req.user.id) && String(review.productId) === String(canonicalProductId)
    );
    if (alreadyReviewed) {
      return res.status(409).json({ message: "You have already reviewed this product." });
    }

    let images = [];
    if (req.files?.length) {
      if (!configureCloudinary()) {
        return res.status(500).json({ message: "Cloudinary is not configured. Add CLOUDINARY_* keys in server/.env." });
      }
      images = await Promise.all(req.files.map((file) => uploadReviewImage(file, canonicalProductId)));
    }

    const review = {
      id: randomUUID(),
      productId: canonicalProductId,
      productName: product.title || product.name || "Product",
      productImage: product.thumbnail || product.image || product.images?.[0] || "",
      userId: req.user.id,
      customerName: String(req.user.name || "KOTTNEX Customer").trim(),
      customerEmail: String(req.user.email || "").trim().toLowerCase(),
      rating,
      title: String(req.body.title || "").trim(),
      comment,
      images,
      status: "Published",
      verifiedPurchase: true,
      createdAt: new Date().toISOString()
    };

    const reviews = [review, ...existingReviews];
    await writeReviews(reviews);
    await updateProductRating(canonicalProductId, reviews.filter((item) => item.status === "Published"));

    res.status(201).json(publicReview(review));
  } catch (error) {
    next(error);
  }
});

export default router;
