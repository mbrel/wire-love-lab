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

- The wire/node canvas in `src/components/ScrollMorphCanvas.tsx` started as a verbatim port of the wire-lab repo and carries `@ts-nocheck`; keep edits minimal and additive (prop-driven) so it stays close to its source.
- Wire segments are drawn through the `wire()` / `wireTo()` helpers inside the frame loop, and closed shapes through `roundPoly()`, whose corners are rounded by the `curvature` prop (border-radius style); add new drawing through these helpers so the rounded-corners control keeps working.
- Canvas colors come from the raw HSL-triplet tokens `--wire-foreground` / `--wire-accent` in `src/styles.css`, since the canvas reads them via `getComputedStyle`.
- Keep the shared portfolio header and footer visually aligned with the 3D Head Mapper project so related experiments retain one recognizable frame.
