import { AttributeMap, AttributeTypes, inheritDefaults } from "../baseElement";
import { checkFile, IAccept, mimeByExt, mimeOf, parseAccept, SelectFilesAccept } from "../helpers/files/selectFiles";
import localeInfo from "../objects/localeInfo";
import { useTooltipOnce } from "../popup/popupTooltip";
import WUPSpinElement from "../spinElement";
import WUPBaseControl, { SetValueReasons, toggleDescribedBy, ValidateFromCases } from "./baseControl";

const tagName = "wup-file";
declare global {
  namespace WUP.File {
    interface UploadDetails {
      /** File selected by user: it fits $options.accept & validations (maxSize etc.) */
      file: File;
      /** Point a promise that uploads the file & returns its url: it's applied to $value (otherwise $value is File);
       * the same as returning the promise from `$onUpload` */
      waitFor?: Promise<string> | string;
    }
    interface EventMap extends WUP.BaseControl.EventMap {
      /** Fires when user selects a file (by dialog, drag & drop or paste) that fits $options.accept & validations (maxSize etc.);
       * * upload the file & return url from `$onUpload` OR point it to `e.detail.waitFor`: $value is url (string) then,
       *   otherwise $value is File
       * * control is pending meanwhile (spinner over the preview of selected file)
       * * a newer file, clearing (Esc / button) OR $value set via API cancel uploading: the result is ignored
       * * on reject $value isn't changed & error message `Upload failed` is shown (see `WUPFileControl.goDecline`)
       * * call `e.preventDefault()` to decline the file: $value isn't changed
       * * event bubbles: so it's possible to upload files of every control inside the form via single listener */
      $upload: CustomEvent<UploadDetails>;
    }
    /** Rules accept & multiple are enabled according to options (see `WUPFileControl.validations`);
     * file selected by user that doesn't fit rules accept, maxSize & multiple is declined with their message ($value isn't changed) */
    interface ValidityMap extends WUP.BaseControl.ValidityMap {
      /** If file doesn't fit pointed rules shows message `File format isn't supported. Expected: {x}`; url isn't checked
       * (it can be without extension); enabled by $options.accept */
      accept: SelectFilesAccept[];
      /** If file is bigger than pointed KBytes (1 KB = 1024 bytes) shows message `Max file size is {x}`; size of url is unknown;
       * it's shown in the default hint (see $options.hint)
       * @example
       * validations: { maxSize: 10 * 1024 }, // 10 MB */
      maxSize: number;
      /** `false` - if several files are selected (drag & drop, paste) shows message `Only one file is allowed`; enabled always */
      multiple: boolean;
    }
    interface NewOptions {
      /** Allowed files: mime-types (`image/png`), mime-groups (`image/*`) &/or extensions (`.pdf`) the same as helper `selectFiles`
       * * the browser-dialog shows only them, but user is able to pick `All files` there: so selected, dropped & pasted files are checked
       * * not allowed file is declined with error message: $value isn't changed
       * * listed in the hint: `Supports: PNG, JPG...`
       * @example
       * accept: ["image/*", ".pdf"],
       * @defaultValue [] - every file is allowed */
      accept: SelectFilesAccept[];
      /** Text in the middle of control when value is empty; part in square brackets is the link (attr [browse])
       * * function is called on options changes
       * @example
       * placeholder: "Drop your avatar here, or [browse]",
       * placeholder: (control) => (control.$isReadOnly ? "No file" : "Drop your file here, or [browse]"),
       * @defaultValue `"Drop your file here, or [browse]"` */
      placeholder: string | ((control: WUPFileControl<any>) => string);
      /** Text under the placeholder: allowed files & max size (see validations.maxSize) by default
       * * function is called on options changes
       * @example
       * hint: "Only photos up to 5 MB",
       * hint: "", // hide it
       * @defaultValue `"Supports: PNG, JPG · Max size: 10 MB"` - based on $options.accept & validations.maxSize (empty if they aren't pointed) */
      hint: string | ((control: WUPFileControl<any>) => string);
    }
    interface Options<T = File | string, VM = ValidityMap> extends WUP.BaseControl.Options<T, VM>, NewOptions {}
    interface JSXProps<C = WUPFileControl> extends WUP.BaseControl.JSXProps<C>, WUP.Base.OnlyNames<NewOptions> {
      /** Allowed files separated by comma: mime-types, mime-groups &/or extensions
       * @example "image/*, .pdf"
       * @defaultValue "" - every file is allowed */
      "w-accept"?: string;
      /** Text in the middle of control when value is empty; part in square brackets is the link
       * @defaultValue "Drop your file here, or [browse]" */
      "w-placeholder"?: string;
      /** Text under the placeholder; empty string hides it
       * @defaultValue "Supports: PNG, JPG · Max size: 10 MB" - based on option accept & validations.maxSize */
      "w-hint"?: string;
      /** Url of default file */
      "w-initValue"?: string;
    }
  }

  interface HTMLElementTagNameMap {
    [tagName]: WUPFileControl; // add element to document.createElement
  }
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      /** Form-control to select a file via browser-dialog, drag & drop or paste with preview & uploading
       *  @see demo {@link https://yegorich555.github.io/web-ui-pack/control/file}
       *  @see {@link WUPFileControl} */
      [tagName]: WUP.Base.ReactHTML<WUPFileControl> & WUP.File.JSXProps; // add element to tsx/jsx intellisense (react)
    }
  }
}

// @ts-ignore - because Preact & React can't work together
declare module "preact/jsx-runtime" {
  namespace JSX {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    interface HTMLAttributes<RefType> {}
    interface IntrinsicElements {
      /** Form-control to select a file via browser-dialog, drag & drop or paste with preview & uploading
       *  @see demo {@link https://yegorich555.github.io/web-ui-pack/control/file}
       *  @see {@link WUPFileControl} */
      [tagName]: HTMLAttributes<WUPFileControl> & WUP.File.JSXProps; // add element to tsx/jsx intellisense (preact)
    }
  }
}

/** Form-control to select a single file via browser-dialog, drag & drop or paste with preview & uploading;
 * $value is File OR url (string): see event `$upload`
 * @see demo {@link https://yegorich555.github.io/web-ui-pack/control/file}
 * @example
  const el = document.createElement("wup-file");
  el.$options.name = "avatar";
  el.$options.accept = ["image/*"];
  el.$options.validations = { maxSize: 5 * 1024 }; // 5 MB
  el.$onUpload = async (e) => (await api.upload(e.detail.file)).url; // $value is url; otherwise $value is File
  el.$initValue = "https://example.com/avatar.png";
  const form = document.body.appendChild(document.createElement("wup-form"));
  form.appendChild(el);
  // or HTML
  <wup-form>
    <wup-file w-name="avatar" w-accept="image/*" w-initvalue="https://example.com/avatar.png"/>
  </wup-form>;
 * @tutorial innerHTML @example
 * <label>
 *    <input type='file'/> // transparent over the whole control: click & drag & drop are native
 *    <strong>{$options.label}</strong>
 *    <span icon aria-hidden></span> // icon, placeholder & hint: when value is empty
 *    <span placeholder aria-hidden>Drop your file here, or <span browse>browse</span></span> // $options.placeholder
 *    <span hint aria-hidden>Supports: PNG, JPG · Max size: 10 MB</span> // $options.hint
 *    <span preview aria-hidden> // when value isn't empty
 *      <img/> OR <video/> OR <span ext>PDF</span> // [ext]: other files & media that browser can't show
 *      <span info><span name>photo.png</span><small>1.2 MB</small></span> // size is unknown for url
 *    </span>
 * </label>
 * <button remove aria-label="Remove"/> // [remove="back"] & aria-label "Restore" if the next click restores previous value
 * <wup-spin/> // while uploading: see event `$upload` */
export default class WUPFileControl<
  ValueType extends File | string = File | string,
  TOptions extends WUP.File.Options = WUP.File.Options,
  EventMap extends WUP.File.EventMap = WUP.File.EventMap
> extends WUPBaseControl<ValueType, TOptions, EventMap> {
  #ctr = this.constructor as typeof WUPFileControl;

  static get $styleRoot(): string {
    return "";
  }

  static get $style(): string {
    return super.$style;
  }

  /** `aria-label` & tooltip of remove-button; @defaultValue `Remove` */
  static $ariaRemove = __wupln("Remove", "aria");
  /** `aria-label` & tooltip of remove-button when the next click restores previous value (see $options.clearActions); @defaultValue `Restore` */
  static $ariaRestore = __wupln("Restore", "aria");

  /** Returns size in readable format according to `localeInfo.locale`: `12 byte`, `340 kB`, `1.2 MB` */
  static $formatSize(bytes: number): string {
    const units = ["byte", "kilobyte", "megabyte", "gigabyte"];
    let i = 0;
    let v = bytes;
    while (v >= 1024 && i < units.length - 1) {
      v /= 1024;
      ++i;
    }
    return new Intl.NumberFormat(localeInfo.locale || undefined, {
      style: "unit",
      unit: units[i],
      unitDisplay: "short",
      maximumFractionDigits: i ? 1 : 0,
    }).format(v);
  }

  /** Returns true if value is empty; `null` is empty also (it comes from form models via API) */
  static override $isEmpty(v: unknown): boolean {
    return v == null || v === "";
  }

  static get mappedAttributes(): Record<string, AttributeMap> {
    const m = super.mappedAttributes;
    m.accept.type = AttributeTypes.parseCustom;
    m.accept.parse = (s) => s.split(",").filter((r) => r.trim()); // the same as native input[accept]
    // text; function is available via JS only
    m.placeholder.type = AttributeTypes.string;
    m.hint.type = AttributeTypes.string;
    return m;
  }

  static $defaults: WUP.File.Options = inheritDefaults(WUPBaseControl.$defaults, {
    validationRules: inheritDefaults(WUPBaseControl.$defaults.validationRules, {
      // value can be url: it isn't checked; array of files: for rule `multiple` only
      // `false` OR empty disables rule
      accept: (v, setV, c) =>
        Array.isArray(setV) &&
        !!setV.length &&
        (v === undefined || (v instanceof File && checkFile(v, parseAccept(setV)) === "accept")) &&
        __wupln(`File format isn't supported. Expected: ${(c as WUPFileControl).getAcceptText(setV)}`, "validation"),
      maxSize: (v, setV, c) =>
        setV > 0 &&
        (v === undefined || (v instanceof File && checkFile(v, null, setV) === "maxSize")) &&
        __wupln(`Max file size is ${(c.constructor as typeof WUPFileControl).$formatSize(setV * 1024)}`, "validation"),
      multiple: (v, setV) =>
        !setV &&
        (v === undefined || (Array.isArray(v) && v.length > 1)) &&
        __wupln("Only one file is allowed", "validation"),
    }),
    accept: [],
    placeholder: "Drop your file here or [browse]",
    hint: (c) => {
      const { maxSize } = (c.validations ?? {}) as Partial<WUP.File.ValidityMap>;
      const acc = c.getAcceptText();
      const arr: string[] = [];
      acc && arr.push(`Supports: ${acc}`);
      typeof maxSize === "number" &&
        maxSize > 0 &&
        arr.push(`Max size: ${(c.constructor as typeof WUPFileControl).$formatSize(maxSize * 1024)}`);
      return arr.join(" · ");
    },
  });

  /** Reference to the icon shown when value is empty */
  $refIcon = document.createElement("span");
  /** Reference to the placeholder shown when value is empty (see $options.placeholder) */
  $refPlaceholder = document.createElement("span");
  /** Reference to the hint shown when value is empty (see $options.hint) */
  $refHint = document.createElement("span");
  /** Reference to the preview shown when value isn't empty: image, video OR extension + name & size */
  $refPreview = document.createElement("span");
  /** Reference to remove-button: it's rendered when value isn't empty */
  $refBtnRemove?: HTMLButtonElement;
  /** Reference to spinner shown while uploading (see event `$upload`) */
  $refSpin?: WUPSpinElement;

  /** Returns true while the selected file is uploading (see event `$upload`) */
  get $isPending(): boolean {
    return !!this._pending;
  }

  /** Fires when user selects a file that fits $options.accept & validations (maxSize etc.): return promise with url to upload the file
   * ($value is url then; otherwise $value is File); see details in {@link WUP.File.EventMap.$upload}
   * @example
   * el.$onUpload = async (e) => (await api.upload(e.detail.file)).url; */
  $onUpload?: (e: WUP.File.EventMap["$upload"]) => void | string | Promise<string>;

  /** Returns url of default file */
  override parse(text: string): ValueType | undefined {
    return (text || undefined) as ValueType;
  }

  /** File isn't saved: only url (see event `$upload`) */
  override valueToStorage(v: ValueType | null): string | null {
    return v instanceof File ? null : super.valueToStorage(v);
  }

  protected override renderControl(): void {
    const i = this.$refInput;
    i.type = "file";
    i.id = this.#ctr.$uniqueId;
    i.title = ""; // otherwise browser shows tooltip `No file chosen` over the whole control
    const lbl = this.$refLabel;
    lbl.setAttribute("for", i.id);
    lbl.appendChild(i);
    lbl.appendChild(this.$refTitle);

    // decorative: input is described by placeholder & hint via aria-describedby; appended in renderPreview
    this.emptyItems.forEach((el, k) => {
      el.setAttribute(["icon", "placeholder", "hint"][k], "");
      el.setAttribute("aria-hidden", true);
      k && (el.id = this.#ctr.$uniqueId);
    });
    const p = this.$refPreview;
    p.setAttribute("preview", "");
    p.setAttribute("aria-hidden", true);
    this.appendChild(lbl);
  }

  protected override gotReady(): void {
    super.gotReady();
    const i = this.$refInput;
    // input covers the whole control (see css): so click & drag & drop are native
    i.onchange = () => {
      const files = Array.from(i.files ?? []);
      i.value = ""; // otherwise selecting the same file again doesn't fire `change`
      !this.$isReadOnly && this.gotFiles(files); // readonly: file is dropped (native drop ignores it)
    };
    // WARN: readonly isn't supported by input[type=file]: so the dialog isn't opened by click, Enter & Space;
    // handler returns nothing: returned `false` cancels event
    i.onclick = (e) => {
      this.$isReadOnly && e.preventDefault();
    };
    // highlight while user drags a file over control: input has no children, so dragleave isn't fired on moving over them
    i.ondragenter = () => this.setAttr("dragover", !this.$isReadOnly, true);
    i.ondragleave = () => this.removeAttribute("dragover");
    i.ondrop = i.ondragleave;
  }

  protected override gotFocus(ev: FocusEvent): Array<() => void> {
    const r = super.gotFocus(ev);
    r.push(
      // paste a file from clipboard (ex. screenshot); text is ignored
      this.appendEvent(
        this,
        "paste",
        (e) => {
          const files = Array.from(e.clipboardData?.files ?? []);
          if (files.length && !this.$isDisabled && !this.$isReadOnly) {
            e.preventDefault();
            this.gotFiles(files);
          }
        },
        { passive: false }
      )
    );
    return r;
  }

  /** Called when user selects files via browser-dialog, drag & drop or paste: checks them by validation rules
   *  accept, maxSize & multiple & fires event `$upload` (see goUpload); not allowed file is declined with message of the rule */
  protected gotFiles(files: File[]): void {
    const f = files[0];
    if (!f) {
      return; // dialog is closed without selecting (some browsers fire `change` instead of `cancel`)
    }
    const v = (files.length > 1 ? files : f) as unknown as ValueType;
    const rules = this.validationsRules;
    for (let k = 0; k < rules.length; ++k) {
      const r = rules[k];
      const err =
        (r.name === "accept" || r.name === "maxSize" || r.name === "multiple") && r(v, ValidateFromCases.onChange);
      if (err) {
        this.goDecline(err);
        return;
      }
    }
    this.goUpload(f);
  }

  /** Returns validations enabled by user & defaults + rules accept & multiple enabled according to options
   *  (rule pointed by user isn't replaced: point `false` to disable it) */
  protected override get validations(): WUP.BaseControl.Options["validations"] | undefined {
    const r = { ...super.validations } as Partial<Record<keyof WUP.File.ValidityMap, unknown>>;
    this._accept && (r.accept ??= this._opts.accept);
    r.multiple ??= false;
    return r as WUP.BaseControl.Options["validations"];
  }

  /** File selected by user that is uploading (see event `$upload`) */
  protected _pending?: File;
  /** The last uploaded file & its url: so preview shows the file itself (name, size) instead of loading it by url */
  protected _uploaded?: { url: string; file: File };
  /** Called when user selects allowed file: fires event `$upload` & applies url returned by `$onUpload` OR `e.detail.waitFor`
   * to $value (File if nothing is returned); the result is ignored if uploading is cancelled (see event `$upload`) */
  protected async goUpload(f: File): Promise<void> {
    let r: WUP.File.UploadDetails["waitFor"];
    const orig = this.$onUpload;
    if (orig) {
      // hook on callback: otherwise returned promise isn't available (the same as form.$onSubmit)
      this.$onUpload = (ev) => {
        r = orig.call(this, ev) as typeof r; // void => undefined
        this.$onUpload = orig; // rollback to prev
      };
    }
    const ev = this.fireEvent("$upload", {
      cancelable: true,
      bubbles: true,
      detail: { file: f },
    }) as WUP.File.EventMap["$upload"];
    this.$onUpload = orig; // again here because event propagation can be stopped
    if (ev.defaultPrevented) {
      return;
    }
    const w = ev.detail.waitFor ?? r;
    if (w == null) {
      this.setValue(f as ValueType, SetValueReasons.userInput);
      return;
    }

    this._pending = f;
    this.changePending(true);
    this.renderPreview(f);
    let url: string;
    try {
      url = await w;
    } catch (err) {
      if (this._pending === f) {
        this.stopUpload();
        this.goDecline(__wupln("Upload failed", "validation"), err);
      }
      return;
    }
    if (this._pending === f) {
      this._pending = undefined;
      this.changePending(false);
      this._uploaded = { url, file: f };
      this.setValue(url as ValueType, SetValueReasons.userInput); // preview isn't re-rendered: it's the same file
    }
  }

  /** Cancels uploading (see event `$upload`): its result is ignored & preview is rolled back to $value */
  protected stopUpload(): void {
    this._pending = undefined;
    this.changePending(false);
    this.renderPreview(this.$value);
  }

  /** Called when need to show/hide spinner over the control while uploading (see event `$upload`) */
  protected changePending(v: boolean): void {
    if (v === !!this.$refSpin) {
      return;
    }
    this.setAttr.call(this.$refInput, "aria-busy", v);
    if (v) {
      WUPSpinElement.$use();
      const spin = document.createElement("wup-spin");
      spin.$options.fit = true;
      spin.$options.overflowFade = true;
      spin.$options.overflowTarget = this;
      this.$refSpin = this.appendChild(spin);
    } else {
      this.$refSpin!.remove();
      this.$refSpin = undefined;
    }
  }

  /** Called when the file selected by user is declined (see gotFiles) OR uploading is failed (see event `$upload`):
   *  shows error message till the next validation (ex. on focus out)
   * @param msg message of validation rule OR `Upload failed`
   * @param err reason of failed uploading: it's logged to console */
  protected goDecline(msg: string, err?: unknown): void {
    err !== undefined && this.throwError(err, undefined, true); // console only: developer can see the reason
    this.goShowError(msg, this.$refInput);
  }

  /** Returns text of allowed files: extensions in upper case `PNG, JPG, JPEG` (mime-type is replaced by its known extensions),
   *  mime-groups as is `image/*`; empty string if every file is allowed
   * @param accept rules; $options.accept by default */
  protected getAcceptText(accept: SelectFilesAccept[] = this._opts.accept): string {
    const arr: string[] = [];
    let list: string[] = [];
    try {
      list = parseAccept(accept)?.list ?? [];
    } catch {
      // invalid rules are reported on options changes
    }
    list.forEach((r) => {
      if (r.startsWith(".")) {
        arr.push(r.substring(1).toUpperCase());
      } else if (r.endsWith("/*")) {
        arr.push(r);
      } else {
        const n = arr.length;
        mimeByExt.forEach((m, ext) => m === r && arr.push(ext.toUpperCase()));
        n === arr.length && arr.push(r.split("/")[1].toUpperCase()); // unknown mime-type
      }
    });
    return arr.filter((s, k) => arr.indexOf(s) === k).join(", ");
  }

  /** Called on options changes: renders $options.placeholder (part in square brackets => `<span browse>`) & $options.hint as text */
  protected renderHint(): void {
    const { placeholder, hint } = this._opts;
    const txt = typeof placeholder === "function" ? placeholder(this) : placeholder;
    // odd items are parts inside brackets
    this.$refPlaceholder.replaceChildren(
      ...(txt ?? "").split(/\[([^\]]*)\]/).map((t, k) => {
        if (!(k % 2)) {
          return t;
        }
        const b = document.createElement("span");
        b.setAttribute("browse", "");
        b.textContent = t;
        return b;
      })
    );
    this.$refHint.textContent = (typeof hint === "function" ? hint(this) : hint) ?? "";
  }

  /** Returns elements shown when value is empty: icon, placeholder & hint */
  protected get emptyItems(): HTMLElement[] {
    return [this.$refIcon, this.$refPlaceholder, this.$refHint];
  }

  /** Source of the rendered preview: File (selected by user or uploaded one) OR url; `false` - nothing is rendered yet */
  protected _shown: File | string | null | undefined | false = false;
  /** Object url of the rendered File: it's revoked on changes */
  protected _objUrl?: string;
  /** Called on value changes & while uploading: renders icon, placeholder & hint for empty value OR preview of the file (url is shown as file);
   *  images & videos are shown as is (browser can't show some formats: then it's shown as file), other files as extension */
  protected renderPreview(v: File | string | undefined | null): void {
    const up = this._uploaded;
    const src = up && v === up.url ? up.file : v; // uploaded file is shown without loading by url
    if (src === this._shown) {
      return;
    }
    this._shown = src;
    this._objUrl && URL.revokeObjectURL(this._objUrl);
    this._objUrl = undefined;

    const lbl = this.$refLabel;
    const p = this.$refPreview;
    const i = this.$refInput;
    const prev = p.querySelector("[info]");
    prev && toggleDescribedBy(i, prev.id, false);
    if (this.#ctr.$isEmpty(src)) {
      p.remove();
      p.replaceChildren();
      this.emptyItems.forEach((el) => {
        lbl.appendChild(el);
        el.id && toggleDescribedBy(i, el.id, true);
      });
      this.$refBtnRemove?.remove();
      this.$refBtnRemove = undefined;
      return;
    }
    this.emptyItems.forEach((el) => {
      el.remove();
      el.id && toggleDescribedBy(i, el.id, false);
    });

    let name: string;
    let type: string;
    let url: string;
    let size = "";
    if (src instanceof File) {
      name = src.name;
      type = src.type || mimeOf(name);
      size = this.#ctr.$formatSize(src.size);
      url = URL.createObjectURL(src);
      this._objUrl = url;
    } else {
      url = src!;
      const data = /^data:([^;,]+)/.exec(url);
      name = data ? "" : decodeURIComponent(url.split(/[?#]/)[0].split("/").pop() ?? "");
      type = data?.[1] ?? mimeOf(name);
    }

    const ext = document.createElement("span");
    ext.setAttribute("ext", "");
    ext.textContent = name.includes(".")
      ? name.split(".").pop()!.toUpperCase()
      : (type.split("/")[1] ?? "").toUpperCase();
    let media: HTMLElement = ext;
    if (type.startsWith("image/") || type.startsWith("video/")) {
      const isImg = type.startsWith("image/");
      const el = document.createElement(isImg ? "img" : "video");
      // video: the first frame (Safari doesn't render it without time)
      el.src = isImg ? url : `${url}#t=0.1`;
      if (el instanceof HTMLVideoElement) {
        el.muted = true;
        el.preload = "metadata";
      } else {
        el.alt = ""; // decorative: name is shown & announced
      }
      el.onerror = () => el.replaceWith(ext); // format isn't supported by browser (ex. tiff, heic)
      media = el;
    }

    const info = document.createElement("span");
    info.setAttribute("info", "");
    info.id = this.#ctr.$uniqueId;
    const n = info.appendChild(document.createElement("span"));
    n.setAttribute("name", "");
    n.textContent = name;
    size && (info.appendChild(document.createElement("small")).textContent = size);
    p.replaceChildren(media, info);
    toggleDescribedBy(i, info.id, true);
    lbl.appendChild(p);

    if (!this.$refBtnRemove) {
      const b = document.createElement("button");
      b.setAttribute(this.#ctr.classNameBtnIcon, "");
      b.setAttribute("remove", "");
      b.setAttribute("tabindex", -1); // the same as clear-button of TextControl: Esc clears value
      b.setAttribute("type", "button");
      useTooltipOnce("w-tooltip");
      b.setAttribute("w-tooltip", ""); // empty: tooltip shows aria-label
      b.onclick = (e) => {
        e.preventDefault(); // prevent from submit
        this.clearValue();
      };
      lbl.after(b);
      this.$refBtnRemove = b;
      this.setClearState(); // updates aria-label
    }
  }

  protected override setClearState(): ValueType | undefined {
    const next = super.setClearState();
    const b = this.$refBtnRemove;
    const v = this.#ctr.$isEmpty(next) ? "" : "back";
    // it's called on every change: skip the same value
    if (b && (b.getAttribute("remove") !== v || !b.hasAttribute("aria-label"))) {
      b.setAttribute("remove", v);
      b.setAttribute("aria-label", v ? this.#ctr.$ariaRestore : this.#ctr.$ariaRemove);
    }
    return next;
  }

  protected override setValue(v: ValueType | undefined, reason: SetValueReasons): boolean | null {
    this._pending && this.stopUpload(); // value set via API, clearing OR another file cancels uploading
    const r = super.setValue(v, reason);
    this.$isReady && this.renderPreview(v);
    return r;
  }

  /** Parsed $options.accept */
  protected _accept: IAccept | null = null;
  protected override gotChanges(propsChanged: Array<keyof WUP.File.Options | any> | null): void {
    super.gotChanges(propsChanged as any);
    if (!propsChanged || propsChanged.includes("accept")) {
      try {
        this._accept = parseAccept(this._opts.accept);
      } catch (err) {
        this._accept = null;
        this.throwError(err);
      }
      const a = this._accept?.list.join(",");
      this.setAttr.call(this.$refInput, "accept", a); // it filters the dialog only: user is able to pick `All files`
    }
    this.renderHint();
    this.renderPreview(this._pending ?? this.$value);
  }

  protected override gotRemoved(): void {
    super.gotRemoved();
    this._pending && this.stopUpload();
    this.removeAttribute("dragover");
    this._objUrl && URL.revokeObjectURL(this._objUrl);
    this._objUrl = undefined;
    this._shown = false; // re-rendered on re-connect: object url is revoked
  }

  override setupInputReadonly(): void {
    super.setupInputReadonly();
    this.setAttr.call(this.$refInput, "aria-readonly", this.$isReadOnly);
  }
}

customElements.define(tagName, WUPFileControl);
