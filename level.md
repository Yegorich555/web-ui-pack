# Level: /simplify review (2026-12-07)

Scope: [src/controls/level.ts](src/controls/level.ts), [src/controls/level.scss](src/controls/level.scss).

## Checked and rejected

- **`#marks` vs `$refMarks` children.** Both are needed: sorted numbers for snapping and keys, elements for display.
- **`#texts`.** Recomputing it would show the allowed value in the bubble during a declined input.
- **Drag and scroll helpers.** `onScroll` forces `overflow:hidden`/`touch-action:none` and turns swipes into increments. `onSwipe` ignores the mouse and handles horizontal swipes only. The 8px threshold is a local constant in sortElement.
- **`px2Number` for halo size.** It drops fractions (13.33px becomes 13).
- **Sharing `renderEditor` with `TextRichPrompt`.** The meanings differ: Level applies on focusout, TextRich cancels; Level fits the value, TextRich validates.
- **`onFocusLost` for the editor.** It delays while the mouse is down, so the typed value would override the pointed one.
- **Inlining `renderBubble`/`renderEditor`.** Saves ~5 lines but loses the `renderX` override hooks.
- **Vertical SCSS overrides (L97-112).** Not safe to remove without a browser check.
- **Halo `box-shadow` written twice.** One copy is inside a media query, the other isn't.
- **Required star (scss L57-62).** It can't use base's `[aria-required] + strong`, because strong comes before the inputs.
- **Hot-path reads and closures.**
  - `getBoundingClientRect` per move: read before writes, so no layout thrashing. Caching at pointerdown breaks scroll during a drag.
  - `getComputedStyle`: not in hot paths.
  - `toPercent` per mark: negligible.
  - Drag closures are dropped in `#stopDragging`; there are no leaks.
- **`:has()` selectors.** Not invalidated by per-frame writes.
- **Transitions on layout properties.** Small absolutely-positioned elements, and they're off while dragging.
- **`setupInput` loops and the `validations` getter.** The loops match radio, and the getter is the single source for required, rules and `[required]`, as Date does.
- **`toArray`/`toValue` around the thumb count.** Matches Calendar/Date `multiple`.
- **`declineInput` timers and `debounceMs`.** Decided earlier (same as TextControl).
