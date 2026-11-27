import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

import {
  createStory,
  getStories,
  getScheduledStories,
  deleteStory,
  viewStory,
  getStoryViewers,
} from "../controllers/storyController.js";

const router = express.Router();

router.use(authMiddleware);

// Create or schedule a story
router.post("/", upload.single("media"), createStory);

// Get published stories
router.get("/", getStories);

// Get your scheduled stories
router.get("/scheduled", getScheduledStories);

// Record a story view
router.post("/:storyId/view", viewStory);

// Get story viewers (owner only)
router.get("/:storyId/viewers", getStoryViewers);

// Delete a story or cancel a scheduled story
router.delete("/:storyId", deleteStory);

export default router;
