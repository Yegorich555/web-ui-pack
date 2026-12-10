import { AttributeMap, AttributeTypes, inheritDefaults } from "../baseElement";
import { mathFixFP, mathScaleValue } from "../helpers/math";
import WUPPopupElement from "../popup/popupElement";
import { PopupOpenCases } from "../popup/popupElement.types";
import WUPBaseControl, { SetValueReasons, toggleDescribedBy } from "./baseControl";
import WUPNumberControl from "./number";

WUPNumberControl.$use();

const tagName = "wup-level";
declare global {
  namespace WUP.Level {
    interface EventMap extends WUP.BaseControl.EventMap {}
    interface ValidityMap extends WUP.BaseControl.ValidityMap {
      /** If $value < pointed shows message 'Min value is {x}' */
      min: number;
      /** If $value > pointed shows message 'Max value is {x}' */
      max: number;
    }
    /** Tick mark on the bar (see $options.step) */
    interface Mark {
      /** Position of mark on the bar */
      value: number;
      /** Text under the mark; it's text of value also (default renderValue) */
      text?: string;
    }
    interface NewOptions {
      /** Role of control
       * * `slider` - user changes value by pointer & keyboard
       * * `progressbar` - progress of task; `meter` - measurement in known range (disk usage, battery level)
       * * progressbar & meter are indicators: value is changed via API only, control isn't focusable & isn't validated
       * @defaultValue "slider" */
      type: "slider" | "progressbar" | "meter";
      /** Value at the start of bar; expected `from < to` (reversed bar isn't supported)
       * @defaultValue 0 */
      from: number;
      /** Value at the end of bar
       * @defaultValue 100 */
      to: number;
      /** The lowest value user can select: thumb is rolled back to it (restricted part of bar is dimmed)
       * * use `validations.min` instead to allow lower value with error message
       * @defaultValue null */
      min: number | null;
      /** The highest value user can select: thumb is rolled back to it (restricted part of bar is dimmed)
       * * use `validations.max` instead to allow higher value with error message
       * @defaultValue null */
      max: number | null;
      /** Increment of value changed by user (pointer, arrows, mouse wheel); value set via API isn't rounded
       * * `0` - without rounding: arrows change value by 1% of bar
       * * array - tick marks on the bar: user selects their values only; arrows move to the next mark, PageUp/PageDown by 10 marks
       * * text of mark is text of value (default renderValue); long texts at the ends overflow the control: increase css-var `--ctrl-level-padding`
       * * css: mark gets [on] inside the filled part & [off] outside of options min, max
       * * marks outside of options from, to are ignored
       * @example
       * step: 5,
       * step: [0, 10, 25, 50, 100],
       * step: [{ value: 0, text: "Junior" }, { value: 1, text: "Middle" }, { value: 2, text: "Senior" }], to: 2,
       * @defaultValue 1 */
      step: number | Array<number | Mark>;
      /** Delay (ms) after user stops dragging/pressing keys before $value is changed (validation & $change event wait for it)
       * * bar & text of value are updated at once
       * @defaultValue 0 */
      debounceMs: number;
      /** Vertical layout: bar from bottom (`from`) to top (`to`)
       * @defaultValue false */
      isVertical: boolean;
      /** Text after value: in text of value (default renderValue) & in number control of `bubble: "edit"`
       * @example
       * postfix: " °C", // value 21.5 => "21.5 °C"
       * @defaultValue "" */
      postfix: string;
      /** Returns text of value: visible & announced by screen-readers; it isn't called for empty value
       * @param percent position of value on the bar: 0..100 (value set via API can be out of it)
       * @defaultValue text of mark (option step) OR value + postfix
       * @example
       * renderValue: (v) => `${Math.floor(v / 60)}h ${v % 60}m`, */
      renderValue: (value: number, percent: number, control: WUPLevelControl<any>) => string;
      /** Popup over the thumb
       * * `true` - shows text of value while user drags the thumb
       * * `"edit"` - the same with number control: click without move OR Enter focuses it to type value
       * * typed value is applied on Enter or focus out (Escape cancels): it's limited by options from, to, min, max & neighbors
       *   (the nearest mark for step as marks) but isn't rounded to step
       * @defaultValue false */
      bubble: boolean | "edit";
      /** Count of thumbs (values) on the bar; `2+` - $value is sorted array (set it sorted via API)
       * * `2` - range `[a, b]`: bar is filled between thumbs
       * * `3+` - points on the scale `[a, b, c...]`
       * * thumb can't pass its neighbors; pointer moves the nearest thumb
       * * every thumb is a tab stop named as label + `WUPLevelControl.$ariaThumb` ("from", "to", "1 of 3"...)
       * * visible text: values joined by `WUPLevelControl.$delimiter`
       * * css-vars `--p1`, `--p2`... on [track] are positions of thumbs (ex. to paint zones between them)
       * * changing the option converts $value & $initValue: extra values are removed (the first & the last are kept),
       *   missing ones are added at the end
       * @example
       * thumbs: 2, // $value is [20, 80]
       * @defaultValue 1 */
      thumbs: number;
    }
    interface Options<T = number | number[], VM = ValidityMap> extends WUP.BaseControl.Options<T, VM>, NewOptions {}
    interface JSXProps<C = WUPLevelControl> extends WUP.BaseControl.JSXProps<C>, WUP.Base.OnlyNames<NewOptions> {
      /** Role of control: `slider` - user changes value; `progressbar` & `meter` - indicators (value is changed via API only)
       * @defaultValue "slider" */
      "w-type"?: "slider" | "progressbar" | "meter";
      /** Value at the start of bar; expected `from < to`
       * @defaultValue 0 */
      "w-from"?: number;
      /** Value at the end of bar
       * @defaultValue 100 */
      "w-to"?: number;
      /** User can't select value less than min; empty string => null
       * @defaultValue null */
      "w-min"?: number | "";
      /** User can't select value more than max; empty string => null
       * @defaultValue null */
      "w-max"?: number | "";
      /** Increment of value changed by user (keyboard/pointer); tick marks (user selects their values only):
       * values separated by comma OR global reference to array of values/objects `{ value, text }`
       * @example "5" OR "0, 10, 25, 50, 100" OR "window.myMarks"
       * @defaultValue 1 */
      "w-step"?: number | string;
      /** Debounce time to wait for user finishes dragging/pressing keys to start validate and provide $change event
       * @defaultValue 0 */
      "w-debounceMs"?: number;
      /** Vertical layout: bar from bottom (`from`) to top (`to`)
       * @defaultValue false */
      "w-isVertical"?: WUP.Base.JSXBoolAttr;
      /** Part after value: used in text of value (default renderValue) & in number control in popup (option bubble "edit")
       * @defaultValue "" */
      "w-postfix"?: string;
      /** Returns text of value; Global reference to function
       * @example
       * ```js
       * window.renderDuration = (v) => `${Math.floor(v / 60)}h ${v % 60}m`;
       * <wup-level w-renderValue="window.renderDuration"></wup-level>
       * ``` */
      "w-renderValue"?: string;
      /** Popup over the thumb: shows value while user drags the thumb;
       * `edit` - number control instead of text in popup: user types value in it on click without move or Enter
       * @defaultValue false */
      "w-bubble"?: WUP.Base.JSXBoolAttr | "edit";
      /** Count of thumbs (values) on the bar: `2` - range `[a, b]`; `3+` - points on the scale `[a, b, c...]`
       * @defaultValue 1 */
      "w-thumbs"?: number;
      /** Default value; with option `thumbs` > 1 values are separated by comma
       * @example "50" OR "20, 80" */
      "w-initValue"?: number | string;
    }
  }

  interface HTMLElementTagNameMap {
    [tagName]: WUPLevelControl; // add element to document.createElement
  }
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      /** Form-control with level bar (slider/range); in readonly mode it's progress bar
       *  @see demo {@link https://yegorich555.github.io/web-ui-pack/control/level}
       *  @see {@link WUPLevelControl} */
      [tagName]: WUP.Base.ReactHTML<WUPLevelControl> & WUP.Level.JSXProps; // add element to tsx/jsx intellisense (react)
    }
  }
}

// @ts-ignore - because Preact & React can't work together
declare module "preact/jsx-runtime" {
  namespace JSX {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    interface HTMLAttributes<RefType> {}
    interface IntrinsicElements {
      /** Form-control with level bar (slider/range); in readonly mode it's progress bar
       *  @see demo {@link https://yegorich555.github.io/web-ui-pack/control/level}
       *  @see {@link WUPLevelControl} */
      [tagName]: HTMLAttributes<WUPLevelControl> & WUP.Level.JSXProps; // add element to tsx/jsx intellisense (preact)
    }
  }
}

/** Form-control with level bar (slider/range); in readonly mode it's progress bar
 * @see demo {@link https://yegorich555.github.io/web-ui-pack/control/level}
 * @example
  const el = document.createElement("wup-level");
  el.$options.name = "volume";
  el.$options.step = 5;
  el.$options.min = 10; // user can't select less than 10
  el.$initValue = 50;
  const form = document.body.appendChild(document.createElement("wup-form"));
  form.appendChild(el);
  // or HTML
  <wup-form>
    <wup-level w-name="volume" w-step="5" w-min="10" w-initvalue="50"/>
    <wup-level w-name="price" w-thumbs="2" w-initvalue="20, 80"/> // range: $value is [20, 80]
  </wup-form>;
 * @tutorial innerHTML @example
 * <label>
 *    <strong>{$options.label}</strong>
 *    <span value aria-hidden>50</span>
 *    <span track style="--p1: 50%">
 *      <input type='range'/> // per thumb; or single <span role='progressbar|meter'/> for $options.type
 *      <span fill></span>
 *      <span marks aria-hidden> // $options.step as marks
 *        <span mark on style="--pos: 50%">Middle</span> // per mark: [on] - inside the filled part, [off] - restricted by $options.min/max
 *      </span>
 *      <span thumb active></span> // per value: $options.thumbs; [active] - thumb that user changes (focused/dragged)
 *    </span>
 * </label>
 * <wup-popup tooltip aria-hidden>50</wup-popup> // $options.bubble: while dragging
 * <wup-popup><wup-num/></wup-popup> // $options.bubble "edit": while dragging, on click without move or Enter */
export default class WUPLevelControl<
  ValueType extends number | number[] = number,
  TOptions extends WUP.Level.Options = WUP.Level.Options,
  EventMap extends WUP.Level.EventMap = WUP.Level.EventMap
> extends WUPBaseControl<ValueType, TOptions, EventMap> {
  #ctr = this.constructor as typeof WUPLevelControl;

  static get $styleRoot(): string {
    return "";
  }

  static get $style(): string {
    return super.$style;
  }

  /** Delimiter between texts of values (option `thumbs` > 1): visible text & popup over the thumb */
  static $delimiter = " – ";

  /** Returns accessible name of thumb appended to label (option `thumbs` > 1): `from` & `to` for 2 thumbs, `1 of 3`... otherwise
   * @param k index of thumb
   * @param n count of thumbs */
  static $ariaThumb(k: number, n: number): string {
    if (n === 2) {
      return k ? __wupln("to", "aria") : __wupln("from", "aria");
    }
    return __wupln(`${k + 1} of ${n}`, "aria");
  }

  /** Returns true if value is empty; `null` is empty also (it comes from form models via API); empty array (option `thumbs` > 1) is empty also */
  static override $isEmpty(v: unknown): boolean {
    return v == null || (Array.isArray(v) && !v.length);
  }

  /** Compares by valueOf(); arrays (option `thumbs` > 1) are equal if contain the same values in the same order */
  static override $isEqual(v1: unknown, v2: unknown, c: WUPBaseControl): boolean {
    if (Array.isArray(v1) && Array.isArray(v2)) {
      return v1.length === v2.length && v1.every((v, i) => super.$isEqual(v, v2[i], c));
    }
    return super.$isEqual(v1, v2, c);
  }

  static get mappedAttributes(): Record<string, AttributeMap> {
    const m = super.mappedAttributes;
    m.min.type = AttributeTypes.number;
    m.max.type = AttributeTypes.number;
    m.bubble = { type: AttributeTypes.parseCustom, parse: (s) => (s === "edit" ? s : s !== "false") };
    return m;
  }

  static $defaults: WUP.Level.Options = inheritDefaults(WUPBaseControl.$defaults, {
    validationRules: inheritDefaults(WUPBaseControl.$defaults.validationRules, {
      // option `thumbs` > 1: the first & the last values are checked
      min: (v, setV, c) =>
        (v == null || Math.min(...([] as number[]).concat(v)) < setV) &&
        __wupln(`Min value is ${setV}${(c as WUPLevelControl)._opts.postfix}`, "validation"),
      max: (v, setV, c) =>
        (v == null || Math.max(...([] as number[]).concat(v)) > setV) &&
        __wupln(`Max value is ${setV}${(c as WUPLevelControl)._opts.postfix}`, "validation"),
    }),
    type: "slider",
    from: 0,
    to: 100,
    min: null,
    max: null,
    step: 1,
    debounceMs: 0,
    isVertical: false,
    postfix: "",
    renderValue: (v, _percent, control) => {
      const { step, postfix } = control._opts; // not $options: it creates observer (lazy) & get-trap per frame of dragging
      const m = Array.isArray(step) && step.find((x) => typeof x === "object" && x.value === v);
      return (m && (m as WUP.Level.Mark).text) || `${v}${postfix}`;
    },
    bubble: false,
    thumbs: 1,
  });

  /** Reference to element with text of value (visible part; screen-readers get it via `aria-valuetext`) */
  $refValue = document.createElement("span");
  /** Reference to background bar (from `options.from` to `options.to`) */
  $refTrack = document.createElement("span");
  /** Reference to filled part of bar: from `options.from` to value OR between the first & the last thumbs (option `thumbs` > 1) */
  $refFill = document.createElement("span");
  /** Reference to container of tick marks (see $options.step): it's appended to $refTrack if marks exist */
  $refMarks = document.createElement("span");
  /** References to thumbs: one per value (see $options.thumbs) */
  $refThumbs: HTMLElement[] = [];
  /** References to `input[type=range]` per thumb OR single `span[role]` for indicators (see $options.type); the first one is $refInput */
  $refInputs: HTMLInputElement[] = [this.$refInput];
  /** Reference to popup over the thumb (see $options.bubble): text of value OR number control to type value */
  $refBubble?: WUPPopupElement;

  override parseAttr(type: AttributeTypes, attrValue: string, propName: string, attrName: string): any {
    if (propName === "step" && Number.isNaN(+attrValue)) {
      // marks: values separated by comma OR global reference
      return attrValue.includes(",")
        ? attrValue.split(",").map(Number.parseFloat)
        : super.parseAttr(AttributeTypes.reference, attrValue, propName, attrName);
    }
    return super.parseAttr(type, attrValue, propName, attrName);
  }

  /** Returns number OR array of numbers separated by comma (option `thumbs` > 1); not numbers are skipped (empty text => undefined) */
  override parse(text: string): ValueType | undefined {
    return this.toValue(
      text
        .split(",")
        .map(Number.parseFloat)
        .filter((v) => !Number.isNaN(v))
    );
  }

  override valueToStorage(v: ValueType | null): string | null {
    return Array.isArray(v) ? v.join("_") : super.valueToStorage(v);
  }

  override valueFromStorage(str: string): ValueType | undefined {
    return super.valueFromStorage(str.split("_").join(",")); // option `thumbs` > 1: values are joined by `_`
  }

  /** Returns values as new array sorted ascending: one item per thumb (thumb `k` gets the k-th value); empty value => []
   *  so user input gives sorted $value even if unsorted one is set via API */
  toArray(v: ValueType | number[] | undefined | null): number[] {
    return v == null ? [] : ([] as number[]).concat(v).sort((x, y) => x - y);
  }

  /** Returns value in format of $options.thumbs: number OR array (empty array => undefined) */
  toValue(a: number[]): ValueType | undefined {
    if (!a.length) {
      return undefined;
    }
    return (this._opts.thumbs > 1 ? a : a[0]) as ValueType;
  }

  protected override renderControl(): void {
    const lbl = this.$refLabel;
    lbl.appendChild(this.$refTitle);

    const v = lbl.appendChild(this.$refValue);
    v.setAttribute("value", "");
    v.setAttribute("aria-hidden", true); // inputs announce it via aria-valuetext

    const t = lbl.appendChild(this.$refTrack);
    t.setAttribute("track", "");
    t.appendChild(this.$refFill).setAttribute("fill", "");
    const m = this.$refMarks; // appended in renderMarks if marks exist
    m.setAttribute("marks", "");
    m.setAttribute("aria-hidden", true); // decorative: inputs announce text of value via aria-valuetext
    this.renderInputs(); // options are already parsed from attributes: so inputs aren't replaced in gotChanges
    this.appendChild(lbl);
  }

  /** Returns true if input[type=range] is rendered (`$options.type` is slider); doesn't depend on readonly/disabled */
  protected isSlider(): boolean {
    return this.$refInput.tagName === "INPUT";
  }

  /** Returns validations enabled by user & defaults; indicators (`$options.type` progressbar or meter) aren't validated */
  protected override get validations(): WUP.BaseControl.Options["validations"] | undefined {
    return this.isSlider() ? super.validations : undefined;
  }

  /** Called on render & when `$options.type` or `$options.thumbs` is changed: renders input[type=range] per thumb for slider
   *  OR single span[role] for progressbar & meter (role of input[type=range] can't be changed: screen-readers announce it as slider even in readonly mode);
   *  thumbs are rendered per value for any type */
  protected renderInputs(): void {
    const d = this.#ctr.$defaults;
    const type = this._opts.type ?? d.type; // called before defaults are merged
    const n = Math.max(this._opts.thumbs ?? d.thumbs, 1);
    const isSlider = type === "slider";
    const cnt = isSlider ? n : 1;
    const t = this.$refTrack;

    const arr = this.$refInputs;
    const isSwap = isSlider !== this.isSlider();
    if (isSwap) {
      this._isValid = undefined; // validations depend on type: so $isValid is re-checked
      !isSlider && this.goHideError(); // indicator isn't validated; before swap: error is tied to current inputs
    }
    arr.splice(isSwap ? 0 : cnt).forEach((el) => el.remove());
    while (arr.length < cnt) {
      const el = document.createElement(isSlider ? "input" : "span") as HTMLInputElement;
      isSlider && (el.type = "range");
      arr.push(el);
    }
    // inputs are transparent over the track (before fill & thumbs); new ones are after existing: otherwise focused one loses focus
    arr.forEach((el) => !el.parentElement && t.insertBefore(el, this.$refFill));
    const i = arr[0];
    this.$refInput = i;
    if (isSlider) {
      i.id ||= this.#ctr.$uniqueId;
      i.type = "range"; // initial $refInput
    } else {
      i.setAttribute("role", type);
    }
    this.setAttr.call(this.$refLabel, "for", isSlider && i.id);

    const th = this.$refThumbs;
    while (th.length < n) {
      const el = t.appendChild(document.createElement("span"));
      el.setAttribute("thumb", "");
      th.push(el);
    }
    th.splice(n).forEach((el, k) => {
      el.remove();
      t.style.removeProperty(`--p${n + k + 1}`);
    });
    this.setActive(Math.min(this._active, n - 1));
  }

  /** Index of thumb that user changes (focused or dragged one): keyboard, mouse wheel & popup over the thumb are related to it */
  protected _active = 0;
  /** Sets index of thumb that user changes & attr [active] on it */
  protected setActive(k: number): void {
    this._active = k;
    this.$refThumbs.forEach((el, i) => this.setAttr.call(el, "active", i === k, true));
  }

  protected override gotReady(): void {
    super.gotReady();
    const t = this.$refTrack;
    // on track: inputs are replaced on `$options.type` & `$options.thumbs` changes
    // readonly: rollback changes of browser (attr [readonly] isn't supported by input[type=range])
    t.oninput = (e) =>
      this.$isReadOnly
        ? this.renderLevel(this.current)
        : this.gotInput(this.$refInputs.indexOf(e.target as HTMLInputElement));
    // WARN: there is no `onfocusin` in HTML spec
    this.appendEvent(t, "focusin", (e) => {
      const k = this.$refInputs.indexOf(e.target as HTMLInputElement);
      k > -1 && this.setActive(k);
    });
    // WARN: handlers return nothing: returned `false` cancels event (readonly control isn't focused by click)
    this.$refLabel.onpointerdown = (e) => {
      this.isSlider() && !this.$isDisabled && !this.$isReadOnly && this.gotPointerDown(e);
    };
    // otherwise label click focuses the first input (labelable element): number control in popup (focused on pointerup) loses focus
    // OR another thumb loses focus (option `thumbs` > 1)
    this.$refLabel.onclick = (e) => {
      (this._isEdit || this.$refInputs.length > 1) && e.preventDefault();
    };
  }

  /** Called when user presses pointer on control: the whole control is interactive (not only input[type=range] with css pointer-events: none)
   * so the nearest thumb is moved according to pointer position along the track; events `input` & `change` are fired on input like native;
   * stacked thumbs (at the same position) are chosen by direction of dragging (option `thumbs` > 1);
   * attr [dragging] is set while user holds pointer; popup with value is shown during the dragging (see $options.bubble) */
  protected gotPointerDown(e: PointerEvent): void {
    if (e.button || this.hasAttribute("dragging")) {
      return; // other pointers are ignored during the dragging (multi-touch)
    }
    const { from, to, isVertical } = this._opts;
    const isRtl = getComputedStyle(this.$refTrack).direction === "rtl"; // vertical track is rtl: from bottom to top
    const was = this.current;
    const pos = this.levels(was);
    const getValue = (ev: PointerEvent): number => {
      const r = this.$refTrack.getBoundingClientRect();
      let perc = isVertical ? (ev.clientY - r.top) / r.height : (ev.clientX - r.left) / r.width;
      isRtl && (perc = 1 - perc);
      return mathScaleValue(perc, 0, 1, from, to);
    };
    // the nearest thumb: `a`; stacked thumbs `a...b` (at the same position)
    const x0 = getValue(e);
    let a = 0;
    for (let k = 1; k < pos.length; ++k) {
      Math.abs(pos[k] - x0) < Math.abs(pos[a] - x0) && (a = k);
    }
    let b = a;
    while (pos[b + 1] === pos[a]) {
      ++b;
    }
    let k: number | undefined = a === b ? a : undefined; // stacked thumbs: defined by direction of dragging
    // number control in popup loses focus & applies typed value: before changing (otherwise it overrides pointed one)
    // & before showing popup (otherwise it's hidden on applying)
    const focus = (): void => {
      const i = this.$refInputs[k ?? a];
      i !== document.activeElement && i.focus(); // => focusin => setActive
    };
    let isMoved = false; // click without move opens number control in popup: see $options.bubble "edit"
    const go = (ev: PointerEvent, isUp?: boolean): void => {
      const x = getValue(ev);
      if (k == null) {
        if (!isMoved && !isUp) {
          return; // stacked thumbs: wait for direction
        }
        k = x > pos[a] ? b : a;
      }
      focus();
      const i = this.$refInputs[k];
      const prev = i.value;
      i.value = x.toString(); // browser fits it to from, to, step itself
      // value is empty & user pointed to current position: input.value isn't changed but it's selected
      (i.value !== prev || this.$isEmpty) && i.dispatchEvent(new Event("input", { bubbles: true })); // => gotInput
    };
    let isStarted = false;
    const start = (): void => {
      isStarted = true;
      focus();
      this._opts.bubble && this.goShowBubble();
    };
    this.setAttribute("dragging", "");
    // touch: value is changed on release or on move along the bar only, otherwise page scrolling via control changes value
    // WARN: browser fires pointermove before pointercancel when it starts scrolling
    if (e.pointerType !== "touch") {
      start();
      go(e);
    }

    const l = this.$refLabel;
    l.setPointerCapture(e.pointerId); // events go to label even outside of it & other elements aren't hovered during the dragging
    l.onpointermove = (ev) => {
      if (ev.pointerId === e.pointerId) {
        const dx = Math.abs(ev.clientX - e.clientX);
        const dy = Math.abs(ev.clientY - e.clientY);
        isMoved ||= dx >= 8 || dy >= 8; // threshold: possible small move during the click (sortElement the same)
        !isStarted && (isVertical ? dy > dx : dx > dy) && start();
        isStarted && go(ev);
      }
    };
    l.onpointerup = (ev) => {
      if (ev.pointerId === e.pointerId) {
        const isUp = ev.type === "pointerup";
        isUp && go(ev, true);
        this.stopDragging();
        const v = this.current;
        this.renderLevel(v); // rollback declined input
        !this.#ctr.$isEqual(v, was, this) &&
          this.$refInputs[k ?? a].dispatchEvent(new Event("change", { bubbles: true }));
        // after rollback: closing popup isn't updated
        isUp && !isMoved && this._opts.bubble === "edit" ? this.goEdit() : this.goHideBubble();
      }
    };
    l.onpointercancel = l.onpointerup;
  }

  /** Called on showing popup over the thumb (see $options.bubble): popup follows the active thumb (focused or dragged one) */
  protected renderBubble(): WUPPopupElement {
    const p = document.createElement("wup-popup");
    const o = p.$options;
    o.openCase = PopupOpenCases.onInit;
    o.target = this.$refTrack;
    o.arrowEnable = true;
    const th = this.$refThumbs;
    const halo = parseFloat(getComputedStyle(this.$refTrack).fontSize) / 2; // box-shadow of focused thumb: 0.5em
    o.offset = [halo, halo];
    const { $top, $bottom, $left, $right } = WUPPopupElement.$placements;
    o.placement = this._opts.isVertical
      ? [$right.$middle.$adjust, $left.$middle.$adjust]
      : [$top.$middle.$adjust, $bottom.$middle.$adjust];
    p.getTargetRect = () => th[this._active].getBoundingClientRect();
    return this.appendChild(p);
  }

  /** Called when need to show popup over the thumb (see $options.bubble); closing one is re-opened;
   * content follows value (see renderLevel): text of value OR number control for $options.bubble "edit" */
  protected goShowBubble(): void {
    this.$refBubble ??= this.renderBubble();
    const p = this.$refBubble;
    const k = this._active;
    if (this._opts.bubble === "edit") {
      let el = this.editor;
      if (!el) {
        el = this.renderEditor();
        p.replaceChildren(el);
      }
      if (!this._isEdit) {
        const [lo, hi] = this.getLimits(k);
        // allowed range: error is shown in number control, this control gets the nearest allowed value
        el.$options.validations = { min: lo, max: hi };
        el.$options.label = this.getThumbLabel(k); // visible for screen-readers only (see css)
        el.$value = this.toArray(this.current)[k];
      }
    } else {
      p.textContent = this._texts[k] ?? ""; // removes number control also
    }
    this.setAttr.call(p, "tooltip", !this.editor, true);
    this.setAttr.call(p, "aria-hidden", !this.editor); // screen-readers get text via aria-valuetext
    p.$open();
  }

  /** Called when need to hide popup over the thumb (see $options.bubble): it's removed after closing */
  protected goHideBubble(): void {
    const p = this.$refBubble;
    p?.$close().then((isClosed) => {
      if (isClosed && p === this.$refBubble) {
        p.remove();
        this.$refBubble = undefined;
      }
    });
  }

  /** Returns number control in popup (see $options.bubble "edit"): the only child element (arrow is sibling of popup) */
  protected get editor(): WUPNumberControl | null {
    return (this.$refBubble?.firstElementChild as WUPNumberControl) ?? null;
  }

  /** True if user types value of active thumb in number control in popup (see goEdit);
   * active thumb isn't changed meanwhile: focusout of number control (applies value) happens before focusin of another thumb;
   * option `thumbs` reduced via API: active one is clamped to the last thumb (the last value is kept on converting) */
  protected _isEdit = false;
  /** Called on click without move & Enter (see $options.bubble "edit"): focuses number control in popup to type value of active thumb;
   * Enter & focus out apply value (not rounded to step), Escape cancels; Enter & Escape return focus to thumb */
  protected goEdit(): void {
    this.goShowBubble();
    this._isEdit = true;
    const el = this.editor!;
    // option selectOnFocus: typed value replaces current one
    el.$isReady ? el.focus() : (el.$options.autoFocus = true); // otherwise focus handlers aren't ready yet
  }

  /** Returns allowed range of value for thumb `k`: options from, to, min, max & neighbors (thumb can't pass them)
   * @param a values per thumb; positions of thumbs by default (empty value: spread ones, see levels) */
  protected getLimits(k: number, a = this.levels()): [number, number] {
    const { from, to, min, max } = this._opts;
    return [
      Math.max(min ?? -Infinity, from, a[k - 1] ?? -Infinity),
      Math.min(max ?? Infinity, to, a[k + 1] ?? Infinity),
    ];
  }

  /** Returns accessible name of thumb `k`: label + `$ariaThumb` (option `thumbs` > 1) */
  protected getThumbLabel(k: number): string | null {
    const lbl = this.getLabel();
    const n = this.$refThumbs.length;
    return n > 1 ? `${lbl ?? ""} ${this.#ctr.$ariaThumb(k, n)}`.trim() : lbl;
  }

  /** Called on showing popup with $options.bubble "edit": returns number control that follows value of active thumb & allows to type it (see goEdit) */
  protected renderEditor(): WUPNumberControl {
    const el = document.createElement("wup-num");
    const o = el.$options;
    o.selectOnFocus = true; // typed value replaces current one
    o.clearButton = false;
    o.postfix = this._opts.postfix;
    // decimals of step (the same as gotIncrement for step 'any'): otherwise number control allows integers only
    const dec = mathFixFP(this.getStep()).toString().split(".")[1];
    o.format = { maxDecimal: dec?.length ?? 0 };
    el.$initValue = this.toArray(this.current)[this._active];
    el.$onChange = (e) => e.stopPropagation(); // not related to form & this control
    const done = (isApply: boolean, isBack: boolean): void => {
      if (!this._isEdit) {
        return; // already done: ex. focus returns to control
      }
      this._isEdit = false;
      const k = this._active;
      this.goHideBubble();
      const i = this.$refInputs[k];
      isBack && i.focus();
      // readonly: can be set via API while user types
      if (isApply && el.$value != null && !this.$isReadOnly) {
        const was = this.current;
        const v = this.fitValue(el.$value, ...this.getLimits(k));
        v !== this.toArray(was)[k] && this.gotInput(k, v);
        !this.#ctr.$isEqual(this.current, was, this) && i.dispatchEvent(new Event("change", { bubbles: true }));
      }
    };
    el.onkeydown = (e) => {
      if (e.key === "Escape" || e.key === "Enter") {
        e.preventDefault(); // otherwise value is cleared OR form is submitted
        done(e.key === "Enter", true);
      }
    };
    // WARN: there is no `onfocusout` in HTML spec
    // browser window blur keeps focused element active (relatedTarget is null)
    el.addEventListener(
      "focusout",
      (e) => !el.contains((e.relatedTarget || document.activeElement) as Node) && done(true, false)
    );
    return el;
  }

  /** Removes handlers & attr [dragging] set on pointerdown */
  protected stopDragging(): void {
    const l = this.$refLabel;
    l.onpointermove = null;
    l.onpointerup = null;
    l.onpointercancel = null;
    this.removeAttribute("dragging");
  }

  protected override gotKeyDown(e: KeyboardEvent): void {
    if (!this.$refInputs.includes(e.target as HTMLInputElement)) {
      return; // number control in popup: see $options.bubble
    }
    super.gotKeyDown(e);
    if (e.defaultPrevented || e.altKey) {
      return; // Alt: browser shortcuts (Alt+ArrowLeft navigates back); there is no increment less than step
    }
    const k = e.key;
    if (k === "Enter" && this._opts.bubble === "edit") {
      e.preventDefault(); // otherwise form is submitted
      this.goEdit();
      return;
    }
    let d = 0;
    switch (k) {
      case "ArrowUp":
        ++d;
        break;
      case "ArrowDown":
        --d;
        break;
      case "ArrowRight":
      case "ArrowLeft":
        // the same as browser: Left/Right follow visual direction of horizontal bar
        d = k === "ArrowRight" ? 1 : -1;
        !this._opts.isVertical && getComputedStyle(this.$refTrack).direction === "rtl" && (d = -d);
        break;
      case "PageUp":
      case "PageDown":
        // marks (option step): browser moves by 10% of bar that can be less than distance between marks
        this._marks.length && (d = k === "PageUp" ? 10 : -10);
        break;
      default:
        break;
    }
    if (d) {
      e.preventDefault(); // otherwise browser changes value itself
      this.gotIncrement(d, e);
    } else {
      const isMove = k.startsWith("Page") || k === "Home" || k === "End";
      // value is empty & key doesn't change input.value (Home at `from`) => event `input` isn't fired: so select current position
      isMove && this.$isEmpty && setTimeout(() => this.$isEmpty && this.gotInput(this._active)); // timeout to wait for event `input`
    }
  }

  protected override gotFocus(ev: FocusEvent): Array<() => void> {
    const r = super.gotFocus(ev);
    r.push(
      // on label: not on popups (number control in popup handles wheel itself)
      this.appendEvent(this.$refLabel, "wheel", (e) => !this.$isDisabled && !this.$isReadOnly && this.gotWheel(e), {
        passive: false,
      })
    );
    return r;
  }

  /** Called on mouse wheel when control is focused: wheel up/down increments/decrements value of active thumb */
  protected gotWheel(e: WheelEvent): void {
    // Shift+wheel is converted by browser into horizontal scroll; otherwise horizontal scroll (touchpad) is skipped
    const delta = e.shiftKey ? e.deltaY || e.deltaX : e.deltaY;
    if (delta && !e.altKey) {
      e.preventDefault(); // otherwise page is scrolled (Ctrl+wheel zooms page)
      this.gotIncrement(delta > 0 ? -1 : 1, e);
    }
  }

  /** Called when user tries to increment/decrement value of active thumb via ArrowKeys/MouseWheel (+ PageUp/PageDown for marks);
   * result is on grid of step `from + n*step` (the same as pointer): off-grid value (clamped to min/max OR set via API) goes to the nearest one in direction
   * @param dir count of steps: positive to increment by `options.step`, negative to decrement; count of marks for option step as marks
   * @param e modifiers change the step: Shift => 10x, Ctrl => 100x */
  protected gotIncrement(dir: number, e: KeyboardEvent | WheelEvent): void {
    const { from, to, step } = this._opts;
    let d = dir;
    if (e.shiftKey) d *= 10;
    else if (e.ctrlKey) d *= 100;
    const k = this._active;
    const was = this.levels()[k];
    let v: number;
    if (this._marks.length) {
      // the d-th mark in direction: the last one if there are less marks
      const m = this._marks.filter((x) => (d > 0 ? x > was : x < was));
      d < 0 && m.reverse(); // the nearest one is the first
      v = m[Math.min(Math.abs(d), m.length) - 1] ?? was;
    } else {
      let x = was + d * this.getStep();
      if (typeof step === "number" && step > 0) {
        // the nearest grid value back to `was` (like browser stepUp/stepDown): 12 + 5 => 15, 12 - 5 => 10 (Math.round gives 5)
        const n = mathFixFP((x - from) / step);
        x = from + (d > 0 ? Math.floor(n) : Math.ceil(n)) * step;
      }
      v = this.fitValue(mathFixFP(x), from, to); // without marks it's clamp
    }
    (v !== was || this.$isEmpty) && this.gotInput(k, v); // empty value & value isn't changed (ArrowDown at `from`) => select current position
  }

  /** Returns numeric increment: option step OR 1% of bar for step 'any' (the same as browser) & marks */
  protected getStep(): number {
    const { from, to, step } = this._opts;
    return typeof step === "number" && step > 0 ? step : (to - from) / 100;
  }

  /** Values of tick marks (option step as marks) sorted ascending & limited by options from, to */
  protected _marks: number[] = [];
  /** Positions of tick marks on the bar in percents (see _marks): constant per options, so they aren't recomputed on render */
  protected _markPos: number[] = [];
  /** Returns value fitted to range [lo, hi]: the nearest mark inside it (if there is any) for option step as marks */
  protected fitValue(x: number, lo: number, hi: number): number {
    let r = Math.min(Math.max(x, lo), hi);
    let d = Infinity;
    this._marks.forEach((m) => {
      if (m >= lo && m <= hi && Math.abs(m - x) < d) {
        d = Math.abs(m - x);
        r = m;
      }
    });
    return r;
  }

  /** Called when user changes value via pointer or keyboard: thumb stops at its neighbors (option `thumbs` > 1);
   * option step as marks: value is the nearest mark (between neighbors & options min, max)
   * @param k index of thumb
   * @param raw value selected by user; input.value by default (fitted by browser to options from, to, step) */
  protected gotInput(k: number, raw = this.$refInputs[k].valueAsNumber): void {
    const a = this.levels(); // empty value: other thumbs get their current positions
    const x = this.fitValue(raw, a[k - 1] ?? -Infinity, a[k + 1] ?? Infinity); // neighbors
    a[k] = this.fitValue(x, ...this.getLimits(k, a));
    const v = this.toValue(a);
    this._validTimer && clearTimeout(this._validTimer);
    clearTimeout(this._inputTimer);
    if (this._opts.debounceMs) {
      this._next = v;
      this.renderLevel(v); // at once: $value is changed after $options.debounceMs
      this._inputTimer = setTimeout(() => this.setValue(v, SetValueReasons.userInput), this._opts.debounceMs);
    } else {
      this.setValue(v, SetValueReasons.userInput);
    }
    x !== a[k] && this.declineInput(k, x);
  }

  protected _inputTimer?: ReturnType<typeof setTimeout>;
  /** Value selected by user but not applied yet (waits for $options.debounceMs) */
  protected _next?: ValueType;
  /** Returns value shown to user: pending one (waits for $options.debounceMs) or $value */
  protected get current(): ValueType | undefined {
    return this._next ?? this.$value;
  }

  protected _declineTimer?: ReturnType<typeof setTimeout>;
  /** Shows value restricted by options min/max for a while and rolls back to the nearest allowed (already applied to $value)
   *  so user sees that input works but value isn't allowed; rollback happens on pointer release OR after 300ms for keyboard
   * @param k index of thumb */
  protected declineInput(k: number, raw: number): void {
    const a = this.levels();
    a[k] = raw;
    this.renderLevel(this.toValue(a), true); // WARN: aria-valuetext isn't changed: screen-readers announce only allowed value
    clearTimeout(this._declineTimer);
    if (!this.hasAttribute("dragging")) {
      this._declineTimer = setTimeout(() => this.renderLevel(this.current), 300);
    }
  }

  /** Returns positions of thumbs: values + missing ones (empty value) spread evenly between options from|min & to|max
   * (rounded to step OR the nearest mark for option step as marks)
   * @param v value OR values per thumb; current value by default */
  levels(v: ValueType | number[] | undefined = this.current): number[] {
    const r = this.toArray(v); // new sorted array
    const n = this.$refThumbs.length;
    const { from, step } = this._opts;
    const [lo, hi] = this.getLimits(0, []); // without neighbors: options from, to, min, max
    for (let k = r.length; k < n; ++k) {
      let x = n > 1 ? lo + ((hi - lo) * k) / (n - 1) : lo;
      typeof step === "number" && step > 0 && (x = from + Math.round((x - from) / step) * step);
      r.push(mathFixFP(this.fitValue(x, lo, hi)));
    }
    return r;
  }

  /** Texts of values rendered last time (see renderLevel) */
  protected _texts: string[] = [];
  /** Called when need to update thumbs, filled part, text of value & inputs according to value;
   * empty value => bar isn't filled & thumbs are spread (see levels)
   * @param isDeclined value isn't allowed (see declineInput): visible part only, inputs keep allowed value */
  protected renderLevel(v: ValueType | undefined, isDeclined?: boolean): void {
    const a = this.toArray(v);
    const pos = this.levels(a);
    const t = this.$refTrack;
    const p = pos.map((x) => this.toPercent(x));
    this.$refThumbs.forEach((el, k) => {
      el.style.insetInlineStart = `${p[k]}%`; // track has vertical writing-mode for $options.isVertical
      t.style.setProperty(`--p${k + 1}`, `${p[k]}%`);
    });
    // filled part: from `from` to value OR between the first & the last thumbs
    const start = p.length > 1 ? Math.min(...p) : 0;
    const end = a.length ? Math.max(...p) : start;
    const f = this.$refFill.style;
    f.insetInlineStart = `${start}%`;
    f.inlineSize = `${end - start}%`;
    const marks = this.$refMarks.children;
    this._markPos.forEach((x, i) => {
      this.setAttr.call(marks[i], "on", a.length > 0 && x >= start && x <= end, true);
    });

    const texts = a.map((x, k) => this._opts.renderValue(x, p[k], this)); // pos starts with sorted a
    this._texts = texts;
    const txt = texts.join(this.#ctr.$delimiter);
    this.$refValue.textContent = txt;
    const b = this.$refBubble;
    if (b && !b.$isClosing) {
      // closing one keeps the last value
      const el = this.editor;
      if (!el) {
        b.textContent = texts[this._active] ?? "";
      } else if (!this._isEdit) {
        el.$value = a[this._active]; // number control in popup follows value while user doesn't type it
      }
    }

    if (!isDeclined) {
      const isSlider = this.isSlider();
      const isJoined = this.$refInputs.length < a.length; // indicator with several values: single span[role] announces all of them
      const { type, from } = this._opts;
      this.$refInputs.forEach((i, k) => {
        isSlider && (i.value = pos[k].toString()); // browser fits it to from, to, step itself
        // otherwise screen-readers get value fitted by browser (value 12 with step 5 => 10)
        let now = isJoined ? undefined : a[k];
        // required for meter (progressbar without it is indeterminate): `from` for empty value, the first one for several values
        type === "meter" && (now = a[k] ?? from);
        this.setAttr.call(i, "aria-valuenow", now?.toString());
        this.setAttr.call(i, "aria-valuetext", isJoined ? txt : texts[k]);
      });
    }
  }

  /** Returns position of value on the bar in percents (not fitted to 0..100) */
  toPercent(v: number): number {
    return mathScaleValue(v, this._opts.from, this._opts.to, 0, 100) || 0; // NaN when from === to
  }

  /** Reason of the current setValue call: storageSet is called inside it */
  protected _reason?: SetValueReasons;
  protected override setValue(v: ValueType | undefined, reason: SetValueReasons): boolean | null {
    clearTimeout(this._inputTimer); // value set via API cancels pending user input
    this._next = undefined;
    this._reason = reason;
    const r = super.setValue(v, reason);
    this._reason = undefined;
    // not ready: rendered on ready; inside gotChanges: rendered at the end of it
    r !== null && !this._inChanges && this.renderLevel(v);
    return r;
  }

  protected _storageTimer?: ReturnType<typeof setTimeout>;
  /** User input is saved (& synced with other controls) after 300ms of pause: value is changed per frame while user drags thumb
   * OR holds key, but browsers rate-limit `history.replaceState` (option storage "url": Safari throws after 100 calls per 30s) */
  protected override storageSet(v: ValueType | undefined): void {
    clearTimeout(this._storageTimer);
    this._storageTimer = undefined;
    if (this._reason === SetValueReasons.userInput) {
      this._storageTimer = setTimeout(() => {
        this._storageTimer = undefined;
        super.storageSet(v);
      }, 300);
    } else {
      super.storageSet(v);
    }
  }

  /** Option `thumbs` > 1: error describes every thumb (base applies it to $refInput only) */
  protected override goShowError(err: string, target: HTMLElement): void {
    super.goShowError(err, target);
    this.applyError(this.$refError, err);
  }

  protected override goHideError(): void {
    const p = this.$refError;
    super.goHideError();
    this.applyError(p, "");
  }

  /** Sets validity & aria-describedby of error to every input; empty `err` removes them */
  protected applyError(p: HTMLElement | undefined, err: string): void {
    p &&
      this.$refInputs.forEach((i) => {
        i.setCustomValidity?.(err); // span[role] for option type progressbar/meter has no validity
        toggleDescribedBy(i, p.id, !!err);
      });
  }

  /** Called on options changes: renders tick marks (option step as marks) & updates values used for snapping */
  protected renderMarks(): void {
    const { from, to, step, min, max } = this._opts;
    const arr = (Array.isArray(step) ? step : [])
      .map((m) => (typeof m === "number" ? { value: m } : m))
      .filter((m) => m.value >= from && m.value <= to)
      .sort((x, y) => x.value - y.value);
    this._marks = arr.map((m) => m.value);
    this._markPos = this._marks.map((x) => this.toPercent(x));

    const box = this.$refMarks;
    box.replaceChildren(
      ...arr.map((m, i) => {
        const el = document.createElement("span");
        el.setAttribute("mark", "");
        el.style.setProperty("--pos", `${this._markPos[i]}%`); // css-var: vertical marks have own writing-mode (see css)
        el.textContent = m.text ?? "";
        this.setAttr.call(el, "off", (min != null && m.value < min) || (max != null && m.value > max), true);
        return el;
      })
    );
    if (!arr.length) {
      box.remove();
    } else if (!box.parentElement) {
      this.$refFill.after(box); // over the fill & under thumbs
    }
  }

  /** True while gotChanges is in progress: setValue (initValue, converting) skips rendering till the end of it */
  protected _inChanges = false;
  protected override gotChanges(propsChanged: Array<keyof WUP.Level.Options | any> | null): void {
    this._inChanges = true;
    // before super: it applies aria-label etc. to $refInput; null on re-connect also (type could be changed while removed)
    const isThumbs = !propsChanged || propsChanged.includes("thumbs");
    (isThumbs || propsChanged.includes("type")) && this.renderInputs();
    super.gotChanges(propsChanged as any);
    // before converting value: new values snap to marks
    (!propsChanged || ["step", "from", "to", "min", "max"].some((p) => propsChanged.includes(p))) && this.renderMarks();

    const { from, to, min, max, step, isVertical } = this._opts;
    const n = this.$refThumbs.length;
    if (isThumbs) {
      // convert values to format of option `thumbs`: `1` => the first value; `2+` => sorted array (see toArray):
      // missing values are spread evenly between the last one & to|max (the nearest marks for option step as marks),
      // extra values are removed (the first & the last are kept)
      this.convertValue((v) => {
        if (n === 1) {
          return Array.isArray(v) ? this.toValue(v) : v;
        }
        const a = this.toArray(v);
        if (!a.length || a.length === n) {
          return v; // the same value is required: otherwise it's treated as changed
        }
        a.length > n && a.splice(n - 1, a.length - n);
        const last = a[a.length - 1];
        const m = n - a.length;
        const [, hi] = this.getLimits(0, []); // without neighbors: options to, max
        for (let j = 1; j <= m; ++j) {
          a.push(mathFixFP(this.fitValue(last + ((hi - last) * j) / m, Math.min(last, hi), Math.max(last, hi))));
        }
        return a as ValueType;
      });
    }

    const isSlider = this.isSlider();
    const isReq = this.$isRequired;
    const t = this.$refTitle;
    this.$refInputs.forEach((i, k) => {
      if (isSlider) {
        i.min = from.toString();
        i.max = to.toString();
        // marks: otherwise browser fits input.value to step (see renderLevel)
        i.step = typeof step === "number" && step > 0 ? step.toString() : "any";
        this.setAttr.call(i, "aria-orientation", isVertical && "vertical");
        n > 1 && this.setAttr.call(i, "aria-label", this.getThumbLabel(k)); // otherwise base sets it to $refInput
      } else {
        i.setAttribute("aria-valuemin", from);
        i.setAttribute("aria-valuemax", to);
        // label[for] doesn't work for span; empty label => base aria-label
        this.setAttr.call(i, "aria-labelledby", t.textContent && (t.id ||= this.#ctr.$uniqueId));
      }
      this.setAttr.call(i, "aria-required", isReq);
    });
    this.setAttr("w-type", !isSlider && this._opts.type);
    this.setAttr("w-isvertical", isVertical, true);

    // restricted parts of bar
    const s = this.$refTrack.style;
    min != null ? s.setProperty("--min", `${this.toPercent(min)}%`) : s.removeProperty("--min");
    max != null ? s.setProperty("--max", `${this.toPercent(max)}%`) : s.removeProperty("--max");

    this._inChanges = false;
    this.renderLevel(this.current);
  }

  protected override gotRemoved(): void {
    super.gotRemoved();
    this.stopDragging();
    clearTimeout(this._declineTimer);
    clearTimeout(this._inputTimer);
    // pending user input is saved at once: otherwise it's lost
    if (this._storageTimer) {
      clearTimeout(this._storageTimer);
      this._storageTimer = undefined;
      super.storageSet(this.$value);
    }
    this._next = undefined;
    this._isEdit = false;
    this.$refBubble?.remove();
    this.$refBubble = undefined;
  }

  override setupInput(): void {
    // span[role] has no disabled/readonly/autocomplete
    if (this.isSlider()) {
      super.setupInput(); // $refInput only
      const d = this.$isDisabled;
      this.$refInputs.forEach((i) => (i.disabled = d));
    }
  }

  override setupInputReadonly(): void {
    super.setupInputReadonly();
    const r = this.$isReadOnly;
    this.$refInputs.forEach((i) => this.setAttr.call(i, "aria-readonly", r));
  }
}

customElements.define(tagName, WUPLevelControl);
