import Page from "src/elements/page";
import { WUPSearchControl } from "web-ui-pack";
import { SetValueReasons } from "web-ui-pack/controls/baseControl";
import stylesCom from "./controls.scss";

WUPSearchControl.$use();

const countries = [
  { name: "Argentina", capital: "Buenos Aires" },
  { name: "Australia", capital: "Canberra" },
  { name: "Austria", capital: "Vienna" },
  { name: "Belgium", capital: "Brussels" },
  { name: "Brazil", capital: "Brasília" },
  { name: "Canada", capital: "Ottawa" },
  { name: "Chile", capital: "Santiago" },
  { name: "Croatia", capital: "Zagreb" },
  { name: "Denmark", capital: "Copenhagen" },
  { name: "Estonia", capital: "Tallinn" },
  { name: "Finland", capital: "Helsinki" },
  { name: "France", capital: "Paris" },
  { name: "Germany", capital: "Berlin" },
  { name: "Greece", capital: "Athens" },
  { name: "Iceland", capital: "Reykjavik" },
  { name: "Ireland", capital: "Dublin" },
  { name: "Italy", capital: "Rome" },
  { name: "Japan", capital: "Tokyo" },
  { name: "Latvia", capital: "Riga" },
  { name: "Lithuania", capital: "Vilnius" },
  { name: "Mexico", capital: "Mexico City" },
  { name: "Netherlands", capital: "Amsterdam" },
  { name: "Norway", capital: "Oslo" },
  { name: "Poland", capital: "Warsaw" },
  { name: "Portugal", capital: "Lisbon" },
  { name: "Spain", capital: "Madrid" },
  { name: "Sweden", capital: "Stockholm" },
  { name: "Switzerland", capital: "Bern" },
  { name: "United Kingdom", capital: "London" },
  { name: "United States", capital: "Washington" },
];
type Country = (typeof countries)[number];

/** Emulates api-call: returns countries that contain text in 0.3..1sec (so responses come in random order) */
function apiSearch(text: string): Promise<Country[]> {
  const s = text.toLowerCase();
  const arr = countries.filter((c) => c.name.toLowerCase().includes(s));
  // eslint-disable-next-line no-promise-executor-return
  return new Promise((res) => setTimeout(() => res(arr), 300 + Math.random() * 700));
}

/** Searches on every change & logs clicked item */
function useSearch(el: WUPSearchControl | null): void {
  if (el) {
    el.$onChange = () => {
      el.$options.items = el.$value
        ? apiSearch(el.$value).then((arr) => arr.map((c) => ({ text: c.name, value: c })))
        : null;
    };
    el.$onItemClick = (e) => console.warn("item clicked", e.detail.item);
  }
}

/** Renders text with highlighted part */
function renderHighlighted(li: HTMLElement, text: string, part: string): void {
  const i = text.toLowerCase().indexOf(part.toLowerCase());
  li.append(text.substring(0, i));
  li.appendChild(document.createElement("b")).textContent = text.substring(i, i + part.length);
  li.append(text.substring(i + part.length));
}

export default function SearchControlView() {
  return (
    <Page
      header="SearchControl"
      link="src/controls/search.ts"
      features={[
        "Inheritted features from TextControl",
        "Results are shown in popup-menu: assign Promise to $options.items on event $change",
        "Event $change is fired when user finished typing ($options.debounceMs is 500 by default) or presses Enter",
        "Spinner instead of icon while user types & results are pending; results of outdated requests are skipped",
        "Icon at the left or right side (via $options.reverse)",
        "Powerful accessibility support (keyboard as for SelectControl, announcement of results count)",
        "Event $itemClick when user chooses item (via click or Enter)",
        "Possible to customize render of items (via $options.items; see below...)",
        "Ability to save value to localStorage, sessionStorage, URL (options storageKey & storage)",
      ]}
      details={{
        tag: "wup-search",
        linkDemo: "demo/src/components/controls/search.tsx",
        customJSEvents: `// $change is fired when user finished typing (option debounceMs) or pressed Enter
el.$onChange = () => {
  el.$options.items = el.$value
    ? api.search(el.$value).then((arr) => arr.map((v) => ({ text: v.name, value: v })))
    : null; // null to reset results
};
el.$onItemClick = (e) => console.warn("$itemClick", e.detail.item.value);`,
        cssVarAlt: new Map([["--ctrl-icon-img", "Used several times for btn-clear, error-list etc."]]),
      }}
    >
      <wup-form
        ref={(el) => {
          if (el) {
            el.$onSubmit = (e) => console.warn("submitted model", e.detail.model);
          }
        }}
        w-autoFocus
      >
        <wup-search //
          w-name="search"
          w-label="Search"
          w-reverse="false"
          w-debounceMs={500}
          ref={useSearch}
        />
        <div className={stylesCom.group}>
          <wup-search w-name="readonly" readonly w-initValue="Spain" />
          <wup-search w-name="disabled" disabled w-initValue="Spain" />
          <wup-search w-name="reverse" w-label="Icon at the left" w-reverse ref={useSearch} />
        </div>
        <wup-search
          w-name="custom"
          w-label="Custom items: highlighted part & capital (click puts text into input)"
          ref={(el) => {
            if (el) {
              el.$onChange = (e) => {
                if (e.detail.reason === SetValueReasons.userInput) {
                  const s = el.$value;
                  el.$options.items = s
                    ? apiSearch(s).then((arr) =>
                        arr.map((c) => ({
                          value: c,
                          text: (_v, li) => {
                            renderHighlighted(li, c.name, s);
                            li.append(" ");
                            li.appendChild(document.createElement("small")).textContent = `(${c.capital})`;
                          },
                        }))
                      )
                    : null;
                }
              };
              el.$onItemClick = (e) => (el.$value = (e.detail.item.value as Country).name);
            }
          }}
        />
        <wup-search
          w-name="searchUrl"
          w-label="With saving to URL (see $options.storageKey & storage)"
          w-storageKey="true"
          w-storage="url"
          ref={useSearch}
        />
        <button type="submit">Submit</button>
      </wup-form>
    </Page>
  );
}
