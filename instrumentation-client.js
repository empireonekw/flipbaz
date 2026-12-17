import { installTopLine, onPageChange } from "@/lib/top-line";

/**
 * Runs in the browser before React starts (Next convention). Sets up the
 * loading line at the top of the page and the pressed-in buttons.
 */
installTopLine();

/** Next calls this whenever a page change begins. */
export const onRouterTransitionStart = onPageChange;
