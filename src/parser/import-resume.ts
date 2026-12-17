import { getResume } from "../storage/resume-storage";
import { extractPdfText } from "./document-extractor";
import { parseResumeText, type ResumeResult } from "./resume-parser";

export async function parseSavedResume(): Promise<ResumeResult> {
    const resume = await getResume();

    if (!resume) {
        throw new Error("No saved resume found.");
    }

    if (!resume.name.toLowerCase().endsWith(".pdf")) {
        throw new Error("Only PDF parsing is currently supported.");
    }

    const text = await extractPdfText(resume.file);

    if (!text) {
        throw new Error("No readable text found in the resume.");
    }
    console.log(
        text
            .split("\n")
            .map((line, index) => `${index + 1}: ${line}`)
            .join("\n"),
    );
    return parseResumeText(text);
}