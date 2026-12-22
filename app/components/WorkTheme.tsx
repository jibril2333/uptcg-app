"use client";

import { createContext, useCallback, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { smallCover } from "../series-data";
import { SoftScene } from "./SoftScene";
import { workTheme } from "./work-theme";

type ThemeSelection = { workCode?: string; cardColor?: string; cover?: string };
const ThemeContext = createContext<(value: ThemeSelection) => void>(() => {});

/** The wallpaper is the scene the glass sits on: soft, saturated and still. */
export function WorkThemeProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<ThemeSelection>({});
  const select = useCallback((value: ThemeSelection) => setSelection(value), []);
  const theme = workTheme(selection.workCode, selection.cardColor);
  const cover = selection.cover && smallCover(selection.cover);
  return <ThemeContext.Provider value={select}>
    <div className="work-theme-root" style={theme as CSSProperties}>
      <div className="wallpaper" aria-hidden="true">
        <SoftScene
          key={cover ?? theme["--work-ambient"]}
          src={cover}
          colors={cover ? undefined : [theme["--work-ambient"], theme["--work-ambient-secondary"], theme["--work-ambient-tertiary"]]}
          tone="wallpaper"
        />
      </div>
      {children}
    </div>
  </ThemeContext.Provider>;
}

/** The active route owns its theme and releases it when leaving the route. */
export function useWorkTheme(workCode?: string, cardColor?: string, cover?: string) {
  const select = useContext(ThemeContext);
  useEffect(() => {
    select({ workCode, cardColor, cover });
    return () => select({});
  }, [select, workCode, cardColor, cover]);
}
