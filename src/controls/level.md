
# Review findings (2026-12-02)

3. Empty value looks the same as `from` and user can't select `from` while value is empty: `renderLevel` sets `input.value = from` => thumb at the start; click at the start / ArrowLeft / Home don't change `input.value` => no `input` event => `$value` stays undefined. Ex: required control without initValue (or after Esc twice): UI shows 0%, form fails with 'This field is required'. Fix: distinct empty state (hide thumb/fill) + handle pointerdown/keydown at the current position when `$value` is undefined
4. RTL: restricted zones (`min`/`max`) are drawn on the wrong side: track gradient is hard-coded `to right` but fill uses `inset-inline-start` and native range runs right-to-left with `dir=rtl`. Fix: `to left` for RTL (`:host(:dir(rtl))`)
5. Readonly form doesn't turn control into progress bar: thumb/halo/cursor rules match only own `&[readonly]`, but `<wup-form readonly>` sets attr on form (`gotInput` rolls back changes via `$isReadOnly`) => thumb with hover/focus halo is visible but dragging does nothing. Fix: add `[readonly] &` next to `&[readonly]` (like `[disabled] &` in baseControl.scss)
6. Decreasing key can increase value: `gotInput` clamps raw to `min` even if current `$value` (set via API) is already less than `min`. Ex: min=10, `$value = 5` => ArrowLeft => raw=4 => value jumps to 10. The same for `max` & ArrowRight. Fix: clamp only in the direction of user move (compare with current `$value`)
7. Nit. `w-initvalue` silently accepts garbage: `parse` uses `Number.parseFloat` (reads numeric prefix) => `w-initvalue="50px"` or storage `"7e"` gives 50 / 7 without error while `w-min="50px"` throws 'Expected number'. Fix: `+text` (reject empty string)
8. Nit. Window listeners (`pointerup`/`pointercancel` in `gotPointerDown`) and decline timer (300ms in `declineInput`) aren't tied to `disposeLst`/`gotRemoved` => detached element is kept alive & `renderLevel` is called on it (ex: modal closes while user holds thumb)
9. Nit. Every pixel of drag is a full user change: each `input` event => `setValue(userInput)` => `$change`, validation, storage write (see Suggestions 1). Ex: from=0, to=1000, step=1 with storageKey => hundreds of `$change` events & localStorage writes per drag + syncing other controls with the same key. Fix: commit on `change` (release) and only render on `input` OR throttle
10. Nit. Screen-readers can get value different from visible: native input sanitizes `input.value` to from/to/step => `aria-valuenow` follows snapped value but `aria-valuetext` & fill use raw `$value`. Ex: step=5, `$value = 12` => `aria-valuenow=10`, text `12%`. Fix: set `aria-valuenow` from `$value` explicitly OR document it

# Suggestions

1. `$change` fires on every drag step (`input` event) => with `storageKey` it writes to storage on every step. Options: fire it on release only (`change` event) OR debounce it
2. Value bubble (tooltip) over the thumb while dragging: reuse `WUPPopupElement`
3. Tick marks: option `marks` OR `<datalist>`; value can snap to them
4. Two-thumb range: like Date `multiple: "range"` => value `[a, b]`, two stacked inputs (`pointer-events` only on thumbs)
5. Vertical layout: `writing-mode: vertical-lr` on input + `aria-orientation`
6. Threshold colors (`low`/`high`/`optimum` like `<meter>`) for progress bars

# Open questions

- Esc follows BaseControl `clearActions`: 1st press => init value, 2nd => empty value. Is it ok for a slider?
- Value set via API out of `from..to` (or `min..max`) is kept as is: fill stops at 100% but text shows `120%`
- Default text is percent even if range isn't 0..100 (override `renderValue` to change)
- Restricted parts of bar (options `min`, `max`) are rendered by `--ctrl-level-off` (lighter track); the fill covers the part before `min`
- Readonly is announced as "slider, read only, 59%": role of `input[type=range]` can't be changed to `meter`/`progressbar`
