import axios from "axios";

let queue = Promise.resolve();

export function arxivRequest(url, options = {}) {
  const request = queue.then(async () => {
    return await axios.get(url, options);
  });

  queue = request
    .catch(() => {})
    .then(
      () =>
        new Promise((resolve) => {
          setTimeout(resolve, 3000);
        })
    );

  return request;
}
