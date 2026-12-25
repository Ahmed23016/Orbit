import { createContext } from "react";

/** Set where notices show as one line that unfolds; it is told how many there are. Without it they are cards. */
export const NoticeLine = createContext<((change: number) => void) | null>(null);
