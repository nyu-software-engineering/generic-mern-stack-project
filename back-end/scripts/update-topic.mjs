import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/database.mjs";
import Article from "../models/Article.mjs";
import User from "../models/User.mjs";
import { mapArticleTopic } from "../services/category-mapper.mjs";
import { getTopicsFromDB } from "../articles-data.mjs";

// one time fix to fix topics
async function updateTopics() {
  console.log("Connecting to MongoDB...");
  await connectDB();

  const articles = await Article.find()
    .select("arxivId topic arxivCategories")
    .lean();
  let articlesChanged = 0;

  for (const article of articles) {
    const newTopic = mapArticleTopic(article.arxivCategories || []);

    if (newTopic !== article.topic) {
      await Article.updateOne({ _id: article._id }, { topic: newTopic });
      console.log(`${article.arxivId}: "${article.topic}" -> "${newTopic}"`);
      articlesChanged++;
    }
  }
  console.log(`Updated ${articlesChanged} of ${articles.length} articles`);

  const topics = await getTopicsFromDB();
  const users = await User.find().select("favoriteTopics").lean();
  let usersChanged = 0;

  for (const user of users) {
    const favoriteTopics = user.favoriteTopics || [];
    const keptTopics = favoriteTopics.filter((topic) => topics.includes(topic));

    if (keptTopics.length !== favoriteTopics.length) {
      await User.updateOne({ _id: user._id }, { favoriteTopics: keptTopics });
      usersChanged++;
    }
  }
  console.log(`Removed old favourite topics from ${usersChanged} users`);
}

try {
  await updateTopics();
} finally {
  await mongoose.disconnect();
}
