import Article from "../models/Article.mjs";
import { fetchArticleMetadata } from "./arxiv.mjs";
import { fetchArticleContent } from "./html-extractor.mjs";
import { mapArticleTopic } from "./category-mapper.mjs";

export async function retrieveArticle(arxivId, existingMetadata = null) {
  if (arxivId === "1407.1933") {
    throw new Error("Article has unsupported HTML content");
  }

  const existingArticle = await Article.findOne({
    arxivId: arxivId,
  }).lean();

  if (existingArticle) {
    return {
      ...existingArticle,
      id: existingArticle.arxivId,
    };
  }

  const metadata = existingMetadata ?? (await fetchArticleMetadata(arxivId));
  const content = await fetchArticleContent(metadata.htmlUrl);

  const topic = mapArticleTopic(metadata.arxivCategories);

  const articleData = {
    ...metadata,
    ...content,
    topic: topic,
  };

  const savedArticle = await Article.findOneAndUpdate(
    { arxivId: metadata.arxivId },
    { $setOnInsert: articleData },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
    }
  ).lean();

  return {
    ...savedArticle,
    id: savedArticle.arxivId,
  };
}
