import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchArticles, searchArticles, fetchMoreArticles } from "./mock_data";
import ArticleCard from "./ArticleCard";
import BackButton from "./Back_Button";

const topics = [
  "All",
  "Artificial Intelligence",
  "Human-Computer Interaction",
  "Software Engineering",
  "Cybersecurity & Privacy",
  "Technology & Society",
  "Other",
];
const numArticles = 10;

const Catalog = () => {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchTerm, setSearchTerm] = useState(searchParams.get("q") || "");
  const requestedTopic = searchParams.get("topic");
  const topic = topics.includes(requestedTopic) ? requestedTopic : "All";
  const [page, setPage] = useState(1);
  const [searchingMore, setSearchingMore] = useState(false);
  const [moreError, setMoreError] = useState(null);
  const [searchStats, setSearchStats] = useState(null);
  const [searchOffset, setSearchOffset] = useState(0);
  useEffect(() => {
    setPage(1);
  }, [topic]);

  // on initial load
  useEffect(() => {
    let cancelled = false;

    fetchArticles()
      .then((response) => {
        if (cancelled) return;
        setArticles(response.data);
        setError(null);
      })
      .catch(() => {
        if (cancelled) return;

        setError("Unable to load stored articles. Please try again.");
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setPage(1);
    setSearchOffset(0);
    setMoreError(null);
    setSearchStats(null);
  };
  const handleSearchMore = async () => {
    setSearchingMore(true);
    setMoreError(null);
    setSearchStats(null);

    const limit = 3;

    try {
      const { articles: newArticles, searchStats: stats } =
        await fetchMoreArticles(searchTerm, searchOffset, limit);

      setArticles((previousArticles) => {
        const existingIds = new Set(
          previousArticles.map((article) => article.id)
        );

        const uniqueArticles = newArticles.filter(
          (article) => !existingIds.has(article.id)
        );

        return [...previousArticles, ...uniqueArticles];
      });

      setSearchOffset((previous) => previous + stats.candidatesFound);

      setSearchStats(stats);
    } catch (err) {
      setMoreError("Unable to complete the arXiv search. Please try again.");
    } finally {
      setSearchingMore(false);
    }
  };
  const handleTopicClick = (newTopic) => {
    const params = new URLSearchParams(searchParams);

    if (newTopic === "All") {
      params.delete("topic");
    } else {
      params.set("topic", newTopic);
    }

    setSearchParams(params);
  };

  const handlePageClick = (newPage) => {
    setPage(newPage);
    window.scrollTo(0, 0);
  };

  const results = searchArticles(articles, searchTerm, topic);

  const pageCount = Math.max(1, Math.ceil(results.length / numArticles));
  const firstIndex = (page - 1) * numArticles;
  const articlesOnPage = results.slice(firstIndex, firstIndex + numArticles);

  let message = "";

  if (loading) {
    message = "Loading articles from our database...";
  } else if (error) {
    message = error;
  } else if (results.length === 0) {
    message =
      topic === "All"
        ? "No matching articles in our catalog. Search more to explore arXiv."
        : `No matching articles in the ${topic} category.`;
  } else {
    message = `${results.length} ${
      results.length === 1 ? "article" : "articles"
    } found in our catalog.`;
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
        <h2 className="text-xl font-bold text-purple-600">
          <Link to="/mainpage">Jargonot</Link>
        </h2>
        <Link
          to="/dashboard"
          className="font-semibold text-purple-600 hover:underline"
        >
          My Dashboard
        </Link>
      </header>
      <section className="mt-2 mx-4 flex justify-start">
        <BackButton />
      </section>
      <div className="w-full p-8">
        <h1 className="text-3xl font-bold text-center">Article Catalog</h1>

        <section className="mt-8">
          <label htmlFor="search-box" className="block mb-2 font-medium">
            Search articles
          </label>

          <div className="flex gap-2">
            <input
              type="text"
              id="search-box"
              className="flex-1 border border-gray-300 rounded-lg p-3"
              placeholder="Title, abstract, keyword, or jargon term"
              value={searchTerm}
              onChange={handleSearchChange}
              disabled={searchingMore}
            />

            <button
              type="button"
              className="bg-purple-600 text-white rounded-lg px-4 py-3 disabled:opacity-50"
              onClick={handleSearchMore}
              disabled={searchingMore || loading}
            >
              {searchingMore ? "Searching..." : "Search more"}
            </button>
          </div>

          <div aria-live="polite">
            {searchingMore && (
              <div className="flex items-center justify-center gap-3 py-6">
                <span
                  aria-hidden="true"
                  className="h-6 w-6 animate-spin rounded-full border-4 border-purple-200 border-t-purple-600"
                />
                <p className="text-sm text-gray-600">
                  Searching arXiv and retrieving research articles...
                </p>
              </div>
            )}

            {moreError && (
              <p className="mt-2 text-sm text-red-600">{moreError}</p>
            )}

            {searchStats && (
              <div className="mt-3 border border-gray-200 rounded-lg p-3 text-sm">
                <p className="font-semibold text-gray-700">
                  arXiv search results
                </p>

                {searchStats.candidatesFound === 0 ? (
                  <p className="mt-1 text-gray-500">
                    No further matching papers returned by arXiv.
                  </p>
                ) : (
                  <div className="mt-2 space-y-1 text-gray-600">
                    <p>Papers checked: {searchStats.candidatesFound}</p>

                    <p>Newly imported: {searchStats.newlyStored}</p>

                    <p>Already in database: {searchStats.alreadyStored}</p>

                    {searchStats.htmlUnavailable > 0 && (
                      <p>HTML unavailable: {searchStats.htmlUnavailable}</p>
                    )}

                    {searchStats.excluded > 0 && (
                      <p>Unsupported articles: {searchStats.excluded}</p>
                    )}

                    {searchStats.failed > 0 && (
                      <p className="text-red-600">
                        Retrieval failures: {searchStats.failed}
                      </p>
                    )}

                    {searchStats.newlyStored === 0 && (
                      <p className="mt-2">
                        No new articles imported in this batch.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="mt-4 flex flex-wrap gap-2">
          {topics.map((item) => (
            <button
              key={item}
              type="button"
              className={
                item === topic
                  ? "border border-purple-600 rounded-lg p-3 bg-purple-600 text-white font-semibold"
                  : "border border-gray-300 rounded-lg p-3"
              }
              onClick={() => handleTopicClick(item)}
            >
              {item}
            </button>
          ))}
        </section>

        {message !== "" && (
          <p className="mt-6 text-gray-500 text-center">{message}</p>
        )}

        <section className="mt-6">
          {articlesOnPage.map((article) => (
            <ArticleCard key={article.id} details={article} />
          ))}
        </section>

        <section className="mt-6 flex items-center justify-between">
          <button
            type="button"
            className="border border-gray-300 rounded-lg p-3 disabled:text-gray-300"
            onClick={() => handlePageClick(page - 1)}
            disabled={page <= 1}
          >
            Previous
          </button>
          <p className="text-gray-500">
            Page {page} of {pageCount}
          </p>
          <button
            type="button"
            className="border border-gray-300 rounded-lg p-3 disabled:text-gray-300"
            onClick={() => handlePageClick(page + 1)}
            disabled={page >= pageCount}
          >
            Next
          </button>
        </section>
      </div>
    </div>
  );
};

export default Catalog;
