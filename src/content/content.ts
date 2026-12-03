import { detectFormFields } from "./field-detector";
import { mapFields } from "./field-mapper";
import { getProfile } from "../storage/profile-storage";
import { autofillFields } from "./autofill";

async function main(): Promise<void> {
  const profile = await getProfile();

  if (!profile) {
    console.warn("[ApplyEase] No saved profile found");
    return;
  }

  const fields = detectFormFields();
  const mappedFields = mapFields(fields, profile);
  const filledCount = autofillFields(mappedFields);

  console.log("[ApplyEase] Detected:", fields.length);
console.table(fields.map((field) => ({
    tagName: field.tagName,
    type: field.type,
    id: field.id,
    name: field.name,
    label: field.label,
    placeholder: field.placeholder,
    required: field.required
})));

  console.log("[ApplyEase] Mapped:", mappedFields.length);
  console.table(mappedFields);
  console.log("[ApplyEase] Filled:", filledCount);
  
}

void main();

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
