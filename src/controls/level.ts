import { AttributeMap, AttributeTypes, inheritDefaults } from "../baseElement";
import { mathFixFP, mathScaleValue } from "../helpers/math";
import WUPPopupElement from "../popup/popupElement";
import { PopupOpenCases } from "../popup/popupElement.types";
import WUPBaseControl, { SetValueReasons } from "./baseControl";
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
    interface NewOptions {
      /** Role of control: `slider` - user changes value (keyboard/pointer);
       * `progressbar` (progress of task) & `meter` (measurement in known range: disk usage, battery level)
       *  are indicators: value is changed via API only, control isn't focusable (rendered `span[role]` instead of `input[type=range]`)
       * @defaultValue "slider" */
      type: "slider" | "progressbar" | "meter";
      /** Value at the start of bar
       * @defaultValue 0 */
      from: number;
      /** Value at the end of bar
       * @defaultValue 100 */
      to: number;
      /** User can't select value less than min (physically restricted): user input is shown for a while and rolled back to min
       * but validations.min - allows to select invalid value and shows error
       * @defaultValue null */
      min: number | null;
      /** User can't select value more than max (physically restricted): user input is shown for a while and rolled back to max
       * but validations.max - allows to select invalid value and shows error
       * @defaultValue null */
      max: number | null;
      /** Increment of value changed by user (keyboard/pointer); value set via API isn't rounded
       * @defaultValue 1 */
      step: number;
      /** Debounce time to wait for user finishes dragging/pressing keys to start validate and provide $change event
       * (bar & text are updated immediately)
       * @defaultValue 0; */
      debounceMs: number;
      /** Vertical layout: bar from bottom (`from`) to top (`to`)
       * @defaultValue false */
      isVertical: boolean;
      /** Part after value: used in text of value (default renderValue) & in number control in popup (option bubble "edit")
       * @example
       * postfix: " °C", // value 21.5 => "21.5 °C"
       * @defaultValue "" */
      postfix: string;
      /** Returns text of value: visible & announced by screen-readers (`aria-valuetext`); it isn't called for empty value
       * @param percent position of value on the bar (not fitted to 0..100: value set via API isn't restricted)
       * @defaultValue (v, _percent, control) => `${v}${control.$options.postfix}`
       * @example
       * renderValue: (v) => `${Math.floor(v / 60)}h ${v % 60}m`, */
      renderValue: (value: number, percent: number, control: WUPLevelControl) => string;
      /** Popup over the thumb: `true` - shows value while user drags the thumb;
       * `"edit"` - number control instead of text in popup; user types value in it on click without move or Enter (instead of form submit);
       * typed value is applied on Enter or focus out (Escape cancels): it isn't rounded to step but limited by options from, to, min, max
       * @defaultValue false */
      bubble: boolean | "edit";
    }
    interface Options<T = number, VM = ValidityMap> extends WUP.BaseControl.Options<T, VM>, NewOptions {}
    interface JSXProps<C = WUPLevelControl> extends WUP.BaseControl.JSXProps<C>, WUP.Base.OnlyNames<NewOptions> {
      /** Role of control: `slider` - user changes value; `progressbar` & `meter` - indicators (value is changed via API only)
       * @defaultValue "slider" */
      "w-type"?: "slider" | "progressbar" | "meter";
      /** Value at the start of bar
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
      /** Increment of value changed by user (keyboard/pointer);
       * @defaultValue 1 */
      "w-step"?: number;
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
  </wup-form>;
 * @tutorial innerHTML @example
 * <label>
 *    <strong>{$options.label}</strong>
 *    <span value aria-hidden>50</span>
 *    <span track>
 *      <input type='range'/> // or <span role='progressbar|meter'/> for $options.type
 *      <span fill></span>
 *    </span>
 * </label>
 * <wup-popup tooltip aria-hidden>50</wup-popup> // $options.bubble: while dragging
 * <wup-popup><wup-num/></wup-popup> // $options.bubble "edit": while dragging, on click without move or Enter */
export default class WUPLevelControl<
  TOptions extends WUP.Level.Options = WUP.Level.Options,
  EventMap extends WUP.Level.EventMap = WUP.Level.EventMap
> extends WUPBaseControl<number, TOptions, EventMap> {
  #ctr = this.constructor as typeof WUPLevelControl;

  static get $styleRoot(): string {
    return "";
  }

  static get $style(): string {
    return super.$style;
  }

  /** Returns true if value is empty; `null` is empty also (it comes from form models via API) */
  static override $isEmpty(v: unknown): boolean {
    return v == null;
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
      min: (v, setV) => (v == null || v < setV) && __wupln(`Min value is ${setV}`, "validation"),
      max: (v, setV) => (v == null || v > setV) && __wupln(`Max value is ${setV}`, "validation"),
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
    renderValue: (v, _percent, control) => `${v}${control.$options.postfix}`,
    bubble: false,
  });

  /** Reference to element with text of value (visible part; screen-readers get it via `aria-valuetext`) */
  $refValue = document.createElement("span");
  /** Reference to background bar (from `options.from` to `options.to`) */
  $refTrack = document.createElement("span");
  /** Reference to filled part of bar (from `options.from` to current value) */
  $refFill = document.createElement("span");
  /** Reference to popup over the thumb (see $options.bubble): text of value OR number control to type value */
  $refBubble?: WUPPopupElement;

  override parseAttr(type: AttributeTypes, attrValue: string, propName: string, attrName: string): any {
    if (attrValue === "" && (propName === "min" || propName === "max")) {
      return null; // otherwise empty string is parsed as 0
    }
    return super.parseAttr(type, attrValue, propName, attrName);
  }

  override parse(text: string): number | undefined {
    const v = Number.parseFloat(text);
    return Number.isFinite(v) ? v : undefined;
  }

  protected override renderControl(): void {
    const lbl = this.$refLabel;
    lbl.appendChild(this.$refTitle);

    const v = lbl.appendChild(this.$refValue);
    v.setAttribute("value", "");
    v.setAttribute("aria-hidden", true); // input announces it via aria-valuetext

    const t = lbl.appendChild(this.$refTrack);
    t.setAttribute("track", "");
    this.renderInput(); // options are already parsed from attributes: so input isn't replaced in gotChanges
    t.appendChild(this.$refInput);
    t.appendChild(this.$refFill).setAttribute("fill", "");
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

  /** Detached element of another type (input[type=range] OR span[role]): reused when `$options.type` is changed back */
  #refOther?: HTMLInputElement;
  /** Called on render & when `$options.type` is changed: renders input[type=range] for slider OR span[role] for progressbar & meter
   *  (role of input[type=range] can't be changed: screen-readers announce it as slider even in readonly mode) */
  protected renderInput(): void {
    const type = this._opts.type ?? this.#ctr.$defaults.type; // called before defaults are merged
    const isSlider = type === "slider";
    let i = this.$refInput;
    if (isSlider !== this.isSlider()) {
      this._isValid = undefined; // validations depend on type: so $isValid is re-checked
      !isSlider && this.goHideError(); // indicator isn't validated; before swap: error is tied to current input
      const el = this.#refOther ?? (document.createElement(isSlider ? "input" : "span") as HTMLInputElement);
      i.replaceWith(el);
      this.#refOther = i;
      this.$refInput = el;
      i = el;
    }
    if (isSlider) {
      i.id ||= this.#ctr.$uniqueId;
      i.type = "range";
    } else {
      i.setAttribute("role", type);
    }
    this.setAttr.call(this.$refLabel, "for", isSlider && i.id);
  }

  protected override gotReady(): void {
    super.gotReady();
    this.$refTrack.oninput = () => this.gotInput(); // on track: $refInput is replaced on `$options.type` changes
    this.$refLabel.onpointerdown = (e) =>
      this.isSlider() && !this.$isDisabled && !this.$isReadOnly && this.gotPointerDown(e);
    // otherwise label click focuses input: number control in popup (focused on pointerup) loses focus
    this.$refLabel.onclick = (e) => this.#isEdit && e.preventDefault();
  }

  /** Called when user presses pointer on control: the whole control is interactive (not only input[type=range] with css pointer-events: none)
   * so value is changed according to pointer position along the track; events `input` & `change` are fired on input like native;
   * attr [dragging] is set while user holds pointer; popup with value is shown during the dragging (see $options.bubble) */
  protected gotPointerDown(e: PointerEvent): void {
    if (e.button || this.hasAttribute("dragging")) {
      return; // other pointers are ignored during the dragging (multi-touch)
    }
    const { from, to, isVertical } = this._opts;
    const isRtl = getComputedStyle(this.$refTrack).direction === "rtl"; // vertical track is rtl: from bottom to top
    const i = this.$refInput;
    const was = this.#current;
    // number control in popup loses focus & applies typed value: before changing (otherwise it overrides pointed one)
    // & before showing popup (otherwise it's hidden on applying)
    const focus = (): void => {
      i !== document.activeElement && i.focus();
    };
    const go = (ev: PointerEvent): void => {
      focus();
      const r = this.$refTrack.getBoundingClientRect();
      let perc = isVertical ? (ev.clientY - r.top) / r.height : (ev.clientX - r.left) / r.width;
      isRtl && (perc = 1 - perc);
      const prev = i.value;
      i.value = mathScaleValue(perc, 0, 1, from, to).toString(); // browser fits it to from, to, step itself
      // value is empty & user pointed to current position (`from`): input.value isn't changed but it's selected
      (i.value !== prev || this.$isEmpty) && i.dispatchEvent(new Event("input", { bubbles: true })); // => gotInput
    };
    let isStarted = false;
    const start = (): void => {
      isStarted = true;
      focus();
      this._opts.bubble && this.goShowBubble();
    };
    let isMoved = false; // click without move opens number control in popup: see $options.bubble "edit"
    this.setAttribute("dragging", "");
    // touch: value is changed on release or on move along the bar only, otherwise page scrolling via control changes value
    // WARN: browser fires pointermove before pointercancel when it starts scrolling
    e.pointerType !== "touch" && start();
    isStarted && go(e);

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
        isUp && go(ev);
        this.#stopDragging();
        const v = this.#current;
        this.renderLevel(v); // rollback declined input
        v !== was && i.dispatchEvent(new Event("change", { bubbles: true }));
        // after rollback: closing popup isn't updated
        isUp && !isMoved && this._opts.bubble === "edit" ? this.goEdit() : this.goHideBubble();
      }
    };
    l.onpointercancel = l.onpointerup;
  }

  /** Called on showing popup over the thumb (see $options.bubble) */
  protected renderBubble(): WUPPopupElement {
    const p = document.createElement("wup-popup");
    const o = p.$options;
    o.openCase = PopupOpenCases.onInit;
    o.target = this.$refFill;
    o.arrowEnable = true;
    const halo = parseFloat(getComputedStyle(this.$refFill).fontSize) / 2; // box-shadow of focused thumb: 0.5em
    o.offset = [halo, halo];
    const { $top, $bottom, $left, $right } = WUPPopupElement.$placements;
    const { isVertical } = this._opts;
    o.placement = isVertical
      ? [$right.$middle.$adjust, $left.$middle.$adjust]
      : [$top.$middle.$adjust, $bottom.$middle.$adjust];
    const end = getComputedStyle(this.$refTrack).direction === "rtl" ? "left" : "right";
    const size = parseFloat(getComputedStyle(this.$refFill, "::after").width) || 1;
    // thumb is centered at the end of filled part: top for vertical, right (left for rtl) otherwise
    p.getTargetRect = () => {
      const r = this.$refFill.getBoundingClientRect();
      const x = isVertical ? r.left + r.width / 2 : r[end];
      const y = isVertical ? r.top : r.top + r.height / 2;
      return DOMRect.fromRect({ x: x - size / 2, y: y - size / 2, width: size, height: size });
    };
    return this.appendChild(p);
  }

  /** Called when need to show popup over the thumb (see $options.bubble); closing one is re-opened;
   * content follows value (see renderBar): text of value OR number control for $options.bubble "edit" */
  protected goShowBubble(): void {
    this.$refBubble ??= this.renderBubble();
    const p = this.$refBubble;
    if (this._opts.bubble === "edit") {
      this.#editor ??= this.renderEditor();
      const el = this.#editor;
      el.parentElement !== p && p.replaceChildren(el);
      !this.#isEdit && (el.$value = this.#current);
    } else {
      this.#editor = undefined;
      p.textContent = this.$refValue.textContent;
    }
    this.setAttr.call(p, "tooltip", !this.#editor, true);
    this.setAttr.call(p, "aria-hidden", !this.#editor); // screen-readers get text via aria-valuetext
    p.$open();
  }

  /** Called when need to hide popup over the thumb (see $options.bubble): it's removed after closing */
  protected goHideBubble(): void {
    const p = this.$refBubble;
    p?.$close().then((isClosed) => {
      if (isClosed && p === this.$refBubble) {
        p.remove();
        this.$refBubble = undefined;
        this.#editor = undefined;
      }
    });
  }

  /** Number control in popup (see $options.bubble "edit"); it lives while popup is shown */
  #editor?: WUPNumberControl;
  /** Whether user types value in number control in popup (see goEdit) */
  #isEdit = false;
  /** Called on click without move & Enter (see $options.bubble "edit"): focuses number control in popup to type value;
   * Enter & focus out apply value (not rounded to step), Escape cancels; Enter & Escape return focus to control */
  protected goEdit(): void {
    this.goShowBubble();
    this.#isEdit = true;
    const el = this.#editor!;
    // option selectOnFocus: typed value replaces current one
    el.$isReady ? el.focus() : (el.$options.autoFocus = true); // otherwise focus handlers aren't ready yet
  }

  /** Called on showing popup with $options.bubble "edit": returns number control that follows value & allows to type it (see goEdit) */
  protected renderEditor(): WUPNumberControl {
    const el = document.createElement("wup-num");
    const o = el.$options;
    o.label = this.getLabel(); // visible for screen-readers only (see css)
    o.selectOnFocus = true; // typed value replaces current one
    o.clearButton = false;
    const { from, to, step, min, max, postfix } = this._opts;
    o.postfix = postfix;
    // decimals of step (the same as gotIncrement for step 'any'): otherwise number control allows integers only
    const dec = mathFixFP(step > 0 ? step : (to - from) / 100)
      .toString()
      .split(".")[1];
    o.format = { maxDecimal: dec?.length ?? 0 };
    // allowed range: error is shown in number control, this control gets the nearest allowed value
    const lo = Math.max(min ?? -Infinity, Math.min(from, to));
    const hi = Math.min(max ?? Infinity, Math.max(from, to));
    o.validations = { min: lo, max: hi };
    el.$initValue = this.#current;
    el.$onChange = (e) => e.stopPropagation(); // not related to form & this control
    const i = this.$refInput;
    const done = (isApply: boolean, isBack: boolean): void => {
      if (!this.#isEdit) {
        return; // already done: ex. focus returns to control
      }
      this.#isEdit = false;
      this.goHideBubble();
      isBack && i.focus();
      if (isApply && el.$value != null) {
        const was = this.#current;
        const v = Math.min(Math.max(el.$value, lo), hi);
        v !== was && this.gotInput(v);
        this.#current !== was && i.dispatchEvent(new Event("change", { bubbles: true }));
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
  #stopDragging(): void {
    const l = this.$refLabel;
    l.onpointermove = null;
    l.onpointerup = null;
    l.onpointercancel = null;
    this.removeAttribute("dragging");
  }

  protected override gotKeyDown(e: KeyboardEvent): void {
    if (e.target !== this.$refInput) {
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
      default:
        break;
    }
    if (d) {
      e.preventDefault(); // otherwise browser changes value itself
      this.gotIncrement(d, e);
    } else {
      const isMove = k.startsWith("Page") || k === "Home" || k === "End";
      // value is empty & key doesn't change input.value (Home at `from`) => event `input` isn't fired: so select current position
      isMove && this.$isEmpty && setTimeout(() => this.$isEmpty && this.gotInput()); // timeout to wait for event `input`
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

  /** Called on mouse wheel when control is focused: wheel up/down increments/decrements value */
  protected gotWheel(e: WheelEvent): void {
    // Shift+wheel is converted by browser into horizontal scroll; otherwise horizontal scroll (touchpad) is skipped
    const delta = e.shiftKey ? e.deltaY || e.deltaX : e.deltaY;
    if (delta && !e.altKey) {
      e.preventDefault(); // otherwise page is scrolled (Ctrl+wheel zooms page)
      this.gotIncrement(delta > 0 ? -1 : 1, e);
    }
  }

  /** Called when user tries to increment/decrement value via ArrowKeys/MouseWheel
   * @param dir 1 to increment by `options.step`, -1 to decrement
   * @param e modifiers change the step: Shift => 10x, Ctrl => 100x */
  protected gotIncrement(dir: number, e: KeyboardEvent | WheelEvent): void {
    const { from, to, step } = this._opts;
    let d = dir * (step > 0 ? step : (to - from) / 100); // the same as browser for step 'any'
    if (e.shiftKey) d *= 10;
    else if (e.ctrlKey) d *= 100;
    const was = this.#current;
    const v = Math.min(Math.max(mathFixFP((was ?? from) + d), Math.min(from, to)), Math.max(from, to));
    (v !== was || this.$isEmpty) && this.gotInput(v); // empty value & value isn't changed (ArrowDown at `from`) => select current position
  }

  /** Called when user changes value via pointer or keyboard
   * @param raw value selected by user; input.value by default (fitted by browser to options from, to, step) */
  protected gotInput(raw = this.$refInput.valueAsNumber): void {
    if (this.$isReadOnly) {
      this.renderLevel(this.$value); // rollback changes of browser: attr [readonly] isn't supported by input[type=range]
    } else {
      const { min, max } = this._opts;
      let v = raw;
      if (min != null && v < min) {
        v = min;
      } else if (max != null && v > max) {
        v = max;
      }
      this._validTimer && clearTimeout(this._validTimer);
      clearTimeout(this.#inputTimer);
      if (this._opts.debounceMs) {
        this.#next = v;
        this.renderLevel(v); // at once: $value is changed after $options.debounceMs
        this.#inputTimer = setTimeout(() => this.setValue(v, SetValueReasons.userInput), this._opts.debounceMs);
      } else {
        this.setValue(v, SetValueReasons.userInput);
      }
      raw !== v && this.declineInput(raw);
    }
  }

  #inputTimer?: ReturnType<typeof setTimeout>;
  /** Value selected by user but not applied yet (waits for $options.debounceMs) */
  #next?: number;
  /** Returns value shown to user: pending one (waits for $options.debounceMs) or $value */
  get #current(): number | undefined {
    return this.#next ?? this.$value;
  }

  #declineTimer?: ReturnType<typeof setTimeout>;
  /** Shows value restricted by options min/max for a while and rolls back to the nearest allowed (already applied to $value)
   *  so user sees that input works but value isn't allowed; rollback happens on pointer release OR after 300ms for keyboard */
  protected declineInput(raw: number): void {
    this.renderBar(raw); // WARN: aria-valuetext isn't changed: screen-readers announce only allowed value
    clearTimeout(this.#declineTimer);
    if (!this.hasAttribute("dragging")) {
      this.#declineTimer = setTimeout(() => this.renderLevel(this.#current), 300);
    }
  }

  /** Called when need to update bar & text according to value */
  protected renderLevel(v: number | undefined): void {
    const i = this.$refInput;
    this.isSlider() && (i.value = (v ?? this._opts.from).toString()); // browser fits it to from, to, step itself
    // otherwise screen-readers get value fitted by browser (value 12 with step 5 => 10)
    v == null ? i.removeAttribute("aria-valuenow") : i.setAttribute("aria-valuenow", v.toString());
    this.renderBar(v);
    this.setAttr.call(i, "aria-valuetext", this.$refValue.textContent);
  }

  /** Called when need to update visible part: filled bar & text of value */
  protected renderBar(v: number | undefined): void {
    const perc = v == null ? 0 : this.toPercent(v);
    this.$refFill.style.inlineSize = `${fitPercent(perc)}%`; // track has vertical writing-mode for $options.isVertical
    const t = v == null ? "" : this._opts.renderValue(v, perc, this);
    this.$refValue.textContent = t;
    const b = this.$refBubble;
    if (b && !b.$isClosing) {
      // closing one keeps the last value
      const el = this.#editor;
      if (!el) {
        b.textContent = t;
      } else if (!this.#isEdit) {
        el.$value = v; // number control in popup follows value while user doesn't type it
      }
    }
  }

  /** Returns position of value on the bar in percents (not fitted to 0..100) */
  toPercent(v: number): number {
    return mathScaleValue(v, this._opts.from, this._opts.to, 0, 100) || 0; // NaN when from === to
  }

  protected override setValue(v: number | undefined, reason: SetValueReasons): boolean | null {
    clearTimeout(this.#inputTimer); // value set via API cancels pending user input
    this.#next = undefined;
    const r = super.setValue(v, reason);
    this.renderLevel(v);
    return r;
  }

  protected override gotChanges(propsChanged: Array<keyof WUP.Level.Options | any> | null): void {
    // before super: it applies aria-label etc. to $refInput; null on re-connect also (type could be changed while removed)
    (!propsChanged || propsChanged.includes("type")) && this.renderInput();
    super.gotChanges(propsChanged as any);

    const { from, to, min, max, step, isVertical } = this._opts;
    const i = this.$refInput;
    if (this.isSlider()) {
      i.min = from.toString();
      i.max = to.toString();
      i.step = step > 0 ? step.toString() : "any";
      this.setAttr.call(i, "aria-orientation", isVertical && "vertical");
    } else {
      i.setAttribute("aria-valuemin", from);
      i.setAttribute("aria-valuemax", to);
      // label[for] doesn't work for span; empty label => base aria-label
      const t = this.$refTitle;
      this.setAttr.call(i, "aria-labelledby", t.textContent && (t.id ||= this.#ctr.$uniqueId));
    }
    this.setAttr("w-type", !this.isSlider() && this._opts.type);
    this.setAttr("w-isvertical", isVertical, true);

    // restricted parts of bar
    const s = this.$refTrack.style;
    min != null ? s.setProperty("--min", `${fitPercent(this.toPercent(min))}%`) : s.removeProperty("--min");
    max != null ? s.setProperty("--max", `${fitPercent(this.toPercent(max))}%`) : s.removeProperty("--max");

    this.renderLevel(this.#current);
  }

  protected override gotRemoved(): void {
    super.gotRemoved();
    this.#stopDragging();
    clearTimeout(this.#declineTimer);
    clearTimeout(this.#inputTimer);
    this.#next = undefined;
    this.#editor = undefined;
    this.#isEdit = false;
    this.$refBubble?.remove();
    this.$refBubble = undefined;
  }

  override setupInput(): void {
    this.isSlider() && super.setupInput(); // span[role] has no disabled/readonly/autocomplete
  }

  override setupInputReadonly(): void {
    super.setupInputReadonly();
    this.setAttr.call(this.$refInput, "aria-readonly", this.$isReadOnly);
  }
}

customElements.define(tagName, WUPLevelControl);

/** Returns percent fitted to 0..100 */
function fitPercent(perc: number): number {
  return Math.min(Math.max(perc, 0), 100);
}
