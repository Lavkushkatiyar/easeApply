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
  const visibleControls = () => Array.from(document.querySelectorAll(controls))
    .filter(element => element.getClientRects().length > 0);
  let previous = visibleControls();
  let structuralChange = false;

  const check = (records: MutationRecord[] = []) => {
    const next = readStep();
    const changed = next.some((part, index) => part !== step[index]);
    step = next;
    if (changed) {
      clearTimeout(timer);
      timer = undefined;
      structuralChange = false;
      previous = visibleControls();
      notify(true);
      return;
    }
    for (const record of records) {
      const nodes = record.type === "attributes" ? [record.target] : [...record.addedNodes, ...record.removedNodes];
      if (!nodes.some(node => node instanceof Element && (node.matches(controls) || node.querySelector(controls)))) continue;
      if (record.attributeName !== "class" && record.attributeName !== "style") structuralChange = true;
      if (timer !== undefined) continue;
      // Coalesce busy portals' visual updates. A cosmetic change alone should
      // never trigger another round trip to the panel or starve a real update.
      timer = window.setTimeout(() => {
        timer = undefined;
        const current = visibleControls();
        const refresh = structuralChange || current.length !== previous.length ||
          current.some((element, index) => element !== previous[index]);
        previous = current;
        structuralChange = false;
        if (refresh) notify(false);
      }, 180);
    }
  };
  new MutationObserver(check).observe(document.documentElement, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ["hidden", "aria-hidden", "aria-current", "data-automation-id", "disabled", "style", "class"],
  });
  window.addEventListener("popstate", () => check());
  window.navigation?.addEventListener("navigatesuccess", () => check());
}
