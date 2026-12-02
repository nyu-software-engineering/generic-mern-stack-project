import axios from "axios";
import { XMLParser } from "fast-xml-parser";

export async function fetchArticleMetadata(arxivId) {
  const response = await axios.get("https://export.arxiv.org/api/query", {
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

  const authors = [entry.author].flat();
  const categories = [entry.category].flat();
  const links = [entry.link].flat();

  const versionedId = entry.id.split("/").pop();

  const version = versionedId.match(/v\d+$/)?.[0];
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
