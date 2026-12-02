import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/database.mjs";
import Article from "../models/Article.mjs";
import selectedPapers from "./selected-papers.mjs";
import { fetchArticleMetadata } from "../services/arxiv.mjs";
import { fetchArticleContent } from "../services/html-extractor.mjs";

async function seedArticles() {
  console.log("Connecting to MongoDB...");

  await connectDB();

  for (const paper of selectedPapers) {
    try {
      const existingArticle = await Article.findOne({
        arxivId: paper.arxivId,
      });

      if (existingArticle) {
        console.log("Article already exists:", existingArticle.title);
        continue;
      }
      const metadata = await fetchArticleMetadata(
        paper.arxivId + paper.version
      );

      const content = await fetchArticleContent(metadata.htmlUrl);

      const articleData = {
        ...metadata,
        ...content,
        arxivId: paper.arxivId,
        topic: paper.topic,
        license: paper.license,
      };

      const savedArticle = await Article.create(articleData);

      console.log("Article saved:", savedArticle.title);
    } catch (err) {
      console.error(`Failed to import article ${paper.arxivId}:`, err.message);
    }
  }
}

try {
  await seedArticles();
} finally {
  await mongoose.disconnect();
}
