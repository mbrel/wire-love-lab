import { LinkedinLogo } from "@phosphor-icons/react";
import posthog from "posthog-js";

export function PortfolioFooter() {
  return (
    <footer className="px-8 py-16 md:px-16 lg:px-24">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          An experiment by{" "}
          <a
            href="https://martinaperez.com/me"
            onClick={() => posthog.capture("attribution_clicked")}
            className="font-semibold text-foreground/80 underline decoration-current/30 underline-offset-2 transition-colors hover:text-foreground"
          >
            Martina Pérez
          </a>
        </p>
        <a
          href="https://www.linkedin.com/in/martinabrel/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Martina Brel on LinkedIn"
          className="text-foreground transition-colors hover:text-foreground/50"
        >
          <LinkedinLogo size={20} />
        </a>
      </div>
    </footer>
  );
}