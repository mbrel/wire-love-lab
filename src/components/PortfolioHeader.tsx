import { SignatureLogo } from "./SignatureLogo";

/** Logo-only header linking back to the main portfolio site. */
export function PortfolioHeader() {
  return (
    <header className="px-8 py-6 md:px-16 lg:px-24">
      <SignatureLogo />
    </header>
  );
}
