# Level: /simplify review (2026-12-07)

Scope: [src/controls/level.ts](src/controls/level.ts), [src/controls/level.scss](src/controls/level.scss).
Four reviews were run: reuse, simplification, efficiency and altitude. Nothing has been applied yet.
Recommended set: **A1–A9, B1–B3, C1–C4**. That is about −60 lines with no behaviour change.

## A. Local to level.ts (no behaviour change)

- [ ] **A1** (~−15 lines), `gotKeyDown`, L679-700: replace the `switch` with 3 `if`s. The rtl flip applies to Left/Right only.
  ```ts
  let d = 0;
  if (k === "ArrowUp" || k === "ArrowRight") d = 1;
  else if (k === "ArrowDown" || k === "ArrowLeft") d = -1;
  // marks: browser moves by 10% of bar that can be less than distance between marks
  else if (this.#marks.length && (k === "PageUp" || k === "PageDown")) d = k === "PageUp" ? 10 : -10;
  ```
- [ ] **A2** (~−7), L844-893: merge `renderLevel` and `renderBar` into `renderLevel(v, isDeclined?)`. `levels()` then runs once per render instead of twice, and `isSlider()` moves out of the per-input loop. `declineInput` calls `renderLevel(this.toValue(a), true)`. The protected `renderBar` is removed.
- [ ] **A3** (~−3), L827: `levels(v = this.#current)` calls `toArray` itself, and `concat` already copies so `slice()` goes. This replaces 4× `this.levels(this.toArray(this.#current))` (L446, L741, L784, L816).
- [ ] **A4** (~−4):
  - `gotInput` (L783-788) reuses `#limits(k, a = this.toArray(this.#current))`.
  - `gotIncrement` (L749) uses `this.#fit(mathFixFP(was + d * this.#step()), Math.min(from, to), Math.max(from, to))` instead of its own clamp. When there are no marks, `#fit` is a plain clamp.
- [ ] **A5** (~−4), L582: `#editor` becomes a getter, `this.$refBubble?.firstElementChild as WUPNumberControl | null`. The popup arrow is a sibling, not a child. This removes the 3 resets (L561, L576, L1007) and the `el.parentElement !== p` check.
- [ ] **A6** (~−3), L371-386: in `renderInputs`, `const isSwap = isSlider !== this.isSlider(); arr.splice(isSwap ? 0 : cnt).forEach((el) => el.remove());`. After that, `this.$refInputs = arr` is unnecessary because it is the same array.
- [ ] **A7** (~−4), L953-959: shorter start to the `convertValue` callback. Unchanged paths must return `v` itself, because `convertValue` compares with `!==`.
  ```ts
  if (n === 1) return Array.isArray(v) ? this.toValue(v) : v;
  const a = this.toArray(v).sort((x, y) => x - y);
  if (!a.length || a.length === n) return v;
  ```
- [ ] **A8** (~−3 to −7), L930-936: set the `marks` and `aria-hidden` attributes once in `renderControl`, then insert with `this.$refFill.after(box)`.
  - Option: keep the box in the track permanently (~−7 lines). Test snapshots change, and the JSDoc at L288 needs updating.
- [ ] **A9** (~−2), L303 and L311: add a top-level `function parseNumbers(s: string): number[] | undefined` for the repeated `split(",").map(Number.parseFloat)` + `every(Number.isFinite)`.
- [ ] **A10** (~0), L779-782: move the readonly rollback from `gotInput` into the `t.oninput` listener, following the "guards at call site" rule:
  ```ts
  t.oninput = (e) => this.$isReadOnly ? this.renderLevel(this.#current) : this.gotInput(...);
  ```
  - Use `#current`, not `$value`: a debounce may be pending.
  - Catch: the editor's `done()` (L637) is currently blocked when readonly is switched on mid-edit, so it needs its own guard.
- [ ] Optional (clarity only), L260 and L262: the `min`/`max` validation rules use `(c as WUPLevelControl).toArray(v)` instead of `([] as number[]).concat(v)`.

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

## Bugs found along the way (for /code-review, outside /simplify)

1. **Storage written on every frame.**
   - With `debounceMs: 0`, every drag frame and arrow auto-repeat calls `setValue` → `storageSet` (baseControl.ts:1055).
   - `storage: "url"` → `history.replaceState` per frame. Safari throws a SecurityError after 100 calls in 30 s (under 2 s of dragging), and the URL may keep a stale value.
   - `localStorage` → a sync write per frame plus a `storage` event in every other tab.
   - Fix: debounce the url write in `baseControl.storageSet`, or skip storage while `[dragging]` and write once on pointerup.
2. **With `thumbs > 1`, errors reach the first thumb only.**
   - `goShowError(err, this.$refInput)` and the `aria-describedby` from `$ariaSpeak` only reach the first input. The "to" thumb doesn't describe a `max` error, and "cleared" isn't announced on the 2nd thumb.
   - Fix: override `goShowError` to target a group element (radio does this at radio.ts:310), or export `toggleDescribedBy` and apply it to all `$refInputs`.
3. **`thumbs` reduced via API mid-edit.** If `thumbs` is reduced while the user types in the bubble editor, `#edit` can point past `$refInputs`, and `done()` calls `undefined.focus()` (L632-633).
   - Fix: a boolean `#edit` with `#active` as the index. `#active` is clamped in `renderInputs`.

## Checked and rejected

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
