// iOS makes the app "inactive" while one of its own prompts is up (a permission alert, Sign in with
// Apple), the same as when the app switcher opens. Wrapping those prompts in `withSystemPrompt` keeps
// the app-switcher cover from popping up behind them.
let open = 0;
let until = 0;

export async function withSystemPrompt<T>(fn: () => Promise<T>): Promise<T> {
  open++;
  try {
    return await fn();
  } finally {
    open--;
    until = Date.now() + 800;
  }
}

export const promptOpen = () => open > 0 || Date.now() < until;
