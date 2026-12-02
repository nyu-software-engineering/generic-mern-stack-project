import express from "express";
import { getArticles } from "../articles-data.mjs";
import Article from "../models/Article.mjs";
import { dejargonArticle } from "../dejargon-llm.mjs";

const router = express.Router();
const explanationFields = ["whatHappened", "whyItMatters", "goDeeper"];

function isValidExplanation(level) {
  return (
    level !== null &&
    typeof level === "object" &&
    explanationFields.every(
      (field) =>
        typeof level[field] === "string" && level[field].trim().length > 0
    )
  );
}

router.post("/:id", async (req, res) => {
  let listedArticle;
  try {
    listedArticle = getArticles().find(
      (item) => String(item.id) === req.params.id
    );
  } catch (error) {
    return res.status(503).json({ error: "Articles are not available" });
  }

  if (!listedArticle) {
    return res.status(404).json({ error: "Article not found" });
  }

  try {
    const article = await Article.findOne({ title: listedArticle.title });
    if (!article) {
      return res.status(404).json({ error: "Article not found" });
    }

    let result;
    try {
      result = JSON.parse(await dejargonArticle(article));
    } catch (error) {
      return res.status(502).json({ error: "Unable to dejargon article" });
    }

    if (
      !result ||
      typeof result !== "object" ||
      !isValidExplanation(result.beginner) ||
      !isValidExplanation(result.intermediate)
    ) {
      return res.status(502).json({ error: "Unable to dejargon article" });
    }

    article.dejargoned = {
      isDejargoned: true,
      beginner: result.beginner,
      intermediate: result.intermediate,
    };
    await article.save();

    return res.json({ dejargoned: article.dejargoned });
  } catch (error) {
    console.error("Failed to dejargon article:", error.message);
    return res.status(500).json({ error: "Unable to dejargon article" });
  }
});

export default router;
