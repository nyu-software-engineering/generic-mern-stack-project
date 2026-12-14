import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";

export default function MainPage() {
  const [username, setUsername] = useState("");
  const allTopics = [
    "Artificial Intelligence",
    "Human-Computer Interaction",
    "Software Engineering",
    "Cybersecurity & Privacy",
    "Technology & Society",
    "Other",
  ];
  const [topics, setTopics] = useState([]);
  const [isTopicPickerOpen, setIsTopicPickerOpen] = useState(false);
  const [savingTopic, setSavingTopic] = useState(false);
  const [topicError, setTopicError] = useState("");
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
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
      setTopics(response.data.favoriteTopics);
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
      setTopics(response.data.favoriteTopics);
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
  useEffect(() => {
    let cancelled = false;
    const token = localStorage.getItem("token");

    axios
      .get("/api/favorites/recommended", {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((response) => {
        if (!cancelled) {
          setArticle(response.data.data);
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
  }, []);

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

  return (
    <div className="min-h-screen bg-white">
      <header className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
        <h2 className="text-xl font-bold text-purple-600">
          <Link to="/mainpage">Jargonot</Link>
        </h2>
        <a
          className="font-semibold text-purple-600 hover:underline"
          href="/dashboard"
        >
          My Dashboard
        </a>
      </header>

      <main className="mx-auto w-full max-w-4xl px-6 py-10">
        <section className="mb-8">
          <h1 className="mb-1 text-3xl font-bold">Hi {username}!</h1>
          <p className="text-gray-600">What do you want to learn today?</p>
        </section>

        <section className="mb-8">
          <form onSubmit={handleSearch}>
            <label
              className="mb-2 block text-sm font-medium"
              htmlFor="search-input"
            >
              Search a topic or article
            </label>

            <input
              id="search-input"
              className="w-full rounded-lg border border-gray-300 p-3 focus:border-purple-600 focus:outline-none focus:ring-1 focus:ring-purple-600"
              type="text"
              placeholder="Search for..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </form>
        </section>
        <section className="mb-10">
          <h3 className="mb-4 text-xl font-bold">Your Topics</h3>
          {topicError && <p className="mb-3 text-sm text-red-600" role="alert">{topicError}</p>}
          <div className="flex flex-wrap gap-3">
            {topics.map((topic) => (
              <div key={topic} className="flex items-center gap-1">
                <Link
                  to={`/articles?topic=${encodeURIComponent(topic)}`}
                  className="rounded-lg border border-purple-200 px-4 py-2 font-medium text-purple-700 hover:bg-purple-50"
                >
                  {topic}
                </Link>
                <button
                  type="button"
                  aria-label={`Remove ${topic} topic`}
                  disabled={savingTopic}
                  onClick={() => handleRemoveTopic(topic)}
                  className="rounded-full px-2 py-1 text-gray-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              aria-label="Add topic"
              className="rounded-lg bg-purple-600 px-4 py-2 font-semibold text-white hover:bg-purple-700"
              onClick={() => setIsTopicPickerOpen(true)}
            >
              +
            </button>
          </div>
        </section>

        {isTopicPickerOpen && (
          <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/50 p-4">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="topic-picker-title"
              className="topic-picker-dialog w-full max-w-md rounded-lg bg-white p-6 shadow-xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 id="topic-picker-title" className="text-xl font-bold">
                  Add a topic
                </h3>
                <button
                  type="button"
                  aria-label="Close topic picker"
                  className="rounded px-2 py-1 text-gray-600 hover:bg-gray-100"
                  onClick={() => setIsTopicPickerOpen(false)}
                >
                  &times;
                </button>
              </div>
              <div className="flex flex-wrap gap-3">
                {availableTopics.length > 0 ? (
                  availableTopics.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      className="rounded-lg border border-purple-200 px-4 py-2 font-medium text-purple-700 hover:bg-purple-50"
                      disabled={savingTopic}
                      onClick={() => handleAddTopic(topic)}
                    >
                      {topic}
                    </button>
                  ))
                ) : (
                  <p className="text-gray-600">
                    You have added all available topics.
                  </p>
                )}
              </div>
            </section>
          </div>
        )}

        <section className="mb-8">
          <h3 className="mb-4 text-xl font-bold">Today's Pick</h3>

          {loading ? (
            <p role="status" aria-live="polite" className="text-gray-600">Loading today's article...</p>
          ) : article ? (
            <article className="overflow-hidden rounded-lg border border-gray-200 md:flex">
              {article.thumbnailUrl && (
                <div className="article-image-background flex min-h-48 items-center justify-center md:w-1/3">
                  <img
                    className="h-full w-full object-cover"
                    src={article.thumbnailUrl}
                    alt={article.title}
                  />
                </div>
              )}

              <div className="p-6 md:flex-1">
                <p className="mb-2 text-sm text-gray-500">
                  {article.topic} | {article.publication} |{" "}
                  {article.readingTimeMinutes} min read
                </p>

                <h4 className="mb-2 text-lg font-bold">{article.title}</h4>

                <p className="mb-4 text-gray-600">{article.abstract}</p>

                <Link
                  to={`/articles/${article.id ?? article.arxivId}`}
                  state={{ article: article }}
                  className="font-semibold text-purple-600 hover:underline"
                >
                  Read Article →
                </Link>
              </div>
            </article>
          ) : (
            <p className="text-gray-600">Today's article is unavailable.</p>
          )}
        </section>
        <a
          className="rounded-lg bg-purple-600 px-5 py-3 font-semibold text-white hover:bg-purple-700"
          href="/articles"
        >
          Browse All Articles
        </a>
      </main>
    </div>
  );
}
