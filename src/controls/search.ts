import { inheritDefaults } from "../baseElement";
import WUPPopupElement from "../popup/popupElement";
import WUPSpinElement from "../spinElement";
import WUPBaseComboControl, { MenuCloseCases, MenuOpenCases } from "./baseCombo";
import { SetValueReasons } from "./baseControl";

WUPSpinElement.$use();

const tagName = "wup-search";
declare global {
  namespace WUP.Search {
    interface MenuItem<T = any> {
      /** Provide ordinary string for rendering as menuItem OR use `li` to render custom content
       * @example
       el.$options.items = Promise.resolve([
         { value: 1, text: "Donny" }, // ordinary behavior
         { value: 2, text: (value, li, i, control) => { li.innerHTML = "<b>Mikky</b> <small>(admin)</small>"; } }, // custom HTML
       ]); */
      text: string | ((value: T, li: HTMLLIElement, i: number, control: WUPSearchControl) => void);
      /** Value tied with menu item; it's passed to event `$itemClick` */
      value: T;
      /** Called when user clicks on item or presses Enter on focused one (before event `$itemClick`)
       * * recommended to use event `$itemClick` instead (single listener for all items)
       * * use `(e) => e.preventDefault()` to prevent `$itemClick` & closing menu and do custom action */
      onClick?: (e: MouseEvent, me: MenuItem<T>) => void;
    }
    interface EventMap extends WUP.BaseCombo.EventMap {
      /** Fires when user clicks on menu item or presses Enter on focused one (menu is closed after) */
      $itemClick: CustomEvent<{
        /** Clicked item */
        item: MenuItem;
        /** Index of clicked item in results (resolved `$options.items`) */
        i: number;
        /** Click event; it's synthetic click on focused item when user presses Enter */
        relatedEvent: MouseEvent;
      }>;
    }
    interface ValidityMap extends WUP.BaseCombo.ValidityMap {}
    interface NewOptions<T = any> {
      /** Results shown in popup-menu; only Promise is supported: assign it on event `$change`
       *  (fired when user finished typing, see option `debounceMs`)
       * * spinner is shown instead of icon while user types & till the last assigned promise is resolved (results of previous ones are skipped)
       * * point `null` to reset results
       * @example
       * el.$onChange = () => {
       *   el.$options.items = el.$value ? api.search(el.$value).then((arr) => arr.map((v) => ({ text: v.name, value: v }))) : null;
       * } */
      items: Promise<MenuItem<T>[]> | null;
      /** Reversed-style: icon at the left (before input) instead of the right
       * @defaultValue false */
      reverse: boolean;
    }
    interface Options<T = any, VM = ValidityMap> extends WUP.BaseCombo.Options<string, VM>, NewOptions<T> {
      /** Debounce time to wait for user finishes typing to fire `$change` event (to start search) & validate
       * @defaultValue 500 */
      debounceMs: number;
      /** Case when menu-popup to show (if results exist)
       * @defaultValue onPressArrowKey | onClick | onFocus | onInput */
      openCase: MenuOpenCases;
      /** Name to autocomplete by browser; Point `true` to inherit from `$options.name` or some string
       * * it isn't inherited from `form` because suggestions of browser overlap results
       * @defaultValue false */
      autoComplete: WUP.BaseControl.AutoComplete | boolean | null;
    }
    interface JSXProps<C = WUPSearchControl>
      extends WUP.BaseCombo.JSXProps<C>,
        WUP.Base.OnlyNames<Omit<NewOptions, "items">> {
      "w-reverse"?: WUP.Base.JSXBoolAttr;
    }
  }

  interface HTMLElementTagNameMap {
    [tagName]: WUPSearchControl; // add element to document.createElement
  }
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      /** Form-control with search-input & results in popup-menu
       *  @see demo {@link https://yegorich555.github.io/web-ui-pack/control/search}
       *  @see {@link WUPSearchControl} */
      [tagName]: WUP.Base.ReactHTML<WUPSearchControl> & WUP.Search.JSXProps; // add element to tsx/jsx intellisense (react)
    }
  }
}

// @ts-ignore - because Preact & React can't work together
declare module "preact/jsx-runtime" {
  namespace JSX {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    interface HTMLAttributes<RefType> {}
    interface IntrinsicElements {
      /** Form-control with search-input & results in popup-menu
       *  @see demo {@link https://yegorich555.github.io/web-ui-pack/control/search}
       *  @see {@link WUPSearchControl} */
      [tagName]: HTMLAttributes<WUPSearchControl> & WUP.Search.JSXProps; // add element to tsx/jsx intellisense (preact)
    }
  }
}

/** Form-control with search-input & results in popup-menu
 * @see demo {@link https://yegorich555.github.io/web-ui-pack/control/search}
 * @example
  const el = document.createElement("wup-search");
  el.$options.label = "Search";
  // $change is fired when user finished typing (option debounceMs)
  el.$onChange = () => {
    el.$options.items = el.$value ? api.search(el.$value).then((arr) => arr.map((v) => ({ text: v.name, value: v }))) : null;
  };
  el.$onItemClick = (e) => console.warn("clicked", e.detail.item.value);
  document.body.appendChild(el);
  // or HTML
  <wup-search w-label="Search" w-reverse w-debounceMs="300"/>
 * @tutorial innerHTML @example
 * <label>
 *   <span> // extra span requires to use with icons via label:before, label:after without adjustments
 *      <input/>
 *      <strong>{$options.label}</strong>
 *   </span>
 *   <button clear/>
 *   <wup-spin/> // shown instead of icon while results are pending (it's the 1st child with option `reverse`)
 * </label>
 * <wup-popup menu>
 *    <ul>
 *        <li>Result 1</li>
 *        <li>Result 2</li>
 *        // etc.
 *    </ul>
 * </wup-popup> */
export default class WUPSearchControl<
  ItemType = any,
  TOptions extends WUP.Search.Options = WUP.Search.Options,
  EventMap extends WUP.Search.EventMap = WUP.Search.EventMap
> extends WUPBaseComboControl<string, TOptions, EventMap> {
  /** Returns this.constructor // watch-fix: https://github.com/Microsoft/TypeScript/issues/3841#issuecomment-337560146 */
  #ctr = this.constructor as typeof WUPSearchControl;

  static get $styleRoot(): string {
    return "";
  }

  static get $style(): string {
    return super.$style;
  }

  /** Text of menu item when nothing is found; set `undefined` to keep menu closed in this case */
  static $textNoItems: string | undefined = __wupln("No results", "content");
  /** Text for aria-label of <ul> element */
  static $ariaLabelItems = __wupln("Results", "aria");
  /** Returns text announced by screen-readers when results are shown */
  static $ariaResults(count: number): string {
    if (!count) {
      return __wupln("No results", "aria");
    }
    return count === 1 ? __wupln("1 result", "aria") : __wupln(`${count} results`, "aria");
  }

  static $defaults: WUP.Search.Options = inheritDefaults(WUPBaseComboControl.$defaults, {
    validationRules: inheritDefaults(WUPBaseComboControl.$defaults.validationRules, {}),
    openCase: MenuOpenCases.onClick | MenuOpenCases.onFocus | MenuOpenCases.onPressArrowKey | MenuOpenCases.onInput,
    debounceMs: 500,
    autoComplete: false,
    items: null,
    reverse: false,
  });

  /** Fires when user clicks on menu item or presses Enter on focused one (menu is closed after) */
  $onItemClick?: (e: WUP.Search.EventMap["$itemClick"]) => void;

  /** Results of the last search (resolved `$options.items`); `undefined` when nothing is searched (or text is cleared) */
  _items?: WUP.Search.MenuItem<ItemType>[];
  /** The last assigned `$options.items` till it's resolved: results of others are outdated */
  #pending?: Promise<WUP.Search.MenuItem<ItemType>[]>;
  /** Value typed by user is applied: waiting for handlers of `$change` (it's fired async) that start search */
  #isChanging = false;
  /** Menu is closed by user (Escape, click, chosen item etc.): new results don't reopen it
   *  till user opens it again (typing, click, arrow keys) or presses Enter */
  #isDismissed = false;

  /** Returns whether results are pending: user types text or `$options.items` isn't resolved yet (spinner is shown instead of icon) */
  get $isPending(): boolean {
    return this.isInputPending || this.#isChanging || !!this.#pending;
  }

  protected override renderControl(): void {
    super.renderControl();
    this.$refInput.setAttribute("enterkeyhint", "search"); // mobile keyboard shows `search` instead of `enter`
  }

  protected override gotChanges(propsChanged: Array<keyof WUP.Search.Options> | null): void {
    super.gotChanges(propsChanged as any);
    this.setAttr("w-reverse", this._opts.reverse, true);
    (!propsChanged || propsChanged.includes("items")) && this.fetchItems();
  }

  /** Called when `$options.items` is changed: waits for the promise & shows results */
  protected async fetchItems(): Promise<void> {
    const p = this._opts.items || undefined;
    this.#pending = p;
    this.changePending(this.$isPending);
    let items: WUP.Search.MenuItem<ItemType>[] | undefined;
    if (p) {
      try {
        items = (await p) || [];
      } catch (err) {
        p === this.#pending && this.throwError(err);
      }
      if (p !== this.#pending) {
        return; // outdated: another search is started OR text is cleared
      }
      this.#pending = undefined;
      this.changePending(this.$isPending);
    }
    this.showItems(items);
  }

  /** Called when results are fetched: renders them & opens popup-menu if control is focused (and menu isn't closed by user)
   * @param items `undefined` to reset results (menu is closed) */
  protected showItems(items: WUP.Search.MenuItem<ItemType>[] | undefined): void {
    this._items = items;
    const ul = this.$refPopup?.firstElementChild as HTMLUListElement | null | undefined;
    if (ul) {
      this.focusMenuItem(null);
      this.renderMenuItems(ul);
    }
    if (!this.canOpenMenu(MenuOpenCases.onManualCall)) {
      this.goCloseMenu(MenuCloseCases.OnOptionsChange);
    } else if (this.$isFocused && !this.#isDismissed) {
      this.goOpenMenu(MenuOpenCases.onInput);
    }
    items && this.$isFocused && this.$ariaSpeak(this.#ctr.$ariaResults(items.length)); // WCAG 4.1.3: status message
  }

  #refSpin?: WUPSpinElement;
  /** Called to show/hide spinner instead of icon */
  protected changePending(v: boolean): void {
    if (v === !!this.#refSpin) {
      return;
    }
    if (v) {
      this.#refSpin = this.renderSpin();
    } else {
      this.#refSpin!.remove();
      this.#refSpin = undefined;
    }
    this.setAttr("pending", v, true);
  }

  /** Called on every spin-render; WARN: styles are defined for `label > wup-spin` */
  renderSpin(): WUPSpinElement {
    const spin = document.createElement("wup-spin");
    spin.$options.inline = true;
    spin.setAttribute("aria-hidden", true); // otherwise its aria-label is part of input name (via label)
    this._opts.reverse ? this.$refLabel.prepend(spin) : this.$refLabel.append(spin);
    return spin;
  }

  override canOpenMenu(openCase: MenuOpenCases, e?: MouseEvent | FocusEvent | KeyboardEvent | null): boolean {
    const r = this._items;
    return !!r && (!!r.length || !!this.#ctr.$textNoItems) && super.canOpenMenu(openCase, e);
  }

  protected override renderMenu(popup: WUPPopupElement, menuId: string): HTMLElement {
    const ul = popup.appendChild(document.createElement("ul"));
    ul.id = menuId;
    ul.setAttribute("role", "listbox");
    ul.setAttribute("aria-label", this.#ctr.$ariaLabelItems);
    ul.setAttribute("tabindex", -1); // otherwise Firefox move focus into it by keydown 'tab'
    ul.onclick = (e) => this.gotMenuClick(e);
    this.renderMenuItems(ul);
    return ul;
  }

  /** Called to render results (previous are removed) */
  protected renderMenuItems(ul: HTMLUListElement): void {
    this.removeChildren.call(ul);
    const items = this._items;
    items?.forEach((a, i) => {
      const li = ul.appendChild(document.createElement("li"));
      li.setAttribute("role", "option");
      typeof a.text === "function" ? a.text(a.value, li, i, this) : (li.textContent = a.text);
    });
    if (items?.length === 0 && this.#ctr.$textNoItems) {
      const li = ul.appendChild(document.createElement("li"));
      li.textContent = this.#ctr.$textNoItems;
      li.setAttribute("role", "option");
      li.setAttribute("aria-disabled", true);
    }
  }

  /** Called when user clicks on menu: calls `onClick` of item, fires `$itemClick` & closes menu
   * * click isn't prevented: links inside items work as usual */
  protected gotMenuClick(e: MouseEvent): void {
    const ul = e.currentTarget as HTMLUListElement;
    let li = e.target as HTMLElement | null;
    while (li && li !== ul && li.parentElement !== ul) {
      li = li.parentElement;
    }
    const i = Array.prototype.indexOf.call(ul.children, li);
    const item = this._items?.[i];
    if (!item || e.defaultPrevented) {
      return; // click on item `No results` OR custom action inside item
    }
    item.onClick?.call(e.target, e, item);
    if (e.defaultPrevented) {
      return; // custom action of item
    }
    this.fireEvent("$itemClick", { detail: { item, i, relatedEvent: e } });
    this.#isDismissed = true; // results of pending search don't reopen menu (Enter on focused item closes it as `OnPressEnter`)
    setTimeout(() => this.goCloseMenu(MenuCloseCases.onSelect)); // without timeout click-listener of control opens menu again
  }

  protected override goOpenMenu(
    openCase: MenuOpenCases,
    e?: MouseEvent | FocusEvent | KeyboardEvent | null
  ): Promise<WUPPopupElement | null> {
    !this.$isOpened && (this.#isDismissed = false); // user opens menu again: by typing, click, arrow keys etc.
    return super.goOpenMenu(openCase, e);
  }

  protected override goCloseMenu(closeCase: MenuCloseCases, e?: MouseEvent | FocusEvent | null): Promise<boolean> {
    const was = this.$isOpened;
    const r = super.goCloseMenu(closeCase, e);
    // new results don't reopen menu closed by user; except Enter: it starts search & its results are shown
    const isDismiss = closeCase !== MenuCloseCases.OnPressEnter && closeCase !== MenuCloseCases.OnOptionsChange;
    was && !this.$isOpened && isDismiss && (this.#isDismissed = true);
    return r;
  }

  protected override focusMenuItemByKeydown(e: KeyboardEvent): void {
    const ul = this.$refPopup?.firstElementChild;
    const n = this._items?.length;
    if (!ul || !n || !this.$isOpened) {
      return;
    }
    let i = this._focusedMenuItem ? Array.prototype.indexOf.call(ul.children, this._focusedMenuItem) : -1;
    switch (e.key) {
      case "ArrowDown":
        i = i + 1 < n ? i + 1 : 0;
        break;
      case "ArrowUp":
        i = i > 0 ? i - 1 : n - 1;
        break;
      case "Home":
        i = 0;
        break;
      case "End":
        i = n - 1;
        break;
      default:
        return; // other keys work for input
    }
    e.preventDefault();
    this.focusMenuItem(ul.children[i] as HTMLElement);
  }

  /** WAI-ARIA combobox: item with visual focus is selected suggestion (`aria-selected`) */
  protected override focusMenuItem(next: HTMLElement | null): void {
    this._focusedMenuItem?.removeAttribute("aria-selected");
    next?.setAttribute("aria-selected", true);
    super.focusMenuItem(next);
  }

  protected override valueToInput(v: string | undefined): string {
    return v ?? "";
  }

  protected override resetInputValue(): void {
    // text of input is the value (applied after debounce): don't rollback it on pressing Escape or Enter
  }

  protected override gotKeyDown(e: KeyboardEvent): void {
    // Enter starts search at once without waiting for debounce; Enter on focused item clicks it (focus is reset after closing animation)
    if (e.key === "Enter" && !e.isComposing && !(this.$isOpened && this._focusedMenuItem)) {
      this.#isDismissed = false; // results are shown even if menu is closed by user
      this.applyInput();
    }
    super.gotKeyDown(e);
  }

  protected override gotInput(e: WUP.Text.GotInputEvent): void {
    this._focusedMenuItem && this.focusMenuItem(null); // results will be changed; menu can be closing (focus is reset after animation)
    super.gotInput(e);
    !this.$refInput.value.trim() && this.applyInput(); // nothing to search: apply at once without waiting for debounce
    this.changePending(this.$isPending); // spinner isn't shown when text isn't parsed (mask declines char etc.)
  }

  protected override setValue(v: string | undefined, reason: SetValueReasons, skipInput = false): boolean | null {
    const was = this._opts.items;
    const r = super.setValue(v, reason, skipInput);
    if (r && this.$isEmpty) {
      // text is cleared: results aren't actual anymore
      this._opts.items = null; // without event; otherwise the same promise (cached by api) assigned for the same text again isn't fetched
      this.#pending = undefined;
      this.showItems(undefined);
    } else if (r && reason === SetValueReasons.userInput) {
      // user finished typing: hide spinner if handlers of $change (it's fired async) don't start search
      this.#isChanging = true;
      setTimeout(() => {
        this.#isChanging = false;
        this._opts.items === was && this.changePending(this.$isPending); // otherwise it's updated on processing new items
      });
    }
    this.changePending(this.$isPending);
    return r;
  }
}

customElements.define(tagName, WUPSearchControl);
