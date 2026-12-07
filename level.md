# Level: /simplify review (2026-12-07)

Scope: [src/controls/level.ts](src/controls/level.ts), [src/controls/level.scss](src/controls/level.scss).

## D. Deeper fixes in base classes (they remove Level's special cases but touch other files)

- [ ] **D1**, `baseElement.parseAttr` (baseElement.ts:655): an empty number attribute gives `cloneValue($defaults[prop])` instead of `0`, the same rule as a removed attribute.
  - Removes the `min`/`max` branch of Level's `parseAttr` (L298-300).
  - Also fixes `w-firstweekday=""` → 0 in calendar.ts:270 and date.ts:170.
  - Risk: low.

## Checked and rejected

- **Validation rules via `toArray`** (`(c as WUPLevelControl).toArray(v)` in rules min/max): longer after prettier, no clearer.
- **Passing `a` from `gotInput` into `declineInput`**: with option `thumbs` > 1 the array is the value itself (`toValue`), so it needs a copy anyway; no gain.
- **Small helpers.** A clamp helper (`mathClamp`), a helper for `dispatchEvent(new Event("change"))`, and a helper for `typeof step === "number" && step > 0`: each costs about as many lines as it saves. Routing `levels` through `#step()` changes rounding for step "any" and for marks.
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
- **`$isEmpty` with `null`.** It can't move to base, because baseCombo keeps `null` as a value.
- **`declineInput` timers and `debounceMs`.** Decided earlier (same as TextControl).
