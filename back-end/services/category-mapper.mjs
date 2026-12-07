const categoryMap = {
  "cs.AI": "Artificial Intelligence",
  "cs.LG": "Artificial Intelligence",
  "stat.ML": "Artificial Intelligence",
  "cs.CL": "Artificial Intelligence",
  "cs.CV": "Artificial Intelligence",
  "cs.HC": "Human-Computer Interaction",
  "cs.SE": "Software Engineering",
  "cs.CR": "Cybersecurity & Privacy",
  "cs.CY": "Technology & Society",
};

export function mapArticleTopic(categories) {
  for (const category of categories) {
    if (categoryMap[category]) {
      return categoryMap[category];
    }
  }

  return "Other";
}
