import { LinkedinLogo } from "@phosphor-icons/react";

export function PortfolioFooter() {
  return (
    <footer className="px-8 py-16 md:px-16 lg:px-24">
      <div className="flex items-center justify-between">
        <a
          href="https://martinaperez.com/"
          className="text-lg text-muted-foreground transition-opacity hover:opacity-70"
          style={{ fontFamily: "'Redacted Script', cursive" }}
        >
          martina brel
        </a>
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