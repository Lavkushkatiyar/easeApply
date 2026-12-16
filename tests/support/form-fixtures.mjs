// These doubles implement only the DOM methods the unit under test reads.
export function formFixtures(context) {
  class Input {
    tagName = "INPUT";
    type = "text";
    value = "";
    id = "";
    name = "";
    labels = [];
    required = false;
    events = [];
    ownerDocument = { getElementById: () => null };
    closest() { return null; }
    getAttribute() { return null; }
    getClientRects() { return [{}]; }
    matches(selector) { return selector === ":disabled" && this.disabled === true; }
    dispatchEvent(event) { this.events.push(event.type); }
  }
  class Select extends Input {
    tagName = "SELECT";
  }
  for (const [name, constructor] of Object.entries({
    HTMLInputElement: Input,
    HTMLSelectElement: Select,
    HTMLTextAreaElement: class {},
    HTMLButtonElement: class {},
  })) {
    Object.defineProperty(globalThis, name, { configurable: true, value: constructor });
    context.after(() => { delete globalThis[name]; });
  }

  const form = {};
  const section = title => ({ getAttribute: () => title });
  const field = (label, group, properties = {}) => ({
    label, type: "text", isCombobox: false,
    element: Object.assign(new Input(), {
      isConnected: true,
      closest: selector => {
        if (selector === "form") return form;
        if (selector === "fieldset, section, [role=group]") return group;
        return null;
      },
    }, properties),
  });
  return { Input, Select, form, section, field };
}
