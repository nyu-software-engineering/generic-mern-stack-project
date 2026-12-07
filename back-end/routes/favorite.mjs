import { Router } from "express";
import { getArticles } from "../articles-data.mjs";
import Article from "../models/Article.mjs";
import User from "../models/User.mjs";


const router = Router();

const loadFavorites = async (userId) => {
  const user = await User.findById(userId).populate("favorites");
  return user?.favorites ?? [];
};

router.get("/", async (req, res) => {
  res.json({ data: await loadFavorites(req.user.id) });
});

router.post("/:articleId", async (req, res) => {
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

router.delete("/:articleId", async (req, res) => {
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