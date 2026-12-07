import Page from "src/elements/page";
import { WUPLevelControl } from "web-ui-pack";
import MyLink from "src/elements/myLink";
import stylesCom from "./controls.scss";
import styles from "./level.scss";

WUPLevelControl.$use();

(window as any).myLevelValidations = { min: 20, max: 80 } as WUP.Level.Options["validations"];
(window as any).myLevelRenderDuration = ((v) =>
  `${Math.floor(v / 60)}h ${v % 60}m`) as WUP.Level.Options["renderValue"];
(window as any).myLevelSizes = [
  { value: 0, text: "XS" },
  { value: 1, text: "S" },
  { value: 2, text: "M" },
  { value: 3, text: "L" },
  { value: 4, text: "XL" },
] as WUP.Level.Options["step"];

export default function LevelControlView() {
  return (
    <Page
      header="LevelControl"
      link="src/controls/level.ts"
      features={[
        "Slider (range) based on native input[type=range]: built-in keyboard (Arrows, PageUp/Down, Home/End) & screen-readers support",
        "Readonly mode as progress bar",
        "Option type: progressbar & meter (indicators announced accordingly by screen-readers)",
        "Options from, to (values at start/end of bar), step",
        "Options min, max: user can't select value outside (physically restricted)",
        "Vertical layout (option isVertical)",
        "Built-in validations (required, min, max)",
        "Easy to change size & colors via css-variables (ctrl-level-h...)",
        "Postfix of value (option postfix) & custom text (option renderValue)",
        "Popup over the thumb while dragging & typing value in it (option bubble)",
        "Several thumbs: range [a, b] & points on the scale [a, b, c...] (option thumbs)",
        "Tick marks with text: user selects their values only (option step as array)",
        "Ability to save value to localStorage, sessionStorage, URL (options storageKey & storage)",
      ]}
      details={{
        tag: "wup-level",
        linkDemo: "demo/src/components/controls/level.tsx",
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
        <wup-level //
          w-name="level"
          w-label="Level"
          w-initValue={50}
          w-type="slider"
          w-from={0}
          w-to={100}
          w-min={0}
          w-max={100}
          w-step={1}
          w-debounceMs={0}
          w-isVertical="false"
          w-postfix=""
          w-bubble="false"
          w-thumbs={1}
        />
        <div className={stylesCom.group}>
          <wup-level w-name="readonly" readonly w-initValue={59} />
          <wup-level w-name="disabled" disabled w-initValue={30} />
          <wup-level w-name="empty" />
        </div>
        <wup-level w-name="step" w-label="Step 10" w-step={10} w-initValue={40} />
        <wup-level
          w-name="minMax"
          w-label="With min 20 & max 80 (user can't select value outside: it's shown & rolled back)"
          w-min={20}
          w-max={80}
          w-initValue={50}
        />
        <wup-level
          w-name="validations"
          w-label="With validations min 20 & max 80 (user can select invalid value)"
          w-validations="window.myLevelValidations"
          w-initValue={50}
        />
        <wup-level
          w-name="temperature"
          w-label="From -10, to 40, step 0.5 & postfix °C (+ popup to type value)"
          w-from={-10}
          w-to={40}
          w-step={0.5}
          w-initValue={21.5}
          w-postfix=" °C"
          w-bubble="edit"
        />
        <wup-level
          w-name="duration"
          w-label="Custom text of value (see $options.renderValue)"
          w-to={480}
          w-step={15}
          w-initValue={90}
          w-renderValue="window.myLevelRenderDuration"
        />
        <wup-level
          w-name="bubble"
          w-label="With popup over the thumb while dragging (option bubble)"
          w-bubble
          w-initValue={30}
        />
        <wup-level
          w-name="bubbleEdit"
          w-label="With popup to type value: click or Enter (option bubble: edit)"
          w-bubble="edit"
          w-postfix="%"
          w-min={10}
          w-step={5}
          w-initValue={60}
        />
        <wup-level
          w-name="price"
          w-label="Range (option thumbs: 2)"
          w-thumbs={2}
          w-to={1000}
          w-step={10}
          w-postfix=" $"
          w-bubble
          w-initValue="200, 800"
        />
        <wup-level
          w-name="thresholds"
          w-label="Points on the scale with zones painted via css-vars --p1, --p2... (option thumbs: 3)"
          class={styles.zones}
          w-thumbs={3}
          w-postfix="%"
          w-bubble="edit"
          w-initValue="40, 60, 80"
        />
        <wup-level
          w-name="marks"
          w-label="Tick marks: user selects their values only (option step as array) & restricted by min 10"
          w-step="0, 10, 25, 50, 100"
          w-min={10}
          w-thumbs={2}
          w-initValue="10, 50"
        />
        <wup-level
          w-name="size"
          w-label="Tick marks with text (option step as array of objects)"
          w-to={4}
          w-thumbs={2}
          w-step="window.myLevelSizes"
          w-initValue="1, 3"
        />
        <div className={stylesCom.group}>
          <wup-level w-name="bass" w-isVertical w-bubble w-initValue={70} />
          <wup-level w-name="middle" w-isVertical w-bubble w-initValue={40} w-min={20} w-max={80} />
          <wup-level
            w-name="treble"
            w-isVertical
            w-bubble="edit"
            w-postfix="%"
            w-step="0, 25, 50, 75, 100"
            w-initValue={50}
          />
        </div>
        <wup-level //
          w-name="saveUrlLevel"
          w-label="With saving to URL (see $options.storageKey & storage)"
          w-storageKey="true"
          w-storage="url"
        />
        <section>
          <h3>For Accessibility</h3>
          <div className={stylesCom.group}>
            <wup-level w-name="progressbar" w-label="Progressbar (option type)" w-type="progressbar" w-initValue={35} />
            <wup-level w-name="meter" w-label="Meter (option type)" w-type="meter" w-initValue={80} />
          </div>
        </section>
        <section>
          <h3>Customized</h3>
          <small>
            See details in <MyLink href="/demo/src/components/controls/level.scss">demo/src...</MyLink>
          </small>
          <wup-level class={styles.progress} w-name="completionRate" w-type="progressbar" w-initValue={59} />
          <wup-level class={styles.thick} w-name="volume" w-initValue={70} />
        </section>
        <button type="submit">Submit</button>
      </wup-form>
    </Page>
  );
}
