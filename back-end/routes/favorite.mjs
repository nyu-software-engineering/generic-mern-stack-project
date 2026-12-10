import { Router } from "express";
import Article from "../models/Article.mjs";
import User from "../models/User.mjs";
import { recommendArticle } from "../recommend.mjs";
import { param, validationResult } from "express-validator";
import authenticateToken from "../middleware/authenticateToken.mjs";


const router = Router();
router.use(authenticateToken);

const loadFavorites = async (userId) => {
  const user = await User.findById(userId).populate("favorites");
  return user?.favorites ?? [];
};

const validateArticleId = [
  param("articleId")
    .matches(/^\d{4}\.\d{4,5}$/)
    .withMessage("Invalid arXiv article id"),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    next();
  },
];

router.get("/", async (req, res) => {
  try {
    const favorites = await loadFavorites(req.user.id);
    return res.json({
      data: favorites.map((article) => ({
        ...article.toObject(),
        id: article.arxivId,
        isFavorite: true,
      })),
    });
  } catch (error) {
    console.error("Failed to load favorites:", error);
    return res.status(500).json({ error: "Unable to load favorites" });
  }
});

router.get("/recommended", async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate("favorites");
    const article = await recommendArticle(
      user?.favorites ?? [],
      user?.favoriteTopics ?? []
    );

    if (!article) {
      return res.status(404).json({ error: "No recommendation available" });
    }

    return res.json({
      data: { ...article.toObject(), id: article.arxivId, isFavorite: false },
    });
  } catch (error) {
    console.error("Failed to get recommendation:", error);
    return res.status(500).json({ error: "Unable to get recommendation" });
  }
});

router.post("/:articleId", validateArticleId, async (req, res) => {
  const { articleId } = req.params;

  const article = await Article.findOne({ arxivId: articleId });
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
  const article = await Article.findOne({ arxivId: req.params.articleId });
  if (!article) return res.status(404).json({ error: "Favourite not found" });

  const user = await User.findById(req.user.id);
  const before = user.favorites.length;
  user.favorites.pull(article._id);

  if (user.favorites.length === before) {
    return res.status(404).json({ error: "Favourite not found" });
  }

  await user.save();
  res.status(204).end();
});

export default router;
