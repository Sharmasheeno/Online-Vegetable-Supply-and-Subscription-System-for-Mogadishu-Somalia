import { MoonStar, SunMedium } from "lucide-react";
import { useTheme } from "../lib/theme";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="theme-toggle"
    >
      <span className="theme-toggle__icon theme-toggle__icon--left">
        <SunMedium className="h-4 w-4" />
      </span>
      <span className="theme-toggle__icon theme-toggle__icon--right">
        <MoonStar className="h-4 w-4" />
      </span>
      <span className={`theme-toggle__thumb ${isDark ? "theme-toggle__thumb--dark" : ""}`}>
        {isDark ? <MoonStar className="h-4 w-4" /> : <SunMedium className="h-4 w-4" />}
      </span>
    </button>
  );
}
