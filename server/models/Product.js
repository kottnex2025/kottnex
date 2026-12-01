import mongoose from "mongoose";
import { createSlug } from "../utils/slug.js";

const sizeSchema = new mongoose.Schema(
  {
    size: { type: String, required: true, trim: true },
    stock: { type: Number, min: 0, default: 0 },
    sku: { type: String, trim: true, default: "" }
  },
  { _id: false }
);

const variantSchema = new mongoose.Schema(
  {
    color: { type: String, required: true, trim: true },
    colorCode: { type: String, trim: true, default: "#000000" },
    images: { type: [String], required: true, default: [] },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, required: true, min: 0 },
    salePrice: { type: Number, min: 0, default: 0 },
    sizes: { type: [sizeSchema], default: [] },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

const specificationsSchema = new mongoose.Schema(
  {
    pattern: { type: String, trim: true, default: "" },
    sleeveType: { type: String, trim: true, default: "" },
    neckType: { type: String, trim: true, default: "" },
    occasion: { type: String, trim: true, default: "" },
    countryOfOrigin: { type: String, trim: true, default: "" }
  },
  { _id: false }
);

const shippingInfoSchema = new mongoose.Schema(
  {
    freeShipping: { type: Boolean, default: false },
    estimatedDeliveryDays: { type: Number, min: 0, default: 0 }
  },
  { _id: false }
);

const returnPolicySchema = new mongoose.Schema(
  {
    returnAvailable: { type: Boolean, default: true },
    returnWindowDays: { type: Number, min: 0, default: 10 }
  },
  { _id: false }
);

const seoSchema = new mongoose.Schema(
  {
    metaTitle: { type: String, trim: true, default: "" },
    metaDescription: { type: String, trim: true, default: "" }
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Product title is required."],
      trim: true
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      index: true
    },
    description: {
      type: String,
      trim: true
    },
    category: {
      type: String,
      required: [true, "Product category is required."],
      trim: true
    },
    gender: {
      type: String,
      required: [true, "Product gender is required."],
      trim: true
    },
    brand: { type: String, trim: true, default: "KOTTNEX" },
    highlights: { type: [String], default: [] },
    fabric: { type: String, trim: true, default: "" },
    fit: { type: String, trim: true, default: "" },
    washCare: { type: String, trim: true, default: "" },
    manufacturer: { type: String, trim: true, default: "KOTTNEX Apparels Private Limited" },
    hsnCode: { type: String, trim: true, default: "" },
    specifications: { type: specificationsSchema, default: () => ({}) },
    tags: { type: [String], default: [] },
    weight: { type: Number, required: [true, "Product weight is required."], min: 0 },
    shippingInfo: { type: shippingInfoSchema, default: () => ({}) },
    returnPolicy: { type: returnPolicySchema, default: () => ({}) },
    seo: { type: seoSchema, default: () => ({}) },
    thumbnail: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["Draft", "Published", "Archived", "Out Of Stock"],
      default: "Draft"
    },
    visibility: {
      type: String,
      enum: ["Visible", "Hidden", "Members Only"],
      default: "Visible"
    },
    lowStockThreshold: { type: Number, min: 0, default: 5 },
    sale: {
      salePrice: { type: Number, min: 0, default: 0 },
      startDate: { type: Date },
      endDate: { type: Date }
    },
    collections: { type: [String], default: [] },
    relatedProducts: [{ type: String, trim: true }],
    crossSellProducts: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],
    couponEligible: { type: Boolean, default: true },
    excludeFromDiscounts: { type: Boolean, default: false },
    costPrice: { type: Number, required: true, min: 0 },
    analytics: {
      views: { type: Number, min: 0, default: 0 },
      wishlistCount: { type: Number, min: 0, default: 0 },
      cartCount: { type: Number, min: 0, default: 0 },
      orders: { type: Number, min: 0, default: 0 },
      revenue: { type: Number, min: 0, default: 0 }
    },
    variants: {
      type: [variantSchema],
      default: []
    },
    cloudinaryImages: {
      type: [
        {
          url: { type: String, trim: true, default: "" },
          publicId: { type: String, trim: true, default: "" },
          category: { type: String, trim: true, default: "" },
          color: { type: String, trim: true, default: "" }
        }
      ],
      default: []
    },
    images: {
      type: [String],
      default: []
    },
    price: {
      type: Number,
      min: 0
    },
    originalPrice: {
      type: Number,
      min: 0,
      default: 0
    },
    stock: {
      type: Number,
      min: 0,
      default: 0
    },
    sizes: {
      type: [String],
      default: []
    },
    colors: {
      type: [String],
      default: []
    },
    isNewArrival: {
      type: Boolean,
      default: false
    },
    isTrending: {
      type: Boolean,
      default: false
    },
    isFeatured: {
      type: Boolean,
      default: false
    },
    salesCount: {
      type: Number,
      min: 0,
      default: 0
    },
    discountPercentage: {
  type: Number,
  min: 0,
  max: 100,
  default: 0
},

rating: {
  type: Number,
  min: 0,
  max: 5,
  default: 0
},

reviewCount: {
  type: Number,
  min: 0,
  default: 0
},

isActive: {
  type: Boolean,
  default: true
}
  },
  {
    timestamps: { createdAt: true, updatedAt: true }
  }
);

productSchema.pre("validate", function setSlug(next) {
  if (!this.slug && this.title) {
    this.slug = createSlug(this.title);
  }

  if (this.slug) {
    this.slug = createSlug(this.slug);
  }

  if ((!this.images || this.images.length === 0) && this.variants?.[0]?.images?.length) {
    this.images = this.variants[0].images;
  }

  if ((this.price === undefined || this.price === null) && this.variants?.[0]?.price !== undefined) {
    this.price = this.variants[0].price;
  }

  if (!this.stock && this.variants?.length) {
    this.stock = this.variants.reduce(
      (total, variant) => total + (variant.sizes || []).reduce((sum, item) => sum + Number(item.stock || 0), 0),
      0
    );
  }

  next();
});

const Product = mongoose.models.Product || mongoose.model("Product", productSchema, "Products");

export default Product;
