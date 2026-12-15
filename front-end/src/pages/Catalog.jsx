import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchArticles, fetchMoreArticles, searchArticles } from "./mock_data";
import ArticleCard from "./ArticleCard";
import BackButton from "./Back_Button";
import useFavorites from "../hooks/useFavorites";
import Navbar from "./Navbar";
const numArticles = 10;
let cachedArticles = null;

const Catalog = () => {
  const [articles, setArticles] = useState(cachedArticles ?? []);
  const [loading, setLoading] = useState(cachedArticles === null);
  const [error, setError] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const topicNames = [...new Set(articles.map((article) => article.topic))];
  topicNames.sort();
  const topics = ["All", ...topicNames];

  const searchTerm = searchParams.get("q") || "";
  const requestedTopic = searchParams.get("topic");
  const topic = topics.includes(requestedTopic) ? requestedTopic : "All";
  const [page, setPage] = useState(1);
  const [searchingMore, setSearchingMore] = useState(false);
  const [moreError, setMoreError] = useState(null);
  const [searchStats, setSearchStats] = useState(null);
  const [searchOffset, setSearchOffset] = useState(0);
  const { favoriteIds, toggle } = useFavorites();

  useEffect(() => {
    setPage(1);
  }, [topic]);

  // on initial load
  useEffect(() => {
    let cancelled = false;

    fetchArticles()
      .then((response) => {
        if (cancelled) return;

        cachedArticles = response.data;
        setArticles(response.data);
        setError(null);
      })
      .catch(() => {
        if (cancelled) return;

        if (cachedArticles === null) {
          setError("Unable to load articles. Please try again.");
        }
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

  useEffect(() => {
    if (!loading && !error) {
      cachedArticles = articles;
    }
  }, [articles, loading, error]);
  const handleSearchChange = (e) => {
    const params = new URLSearchParams(searchParams);

    if (e.target.value) {
      params.set("q", e.target.value);
    } else {
      params.delete("q");
    }

    setSearchParams(params, { replace: true });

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

  const pageCount = Math.ceil(results.length / numArticles);
  const firstIndex = (page - 1) * numArticles;
  const articlesOnPage = results.slice(firstIndex, firstIndex + numArticles);

  let message = "";

  if (loading) {
    message = "Loading articles from our database...";
  } else if (error) {
    message = error;
  } else if (results.length === 0 && !searchingMore) {
    message =
      "No matching articles found in our database. Click 'Search more' to discover additional research papers from arXiv.";
  }

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-12 pb-12 text-left">
        <div className="pt-5">
          <BackButton />
        </div>

        {/* Page heading */}
        <section className="pt-6 pb-8">
          <h1 className="!m-0 !text-5xl tracking-tight">Explore research.</h1>

          <p className="!mt-3 font-serif text-lg italic text-[var(--text)]">
            Discover papers across the subjects that interest you.
          </p>
        </section>

        {/* Search */}
        <section className="mb-8">
          <label htmlFor="search-box" className="sr-only">
            Search articles
          </label>

          <div className="flex items-center gap-3 border border-[var(--text)] bg-white p-1 pl-4">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>

            <input
              type="text"
              id="search-box"
              className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none"
              placeholder="Title, abstract, keyword, or jargon term"
              value={searchTerm}
              onChange={handleSearchChange}
              disabled={searchingMore}
            />

            <button
              type="button"
              className="bg-[var(--text-h)] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[var(--accent)] disabled:opacity-50"
              onClick={handleSearchMore}
              disabled={searchingMore || loading}
            >
              {searchingMore ? "Searching..." : "Search more"}
            </button>
          </div>

          {/* Search feedback */}
          <div aria-live="polite">
            {searchingMore && (
              <div className="mt-4 flex items-center gap-4 border border-[var(--border)] bg-[var(--surface-secondary)] p-5">
                <span
                  aria-hidden="true"
                  className="h-6 w-6 shrink-0 animate-spin rounded-full border-2 border-[var(--accent-border)] border-t-[var(--accent)]"
                />

                <div>
                  <p className="text-sm font-semibold">
                    Searching arXiv for research papers...
                  </p>

                  <p className="!mt-1 text-xs leading-relaxed text-[var(--text)]">
                    We are retrieving, processing and importing compatible
                    research papers into our database. This may take a moment.
                  </p>
                </div>
              </div>
            )}

            {moreError && (
              <p className="!mt-3 text-sm text-[var(--accent)]">{moreError}</p>
            )}

            {searchStats && (
              <div className="mt-4 border border-[var(--border)] bg-[var(--surface-secondary)] p-5 text-sm">
                <p className="font-bold uppercase tracking-wider text-[var(--accent)]">
                  arXiv search results
                </p>

                {searchStats.candidatesFound === 0 ? (
                  <p className="!mt-3 text-[var(--text)]">
                    No further matching papers returned by arXiv.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2 text-[var(--text)]">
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
                      <p className="text-[var(--accent)]">
                        Retrieval failures: {searchStats.failed}
                      </p>
                    )}

                    {searchStats.newlyStored === 0 && (
                      <p className="!mt-3 italic">
                        No new articles imported in this batch.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Catalog layout */}
        <div className="grid grid-cols-[210px_minmax(0,1fr)] gap-8 border-t-4 border-double border-[var(--text-h)] pt-6">
          {/* Subject sidebar */}
          <aside className="border-r border-[var(--border)] pr-5">
            <h3 className="mb-5 text-xs font-bold uppercase tracking-widest text-[var(--accent)]">
              Subjects
            </h3>

            <div className="flex flex-col gap-1">
              {topics.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={item === topic}
                  className={`border-l-2 px-3 py-3 text-left text-sm transition-colors ${
                    item === topic
                      ? "border-[var(--accent)] bg-[var(--accent-bg)] font-semibold text-[var(--accent)]"
                      : "border-transparent text-[var(--text)] hover:bg-[var(--surface-secondary)]"
                  }`}
                  onClick={() => handleTopicClick(item)}
                >
                  {item === "All" ? "All subjects" : item}
                </button>
              ))}
            </div>
          </aside>

          {/* Article results */}
          <section className="min-w-0">
            {message !== "" && (
              <p
                role="status"
                className="py-8 text-sm leading-relaxed text-[var(--text)]"
              >
                {message}
              </p>
            )}

            {!loading && !error && results.length > 0 && (
              <div className="mb-4 border-b border-[var(--border)] pb-4">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm font-semibold">
                    {results.length} matching{" "}
                    {results.length === 1 ? "article" : "articles"}
                  </p>

                  <span className="text-xs text-[var(--text)]">
                    From our database
                  </span>
                </div>

                {!searchingMore && (
                  <p className="!mt-2 text-xs text-[var(--text)]">
                    Looking for more research papers? Click "Search more" to
                    search arXiv.
                  </p>
                )}
              </div>
            )}

            {/* Articles */}
            <div>
              {articlesOnPage.map((article) => (
                <ArticleCard
                  key={article.id}
                  details={article}
                  isFavorite={favoriteIds.has(String(article.id))}
                  onToggleFavorite={toggle}
                />
              ))}
            </div>

            {/* Pagination */}
            {!loading && !error && pageCount > 1 && (
              <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-5">
                <button
                  type="button"
                  className="border border-[var(--border)] px-4 py-2 text-xs font-medium hover:bg-[var(--surface-secondary)] disabled:opacity-40"
                  onClick={() => handlePageClick(page - 1)}
                  disabled={page <= 1}
                >
                  ← Previous
                </button>

                <p className="text-xs text-[var(--text)]">
                  Page {page} of {pageCount}
                </p>

                <button
                  type="button"
                  className="border border-[var(--border)] px-4 py-2 text-xs font-medium hover:bg-[var(--surface-secondary)] disabled:opacity-40"
                  onClick={() => handlePageClick(page + 1)}
                  disabled={page >= pageCount}
                >
                  Next →
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="mx-auto max-w-5xl px-12 pb-8">
        <div className="flex items-center justify-between border-t-4 border-double border-[var(--text-h)] pt-4">
          <Link to="/mainpage" className="font-serif text-xl font-bold">
            Jargonot
          </Link>

          <span className="font-serif text-sm italic text-[var(--text)]">
            Research, made readable.
          </span>
        </div>
      </footer>
    </div>
  );
};

export default Catalog;
