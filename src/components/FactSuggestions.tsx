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
}

export const FactSuggestions = ({ activeTabId }: Props) => {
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
            {error && <p>{error}</p>}

            {pending.map((suggestion) => (
                <article key={normalizeQuestion(suggestion.question)}>
                    <p>Remember this answer?</p>

                    <strong>{suggestion.question}</strong>

                    <p>
                        {Array.isArray(suggestion.answer)
                            ? suggestion.answer.join(", ")
                            : suggestion.answer}
                    </p>

                    <button
                        disabled={saving}
                        onClick={() => void approve(suggestion)}
                    >
                        Save
                    </button>

                    <button
                        onClick={() => dismiss(suggestion.question)}
                    >
                        Dismiss
                    </button>
                </article>
            ))}
        </section>
    );
};