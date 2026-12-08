import { Router } from "express";
import { getArticles } from "../articles-data.mjs";
import Article from "../models/Article.mjs";
import User from "../models/User.mjs";
import { recommendArticle } from "../recommend.mjs";
import { param, validationResult } from "express-validator";


const router = Router();

const loadFavorites = async (userId) => {
  const user = await User.findById(userId).populate("favorites");
  return user?.favorites ?? [];
};

const validateArticleId = [
  param("articleId")
    .isMongoId()
    .withMessage("Invalid article id"),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    next();
  },
];

router.get("/recommended", async (req, res) => {
  const favorites = await loadFavorites(req.user.id);
  const article = await recommendArticle(favorites);

  if (!article) {
    return res.status(404).json({ error: "No recommendation available" });
  }

  res.json({ data: { ...article.toObject(), isFavorite: false } });
});

router.post("/:articleId", validateArticleId, async (req, res) => {
  const { articleId } = req.params;

  const article = await Article.findById(articleId);
  if (!article) return res.status(404).json({ error: "Article not found" });

  const user = await User.findById(req.user.id);
  if (user.favorites.some((id) => id.equals(article._id))) {
    return res.status(409).json({ error: "Already a favourite" });
  }

  user.favorites.push(article._id);
  await user.save();
  res.status(201).json({ data: await loadFavorites(req.user.id) });
});

router.delete("/:articleId", validateArticleId, async (req, res) => {
  const user = await User.findById(req.user.id);
  const before = user.favorites.length;
  user.favorites.pull(req.params.articleId);

  if (user.favorites.length === before) {
    return res.status(404).json({ error: "Favourite not found" });
  }

  await user.save();
  res.status(204).end();
});

export default router;