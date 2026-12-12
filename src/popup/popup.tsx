
import { useEffect, useState } from "react";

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


const scanFields = async (): Promise<number> => {
  const tab = await getActiveTab();

  if (tab?.id === undefined) {
    return 0;
  }

  await executeScript(tab.id);

  const response = await chrome.tabs.sendMessage(tab.id, {
    type: "DETECT_FIELDS",
  });

  return response.detectedCount;
};

export default function Popup() {
const [detectedCount, setDetectedCount] = useState(0);
const [filledCount, setFilledCount] = useState(0);

useEffect(() => {
  const loadFields = async (): Promise<void> => {
    try {
      const count = await scanFields();
      setDetectedCount(count);
    } catch (error) {
      console.error("[ApplyEase] Field detection failed:", error);
    }
  };

  void loadFields();
}, []);

const handleAutofill = async (): Promise<void> => {
  const tab = await getActiveTab();

  if (tab?.id === undefined) {
    return;
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: "AUTOFILL_FIELDS",
    });

    if (response.error) {
      console.error("[ApplyEase]", response.error);
      return;
    }

    setDetectedCount(response.detectedCount);
    setFilledCount(response.filledCount);
  } catch (error) {
    console.error("[ApplyEase] Autofill failed:", error);
  }
};

  return (
    <main className="flex min-h-screen w-full flex-col bg-[#FAF9F6] p-6 text-[#252923]">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">
          Apply<span className="text-[#286747]">Ease</span>
        </h1>

        <a
          href="../profile/index.html"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-[#286747] hover:underline"
        >
          Manage profile
        </a>
      </header>

      <section className="mt-6">
        <div className="flex items-center justify-between text-sm">
          <p>Fields detected</p>
          <span className="font-semibold">{detectedCount}</span>
        </div>

        <div className="mt-4 grid grid-cols-10 gap-2">
          {Array.from({ length: detectedCount }, (_, index) => {
            const isFilled = index < filledCount;

            return (
              <div
                key={index}
                className={`flex size-5 items-center justify-center rounded border text-xs ${isFilled
                  ? "border-[#286747] bg-[#286747] text-white"
                  : "border-gray-300 bg-white"
                  }`}
              >
                {isFilled && "✓"}
              </div>
            );
          })}
        </div>

        <p className="mt-4 text-sm text-gray-600">
          {filledCount} / {detectedCount} fields filled
        </p>
      </section>

      <button
        onClick={handleAutofill}
        className="mt-6 w-full rounded-md bg-[#286747] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1F5138]"
      >
        Autofill
      </button>
    </main>
  );
}