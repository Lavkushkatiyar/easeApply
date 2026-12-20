// Run after build:bundle with playwright-core available and a Chromium browser supporting unpacked extensions.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const extension = require("node:path").resolve("dist");

async function run() {
  const context = await chromium.launchPersistentContext("", {
    executablePath: process.env.BROWSER_PATH || "/usr/bin/brave-browser",
    headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  context.setDefaultTimeout(6000);
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
    const url = worker.url().replace("service-worker.js", "");
    const form = context.pages()[0];
    await context.route("https://apply.test/**", route => route.fulfill({
      contentType: "text/html", body: '<main data-automation-id="applyFlowPage"><h1>Information</h1><label>First name<input></label><input type="password"></main>',
    }));
    await form.goto("https://apply.test/");
    const panel = await context.newPage();
    await form.bringToFront();
    const setup = context.waitForEvent("page");
    await panel.goto(url + "popup/index.html");
    const profile = await setup;
    await profile.waitForURL(url + "profile/index.html");
    await panel.getByText("Open profile", { exact: true }).waitFor();
    await profile.evaluate(() => chrome.storage.local.set({
      userProfile: { firstName: "Test", lastName: "Applicant", email: "test@example.org",
        experience: [
          { startDate: "2025-12-03", current: true, endDate: "2026-01-01" },
          { startDate: "2025-01-03", endDate: "2025-11-28" },
        ] },
    }));
    await form.bringToFront();
    await panel.getByText("1 field detected").waitFor();
    assert.equal(context.pages().length, 3);
    const click = text => panel.getByRole("button", { name: text, exact: true }).click();
    const see = text => panel.getByText(text, { exact: true }).first().waitFor();
    const step = html => form.locator("main").evaluate((root, content) => { root.innerHTML = content; }, html);
    await click("Start Application");
    await click("Autofill");
    await see("1 of 1 field filled");
    await profile.bringToFront();
    await see("Can’t scan this tab");
    await form.bringToFront();
    await see("1 of 1 field filled");
    await step('<h1>Experience</h1><section data-automation-id="applyFlowMyExpPage"></section>');
    await see("No application detected");
    await form.locator("section").evaluate(root => { root.innerHTML = "<input><input>"; });
    await see("2 fields detected");
    await click("Start Application");
    await see("Review Remaining");
    await form.locator("section").evaluate(root => root.append(document.createElement("input")));
    await see("3 fields detected");
    await see("Review Remaining");
    await step("<h1>Questions</h1><textarea></textarea>");
    await see("1 field detected");
    await step("<h1>Information</h1><input><input>");
    await see("2 fields detected");
    await step(`<h1>Dates</h1>
      <section aria-label="Experience 1"><label>From<input type="month"></label><label>To<input type="month"></label></section>
      <section aria-label="Experience 2"><label>From<input placeholder="MM/YYYY"></label>
      <fieldset><legend>To</legend><label>Month<input></label><label>Year<input type="number"></label></fieldset></section>`);
    await see("5 fields detected");
    await click("Start Application");
    await click("Autofill");
    await see("4 of 5 fields filled");
    await form.locator("input").last().focus();
    await form.locator("input").last().blur();
    assert.deepEqual(await form.locator("input").evaluateAll(inputs => inputs.map(input => input.value)),
      ["2025-12", "", "01/2025", "11", "2025"]);
    await step(`<h1>Choices</h1><fieldset><legend>Languages</legend>
      <label><input type="checkbox" name="languages" checked>French</label>
      <label><input type="checkbox" name="languages">English</label></fieldset>
      <label><input type="checkbox" name="consent">Consent</label>`);
    await see("2 fields detected");
    await click("Start Application");
    await see("1 of 2 filled");
    await click("Review Remaining");
    await form.waitForFunction(() => document.activeElement.name === "consent");
    await step("<h1>Questions</h1>" + ["Affiliation", "Authorization", "Relocation", "Sponsorship"].map((q, i) =>
      `<fieldset><legend>${q}</legend><button aria-haspopup="listbox">${i ? "Select One" : "No"}</button><input tabindex="-1"></fieldset>`).join(""));
    await see("4 fields detected");
    await click("Start Application");
    await see("1 of 4 filled");
    await click("Review Remaining");
    await form.waitForFunction(() => document.activeElement === document.querySelectorAll("button")[1]);
    await form.locator("button").nth(1).evaluate(button => { button.textContent = "Yes"; });
    await see("2 of 4 filled");
  } finally {
    await context.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
