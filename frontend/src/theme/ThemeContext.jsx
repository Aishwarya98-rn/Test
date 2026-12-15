import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ConfigProvider, App as AntdApp } from "antd";
import { getKortexAntdTheme } from "./kpmgTheme";

const ThemeContext = createContext({
  mode: "light",
  isDark: false,
  toggleTheme: () => {},
  setThemeMode: () => {},
});

const STORAGE_KEY = "kortex_theme_mode";

export function KortexThemeProvider({ children }) {
  const [mode, setMode] = useState("light");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "dark" || saved === "light") {
        setMode(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore
    }
    document.documentElement.setAttribute("data-theme", mode);
    if (mode === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [mode]);

  const toggleTheme = () => setMode((prev) => (prev === "dark" ? "light" : "dark"));

  const antdTheme = useMemo(() => getKortexAntdTheme(mode), [mode]);

  const value = useMemo(
    () => ({
      mode,
      isDark: mode === "dark",
      toggleTheme,
      setThemeMode: setMode,
    }),
    [mode]
  );

  return (
    <ThemeContext.Provider value={value}>
      <ConfigProvider theme={antdTheme}>
        <AntdApp>{children}</AntdApp>
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}

export function useKortexTheme() {
  return useContext(ThemeContext);
}
