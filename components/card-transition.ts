"use client";

/**
 * Opens a card into the page it leads to, through the browser's View
 * Transitions API: the clicked card and the page's matching block share a
 * view-transition-name, so the card grows into that block instead of the page
 * cutting to the next. Where the API is missing, or motion is reduced, it is
 * a plain navigation.
 *
 * The next page marks its block with `data-card-target` and the same name.
 * The transition waits for that block (at most 700 ms) before it animates.
 */
export function openCard(card: HTMLElement | null, name: string, go: () => void) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!card || still || typeof document.startViewTransition !== "function") {
    go();
    return;
  }
  card.style.viewTransitionName = name;
  const transition = document.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        const ready = () => document.querySelector(`[data-card-target="${name}"]`);
        const done = () => {
          observer.disconnect();
          window.clearTimeout(timer);
          resolve();
        };
        const observer = new MutationObserver(() => ready() && done());
        const timer = window.setTimeout(done, 700);
        observer.observe(document.body, { childList: true, subtree: true });
        go();
        if (ready()) done();
      }),
  );
  transition.finished.finally(() => {
    card.style.viewTransitionName = "";
  });
}
