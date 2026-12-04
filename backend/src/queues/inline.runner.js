// A tiny in-memory queue: jobs run in the background, one at a time
export function createInlineRunner(handler) {
  let tail = Promise.resolve();
  return function run(id) {
    // A failed job is logged and does not block the next one
    tail = tail
      .then(() => handler(id))
      .catch((error) => console.error(`Indexing failed for ${id}: ${error.message}`));
  };
}
