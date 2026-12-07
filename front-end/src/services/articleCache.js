import axios from "axios";

const articleCache = new Map();
const articleRequests = new Map();
const maxCachedArticles = 20;

export function getArticle(id) {
  const cachedArticle = articleCache.get(id);
  if (cachedArticle) {
    articleCache.delete(id);
    articleCache.set(id, cachedArticle);
    return Promise.resolve(cachedArticle);
  }

  const cachedRequest = articleRequests.get(id);
  if (cachedRequest) {
    return cachedRequest;
  }

  const request = axios
    .get(`/api/articles/${encodeURIComponent(id)}`)
    .then(({ data }) => {
      articleCache.set(id, data);
      if (articleCache.size > maxCachedArticles) {
        articleCache.delete(articleCache.keys().next().value);
      }
      return data;
    })
    .finally(() => {
      if (articleRequests.get(id) === request) {
        articleRequests.delete(id);
      }
    });

  articleRequests.set(id, request);
  return request;
}

export function invalidateArticle(id) {
  articleCache.delete(id);
}
