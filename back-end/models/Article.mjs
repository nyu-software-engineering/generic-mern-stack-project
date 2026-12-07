import mongoose from "mongoose";

const articleSchema = new mongoose.Schema(
  {
    arxivId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    authors: {
      type: [String],
      required: true,
    },
    abstract: {
      type: String,
      required: true,
    },
    topic: {
      type: String,
      required: true,
      enum: [
        "Artificial Intelligence",
        "Human-Computer Interaction",
        "Software Engineering",
        "Cybersecurity & Privacy",
        "Technology & Society",
        "Other",
      ],
    },
    version: {
      type: String,
      required: true,
    },
    arxivCategories: {
      type: [String],
      default: [],
    },
    publication: {
      type: String,
      default: "arXiv",
    },
    publishedDate: {
      type: Date,
      required: true,
    },
    updatedAtArxiv: {
      type: Date,
    },
    articleUrl: {
      type: String,
      required: true,
    },
    pdfUrl: {
      type: String,
      required: true,
    },
    htmlUrl: {
      type: String,
      required: true,
    },
    body: {
      type: String,
      required: true,
    },
    bodyHTML: {
      type: String,
      required: true,
    },
    imageUrls: {
      type: [String],
      default: [],
    },
    thumbnailUrl: {
      type: String,
      default: "",
    },
    readingTimeMinutes: {
      type: Number,
      min: 1,
      required: true,
    },
    keywords: {
      type: [String],
      default: [],
    },
    jargon: [
      {
        term: {
          type: String,
          required: true,
        },
        explanation: {
          type: String,
          required: true,
        },
      },
    ],
    dejargoned: {
      isDejargoned: { type:Boolean,default: false },
      beginner: {
        whatHappened: { type: String, default: "" },
        whyItMatters: { type: String, default: "" },
        goDeeper: { type: String, default: "" },
      },
      intermediate: {
        whatHappened: { type: String, default: "" },
        whyItMatters: { type: String, default: "" },
        goDeeper: { type: String, default: "" },
      },
      jargonWords: { type: [String], default: [] },
      dejargonWords: { type: [String], default: [] },
    },
  },
  { timestamps: true }
);

const Article = mongoose.model("Article", articleSchema);

export default Article;
