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
      userProfile: { firstName: "Test", lastName: "Applicant", email: "test@example.org" },
    }));
    await form.bringToFront();
    await panel.getByText("1 field detected").waitFor();
    assert.equal(context.pages().length, 3);
  } finally {
    await context.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
