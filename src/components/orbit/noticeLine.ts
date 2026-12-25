import { createContext } from "react";

/**
 * Set where notices show as one line that unfolds; it is told how many there are. Without it they are cards.
 * `quiet`: only what makes the times themselves wrong may speak now.
 */
export const NoticeLine = createContext<{ count: (change: number) => void; quiet: boolean } | null>(null);
