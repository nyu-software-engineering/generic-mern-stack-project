import express from "express";
import { getArticlesFromDB, getArticleById } from "../articles-data.mjs";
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
