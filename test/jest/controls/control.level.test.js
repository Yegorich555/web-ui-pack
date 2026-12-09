import { WUPLevelControl, WUPNumberControl, WUPPopupElement } from "web-ui-pack";
import { SetValueReasons } from "web-ui-pack/controls/baseControl";
import { initTestBaseControl, testBaseControl } from "./baseControlTest";
import * as h from "../../testHelper";

/** @type WUPLevelControl */
let el;
initTestBaseControl({ type: WUPLevelControl, htmlTag: "wup-level", onInit: (e) => (el = e) });

/** Setup layout of the track 100x100 at (0, 0): so pointer at x (or y for vertical bar) is value for bar 0..100 */
function setupTrack() {
  h.setupLayout(el.$refTrack, { x: 0, y: 0, w: 100, h: 100 });
}

/** Simulate pointer event: jsdom has no PointerEvent - so pointer-properties must be defined manually;
 * pointerdown goes to the track, other events go to the label (it captures pointer);
 * returns true if event is prevented */
function userPointer(type, x, opts = {}) {
  const { y = 0, button = 0, ...other } = opts;
  const ev = new MouseEvent(type, { clientX: x, clientY: y, button, cancelable: true, bubbles: true });
  const p = { pointerId: 1, pointerType: "mouse", ...other };
  Object.keys(p).forEach((k) => Object.defineProperty(ev, k, { get: () => p[k] }));
  (type === "pointerdown" ? el.$refTrack : el.$refLabel).dispatchEvent(ev);
  return ev.defaultPrevented;
}

/** Simulates click on label; returns true if event is prevented: so label doesn't focus the first input */
function userClickLabel() {
  const ev = new MouseEvent("click", { bubbles: true, cancelable: true });
  el.$refLabel.dispatchEvent(ev);
  return ev.defaultPrevented;
}

/** Simulate click by pointer without moving */
function userPointerClick(x, opts) {
  userPointer("pointerdown", x, opts);
  userPointer("pointerup", x, opts);
}

/** Simulates pressing key on focused element; returns true if event is handled (default prevented) */
function pressKey(key, opts) {
  const ev = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...opts });
  document.activeElement.dispatchEvent(ev);
  return ev.defaultPrevented;
}

/** Simulates mouse wheel over the bar; returns true if event is handled (default prevented) */
function userWheel(deltaY, opts) {
  const ev = new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true, ...opts });
  el.$refTrack.dispatchEvent(ev);
  return ev.defaultPrevented;
}

/** Returns positions of thumbs */
function getThumbs() {
  return el.$refThumbs.map((th) => th.style.insetInlineStart);
}

/** Returns filled part of the bar in format `start..end` */
function getFill() {
  const s = el.$refFill.style;
  return `${s.insetInlineStart}..${parseFloat(s.insetInlineStart) + parseFloat(s.inlineSize)}%`;
}

/** Returns value of every input OR its attribute */
function getInputs(attr) {
  return el.$refInputs.map((i) => (attr ? i.getAttribute(attr) : i.value));
}

/** Returns value of browser url parameter (option storage "url") */
function getUrlParam(key) {
  return new URLSearchParams(window.location.search).get(key);
}

describe("control.level", () => {
  testBaseControl({
    noInputSelection: true,
    initValues: [
      { attrValue: "20", value: 20 },
      { attrValue: "35.5", value: 35.5 },
      { attrValue: "70", value: 70 },
    ],
    validations: {
      min: { set: 20, failValue: 19, trueValue: 20 },
      max: { set: 80, failValue: 81, trueValue: 80 },
    },
    attrs: {
      "w-type": { value: "meter" },
      "w-from": { value: 10 },
      "w-to": { value: 50 },
      "w-min": { value: 15 },
      "w-max": { value: 45 },
      "w-step": { value: 5 },
      "w-debouncems": { value: 5 },
      "w-isvertical": { value: true, equalValue: "" },
      "w-postfix": { value: "%" },
      "w-rendervalue": { skip: true }, // tested manually
      "w-bubble": { value: "edit" },
      "w-thumbs": { value: 2 },
    },
    // Escape is handled only from inputs: number control in popup handles it itself
    clear: (c) => c.$refInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
  });

  test("rendering", () => {
    expect(el.outerHTML).toMatchInlineSnapshot(
      `"<wup-level><label for="txt1"><strong></strong><span value="" aria-hidden="true"></span><span track="" style="--p1: 0%;"><input id="txt1" type="range" autocomplete="off" min="0" max="100" step="1"><span fill="" style="inset-inline-start: 0%; inline-size: 0%;"></span><span thumb="" active="" style="inset-inline-start: 0%;"></span></span></label></wup-level>"`
    );

    el.$options.label = "Volume";
    el.$value = 30;
    jest.advanceTimersByTime(1);
    expect(el.$refLabel.outerHTML).toMatchInlineSnapshot(
      `"<label for="txt1"><strong>Volume</strong><span value="" aria-hidden="true">30</span><span track="" style="--p1: 30%;"><input id="txt1" type="range" autocomplete="off" min="0" max="100" step="1" aria-valuenow="30" aria-valuetext="30"><span fill="" style="inset-inline-start: 0%; inline-size: 30%;"></span><span thumb="" active="" style="inset-inline-start: 30%;"></span></span></label>"`
    );
  });

  test("$value: thumb, filled part, text & input follow it", () => {
    el.$value = 30;
    expect(getThumbs()).toStrictEqual(["30%"]);
    expect(el.$refTrack.style.getPropertyValue("--p1")).toBe("30%");
    expect(getFill()).toBe("0%..30%");
    expect(el.$refValue.textContent).toBe("30");
    expect(getInputs()).toStrictEqual(["30"]);
    expect(getInputs("aria-valuenow")).toStrictEqual(["30"]);
    expect(getInputs("aria-valuetext")).toStrictEqual(["30"]);

    // value set via API isn't rounded & restricted: browser fits value of input itself
    el.$value = 150.25;
    expect(getThumbs()).toStrictEqual(["150.25%"]);
    expect(el.$refValue.textContent).toBe("150.25");
    expect(getInputs()).toStrictEqual(["100"]);
    expect(getInputs("aria-valuenow")).toStrictEqual(["150.25"]); // otherwise screen-readers get value fitted by browser

    // empty value
    el.$value = undefined;
    expect(getThumbs()).toStrictEqual(["0%"]);
    expect(getFill()).toBe("0%..0%");
    expect(el.$refValue.textContent).toBe("");
    expect(getInputs("aria-valuenow")).toStrictEqual([null]);
    expect(getInputs("aria-valuetext")).toStrictEqual([null]);
    // null comes from form models via API
    el.$value = 40;
    el.$value = null;
    expect(el.$isEmpty).toBe(true);
    expect(getThumbs()).toStrictEqual(["0%"]);
    expect(el.$refValue.textContent).toBe("");

    // options from === to
    el.$options.from = 50;
    el.$options.to = 50;
    jest.advanceTimersByTime(1);
    el.$value = 50;
    expect(getThumbs()).toStrictEqual(["0%"]); // not NaN
  });

  test("$isEqual, $isEmpty & $ariaThumb", () => {
    expect(WUPLevelControl.$isEqual(5, 5, el)).toBe(true);
    expect(WUPLevelControl.$isEqual(5, 6, el)).toBe(false);
    expect(WUPLevelControl.$isEqual([1, 2], [1, 2], el)).toBe(true);
    expect(WUPLevelControl.$isEqual([1, 2], [2, 1], el)).toBe(false); // order matters
    expect(WUPLevelControl.$isEqual([1, 2], [1, 2, 3], el)).toBe(false);
    expect(WUPLevelControl.$isEqual([1], 1, el)).toBe(false);
    expect(WUPLevelControl.$isEqual(undefined, undefined, el)).toBe(true);

    expect(WUPLevelControl.$isEmpty(undefined)).toBe(true);
    expect(WUPLevelControl.$isEmpty(null)).toBe(true);
    expect(WUPLevelControl.$isEmpty([])).toBe(true);
    expect(WUPLevelControl.$isEmpty(0)).toBe(false);
    expect(WUPLevelControl.$isEmpty([0])).toBe(false);

    expect(WUPLevelControl.$ariaThumb(0, 2)).toBe("from");
    expect(WUPLevelControl.$ariaThumb(1, 2)).toBe("to");
    expect(WUPLevelControl.$ariaThumb(0, 3)).toBe("1 of 3");
    expect(WUPLevelControl.$ariaThumb(2, 3)).toBe("3 of 3");
  });

  test("attr [initvalue] & storage", async () => {
    el.setAttribute("w-initvalue", "20, 80");
    await h.wait(1);
    expect(el.$initValue).toBe(20); // option thumbs is 1: the first value
    expect(el.parse("")).toBe(undefined);
    expect(el.parse("abc")).toBe(undefined);
    expect(el.parse("abc, 20")).toBe(20); // not numbers are skipped
    expect(el.valueToStorage(20)).toBe("20");
    expect(el.valueFromStorage("20")).toBe(20);

    el.$options.thumbs = 2;
    await h.wait(1);
    expect(el.$initValue).toStrictEqual([20, 100]); // converted: missing value is spread to option `to`
    expect(el.getAttribute("w-initvalue")).toBe("20, 80");
    el.setAttribute("w-initvalue", "30, 80");
    await h.wait(1);
    expect(el.$initValue).toStrictEqual([30, 80]);
    el.setAttribute("w-initvalue", "20, 80");
    await h.wait(1);
    expect(el.$initValue).toStrictEqual([20, 80]);
    expect(el.$value).toStrictEqual([20, 80]);
    expect(el.valueToStorage([20, 80])).toBe("20_80");
    expect(el.valueFromStorage("20_80")).toStrictEqual([20, 80]);
    expect(el.toArray(undefined)).toStrictEqual([]);
    expect(el.toValue([])).toBe(undefined);

    // storage: values are joined by '_'
    el.$options.storage = "url";
    el.$options.storageKey = "lvl";
    el.$value = [30, 70];
    await h.wait(1);
    expect(getUrlParam("lvl")).toBe("30_70");
    const el2 = document.body.appendChild(document.createElement("wup-level"));
    el2.$options.thumbs = 2;
    el2.$options.storage = "url";
    el2.$options.storageKey = "lvl";
    await h.wait(1);
    expect(el2.$value).toStrictEqual([30, 70]);
    expect(el2.$refValue.textContent).toBe("30 – 70");
    el.$value = undefined;
    await h.wait(1);
    expect(getUrlParam("lvl")).toBe(null);
    expect(el2.$value).toBe(undefined); // synced
  });

  test("keyboard", async () => {
    const onChange = jest.fn();
    el.$onChange = onChange;
    el.$refInput.focus();
    await h.wait(1);

    // empty value & key doesn't change position (ArrowDown at `from`): the current position is selected
    expect(pressKey("ArrowDown")).toBe(true);
    expect(el.$value).toBe(0);
    expect(pressKey("ArrowUp")).toBe(true);
    expect(el.$value).toBe(1);
    expect(pressKey("ArrowRight")).toBe(true);
    expect(el.$value).toBe(2);
    expect(pressKey("ArrowLeft")).toBe(true);
    expect(el.$value).toBe(1);
    jest.advanceTimersByTime(1);
    expect(onChange).toBeCalledTimes(4);
    expect(onChange.mock.lastCall[0].detail).toStrictEqual({ reason: SetValueReasons.userInput });

    // modifiers: Shift => 10x, Ctrl => 100x; value is limited by options from, to
    expect(pressKey("ArrowUp", { shiftKey: true })).toBe(true);
    expect(el.$value).toBe(11);
    expect(pressKey("ArrowDown", { shiftKey: true, ctrlKey: true })).toBe(true); // Shift has priority
    expect(el.$value).toBe(1);
    expect(pressKey("ArrowUp", { ctrlKey: true })).toBe(true);
    expect(el.$value).toBe(100);
    expect(pressKey("ArrowUp")).toBe(true); // prevented anyway: otherwise browser changes value itself
    expect(el.$value).toBe(100);
    expect(pressKey("ArrowLeft", { ctrlKey: true })).toBe(true);
    expect(el.$value).toBe(0);

    // Alt: browser shortcuts (Alt+ArrowLeft navigates back)
    expect(pressKey("ArrowRight", { altKey: true })).toBe(false);
    expect(el.$value).toBe(0);
    // event is prevented by another handler
    el.$refInput.addEventListener("keydown", (e) => e.preventDefault(), { once: true });
    expect(pressKey("ArrowRight")).toBe(true);
    expect(el.$value).toBe(0);
    // other keys
    expect(pressKey("a")).toBe(false);
    expect(pressKey("PageUp")).toBe(false); // without marks it's handled by browser
    jest.advanceTimersByTime(1);
    expect(el.$value).toBe(0);

    // rtl: ArrowLeft/ArrowRight follow visual direction of horizontal bar (the same as browser)
    h.setupCssCompute(el.$refTrack, { direction: "rtl" });
    expect(pressKey("ArrowLeft")).toBe(true);
    expect(el.$value).toBe(1);
    expect(pressKey("ArrowRight")).toBe(true);
    expect(el.$value).toBe(0);
    expect(pressKey("ArrowUp")).toBe(true);
    expect(el.$value).toBe(1);

    // Escape clears value
    expect(pressKey("Escape")).toBe(false);
    jest.advanceTimersByTime(1);
    expect(el.$value).toBe(undefined);

    // Home, End, PageUp & PageDown are handled by browser: empty value is selected even if browser doesn't change input
    expect(pressKey("End")).toBe(false);
    el.$refInput.value = "100"; // browser changes value itself
    el.$refInput.dispatchEvent(new Event("input", { bubbles: true }));
    expect(el.$value).toBe(100);
    jest.advanceTimersByTime(1);
    expect(el.$value).toBe(100);
    el.$value = undefined;
    expect(pressKey("Home")).toBe(false); // Home at `from`: input isn't changed => event `input` isn't fired
    expect(el.$value).toBe(undefined);
    jest.advanceTimersByTime(1);
    expect(el.$value).toBe(0);
  });

  test("mouse wheel", async () => {
    el.$value = 50;
    expect(userWheel(-100)).toBe(false); // control isn't focused
    expect(el.$value).toBe(50);

    el.$refInput.focus();
    await h.wait(1);
    expect(userWheel(-100)).toBe(true); // otherwise page is scrolled
    expect(el.$value).toBe(51);
    expect(userWheel(100)).toBe(true);
    expect(el.$value).toBe(50);
    // modifiers: Shift => 10x, Ctrl => 100x
    expect(userWheel(-100, { shiftKey: true })).toBe(true); // macOS doesn't convert it into horizontal scroll
    expect(el.$value).toBe(60);
    expect(userWheel(0, { shiftKey: true, deltaX: 100 })).toBe(true); // browser converts Shift+wheel into horizontal scroll
    expect(el.$value).toBe(50);
    expect(userWheel(-100, { ctrlKey: true })).toBe(true);
    expect(el.$value).toBe(100);

    // horizontal scroll (touchpad) & Alt are skipped
    expect(userWheel(0, { deltaX: -100 })).toBe(false);
    expect(userWheel(100, { altKey: true })).toBe(false);
    expect(el.$value).toBe(100);

    el.$options.readOnly = true;
    jest.advanceTimersByTime(1);
    expect(userWheel(100)).toBe(false);
    expect(el.$value).toBe(100);
    el.$options.readOnly = false;
    el.$options.disabled = true;
    jest.advanceTimersByTime(1);
    expect(userWheel(100)).toBe(false);
    expect(el.$value).toBe(100);

    el.$options.disabled = false;
    jest.advanceTimersByTime(1);
    el.$refInput.blur();
    await h.wait();
    expect(userWheel(100)).toBe(false); // focus is lost
    expect(el.$value).toBe(100);
  });

  test("pointer: mouse", async () => {
    setupTrack();
    const onChange = jest.fn();
    el.$onChange = onChange;
    const onNativeChange = jest.fn();
    el.addEventListener("change", onNativeChange);
    const onCapture = jest.spyOn(el.$refLabel, "setPointerCapture");

    userPointer("pointerdown", 30);
    expect(el.hasAttribute("dragging")).toBe(true);
    expect(onCapture).toBeCalledWith(1);
    expect(document.activeElement).toBe(el.$refInput);
    expect(el.$value).toBe(30); // mouse changes value at once
    userPointer("pointermove", 50);
    expect(el.$value).toBe(50);
    userPointer("pointermove", 150); // outside of the bar: browser fits value to options from, to
    expect(el.$value).toBe(100);
    // other pointers are ignored during the dragging (multi-touch)
    userPointer("pointermove", 40, { pointerId: 2 });
    userPointer("pointerup", 40, { pointerId: 2 });
    expect(el.$value).toBe(100);
    expect(el.hasAttribute("dragging")).toBe(true);
    userPointer("pointerdown", 40, { pointerId: 2 });
    expect(el.$value).toBe(100);

    userPointer("pointerup", 45);
    expect(el.$value).toBe(45);
    expect(el.hasAttribute("dragging")).toBe(false);
    expect(onNativeChange).toBeCalledTimes(1); // like native: on release only
    jest.advanceTimersByTime(1);
    expect(onChange).toBeCalledTimes(4);
    expect(onChange.mock.lastCall[0].detail).toStrictEqual({ reason: SetValueReasons.userInput });
    userPointer("pointermove", 60); // handlers are removed on release
    expect(el.$value).toBe(45);

    // click
    userPointerClick(70);
    expect(el.$value).toBe(70);
    expect(onNativeChange).toBeCalledTimes(2);
    userPointerClick(70); // the same position
    expect(onNativeChange).toBeCalledTimes(2);
    // only the main button is handled
    userPointerClick(20, { button: 2 });
    expect(el.$value).toBe(70);

    // pointercancel: value is kept
    userPointer("pointerdown", 20);
    userPointer("pointermove", 25);
    userPointer("pointercancel", 30);
    expect(el.$value).toBe(25);
    expect(el.hasAttribute("dragging")).toBe(false);
    expect(onNativeChange).toBeCalledTimes(3);

    // empty value: pointed current position is selected (input isn't changed so event `input` is simulated)
    el.$value = undefined;
    userPointerClick(0);
    expect(el.$value).toBe(0);

    // rtl: from right to left
    h.setupCssCompute(el.$refTrack, { direction: "rtl" });
    userPointerClick(30);
    expect(el.$value).toBe(70);

    // label click isn't prevented for the single input: it's prevented for option thumbs > 1 & while user types value in popup
    expect(userClickLabel()).toBe(false);

    // ignored for readonly, disabled & indicators
    el.$options.readOnly = true;
    jest.advanceTimersByTime(1);
    // otherwise browser doesn't fire mousedown & label isn't activated: readonly control isn't focused by click
    expect(userPointer("pointerdown", 20)).toBe(false);
    expect(userPointer("pointerup", 20)).toBe(false);
    expect(userClickLabel()).toBe(false);
    expect(el.$value).toBe(70);
    expect(onCapture).toBeCalledTimes(6);
    el.$options.readOnly = false;
    el.$options.disabled = true;
    jest.advanceTimersByTime(1);
    userPointerClick(20);
    expect(el.$value).toBe(70);
    el.$options.disabled = false;
    el.$options.type = "progressbar";
    jest.advanceTimersByTime(1);
    userPointerClick(20);
    expect(el.$value).toBe(70);
    expect(onCapture).toBeCalledTimes(6);
  });

  test("pointer: touch", () => {
    setupTrack();
    el.$value = 50;
    const touch = { pointerType: "touch" };

    // page scrolling via control doesn't change value
    userPointer("pointerdown", 30, touch);
    expect(el.$value).toBe(50);
    expect(document.activeElement).toBe(document.body);
    userPointer("pointermove", 31, { ...touch, y: 20 });
    expect(el.$value).toBe(50);
    userPointer("pointercancel", 31, { ...touch, y: 40 }); // browser starts scrolling
    expect(el.$value).toBe(50);
    expect(el.hasAttribute("dragging")).toBe(false);

    // tap
    userPointerClick(30, touch);
    expect(el.$value).toBe(30);
    expect(document.activeElement).toBe(el.$refInput);

    // move along the bar
    userPointer("pointerdown", 40, touch);
    expect(el.$value).toBe(30);
    userPointer("pointermove", 44, { ...touch, y: 1 });
    expect(el.$value).toBe(44);
    userPointer("pointermove", 60, touch);
    expect(el.$value).toBe(60);
    userPointer("pointerup", 60, touch);
    expect(el.$value).toBe(60);
  });

  test("readonly & disabled", async () => {
    el.$options.thumbs = 2;
    el.$value = [20, 80];
    el.$options.readOnly = true;
    jest.advanceTimersByTime(1);
    expect(getInputs("aria-readonly")).toStrictEqual(["true", "true"]);
    // browser changes input via keyboard (readonly isn't supported by input[type=range]) & control rollbacks it
    el.$refInputs[1].value = "90";
    el.$refInputs[1].dispatchEvent(new Event("input", { bubbles: true }));
    expect(el.$value).toStrictEqual([20, 80]);
    expect(getInputs()).toStrictEqual(["20", "80"]);
    // keyboard is ignored
    el.$refInputs[1].focus();
    await h.wait(1);
    expect(pressKey("ArrowUp")).toBe(false);
    expect(el.$value).toStrictEqual([20, 80]);

    el.$options.readOnly = false;
    el.$options.disabled = true;
    jest.advanceTimersByTime(1);
    expect(getInputs("aria-readonly")).toStrictEqual([null, null]);
    expect(el.$refInputs.map((i) => i.disabled)).toStrictEqual([true, true]);
    el.$options.disabled = false;
    jest.advanceTimersByTime(1);
    expect(el.$refInputs.map((i) => i.disabled)).toStrictEqual([false, false]);
  });

  test("declined input & rollback", async () => {
    el.$options.min = 20;
    el.$options.max = 80;
    el.$value = 20;
    jest.advanceTimersByTime(1);
    el.$refInput.focus();
    await h.wait(1);

    // keyboard: value is shown for a while & rolled back to the nearest allowed one
    expect(pressKey("ArrowDown")).toBe(true);
    expect(el.$value).toBe(20);
    expect(el.$refValue.textContent).toBe("19");
    expect(getThumbs()).toStrictEqual(["19%"]);
    expect(getInputs()).toStrictEqual(["20"]);
    expect(getInputs("aria-valuetext")).toStrictEqual(["20"]); // screen-readers announce only allowed value
    jest.advanceTimersByTime(200);
    expect(pressKey("ArrowDown")).toBe(true); // timer is restarted
    jest.advanceTimersByTime(299);
    expect(el.$refValue.textContent).toBe("19");
    jest.advanceTimersByTime(1);
    expect(el.$refValue.textContent).toBe("20");
    expect(getThumbs()).toStrictEqual(["20%"]);

    // pointer: declined value is shown while dragging & rolled back on release
    setupTrack();
    userPointer("pointerdown", 50);
    userPointer("pointermove", 90);
    expect(el.$value).toBe(80);
    expect(el.$refValue.textContent).toBe("90");
    jest.advanceTimersByTime(1000);
    expect(el.$refValue.textContent).toBe("90");
    userPointer("pointerup", 95);
    expect(el.$value).toBe(80);
    expect(el.$refValue.textContent).toBe("80");
    expect(getThumbs()).toStrictEqual(["80%"]);
  });

  test("validations", async () => {
    // error describes every thumb
    el.$options.thumbs = 2;
    el.$options.validations = { required: true, max: 50 };
    jest.advanceTimersByTime(1);
    el.$validate();
    await h.wait(1);
    expect(el.$refError).toBeDefined();
    expect(getInputs("aria-describedby")).toStrictEqual([el.$refError.id, el.$refError.id]);
    expect(el.$refInputs.map((i) => i.validity.customError)).toStrictEqual([true, true]);
    el.$value = [20, 40];
    await h.wait();
    expect(el.$refError).toBe(undefined);
    expect(getInputs("aria-describedby")).toStrictEqual([null, null]);
    expect(el.$refInputs.map((i) => i.validity.customError)).toStrictEqual([false, false]);
    // the last value is checked by rule max
    el.$value = [20, 60];
    expect(el.$validate()).toBe("Max value is 50");
    await h.wait(1);
    expect(el.$refError).toBeDefined();

    // user changes value before error is shown (validateDebounceMs): pending error is cancelled
    el.$options.thumbs = 1;
    el.$options.debounceMs = 100;
    el.$value = 50;
    await h.wait();
    expect(el.$refError).toBe(undefined);
    el.$refInput.focus();
    await h.wait(1);
    expect(pressKey("ArrowUp")).toBe(true);
    jest.advanceTimersByTime(100);
    expect(el.$value).toBe(51); // error is shown after validateDebounceMs
    jest.advanceTimersByTime(450);
    expect(pressKey("ArrowDown")).toBe(true);
    jest.advanceTimersByTime(50);
    expect(el.$refError).toBe(undefined);
    jest.advanceTimersByTime(1000);
    expect(el.$value).toBe(50);
    expect(el.$refError).toBe(undefined);
    // otherwise error is shown
    expect(pressKey("ArrowUp")).toBe(true);
    await h.wait(600);
    expect(el.$refError).toBeDefined();
  });

  test("storage: user input is saved after pause", async () => {
    el.$options.storage = "url";
    el.$options.storageKey = "lvl";
    jest.advanceTimersByTime(1);
    el.$refInput.focus();
    await h.wait(1);
    // otherwise browser rate-limits history.replaceState: value is changed per frame while user drags thumb
    expect(pressKey("ArrowUp")).toBe(true);
    expect(pressKey("ArrowUp")).toBe(true);
    jest.advanceTimersByTime(299);
    expect(getUrlParam("lvl")).toBe(null);
    jest.advanceTimersByTime(1);
    expect(getUrlParam("lvl")).toBe("2");
    // value set via API is saved at once
    el.$value = 10;
    expect(getUrlParam("lvl")).toBe("10");
    // pending user input is saved on removing: otherwise it's lost
    expect(pressKey("ArrowUp")).toBe(true);
    expect(getUrlParam("lvl")).toBe("10");
    el.remove();
    expect(getUrlParam("lvl")).toBe("11");
    jest.advanceTimersByTime(1000);
    expect(getUrlParam("lvl")).toBe("11");
    window.history.replaceState(null, "", "/");
  });

  test("removing", async () => {
    setupTrack();
    el.$options.bubble = true;
    el.$options.max = 50;
    el.$value = 30;
    jest.advanceTimersByTime(1);

    // while user drags thumb
    userPointer("pointerdown", 40);
    await h.wait(1);
    userPointer("pointermove", 70); // declined: max is 50
    expect(el.$refValue.textContent).toBe("70");
    const p = el.$refBubble;
    el.remove();
    expect(el.hasAttribute("dragging")).toBe(false);
    expect(p.isConnected).toBe(false);
    expect(el.$refBubble).toBe(undefined);
    userPointer("pointermove", 20); // handlers are removed
    userPointer("pointerup", 20);
    document.body.appendChild(el);
    await h.wait(1);
    expect(el.$value).toBe(50);
    expect(el.$refValue.textContent).toBe("50"); // declined value is rolled back

    // while popup is closing
    userPointer("pointerdown", 40);
    await h.wait(1);
    userPointer("pointerup", 40);
    const p2 = el.$refBubble;
    expect(p2.$isClosing).toBe(true);
    el.remove();
    expect(p2.isConnected).toBe(false);
    await h.wait();
    document.body.appendChild(el);
    await h.wait(1);
    expect(el.querySelector("wup-popup")).toBe(null);

    // pending user input (option debounceMs) is cancelled
    el.$options.debounceMs = 500;
    jest.advanceTimersByTime(1);
    el.$refInput.focus();
    await h.wait(1);
    expect(pressKey("ArrowDown")).toBe(true);
    expect(el.$refValue.textContent).toBe("39");
    el.remove();
    jest.advanceTimersByTime(1000);
    expect(el.$value).toBe(40);
    document.body.appendChild(el);
    await h.wait(1);
    expect(el.$refValue.textContent).toBe("40");

    // while user types value in popup
    el.$options.bubble = "edit";
    el.$options.debounceMs = 0;
    jest.advanceTimersByTime(1);
    el.$refInput.focus();
    await h.wait(1);
    expect(pressKey("Enter")).toBe(true);
    await h.wait(1);
    expect(userClickLabel()).toBe(true);
    el.remove();
    document.body.appendChild(el);
    await h.wait(1);
    expect(el.$refBubble).toBe(undefined);
    expect(userClickLabel()).toBe(false); // user doesn't type value anymore
  });

  describe("options", () => {
    test("type: progressbar & meter", async () => {
      el.$options.name = "progress";
      el.$options.type = "progressbar";
      el.$options.validations = { required: true, min: 50 };
      el.$value = 35;
      jest.advanceTimersByTime(1);
      expect(el.$refLabel.outerHTML).toMatchInlineSnapshot(
        `"<label><strong id="txt2">Progress</strong><span value="" aria-hidden="true">35</span><span track="" style="--p1: 35%;"><span role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-labelledby="txt2" aria-valuenow="35" aria-valuetext="35"></span><span fill="" style="inset-inline-start: 0%; inline-size: 35%;"></span><span thumb="" active="" style="inset-inline-start: 35%;"></span></span></label>"`
      );
      expect(el.getAttribute("w-type")).toBe("progressbar");
      expect(el.$refInput).toBe(el.$refInputs[0]);
      // indicator isn't validated
      expect(el.$isRequired).toBe(false);
      expect(el.$validate()).toBe(false);
      expect(el.hasAttribute("required")).toBe(false);
      // error is applied to span via API
      el.$showError("Some error");
      expect(el.$refInput.getAttribute("aria-describedby")).toBe(el.$refError.id);
      el.$hideError();
      expect(el.$refInput.hasAttribute("aria-describedby")).toBe(false);

      // label is empty: aria-labelledby is removed (name is used for aria-label)
      el.$options.label = "";
      jest.advanceTimersByTime(1);
      expect(el.$refInput.hasAttribute("aria-labelledby")).toBe(false);
      expect(el.$refInput.getAttribute("aria-label")).toBe("Progress");

      // meter: the same element
      const span = el.$refInput;
      el.$options.type = "meter";
      jest.advanceTimersByTime(1);
      expect(el.$refInput).toBe(span);
      expect(span.getAttribute("role")).toBe("meter");
      expect(el.getAttribute("w-type")).toBe("meter");

      // several values are announced by single element
      el.$options.thumbs = 2;
      el.$value = [20, 80];
      jest.advanceTimersByTime(1);
      expect(el.$refInputs.length).toBe(1);
      expect(el.$refThumbs.length).toBe(2);
      expect(getThumbs()).toStrictEqual(["20%", "80%"]);
      expect(getInputs("aria-valuetext")).toStrictEqual(["20 – 80"]);
      expect(getInputs("aria-valuenow")).toStrictEqual(["20"]); // required for meter: the first value

      // slider: input is rendered again & error is re-checked
      el.$options.type = "slider";
      jest.advanceTimersByTime(1);
      expect(span.isConnected).toBe(false);
      expect(el.$refInputs.map((i) => i.type)).toStrictEqual(["range", "range"]);
      expect(el.$refLabel.getAttribute("for")).toBe(el.$refInput.id);
      expect(el.hasAttribute("w-type")).toBe(false);
      expect(el.$isRequired).toBe(true);
      expect(el.$isValid).toBe(false);
      el.$validate();
      await h.wait(1);
      expect(el.$refError).toBeDefined();

      // indicator: error is hidden
      el.$options.type = "meter";
      jest.advanceTimersByTime(1);
      expect(el.$refError).toBe(undefined);
      expect(el.hasAttribute("invalid")).toBe(false);
      expect(el.$isValid).toBe(true);

      // type is changed while control is removed
      el.remove();
      el.$options.type = "slider";
      document.body.appendChild(el);
      jest.advanceTimersByTime(1);
      expect(el.$refInputs.map((i) => i.type)).toStrictEqual(["range", "range"]);
    });

    test("from, to", () => {
      el.$options.from = -10;
      el.$options.to = 40;
      el.$value = 15;
      jest.advanceTimersByTime(1);
      expect(getThumbs()).toStrictEqual(["50%"]);
      expect(getFill()).toBe("0%..50%");
      expect([el.$refInput.min, el.$refInput.max]).toStrictEqual(["-10", "40"]);

      el.$options.type = "meter";
      jest.advanceTimersByTime(1);
      expect(getInputs("aria-valuemin")).toStrictEqual(["-10"]);
      expect(getInputs("aria-valuemax")).toStrictEqual(["40"]);
    });

    test("min, max", async () => {
      el.$options.min = 20;
      el.$options.max = 80;
      jest.advanceTimersByTime(1);
      // restricted parts of bar
      expect(el.$refTrack.style.getPropertyValue("--min")).toBe("20%");
      expect(el.$refTrack.style.getPropertyValue("--max")).toBe("80%");
      expect(getThumbs()).toStrictEqual(["20%"]); // empty value: thumb at min

      // value set via API isn't restricted
      el.$value = 10;
      expect(el.$value).toBe(10);
      expect(getThumbs()).toStrictEqual(["10%"]);

      // user can't select value outside
      el.$refInput.focus();
      await h.wait(1);
      expect(pressKey("ArrowUp")).toBe(true);
      expect(el.$value).toBe(20);
      expect(pressKey("ArrowUp", { ctrlKey: true })).toBe(true);
      expect(el.$value).toBe(80);

      el.$options.min = null;
      el.$options.max = null;
      jest.advanceTimersByTime(1);
      expect(el.$refTrack.style.getPropertyValue("--min")).toBe("");
      expect(el.$refTrack.style.getPropertyValue("--max")).toBe("");
      expect(pressKey("ArrowUp")).toBe(true);
      expect(el.$value).toBe(81);

      // empty number attribute => null
      el.setAttribute("w-min", "");
      el.setAttribute("w-max", "40");
      await h.wait(1);
      expect(el.$options.min).toBe(null);
      expect(el.$options.max).toBe(40);
    });

    test("step", async () => {
      el.$options.step = 5;
      el.$options.to = 90;
      el.$options.thumbs = 3;
      jest.advanceTimersByTime(1);
      expect(el.$refInput.step).toBe("5");
      // empty value: thumbs are rounded to step
      expect(getThumbs()).toStrictEqual(["0%", "50%", "100%"]); // 0, 45, 90
      expect(getInputs()).toStrictEqual(["0", "45", "90"]);

      el.$options.thumbs = 1;
      el.$value = 12; // value set via API isn't rounded
      jest.advanceTimersByTime(1);
      expect(el.$value).toBe(12);
      el.$refInput.focus();
      await h.wait(1);
      // off-grid value goes to the nearest grid value in direction (like browser stepUp/stepDown)
      expect(pressKey("ArrowUp")).toBe(true);
      expect(el.$value).toBe(15);
      el.$value = 12;
      expect(pressKey("ArrowDown")).toBe(true);
      expect(el.$value).toBe(10);
      expect(pressKey("ArrowUp", { shiftKey: true })).toBe(true);
      expect(el.$value).toBe(60);

      // decimals
      el.$options.step = 0.1;
      jest.advanceTimersByTime(1);
      el.$value = 0.2;
      expect(pressKey("ArrowUp")).toBe(true);
      expect(el.$value).toBe(0.3); // without float precision issue

      // step 0 OR negative: 1% of bar (the same as browser)
      el.$options.step = 0;
      jest.advanceTimersByTime(1);
      expect(el.$refInput.step).toBe("any");
      el.$value = 45;
      expect(pressKey("ArrowUp")).toBe(true);
      expect(el.$value).toBe(45.9);
      el.$options.step = -1;
      el.$options.thumbs = 2;
      jest.advanceTimersByTime(1);
      expect(el.$refInput.step).toBe("any");
      el.$value = undefined;
      expect(getInputs()).toStrictEqual(["0", "90"]); // without rounding

      // attr
      el.setAttribute("w-step", "0.5");
      await h.wait(1);
      expect(el.$options.step).toBe(0.5);
      el.setAttribute("w-step", "");
      await h.wait(1);
      expect(el.$options.step).toBe(1);
    });

    test("step as marks", async () => {
      el.$options.label = "Size";
      el.$options.step = [50, { value: 0, text: "Low" }, 100, { value: 25 }, { value: 120, text: "Out" }, -5];
      el.$options.min = 10;
      el.$options.max = 90;
      jest.advanceTimersByTime(1);
      // marks outside of options from, to are ignored
      expect(el.$refMarks.outerHTML).toMatchInlineSnapshot(
        `"<span marks="" aria-hidden="true"><span mark="" style="--pos: 0%;" off="">Low</span><span mark="" style="--pos: 25%;"></span><span mark="" style="--pos: 50%;"></span><span mark="" style="--pos: 100%;" off=""></span></span>"`
      );
      expect(el.$refFill.nextElementSibling).toBe(el.$refMarks); // over the fill & under thumbs
      expect(el.$refInput.step).toBe("any"); // otherwise browser fits value to step
      // empty value: thumb at the nearest mark to min
      expect(getThumbs()).toStrictEqual(["25%"]);

      // marks inside the filled part
      const getOn = () => Array.from(el.$refMarks.children).map((m) => m.hasAttribute("on"));
      expect(getOn()).toStrictEqual([false, false, false, false]); // empty value
      el.$value = 50;
      expect(getOn()).toStrictEqual([true, true, true, false]);
      // text of mark is text of value
      el.$value = 0;
      expect(el.$refValue.textContent).toBe("Low");
      expect(getOn()).toStrictEqual([true, false, false, false]);

      // keyboard: arrows move to the next mark, PageUp/PageDown to the 10th one (the last one if there are less marks)
      el.$value = 25;
      el.$refInput.focus();
      await h.wait(1);
      expect(pressKey("ArrowUp")).toBe(true);
      expect(el.$value).toBe(50);
      expect(pressKey("ArrowDown")).toBe(true);
      expect(el.$value).toBe(25);
      expect(pressKey("PageUp")).toBe(true);
      expect(el.$value).toBe(50); // 100 is restricted by max
      expect(el.$refValue.textContent).toBe("100");
      jest.advanceTimersByTime(300);
      expect(el.$refValue.textContent).toBe("50");
      expect(pressKey("PageDown")).toBe(true);
      expect(el.$value).toBe(25); // 0 is restricted by min
      expect(pressKey("ArrowDown", { shiftKey: true })).toBe(true);
      expect(el.$value).toBe(25);
      jest.advanceTimersByTime(300);
      // there is no mark in direction
      el.$options.min = null;
      el.$value = 0;
      jest.advanceTimersByTime(1);
      const onChange = jest.fn();
      el.$onChange = onChange;
      expect(pressKey("ArrowDown")).toBe(true);
      expect(el.$value).toBe(0);
      jest.advanceTimersByTime(300);
      expect(onChange).not.toBeCalled();

      // pointer: the nearest mark
      setupTrack();
      userPointerClick(40);
      expect(el.$value).toBe(50);
      userPointerClick(10);
      expect(el.$value).toBe(0);

      // attr: values separated by comma OR global reference
      el.setAttribute("w-step", "0, 10, 20");
      await h.wait(1);
      expect(el.$options.step).toStrictEqual([0, 10, 20]);
      expect(el.$refMarks.children.length).toBe(3);
      window.myMarks = [
        { value: 0, text: "Junior" },
        { value: 1, text: "Middle" },
        { value: 2, text: "Senior" },
      ];
      el.setAttribute("w-step", "window.myMarks");
      el.setAttribute("w-to", "2");
      await h.wait(1);
      expect(el.$options.step).toBe(window.myMarks);
      el.$value = 1;
      expect(el.$refValue.textContent).toBe("Middle");
      expect(el.$refInput.getAttribute("aria-valuetext")).toBe("Middle");
      delete window.myMarks;

      // without marks
      el.setAttribute("w-step", "1");
      await h.wait(1);
      expect(el.$refMarks.isConnected).toBe(false);
      expect(el.$refValue.textContent).toBe("1");
    });

    test("debounceMs", async () => {
      el.$options.debounceMs = 500;
      el.$options.min = 10;
      el.$value = 20;
      jest.advanceTimersByTime(1);
      const onChange = jest.fn();
      el.$onChange = onChange;
      el.$refInput.focus();
      await h.wait(1);

      // bar & text are updated immediately
      expect(pressKey("ArrowUp")).toBe(true);
      expect(pressKey("ArrowUp")).toBe(true);
      expect(el.$refValue.textContent).toBe("22");
      expect(getThumbs()).toStrictEqual(["22%"]);
      expect(el.$value).toBe(20);
      jest.advanceTimersByTime(499);
      expect(el.$value).toBe(20);
      jest.advanceTimersByTime(1);
      expect(el.$value).toBe(22);
      jest.advanceTimersByTime(1);
      expect(onChange).toBeCalledTimes(1);

      // value set via API cancels pending input
      expect(pressKey("ArrowUp")).toBe(true);
      expect(el.$refValue.textContent).toBe("23");
      el.$value = 5;
      jest.advanceTimersByTime(1000);
      expect(el.$value).toBe(5);
      expect(el.$refValue.textContent).toBe("5");

      // declined input is rolled back to pending value
      el.$value = 10;
      expect(pressKey("ArrowUp")).toBe(true);
      expect(pressKey("ArrowDown")).toBe(true);
      expect(pressKey("ArrowDown")).toBe(true);
      expect(el.$refValue.textContent).toBe("9");
      jest.advanceTimersByTime(300);
      expect(el.$refValue.textContent).toBe("10");
      expect(el.$value).toBe(10);

      // pointer: value is applied after release
      setupTrack();
      onChange.mockClear();
      userPointer("pointerdown", 40);
      userPointer("pointermove", 60);
      expect(el.$refValue.textContent).toBe("60");
      userPointer("pointerup", 60);
      expect(el.$refValue.textContent).toBe("60");
      expect(el.$value).toBe(10);
      jest.advanceTimersByTime(500);
      expect(el.$value).toBe(60);
      jest.advanceTimersByTime(1);
      expect(onChange).toBeCalledTimes(1);
    });

    test("isVertical", async () => {
      el.$options.isVertical = true;
      el.$value = 50;
      jest.advanceTimersByTime(1);
      expect(el.getAttribute("w-isvertical")).toBe("");
      expect(el.$refInput.getAttribute("aria-orientation")).toBe("vertical");

      // pointer: from bottom to top (vertical track is rtl via css)
      setupTrack();
      h.setupCssCompute(el.$refTrack, { direction: "rtl" });
      userPointerClick(0, { y: 30 });
      expect(el.$value).toBe(70);

      // touch: horizontal move doesn't change value
      const touch = { pointerType: "touch" };
      userPointer("pointerdown", 0, { ...touch, y: 30 });
      userPointer("pointermove", 20, { ...touch, y: 30 });
      expect(el.$value).toBe(70);
      userPointer("pointermove", 5, { ...touch, y: 10 }); // vertical move
      expect(el.$value).toBe(90);
      userPointer("pointerup", 5, { ...touch, y: 10 });

      // ArrowLeft/ArrowRight don't depend on direction
      el.$refInput.focus();
      await h.wait(1);
      expect(pressKey("ArrowRight")).toBe(true);
      expect(el.$value).toBe(91);
      expect(pressKey("ArrowLeft")).toBe(true);
      expect(el.$value).toBe(90);

      el.$options.isVertical = false;
      jest.advanceTimersByTime(1);
      expect(el.hasAttribute("w-isvertical")).toBe(false);
      expect(el.$refInput.hasAttribute("aria-orientation")).toBe(false);
    });

    test("postfix & renderValue", async () => {
      el.$options.postfix = " °C";
      el.$value = 21.5;
      jest.advanceTimersByTime(1);
      expect(el.$refValue.textContent).toBe("21.5 °C");
      expect(el.$refInput.getAttribute("aria-valuetext")).toBe("21.5 °C");

      const renderValue = jest.fn((v) => `${Math.floor(v / 60)}h ${v % 60}m`);
      el.$options.renderValue = renderValue;
      el.$options.to = 480;
      jest.advanceTimersByTime(1);
      el.$value = 90;
      expect(el.$refValue.textContent).toBe("1h 30m");
      expect(el.$refInput.getAttribute("aria-valuetext")).toBe("1h 30m");
      expect(renderValue).lastCalledWith(90, 18.75, el);
      renderValue.mockClear();
      el.$value = undefined; // it isn't called for empty value
      expect(renderValue).not.toBeCalled();
      expect(el.$refValue.textContent).toBe("");

      // attr: global reference to function
      window.renderDuration = (v) => `${v} min`;
      el.setAttribute("w-rendervalue", "window.renderDuration");
      await h.wait(1);
      expect(el.$options.renderValue).toBe(window.renderDuration);
      el.$value = 15;
      expect(el.$refValue.textContent).toBe("15 min");
      delete window.renderDuration;
    });

    test("bubble", async () => {
      setupTrack();
      h.setupCssCompute(el.$refTrack, { fontSize: "16px" }); // box-shadow of focused thumb: 0.5em
      el.$options.bubble = true;
      el.$value = 30;
      jest.advanceTimersByTime(1);
      expect(el.$refBubble).toBe(undefined);

      // shown while user drags the thumb
      userPointer("pointerdown", 40);
      const p = el.$refBubble;
      expect(p).toBeInstanceOf(WUPPopupElement);
      expect(p.parentElement).toBe(el);
      expect(p.outerHTML).toMatchInlineSnapshot(`"<wup-popup tooltip="" aria-hidden="true">40</wup-popup>"`);
      await h.wait(1);
      expect(p.$isOpened).toBe(true);
      const { $top, $bottom } = WUPPopupElement.$placements;
      expect(p.$options.placement).toStrictEqual([$top.$middle.$adjust, $bottom.$middle.$adjust]);
      expect(p.$options.offset).toStrictEqual([8, 8]);
      expect(p.$options.target).toBe(el.$refTrack);
      // positioned over the active thumb
      const rect = { x: 40, y: 0, left: 40, top: 0, width: 10, height: 10, right: 50, bottom: 10 };
      jest.spyOn(el.$refThumbs[0], "getBoundingClientRect").mockReturnValue(rect);
      expect(p.getTargetRect(el.$refTrack)).toBe(rect);
      // follows value
      userPointer("pointermove", 60);
      expect(p.textContent).toBe("60");
      // Escape clears value while user holds pointer
      expect(pressKey("Escape")).toBe(false);
      jest.advanceTimersByTime(1);
      expect(el.$value).toBe(undefined);
      expect(p.textContent).toBe("");
      userPointer("pointermove", 60); // the same position: empty value is selected
      expect(el.$value).toBe(60);
      expect(p.textContent).toBe("60");

      // hidden & removed on release
      userPointer("pointerup", 60);
      expect(p.$isClosing).toBe(true);
      el.$value = 10;
      expect(p.textContent).toBe("60"); // closing one keeps the last value
      await h.wait();
      expect(el.$refBubble).toBe(undefined);
      expect(p.isConnected).toBe(false);

      // closing one is re-opened
      userPointer("pointerdown", 20);
      await h.wait(1);
      userPointer("pointerup", 20);
      const p2 = el.$refBubble;
      expect(p2.$isClosing).toBe(true);
      userPointer("pointerdown", 25);
      expect(el.$refBubble).toBe(p2);
      await h.wait();
      expect(p2.$isOpened).toBe(true);
      expect(p2.isConnected).toBe(true);
      expect(p2.textContent).toBe("25");
      userPointer("pointerup", 25);
      await h.wait();
      expect(el.querySelector("wup-popup")).toBe(null);

      // touch: shown on move along the bar
      el.$value = undefined; // empty value: popup gets pointed one
      userPointer("pointerdown", 30, { pointerType: "touch" });
      expect(el.$refBubble).toBe(undefined);
      userPointer("pointermove", 40, { pointerType: "touch" });
      expect(el.$refBubble.textContent).toBe("40");
      await h.wait(1);
      userPointer("pointerup", 40, { pointerType: "touch" });
      await h.wait();
      expect(el.$refBubble).toBe(undefined);

      // vertical
      el.$options.isVertical = true;
      jest.advanceTimersByTime(1);
      userPointer("pointerdown", 0, { y: 60 });
      const { $left, $right } = WUPPopupElement.$placements;
      expect(el.$refBubble.$options.placement).toStrictEqual([$right.$middle.$adjust, $left.$middle.$adjust]);
      await h.wait(1);
      userPointer("pointerup", 0, { y: 60 });
      await h.wait();

      // option is disabled
      el.$options.bubble = false;
      jest.advanceTimersByTime(1);
      userPointer("pointerdown", 0, { y: 70 });
      expect(el.$refBubble).toBe(undefined);
      userPointer("pointerup", 0, { y: 70 });

      // attr
      el.setAttribute("w-bubble", "");
      await h.wait(1);
      expect(el.$options.bubble).toBe(true);
      el.setAttribute("w-bubble", "false");
      await h.wait(1);
      expect(el.$options.bubble).toBe(false);
    });

    test("bubble: edit", async () => {
      setupTrack();
      el.$options.label = "Price";
      el.$options.bubble = "edit";
      el.$options.postfix = "$";
      el.$options.step = 5;
      el.$value = 30;
      jest.advanceTimersByTime(1);
      const onChange = jest.fn();
      el.addEventListener("$change", onChange);
      const onNativeChange = jest.fn();
      el.addEventListener("change", onNativeChange);
      const getEditor = () => el.$refBubble?.firstElementChild;

      // click without move: number control in popup to type value
      userPointerClick(40);
      expect(el.$value).toBe(40);
      expect(onNativeChange).toBeCalledTimes(1);
      const p = el.$refBubble;
      expect(p.hasAttribute("tooltip")).toBe(false);
      expect(p.hasAttribute("aria-hidden")).toBe(false); // number control is accessible
      const num = getEditor();
      expect(num).toBeInstanceOf(WUPNumberControl);
      expect(num.$options.label).toBe("Price"); // visible for screen-readers only
      expect(num.$options.postfix).toBe("$");
      expect(num.$options.format).toStrictEqual({ maxDecimal: 0 }); // decimals of step
      expect(num.$options.validations).toStrictEqual({ min: 0, max: 100 }); // allowed range
      await h.wait(5); // autoFocus: 2ms after ready
      expect(p.$isOpened).toBe(true);
      expect(num.$value).toBe(40);
      expect(document.activeElement).toBe(num.$refInput); // focused on ready
      expect(userClickLabel()).toBe(true); // otherwise label click focuses input: number control loses focus

      // Enter applies typed value (not rounded to step) & returns focus to thumb
      await h.userTypeText(num.$refInput, "57");
      expect(num.$value).toBe(57);
      expect(el.$value).toBe(40);
      expect(pressKey("Enter")).toBe(true); // otherwise form is submitted
      expect(el.$value).toBe(57);
      expect(document.activeElement).toBe(el.$refInput);
      expect(onNativeChange).toBeCalledTimes(2);
      expect(p.$isClosing).toBe(true);
      await h.wait();
      expect(el.$refBubble).toBe(undefined);
      expect(onChange).toBeCalledTimes(2); // $change of number control doesn't bubble
      expect(userClickLabel()).toBe(false);

      // Enter on thumb opens popup; Escape cancels
      expect(pressKey("Enter")).toBe(true);
      await h.wait(5);
      const num2 = getEditor();
      expect(document.activeElement).toBe(num2.$refInput);
      expect(num2.$value).toBe(57);
      await h.userTypeText(num2.$refInput, "70");
      expect(pressKey("Escape")).toBe(true); // otherwise number control is cleared
      expect(el.$value).toBe(57);
      expect(document.activeElement).toBe(el.$refInput);
      expect(el.$refBubble.$isClosing).toBe(true);
      // closing one is re-opened: number control is focused at once
      expect(pressKey("Enter")).toBe(true);
      expect(getEditor()).toBe(num2);
      expect(document.activeElement).toBe(num2.$refInput);
      expect(num2.$value).toBe(57); // typed value is reset

      // focus out applies typed value: focus isn't returned
      await h.userTypeText(num2.$refInput, "65");
      // browser window loses focus: focused element is kept & user continues typing after return
      num2.$refInput.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      expect(el.$value).toBe(57);
      expect(el.$refBubble.$isClosing).toBe(false);
      const other = document.body.appendChild(document.createElement("input"));
      other.focus();
      expect(el.$value).toBe(65);
      expect(document.activeElement).toBe(other);
      expect(el.$refBubble.$isClosing).toBe(true);
      await h.wait();
      expect(el.$refBubble).toBe(undefined);

      // value set via API while user types: typed value is kept
      el.$refInput.focus();
      expect(pressKey("Enter")).toBe(true);
      await h.wait(5);
      const num3 = getEditor();
      await h.userTypeText(num3.$refInput, "10");
      el.$value = 20;
      expect(num3.$value).toBe(10);
      // readonly is set via API while user types: typed value isn't applied
      el.$options.readOnly = true;
      jest.advanceTimersByTime(1);
      expect(pressKey("Enter")).toBe(true);
      expect(el.$value).toBe(20);
      el.$options.readOnly = false;
      await h.wait();

      // empty value isn't applied
      expect(pressKey("Enter")).toBe(true);
      await h.wait(5);
      const num4 = getEditor();
      expect(document.activeElement).toBe(num4.$refInput);
      num4.$value = undefined; // user clears number control
      expect(pressKey("Enter")).toBe(true);
      expect(el.$value).toBe(20);
      // the same value: event change isn't fired
      onNativeChange.mockClear();
      expect(pressKey("Enter")).toBe(true);
      expect(pressKey("Enter")).toBe(true);
      expect(el.$value).toBe(20);
      expect(onNativeChange).not.toBeCalled();

      // pointer while user types: typed value is applied before pointed one
      expect(pressKey("Enter")).toBe(true);
      await h.userTypeText(num4.$refInput, "75");
      userPointer("pointerdown", 30);
      expect(onNativeChange).toBeCalledTimes(1); // typed value is applied
      expect(el.$value).toBe(30);
      await h.wait(1);
      // number control follows value while user drags thumb
      userPointer("pointermove", 60);
      expect(num4.$value).toBe(60);
      userPointer("pointerup", 60); // with move: popup is hidden
      expect(el.$value).toBe(60);
      expect(onNativeChange).toBeCalledTimes(2);
      expect(el.$refBubble.$isClosing).toBe(true);
      await h.wait();

      // click without move & Enter before number control is ready
      userPointerClick(50);
      expect(pressKey("Enter")).toBe(true);
      await h.wait(5);
      expect(document.activeElement).toBe(getEditor().$refInput);
      expect(pressKey("Escape")).toBe(true);
      await h.wait();

      // option thumbs: label & allowed range of active thumb
      el.$options.thumbs = 2;
      el.$value = [20, 60];
      jest.advanceTimersByTime(1);
      el.$refInputs[1].focus();
      expect(pressKey("Enter")).toBe(true);
      await h.wait(5);
      const num5 = getEditor();
      expect(num5.$options.label).toBe("Price to");
      expect(num5.$options.validations).toMatchObject({ min: 20, max: 100 });
      await h.userTypeText(num5.$refInput, "10");
      expect(pressKey("Enter")).toBe(true);
      expect(el.$value).toStrictEqual([20, 20]); // limited by neighbor
      expect(document.activeElement).toBe(el.$refInputs[1]);
      await h.wait();

      // marks: the nearest one
      el.$options.thumbs = 1;
      el.$options.step = [0, 25, 50, 100];
      jest.advanceTimersByTime(1);
      el.$refInput.focus();
      expect(pressKey("Enter")).toBe(true);
      await h.wait(5);
      await h.userTypeText(getEditor().$refInput, "30");
      expect(pressKey("Enter")).toBe(true);
      expect(el.$value).toBe(25);
      await h.wait();
      // decimals of step: otherwise number control allows integers only
      el.$options.step = 0.5;
      jest.advanceTimersByTime(1);
      expect(pressKey("Enter")).toBe(true);
      expect(getEditor().$options.format).toStrictEqual({ maxDecimal: 1 });
      await h.wait(5);
      expect(pressKey("Escape")).toBe(true);
    });

    test("thumbs", async () => {
      setupTrack();
      el.$options.thumbs = 2;
      jest.advanceTimersByTime(1);
      expect(el.$refInputs.length).toBe(2);
      expect(el.$refThumbs.length).toBe(2);
      expect(getInputs("aria-label")).toStrictEqual(["from", "to"]); // without label
      // empty value: thumbs are spread evenly
      expect(getThumbs()).toStrictEqual(["0%", "100%"]);
      expect(getFill()).toBe("0%..0%");
      expect(getInputs()).toStrictEqual(["0", "100"]);

      el.$options.label = "Price";
      el.$value = [20, 80];
      jest.advanceTimersByTime(1);
      expect(el.$refLabel.outerHTML).toMatchInlineSnapshot(
        `"<label for="txt1"><strong>Price</strong><span value="" aria-hidden="true">20 – 80</span><span track="" style="--p1: 20%; --p2: 80%;"><input id="txt1" type="range" autocomplete="off" min="0" max="100" step="1" aria-valuenow="20" aria-valuetext="20" aria-label="Price from"><input type="range" min="0" max="100" step="1" aria-label="Price to" aria-valuenow="80" aria-valuetext="80"><span fill="" style="inset-inline-start: 20%; inline-size: 60%;"></span><span thumb="" active="" style="inset-inline-start: 20%;"></span><span thumb="" style="inset-inline-start: 80%;"></span></span></label>"`
      );
      expect(getInputs("aria-label")).toStrictEqual(["Price from", "Price to"]);
      expect(getThumbs()).toStrictEqual(["20%", "80%"]);
      expect(getFill()).toBe("20%..80%"); // between thumbs
      expect(el.$refTrack.style.getPropertyValue("--p2")).toBe("80%");
      expect(el.$refValue.textContent).toBe("20 – 80");
      expect(getInputs("aria-valuetext")).toStrictEqual(["20", "80"]);
      expect(userClickLabel()).toBe(true); // otherwise label click focuses the first input: another thumb loses focus

      // focused thumb is active one: keyboard & popup are related to it
      el.$refInputs[1].focus();
      await h.wait(1);
      expect(el.$refThumbs.map((th) => th.hasAttribute("active"))).toStrictEqual([false, true]);
      el.$refFill.dispatchEvent(new FocusEvent("focusin", { bubbles: true })); // other elements are skipped
      expect(el.$refThumbs[1].hasAttribute("active")).toBe(true);
      expect(pressKey("ArrowUp")).toBe(true);
      expect(el.$value).toStrictEqual([20, 81]);
      // thumb stops at its neighbor
      expect(pressKey("ArrowDown", { ctrlKey: true })).toBe(true);
      expect(el.$value).toStrictEqual([20, 20]);
      expect(el.$refValue.textContent).toBe("20 – 20"); // not declined

      // pointer moves the nearest thumb
      el.$value = [20, 80];
      userPointerClick(30);
      expect(el.$value).toStrictEqual([30, 80]);
      expect(document.activeElement).toBe(el.$refInputs[0]);
      userPointerClick(60);
      expect(el.$value).toStrictEqual([30, 60]);
      expect(document.activeElement).toBe(el.$refInputs[1]);
      userPointer("pointerdown", 55);
      userPointer("pointermove", 10);
      expect(el.$value).toStrictEqual([30, 30]); // thumb stops at its neighbor
      userPointer("pointerup", 10);
      expect(el.$value).toStrictEqual([30, 30]);

      // stacked thumbs: chosen by direction of dragging
      userPointer("pointerdown", 30);
      userPointer("pointermove", 33); // threshold: possible small move during the click
      expect(el.$value).toStrictEqual([30, 30]);
      userPointer("pointermove", 45);
      expect(el.$value).toStrictEqual([30, 45]);
      expect(document.activeElement).toBe(el.$refInputs[1]);
      userPointer("pointerup", 45);
      el.$value = [30, 30];
      userPointer("pointerdown", 30);
      userPointer("pointermove", 15);
      expect(el.$value).toStrictEqual([15, 30]);
      expect(document.activeElement).toBe(el.$refInputs[0]);
      userPointer("pointerup", 15);
      el.$value = [30, 30];
      userPointerClick(30); // click without move: the first one
      expect(el.$value).toStrictEqual([30, 30]);
      expect(document.activeElement).toBe(el.$refInputs[0]);
      // value is cleared while user holds pointer & browser cancels it: event change is fired by the first one
      const onNativeChange = jest.fn();
      el.addEventListener("change", onNativeChange);
      userPointer("pointerdown", 30);
      expect(pressKey("Escape")).toBe(false);
      jest.advanceTimersByTime(1);
      userPointer("pointercancel", 30);
      expect(el.$value).toBe(undefined);
      expect(onNativeChange).toBeCalledTimes(1);
      expect(onNativeChange.mock.lastCall[0].target).toBe(el.$refInputs[0]);

      // option is changed: values are converted
      el.$value = [20, 80];
      el.$options.thumbs = 3;
      jest.advanceTimersByTime(1);
      expect(el.$value).toStrictEqual([20, 80, 100]); // missing values are spread between the last one & to|max
      expect(getInputs("aria-label")).toStrictEqual(["Price 1 of 3", "Price 2 of 3", "Price 3 of 3"]);
      expect(el.$refTrack.style.getPropertyValue("--p3")).toBe("100%");
      expect(el.$refValue.textContent).toBe("20 – 80 – 100");
      el.$refInputs[2].focus();
      await h.wait(1);
      el.$options.thumbs = 2;
      jest.advanceTimersByTime(1);
      expect(el.$value).toStrictEqual([20, 100]); // extra values are removed: the first & the last are kept
      expect(el.$refInputs.length).toBe(2);
      expect(el.$refThumbs.length).toBe(2);
      expect(el.$refTrack.style.getPropertyValue("--p3")).toBe("");
      expect(el.$refThumbs[1].hasAttribute("active")).toBe(true); // active one is clamped to the last thumb
      el.$options.thumbs = 1;
      jest.advanceTimersByTime(1);
      expect(el.$value).toBe(20); // the first value
      expect(el.$refInputs.length).toBe(1);
      expect(el.$refInput.hasAttribute("aria-label")).toBe(false); // label is used
      expect(userClickLabel()).toBe(false);
      el.$options.max = 90;
      el.$options.thumbs = 2;
      jest.advanceTimersByTime(1);
      expect(el.$value).toStrictEqual([20, 90]);
      // marks: the nearest ones
      el.$options.max = null;
      el.$options.step = [0, 50, 100];
      el.$options.thumbs = 1;
      jest.advanceTimersByTime(1);
      el.$options.thumbs = 3;
      jest.advanceTimersByTime(1);
      expect(el.$value).toStrictEqual([20, 50, 100]);
      // value set via API isn't sorted: it's sorted on converting
      el.$options.step = 1;
      el.$options.thumbs = 2;
      jest.advanceTimersByTime(1);
      el.$value = [70, 30];
      expect(getFill()).toBe("30%..70%");
      el.$options.thumbs = 3;
      jest.advanceTimersByTime(1);
      expect(el.$value).toStrictEqual([30, 70, 100]);
      // 0 is the same as 1
      el.$options.thumbs = 0;
      jest.advanceTimersByTime(1);
      expect(el.$refThumbs.length).toBe(1);
      expect(el.$value).toBe(30);

      // empty value: user selects current positions
      el.$options.thumbs = 2;
      jest.advanceTimersByTime(1);
      el.$value = undefined;
      el.$refInputs[1].focus();
      await h.wait(1);
      expect(pressKey("ArrowUp")).toBe(true);
      expect(el.$value).toStrictEqual([0, 100]);
    });
  });
});
