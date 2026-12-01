import express from "express";
import {
  createProduct,
  deleteProduct,
  getProductBySlug,
  getProducts,
  updateProduct
} from "../controllers/productController.js";
import { optionalAuth, requireAdmin, requireAuth } from "../src/middleware/authMiddleware.js";

const router = express.Router();

router.post("/", requireAuth, requireAdmin, createProduct);
router.get("/", optionalAuth, getProducts);
router.get("/:slug", optionalAuth, getProductBySlug);
router.put("/:id", requireAuth, requireAdmin, updateProduct);
router.delete("/:id", requireAuth, requireAdmin, deleteProduct);

export default router;


