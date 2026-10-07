import posthog from "posthog-js";
import { SignatureLogo } from "./SignatureLogo";

/** Footer matching the main portfolio site: logo left, attribution right;
    stacked and centred on mobile. */

export function PortfolioFooter() {
  return (
    <footer className="px-8 py-16 md:px-16 lg:px-24">
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
        <SignatureLogo />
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
      </div>
    </footer>
  );
}
