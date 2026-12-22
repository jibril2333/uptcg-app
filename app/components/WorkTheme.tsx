"use client";

import { createContext, useCallback, useContext, useLayoutEffect, useState, type CSSProperties, type ReactNode } from "react";
import { workTheme } from "./work-theme";

type ThemeSelection = { workCode?: string; cardColor?: string };
const ThemeContext = createContext<(value: ThemeSelection) => void>(() => {});

/** Pages are black on white; an open work lends them its main color. */
export function WorkThemeProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<ThemeSelection>({});
  const select = useCallback((value: ThemeSelection) => setSelection(value), []);
  const theme = selection.workCode ? workTheme(selection.workCode, selection.cardColor) : undefined;
  return (
    <ThemeContext.Provider value={select}>
      <div className="work-theme-root" style={theme as CSSProperties}>{children}</div>
    </ThemeContext.Provider>
  );
}

/** The active route owns its theme and releases it when leaving the route. */
export function useWorkTheme(workCode?: string, cardColor?: string) {
  const select = useContext(ThemeContext);
  useLayoutEffect(() => {
    select({ workCode, cardColor });
    return () => select({});
  }, [select, workCode, cardColor]);
}
