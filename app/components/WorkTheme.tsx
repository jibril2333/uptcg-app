"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { palette, SECTION_HUES, sectionOf } from "./palette";
import { workTheme } from "./work-theme";

type ThemeSelection = { workCode?: string; cardColor?: string };
const ThemeContext = createContext<(value: ThemeSelection) => void>(() => {});

/** Pages take the color of their section; an open work replaces it with its own. */
export function WorkThemeProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<ThemeSelection>({});
  const select = useCallback((value: ThemeSelection) => setSelection(value), []);
  const section = sectionOf(usePathname() ?? "/");
  const theme = workTheme(selection.workCode, selection.cardColor) ?? palette(SECTION_HUES[section]);
  return (
    <ThemeContext.Provider value={select}>
      <div className="work-theme-root" style={theme}>{children}</div>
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
