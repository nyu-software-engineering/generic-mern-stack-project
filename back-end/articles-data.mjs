import axios from "axios";
import Article from "./models/Article.mjs";
let articles;
let initialization;

export function initializeArticles() {
  if (!initialization) {
    initialization = fetchArticles();
  }

  return initialization;
}

export function getArticles() {
  if (!initialization || !articles) {
    throw new Error("Still waiting for articles from Mockaroo.");
  }
  return articles;
}

async function fetchArticles() {
  const apiKey = process.env.MOCKAROO_API_KEY;
  const apiUrl = process.env.MOCKAROO_API_URL;
  if (!apiKey || !apiUrl) {
    throw new Error("Mockaroo configuration is missing");
  }

  try {
    const response = await axios.get(apiUrl, {
      params: {
        key: apiKey,
      },
    });
    articles = response.data;
    console.log("Successfully got data from Mockaroo.");
    return articles;
  } catch (err) {
    throw new Error("Unable to retrieve articles from Mockaroo", {
      cause: err,
    });
  }
}

export async function getArticlesFromDB() {
  const articles = await Article.find({
    arxivId: /^\d{4}\.\d{4,5}$/,
  })
    .select("-body -bodyHTML")
    .lean();

  return articles.map((article) => ({
    ...article,
    id: article.arxivId,
  }));
}

export async function getArticleById(id) {
  const article = await Article.findOne({
    arxivId: id,
  }).lean();

  if (!article) {
    return null;
  }

  return {
    ...article,
    id: article.arxivId,
  };
}

export async function getTopicsFromDB() {
  const topics = await Article.distinct("topic", {
    arxivId: /^\d{4}\.\d{4,5}$/,
  });

  return topics.sort();
}
