import { Moon, Sun, Languages } from "lucide-react";
import { usePerry } from "@/lib/perry-context";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { theme, toggleTheme, lang, setLang } = usePerry();
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setLang(lang === "en" ? "ar" : "en")}
        className="rounded-full"
        aria-label="Toggle language"
      >
        <Languages className="h-4 w-4" />
        <span className="sr-only">{lang}</span>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleTheme}
        className="rounded-full"
        aria-label="Toggle theme"
      >
        {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </Button>
    </div>
  );
}
