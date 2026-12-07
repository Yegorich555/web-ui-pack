# Level: /simplify review (2026-12-07)

Scope: [src/controls/level.ts](src/controls/level.ts), [src/controls/level.scss](src/controls/level.scss).
Four reviews were run: reuse, simplification, efficiency and altitude.
Recommended set: **B1–B3, C1–C4** (no behaviour change).

## A. Local to level.ts (no behaviour change)

- [ ] **A1** (~−15 lines), `gotKeyDown`, L679-700: replace the `switch` with 3 `if`s. The rtl flip applies to Left/Right only.
  ```ts
  let d = 0;
  if (k === "ArrowUp" || k === "ArrowRight") d = 1;
  else if (k === "ArrowDown" || k === "ArrowLeft") d = -1;
  // marks: browser moves by 10% of bar that can be less than distance between marks
  else if (this.#marks.length && (k === "PageUp" || k === "PageDown")) d = k === "PageUp" ? 10 : -10;
  ```

## B. Cheap performance fixes (no behaviour change)

- [ ] **B1**, L274: the default `renderValue` reads `control._opts` instead of `control.$options`.
  - Today every control builds the options Proxy (observer) at first render, which defeats the lazy init in baseElement.
  - Every drag frame also pays the Proxy get-trap.
- [ ] **B2**, L944: call `renderMarks()` only when needed:
  ```ts
  (!propsChanged || ["step", "from", "to", "min", "max"].some((p) => propsChanged.includes(p))) && this.renderMarks();
  ```
  Today any option change (label, name, validations…) rebuilds every `span[mark]`.
- [ ] **B3**, L904: `setValue` uses `r !== null && this.renderLevel(v)`, so it skips rendering when the control isn't ready.
  - Further option: a private `#inChanges` flag. `setupInitValue` and `convertValue` inside `gotChanges` would then skip rendering, because the final render at L998 runs anyway.
  - Gain: 1 render instead of 2–3 per control at init.
  - Don't reuse `_isStopChanges`: date, popup and notify toggle it.
- [ ] Optional: when a drag goes past min/max, `declineInput` renders the bar a second time in the same frame.
  - Cheap part: pass `a` from `gotInput` into `declineInput(k, x, a)`.
  - Removing the double render entirely is moderate work. It only matters while the pointer is outside the allowed range.

## C. level.scss

- [ ] **C1** (−4): merge the two `&[readonly], [readonly] &, &[w-type]` lists (L31 and L225):
  ```scss
  &[readonly], [readonly] &, &[w-type] {
    cursor: initial;
    [thumb] { display: none; }
  }
  ```
- [ ] **C2** (−4), L231-245: use `&:not([dragging])` instead of resetting `transition: none`:
  ```scss
  @media not all and (prefers-reduced-motion) {
    &:not([dragging]) {
      [fill] { transition: inline-size var(--anim), inset-inline-start var(--anim); }
      [thumb] { transition: inset-inline-start var(--anim); }
    }
  }
  ```
- [ ] **C3** (−2): drop `inset-inline-start: 0` on `[fill]` (L131) and `[thumb]` (L204). JS sets it before the first paint. Needs one visual check.
- [ ] **C4** (0): declare `--gap: calc((var(--thumb) - var(--ctrl-level-h)) / 2 + 0.25em)` next to `--thumb`.
  - L153 becomes `gap: var(--gap)`.
  - L197 becomes `calc(var(--gap) + 1.2em)`; 1.2em is the mark's line-height.
  - This removes the duplicated calc and the unexplained `1.45em`.

## D. Deeper fixes in base classes (they remove Level's special cases but touch other files)

- [ ] **D1**, `baseElement.parseAttr` (baseElement.ts:655): an empty number attribute gives `cloneValue($defaults[prop])` instead of `0`, the same rule as a removed attribute.
  - Removes the `min`/`max` branch of Level's `parseAttr` (L298-300).
  - Also fixes `w-firstweekday=""` → 0 in calendar.ts:270 and date.ts:170.
  - Risk: low.
- [ ] **D2**, `baseElement.#callChanges`: call `mergeDefaults(this._opts)` before `gotChanges`, and before `gotRender` on first connect.
  - Removes the `this._opts.type ?? d.type` and `thumbs ?? d.thumbs` fallbacks (L365-367).
  - Risk: low (`mergeDefaults` is idempotent).
- [ ] **D3**, `baseControl.gotChanges`: when options change, reset `_isValid` and re-validate silently if `$refError` is shown. Also call `goHideError()` in the empty-rules branch of `goValidate` (baseControl.ts:759-765).
  - Removes `_isValid = undefined; goHideError()` from `renderInputs` (L373-374).
  - Also fixes Date `min`/`max`/`exclude` changes.
  - Risk: medium. Run every control's suite and pick a `fromCase` that `onChangeSmart` doesn't swallow.
- [ ] **D4**, base keydown listener (baseControl.ts:1134): skip events that an inner WUP control already got, for example when the nearest control ancestor of `e.target` isn't `this`.
  - Removes the early return in `gotKeyDown` (L666-668) and part of TextRich's `isInp`/`isBar` checks (textRich.ts:1684-1699).
  - Also fixes a latent bug: Escape in a nested control clears the outer one unless the inner one prevents default.
  - Risk: low to medium.
- [ ] **D5**, Home/End and non-mark PageUp/PageDown go through `gotIncrement`.
  - Home/End: `∓Infinity`, which is already clamped to from/to or the last mark.
  - Page keys: 10% of the range, as the browser does.
  - Removes the `setTimeout` "select current position" workaround (L705-707).
  - Risk: low to medium; the page increment must match native behaviour.
- [ ] **D6**: one shared mixin, or a rule in popupElement.scss, for a popup that holds a control. `level.scss:253-262` copies `textRich.scss:334-342` (`padding: 0; border-radius; overflow: visible; margin: 0`).
- [ ] Optional: a `wup-readonly` mixin (`&[readonly], [readonly] &`) used by every control.
  - Other controls only use `&[readonly]`, so a readonly form leaves them unstyled: radio, switch, selectMany, text, textRich.

## Checked and rejected

- **Validation rules via `toArray`** (`(c as WUPLevelControl).toArray(v)` in rules min/max): longer after prettier, no clearer.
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
