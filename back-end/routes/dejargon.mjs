import express from "express";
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

function areValidWordLists(jargonWords, dejargonWords) {
  return (
    Array.isArray(jargonWords) &&
    Array.isArray(dejargonWords) &&
    jargonWords.length > 0 &&
    jargonWords.length === dejargonWords.length &&
    jargonWords.every(
      (word) => typeof word === "string" && word.trim().length > 0
    ) &&
    dejargonWords.every(
      (explanation) =>
        typeof explanation === "string" && explanation.trim().length > 0
    )
  );
}

router.post("/:id", async (req, res) => {
  try {
    const article = await Article.findOne({ arxivId: req.params.id });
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
      !isValidExplanation(result.intermediate) ||
      !areValidWordLists(result.jargonWords, result.dejargonWords)
    ) {
      return res.status(502).json({ error: "Unable to dejargon article" });
    }

    article.dejargoned = {
      isDejargoned: true,
      beginner: result.beginner,
      intermediate: result.intermediate,
      jargonWords: result.jargonWords,
      dejargonWords: result.dejargonWords,
    };
    await article.save();

    return res.json({ dejargoned: article.dejargoned });
  } catch (error) {
    console.error("Failed to dejargon article:", error.message);
    return res.status(500).json({ error: "Unable to dejargon article" });
  }
});

export default router;
