import { arxivRequest } from "./arxiv-request.mjs";
import * as cheerio from "cheerio";

export async function fetchArticleContent(htmlUrl) {
  const response = await arxivRequest(htmlUrl, {
    timeout: 30000,
  });

  const $ = cheerio.load(response.data);

  const article = $("article").first();

  if (article.length === 0) {
    throw new Error("Full article content is not available");
  }
  const imageUrls = [];

  article.find('object[type="image/svg+xml"]').each((index, element) => {
    const src = $(element).attr("data");

    if (src) {
      const image = $("<img>");

      image.attr("src", src);
      image.attr("alt", "Article figure");

      $(element).replaceWith(image);
    }
  });

  article.find("img").each((index, element) => {
    const src = $(element).attr("src");

    if (src) {
      const absoluteUrl = new URL(src, htmlUrl).href;

      $(element).attr("src", absoluteUrl);

      imageUrls.push(absoluteUrl);
    }
  });
  const textArticle = article.clone();

  textArticle
    .find(
      ".ltx_authors, .ltx_bibliography, .ltx_classification,.ltx_pubnotes, .ltx_nodisplay, .ltx_role_affiliation, .ltx_role_email, .ltx_sr-only, script, style"
    )
    .remove();
  const body = textArticle.text().replace(/\s+/g, " ").trim();
  if (!body) {
    throw new Error("Article contains no readable text");
  }
  const wordCount = body.split(/\s+/).length;
  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));
  const keywords = article
    .find(".ltx_keywords")
    .text()
    .trim()
    .replace(/^Keywords:\s*/i, "")
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
  const thumbnailUrl = imageUrls[0] || "";
  return {
    body: body,
    bodyHTML: article.prop("outerHTML"),
    imageUrls: imageUrls,
    readingTimeMinutes: readingTimeMinutes,
    keywords: keywords,
    thumbnailUrl: thumbnailUrl,
  };
}
export async function checkHTMLAvailability(htmlUrl) {
  try {
    const response = await arxivRequest(htmlUrl, {
      timeout: 30000,
    });

    const $ = cheerio.load(response.data);

    const article = $("article").first();

    return article.length > 0 && article.text().trim().length > 0;
  } catch (err) {
    console.error(`Unable to retrieve HTML: ${htmlUrl}`, err.message);
    return false;
  }
}
