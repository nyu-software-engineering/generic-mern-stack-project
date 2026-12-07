import axios from "axios";

const OPENAI_CHAT_COMPLETIONS_URL =
  "https://api.openai.com/v1/chat/completions";

// TODO: Only placeholder prompt
const PROMPT = 
`You are now given an academic article. In plain terms, output the explanation in the given JSON format:
{
    beginner: {
        whatHappened: "...",
        whyItMatters: "...",
        goDeeper: "...",
    },
    intermediate: {
        whatHappened: "...",
        whyItMatters: "...",
        goDeeper: "...",
    },
    jargonWords: ["technical term", "..."],
    dejargonWords: ["plain-language explanation", "..."],
}
Make sure you only output a valid JSON notation.
"beginner" and "intermediate" incidcates the background knowledge level of the reader.
whatHappened: In a few paragraphs, summarize the article.
whyItMatters: In a few paragraphs, explain the significance of the article.
goDeeper: In a few paragraphs, elaborate on the article's related fields.
jargonWords and dejargonWords: Include the technical terms and their plain-language explanations. Both arrays must have the same length, and each explanation must correspond to the term at the same index. The technical terms must be words taken from the article given.
`;

export async function dejargonArticle(article) {
  if (!article || typeof article.body !== "string") {
    throw new TypeError("An article with a body is required");
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OpenAI API key is missing");
  }

  const response = await axios.post(
    OPENAI_CHAT_COMPLETIONS_URL,
    {
      model: "gpt-6-luna",
      messages: [
        {
          role: "user",
          content: `${PROMPT}\n${JSON.stringify({
            title: article.title,
            abstract: article.abstract,
            body: article.body,
          })}`,
        },
      ],
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    }
  );

  const result = response.data.choices?.[0]?.message?.content;
  if (typeof result !== "string" || result.length === 0) {
    throw new Error("LLM returned no generated text");
  }

  return result;
}