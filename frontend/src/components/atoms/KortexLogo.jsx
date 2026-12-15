import React from "react";
import { useKortexTheme } from "@/theme/ThemeContext";

export function KortexLogo({ variant = "header", height = 34 }) {
  const { isDark } = useKortexTheme();
  const src = variant === "sidebar" ? "/kpkp.svg" : "/kortex.svg";

  let filter = "none";
  if (variant === "header" && isDark) {
    filter = "brightness(0) invert(1)";
  } else if (variant === "sidebar" && !isDark) {
    filter = "brightness(0) opacity(0.85)";
  }

  return (
    <img
      src={src}
      alt="Kortex"
      style={{
        height,
        width: "auto",
        objectFit: "contain",
        filter,
      }}
    />
  );
}
