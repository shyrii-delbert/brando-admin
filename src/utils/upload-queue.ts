export function createConcurrencyQueue(concurrency = 3) {
  let running = 0;
  const queue: Array<() => void> = [];

  const next = () => {
    while (running < concurrency && queue.length > 0) {
      const task = queue.shift();
      if (!task) return;
      running++;
      task();
    }
  };

  return function enqueue<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      queue.push(() => {
        fn()
          .then(resolve, reject)
          .finally(() => {
            running--;
            next();
          });
      });
      next();
    });
  };
}
