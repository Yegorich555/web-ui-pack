import Page from "src/elements/page";
import { WUPFileControl } from "web-ui-pack";
import imgCube from "src/assets/cube1.jpg";
import stylesCom from "./controls.scss";

WUPFileControl.$use();

(window as any)._someFileValidations = { required: true } as WUP.File.Options["validations"];

/** Imitates uploading to the server: returns url of the file after delay */
function fakeUpload(e: WUP.File.EventMap["$upload"]): Promise<string> {
  return new Promise((res) => {
    setTimeout(() => res(URL.createObjectURL(e.detail.file)), 1500);
  });
}

export default function FileControlView() {
  return (
    <Page
      header="FileControl"
      link="src/controls/file.ts"
      features={[
        "Based on native input[type=file]: built-in keyboard & screen-readers support",
        "Drag & drop and paste from clipboard (ex. screenshot)",
        "Preview of selected file: image, video (the first frame) OR extension + name & size",
        "Options accept & maxSize: not allowed file is declined with error message (the same rules as helper selectFiles)",
        "Custom placeholder & hint (options placeholder & hint)",
        "$value is File OR url: upload the file via event $upload (spinner meanwhile)",
        "$initValue is url",
        "Built-in validations (required)",
        "Easy to change size & colors via css-variables (ctrl-file-...)",
      ]}
      details={{
        tag: "wup-file",
        linkDemo: "demo/src/components/controls/file.tsx",
        cssVarAlt: new Map([["--ctrl-icon-img", "Used several times for btn-clear, error-list etc."]]),
      }}
    >
      <wup-form
        ref={(el) => {
          if (el) {
            el.$onSubmit = (e) => console.warn("submitted model", e.detail.model);
          }
        }}
      >
        <wup-file //
          w-name="file"
          w-label="File"
          w-accept=""
          w-maxSize={0}
          w-placeholder="Drop your file here or [browse]"
          w-hint=""
        />
        <div className={stylesCom.group}>
          <wup-file w-name="readonly" readonly w-initValue={imgCube} />
          <wup-file w-name="disabled" disabled w-initValue="https://example.com/files/report.pdf" />
          <wup-file w-name="required" w-validations="window._someFileValidations" />
        </div>
        <wup-file
          w-name="media"
          w-label="Images & videos up to 10 MB (options accept & maxSize)"
          w-accept=".png, .jpg, .jpeg, .webp, .bmp, .svg, .gif, .mp4, .mov, .webm"
          w-maxSize={10 * 1024}
        />
        <wup-file
          w-name="custom"
          w-label="Custom placeholder & hint (options placeholder & hint)"
          w-accept=".pdf"
          w-placeholder="[Choose a document] or drag it here"
          w-hint="Only PDF up to 5 MB"
          w-maxSize={5 * 1024}
        />
        <wup-file
          w-name="avatar"
          w-label="With uploading: $value is url (event $upload)"
          w-accept="image/*"
          w-initValue={imgCube}
          ref={(el) => {
            if (el) {
              el.$onUpload = fakeUpload;
            }
          }}
        />
        <wup-file
          w-name="uploadFailed"
          w-label="Uploading is failed"
          ref={(el) => {
            if (el) {
              el.$onUpload = () => new Promise((_res, rej) => setTimeout(() => rej(new Error("Server error")), 1000));
            }
          }}
        />
        <button type="submit">Submit</button>
      </wup-form>
    </Page>
  );
}
