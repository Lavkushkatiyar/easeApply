// A portal may replace the step without changing the URL, or mount its controls later.
export function observeFormChanges(notify: (newStep: boolean) => void) {
  const readStep = () => {
    const root = document.querySelector('[data-automation-id="applyFlowPage"]') ?? document;
    const visible = (selector: string) => Array.from(root.querySelectorAll(selector))
      .find(node => node.getClientRects().length && !node.closest('[aria-hidden="true"], [inert]'));
    const container = visible('[data-automation-id^="applyFlow"][data-automation-id$="Page"], [aria-current="step"], .mat-step-content[aria-expanded="true"]');
    const heading = visible('h1, [role="heading"], h2');
    return [location.href, container, container?.getAttribute("data-automation-id"), heading?.textContent?.trim()];
  };
  let step = readStep();
  let timer: number | undefined;
  const controls = 'input, textarea, select, button[aria-haspopup="listbox"], button[role="combobox"]';
  const check = (records: MutationRecord[] = []) => {
    const next = readStep();
    const changed = next.some((part, index) => part !== step[index]);
    step = next;
    if (changed) {
      clearTimeout(timer);
      notify(true);
    }
    if (changed || records.some(record =>
      record.target.parentElement?.closest('button[aria-haspopup="listbox"]') ||
      record.target instanceof Element && record.target.matches('button[aria-haspopup="listbox"]') ||
      [...record.addedNodes, ...record.removedNodes, ...(record.type === "attributes" ? [record.target] : [])]
        .some(node => node instanceof Element && (node.matches(controls) || node.querySelector(controls))),
    )) {
      clearTimeout(timer);
      timer = window.setTimeout(() => notify(false), 180);
    }
  };
  new MutationObserver(check).observe(document.documentElement, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ["hidden", "aria-hidden", "aria-current", "data-automation-id", "disabled", "style", "class"],
  });
  document.addEventListener("change", event => {
    if (!event.isTrusted || !(event.target instanceof Element) || !event.target.matches(controls)) return;
    clearTimeout(timer);
    timer = window.setTimeout(() => notify(false), 180);
  }, true);
  window.addEventListener("popstate", () => check());
  window.navigation?.addEventListener("navigatesuccess", () => check());
}
