import express from "express";
import { getArticlesFromDB, getArticleById } from "../articles-data.mjs";
import { searchAvailableArticles } from "../services/article-search.mjs";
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
    const articles = await searchAvailableArticles(q, start, limit);

    return res.json({ articles: articles });
  } catch (err) {
    console.error(err.message);

    return res.status(503).json({
      error: "Unable to search articles",
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const article = await getArticleById(req.params.id);
    if (!article) {
      return res.status(404).json({
        error: "Article not found",
      });
    }

    return res.json(article);
  } catch (err) {
    console.error(err.message);
    return res.status(503).json({
      error: "Articles are not available",
    });
  }
});

export default router;
