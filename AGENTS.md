<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Rules

- The wire/node canvas in `src/components/ScrollMorphCanvas.tsx` is vendored verbatim from the wire-lab repo and carries `@ts-nocheck`; keep it unmodified so it stays in sync with its source.
- Canvas colors come from the raw HSL-triplet tokens `--wire-foreground` / `--wire-accent` in `src/styles.css`, since the canvas reads them via `getComputedStyle`.
