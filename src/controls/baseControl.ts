/* eslint-disable no-nested-ternary */
import WUPBaseElement, { AttributeMap, AttributeTypes } from "../baseElement";
// eslint-disable-next-line import/no-cycle -- const enum only: values are inlined by TS so import is removed in build result
import WUPFormElement from "../formElement";
import isEqual from "../helpers/isEqual";
import nestedProperty from "../helpers/nestedProperty";
import onFocusLostEv from "../helpers/onFocusLost";
import onFocusGot from "../helpers/onFocusGot";
import { stringPrettify } from "../helpers/string";
import WUPPopupElement from "../popup/popupElement";
import { PopupOpenCases } from "../popup/popupElement.types";
import { useTooltipOnce } from "../popup/popupTooltip";
import IBaseControl from "./baseControl.i";

export const enum SetValueReasons {
  /** When `control.$value = 'some value'` */
  manual = 1,
  /** When clearing happened (by Esc or ClearButton click) OR reset to previous value */
  clear,
  /** When user changes on UI */
  userInput,
  /** When user selected existed option on UI and don't need to call selectMenuItem again (for combobox) */
  userSelect,
  /** When $initValue is changed */
  initValue,
  /** When value changed from storage (on init if `$options.storageKey` is pointed) */
  storage,
}

/** Cases of validation for WUP Controls */
export const enum ValidationCases {
  none = 0,
  /** Wait for first user-change > wait for valid > wait for invalid >> show error;
   *  When invalid: wait for valid > hide error > wait for invalid > show error
   *  Also you can check $options.validateDebounceMs */
  onChangeSmart = 1,
  /** Validate when user changed value (via type,select etc.); Also you can check $options.validateDebounceMs */
  onChange = 1 << 1,
  /** Validate when control lost focus */
  onFocusLost = 1 << 2,
  /** Validate if control has value and gets focus (recommended option for password with $options.validationShowAll) */
  onFocusWithValue = 1 << 3,
  /** Validate when got state 'isReady' and initValue is not empty */
  onInit = 1 << 4,
}

/** Actions when user pressed ESC or button-clear */
export const enum ClearActions {
  /** Only clear without extra logic */
  clear = 0,
  /** Pressing Esc/buttonClear: 1st: clear, 2nd: revert clearing (it helps to avoid accidental action) */
  clearBack = 1,
  /** Pressing Esc/buttonClear: 1st: rollback to init, 2nd: clear, 3rd: revert clearing (it helps to avoid accidental action) */
  initClearBack = 2,
}

/** Points on what called validation */
export const enum ValidateFromCases {
  /** When element appended to layout */
  onInit,
  /** When control gets focus */
  onFocus,
  /** When control loses focus (including document.activeElement) */
  onFocusLost,
  /** When value changed */
  onChange,
  /** When form.submit is called (via button submit or somehow else); It's impossible to disable */
  onSubmit,
  /** When $validate() is called programmatically */
  onManualCall,
}

type StoredItem = HTMLLIElement & { _wupVld: (v: any, reason: ValidateFromCases | null) => string | false };
type StoredRefError = HTMLElement & { _wupVldItems?: StoredItem[] };

declare global {
  namespace WUP.BaseControl {
    type AutoComplete = AutoFill; // remove after half year with new version TS
    interface EventMap extends WUP.Base.EventMap {
      /** Called on value change */
      $change: CustomEvent<{ reason: SetValueReasons }>;
    }

    interface ValidityMap {
      /** If $value is empty shows message 'This field is required' */
      required: boolean;
    }
    type ValidityFunction<T> = (
      value: T | undefined,
      control: IBaseControl,
      reason: ValidateFromCases | null
    ) => false | string;

    interface Options<T = any, VM = ValidityMap> {
      /** Title/label of control;
       * @defaultValue null that means auto=>parsed from option [name]. To skip point `label=''` (empty string) */
      label: string | undefined | null;
      /** Property/key of model (collected by form); For name `firstName` >> `model.firstName`; for `nested.firstName` >> `model.nested.firstName` etc.
       * * @tutorial
       * * point `null` or `undefined` to completely detach from FormElement
       * * point `''`(empty string) to partially detach (exclude from `form.$model`, `form.$isChanged`, but include in validations & submit) */
      name: string | undefined | null;
      /** Focus element when it's appended to layout @defaultValue false */
      autoFocus: boolean;
      /** Name to autocomplete by browser; Point `true` to inherit from `$options.name` or some string
       *  if control has no autocomplete option then it's inherited from `form`
       * @see {@link HTMLInputElement.autocomplete}
       * @defaultValue null - means false if form.$options.autoComplete false also */
      autoComplete: AutoComplete | boolean | null;
      /** Disallow edit/copy value; adds attr [disabled] for styling
       * * point string (reason) to show it via tooltip (`WUPPopupElement.$useTooltip({ attr: "disabled" })` is applied automatically; call it before to customize) */
      disabled: boolean | string;
      /** Disallow edit value; adds attr [readonly] for styling @defaultValue false
       * * point string (reason) to show it via tooltip (`WUPPopupElement.$useTooltip({ attr: "readonly" })` is applied automatically; call it before to customize) */
      readOnly: boolean | string;
      /** Debounce option for onFocusGot event (passed to helpers/onFocusGot); WARN: onFocusLost event (for validationCases.onFocusLost) uses helper default 100ms
       * @see {@link onFocusLostOptions.debounceMs} in helpers/onFocusLost;
       * @defaultValue 100ms */
      focusDebounceMs: number;
      /** Behavior that expected for clearing value inside control (via pressEsc or btnClear)
       * @defaultValue ClearActions.initClearBack */
      clearActions: ClearActions;
      /** Rules defined for control. Impossible to override via `$options`. Use static `$defaults` instead
       * * all functions must return error-message when value === undefined
       * * all functions must return error-message if setValue is `true/enabled` or value doesn't fit a rule
       * * value can be undefined only when a rule named as 'required' or need to collect error-messages @see {@link Options.validationShowAll}
       * @example
       * ```
       * WUPTextControl.$defaults.validationRules.isNumber = (v) => (v === undefined || !/^[0-9]*$/.test(v)) && "Please enter a valid number";
       *
       * const el = document.body.appendChild(document.createElement("wup-text"));
       * el.$options.validations = {
          isNumber: true,
        };
       * ``` */
      validationRules: {
        [K in keyof VM]?: (
          value: T,
          setValue: VM[K],
          control: IBaseControl,
          reason: ValidateFromCases | null
        ) => false | string;
      };
      /** Rules enabled for current control (related to $defaults.validationRules)
       * @example
       * ```
       * const el = document.body.appendChild(document.createElement("wup-text"));
         el.$options.validations = {
           min: 10, // set min 10symbols for $defaults.validationRules.min
           custom: (value: string | undefined) => (value === undefined || value === "test-me") && "This is custom error", // custom validation for single element
         };
       * ```
       * @tutorial Troubleshooting
       ** Validations defined via attr [w-validations] are applied to $options.validations; final rules are merged with `$defaults.validations` */
      validations:
        | { [K in keyof VM]?: VM[K] | ValidityFunction<T> }
        | { [k: string]: ValidityFunction<T> }
        | null
        | undefined;
      /** When to validate control and show error. Validation by onSubmit impossible to disable
       *  @defaultValue onChangeSmart | onFocusLost | onFocusWithValue */
      validationCase: ValidationCases;
      /** Wait for pointed time after valueChange before showError (it's summarized with debounce of control, e.g. `$options.debounceMs` for Text); WARN: hide error without debounce
       *  @defaultValue 500 */
      validateDebounceMs: number;
      /** Show all validation-rules with checkpoints as list instead of single error @defaultValue false;
       * @tutorial rules
       * * All listed rules must return error-message when value === undefined
       * * To skip rule from listing name with underscore, for example `_old: (v,c) => ...` */
      validationShowAll: boolean;
      /** Storage key for auto saving value in storage;
       * @tutorial rules
       * * On init value from storage applies to `$value` and triggers onChange event
       * * Point `true` to inherit from $options.name
       * * Expected value can be converted toString & parsed from string itself.
       * * Override `valueFromStorage` & `valueToStorage` to change serializing (for complex objects, arrays etc.)
       * * Before API-call gather form.$model on init OR use $onChange event
       * @see {@link WUP.BaseControl.Options.storage}
       * @defaultValue emptyString (means `false`) */
      storageKey?: boolean | string | null;
      /** Type of storage for saving value (if pointed storageKey)
       * @see {@link WUP.BaseControl.Options.storageKey}
       * @defaultValue "local" */
      storage?: "local" | "session" | "url";
      /** Fire `$change` event on init (with reason `initValue`) even if value is empty;
       *  by default `$change` fires on init only if value is restored from storage (then reason `storage` is used)
       * @defaultValue false */
      enableInitOnChange: boolean;
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    interface JSXProps<C = WUPBaseControl> extends WUP.Base.OnlyNames<Options> {
      /** Default value in string/boolean/number representation (depends on `control.prototype.parse()`) */
      "w-initValue"?: string | number | WUP.Base.JSXBoolAttr;
      "w-label"?: string;
      "w-name"?: string;
      "w-autoFocus"?: WUP.Base.JSXBoolAttr;
      "w-autoComplete"?: string | WUP.Base.JSXBoolAttr;

      /** @deprecated use [disabled] instead since related to CSS-styles */
      "w-disabled"?: WUP.Base.JSXBoolAttr;
      /** Point string (reason) to show it via tooltip */
      disabled?: boolean | string;
      /** @deprecated use [readonly] instead since related to CSS-styles */
      "w-readonly"?: WUP.Base.JSXBoolAttr;
      /** Point string (reason) to show it via tooltip */
      readonly?: boolean | string;

      "w-clearActions"?: ClearActions | number;
      /** @deprecated use static `.$defaults.validationCase` instead */
      "w-validationCase"?: never;
      /** @deprecated use static `.$defaults.focusDebounceMs` instead */
      "w-focusDebounceMs"?: never;
      /** @deprecated use static `.$defaults.validationRules` instead */
      "w-validationRules"?: never;
      /** Rules enabled for current control (related to $defaults.validationRules);
       * * Point Global reference to object
       * @example
       * ```js
       * window.someRules = { required: true };
       * <wup-text w-validations="window.someRules"></wup-text>
       * ```
       * @defaultValue null */
      "w-validations"?: string;
      "w-validateDebounceMs"?: number;
      "w-validationShowAll"?: WUP.Base.JSXBoolAttr;
      /** Expected 'true' for getting from w-name or another string to override default */
      "w-storageKey"?: WUP.Base.JSXBoolAttr | string;
      "w-storage"?: "local" | "session" | "url";
      "w-enableInitOnChange"?: WUP.Base.JSXBoolAttr;
      /** @readonly Use [required] for styling */
      readonly required?: "";
      /** @readonly Use [invalid] for styling */
      readonly invalid?: boolean;
      /** @deprecated SyntheticEvent is not supported. Use ref.addEventListener('$change') instead */
      onChange?: never;
    }
  }
}

/** Controls grouped by `storage:storageKey`: to sync value between controls pointed to the same storage & key */
const storageSyncMap = new Map<string, Set<WUPBaseControl>>();

/** Adds/removes id in `aria-describedby`: other descriptions of element are kept */
export function toggleDescribedBy(el: Element, id: string, isAdd: boolean): void {
  const ids = (el.getAttribute("aria-describedby") ?? "").split(" ").filter((s) => s && s !== id);
  isAdd && ids.push(id);
  ids.length ? el.setAttribute("aria-describedby", ids.join(" ")) : el.removeAttribute("aria-describedby");
}

/** Base abstract form-control */
export default abstract class WUPBaseControl<
    ValueType = any,
    TOptions extends WUP.BaseControl.Options = WUP.BaseControl.Options,
    Events extends WUP.BaseControl.EventMap = WUP.BaseControl.EventMap
  >
  extends WUPBaseElement<TOptions, Events>
  implements IBaseControl<ValueType>
{
  /** Returns this.constructor // watch-fix: https://github.com/Microsoft/TypeScript/issues/3841#issuecomment-337560146 */
  #ctr = this.constructor as typeof WUPBaseControl;

  /** Text announced by screen-readers when control cleared; @defaultValue `cleared` */
  static $ariaCleared = __wupln("cleared", "aria");
  /** Text announced by screen-readers; @defaultValue `Error for` */
  static $ariaError = __wupln("Error for", "aria");

  /** CSS-variables related to component */
  static get $styleRoot(): string {
    return "";
  }

  /** StyleContent related to component */
  static get $style(): string {
    return super.$style;
  }

  /** Default function to compare values/changes; It compares by valueOf() & by {id}
   *  Redefine/define `valueOf()` for complex values to improve comparison */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  static $isEqual(v1: unknown, v2: unknown, control: WUPBaseControl): boolean {
    return isEqual(v1, v2) || (v1 != null && (v1 as any).id != null && v2 != null && (v1 as any).id === (v2 as any).id);
  }

  /** Provide logic to check if control is empty (by comparison with value) */
  static $isEmpty(v: unknown): boolean {
    return v === "" || v === undefined;
  }

  static get observedAttributes(): Array<string> {
    const a = super.observedAttributes;
    a.push("w-initvalue", "disabled", "readonly"); // support for `readonly` & `w-readonly`
    return a;
  }

  static get mappedAttributes(): Record<string, AttributeMap> {
    const m = super.mappedAttributes;
    m.autocomplete.type = AttributeTypes.string;
    m.label.type = AttributeTypes.string;
    m.name.type = AttributeTypes.string;
    m.initvalue = {
      type: AttributeTypes.parseCustom, // it's parsed manually on gotChanges
      parse: (v) => v,
    };
    // string is reason that is shown via tooltip
    const parseReason = (v: string): boolean | string => (v === "" || v === "true" ? true : v !== "false" && v);
    m.disabled.parse = parseReason;
    m.readonly.parse = parseReason;
    return m;
  }

  static $defaults: WUP.BaseControl.Options = {
    autoComplete: null, // WARN: without null impossible to use with form.autoComplete: possible to change is user options will be empty/not cloned by default
    autoFocus: false,
    clearActions: ClearActions.initClearBack,
    focusDebounceMs: 100,
    validateDebounceMs: 500,
    validationCase: ValidationCases.onChangeSmart | ValidationCases.onFocusLost | ValidationCases.onFocusWithValue,
    validationRules: {
      required: (v, setV, c) =>
        setV === true &&
        (c.constructor as typeof WUPBaseControl).$isEmpty(v) &&
        __wupln("This field is required", "validation"),
    },
    validations: null,
    validationShowAll: false,
    disabled: false,
    readOnly: false,
    label: null,
    name: null,
    storage: "local",
    storageKey: "",
    enableInitOnChange: false,
  };

  static override cloneDefaults<T extends Record<string, any>>(): T {
    const d = super.cloneDefaults() as WUP.BaseControl.Options;
    // @ts-expect-error
    d.validationRules = undefined;
    return d as unknown as T;
  }

  /** Called on value change */
  $onChange?: (e: WUP.BaseControl.EventMap["$change"]) => void;

  #value?: ValueType;
  /** Current value of control; You can change it without affecting on $isDirty state */
  get $value(): ValueType | undefined {
    return this.#value;
  }

  set $value(v: ValueType | undefined) {
    this.setValue(v, SetValueReasons.manual);
  }

  #initValue?: ValueType;
  /** Default/init value; used to define isChanged & to reset by keyEsc/buttonClear;
   *  If control not $isDirty and not changed $value is updated according to $initValue */
  get $initValue(): ValueType | undefined {
    return this.#initValue;
  }

  set $initValue(v: ValueType | undefined) {
    const was = this.#initValue;
    const canUpdate = (!this.$isReady && this.$value === undefined) || (!this.$isDirty && !this.$isChanged);
    this.#initValue = v;
    let needUpdate = !this.#ctr.$isEqual(v, was, this); // WARN: comparing required for SelectControl when during the parse it waits for promise
    if (canUpdate && needUpdate) {
      needUpdate = !this.setValue(v, SetValueReasons.initValue);
    }
    needUpdate && this.setClearState();
    if (!(this as any)._noDelInitValueAttr) {
      this._isStopChanges = true;
      this.removeAttribute("w-initvalue");
      this._isStopChanges = false;
    }
  }

  #isDirty = false;
  /** True if control is touched by user */
  get $isDirty(): boolean {
    return this.#isDirty;
  }

  set $isDirty(v: boolean) {
    this.#isDirty = v;
  }

  /** Returns true if value is empty string or undefined */
  get $isEmpty(): boolean {
    return this.#ctr.$isEmpty(this.#value);
  }

  /** Returns if value changed (by comparison with $initValue via static $isEqual method)
   *  By default values compared by valueOf if it's possible */
  get $isChanged(): boolean {
    return !this.#ctr.$isEqual(this.$value, this.#initValue, this);
  }

  _isValid?: boolean;
  /** Returns true if control is valid */
  get $isValid(): boolean {
    if (this._isValid == null) {
      this.goValidate(ValidateFromCases.onInit, true);
    }

    return this._isValid as boolean;
  }

  /** Returns if related form or control disabled (true even if form.$options.disabled && !control.$options.disabled) */
  get $isDisabled(): boolean {
    // @ts-expect-error
    const o = this.$form?._opts;
    return !!(o?.disabled || this._opts.disabled);
  }

  /** Returns if related form or control readonly (true even if form.$options.readOnly && !control.$options.readOnly) */
  get $isReadOnly(): boolean {
    // @ts-expect-error
    const o = this.$form?._opts;
    return !!(o?.readOnly || this._opts.readOnly);
  }

  /** Returns if value is required - can't be undefined (depends on $options.validations.required) */
  get $isRequired(): boolean {
    return !!this.validations?.required;
  }

  /** Returns autoComplete name if related form or control option is enabled (and control.$options.autoComplete !== false ) */
  get $autoComplete(): WUP.BaseControl.AutoComplete | false {
    // @ts-expect-error
    const o = this.$form?._opts;
    const af = this._opts.autoComplete ?? (o?.autoComplete || false);
    return ((af === true ? this._opts.name : af) as WUP.BaseControl.AutoComplete) || false;
  }

  /** Check validity and show error if silent is false (by default)
   * @returns errorMessage or false (if valid) */
  $validate(silent = false): string | false {
    return this.goValidate(ValidateFromCases.onManualCall, silent);
  }

  /** Check validity and show error
   * @returns errorMessage or false (if valid) */
  validateBySubmit(): string | false {
    return this.goValidate(ValidateFromCases.onSubmit);
  }

  $showError(err: string): void {
    return this.goShowError(err, this.$refInput);
  }

  $hideError(): void {
    return this.goHideError();
  }

  #refDetails?: HTMLElement;
  /** Add (replace) description of control to be announced by screen-readers */
  $ariaDetails(text: string | null): void {
    // this.setAttr.call(this.$refInput, "aria-description", text); // watchfix: Safari VoiceOver doesn't support aria-description: https://a11ysupport.io/tests/tech__aria__aria-description
    let el = this.#refDetails;
    if (!text) {
      if (el) {
        el.remove();
        this.#refDetails = undefined;
      }
    } else {
      if (!el) {
        el = document.createElement("span");
        el.className = this.#ctr.classNameHidden;
        this.#refDetails = this.$refTitle.parentElement!.appendChild(el);
      }
      el.textContent = text;
    }
  }

  /** Announce text by screenReaders if element is focused (via focused element inside control OR $refInput) */
  $ariaSpeak(text: string, delayMs = 100): void {
    // don't use speechSynthesis because it's announce despite on screen-reader settings - can be disabled
    // text && speechSynthesis && speechSynthesis.speak(new SpeechSynthesisUtterance(text)); // watchfix: https://stackoverflow.com/questions/72907960/web-accessibility-window-speechsynthesis-vs-role-alert
    const el = document.createElement("section");
    el.setAttribute("aria-live", "off");
    el.setAttribute("aria-atomic", true);
    el.className = this.#ctr.classNameHidden;
    el.id = this.#ctr.$uniqueId;
    // several inputs (ex. level with several thumbs): screen-readers announce description of focused one
    const a = document.activeElement;
    const i = a && a !== this && this.contains(a) ? a : this.$refInput;
    toggleDescribedBy(i, el.id, true);
    this.appendChild(el);
    setTimeout(() => (el.textContent = text), delayMs); // otherwise reader doesn't announce section
    setTimeout(() => {
      el.remove();
      toggleDescribedBy(i, el.id, false);
    }, 500); // WARN: expected that 500ms is enough to get action from screen-reader
  }

  $form?: WUPFormElement;

  /** Reference to nested HTMLElement */
  $refLabel = document.createElement("label");
  /** Reference to nested HTMLElement */
  $refInput = document.createElement("input") as HTMLInputElement;
  /** Reference to nested HTMLElement tied with $options.label */
  $refTitle = document.createElement("strong");
  /** Reference to nested HTMLElement tied with errorMessage */
  $refError?: WUPPopupElement;

  // constructor() {
  //   super();
  // }

  protected getLabel(): string | null {
    return (this._opts.label ?? (this._opts.name && __wupln(stringPrettify(this._opts.name), "content"))) || null;
  }

  protected override gotChanges(propsChanged: Array<keyof WUP.BaseControl.Options | any> | null): void {
    super.gotChanges(propsChanged);

    const i = this.$refInput;
    // set label
    const label = this.getLabel();
    this.$refTitle.textContent = label;
    const n = !label && this._opts.name ? __wupln(stringPrettify(this._opts.name), "aria") : null;
    this.setAttr.call(i, "aria-label", n);

    // set other props
    const { disabled, readOnly } = this._opts;
    this.setAttr("disabled", disabled, disabled === true);
    this.setAttr("readonly", readOnly, readOnly === true);
    typeof disabled === "string" && useTooltipOnce("disabled"); // string is reason for tooltip
    typeof readOnly === "string" && useTooltipOnce("readonly");
    const isReq = this.$isRequired;
    this.setAttr("required", isReq, true);
    this.setAttr.call(this.$refInput, "aria-required", isReq);

    this.setupInitValue(propsChanged);
    this.setupStorageSync();

    propsChanged?.includes("clearActions") && this.setClearState();
    this.gotFormChanges(propsChanged);
  }

  /** Called on control/form Init and every time as control/form options changed. Method contains changes related to form `disabled`,`readonly` etc. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  gotFormChanges(propsChanged: Array<string> | null): void {
    this.setupInput();
    this.$refError && !this.canShowError && this.goHideError(); // hide error if user can't touch the control
  }

  /** Called to update disabled/readonly/autocomplete options on input */
  setupInput(): void {
    const i = this.$refInput;
    i.disabled = this.$isDisabled;
    // @ts-ignore
    i.autocomplete = this.$autoComplete || "off";
    this.setupInputReadonly();
  }

  /** Called to update readonly option on input */
  setupInputReadonly(): void {
    this.$refInput.readOnly = this.$isReadOnly;
  }

  /** Called on Init and options/attributes changes to update $initValue or $value (if pointed storageKey) */
  setupInitValue(propsChanged: Array<keyof WUP.BaseControl.Options | any> | null): void {
    // lowercase for attribute-changes otherwise it's wrong
    if (!propsChanged || propsChanged.includes("initvalue")) {
      // @ts-expect-error - because initvalue not defined but possible from attributes
      const attr = this._opts.initvalue; // this value from attribute in string
      if (attr != null) {
        (this as any)._noDelInitValueAttr = true;
        try {
          this.$initValue = this.parse(attr);
        } catch (err) {
          this.throwError(err);
        }
        delete (this as any)._noDelInitValueAttr;
      } else if (propsChanged) {
        this.$initValue = undefined; // removed attr >> remove initValue
      }
    }
    // retrieve value from model
    if (this.$initValue === undefined && this.$form && this._opts.name && !this.hasAttribute("w-initvalue")) {
      if (!propsChanged || propsChanged.includes("name")) {
        this.$initValue = nestedProperty.get(this.$form._initModel as any, this._opts.name);
      }
    }

    if (!propsChanged) {
      // retrieve value from store
      const isStored = !!this._opts.storageKey && this.setValue(this.storageGet(), SetValueReasons.storage);
      // otherwise $change is fired with reason storage
      !isStored && this._opts.enableInitOnChange && this.fireChange(SetValueReasons.initValue);
    }
  }

  /** Key of storageSyncMap where control is registered */
  #storageSyncKey?: string;
  /** Called on Init and options/attributes changes to (re)register control in the group of controls pointed to the same storage & key
   *  (to sync value between them); Point `true` to unregister */
  setupStorageSync(isRemoved?: boolean): void {
    const key = this.storageKey;
    const next = !isRemoved && key ? `${this._opts.storage}:${key}` : undefined;
    const prev = this.#storageSyncKey;
    if (next === prev) {
      return;
    }
    if (prev) {
      const s = storageSyncMap.get(prev)!;
      s.delete(this);
      !s.size && storageSyncMap.delete(prev);
    }
    if (next) {
      const s = storageSyncMap.get(next);
      s ? s.add(this) : storageSyncMap.set(next, new Set([this]));
    }
    this.#storageSyncKey = next;
  }

  /** Returns true on !$isDisabled */
  get canShowError(): boolean {
    return !this.$isDisabled; // && !this.$isReadOnly;
  }

  /** Use this to append elements; called single time when element isConnected/appended to layout but not ready yet
   * Attention: this.$refInput is already defined */
  protected abstract renderControl(): void;
  /** Called when need to parse inputValue or attr [initValue] */
  abstract parse(text: string): ValueType | undefined;

  protected override gotReady(): void {
    super.gotReady();

    const onFocusGotHandler = (e: FocusEvent): void => {
      const arr = this.gotFocus(e);
      const r = onFocusLostEv(this, () => {
        this.gotFocusLost();
        arr.forEach((f) => f());
        r();
        this.disposeLst.splice(this.disposeLst.indexOf(r), 1);
      });
      this.disposeLst.push(r);
    };

    this.$isFocused && setTimeout(onFocusGotHandler); // case if append element and focus immediately

    const r = onFocusGot(this, onFocusGotHandler, { debounceMs: this._opts.focusDebounceMs });
    this.disposeLst.push(r);

    // appendEvent removed by dispose()
    this.appendEvent(
      this,
      "mousedown", // to prevent blur-focus effect for input by label click
      (e) => {
        if (this.$isDisabled) {
          return;
        }
        const el = e.target as Partial<HTMLElement>;
        !(
          el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          this.$refInput === el ||
          this.includes.call(this.$refInput, el)
        ) && e.preventDefault();
        // this required because default focus-effect was prevented
        this.appendEvent(this, "mouseup", () => !this.$isFocused && this.focus(), { once: true });
      },
      { passive: false } // otherwise preventDefault doesn't work
    );

    if (this._opts.validationCase & ValidationCases.onInit) {
      !this.$isEmpty && this.goValidate(ValidateFromCases.onInit);
    }
  }

  protected override gotRender(): void {
    this.renderControl();
  }

  protected override connectedCallback(): void {
    delete this._errName;
    delete this._errMsg;
    delete this._wasValidNotEmpty;

    super.connectedCallback();
    this.$form = WUPFormElement.$tryConnect(this);
    this.#isDirty = false; // reset state after re-appended
  }

  protected override gotRemoved(): void {
    super.gotRemoved();
    this.$form?.$controls.splice(this.$form.$controls.indexOf(this), 1);
    this.setupStorageSync(true);
  }

  /** Returns validations enabled by user & defaults */
  protected get validations(): WUP.BaseControl.Options["validations"] | undefined {
    const def = this.#ctr.$defaults.validations;
    const opt = this._opts.validations;
    return def ? { ...def, ...opt } : opt;
  }

  /** Returns validations functions ready for checking */
  protected get validationsRules(): Array<
    (v: ValueType | undefined, reason: ValidateFromCases | null) => string | false
  > {
    const vls = this.validations;
    if (!vls) {
      return [];
    }

    const rules = this.#ctr.$defaults.validationRules;
    const check = (v: ValueType | undefined, k: string | number, reason: ValidateFromCases | null): string | false => {
      const vl = vls[k as "required"];

      let err: false | string;
      if (typeof vl === "function") {
        err = vl(v as any, this, reason);
      } else {
        const r = rules[k as "required"];
        if (!r) {
          const n = this._opts.name ? `.[${this._opts.name}]` : "";
          throw new Error(`${this.tagName}${n}. Validation rule [${k}] is not found`);
        }
        err = r.call(this, v as unknown as string, vl as boolean, this, reason);
      }

      if (err !== false) {
        return err;
      }

      return false;
    };

    const self = this;
    const arr = Object.keys(vls as Record<string, any>)
      .sort((k1, k2) => {
        const p1 = k1[0] === "_" ? 1 : k1 === "required" ? 2 : 3;
        const p2 = k2[0] === "_" ? 1 : k2 === "required" ? 2 : 3;
        return p1 - p2;
      })
      .map(
        (key) =>
          ({ [key]: (v: ValueType | undefined, reason: ValidateFromCases | null) => check.call(self, v, key, reason) }[
            key
          ])
      ); // make object to create named function

    return arr;
  }

  /** Current name of failed validation */
  _errName?: string;
  _wasValidNotEmpty?: boolean;
  protected _validTimer?: ReturnType<typeof setTimeout>;
  /** Method called to check control based on validation rules and current value */
  protected goValidate(fromCase: ValidateFromCases, silent = false): string | false {
    this._errName = undefined;
    const vls = this.validationsRules;
    if (!vls.length) {
      this._isValid = true;
      if (!this.$isEmpty) {
        this._wasValidNotEmpty = true;
      }
      return false;
    }

    const v = this.$value;
    let errMsg = "";
    const isEmpty = this.$isEmpty;
    this._isValid = !vls.some((fn) => {
      // process empty value only on rule 'required'; for others skip if value is empty
      const skipRule = isEmpty && fn.name[0] !== "_" && fn.name !== "required"; // undefined only for 'required' rule; for others: skip if value = undefined
      const err = !skipRule && fn(v, fromCase);
      if (err) {
        this._errName = fn.name;
        errMsg = err;
        return true;
      }
      return false;
    });
    this._validTimer && clearTimeout(this._validTimer);

    let canShowError = (!silent || this.$refError) && this.canShowError;

    if (fromCase === ValidateFromCases.onChange && this._opts.validationCase & ValidationCases.onChangeSmart) {
      if (errMsg && !this._wasValidNotEmpty && !this.$refError) {
        canShowError = false;
      }
    }

    if (this._isValid && !isEmpty) {
      this._wasValidNotEmpty = true;
    }

    if (errMsg) {
      if (canShowError) {
        // don't wait for debounce if we need to update an error
        const waitMs = this.$refError || fromCase !== ValidateFromCases.onChange ? 0 : this._opts.validateDebounceMs;
        const saved = this._errName;
        const act = (): void => {
          this.goShowError(errMsg, this.$refInput);
          this._errName = saved;
        };
        this._validTimer = waitMs ? setTimeout(act, waitMs) : (act(), undefined);
      }
      return errMsg;
    }

    this.goHideError();
    return false;
  }

  /** Show (append/update) all validation-rules with checkpoints to existed error-element */
  protected renderValidations(parent: WUPPopupElement | HTMLElement, skipRules = ["required"]): void {
    const vls = this.validationsRules.filter((vl) => !skipRules.includes(vl.name) && vl.name[0] !== "_");
    if (!vls.length) {
      return;
    }

    let p: StoredRefError = parent as StoredRefError;
    if (!p._wupVldItems) {
      p = parent as StoredRefError;
      p._wupVldItems = [];
      const ul = p.appendChild(document.createElement("ul"));
      ul.setAttribute("aria-hidden", true);
      for (let i = 0; i < vls.length; ++i) {
        const li = ul.appendChild(document.createElement("li")) as StoredItem;
        li._wupVld = vls[i];
        p._wupVldItems.push(li);
        const err = vls[i](undefined, null);
        if (err) {
          li.textContent = err;
        } else {
          // eslint-disable-next-line no-loop-func
          setTimeout(() => {
            const n = this._opts.name ? `.[${this._opts.name}]` : "";
            throw new Error(
              `${this.tagName}${n}. Can't get error message for validationRule [${vls[i].name}]. Calling rule with value [undefined] must return error message`
            );
          });
        }
      }
    }

    const v = this.$value;
    p._wupVldItems.forEach((li) => this.setAttr.call(li, "valid", li._wupVld(v, null) === false, true));
  }

  protected renderError(): WUPPopupElement {
    const p = document.createElement("wup-popup");
    p.$options.openCase = PopupOpenCases.onInit;
    p.$options.target = this;
    p.$options.placement = [
      WUPPopupElement.$placements.$bottom.$start.$resizeWidth,
      WUPPopupElement.$placements.$top.$start.$resizeWidth,
    ];
    p.$options.offset = [-2, 0];
    p.setAttribute("error", "");
    // p.setAttribute("role", "alert");
    p.setAttribute("aria-live", "off");
    p.setAttribute("aria-atomic", true); // necessary to make Voiceover on iOS read the error messages after more than one invalid submission
    p.id = this.#ctr.$uniqueId;

    const hiddenLbl = p.appendChild(document.createElement("span"));
    hiddenLbl.className = this.#ctr.classNameHidden;
    p.appendChild(document.createElement("span"));
    this.$refError = this.appendChild(p);
    return p;
  }

  /** Current error message */
  _errMsg?: string;
  #refErrTarget?: HTMLElement;
  /** Method called to show error and set invalid state on input */
  protected goShowError(err: string, target: HTMLElement): void {
    if (!err) {
      this.throwError("Error message missed");
      return;
    }
    if (this._errMsg === err) {
      return;
    }
    // possible when user goes to another page and focusout > validTimeout happened
    if (!this.isConnected) {
      return;
    }
    this._errName = undefined;
    this._errMsg = err;

    if (!this.$refError) {
      this.$refError = this.renderError();
    }

    this._opts.validationShowAll && this.renderValidations(this.$refError);

    this.#refErrTarget = target;
    (target as HTMLInputElement).setCustomValidity?.call(target, err);
    this.setAttribute("invalid", "");
    const lbl = this.$refTitle.textContent;
    this.$refError.firstElementChild!.textContent = lbl ? `${this.#ctr.$ariaError} ${lbl}:` : "";
    const el = this.$refError.children.item(1)!;
    el.textContent = err;

    const renderedErr = (this.$refError as StoredRefError)._wupVldItems?.find((li) => li.textContent === err);
    this.setAttr.call(el, "class", renderedErr ? this.#ctr.classNameHidden : null);

    toggleDescribedBy(target, this.$refError.id, true); // watchfix: nvda doesn't read aria-errormessage: https://github.com/nvaccess/nvda/issues/8318
    if (!this.$isFocused) {
      this.$refError!.setAttribute("role", "alert"); // force to announce error when focus is already missed
      renderedErr?.scrollIntoView();
    }
  }

  /** Method called to hide error and set valid state on input */
  protected goHideError(): void {
    this._errMsg = undefined;
    if (this.$refError) {
      const p = this.$refError;
      p.addEventListener("$close", p.remove, { passive: true, once: true });
      p.$close(); // hide with animation
      this.$refError = undefined;

      (this.#refErrTarget as HTMLInputElement).setCustomValidity?.call(this.#refErrTarget, "");
      toggleDescribedBy(this.#refErrTarget!, p.id, false);
      this.removeAttribute("invalid");
      this.#refErrTarget = undefined;
    }
  }

  /** Called to deserialize value from URL/storage; override it if you have object */
  valueFromStorage(str: string): ValueType | undefined {
    return str === "$null" ? (null as ValueType) : this.parse(str);
  }

  /** Called to serialize value to URL/storage & must return null if need to remove */
  valueToStorage(v: ValueType | null): string | null {
    if (v == null) {
      return "$null";
    }
    if (typeof v === "object") {
      this.throwError(
        new Error(
          "Option `storageKey` with object-values are not supported. Override `valueToStorage` & `valueFromStorage` to fix it"
        )
      );
      return null;
    }
    return v.toString();
  }

  /** Returns storage key based on options `storageKey` and `name` */
  get storageKey(): string | undefined | null | false {
    return this._opts.storageKey === true ? this._opts.name : this._opts.storageKey;
  }

  /** Get & parse value from storage according to options `storageKey`, `storage` and `name` */
  protected storageGet(): ValueType | undefined {
    const key = this.storageKey;
    if (key) {
      let v: string | null;
      switch (this._opts.storage) {
        case "session":
          v = window.sessionStorage.getItem(key);
          break;
        case "url":
          v = new URLSearchParams(window.location.search).get(decodeURIComponent(key).replace(/\+/g, " ")); // regex require for form-url-decode 's+t' => 's t'
          v = v != null ? decodeURIComponent(v) : v;
          break;
        default:
          v = window.localStorage.getItem(key);
          break;
      }
      if (v != null) {
        return this.valueFromStorage(v);
      }
    }
    return this.$initValue;
  }

  /** Save value to storage storage according to options `storageKey`, `storage` and `name`
   *  & sync value with other controls pointed to the same storage & key */
  protected storageSet(v: ValueType | undefined): void {
    const key = this.storageKey;
    if (!key) {
      return; // possible when _opts.name is empty
    }
    let sv: string | null = null;
    try {
      let strg: Storage | Pick<Storage, "removeItem" | "setItem">;
      switch (this._opts.storage) {
        case "session":
          strg = window.sessionStorage;
          break;
        case "url":
          {
            const url = new URL(window.location.href);
            strg = {
              removeItem: (k) => {
                url.searchParams.delete(k);
                window.history.replaceState(null, "", url); // OR window.history.pushState(null, null, url);
              },
              setItem: (k, val) => {
                url.searchParams.set(k, val);
                window.history.replaceState(null, "", url); // OR window.history.pushState(null, null, url);
              },
            };
          }
          break;
        default:
          strg = window.localStorage;
          break;
      }

      sv = this.#ctr.$isEmpty(v) ? null : this.valueToStorage(v!);
      sv === null ? strg.removeItem(key) : strg.setItem(key, sv);
    } catch (err) {
      this.throwError(err); // re-throw error when storage is full
    }

    // sync with other controls: key is taken from current options because the control can be not re-registered yet
    // WARN: each control parses own value from string to avoid sharing the same object (Date is mutated by dateControl etc.)
    // reason `storage` prevents looping because storageSet isn't called for it
    storageSyncMap
      .get(`${this._opts.storage}:${key}`)
      ?.forEach((c) => c !== this && c.setValue(sv === null ? v : c.valueFromStorage(sv), SetValueReasons.storage));
  }

  /** Fire this method to update value & validate; returns null when not $isReady, true if changed */
  protected setValue(v: ValueType | undefined, reason: SetValueReasons): boolean | null {
    const prev = this.#value;
    this.#value = v;
    if (!this.$isReady) {
      this.setClearState();
      return null;
    }
    if (
      reason !== SetValueReasons.initValue &&
      reason !== SetValueReasons.manual &&
      reason !== SetValueReasons.storage
    ) {
      this.$isDirty = true;
    }
    const isChanged = !this.#ctr.$isEqual(v, prev, this);
    if (!isChanged) {
      return false;
    }

    this.setClearState();
    this._isValid = undefined;
    const canVld = reason !== SetValueReasons.manual;
    (canVld || this.$refError) && this.validateAfterChange();

    if (reason !== SetValueReasons.initValue) {
      // save to storage
      reason !== SetValueReasons.storage && this._opts.storageKey && this.storageSet(v);
      this.fireChange(reason);
    }

    return true;
  }

  /** Replaces $initValue & $value by result of `convert` (ex. when option `multiple` is changed: value => [value]);
   *  without $change event & keeping attr [w-initvalue] */
  protected convertValue(convert: (v: ValueType | undefined) => ValueType | undefined): void {
    const iv = this.$initValue;
    if (convert(iv) !== iv) {
      (this as any)._noDelInitValueAttr = true; // otherwise attr [w-initvalue] is removed
      this.$initValue = convert(iv); // it changes $value also if control isn't changed
      delete (this as any)._noDelInitValueAttr;
    }
    const v = this.$value;
    convert(v) !== v && this.setValue(convert(v), SetValueReasons.initValue);
  }

  /** Fires `$change` event (async) */
  protected fireChange(reason: SetValueReasons): void {
    setTimeout(() => this.fireEvent("$change", { cancelable: false, bubbles: true, detail: { reason } }));
  }

  /** Called after value is changed */
  protected validateAfterChange(): void {
    const c = this._opts.validationCase;
    if (c & ValidationCases.onChange || c & ValidationCases.onChangeSmart) {
      this.goValidate(ValidateFromCases.onChange);
    }
  }

  _nextClearValue?: ValueType;
  /** Called every time on value-change to update clear-state & buttonClear
   * @returns nextClearValue */
  protected setClearState(): ValueType | undefined {
    const clr = this._opts.clearActions;

    switch (clr) {
      case ClearActions.clearBack:
        if (!this.$isEmpty) {
          delete this._nextClearValue;
        }
        break;
      case ClearActions.initClearBack:
        if (this.$isChanged) {
          this._nextClearValue = this.$initValue;
        } else if (!this.$isEmpty) {
          delete this._nextClearValue;
        }
        break;
      default:
        delete this._nextClearValue;
        break;
    }
    return this._nextClearValue;
  }

  /** Called when user pressed Esc-key or button-clear */
  clearValue(): void {
    const next = this._nextClearValue;
    this._nextClearValue = this.#value;
    this.setValue(next, SetValueReasons.clear);
    this.$isEmpty ? this.$ariaSpeak(this.#ctr.$ariaCleared) : this.$refInput.select();
  }

  /** Called when element got focus; must return array of RemoveFunctions called on FocusLost */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected gotFocus(ev: FocusEvent): Array<() => void> {
    this.$refError?.$refresh();

    const c = this._opts.validationCase;
    if (c & ValidationCases.onFocusWithValue && !this.$isEmpty) {
      this.goValidate(ValidateFromCases.onFocus);
    } else if (this._wasValidNotEmpty == null && c & ValidationCases.onChangeSmart) {
      this.goValidate(ValidateFromCases.onChange, true); // validate to define current state
    }

    const r = this.appendEvent(this, "keydown", (e) => !this.$isDisabled && !this.$isReadOnly && this.gotKeyDown(e), {
      passive: false,
    });
    return [r];
  }

  /** Called when element completely lost focus; despite on blur it has debounce filter */
  protected gotFocusLost(): void {
    if (this._opts.validationCase & ValidationCases.onFocusLost) {
      // const wasErr = !!this._errMsg;
      this.goValidate(ValidateFromCases.onFocusLost);
      // NiceToHave test & rollback it when error will be visible over popup: for selectControl the color is changed but error not visible and menu stays opened
      // this._errMsg && !wasErr && this.focus(); // user sees validation error at first time: return focus back once
    }
  }

  /** Called when user pressed key */
  protected gotKeyDown(e: KeyboardEvent & { submitPrevented?: boolean }): void {
    const canClear = !e.defaultPrevented && e.key === "Escape" && !e.shiftKey && !e.altKey && !e.ctrlKey;
    // WARN: Escape works wrong with NVDA because it enables NVDA-focus-mode
    canClear && setTimeout(() => !e.defaultPrevented && this.clearValue()); // timeout to wait for modal to handle it
  }
}
