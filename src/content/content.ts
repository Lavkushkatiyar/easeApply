import { detectFormFields } from "./field-detector";
console.log("Lavkush was here");

console.log("[ApplyEase] Content script initialized");

const fields = detectFormFields();

console.log(`[ApplyEase] Detected ${fields.length} fields`);

// console.table(
//     fields.map((field) => ({
//         tagName: field.tagName,
//         type: field.type,
//         id: field.id,
//         name: field.name,
//         label: field.label,
//         placeholder: field.placeholder,
//         required: field.required
//     }))
// );