/* eslint-disable jsx-a11y/anchor-has-content */
import "./styles/main.scss";
import React, { useEffect } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate, NavLink, useNavigate } from "react-router-dom";
import { WUPHelpers, WUPSwitchControl } from "web-ui-pack";
import { useBuiltinStyle, WUPcssButton, WUPcssScrollSmall } from "web-ui-pack/styles";
import PopupView from "./components/popup/popupView";
import TooltipView from "./components/popup/tooltipView";

import ControlsView from "./components/controls/controlsView";
import SpinView from "./components/spin/spinView";
import CircleView from "./components/circle/circleView";
import DropdownView from "./components/dropdown/dropdownView";
import SortView from "./components/sort/sortView";
import ModalView from "./components/modal/modalView";

import TextControlView from "./components/controls/text";
import TextAreaControlView from "./components/controls/textArea";
import TextRichControlView from "./components/controls/textRich/textRich";
import PasswordControlView from "./components/controls/password";
import SelectControlView from "./components/controls/select";
import SwitchControlView from "./components/controls/switch";
import CheckControlView from "./components/controls/check";
import CheckTreeControlView from "./components/controls/checkTree";
import RadioControlView from "./components/controls/radio/radio";
import CalendarControlView from "./components/controls/calendar";
import DateControlView from "./components/controls/date";
import TimeControlView from "./components/controls/time";
import DateTimeView from "./components/controls/dateTime";
import NumberControlView from "./components/controls/number";
import LevelControlView from "./components/controls/level";
import FileControlView from "./components/controls/file";
import FAQView from "./components/FAQView";
import SelectManyControlView from "./components/controls/selectMany";
import SearchControlView from "./components/controls/search";
import MyLink from "./elements/myLink";

import imgLogo from "./assets/logo.png";
import styles from "./main.scss";
import Login from "./components/controls/login";
import ModalAsAlertView from "./components/modal/modalAsAlertView";
import NotifyView from "./components/notify/notifyView";
import ExportToExcelView from "./components/exportToExcel/exportToExcel";
import ImageConvertView from "./components/imageConvert/imageConvert";
import SelectFilesView from "./components/selectFiles/selectFiles";

(window as any).WUPHelpers = WUPHelpers;

interface IRoute {
  label?: string;
  path: string;
  url?: string;
  el: React.FunctionComponent;
  isNested?: boolean;
  /** Path data of the icon: 16x16 grid, stroke styles are in main.scss */
  icon: string;
}
const baseURL = process.env.BASE_URL || "/";

// prettier-ignore
const routes: IRoute[] = [
  ...[
    { path: "spin", el: SpinView, icon: "M8 1.75v2.5M8 11.75v2.5M1.75 8h2.5M11.75 8h2.5M3.6 3.6l1.75 1.75M10.65 10.65l1.75 1.75M3.6 12.4l1.75-1.75M10.65 5.35l1.75-1.75" },
    { path: "circle", el: CircleView, icon: "M9.51 1.94A6.25 6.25 0 0 1 12.34 12.5L11.3 11.42A4.75 4.75 0 0 0 9.15 3.39zM9.72 14.01A6.25 6.25 0 0 1 2.06 9.93L3.48 9.47A4.75 4.75 0 0 0 9.31 12.57zM1.84 6.91A6.25 6.25 0 0 1 6.49 1.94L6.85 3.39A4.75 4.75 0 0 0 3.32 7.18z" },
    { path: "popup", el: PopupView, icon: "M14.25 10a1.5 1.5 0 0 1-1.5 1.5H5l-3.25 2.75V3.25a1.5 1.5 0 0 1 1.5-1.5h9.5a1.5 1.5 0 0 1 1.5 1.5z" },
    { path: "tooltip", el: TooltipView, icon: "M1.75 8a6.25 6.25 0 1 0 12.5 0 6.25 6.25 0 1 0-12.5 0M8 7.5V11M8 5h.01" },
    { path: "dropdown", el: DropdownView, icon: "M3.75 1.75h8.5a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-8.5a2 2 0 0 1-2-2v-8.5a2 2 0 0 1 2-2zM5.25 7 8 9.75 10.75 7" },
    { path: "modal", el: ModalView, icon: "M3.75 2.25h8.5a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-8.5a2 2 0 0 1-2-2v-7.5a2 2 0 0 1 2-2zM1.75 5.75h12.5" },
    { path: "modal-alert", label: "Alert", el: ModalAsAlertView, icon: "M7.13 2.5a1 1 0 0 1 1.74 0l5.6 9.75a1 1 0 0 1-.87 1.5H2.4a1 1 0 0 1-.87-1.5zM8 6.25v3M8 11.5h.01" },
    { path: "notify", el: NotifyView, icon: "M4 6.5a4 4 0 0 1 8 0c0 3.5 1.75 4.75 1.75 4.75H2.25S4 10 4 6.5M6.75 13.75a1.4 1.4 0 0 0 2.5 0" },
    { path: "sort", el: SortView, icon: "M2 11l3 3 3-3M5 14V2M14 5l-3-3-3 3M11 2v12" },
  ].sort((a, b) => a.path.localeCompare(b.path)),

  { path: "controls", label: "Form & Controls", el: ControlsView, icon: "M4.25 2.25h7.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-7.5a1.5 1.5 0 0 1-1.5-1.5v-9a1.5 1.5 0 0 1 1.5-1.5zM6 1.25h4v2.25H6zM5.5 7h5M5.5 10.25h3" },
  { path: "control/text", el: TextControlView, isNested: true, icon: "M3 4.25v-1.5h10v1.5M8 2.75v10.5M6 13.25h4" },
  { path: "control/textArea", el: TextAreaControlView, isNested: true, icon: "M2 3.5h12M2 6.5h9M2 9.5h12M2 12.5h7" },
  { path: "control/textRich", el: TextRichControlView, isNested: true, icon: "M4 11 8 2.5l4 8.5M5.4 8h5.2M2.5 14h11" },
  { path: "control/password", el: PasswordControlView, isNested: true, icon: "M4.25 7.25h7.5a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-7.5a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5zM5 7.25V5a3 3 0 0 1 6 0v2.25" },
  { path: "control/number", el: NumberControlView, isNested: true, icon: "M2.5 5.75h11M2.5 10.25h11M6.5 2 5.5 14M10.5 2l-1 12" },
  { path: "control/level", el: LevelControlView, isNested: true, icon: "M2 4.5h6M11 4.5h3M2 11.5h2M7 11.5h7M9.5 3v3M5.5 10v3" },
  { path: "control/file", el: FileControlView, isNested: true, icon: "M9.5 1.75H4.25a1.5 1.5 0 0 0-1.5 1.5v9.5a1.5 1.5 0 0 0 1.5 1.5h7.5a1.5 1.5 0 0 0 1.5-1.5V5.5zM9.5 1.75V5.5h3.75M8 12.25v-5M5.75 9.25 8 7l2.25 2.25" },
  { path: "control/switch", el: SwitchControlView, isNested: true, icon: "M5 3.75h6a4.25 4.25 0 0 1 0 8.5H5a4.25 4.25 0 0 1 0-8.5zM9 8a2 2 0 1 0 4 0 2 2 0 1 0-4 0" },
  { path: "control/check", el: CheckControlView, isNested: true, icon: "M3.75 1.75h8.5a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-8.5a2 2 0 0 1-2-2v-8.5a2 2 0 0 1 2-2zM5 8.25l2 2 4-4.25" },
  { path: "control/checkTree", el: CheckTreeControlView, isNested: true, icon: "M2.75 1.5h3a1.25 1.25 0 0 1 1.25 1.25v3a1.25 1.25 0 0 1-1.25 1.25h-3a1.25 1.25 0 0 1-1.25-1.25v-3a1.25 1.25 0 0 1 1.25-1.25zM2.9 4.35l1.1 1.1 1.8-2.1M10.25 9h3a1.25 1.25 0 0 1 1.25 1.25v3a1.25 1.25 0 0 1-1.25 1.25h-3a1.25 1.25 0 0 1-1.25-1.25v-3a1.25 1.25 0 0 1 1.25-1.25zM10.4 11.85l1.1 1.1 1.8-2.1M4.25 7.75v4h3.5" },
  { path: "control/radio", el: RadioControlView, isNested: true, icon: "M1.75 8a6.25 6.25 0 1 0 12.5 0 6.25 6.25 0 1 0-12.5 0M7 8a1 1 0 1 0 2 0 1 1 0 1 0-2 0" },
  { path: "control/select", el: SelectControlView, isNested: true, icon: "M1.75 4l1.5 1.5 2.5-2.5M8.5 4.5h5.75M8.5 11h5.75" },
  { path: "control/selectMany", el: SelectManyControlView, isNested: true, icon: "M1.75 4l1.5 1.5 2.5-2.5M1.75 10.5l1.5 1.5 2.5-2.5M8.5 4.5h5.75M8.5 11h5.75" },
  { path: "control/search", el: SearchControlView, isNested: true, icon: "M1.75 7a5.25 5.25 0 1 0 10.5 0 5.25 5.25 0 1 0-10.5 0M10.75 10.75l3.5 3.5" },
  { path: "control/calendar", el: CalendarControlView, isNested: true, icon: "M3.75 2.75h8.5a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-8.5a2 2 0 0 1-2-2v-7.5a2 2 0 0 1 2-2zM5 1v3.25M11 1v3.25M1.75 6.75h12.5M5 9.5h.01M8 9.5h.01M11 9.5h.01M5 12h.01M8 12h.01" },
  { path: "control/date", el: DateControlView, isNested: true, icon: "M3.75 2.75h8.5a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-8.5a2 2 0 0 1-2-2v-7.5a2 2 0 0 1 2-2zM5 1v3.25M11 1v3.25M1.75 6.75h12.5" },
  { path: "control/time", el: TimeControlView, isNested: true, icon: "M1.75 8a6.25 6.25 0 1 0 12.5 0 6.25 6.25 0 1 0-12.5 0M8 4.5V8l2.5 1.5" },
  { path: "control/dateTime", el: DateTimeView, isNested: true, icon: "M14.25 6.5V4.75a2 2 0 0 0-2-2h-8.5a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2H6.5M5 1v3.25M11 1v3.25M1.75 6.75H6M7.75 11.25a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M11.25 9.75v1.5l1 .75" },

  { path: "files/excel", label: "Export to Excel", el: ExportToExcelView, icon: "M9.5 1.75H4.25a1.5 1.5 0 0 0-1.5 1.5v9.5a1.5 1.5 0 0 0 1.5 1.5h7.5a1.5 1.5 0 0 0 1.5-1.5V5.5zM9.5 1.75V5.5h3.75M5.5 8.5h5M5.5 11.25h5M8 7v6" },
  { path: "files/image", label: "Image convert", el: ImageConvertView, icon: "M3.75 1.75h8.5a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-8.5a2 2 0 0 1-2-2v-8.5a2 2 0 0 1 2-2zM4.75 6a1.25 1.25 0 1 0 2.5 0 1.25 1.25 0 1 0-2.5 0M14.25 10.25 11 7l-7.25 7.25" },
  { path: "files/select", label: "Select files", el: SelectFilesView, icon: "M14.25 10v2.25a2 2 0 0 1-2 2h-8.5a2 2 0 0 1-2-2V10M11 5 8 2 5 5M8 2v8.25" },

  { path: "faq", label: "FAQ", el: FAQView, icon: "M1.75 8a6.25 6.25 0 1 0 12.5 0 6.25 6.25 0 1 0-12.5 0M6.25 6.25a1.75 1.75 0 1 1 2.6 1.55c-.5.3-.85.65-.85 1.2v.25M8 11.5h.01" },
];

routes.forEach((v) => (v.url = baseURL + v.path));

function last(arr: string[]) {
  return arr[arr.length - 1];
}

WUPSwitchControl.$use();

declare global {
  interface Window {
    onDarkModeChanged?: (isDark: boolean) => void;
    isDark?: boolean;
  }
}

function changeDarkMode(isDark: boolean): void {
  if (isDark) {
    document.body.setAttribute("wupdark", ""); // attr wupdark will be further
  } else {
    document.body.removeAttribute("wupdark");
  }
  window.isDark = isDark;
  window.onDarkModeChanged?.call(window, isDark);
}
// WARN: init darkMode required because $onChange triggers only after some timeout and blink visible on the screen
// darkMode by default: switch can't store `false` via w-storagekey (it removes the key) so storage is handled here
changeDarkMode(localStorage.getItem("darkmode") !== "0");

export default function AppContainer() {
  const navigate = useNavigate();

  useEffect(() => {
    const prevPath = window.localStorage.getItem("path");
    if (prevPath) {
      window.localStorage.removeItem("path");
      const p = prevPath.split(/[?#]/)[0];
      const r = routes.find((v) => v.path === p);
      r && navigate(process.env.BASE_URL + prevPath); // window.location.replace(r.url as string);
    }
  }, []);

  return (
    <>
      <h1>
        <div />
        <MyLink href="https://github.com/Yegorich555/web-ui-pack" className={styles.headerLink} gitIcon>
          <img src={imgLogo} alt="logo" />
          web-ui-pack
        </MyLink>
        <wup-switch
          class={styles.darkMode}
          ref={(el) => {
            if (el) {
              // WARN: value applies in gotReady (after timeout) so pre-set attr to prevent toggle animation on init
              el.toggleAttribute("checked", !!window.isDark);
              el.$initValue = !!window.isDark;
              el.$refInput.ariaLabel = "toggle between light and darkmode";
              el.$onChange = () => {
                localStorage.setItem("darkmode", el.$value ? "1" : "0");
                changeDarkMode(el.$value);
              };
            }
          }}
        />
      </h1>
      <div className={styles.page}>
        <nav className={`${styles.leftBar} scrolled`}>
          <ul>
            {routes.map((r) => (
              <li key={r.path}>
                <NavLink
                  to={r.url as string}
                  className={({ isActive }) =>
                    [isActive ? styles.activeLink : "", r.isNested ? styles.nested : ""].join(" ")
                  }
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d={r.icon} />
                  </svg>
                  {WUPHelpers.stringPrettify(r.label || last(r.path.split("/")))}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <main className="scrolled">
          <Routes>
            {routes.map((r) => (
              <Route key={r.path} path={r.url} element={React.createElement(r.el)} />
            ))}
            <Route path="login" element={<Login />} />
            <Route path="*" element={<Navigate to={routes[DEV ? routes.length - 1 : 0].url as string} />} />
          </Routes>
        </main>
      </div>
    </>
  );
}

ReactDOM.createRoot(document.getElementById("app")!).render(
  <BrowserRouter>
    <AppContainer />
  </BrowserRouter>
);

useBuiltinStyle(
  `${WUPcssScrollSmall(".scrolled")}
  .scrolled {
     overflow: auto;
  }`
);

useBuiltinStyle(WUPcssScrollSmall(".scrolled"));
useBuiltinStyle(WUPcssScrollSmall(".code pre"));
useBuiltinStyle(WUPcssButton(".btn"));
