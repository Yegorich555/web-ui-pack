
# Review findings (2026-12-02)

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
