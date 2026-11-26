import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/User.js";

async function removeSeedUsers() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing.");
    }

    if (
      process.env.NODE_ENV === "production" &&
      process.env.SEED_ALLOW_PRODUCTION !== "true"
    ) {
      throw new Error("Production database protection is enabled.");
    }

    await mongoose.connect(process.env.MONGO_URI);

    const result = await User.deleteMany({
      username: /^baatein_seed_\d{3}$/,
      email: /^baatein\.seed\.\d{3}@example\.com$/,
    });

    console.log(`Removed ${result.deletedCount} seeded users.`);
  } catch (error) {
    console.error("Cleanup failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

removeSeedUsers();
