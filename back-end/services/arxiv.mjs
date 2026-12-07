import { arxivRequest } from "./arxiv-request.mjs";
import { XMLParser } from "fast-xml-parser";
function parseArticleEntry(entry) {
  const authors = [entry.author].flat();
  const categories = [entry.category].flat();
  const links = [entry.link].flat();

  const versionedId = entry.id.split("/abs/")[1];
  const version = versionedId.match(/v\d+$/)?.[0];
  const arxivId = versionedId.replace(/v\d+$/, "");

  const htmlUrl = `https://arxiv.org/html/${versionedId}`;

  return {
    arxivId: arxivId,
    title: entry.title,
    authors: authors.map((author) => author.name),
    abstract: entry.summary,
    arxivCategories: categories.map((category) => category["@_term"]),
    publishedDate: entry.published,
    updatedAtArxiv: entry.updated,
    version: version,
    htmlUrl: htmlUrl,
    articleUrl: links.find((link) => link["@_rel"] === "alternate")?.["@_href"],
    pdfUrl: links.find((link) => link["@_type"] === "application/pdf")?.[
      "@_href"
    ],
  };
}
export async function fetchArticleMetadata(arxivId) {
  const response = await arxivRequest("https://export.arxiv.org/api/query", {
    params: {
      id_list: arxivId,
    },
    timeout: 30000,
  });

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
  });

  const parsedData = parser.parse(response.data);

  const entry = parsedData.feed.entry;

  if (!entry) {
    throw new Error("Article not found on arXiv");
  }

  return parseArticleEntry(entry);
}
export async function searchArticles(query = "", start = 0, maxResults = 10) {
  const searchQuery = query.trim()
    ? `cat:cs.* AND all:"${query.trim()}"`
    : "cat:cs.*";

  const response = await arxivRequest("https://export.arxiv.org/api/query", {
    params: {
      search_query: searchQuery,
      start: start,
      max_results: maxResults,
      sortBy: "relevance",
    },
    timeout: 30000,
  });

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
  });

  const parsedData = parser.parse(response.data);

  const entries = [parsedData.feed.entry ?? []].flat();

  return entries
    .filter((entry) => entry.id?.includes("/abs/"))
    .map((entry) => parseArticleEntry(entry));
}
