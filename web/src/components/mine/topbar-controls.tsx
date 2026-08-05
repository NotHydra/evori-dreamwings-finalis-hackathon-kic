import { Check, ChevronDown, Clock, Moon, Sun } from "@/lib/icons";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n, type Language } from "@/i18n/i18n";
import { cn } from "@/lib/utils";
import { useNow } from "@/lib/use-now";
import { useTheme } from "@/lib/use-theme";

export function LiveClock() {
  const { formatDate, formatTime } = useI18n();
  const now = useNow();

  const date = formatDate(now, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const time = formatTime(now, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  return (
    <div className="hidden items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1 shadow-sm lg:flex">
      <Clock className="size-3.5 shrink-0 text-info-foreground" aria-hidden />
      <div className="flex flex-col leading-tight">
        <span className="text-2xs font-medium text-foreground">{date}</span>
        <span className="font-mono text-2xs tabular-nums text-muted-foreground">
          {time}
        </span>
      </div>
    </div>
  );
}

export function Flag({ lang }: { lang: Language }) {
  if (lang === "id") {
    return (
      <span className="block h-3 w-4 overflow-hidden rounded-[2px] ring-1 ring-border">
        <span className="block h-1.5 bg-signal" />
        <span className="block h-1.5 bg-white" />
      </span>
    );
  }

  return (
    <span className="block h-3 w-4 overflow-hidden rounded-[2px] ring-1 ring-border">
      <svg
        viewBox="0 0 60 36"
        role="img"
        aria-label="English"
        className="h-full w-full"
      >
        <defs>
          <clipPath id="uk-flag-clip">
            <path d="M0 0h60v36H0z" />
          </clipPath>
        </defs>
        <g clipPath="url(#uk-flag-clip)">
          <path fill="#012169" d="M0 0h60v36H0z" />
          <path stroke="#fff" strokeWidth="7.2" d="m0 0 60 36m0-36L0 36" />
          <path stroke="#c8102e" strokeWidth="4.4" d="m0 0 60 36m0-36L0 36" />
          <path stroke="#fff" strokeWidth="12" d="M30 0v36M0 18h60" />
          <path stroke="#c8102e" strokeWidth="7.2" d="M30 0v36M0 18h60" />
        </g>
      </svg>
    </span>
  );
}

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();
  const choices: { lang: Language; code: string; label: string }[] = [
    { lang: "id", code: "ID", label: t("common.language.indonesian") },
    { lang: "en", code: "EN", label: t("common.language.english") },
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm" className="gap-1.5 shadow-sm" />
        }
      >
        <Flag lang={language} />
        {language === "id" ? "ID" : "EN"}
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44 w-fit">
        {choices.map((choice) => (
          <DropdownMenuItem
            key={choice.lang}
            onClick={() => setLanguage(choice.lang)}
            className="gap-4 flex w-full"
          >
            <Flag lang={choice.lang} />
            <span className="flex-1 text-nowrap">{choice.label}</span>
            <div className="flex flex-row gap-1 flex-nowrap">
              <span className="font-mono text-2xs text-muted-foreground">
                {choice.code}
              </span>
              {language === choice.lang && (
                <Check className="size-3.5 text-signal" />
              )}
            </div>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, toggle } = useTheme();
  const isDark = resolvedTheme === "dark";
  return (
    <Button
      variant="outline"
      size="icon-sm"
      onClick={toggle}
      className={cn("shadow-sm", className)}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
    >
      {isDark ? <Sun /> : <Moon />}
    </Button>
  );
}
