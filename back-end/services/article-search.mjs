import { searchArticles } from "./arxiv.mjs";
import { retrieveArticle } from "./article-retrieval.mjs";

export async function searchAvailableArticles(
  query = "",
  start = 0,
  maxResults = 10
) {
  const articles = await searchArticles(query, start, maxResults);

  const availableArticles = [];

  for (const article of articles) {
    let savedArticle;

    try {
      savedArticle = await retrieveArticle(article.arxivId, article);
    } catch (err) {
      console.error(
        `Unable to import article ${article.arxivId}:`,
        err.message
      );
      continue;
    }

    const { body, bodyHTML, ...summary } = savedArticle;

    availableArticles.push(summary);
  }

  return availableArticles;
}
