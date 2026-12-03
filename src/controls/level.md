
# Suggestions

1. Value bubble (tooltip) over the thumb while dragging: reuse `WUPPopupElement` - add related option to enable/disable this behavior
2. Two-thumb range: like Date `multiple: "range"` => value `[a, b]`, two stacked inputs (`pointer-events` only on thumbs) - suggest options
4. Tick marks: option `marks` OR `<datalist>`; value can snap to them - give me example/details about this
5. Threshold colors (`low`/`high`/`optimum` like `<meter>`) for progress bars - probably need to merge it under option.items like it works for wup-circle

# Open questions

- Default text is percent even if range isn't 0..100 (override `renderValue` to change) - instead add option renderValue as callback so user can define render result
- Readonly is announced as "slider, read only, 59%": role of `input[type=range]` can't be changed to `meter`/`progressbar` - add option type: 'progressbar' | 'meter' - so we don't render input and instead set required aria-labels instead
