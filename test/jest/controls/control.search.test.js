import { WUPSearchControl } from "web-ui-pack";
import { SetValueReasons } from "web-ui-pack/controls/baseControl";
import { initTestBaseControl, testBaseControl } from "./baseControlTest";
import * as h from "../../testHelper";

function getItems() {
  return [
    { value: 10, text: "Donny" },
    { value: 20, text: "Mikky" },
    { value: 30, text: "Leo" },
  ];
}

/** Simulates request to server: promise is resolved/rejected manually */
function fakeRequest() {
  const r = {};
  r.promise = new Promise((resolve, reject) => {
    r.resolve = resolve;
    r.reject = reject;
  });
  return r;
}

/** @type WUPSearchControl */
let el;
initTestBaseControl({
  type: WUPSearchControl,
  htmlTag: "wup-search",
  onInit: (e) => {
    el = e;
    h.setupLayout(el, { x: 140, y: 100, h: 50, w: 100 });
  },
});

/** Simulates user presses key; returns whether default action is prevented */
function pressKey(key) {
  return !el.$refInput.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

/** Returns text of focused menu item */
function focusedText() {
  return el._focusedMenuItem?.textContent;
}

/** Simulates user types text & server returns results (menu is opened) */
async function typeAndShow(text, items = getItems()) {
  el.$onChange = () => (el.$options.items = el.$value ? Promise.resolve(items) : null);
  await h.userTypeText(el.$refInput, text);
  await h.wait(); // debounce + fetching + menu animation
}

describe("control.search", () => {
  testBaseControl({
    attrs: {
      "w-mask": { value: "abc" },
      "w-maskholder": { value: "abc" },
      "w-prefix": { value: "$" },
      "w-postfix": { value: "USD" },
      "w-clearbutton": { value: true },
      "w-copybutton": { value: true },
      "w-debouncems": { value: 5 },
      "w-selectonfocus": { value: true },
      "w-opencase": { value: 1 },
      "w-readonlyinput": { value: true },
      "w-popupoffsetfitelement": { value: [2, 3] },
      "w-popupminwidthbytarget": { value: false },
      "w-menuescrollback": { value: true },
      "w-items": { value: Promise.resolve([]) },
      "w-reverse": { value: true, equalValue: "" },
    },
    initValues: [
      { attrValue: "123", value: "123" },
      { attrValue: "some txt", value: "some txt" },
      { attrValue: "34", value: "34" },
    ],
    validations: {},
    validationsSkip: ["_parse", "_mask"],
    autoCompleteNoForm: true,
  });

  test("render", () => {
    expect(el.$options.debounceMs).toBe(500);
    expect(el.$options.autoComplete).toBe(false);
    expect(el.$refInput.autocomplete).toBe("off"); // browser suggestions overlap results
    expect(el.$refInput.getAttribute("enterkeyhint")).toBe("search"); // mobile keyboard shows `search` instead of `enter`
    expect(el.$isPending).toBe(false);
    expect(el.outerHTML).toMatchInlineSnapshot(
      `"<wup-search><label for="txt1"><span><input placeholder=" " type="text" id="txt1" role="combobox" aria-haspopup="listbox" aria-expanded="false" enterkeyhint="search" autocomplete="off" aria-autocomplete="list"><strong></strong></span><button wup-icon="" clear="" tabindex="-1" type="button" w-tooltip="" aria-label="Clear"></button></label></wup-search>"`
    );
  });

  test("user types: spinner till results", async () => {
    const req = fakeRequest();
    el.$onChange = jest.fn(() => (el.$options.items = req.promise));
    const speak = jest.spyOn(el, "$ariaSpeak");

    await h.userTypeText(el.$refInput, "Do");
    expect(el.$value).toBe(undefined); // waiting for debounce
    expect(el.$isPending).toBe(true);
    expect(el.getAttribute("pending")).toBe("");
    expect(el.$refLabel.outerHTML).toMatchInlineSnapshot(
      `"<label for="txt1" aria-busy="true"><span><input placeholder=" " type="text" id="txt1" role="combobox" aria-haspopup="listbox" aria-expanded="false" enterkeyhint="search" autocomplete="off" aria-autocomplete="list"><strong></strong></span><button wup-icon="" clear="" tabindex="-1" type="button" w-tooltip="" aria-label="Clear"></button><wup-spin aria-hidden="true" style="" aria-label="Loading. Please wait"><div></div></wup-spin></label>"`
    ); // spinner instead of icon

    await h.wait(600); // debounce + $change (it's fired async) + options changes (handler starts search)
    expect(el.$value).toBe("Do");
    expect(el.$onChange).toBeCalledTimes(1);
    expect(el.$onChange.mock.lastCall[0].detail).toStrictEqual({ reason: SetValueReasons.userInput });
    expect(el.$isPending).toBe(true); // till results
    expect(el.$isOpened).toBe(false);

    req.resolve(getItems());
    await h.wait();
    expect(el.$isPending).toBe(false);
    expect(el.hasAttribute("pending")).toBe(false);
    expect(el.querySelector("wup-spin")).toBe(null);
    expect(el.$refLabel.hasAttribute("aria-busy")).toBe(false); // spinner removes it
    expect(el.$isOpened).toBe(true);
    expect(el.$refPopup.innerHTML).toMatchInlineSnapshot(
      `"<ul id="txt2" role="listbox" aria-label="Results" tabindex="-1"><li role="option">Donny</li><li role="option">Mikky</li><li role="option">Leo</li></ul>"`
    );
    expect(speak).toBeCalledTimes(1);
    expect(speak).lastCalledWith("3 results");

    // typing again: spinner at once, previous results are shown till new ones
    await h.userTypeText(el.$refInput, "n", { clearPrevious: false });
    expect(el.$refInput.value).toBe("Don");
    expect(el.$isPending).toBe(true);
    expect(el.$isOpened).toBe(true);
  });

  test("spinner is hidden when search isn't started", async () => {
    el.$onChange = jest.fn(); // ex. text is too short to search
    await h.userTypeText(el.$refInput, "D");
    expect(el.$isPending).toBe(true);
    await h.wait(500);
    expect(el.$onChange).toBeCalledTimes(1);
    expect(el.$isPending).toBe(false);
    expect(el.querySelector("wup-spin")).toBe(null);

    // user returns the same text: value isn't changed & search isn't started
    await h.userTypeText(el.$refInput, "x", { clearPrevious: false });
    expect(el.$isPending).toBe(true);
    await h.userRemove(el.$refInput);
    expect(el.$refInput.value).toBe("D");
    expect(el.$isPending).toBe(true);
    await h.wait(500);
    expect(el.$value).toBe("D");
    expect(el.$onChange).toBeCalledTimes(1);
    expect(el.$isPending).toBe(false);
  });

  test("results count is announced", async () => {
    const speak = jest.spyOn(el, "$ariaSpeak");
    HTMLInputElement.prototype.focus.call(el.$refInput);
    await h.wait(1);

    el.$options.items = Promise.resolve([{ value: 1, text: "Leo" }]);
    await h.wait();
    expect(el.$isOpened).toBe(true);
    expect(speak).lastCalledWith("1 result");

    el.$options.items = Promise.resolve([]);
    await h.wait();
    expect(el.$isOpened).toBe(true); // to show `No results`
    expect(el.$refPopup.innerHTML).toMatchInlineSnapshot(
      `"<ul id="txt2" role="listbox" aria-label="Results" tabindex="-1"><li role="option" aria-disabled="true">No results</li></ul>"`
    );
    expect(speak).lastCalledWith("No results");

    el.$options.items = Promise.resolve(null); // the same as empty array
    await h.wait();
    expect(el._items).toStrictEqual([]);
    expect(speak).toBeCalledTimes(3);
  });

  test("results are shown on focus", async () => {
    const speak = jest.spyOn(el, "$ariaSpeak");
    el.$options.items = Promise.resolve(getItems());
    await h.wait();
    expect(el.$isOpened).toBe(false); // not focused
    expect(speak).not.toBeCalled();

    HTMLInputElement.prototype.focus.call(el.$refInput);
    await h.wait();
    expect(el.$isOpened).toBe(true);

    el.blur();
    await h.wait();
    expect(el.$isOpened).toBe(false);
    expect(el.$refPopup).toBeFalsy(); // it's removed on focus lost
  });

  test("$textNoItems", async () => {
    el.$onItemClick = jest.fn();
    HTMLInputElement.prototype.focus.call(el.$refInput);
    el.$options.items = Promise.resolve([]);
    await h.wait();
    expect(el.$isOpened).toBe(true);
    const li = el.$refPopup.querySelector("li");
    expect(li.outerHTML).toMatchInlineSnapshot(`"<li role="option" aria-disabled="true">No results</li>"`);

    li.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await h.wait();
    expect(el.$onItemClick).not.toBeCalled();
    expect(el.$isOpened).toBe(true);
    expect(pressKey("ArrowDown")).toBe(false); // nothing to focus
    expect(el._focusedMenuItem).toBeFalsy();

    // without text the menu is closed when nothing is found
    const was = WUPSearchControl.$textNoItems;
    WUPSearchControl.$textNoItems = undefined;
    el.$options.items = Promise.resolve([]);
    await h.wait();
    expect(el.$isOpened).toBe(false);
    expect(el.$refPopup.querySelector("li")).toBe(null);
    WUPSearchControl.$textNoItems = was;
  });

  test("outdated & failed results", async () => {
    const onErr = jest.spyOn(el, "throwError").mockImplementation(() => {});
    HTMLInputElement.prototype.focus.call(el.$refInput);
    await h.wait(1);

    // results of previous search are skipped
    const req1 = fakeRequest();
    const req2 = fakeRequest();
    el.$options.items = req1.promise;
    await h.wait(1);
    el.$options.items = req2.promise;
    await h.wait(1);
    req1.resolve(getItems());
    await h.wait();
    expect(el.$isOpened).toBe(false);
    expect(el.$isPending).toBe(true); // waiting for the last search
    req2.resolve([{ value: 1, text: "Leo" }]);
    await h.wait();
    expect(el.$isPending).toBe(false);
    expect(el.$isOpened).toBe(true);
    expect(el._items).toStrictEqual([{ value: 1, text: "Leo" }]);

    // error of previous search is skipped
    const req3 = fakeRequest();
    const req4 = fakeRequest();
    el.$options.items = req3.promise;
    await h.wait(1);
    el.$options.items = req4.promise;
    await h.wait(1);
    req3.reject(new Error("Outdated error"));
    await h.wait();
    expect(onErr).not.toBeCalled();
    expect(el.$isPending).toBe(true);

    // error of the last search is thrown & results are reset
    const err = new Error("Server error");
    req4.reject(err);
    await h.wait();
    expect(onErr).toBeCalledTimes(1);
    expect(onErr).lastCalledWith(err);
    expect(el.$isPending).toBe(false);
    expect(el._items).toBe(undefined);
    expect(el.$isOpened).toBe(false);
  });

  test("removing text resets results at once", async () => {
    await typeAndShow("D");
    expect(el.$isOpened).toBe(true);
    const req = fakeRequest();
    el.$onChange = jest.fn(() => (el.$options.items = el.$value ? req.promise : null));
    await h.userTypeText(el.$refInput, "o", { clearPrevious: false });
    await h.wait(600); // search "Do" is started
    expect(el.$onChange).toBeCalledTimes(1);
    expect(el.$isPending).toBe(true);

    await h.userRemove(el.$refInput, { removeCount: 2 });
    expect(el.$refInput.value).toBe("");
    expect(el.$value).toBe(undefined); // without waiting for debounce
    expect(el.$isPending).toBe(false);
    expect(el.$isOpened).toBe(false);
    await h.wait(1);
    expect(el.$onChange).toBeCalledTimes(2);
    expect(el.$onChange.mock.lastCall[0].detail).toStrictEqual({ reason: SetValueReasons.userInput });

    req.resolve(getItems()); // outdated
    await h.wait();
    expect(el.$isOpened).toBe(false);
    expect(el._items).toBe(undefined);
  });

  test("Enter starts search at once", async () => {
    el.$onChange = jest.fn();
    await h.userTypeText(el.$refInput, "Do");
    expect(el.$value).toBe(undefined);
    const setValue = jest.spyOn(el, "setValue");
    expect(pressKey("Enter")).toBe(false); // menu is closed: Enter isn't prevented (form can be submitted)
    expect(el.$value).toBe("Do"); // without waiting for debounce
    await h.wait(1);
    expect(el.$onChange).toBeCalledTimes(1);
    await h.wait(500); // debounce time
    expect(setValue).toBeCalledTimes(1); // debounce is cancelled: text isn't applied again
    expect(el.$onChange).toBeCalledTimes(1);
    expect(el.$isPending).toBe(false);
    pressKey("Enter"); // nothing is pending
    expect(setValue).toBeCalledTimes(1);

    // menu is opened: Enter starts search & closes menu
    await typeAndShow("Le");
    expect(el.$isOpened).toBe(true);
    el.$onChange = jest.fn();
    await h.userTypeText(el.$refInput, "o", { clearPrevious: false });
    expect(pressKey("Enter")).toBe(true);
    expect(el.$value).toBe("Leo");
    await h.wait();
    expect(el.$onChange).toBeCalledTimes(1);
    expect(el.$isOpened).toBe(false);
    expect(el.$refInput.value).toBe("Leo"); // text isn't rolled back
  });

  test("Enter during IME composition doesn't start search", async () => {
    el.$onChange = jest.fn();
    await h.userTypeText(el.$refInput, "日本");
    const ev = new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true });
    el.$refInput.dispatchEvent(ev); // Enter commits composition
    expect(el.$value).toBe(undefined); // waiting for debounce
    await h.wait(1);
    expect(el.$onChange).not.toBeCalled();
    await h.wait(500);
    expect(el.$value).toBe("日本");
  });

  test("Enter during closing animation starts search", async () => {
    h.setupCssCompute((elt) => elt.tagName === "WUP-POPUP", { transitionDuration: "0.3s" });
    el.$onItemClick = jest.fn();
    await typeAndShow("ab");
    expect(el.$isOpened).toBe(true);
    pressKey("ArrowDown");
    expect(focusedText()).toBe("Donny");
    pressKey("Escape"); // focused item is reset after animation
    expect(el.$isOpened).toBe(false);

    await h.userTypeText(el.$refInput, "x", { clearPrevious: false }); // it opens menu again
    expect(el._focusedMenuItem).toBeFalsy(); // results will be changed
    pressKey("Enter");
    expect(el.$value).toBe("abx"); // without waiting for debounce
    await h.wait();
    expect(el.$onItemClick).not.toBeCalled(); // previously focused item isn't clicked
  });

  test("menu closed by user isn't reopened by new results", async () => {
    await typeAndShow("ab");
    expect(el.$isOpened).toBe(true);

    // Escape during debounce
    await h.userTypeText(el.$refInput, "c", { clearPrevious: false });
    expect(pressKey("Escape")).toBe(true);
    await h.wait(); // debounce + search + results
    expect(el.$value).toBe("abc");
    expect(el.$isPending).toBe(false);
    expect(el.$isOpened).toBe(false);

    // typing opens menu again
    await h.userTypeText(el.$refInput, "d", { clearPrevious: false });
    expect(el.$isOpened).toBe(true);

    // Escape while results are pending
    const req = fakeRequest();
    el.$onChange = () => (el.$options.items = req.promise);
    await h.wait(600); // search "abcd" is started
    expect(el.$isPending).toBe(true);
    pressKey("Escape");
    await h.wait();
    req.resolve(getItems());
    await h.wait();
    expect(el.$isPending).toBe(false);
    expect(el.$isOpened).toBe(false);

    // arrow key opens menu again
    expect(pressKey("ArrowDown")).toBe(true);
    await h.wait();
    expect(el.$isOpened).toBe(true);
    expect(focusedText()).toBe("Donny");

    // click on item while results are pending
    const req2 = fakeRequest();
    el.$onChange = () => (el.$options.items = req2.promise);
    await h.userTypeText(el.$refInput, "e", { clearPrevious: false });
    await h.wait(600); // search "abcde" is started
    expect(el.$isPending).toBe(true);
    await h.userClick(el.$refPopup.querySelector("li"));
    await h.wait();
    expect(el.$isOpened).toBe(false);
    req2.resolve(getItems());
    await h.wait();
    expect(el.$isOpened).toBe(false);
  });

  test("Enter shows results of search started by it", async () => {
    await typeAndShow("ab");
    expect(el.$isOpened).toBe(true);

    // menu is closed by user: Enter starts search & its results open menu
    const req = fakeRequest();
    el.$onChange = () => (el.$options.items = req.promise);
    await h.userTypeText(el.$refInput, "c", { clearPrevious: false });
    pressKey("Escape");
    await h.wait(1);
    expect(el.$isOpened).toBe(false);
    expect(pressKey("Enter")).toBe(false);
    expect(el.$value).toBe("abc");
    req.resolve(getItems());
    await h.wait();
    expect(el.$isOpened).toBe(true);

    // menu is opened: Enter closes it & results of search open it again
    const req2 = fakeRequest();
    el.$onChange = () => (el.$options.items = req2.promise);
    await h.userTypeText(el.$refInput, "d", { clearPrevious: false });
    expect(pressKey("Enter")).toBe(true);
    expect(el.$value).toBe("abcd");
    await h.wait();
    expect(el.$isOpened).toBe(false);
    req2.resolve(getItems());
    await h.wait();
    expect(el.$isOpened).toBe(true);
  });

  test("clearing text resets $options.items", async () => {
    const cache = {};
    const api = jest.fn((s) => Promise.resolve([{ value: s, text: s }]));
    // handler doesn't reset results & returns the same promise for the same text
    el.$onChange = () => el.$value && (el.$options.items = cache[el.$value] || (cache[el.$value] = api(el.$value)));
    await h.userTypeText(el.$refInput, "ab");
    await h.wait();
    expect(el.$isOpened).toBe(true);

    await h.userRemove(el.$refInput, { removeCount: 2 });
    expect(el.$value).toBe(undefined);
    expect(el.$options.items).toBe(null);
    expect(el._items).toBe(undefined);

    // the same promise is assigned again
    await h.userTypeText(el.$refInput, "ab", { clearPrevious: false });
    expect(el.$isPending).toBe(true);
    await h.wait();
    expect(api).toBeCalledTimes(1);
    expect(el.$isPending).toBe(false);
    expect(el._items).toStrictEqual([{ value: "ab", text: "ab" }]);
    expect(el.$isOpened).toBe(true);

    // re-appended control doesn't render results of cleared text
    await h.userRemove(el.$refInput, { removeCount: 2 });
    document.body.appendChild(el);
    await h.wait();
    expect(el._items).toBe(undefined);
  });

  test("spinner isn't shown when typed text isn't applied", async () => {
    el.$onChange = jest.fn();
    el.$options.mask = "000";
    await h.wait(1);
    await h.userTypeText(el.$refInput, "1");
    expect(el.$isPending).toBe(true);
    await h.wait();
    expect(el.$value).toBe("1");
    expect(el.$isPending).toBe(false);

    // mask declines char
    await h.userTypeText(el.$refInput, "a", { clearPrevious: false });
    expect(el.$isPending).toBe(false);
    expect(el.querySelector("wup-spin")).toBe(null);
    await h.wait();
    expect(el.$refInput.value).toBe("1");
    expect(el.$isPending).toBe(false);

    // text can't be parsed
    el.$options.mask = "";
    await h.wait(1);
    el.canParseInput = () => false;
    await h.userTypeText(el.$refInput, "2", { clearPrevious: false });
    expect(el.$isPending).toBe(false);
    delete el.canParseInput;

    // parsing throws error: Enter applies text at once without throwing error out of keydown handler
    el.parseInput = () => {
      throw new RangeError("Out of range");
    };
    await h.userTypeText(el.$refInput, "3", { clearPrevious: false });
    expect(el.$isPending).toBe(false);
    const onErr = jest.fn();
    window.addEventListener("error", onErr);
    pressKey("Enter");
    window.removeEventListener("error", onErr);
    expect(onErr).not.toBeCalled();
    expect(el._isValid).toBe(false); // input error is validated at once
    expect(el.$value).toBe("1");
    delete el.parseInput;
  });

  test("menu: click on item", async () => {
    const items = getItems();
    items[1].text = (v, li, i, c) => {
      li.innerHTML = `<b>Mikky</b> <small>${v}, ${i}, ${c.tagName}</small>`;
    };
    items[2].onClick = jest.fn();
    const onItemClick = jest.fn();
    el.addEventListener("$itemClick", onItemClick);
    el.$onItemClick = jest.fn();
    await typeAndShow("a", items);
    expect(el.$refPopup.innerHTML).toMatchInlineSnapshot(
      `"<ul id="txt2" role="listbox" aria-label="Results" tabindex="-1"><li role="option">Donny</li><li role="option"><b>Mikky</b> <small>20, 1, WUP-SEARCH</small></li><li role="option">Leo</li></ul>"`
    );
    const lis = el.$refPopup.querySelectorAll("li");

    // click on item
    await h.userClick(lis[0]);
    expect(onItemClick).toBeCalledTimes(1);
    const { detail } = onItemClick.mock.lastCall[0];
    expect(detail.item).toBe(items[0]);
    expect(detail.i).toBe(0);
    expect(detail.relatedEvent).toBeInstanceOf(MouseEvent);
    expect(el.$onItemClick).toBeCalledTimes(1);
    expect(el.$onItemClick.mock.lastCall[0]).toBe(onItemClick.mock.lastCall[0]);
    await h.wait();
    expect(el.$isOpened).toBe(false);
    expect(el.$value).toBe("a"); // click doesn't change value

    // click on nested element of custom item
    el.$openMenu();
    await h.wait();
    await h.userClick(lis[1].querySelector("small"));
    expect(onItemClick).toBeCalledTimes(2);
    expect(onItemClick.mock.lastCall[0].detail.item).toBe(items[1]);
    expect(onItemClick.mock.lastCall[0].detail.i).toBe(1);
    await h.wait();
    expect(el.$isOpened).toBe(false);

    // item.onClick is called before event
    el.$openMenu();
    await h.wait();
    await h.userClick(lis[2]);
    expect(items[2].onClick).toBeCalledTimes(1);
    expect(items[2].onClick.mock.lastCall[1]).toBe(items[2]);
    expect(items[2].onClick.mock.contexts[0]).toBe(lis[2]);
    expect(onItemClick).toBeCalledTimes(3);
    await h.wait();
    expect(el.$isOpened).toBe(false);

    // item.onClick prevents event & closing menu
    items[2].onClick.mockImplementation((e) => e.preventDefault());
    el.$openMenu();
    await h.wait();
    await h.userClick(lis[2]);
    expect(items[2].onClick).toBeCalledTimes(2);
    expect(onItemClick).toBeCalledTimes(3);
    await h.wait();
    expect(el.$isOpened).toBe(true);

    // click is prevented inside item (ex. custom button): nothing happens
    lis[1].querySelector("b").addEventListener("click", (e) => e.preventDefault());
    await h.userClick(lis[1].querySelector("b"));
    expect(onItemClick).toBeCalledTimes(3);
    await h.wait();
    expect(el.$isOpened).toBe(true);

    // click on list itself (ex. padding)
    await h.userClick(lis[0].parentElement);
    expect(onItemClick).toBeCalledTimes(3);

    // item is removed during click (ex. results are re-rendered)
    lis[0].addEventListener("click", () => lis[0].remove());
    await h.userClick(lis[0]);
    expect(onItemClick).toBeCalledTimes(3);
  });

  test("menu: keyboard", async () => {
    el.$onItemClick = jest.fn();
    await typeAndShow("a");
    expect(el.$isOpened).toBe(true);
    let lis = el.$refPopup.querySelectorAll("li");

    expect(pressKey("ArrowDown")).toBe(true);
    expect(focusedText()).toBe("Donny");
    expect(lis[0].getAttribute("aria-selected")).toBe("true"); // WAI-ARIA: item with visual focus is selected suggestion
    expect(el.$refInput.getAttribute("aria-activedescendant")).toBe(lis[0].id);
    expect(el.$refPopup.innerHTML).toMatchInlineSnapshot(
      `"<ul id="txt2" role="listbox" aria-label="Results" tabindex="-1"><li role="option" aria-selected="true" id="txt4" focused="">Donny</li><li role="option">Mikky</li><li role="option">Leo</li></ul>"`
    );

    pressKey("ArrowDown");
    expect(focusedText()).toBe("Mikky");
    expect(lis[0].hasAttribute("aria-selected")).toBe(false);
    pressKey("ArrowDown");
    expect(focusedText()).toBe("Leo");
    pressKey("ArrowDown"); // the last > the first
    expect(focusedText()).toBe("Donny");
    pressKey("ArrowUp"); // the first > the last
    expect(focusedText()).toBe("Leo");
    pressKey("ArrowUp");
    expect(focusedText()).toBe("Mikky");
    expect(pressKey("Home")).toBe(true);
    expect(focusedText()).toBe("Donny");
    expect(pressKey("End")).toBe(true);
    expect(focusedText()).toBe("Leo");
    expect(pressKey("ArrowLeft")).toBe(false); // caret is moved by browser
    expect(focusedText()).toBe("Leo"); // the same as for SelectControl

    // typing resets focused item
    await h.userTypeText(el.$refInput, "b", { clearPrevious: false });
    expect(focusedText()).toBe(undefined);
    expect(el.$refInput.hasAttribute("aria-activedescendant")).toBe(false);
    expect(lis[2].hasAttribute("aria-selected")).toBe(false);
    await h.wait(); // results for "ab"
    lis = el.$refPopup.querySelectorAll("li");

    // Enter on focused item
    pressKey("ArrowUp");
    expect(focusedText()).toBe("Leo");
    expect(pressKey("Enter")).toBe(true);
    await h.wait();
    expect(el.$onItemClick).toBeCalledTimes(1);
    expect(el.$onItemClick.mock.lastCall[0].detail.i).toBe(2);
    expect(el.$isOpened).toBe(false);
    expect(el.$value).toBe("ab"); // text isn't changed
    expect(el.$refInput.value).toBe("ab");

    // menu is closed: arrow opens it & focuses item
    expect(pressKey("ArrowUp")).toBe(true);
    await h.wait();
    expect(el.$isOpened).toBe(true);
    expect(focusedText()).toBe("Leo");

    // Escape closes menu & keeps text
    expect(pressKey("Escape")).toBe(true);
    await h.wait();
    expect(el.$isOpened).toBe(false);
    expect(el.$value).toBe("ab");
    expect(el.$refInput.value).toBe("ab");

    // Escape again clears text & results
    const speak = jest.spyOn(el, "$ariaSpeak");
    expect(pressKey("Escape")).toBe(false);
    await h.wait(1);
    expect(el.$value).toBe(undefined);
    expect(el.$refInput.value).toBe("");
    expect(speak).lastCalledWith("cleared");
    expect(el._items).toBe(undefined);
  });

  test("keyboard: nothing to focus", async () => {
    HTMLInputElement.prototype.focus.call(el.$refInput);
    await h.wait(1);
    // no results
    expect(pressKey("ArrowDown")).toBe(true); // BaseCombo prevents it to avoid parent-scroll
    await h.wait(1);
    expect(el.$isOpened).toBe(false);
    expect(el.$refPopup).toBeFalsy();

    // results are reset but popup isn't removed till focus lost
    await typeAndShow("a");
    await h.userRemove(el.$refInput);
    expect(el._items).toBe(undefined);
    expect(el.$refPopup).toBeTruthy();
    el.$refPopup.firstElementChild.dispatchEvent(new MouseEvent("click", { bubbles: true })); // click while menu is closing
    pressKey("ArrowDown");
    await h.wait();
    expect(el.$isOpened).toBe(false);

    // arrow + Escape at once: menu is closed before focusing item
    el.$options.items = Promise.resolve(getItems());
    await h.wait();
    expect(el.$isOpened).toBe(true);
    pressKey("Escape");
    await h.wait();
    expect(el.$isOpened).toBe(false);
    pressKey("ArrowDown");
    pressKey("Escape");
    await h.wait();
    expect(el.$isOpened).toBe(false);
    expect(el._focusedMenuItem).toBeFalsy();
  });

  test("option reverse", async () => {
    el.$options.reverse = true;
    await h.wait(1);
    expect(el.hasAttribute("w-reverse")).toBe(true);
    el.$options.items = new Promise(() => {}); // pending till the end
    await h.wait(1);
    expect(el.$isPending).toBe(true);
    expect(el.$refLabel.firstElementChild.tagName).toBe("WUP-SPIN"); // at the left side instead of icon

    el.$options.reverse = false;
    await h.wait(1);
    expect(el.hasAttribute("w-reverse")).toBe(false);
  });

  test("$value via API", async () => {
    el.$onChange = jest.fn();
    await h.userTypeText(el.$refInput, "Do");
    expect(el.$isPending).toBe(true);
    el.$value = "Leo"; // typed text is replaced
    expect(el.$refInput.value).toBe("Leo");
    expect(el.$isPending).toBe(false);
    await h.wait(500); // debounce time
    expect(el.$value).toBe("Leo"); // typed text isn't applied after debounce
    expect(el.$onChange).toBeCalledTimes(1);
    expect(el.$onChange.mock.lastCall[0].detail).toStrictEqual({ reason: SetValueReasons.manual });

    el.$value = undefined;
    expect(el.$refInput.value).toBe("");
  });
});
