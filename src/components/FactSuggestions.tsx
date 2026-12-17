import { useEffect, useState } from "react";

import type { FactSuggestion } from "../content/fact-capture";

import {
    normalizeQuestion,
    saveFact,
    getFacts,
    type FactDictionary,
} from "../storage/fact-storage";

interface Props {
    activeTabId: number;
    onSaved: () => void;
}

export const FactSuggestions = ({ activeTabId, onSaved }: Props) => {
    const [suggestions, setSuggestions] = useState<FactSuggestion[]>([]);
    const [facts, setFacts] = useState<FactDictionary>({});
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    useEffect(() => {
        void getFacts().then(setFacts).catch(() => {
            setError("Unable to load saved answers.");
        });
    }, []);

    useEffect(() => {
        setSuggestions([]);

        const listener = (
            message: {
                type: string;
                suggestion?: FactSuggestion;
            },
            sender: chrome.runtime.MessageSender,
        ) => {
            if (
                message.type !== "FACT_SUGGESTION" ||
                !message.suggestion ||
                sender.tab?.id !== activeTabId
            ) {
                return;
            }

            const suggestion = message.suggestion;
            const key = normalizeQuestion(suggestion.question);

            setSuggestions((previous) => {
                const remaining = previous.filter(
                    (item) => normalizeQuestion(item.question) !== key,
                );

                return suggestion.answer.length
                    ? [...remaining, suggestion]
                    : remaining;
            });
        };

        chrome.runtime.onMessage.addListener(listener);

        return () => {
            chrome.runtime.onMessage.removeListener(listener);
        };
    }, [activeTabId]);

    const dismiss = (question: string): void => {
        const key = normalizeQuestion(question);

        setSuggestions((previous) =>
            previous.filter(
                (item) => normalizeQuestion(item.question) !== key,
            ),
        );
    };

    const approve = async (
        suggestion: FactSuggestion,
    ): Promise<void> => {
        setSaving(true);
        setError("");

        try {
            await saveFact(suggestion.question, suggestion.answer);
            setFacts(await getFacts());
            dismiss(suggestion.question);
            onSaved();
        } catch {
            setError("Unable to save the answer.");
        } finally {
            setSaving(false);
        }
    };

    const pending = suggestions.filter(({ question, answer }) =>
        JSON.stringify(facts[normalizeQuestion(question)]?.answer) !==
        JSON.stringify(answer),
    );

    return (
        <section>
            {error && <p className="application-notice" role="status">{error}</p>}

            {pending.map((suggestion) => (
                <article className="panel-card suggestion-card" key={normalizeQuestion(suggestion.question)}>
                    <div>
                        <h2>Remember this answer?</h2>
                        <p className="suggestion-question">{suggestion.question}</p>
                    </div>
                    <p className="suggestion-answer">
                        {Array.isArray(suggestion.answer)
                            ? suggestion.answer.join(", ")
                            : suggestion.answer}
                    </p>
                    <div className="suggestion-actions">
                        <button
                            className="panel-button"
                            type="button"
                            disabled={saving}
                            onClick={() => void approve(suggestion)}
                        >
                            {saving ? "Saving…" : "Save Answer"}
                        </button>
                        <button
                            className="panel-button suggestion-dismiss"
                            type="button"
                            disabled={saving}
                            onClick={() => dismiss(suggestion.question)}
                        >
                            Dismiss
                        </button>
                    </div>
                </article>
            ))}
        </section>
    );
};