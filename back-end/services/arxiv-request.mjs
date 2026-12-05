import axios from "axios";

let queue = Promise.resolve();

export function arxivRequest(url, options = {}) {
  const delay = url.startsWith("https://export.arxiv.org/api/") ? 3000 : 15000;

  const request = queue.then(async () => {
    return await axios.get(url, options);
  });

  queue = request
    .catch(() => {})
    .then(
      () =>
        new Promise((resolve) => {
          setTimeout(resolve, delay);
        })
    );

  return request;
}
