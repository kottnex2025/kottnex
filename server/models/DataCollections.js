import mongoose from "mongoose";

const passthroughSchema = new mongoose.Schema({}, { strict: false, timestamps: true });
const singletonSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  { timestamps: true }
);

export const UserRecord = mongoose.models.UserRecord || mongoose.model("UserRecord", passthroughSchema, "Users");
export const OrderRecord = mongoose.models.OrderRecord || mongoose.model("OrderRecord", passthroughSchema, "Orders");
export const ReviewRecord = mongoose.models.ReviewRecord || mongoose.model("ReviewRecord", passthroughSchema, "Reviews");
export const CouponRecord = mongoose.models.CouponRecord || mongoose.model("CouponRecord", passthroughSchema, "coupons");
export const ReturnRecord = mongoose.models.ReturnRecord || mongoose.model("ReturnRecord", passthroughSchema, "returns");
export const AdminSettingRecord =
  mongoose.models.AdminSettingRecord || mongoose.model("AdminSettingRecord", singletonSchema, "adminsettings");
