/**
 * Signature logotype linking back to the main portfolio site. On hover or
 * keyboard focus the signature is rewritten left to right, like a pen signing
 * it (see .signature-write in styles.css). Skipped for reduced motion.
 */
export function SignatureLogo({ muted = false }: { muted?: boolean }) {
  return (
    <a
      href="https://martinaperez.com/"
      aria-label="Martina Pérez, portfolio"
      data-signature="martina brel"
      className={`signature-write inline-block text-lg ${muted ? "text-muted-foreground" : "text-foreground"}`}
      style={{ fontFamily: "'Redacted Script', cursive" }}
    >
      <span className="signature-ink">martina brel</span>
    </a>
  );
}
