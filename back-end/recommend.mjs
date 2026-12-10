import Article from "./models/Article.mjs";

export async function recommendArticle(favorites, favoriteTopics = []) {
  const favoriteIds = favorites.map((f) => f._id);

  const candidates = await Article.find({ _id: { $nin: favoriteIds } });
  if (candidates.length === 0) return null;

  const preferredTopics = new Set(favoriteTopics);
  const topicCandidates = candidates.filter((article) =>
    preferredTopics.has(article.topic)
  );
  const recommendationPool = topicCandidates.length > 0 ? topicCandidates : candidates;

  const topicCounts = new Map();
  const favTags = new Set();

  for (const f of favorites) {
    topicCounts.set(f.topic, (topicCounts.get(f.topic) ?? 0) + 1);
    (f.tags ?? []).forEach((t) => favTags.add(t));
  }

  const score = (article) => {
    let s = topicCounts.get(article.topic) ?? 0;
    s += (article.tags ?? []).filter((t) => favTags.has(t)).length * 2;
    return s + Math.random();
  };

  return recommendationPool
    .map((article) => ({ article, score: score(article) }))
    .sort((a, b) => b.score - a.score)[0].article;
}
