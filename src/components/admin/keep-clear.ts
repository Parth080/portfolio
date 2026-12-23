import { type RefObject, useLayoutEffect } from "react";

/** The bar the page is making room for. Going from one editor to the next, two exist for a moment. */
let current: HTMLElement | null = null;

/**
 * Tells the browser how much of the window a bar along its bottom covers. Whatever it scrolls to,
 * be it the field with focus or the line being typed, then ends up above the bar and not behind it.
 */
export function useKeepClear(bar: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const page = document.documentElement.style;
    current = el;
    const measure = new ResizeObserver(() => {
      if (current === el)
        page.scrollPaddingBottom = `${el.offsetHeight + 24}px`;
    });
    measure.observe(el);
    return () => {
      measure.disconnect();
      if (current !== el) return;
      current = null;
      page.scrollPaddingBottom = "";
    };
  }, [bar]);
}
