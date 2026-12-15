import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "./Navbar";
import axios from "axios";
import {
  getRecommendedArticle,
  invalidateRecommendedArticle,
} from "../services/recommendationCache";

function haveTopicsChanged(previousTopics, nextTopics) {
  return (
    previousTopics.length !== nextTopics.length ||
    previousTopics.some((topic) => !nextTopics.includes(topic))
  );
}

export default function MainPage() {
  const [username, setUsername] = useState("");
  const [allTopics, setAllTopics] = useState([]);
  const [topics, setTopics] = useState([]);
  const [isTopicPickerOpen, setIsTopicPickerOpen] = useState(false);
  const [savingTopic, setSavingTopic] = useState(false);
  const [topicError, setTopicError] = useState("");
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshingRecommendation, setRefreshingRecommendation] =
    useState(false);
  const [recommendationError, setRecommendationError] = useState("");
  const [recommendationVersion, setRecommendationVersion] = useState(0);
  const availableTopics = allTopics.filter((topic) => !topics.includes(topic));
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const handleAddTopic = async (topic) => {
    const nextTopics = [...topics, topic];
    const token = localStorage.getItem("token");
    setSavingTopic(true);
    setTopicError("");

    try {
      const response = await axios.put(
        "/api/users/me/favorite-topics",
        { topics: nextTopics },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updatedTopics = response.data.favoriteTopics ?? [];
      setTopics(updatedTopics);
      if (haveTopicsChanged(topics, updatedTopics)) {
        invalidateRecommendedArticle(token);
        setArticle(null);
        setLoading(true);
        setRecommendationVersion((version) => version + 1);
      }
      setIsTopicPickerOpen(false);
    } catch {
      setTopicError("Unable to save this topic. Please try again.");
    } finally {
      setSavingTopic(false);
    }
  };
  const handleRemoveTopic = async (topic) => {
    const nextTopics = topics.filter((savedTopic) => savedTopic !== topic);
    const token = localStorage.getItem("token");
    setSavingTopic(true);
    setTopicError("");

    try {
      const response = await axios.put(
        "/api/users/me/favorite-topics",
        { topics: nextTopics },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updatedTopics = response.data.favoriteTopics ?? [];
      setTopics(updatedTopics);
      if (haveTopicsChanged(topics, updatedTopics)) {
        invalidateRecommendedArticle(token);
        setArticle(null);
        setLoading(true);
        setRecommendationVersion((version) => version + 1);
      }
    } catch {
      setTopicError("Unable to remove this topic. Please try again.");
    } finally {
      setSavingTopic(false);
    }
  };
  const handleSearch = (e) => {
    e.preventDefault();

    const term = searchTerm.trim();

    if (!term) {
      return;
    }

    navigate(`/articles?q=${encodeURIComponent(term)}`);
  };
  const handleGetAnotherArticle = async () => {
    const token = localStorage.getItem("token");
    const currentArticleId = article?.id ?? article?.arxivId;
    if (!currentArticleId || refreshingRecommendation) {
      return;
    }

    setRefreshingRecommendation(true);
    setRecommendationError("");
    invalidateRecommendedArticle(token);

    try {
      const nextArticle = await getRecommendedArticle(token, currentArticleId);
      setArticle(nextArticle);
    } catch (error) {
      console.error("Failed to get another article:", error);
      setRecommendationError(
        error.response?.status === 404
          ? "No other article is available."
          : "Unable to get another article. Please try again."
      );
    } finally {
      setRefreshingRecommendation(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const token = localStorage.getItem("token");

    getRecommendedArticle(token)
      .then((recommendedArticle) => {
        if (!cancelled) {
          setArticle(recommendedArticle);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          console.error("Failed to fetch article:", error);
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
  }, [recommendationVersion]);

  useEffect(() => {
    let cancelled = false;
    const token = localStorage.getItem("token");

    axios
      .get("/api/users/me", { headers: { Authorization: "Bearer " + token } })
      .then((response) => {
        if (cancelled) return;
        setUsername(response.data.username);
        setTopics(response.data.favoriteTopics ?? []);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error(err);
          setTopicError("Unable to load your favorite topics.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    axios
      .get("/api/articles/topics")
      .then((response) => {
        setAllTopics(response.data.topics);
      })
      .catch((err) => {
        console.error(err);
      });
  }, []);

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-12 pb-20">
        {/* Hero */}
        <section className="pt-14 pb-14 text-center">
          {" "}
          <p className="!mb-5 text-sm capitalize text-[var(--text)]">
            Welcome back, {username}.
          </p>
          <h1 className="!m-0 !text-6xl leading-[1.05] tracking-tight">
            Read research,
            <span className="block italic text-[var(--accent)]">
              not jargon.
            </span>
          </h1>
          <p className="!mt-6 text-base text-[var(--text)]">
            {" "}
            Search any paper or idea and read it in plain English.
          </p>
          {/* Search */}
          <form onSubmit={handleSearch} className="mx-auto mt-9 max-w-xl">
            <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-white px-4 shadow-sm">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                className="shrink-0 text-[var(--text)]"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
              </svg>

              <input
                id="search-input"
                aria-label="Search a topic or article"
                className="w-full bg-transparent py-4 text-sm outline-none"
                type="text"
                placeholder="Search a topic, term or paper"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </form>
          {/* Your Topics */}
          <div className="mx-auto mt-5 flex max-w-3xl justify-center">
            <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-lg bg-[var(--surface-secondary)] p-1">
              {topics.map((topic) => (
                <div
                  key={topic}
                  className="flex items-center rounded-md transition-colors hover:bg-white"
                >
                  <Link
                    to={`/articles?topic=${encodeURIComponent(topic)}`}
                    className="px-3 py-2 text-xs text-[var(--text-h)]"
                  >
                    {topic}
                  </Link>

                  <button
                    type="button"
                    aria-label={`Remove ${topic} topic`}
                    disabled={savingTopic}
                    onClick={() => handleRemoveTopic(topic)}
                    className="pr-2 text-sm text-[var(--text)] hover:text-[var(--accent)] disabled:opacity-50"
                  >
                    ×
                  </button>
                </div>
              ))}

              <button
                type="button"
                aria-label="Add topic"
                onClick={() => setIsTopicPickerOpen(true)}
                className="rounded-md px-4 py-1 text-lg text-[var(--text)] hover:bg-white"
              >
                +
              </button>
            </div>
          </div>
          {topicError && (
            <p role="alert" className="mt-3 text-sm text-[var(--accent)]">
              {topicError}
            </p>
          )}
        </section>

        {/* Topic picker */}
        {isTopicPickerOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-8">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="topic-picker-title"
              className="w-full max-w-lg rounded-xl border border-[var(--border)] bg-[var(--bg)] p-8 shadow-xl"
            >
              <div className="mb-6 flex items-center justify-between">
                <h3 id="topic-picker-title" className="font-serif text-2xl">
                  Add a topic
                </h3>

                <button
                  type="button"
                  aria-label="Close topic picker"
                  onClick={() => setIsTopicPickerOpen(false)}
                  className="text-2xl text-[var(--text)] hover:text-[var(--accent)]"
                >
                  ×
                </button>
              </div>

              <div className="flex max-h-80 flex-wrap gap-3 overflow-y-auto">
                {availableTopics.length > 0 ? (
                  availableTopics.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      disabled={savingTopic}
                      onClick={() => handleAddTopic(topic)}
                      className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
                    >
                      {topic}
                    </button>
                  ))
                ) : (
                  <p className="text-sm text-[var(--text)]">
                    You have added all available topics.
                  </p>
                )}
              </div>
            </section>
          </div>
        )}

        {/* Today's Reading */}
        <section className="border-t-4 border-double border-[var(--text-h)] pt-3 text-left">
          {" "}
          <div className="mb-7 flex items-center justify-between">
            <h3 className="font-serif text-lg italic">Today's Reading</h3>

            <button
              type="button"
              onClick={handleGetAnotherArticle}
              disabled={loading || refreshingRecommendation || !article}
              className="inline-flex items-center gap-2 text-xs text-[var(--accent)] hover:underline disabled:opacity-50"
            >
              {refreshingRecommendation && (
                <span
                  aria-hidden="true"
                  className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
                />
              )}

              {refreshingRecommendation
                ? "Getting another..."
                : "Get another article ↻"}
            </button>
          </div>
          {recommendationError && (
            <p role="alert" className="mb-4 text-sm text-[var(--accent)]">
              {recommendationError}
            </p>
          )}
          {loading ? (
            <div className="flex h-80 items-center justify-center rounded-xl bg-[var(--surface-secondary)]">
              <p
                role="status"
                aria-live="polite"
                className="text-sm text-[var(--text)]"
              >
                Loading today's article...
              </p>
            </div>
          ) : article ? (
            <article className="grid grid-cols-[280px_1fr] items-start gap-8">
              {/* Article image */}
              <div className="flex h-60 items-center justify-center overflow-hidden rounded-xl bg-[var(--surface-secondary)]">
                {article.thumbnailUrl ? (
                  <img
                    src={article.thumbnailUrl}
                    alt={article.title}
                    className="h-full w-full object-contain p-4"
                  />
                ) : (
                  <span className="font-serif text-xl italic text-[var(--text)]">
                    arXiv
                  </span>
                )}
              </div>

              {/* Article information */}
              <div className="text-left">
                <p className="!mb-3 text-xs text-[var(--text)]">
                  {article.topic} · {article.publication} ·{" "}
                  {article.readingTimeMinutes} min read
                </p>

                <h4 className="mb-3 font-serif text-3xl leading-tight tracking-tight">
                  {article.title}
                </h4>

                <p className="!mb-5 line-clamp-4 text-sm leading-relaxed text-[var(--text)]">
                  {article.abstract}
                </p>

                <Link
                  to={`/articles/${article.id ?? article.arxivId}`}
                  state={{ article: article }}
                  className="inline-block rounded-full bg-[var(--accent)] px-5 py-3 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
                >
                  Visit article
                </Link>
              </div>
            </article>
          ) : (
            <p className="py-10 text-center text-sm text-[var(--text)]">
              Today's article is unavailable.
            </p>
          )}
        </section>

        <div className="mt-12 text-center">
          <Link
            to="/articles"
            className="inline-block rounded-full border border-[var(--text)] px-6 py-3 text-sm transition-colors hover:bg-[var(--surface-secondary)]"
          >
            Browse all articles
          </Link>
        </div>
      </main>
    </div>
  );
}
