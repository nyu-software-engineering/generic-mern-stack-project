import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import BackButton from "./Back_Button";
import DOMPurify from "dompurify";
import { getArticle } from "../services/articleCache";
import useFavorites from "../hooks/useFavorites";
import FavoriteButton from "./Favorite_Button";
import "../styles/Article.css";

const sanitizeOptions = {
  FORBID_TAGS: ["style", "form", "annotation", "annotation-xml"],
  ADD_FORBID_CONTENTS: ["annotation", "annotation-xml"],
  FORBID_ATTR: ["style"],
};

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function createGlossary(article) {
  const terms = article?.dejargoned?.jargonWords;
  const explanations = article?.dejargoned?.dejargonWords;
  if (!Array.isArray(terms) || !Array.isArray(explanations)) {
    return new Map();
  }

  return new Map(
    terms.flatMap((term, index) => {
      const explanation = explanations[index];
      if (
        typeof term !== "string" ||
        !term.trim() ||
        typeof explanation !== "string" ||
        !explanation.trim()
      ) {
        return [];
      }

      return [[term.toLowerCase(), { term, explanation, index }]];
    })
  );
}

function createGlossaryPattern(glossary) {
  const terms = [...glossary.keys()]
    .sort((left, right) => right.length - left.length)
    .map(escapeRegExp);
  return terms.length
    ? new RegExp(`(?<![\\p{L}\\p{N}])(${terms.join("|")})(?![\\p{L}\\p{N}])`, "giu")
    : null;
}

function addGlossaryButtons(html, glossary, activeIndex) {
  if (!html || !glossary.size) {
    return html;
  }

  const pattern = createGlossaryPattern(glossary);
  const container = document.createElement("div");
  container.innerHTML = html;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }

  const seen = new Set();
  for (const textNode of textNodes) {
    let parent = textNode.parentElement;
    let isVisible = true;
    while (parent && parent !== container) {
      const style = window.getComputedStyle(parent);
      if (
        parent.hidden ||
        parent.getAttribute("aria-hidden") === "true" ||
        parent.classList.contains("ltx_title_document") ||
        parent.classList.contains("ltx_nodisplay") ||
        style.display === "none" ||
        style.visibility === "hidden" ||
        style.visibility === "collapse"
      ) {
        isVisible = false;
        break;
      }
      parent = parent.parentElement;
    }
    if (!isVisible) {
      continue;
    }

    const text = textNode.nodeValue;
    let position = 0;
    let match;
    const fragment = document.createDocumentFragment();
    pattern.lastIndex = 0;

    while ((match = pattern.exec(text)) !== null) {
      const key = match[0].toLowerCase();
      fragment.append(document.createTextNode(text.slice(position, match.index)));

      if (!seen.has(key)) {
        const entry = glossary.get(key);
        const button = document.createElement("button");
        button.type = "button";
        button.className =
          "cursor-pointer rounded-sm bg-purple-100 px-0.5 text-purple-800 underline decoration-dotted underline-offset-2 hover:bg-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-500";
        button.dataset.glossaryIndex = String(entry.index);
        button.setAttribute(
          "aria-expanded",
          String(entry.index === activeIndex)
        );
        button.setAttribute("aria-haspopup", "dialog");
        button.setAttribute("aria-controls", "jargon-popup");
        button.textContent = match[0];
        fragment.append(button);
        seen.add(key);
      } else {
        fragment.append(document.createTextNode(match[0]));
      }

      position = pattern.lastIndex;
    }

    if (position > 0) {
      fragment.append(document.createTextNode(text.slice(position)));
      textNode.replaceWith(fragment);
    }
  }

  return container.innerHTML;
}

function renderBodyWithGlossary(body, glossary, activeIndex) {
  const pattern = createGlossaryPattern(glossary);
  if (!pattern) {
    return body;
  }

  const seen = new Set();
  const parts = [];
  let position = 0;
  let match;
  let key = 0;

  while ((match = pattern.exec(body)) !== null) {
    const term = match[0];
    const normalizedTerm = term.toLowerCase();
    parts.push(body.slice(position, match.index));
    if (!seen.has(normalizedTerm)) {
      const entry = glossary.get(normalizedTerm);
      parts.push(
        <button
          key={key++}
          type="button"
          data-glossary-index={entry.index}
          aria-expanded={entry.index === activeIndex}
          aria-haspopup="dialog"
          aria-controls="jargon-popup"
          className="cursor-pointer rounded-sm bg-purple-100 px-0.5 text-purple-800 underline decoration-dotted underline-offset-2 hover:bg-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
        >
          {term}
        </button>
      );
      seen.add(normalizedTerm);
    } else {
      parts.push(term);
    }
    position = pattern.lastIndex;
  }

  parts.push(body.slice(position));
  return parts;
}

export default function Article() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeWord, setActiveWord] = useState(null);
  const { favoriteIds, toggle } = useFavorites();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setArticle(null);
    setActiveWord(null);

    getArticle(id)
      .then((articleData) => {
        if (!cancelled) {
          setArticle(articleData);
        }
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(
            requestError.response?.status === 404
              ? "Article not found."
              : "Unable to load article."
          );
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
  }, [id]);

  const body = typeof article?.body === "string" ? article.body : "";
  const glossary = useMemo(() => createGlossary(article), [article]);
  const safeHTML = useMemo(() => {
    const sanitizedHTML = DOMPurify.sanitize(
      article?.bodyHTML || "",
      sanitizeOptions
    );
    return addGlossaryButtons(sanitizedHTML, glossary, activeWord?.index);
  }, [article?.bodyHTML, activeWord?.index, glossary]);
  const articleBody = useMemo(
    () => renderBodyWithGlossary(body, glossary, activeWord?.index),
    [activeWord?.index, body, glossary]
  );

  if (loading) {
    return <p role="status" aria-live="polite">Loading Article...</p>;
  }
  if (error || !article) {
    return <p>{error ?? "Unable to load article."}</p>;
  }

  const handleGlossaryClick = (event) => {
    if (!(event.target instanceof Element)) {
      return;
    }

    const button = event.target.closest("button[data-glossary-index]");
    if (!button) {
      return;
    }

    const index = Number(button.dataset.glossaryIndex);
    const entry = [...glossary.values()].find((word) => word.index === index);
    if (!entry) {
      return;
    }

    if (activeWord?.index === index) {
      setActiveWord(null);
      return;
    }

    const rect = button.getBoundingClientRect();
    setActiveWord({
      index,
      term: entry.term,
      explanation: entry.explanation,
      top: Math.max(8, Math.min(rect.bottom + 8, window.innerHeight - 160)),
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 272)),
    });
  };

  // format the list of authors to be readable
  let authorList = "";
  if (article.authors.length === 1) {
    authorList = article.authors[0];
  } else if (article.authors.length === 2) {
    authorList = `${article.authors[0]} and ${article.authors[1]}`;
  } else {
    authorList = article.authors
      .slice(0, -1)
      .join(", ")
      .concat(", and ", article.authors.slice(-1));
  }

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
      <section className="mt-2 mx-4 flex justify-start">
        <BackButton />
      </section>

      <main className="mx-auto w-full max-w-4xl px-6 py-10">
        <div className="mb-2 grid grid-cols-2">
          <button
            onClick={() =>
              navigate(`/articles/${article.id}`, { state: { article } })
            }
            className="bg-gray-600 text-white py-3 font-semibold"
          >
            Original
          </button>
          <button
            onClick={() =>
              navigate(`/articles/${article.id}/dejargoned/b`, {
                state: { article },
              })
            }
            className="bg-purple-600 text-white py-3 font-semibold hover:bg-purple-700"
          >
            De-Jargoned
          </button>
        </div>

        <div className="m-4">
          <p className="text-lg text-zinc-600 text-left font-semibold uppercase">
            {article.topic} | {article.publication}
          </p>
        </div>

        <div className="mb-2">
          <div className="flex items-start justify-between gap-4">
            <p className="mb-2 text-3xl text-left font-bold">{article.title}</p>
            <FavoriteButton
              isFavorite={favoriteIds.has(String(article.id))}
              onToggle={() => toggle(article.id)}
            />
          </div>
        </div>
        <div className="mb-4">
          <p className="text-base text-left">Authored by {authorList}</p>
        </div>
        {article.thumbnailUrl && (
          <img
            className="article-image-background mb-2 object-contain w-full max-h-96"
            src={article.thumbnailUrl}
            alt={article.title}
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        )}
        <div className="m-2">
          <p className="mb-2 text-sm text-zinc-500 text-left font-semibold">
            {new Date(article.publishedDate).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            })}
            {" | "}
            {article.readingTimeMinutes} min read
          </p>
        </div>
        <div className="mb-2 text-base text-left">
          {article.bodyHTML ? (
            <div
              className="article-content"
              onClick={handleGlossaryClick}
              dangerouslySetInnerHTML={{ __html: safeHTML }}
            />
          ) : (
            <p onClick={handleGlossaryClick}>{articleBody}</p>
          )}
        </div>
        {activeWord && (
          <div
            id="jargon-popup"
            role="dialog"
            aria-label={`Explanation for ${activeWord.term}`}
            className="fixed z-50 mt-2 max-h-[calc(100vh-1rem)] w-64 overflow-y-auto rounded-lg border border-purple-200 bg-white p-3 text-sm font-normal text-gray-800 shadow-lg"
            style={{ top: activeWord.top, left: activeWord.left }}
          >
            <span>{activeWord.explanation}</span>
            <button
              type="button"
              aria-label="Close popup"
              className="ml-2 font-semibold text-purple-700 hover:underline"
              onClick={() => setActiveWord(null)}
            >
              Close
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
