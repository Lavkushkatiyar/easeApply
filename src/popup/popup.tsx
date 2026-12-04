const getActiveTab = async () => {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });

  return tab;
};

const executeScript = async (tabId: number) =>
    chrome.scripting.executeScript({
        target: { tabId },
        files: ["content/content.js"],
    });

const handleAutofill = async (): Promise<void> => {
  const tab = await getActiveTab();

  if (tab?.id === undefined) {
    return;
  }

  const results = await executeScript(tab.id);

  console.log(results);
};

export default function Popup() {
  return (
    <main className="min-h-64 w-80 bg-[#FAF9F6] p-6 text-[#252923]">
      <h1 className="text-xl font-bold">
        Apply<span className="text-[#286747]">Ease</span>
      </h1>

      <p className="mt-3 text-sm text-gray-600">
        Your job application assistant.
      </p>

      <a
        href="../profile/index.html"
        target="_blank"
        className="mt-6 inline-block rounded-md bg-[#286747] px-4 py-2 text-sm font-medium text-white hover:bg-[#1F5138]"
      >
        Manage profile
      </a>


      <button className="mt-6 inline-block rounded-md bg-[#286747] px-4 py-2 text-sm font-medium text-white hover:bg-[#1F5138]"
        onClick={handleAutofill}>
        Autofill
      </button>
    </main>
  );
}
