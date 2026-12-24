import assert from "node:assert/strict";
import test from "node:test";
import { prepareRepeatableSections } from "../../src/content/repeatable-autofill.ts";
import { formFixtures } from "../support/form-fixtures.mjs";

test("adds only the missing containers and does nothing on a second run", async context => {
  const { field, section, form } = formFixtures(context);
  const fields = [field("School", section("Education 1")).element];
  const add = {
    textContent: "Add education",
    closest: selector => selector === "form" ? form : null,
    isConnected: true,
    getAttribute: () => null,
    matches: () => false,
    getClientRects: () => [{}],
    click: () => fields.push(field("School", section(`Education ${fields.length + 1}`)).element),
  };
  form.querySelectorAll = selector => selector.startsWith("button") ? [add] : fields;
  globalThis.document = form;
  globalThis.MutationObserver = class {
    observe() {}
    disconnect() {}
  };
  context.after(() => {
    delete globalThis.document;
    delete globalThis.MutationObserver;
  });

  const mappings = {
    education: [{ university: "College A" }, { university: "College B" }, { university: "College C" }],
    experience: [], projects: [], certifications: [],
  };
  assert.deepEqual(await prepareRepeatableSections(mappings), [
    { type: "education", required: 3, existing: 1, added: 2, complete: true },
  ]);
  assert.deepEqual(await prepareRepeatableSections(mappings), [
    { type: "education", required: 3, existing: 3, added: 0, complete: true },
  ]);
});
