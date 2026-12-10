// eslint-disable-next-line max-classes-per-file
import { inheritDefaults } from "../baseElement";
import MaskTextInput from "./text.mask";
import { onEvent } from "../indexHelpers";
import WUPBaseControl, { SetValueReasons, ValidateFromCases } from "./baseControl";
import TextHistory from "./text.history";
import { useTooltipOnce } from "../popup/popupTooltip";

const emailReg =
  /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;

const tagName = "wup-text";

declare global {
  namespace WUP.Text {
    interface EventMap extends WUP.BaseControl.EventMap {}
    interface ValidityMap extends WUP.BaseControl.ValidityMap {
      /** If textLength < pointed shows message 'Min length is {x} characters' */
      min: number;
      /** If textLength > pointed shows message 'Max length is {x} characters' */
      max: number;
      /** If $value doesn't match email-pattern shows message 'Invalid email address' */
      email: boolean;
    }
    interface NewOptions {
      /** Debounce time to wait for user finishes typing to start validate and provide $change event
       * @defaultValue 0; */
      debounceMs: number;
      /** Select whole text when input got focus (when input is not readonly and not disabled);
       * @defaultValue false */
      selectOnFocus: boolean;
      /** Show/hide clear button
       * @see {@link ClearActions} from `web-ui-pack/baseControl`
       * @defaultValue true */
      clearButton: boolean;
      /** Show/hide copy button: click copies text of input into clipboard
       * @defaultValue false */
      copyButton: boolean;
      /** Make input masked
       * @rules when mask is pointed
       * * inputmode='numeric' (if mask contains only numeric vars) so mobile device show numeric-keyboard
       * * incomplete value is invalid with error message 'Incomplete value' (static `$errorMask`)
       * @example
       * "0000-00-00" // for date in format yyyy-mm-dd
       * "##0.##0.##0.##0" // IPaddress
       * "+1(000) 000-0000" // phoneNumber
       * "00:00 /[AP]/M" // time hh:mm AM/PM
       * '0' // required digit
       * '#' // optional digit
       * '*' // any char
       * '*{1,5}' // - any 1..5 chars
       * '//[a-zA-Z]//' // regex: 1 letter (WARN: regex must be pointed for check-in only 1 char at once)
       * '//[a-zA-Z]//{1,5}' // regex: 1..5 letters
       * '|0' // or '\x00' - static char '0'
       * '|#' // or '\x01' - static char '#'
       * '|*' // or '\x02' - static char '*'
       * '|/' // or '\x03' - static char '/' */
      mask?: string | null | undefined;
      /** Placeholder for mask. By default it inherits from mask. To disabled it set `false`;
       *  for date maskholder can be 'yyyy-mm-dd' */
      maskholder?: string | false | null | undefined;
      /** Part before input; for example for value "$ 123 USD" prefix is "$ " */
      prefix?: string | null | undefined;
      /** Part after input; for example for value "$ 123 USD" postfix is " USD" */
      postfix?: string | null | undefined;
    }
    interface Options<T = string, VM = ValidityMap> extends WUP.BaseControl.Options<T, VM>, NewOptions {}
    interface JSXProps<C = WUPTextControl> extends WUP.BaseControl.JSXProps<C>, WUP.Base.OnlyNames<NewOptions> {
      "w-debounceMs"?: number;
      "w-selectOnFocus"?: WUP.Base.JSXBoolAttr;
      "w-clearButton"?: WUP.Base.JSXBoolAttr;
      "w-copyButton"?: WUP.Base.JSXBoolAttr;
      "w-mask"?: string;
      "w-maskholder"?: string | false;
      "w-prefix"?: string;
      "w-postfix"?: string;
    }

    interface GotInputEvent extends InputEvent {
      target: HTMLInputElement;
      // /** Call it to prevent calling setValue by input event */
      // preventSetValue: () => void;
      // /** Returns a boolean value indicating whether or not the call to InputEvent.preventSetValue() */
      // setValuePrevented: boolean;
    }
  }

  interface HTMLElementTagNameMap {
    [tagName]: WUPTextControl; // add element to document.createElement
  }
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      /** Form-control with text input
       *  @see demo {@link https://yegorich555.github.io/web-ui-pack/control/text}
       *  @see {@link WUPTextControl} */
      [tagName]: WUP.Base.ReactHTML<WUPTextControl> & WUP.Text.JSXProps; // add element to tsx/jsx intellisense (react)
    }
  }
}

// @ts-ignore - because Preact & React can't work together
declare module "preact/jsx-runtime" {
  namespace JSX {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    interface HTMLAttributes<RefType> {}
    interface IntrinsicElements {
      /** Form-control with text input
       *  @see demo {@link https://yegorich555.github.io/web-ui-pack/control/text}
       *  @see {@link WUPTextControl} */
      [tagName]: HTMLAttributes<WUPTextControl> & WUP.Text.JSXProps; // add element to tsx/jsx intellisense (preact)
    }
  }
}

/** Form-control with text-input
 * @see demo {@link https://yegorich555.github.io/web-ui-pack/control/text}
 * @example
  const el = document.createElement("wup-text");
  el.$options.name = "email";
  el.$options.validations = { required: true, max: 100, email: true };
  const form = document.body.appendChild(document.createElement("wup-form"));
  form.appendChild(el);
  // or HTML
  <wup-form>
    <wup-text w-name="firstName" w-initvalue="Donny" w-validations="myValidations"/>
  </wup-form>;
 * @tutorial innerHTML @example
 * <label>
 *   <span> // extra span requires to use with icons via label:before, label:after without adjustments
 *      <input/>
 *      <strong>{$options.label}</strong>
 *   </span>
 *   <button copy aria-label="Copy" w-tooltip/>
 *   <button clear aria-label="Clear" w-tooltip/> // "Restore" if the next click restores previous value
 * </label>
 * @tutorial Troubleshooting @see {@link https://yegorich555.github.io/web-ui-pack/control/text#troubleshooting} */
export default class WUPTextControl<
  ValueType = string,
  TOptions extends WUP.Text.Options = WUP.Text.Options,
  EventMap extends WUP.Text.EventMap = WUP.Text.EventMap
> extends WUPBaseControl<ValueType, TOptions, EventMap> {
  /** Returns this.constructor // watch-fix: https://github.com/Microsoft/TypeScript/issues/3841#issuecomment-337560146 */
  #ctr = this.constructor as typeof WUPTextControl;

  static get $styleRoot(): string {
    return "";
  }

  static get $style(): string {
    return super.$style;
  }

  static $isEmpty(v: unknown): boolean {
    return v === "" || v == null;
  }

  static $errorParse = __wupln("Invalid value", "validation");
  static $errorMask = __wupln("Incomplete value", "validation");
  /** `aria-label` & tooltip of clear button; @defaultValue `Clear` */
  static $ariaClear = __wupln("Clear", "aria");
  /** `aria-label` & tooltip of clear button when the next click restores previous value (see $options.clearActions); @defaultValue `Restore` */
  static $ariaRestore = __wupln("Restore", "aria");
  /** `aria-label` & tooltip of copy button; @defaultValue `Copy` */
  static $ariaCopy = __wupln("Copy", "aria");

  static $defaults: WUP.Text.Options = inheritDefaults(WUPBaseControl.$defaults, {
    selectOnFocus: false,
    clearButton: true,
    copyButton: false,
    validationRules: inheritDefaults(WUPBaseControl.$defaults.validationRules, {
      min: (v, setV) => (!v || v.length < setV) && __wupln(`Min length is ${setV} characters`, "validation"),
      max: (v, setV) => (!v || v.length > setV) && __wupln(`Max length is ${setV} characters`, "validation"),
      email: (v, setV) => setV && (!v || !emailReg.test(v)) && __wupln("Invalid email address", "validation"),
    }),
    debounceMs: 0,
    mask: "",
    maskholder: "",
    prefix: "",
    postfix: "",
  });

  $refBtnClear?: HTMLButtonElement;
  $refBtnCopy?: HTMLButtonElement;
  $refMaskholder?: HTMLSpanElement;
  $refPrefix?: HTMLSpanElement;
  $refPostfix?: HTMLSpanElement;

  constructor() {
    super();

    this.$refInput.placeholder = " "; // Without this css related styles don't work with browser autofill
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  override parse(text: string): ValueType | undefined {
    return (text || undefined) as any;
  }

  /** Called before parseInput on gotInput event */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  canParseInput(_text: string): boolean {
    return true;
  }

  /** Called to parse/prettify input text to value (related to locale or pointed format)
   * @throws {RangeError} if value out of possible range (for DateControl value.month > 12 for example) */
  parseInput(text: string): ValueType | undefined {
    return this.parse(text.trim());
  }

  /** Returns true if need to use custom undo/redo (required when input somehow formatted/masked) */
  protected canHandleUndo(): boolean {
    return true;
  }

  protected get validations(): WUP.Text.Options["validations"] {
    const vls = (super.validations as { [k: string]: WUP.BaseControl.ValidityFunction<any> }) || {};
    vls._invalidInput = (_v, c) => (c as WUPTextControl)._inputError || false;
    return vls;
  }

  protected override renderControl(): void {
    (this.$refInput as HTMLInputElement).type = "text";
    this.$refInput.id = this.#ctr.$uniqueId;
    this.$refLabel.setAttribute("for", this.$refInput.id);

    const s = this.$refLabel.appendChild(document.createElement("span"));
    s.appendChild(this.$refInput); // input appended to span to allow user user :after,:before without padding adjust
    s.appendChild(this.$refTitle);
    this.appendChild(this.$refLabel);
    // WARN: browser autofill can fire input without focus: need listen for input event every time
    this.$refInput.addEventListener("beforeinput", (e) => this.gotBeforeInput(e as WUP.Text.GotInputEvent)); // WARN: method `onbeforeinput` poor supported
    this.$refInput.addEventListener("input", (e) => this.gotInput(e as WUP.Text.GotInputEvent), { passive: true });
  }

  /** Create button-icon `<button {attr}/>` & insert it after pointed element; tooltip shows its `aria-label` */
  protected renderBtnIcon(attr: string, prev: Element, onClick: (e: PointerEvent) => void): HTMLButtonElement {
    const b = document.createElement("button");
    prev.after(b);
    b.setAttribute(this.#ctr.classNameBtnIcon, "");
    b.setAttribute(attr, "");
    b.setAttribute("tabindex", -1);
    b.setAttribute("type", "button");
    useTooltipOnce("w-tooltip");
    b.setAttribute("w-tooltip", ""); // empty: tooltip shows aria-label
    onEvent(b, "click", onClick, { passive: false });
    return b;
  }

  /** Create & append clear-button after copy-button */
  protected renderBtnClear(): HTMLButtonElement {
    const b = this.renderBtnIcon("clear", (this.$refBtnCopy ?? this.$refLabel.querySelector("span"))!, (e) => {
      e.preventDefault(); // prevent from submit
      this.clearValue();
    });
    b.setAttribute("aria-label", this.#ctr.$ariaClear); // shown via tooltip
    return b;
  }

  /** Create & append copy-button before clear-button */
  protected renderBtnCopy(): HTMLButtonElement {
    let t: ReturnType<typeof setTimeout> | undefined;
    const b = this.renderBtnIcon("copy", this.$refLabel.querySelector("span")!, async (e) => {
      e.preventDefault(); // prevent from submit
      await this.copyValue();
      b.setAttribute("copy", "done"); // icon of success
      clearTimeout(t);
      t = setTimeout(() => b.setAttribute("copy", ""), 1000);
    });
    b.setAttribute("aria-label", this.#ctr.$ariaCopy);
    return b;
  }

  /** Called when user clicks on button-copy: copies text of input into clipboard */
  copyValue(): Promise<void> {
    return navigator.clipboard.writeText(this.$refInput.value);
  }

  /** Add/update/remove prefix part */
  protected renderPrefix(text: string | undefined | null): void {
    let el = this.$refPrefix;
    if (!text) {
      if (el) {
        el.remove();
        delete this.$refPrefix;
      }
    } else {
      if (!el) {
        el = document.createElement("span");
        el.setAttribute("prefix", "");
        this.$refLabel.firstElementChild!.append(el);
        this.$refPrefix = el;
      }
      el.textContent = text;
    }
    // because postfix depends on prefix
    this.renderPostfix(this._opts.postfix);
  }

  /** Add/update or remove postfix part */
  protected renderPostfix(text: string | undefined | null): void {
    let el = this.$refPostfix;
    if (!text) {
      if (el) {
        el.remove();
        delete this.$refPostfix;
      }
    } else {
      if (!el) {
        el = document.createElement("span");
        el.setAttribute("postfix", "");
        el.appendChild(document.createElement("i"));
        el.append("");
        this.$refLabel.firstElementChild!.append(el);
        this.$refPostfix = el;
      }

      el.firstChild!.textContent =
        (this.$isFocused && this.$refMaskholder?.textContent) ||
        (this.$refPrefix?.textContent || "") + this.$refInput.value;
      el.lastChild!.textContent = text;
    }
  }

  /** Custom history undo/redo */
  _refHistory?: TextHistory;
  /** Returns custom history undo/redo (called if canHandleUndo() returns true) */
  protected createHistory(): TextHistory {
    return new TextHistory(this.$refInput);
  }

  protected override gotFocus(ev: FocusEvent): Array<() => void> {
    const arr = super.gotFocus(ev);

    if (this.canHandleUndo()) {
      this._refHistory ??= this.createHistory();
    }

    if (!this.$refInput.readOnly) {
      let canSelectAll = this._opts.selectOnFocus;
      if (this._opts.mask) {
        this.maskInputProcess(null); // to apply prefix + maskholder
        canSelectAll &&= this.refMask!.isCompleted;
        this.renderPostfix(this._opts.postfix);
        if (!canSelectAll) {
          const end = this.$refInput.value.length;
          this.$refInput.setSelectionRange(end, end); // move cursor to the end
        }
      }
      canSelectAll && this.$refInput.select();
    }
    const hasOnlyNums = this.refMask?.chunks.every((c) => !c.isVar || c.pattern[0] !== "*");
    this.setAttr.call(this.$refInput, "inputmode", hasOnlyNums ? "numeric" : "");
    return arr;
  }

  protected override gotFocusLost(): void {
    this.#declineInputEnd?.call(this);
    if (this.refMask) {
      if (this.refMask.prefix && this.refMask.value === this.refMask.prefix) {
        this.$refInput.value = ""; // rollback prefix/postfix if user types nothing
        delete (this.$refInput as WUP.Text.Mask.HandledInput)._maskPrev;
      }
      this.renderPostfix(this._opts.postfix); // postfix depends on maskholder
    }
    super.gotFocusLost();
  }

  protected override gotChanges(propsChanged: Array<keyof WUP.Text.Options> | null): void {
    // apply mask options
    if (!this._opts.mask || this._opts.mask !== this.refMask?.pattern) {
      delete this.refMask; // delete if mask is removed or changed (it's recovered again on event)
    }
    if (this._opts.mask && !this._opts.maskholder && this._opts.maskholder !== false) {
      this.refMask ??= new MaskTextInput(this._opts.mask, "");
      this._opts.maskholder = this.refMask.chunks.map((c) => c.pattern).join("");
    }

    if ((!this._opts.maskholder || !this._opts.mask) && this.$refMaskholder) {
      this.$refMaskholder.remove();
      delete this.$refMaskholder;
    }

    super.gotChanges(propsChanged as any);

    if (this._opts.clearButton) {
      this.$refBtnClear = this.$refBtnClear || this.renderBtnClear();
    } else if (this.$refBtnClear) {
      this.$refBtnClear.remove();
      this.$refBtnClear = undefined;
    }
    if (this._opts.copyButton) {
      this.$refBtnCopy ??= this.renderBtnCopy();
    } else if (this.$refBtnCopy) {
      this.$refBtnCopy.remove();
      this.$refBtnCopy = undefined;
    }
    if (!propsChanged || propsChanged.includes("prefix")) {
      this.renderPrefix(this._opts.prefix);
    }
    if (!propsChanged || propsChanged.includes("postfix")) {
      this.renderPostfix(this._opts.postfix);
    }
  }

  protected override gotKeyDown(e: KeyboardEvent): void {
    super.gotKeyDown(e);
    this._refHistory?.handleKeyDown(e);
  }

  /** Value-text before input changed - used with declineInput */
  _beforeSnap?: string;
  /** Handler of 'beforeinput' event */
  protected gotBeforeInput(e: WUP.Text.GotInputEvent): void {
    const isUndoRedo = this._refHistory?.handleBeforeInput(e);

    const decline = this.#declineInputEnd;
    decline?.call(this);
    // state is captured by history already (selectionStart of contenteditable walks the whole text before caret)
    const st = (!decline && this._refHistory?._stateBeforeInput) || {
      value: this.$refInput.value,
      pos1: this.$refInput.selectionStart || 0,
    };
    this._beforeSnap = TextHistory.historyToSnapshot(st.value, st.pos1);
    setTimeout(() => delete this._beforeSnap);

    if (!isUndoRedo && this._opts.mask) {
      const offset = this.maskOffset;
      this.refMask = this.refMask ?? new MaskTextInput(this._opts.mask, e.target.value.substring(offset));
      this.refMask.handleBeforeInput(e, offset);
    }
  }

  _inputError?: string;
  /** The last input waiting for debounce (option `debounceMs`) */
  #pendingInput?: {
    /** Validates & sets value parsed from text */
    act: () => void;
    /** Whether text is parsed (or empty): value is changed by `act` */
    isParsed: boolean;
    timer: ReturnType<typeof setTimeout>;
  };

  /** Returns whether value parsed from text typed by user is waiting for debounce (option `debounceMs`) */
  protected get isInputPending(): boolean {
    return !!this.#pendingInput?.isParsed;
  }

  /** Applies text typed by user at once without waiting for debounce (option `debounceMs`); does nothing if nothing is pending */
  protected applyInput(): void {
    const p = this.#pendingInput;
    this.#cancelInput();
    p?.act();
  }

  /** Cancels applying of the last input waiting for debounce (option `debounceMs`) */
  #cancelInput(): void {
    clearTimeout(this.#pendingInput?.timer);
    this.#pendingInput = undefined;
  }

  /** Called when user types text (on "input" event) */
  protected gotInput(e: WUP.Text.GotInputEvent): void {
    const isBrowserAutofill = e.isTrusted && e.inputType == null;
    if (isBrowserAutofill && !this._refHistory && this.canHandleUndo()) {
      this._refHistory = this.createHistory();
    }
    this._refHistory?.handleInput(e);

    const el = e.target as WUP.Text.Mask.HandledInput;
    let txt = el.value;

    let errMsg: string | undefined;
    if (this._opts.mask) {
      const prev = el._maskPrev?.value;
      txt = this.maskInputProcess(e); // returns true value
      if (txt === prev) {
        // this.renderPostfix(this._opts.postfix);
        return; // skip because no changes from previous action
      }
      const m = this.refMask!;
      if (m.value !== m.prefix && !m.isCompleted) {
        errMsg = this.#ctr.$errorMask;
      }
    }

    let v = this.$value;
    let isParsedOrEmpty = false;
    if (txt) {
      if (this.canParseInput(txt)) {
        try {
          v = this.parseInput(txt);
          isParsedOrEmpty = true;
        } catch (err) {
          v = this.$value;
          errMsg ||= this.#ctr.$errorParse;
        }
      }
    } else {
      isParsedOrEmpty = true;
      v = undefined;
    }

    this.renderPostfix(this._opts.postfix);
    const wasErr = !errMsg && !!this._inputError;
    this._inputError = errMsg;
    const act = (): void => {
      if (this._inputError || wasErr) {
        this.goValidate(ValidateFromCases.onChange);
      }
      isParsedOrEmpty && this.setValue(v, SetValueReasons.userInput, true);
    };

    this._validTimer && clearTimeout(this._validTimer);
    this.#cancelInput();
    if (this._opts.debounceMs) {
      const timer = setTimeout(() => this.applyInput(), this._opts.debounceMs);
      this.#pendingInput = { act, isParsed: isParsedOrEmpty, timer };
    } else {
      act();
    }
  }

  /** Mask object to process mask on input */
  refMask?: MaskTextInput;
  /** Returns count of chars at the beginning of input that mask isn't applied to
   * @defaultValue 0 (mask is applied to the whole text) */
  protected get maskOffset(): number {
    return 0;
  }

  /** Called to apply mask-behavior (on "input" event) */
  protected maskInputProcess(e: WUP.Text.GotInputEvent | null): string {
    const el = this.$refInput;
    const v = el.value;
    const { mask } = this._opts;
    this.refMask = this.refMask ?? new MaskTextInput(mask!, "");
    const mi = this.refMask;

    const isFocused = this.$isFocused;

    if (!v && !isFocused) {
      el.value = v;
      mi.parse(v);
      return v; // ignore mask prefix/postfix if user isn't touched input; it appends only by focusGot
    }

    const offset = this.maskOffset;
    let declinedAdd = 0;
    let pos = el.selectionStart || 0;
    if (!e) {
      mi.parse(v.substring(offset));
      pos = mi.value.length; // fix case: mask with prefix + call .clearValue()
    } else {
      const r = mi.handleInput(e, offset);
      declinedAdd = r.declinedAdd;
      pos = r.position;
    }
    pos += offset;
    const next = v.substring(0, offset) + mi.value;

    if (declinedAdd) {
      this.declineInput(pos, next); // fix when ###: "12|" + "3b" => 123|
    } else if (el.value !== next) {
      el.value = next;
      document.activeElement === el && el.setSelectionRange(pos, pos); // without checking on focus setSelectionRange sets focus on Safari
    }
    isFocused && this.renderMaskHolder(this._opts.maskholder, mi.leftLength - declinedAdd);

    return next;
  }

  /** Add/update maskholder or skip if it's not defined */
  private renderMaskHolder(text: string | false | undefined | null, leftLength: number): void {
    if (!text) {
      return;
    }
    if (!this.$refMaskholder) {
      const m = document.createElement("span");
      m.setAttribute("aria-hidden", "true");
      m.setAttribute("maskholder", "");
      m.appendChild(document.createElement("i"));
      m.append("");
      this.$refInput.parentElement!.prepend(m);
      this.$refMaskholder = m;
    }
    this.$refMaskholder.firstChild!.textContent = (this._opts.prefix || "") + this.$refInput.value;
    this.$refMaskholder.lastChild!.textContent = text.substring(text.length - leftLength);
  }

  #declineInputEnd?: () => void;
  /** Make undo for input after 100ms when user types not allowed chars
   * point nextCaret for custom undo value
   * @tutorial Troubleshooting
   * * declineInput doesn't trigger beforeinput & input events (do it manually if required) */
  protected declineInput(nextCaret?: number, nextValue?: string): void {
    if (!this._beforeSnap) {
      return;
    }
    const { v, pos } = TextHistory.historyFromSnapshot(this._beforeSnap);
    nextCaret ??= pos;
    nextValue ??= v;
    delete this._beforeSnap;

    const isChanged = v !== nextValue;
    isChanged && nextValue != null && this._refHistory?.save(v, nextValue); // update history if last value is different

    this.#declineInputEnd = (): void => {
      this.#declineInputEnd = undefined;
      clearTimeout(t);
      this.$refInput.value = nextValue!;
      this.$refInput.setSelectionRange(nextCaret!, nextCaret!);
      this.refMask && this.renderMaskHolder(this._opts.maskholder, this.refMask.leftLength);
      this.renderPostfix(this._opts.postfix);

      v === nextValue && this._refHistory?.removeLast();
    };

    const t = setTimeout(this.#declineInputEnd, 100);
  }

  protected override setValue(v: ValueType | undefined, reason: SetValueReasons, skipInput = false): boolean | null {
    if (!skipInput) {
      this.#cancelInput(); // typed text is replaced: otherwise it's applied after debounce
      this.setInputValue(v as string, reason);
    }
    const isChanged = super.setValue(v, reason);
    this._isValid !== false && this.goHideError();
    return isChanged;
  }

  /** Called to update/reset value for <input/> */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected setInputValue(v: string, reason: SetValueReasons): void {
    this._inputError && this.goHideError(); // after focusLost value resets to prev valid but message left: combobox controls
    delete this._inputError;
    const prev = this.$refInput.value;
    const str = v != null ? ((v as any).toString() as string) : "";
    this.$refInput.value = str;
    // possible when element $initValue changed but element isn't rendered yet
    if (this.$isReady) {
      this._opts.mask && this.maskInputProcess(null);
      str !== prev && this._refHistory?.save(prev, this.$refInput.value);
      this.renderPostfix(this._opts.postfix);
    }
  }

  protected override setClearState(): ValueType | undefined {
    const next = super.setClearState();
    const b = this.$refBtnClear;
    const v = this.#ctr.$isEmpty(next) ? "" : "back";
    // it's called on every change: skip the same value
    if (b && b.getAttribute("clear") !== v) {
      b.setAttribute("clear", v);
      b.setAttribute("aria-label", v ? this.#ctr.$ariaRestore : this.#ctr.$ariaClear);
    }
    return next;
  }

  override focus(): boolean {
    if (this.$isDisabled) {
      return false;
    }
    this.$refInput.focus();
    return document.activeElement === this.$refInput;
  }
}

customElements.define(tagName, WUPTextControl);
// gotInput > setMask > parseValue >... setValue ....> toString > setInput > setMask
