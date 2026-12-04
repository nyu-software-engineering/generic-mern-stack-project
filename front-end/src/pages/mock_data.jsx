import axios from "axios";

const fetchArticles = () => {
  return axios
    .get("/api/articles")
    .then((response) => ({ ...response, data: response.data.articles }));
  // return axios.get(url) // returns a promise, use .data
};

const fetchMoreArticles = (searchTerm, start = 0, limit = 3) => {
  return axios
    .get("/api/articles/search", {
      params: {
        q: searchTerm,
        start: start,
        limit: limit,
      },
    })
    .then((response) => ({
      ...response,
      data: response.data.articles,
    }));
};

const findArticleById = (articles, id) => {
  return articles.find((article) => String(article.id) === String(id));
};

// search if title, keywords or jargon terms contain searchTerm. topic is selected using buttons
const searchArticles = (articles, searchTerm, topic) => {
  const term = (searchTerm || "").trim().toLowerCase();

  return articles.filter((article) => {
    if (topic && topic !== "All" && article.topic !== topic) {
      return false;
    }

    if (term === "") {
      return true;
    }

    const matches = (text) => (text || "").toLowerCase().includes(term);

    const titleMatches = matches(article.title);

    const abstractMatches = matches(article.abstract);

    const keywordMatches = (article.keywords ?? []).some((keyword) =>
      matches(keyword)
    );

    const jargonMatches = (article.jargon ?? []).some((item) =>
      matches(item.term)
    );

    return titleMatches || abstractMatches || keywordMatches || jargonMatches;
  });
};

export { fetchArticles, findArticleById, searchArticles, fetchMoreArticles };
