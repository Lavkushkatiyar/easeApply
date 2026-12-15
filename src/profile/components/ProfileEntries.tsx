import type { ReactNode } from "react";

interface ProfileEntriesProps<T> {
  title: string;
  entryLabel: string;
  entries: T[];
  onChange: (entries: T[]) => void;
  createEntry: () => T;
  renderEntry: (entry: T, onChange: (entry: T) => void) => ReactNode;
}

export function ProfileEntries<T>({
  title, entryLabel, entries, onChange, createEntry, renderEntry,
}: ProfileEntriesProps<T>) {
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold text-[#252923]">{title}</h2>

      {entries.map((entry, index) => (
        <fieldset key={index} className="space-y-3 rounded-lg border border-[#E8E6DE] p-4">
          <legend className="px-1 text-sm font-medium text-[#252923]">
            {entryLabel} {index + 1}
          </legend>
          {renderEntry(entry, updated => onChange(entries.map((item, i) => i === index ? updated : item)))}
          <div className="flex justify-end">
            <button
              type="button"
              className="text-sm font-medium text-red-700 hover:underline"
              onClick={() => onChange(entries.filter((_, i) => i !== index))}
            >
              Remove {entryLabel.toLowerCase()}
            </button>
          </div>
        </fieldset>
      ))}

      <button
        type="button"
        className="rounded-lg border border-[#286747] px-3 py-2 text-sm font-medium text-[#286747] hover:bg-[#F2F0E8]"
        onClick={() => onChange([...entries, createEntry()])}
      >
        Add {entryLabel.toLowerCase()}
      </button>
    </section>
  );
}
