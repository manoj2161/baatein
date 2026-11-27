import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import User from "./models/User.js";
import Post from "./models/Post.js";
import Story from "./models/Story.js";
import dns from "node:dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]);
const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;

const DEMO_PREFIX = "demo_";
const DEMO_PASSWORD = "demo_password_123";

const firstNames = [
  "Aarav",
  "Vivaan",
  "Aditya",
  "Vihaan",
  "Arjun",
  "Reyansh",
  "Krishna",
  "Ishaan",
  "Kabir",
  "Rohan",
  "Ananya",
  "Diya",
  "Aadhya",
  "Saanvi",
  "Myra",
  "Ira",
  "Kiara",
  "Meera",
  "Sara",
  "Tara",
  "Rahul",
  "Karan",
  "Neha",
  "Priya",
  "Simran",
  "Aman",
  "Dev",
  "Ishita",
  "Riya",
  "Yash",
];

const lastNames = [
  "Sharma",
  "Verma",
  "Singh",
  "Kumar",
  "Patel",
  "Malhotra",
  "Mehta",
  "Kapoor",
  "Gupta",
  "Reddy",
];

const captions = [
  "A little moment from today.",
  "Collecting memories, one day at a time.",
  "Somewhere I would rather be.",
  "Keeping things simple.",
  "A day worth remembering.",
  "Finding beauty in ordinary moments.",
  "Good times and better memories.",
  "Just enjoying the moment.",
  "A little update from my world.",
  "Life lately.",
  "Weekend scenes.",
  "Another page in the story.",
];

const commentTexts = [
  "This looks amazing!",
  "Love this!",
  "Great picture.",
  "Where is this?",
  "Absolutely beautiful.",
  "Nice one!",
  "Looks like a great day.",
  "This is awesome.",
  "Love the vibes.",
  "Great shot!",
];

const pick = (array) => array[Math.floor(Math.random() * array.length)];

const randomNumber = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const sampleUnique = (array, count) => {
  const shuffled = [...array].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
};

async function seedDatabase() {
  if (!MONGO_URI) {
    throw new Error("MONGO_URI or MONGODB_URI is missing from backend/.env");
  }

  await mongoose.connect(MONGO_URI);

  // Safety check: never seed a database other than baatein_dev.
  if (mongoose.connection.name !== "baatein_dev") {
    throw new Error(
      `Safety check failed. Connected database: "${mongoose.connection.name}". Expected "baatein_dev". No data was changed.`,
    );
  }

  console.log("Connected to baatein_dev.");

  // Remove only data belonging to previously generated demo accounts.
  const oldDemoUsers = await User.find({
    username: { $regex: /^demo_/ },
  }).select("_id");

  const oldDemoIds = oldDemoUsers.map((user) => user._id);

  if (oldDemoIds.length > 0) {
    await Post.deleteMany({ user: { $in: oldDemoIds } });
    await Story.deleteMany({ user: { $in: oldDemoIds } });

    // Remove old demo IDs from relationships belonging to other users.
    await User.updateMany(
      {},
      {
        $pull: {
          followers: { $in: oldDemoIds },
          following: { $in: oldDemoIds },
        },
      },
    );

    await User.deleteMany({ _id: { $in: oldDemoIds } });
  }

  console.log("Previous demo data cleaned.");

  const hashedPassword = await bcrypt.hash(DEMO_PASSWORD, 10);

  // Create 30 demo users.
  const userData = firstNames.map((firstName, index) => {
    const lastName = pick(lastNames);
    const username = `${DEMO_PREFIX}${firstName.toLowerCase()}${index + 1}`;

    return {
      username,
      fullName: `${firstName} ${lastName}`,
      email: `${username}@example.com`,
      emailVerified: true,
      password: hashedPassword,
      bio: pick([
        "Living life one day at a time.",
        "Photography and good memories.",
        "Exploring the world.",
        "Keeping it real.",
        "Making every moment count.",
        "Just here to connect.",
        "Creating my own story.",
        "Dream big. Stay focused.",
      ]),
      profilePicture: `https://i.pravatar.cc/300?img=${index + 1}`,
    };
  });

  const users = await User.insertMany(userData);

  console.log(`Created ${users.length} demo users.`);

  // Give each user random followers and following.
  for (const user of users) {
    const otherUsers = users.filter(
      (otherUser) => !otherUser._id.equals(user._id),
    );

    const following = sampleUnique(otherUsers, randomNumber(3, 12));

    const followers = sampleUnique(otherUsers, randomNumber(3, 12));

    user.following = following.map((person) => person._id);
    user.followers = followers.map((person) => person._id);

    await user.save();
  }

  console.log("Created random follower/following relationships.");

  // Create 100 image posts.
  const postData = [];

  for (let index = 1; index <= 100; index++) {
    const owner = pick(users);

    const availableLikers = users.filter((user) => !user._id.equals(owner._id));

    const likes = sampleUnique(availableLikers, randomNumber(0, 15)).map(
      (user) => user._id,
    );

    const commentCount = randomNumber(0, 4);

    const comments = Array.from({ length: commentCount }, () => ({
      user: pick(users)._id,
      text: pick(commentTexts),
    }));

    postData.push({
      user: owner._id,
      caption: pick(captions),
      mediaUrl: `https://picsum.photos/seed/baatein_post_${index}/1080/1080`,
      mediaType: "image",
      publicId: `demo_post_${index}`,
      likes,
      comments,
    });
  }

  await Post.insertMany(postData);

  console.log("Created 100 image posts with random likes and comments.");

  // Create 15 stories.
  const storyData = [];

  for (let index = 1; index <= 15; index++) {
    const owner = pick(users);

    storyData.push({
      user: owner._id,
      mediaUrl: `https://picsum.photos/seed/baatein_story_${index}/1080/1920`,
      mediaType: "image",
      publicId: `demo_story_${index}`,
      audience: "followers",
      viewers: sampleUnique(
        users.filter((user) => !user._id.equals(owner._id)),
        randomNumber(0, 8),
      ).map((user) => ({
        user: user._id,
        viewedAt: new Date(),
      })),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
  }

  await Story.insertMany(storyData);

  console.log("Created 15 stories.");

  console.log("\nSeeding completed successfully.");
  console.log("Database: baatein_dev");
  console.log(`Users: ${users.length}`);
  console.log(`Posts: ${postData.length}`);
  console.log(`Stories: ${storyData.length}`);

  await mongoose.disconnect();
}

seedDatabase().catch(async (error) => {
  console.error("\nSeeding failed:", error.message);

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  process.exitCode = 1;
});
