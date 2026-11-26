import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import dns from "node:dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]);
const TOTAL_USERS = 50;
const PASSWORD = "BaateinTest123!";

const bios = [
  "Living life one day at a time.",
  "Developer | Learner | Explorer",
  "Creating memories and sharing moments.",
  "Coffee, code, and creativity.",
  "Just here to connect with people.",
  "Learning something new every day.",
  "Making the most of every moment.",
  "Dream big. Work hard. Stay humble.",
];

const statuses = [
  "Available",
  "Busy",
  "Exploring",
  "Working on something new",
  "Taking a break",
  "Living in the moment",
];

const firstNames = [
  "Aarav",
  "Arjun",
  "Rohan",
  "Rahul",
  "Karan",
  "Aditya",
  "Priya",
  "Ananya",
  "Neha",
  "Simran",
  "Ishita",
  "Aisha",
  "Kabir",
  "Dev",
  "Meera",
  "Sahil",
  "Nisha",
  "Varun",
  "Ishaan",
  "Diya",
];

const lastNames = [
  "Sharma",
  "Verma",
  "Singh",
  "Kumar",
  "Patel",
  "Mehta",
  "Malhotra",
  "Gupta",
  "Kapoor",
  "Joshi",
];

const randomItem = (array) => array[Math.floor(Math.random() * array.length)];

const generateUsers = () =>
  Array.from({ length: TOTAL_USERS }, (_, index) => {
    const number = String(index + 1).padStart(3, "0");

    return {
      username: `baatein_seed_${number}`,
      email: `baatein.seed.${number}@example.com`,
      fullName: `${randomItem(firstNames)} ${randomItem(lastNames)}`,
      bio: randomItem(bios),
      status: randomItem(statuses),
      isDeleted: false,
      privacySettings: {
        privateAccount: Math.random() < 0.2,
        hideFollowersList: false,
        hideFollowingList: false,
        hideFromSearch: false,
      },
    };
  });

async function seedUsers() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing from your .env file.");
    }

    if (
      process.env.NODE_ENV === "production" &&
      process.env.SEED_ALLOW_PRODUCTION !== "true"
    ) {
      throw new Error(
        "Seeding stopped: production database protection is enabled.",
      );
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected.");

    const usersToSeed = generateUsers();

    const usernames = usersToSeed.map((user) => user.username);
    const emails = usersToSeed.map((user) => user.email);

    const existingUsers = await User.find({
      $or: [{ username: { $in: usernames } }, { email: { $in: emails } }],
    }).select("username email");

    const existingByUsername = new Set(
      existingUsers.map((user) => user.username),
    );

    const usernameByEmail = new Map(
      existingUsers.map((user) => [user.email, user.username]),
    );

    for (const user of usersToSeed) {
      const existingUsername = usernameByEmail.get(user.email);

      if (existingUsername && existingUsername !== user.username) {
        throw new Error(
          `Email ${user.email} already belongs to another account.`,
        );
      }
    }

    const newUsers = usersToSeed.filter(
      (user) => !existingByUsername.has(user.username),
    );

    const hashedPassword = await bcrypt.hash(PASSWORD, 10);

    if (newUsers.length > 0) {
      await User.insertMany(
        newUsers.map((user) => ({
          ...user,
          password: hashedPassword,
        })),
      );
    }

    // Fetch all seeded accounts, including accounts from previous runs.
    const seededUsers = await User.find({
      username: { $in: usernames },
    }).select("_id username");

    const userIds = seededUsers.map((user) => user._id);

    const relationships = new Map();

    for (const user of seededUsers) {
      relationships.set(user._id.toString(), {
        following: [],
        followers: [],
      });
    }

    // Generate five following relationships per user.
    for (let i = 0; i < seededUsers.length; i++) {
      const currentUser = seededUsers[i];

      for (let j = 1; j <= 5; j++) {
        const targetUser = seededUsers[(i + j) % seededUsers.length];

        if (currentUser._id.equals(targetUser._id)) continue;

        relationships
          .get(currentUser._id.toString())
          .following.push(targetUser._id);

        relationships
          .get(targetUser._id.toString())
          .followers.push(currentUser._id);
      }
    }

    const operations = seededUsers.map((user) => {
      const relation = relationships.get(user._id.toString());

      return {
        updateOne: {
          filter: { _id: user._id },
          update: {
            $set: {
              following: relation.following,
              followers: relation.followers,
            },
          },
        },
      };
    });

    if (operations.length > 0) {
      await User.bulkWrite(operations);
    }

    console.log("--------------------------------");
    console.log("User seeding completed.");
    console.log(`New users created: ${newUsers.length}`);
    console.log(`Total seeded users: ${seededUsers.length}`);
    console.log("Following relationships: generated");
    console.log("--------------------------------");
    console.log(`Login password: ${PASSWORD}`);
    console.log("Example email: baatein.seed.001@example.com");
    console.log("Example username: baatein_seed_001");
  } catch (error) {
    console.error("Seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedUsers();
