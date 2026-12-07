import axios from "axios";

const fetchArticles = () => {
  return axios.get("/api/articles").then((response) => ({
    ...response,
    data: response.data.articles,
  }));
};

const fetchMoreArticles = async (searchTerm, start = 0, limit = 3) => {
  const response = await axios.get("/api/articles/search", {
    params: {
      q: searchTerm,
      start,
      limit,
    },
  });

  return response.data;
};

const findArticleById = (articles, id) => {
  return articles.find((article) => String(article.id) === String(id));
};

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

export { fetchArticles, fetchMoreArticles, findArticleById, searchArticles };
