import { AttributeMap, AttributeTypes, inheritDefaults } from "../baseElement";
import { mathFixFP, mathScaleValue } from "../helpers/math";
import WUPBaseControl, { SetValueReasons } from "./baseControl";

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
      /** Returns text of value: visible & announced by screen-readers (`aria-valuetext`); it isn't called for empty value
       * @param percent position of value on the bar (not fitted to 0..100: value set via API isn't restricted)
       * @defaultValue (v) => `${v}`
       * @example
       * renderValue: (v) => `${v} °C`, */
      renderValue: (value: number, percent: number, control: WUPLevelControl) => string;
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
      /** Returns text of value; Global reference to function
       * @example
       * ```js
       * window.renderTemperature = (v) => `${v} °C`;
       * <wup-level w-renderValue="window.renderTemperature"></wup-level>
       * ``` */
      "w-renderValue"?: string;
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
 * </label> */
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
    renderValue: (v) => `${v}%`,
  });

  /** Reference to element with text of value (visible part; screen-readers get it via `aria-valuetext`) */
  $refValue = document.createElement("span");
  /** Reference to background bar (from `options.from` to `options.to`) */
  $refTrack = document.createElement("span");
  /** Reference to filled part of bar (from `options.from` to current value) */
  $refFill = document.createElement("span");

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
  }

  /** Called when user presses pointer on control: the whole control is interactive (not only input[type=range] with css pointer-events: none)
   * so value is changed according to pointer position along the track; events `input` & `change` are fired on input like native;
   * attr [dragging] is set while user holds pointer */
  protected gotPointerDown(e: PointerEvent): void {
    if (e.button || this.hasAttribute("dragging")) {
      return; // other pointers are ignored during the dragging (multi-touch)
    }
    const { from, to, isVertical } = this._opts;
    const isRtl = getComputedStyle(this.$refTrack).direction === "rtl"; // vertical track is rtl: from bottom to top
    const i = this.$refInput;
    const was = this.#current;
    const go = (ev: PointerEvent): void => {
      const r = this.$refTrack.getBoundingClientRect();
      let perc = isVertical ? (ev.clientY - r.top) / r.height : (ev.clientX - r.left) / r.width;
      isRtl && (perc = 1 - perc);
      const prev = i.value;
      i.value = mathScaleValue(perc, 0, 1, from, to).toString(); // browser fits it to from, to, step itself
      // value is empty & user pointed to current position (`from`): input.value isn't changed but it's selected
      (i.value !== prev || this.$isEmpty) && i.dispatchEvent(new Event("input", { bubbles: true })); // => gotInput
      !this.$isFocused && i.focus();
    };
    this.setAttribute("dragging", "");
    // touch: value is changed on release or on move along the bar only, otherwise page scrolling via control changes value
    // WARN: browser fires pointermove before pointercancel when it starts scrolling
    let isStarted = e.pointerType !== "touch";
    isStarted && go(e);

    const l = this.$refLabel;
    l.setPointerCapture(e.pointerId); // events go to label even outside of it & other elements aren't hovered during the dragging
    l.onpointermove = (ev) => {
      if (ev.pointerId === e.pointerId) {
        if (!isStarted) {
          const dx = Math.abs(ev.clientX - e.clientX);
          const dy = Math.abs(ev.clientY - e.clientY);
          isStarted = isVertical ? dy > dx : dx > dy;
        }
        isStarted && go(ev);
      }
    };
    l.onpointerup = (ev) => {
      if (ev.pointerId === e.pointerId) {
        ev.type === "pointerup" && go(ev);
        this.#stopDragging();
        const v = this.#current;
        this.renderLevel(v); // rollback declined input
        v !== was && i.dispatchEvent(new Event("change", { bubbles: true }));
      }
    };
    l.onpointercancel = l.onpointerup;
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
    super.gotKeyDown(e);
    if (e.defaultPrevented || e.altKey) {
      return; // Alt: browser shortcuts (Alt+ArrowLeft navigates back); there is no increment less than step
    }
    const k = e.key;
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
      this.appendEvent(this, "wheel", (e) => !this.$isDisabled && !this.$isReadOnly && this.gotWheel(e), {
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
    this.$refValue.textContent = v == null ? "" : this._opts.renderValue(v, perc, this);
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
