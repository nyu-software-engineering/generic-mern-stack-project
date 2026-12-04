import express from "express";
import { getArticlesFromDB } from "../articles-data.mjs";
import { retrieveArticle } from "../services/article-retrieval.mjs";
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
export default router;
