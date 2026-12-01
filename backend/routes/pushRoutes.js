import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";

import {
  registerPushToken,
  removePushToken,
} from "../controllers/pushController.js";

const router = express.Router();

router.use(authMiddleware);

router.post("/register", registerPushToken);
router.delete("/remove", removePushToken);

export default router;
