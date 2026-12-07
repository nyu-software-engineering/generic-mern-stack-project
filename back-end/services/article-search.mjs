import { searchArticles } from "./arxiv.mjs";
import { retrieveArticle } from "./article-retrieval.mjs";
import Article from "../models/Article.mjs";

export async function searchAvailableArticles(
  query = "",
  start = 0,
  maxResults = 10
) {
  const articles = await searchArticles(query, start, maxResults);
  const availableArticles = [];

  const searchStats = {
    candidatesFound: articles.length,
    alreadyStored: 0,
    newlyStored: 0,
    excluded: 0,
    htmlUnavailable: 0,
    failed: 0,
  };

  for (const article of articles) {
    if (!/^\d{4}\.\d{4,5}$/.test(article.arxivId)) {
      searchStats.excluded++;
      continue;
    }

    try {
      const existingArticle = await Article.exists({
        arxivId: article.arxivId,
      });

      const savedArticle = await retrieveArticle(article.arxivId, article);

      if (existingArticle) {
        searchStats.alreadyStored++;
      } else {
        searchStats.newlyStored++;
      }

      const { body, bodyHTML, ...summary } = savedArticle;
      availableArticles.push(summary);
    } catch (err) {
      if (err.message === "Article has unsupported HTML content") {
        searchStats.excluded++;
      } else if (
        err.response?.status === 404 ||
        err.message === "Full article content is not available" ||
        err.message === "Article contains no readable text"
      ) {
        searchStats.htmlUnavailable++;
      } else {
        searchStats.failed++;
      }

      console.error(
        `Unable to import article ${article.arxivId}:`,
        err.message
      );
    }
  }

  return {
    articles: availableArticles,
    searchStats,
  };
}
