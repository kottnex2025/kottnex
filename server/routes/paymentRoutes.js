import { Router } from "express";
import { requireAuth } from "../src/middleware/authMiddleware.js";
import { createRazorpayOrder, getRazorpayConfig, verifyRazorpayPayment } from "../controllers/paymentController.js";

const router = Router();
router.get("/config", getRazorpayConfig);
router.post("/create-order", requireAuth, createRazorpayOrder);
router.post("/verify", requireAuth, verifyRazorpayPayment);

export default router;
