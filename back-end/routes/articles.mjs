import express from "express";
import {
  getArticlesFromDB,
  getArticleById,
  getTopicsFromDB,
} from "../articles-data.mjs";
import { retrieveArticle } from "../services/article-retrieval.mjs";
import { searchAvailableArticles } from "../services/article-search.mjs";
import { sendIssueReportEmail } from "../services/email.mjs";
import authenticateToken from "../middleware/authenticateToken.mjs";

const router = express.Router();
router.get("/", async (req, res) => {
  try {
    const articles = await getArticlesFromDB();

    return res.json({ articles: articles });
  } catch (err) {
    console.error(err.message);
    return res.status(503).json({
      error: "Articles are not available",
    });
  }
});

router.get("/search", async (req, res) => {
  const { q = "" } = req.query;

  const start = Number(req.query.start ?? 0);
  const limit = Number(req.query.limit ?? 3);

  if (
    typeof q !== "string" ||
    !Number.isInteger(start) ||
    start < 0 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 10
  ) {
    return res.status(400).json({
      error: "Invalid search parameters",
    });
  }

  try {
    const result = await searchAvailableArticles(q, start, limit);

    return res.json(result);
  } catch (err) {
    console.error(err.message);

    return res.status(503).json({
      error: "Unable to search articles",
    });
  }
});

router.get("/topics", async (req, res) => {
  try {
    const topics = await getTopicsFromDB();

    return res.json({ topics: topics });
  } catch (err) {
    console.error(err.message);
    return res.status(503).json({
      error: "Topics are not available",
    });
  }
});

router.get("/:id", async (req, res) => {
  const { id } = req.params;

  if (!/^\d{4}\.\d{4,5}$/.test(id)) {
    return res.status(400).json({
      error: "Invalid arXiv article ID",
    });
  }

  try {
    const article = await retrieveArticle(id);

    return res.json(article);
  } catch (err) {
    console.error(err.message);

    return res.status(503).json({
      error: "Unable to retrieve article",
    });
  }
});

router.post("/:id/report", authenticateToken, async (req, res) => {
  const body = req.body || {};
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (message === "") {
    return res.status(400).json({ error: "Please describe the issue" });
  }
  if (message.length > 500) {
    return res
      .status(400)
      .json({ error: "Please keep it under 500 characters" });
  }

  try {
    const article = await getArticleById(req.params.id);
    if (!article) {
      return res.status(404).json({ error: "Article not found" });
    }

    await sendIssueReportEmail(
      article.arxivId,
      article.title,
      message,
      req.user.email,
    );

    return res.json({ message: "Thanks! Your report was sent." });
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({
      error: "Could not send your report, please try again",
    });
  }
});

export default router;
