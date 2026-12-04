import { searchArticles } from "./arxiv.mjs";
import { checkHTMLAvailability } from "./html-extractor.mjs";

export async function searchAvailableArticles(
  query = "",
  start = 0,
  maxResults = 10
) {
  const articles = await searchArticles(query, start, maxResults);

  const availableArticles = [];

  for (const article of articles) {
    const available = await checkHTMLAvailability(article.htmlUrl);

    if (available) {
      availableArticles.push(article);
    }
  }

  return availableArticles;
}
