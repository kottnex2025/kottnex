import dotenv from "dotenv";
import mongoose from "mongoose";
import Product from "../server/models/Product.js";

dotenv.config({ path: "server/.env" });

try {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10_000 });

  const summary = await Product.aggregate([
    {
      $group: {
        _id: { status: "$status", visibility: "$visibility" },
        count: { $sum: 1 },
        stock: { $sum: "$stock" }
      }
    }
  ]);

  console.log(JSON.stringify({ total: await Product.countDocuments(), summary }, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
