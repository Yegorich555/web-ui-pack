import Page from "src/elements/page";
import { WUPLevelControl } from "web-ui-pack";
import MyLink from "src/elements/myLink";
import stylesCom from "./controls.scss";
import styles from "./level.scss";

WUPLevelControl.$use();

(window as any).myLevelValidations = { min: 20, max: 80 } as WUP.Level.Options["validations"];
(window as any).myLevelRenderTemperature = ((v) => `${v} °C`) as WUP.Level.Options["renderValue"];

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
        "Custom text of value (option renderValue)",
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
          w-label="From -10, to 40, step 0.5 & custom text (see $options.renderValue)"
          w-from={-10}
          w-to={40}
          w-step={0.5}
          w-initValue={21.5}
          w-renderValue="window.myLevelRenderTemperature"
        />
        <div className={stylesCom.group}>
          <wup-level w-name="bass" w-isVertical w-initValue={70} />
          <wup-level w-name="middle" w-isVertical w-initValue={40} w-min={20} w-max={80} />
          <wup-level w-name="treble" w-isVertical w-initValue={55} />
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
