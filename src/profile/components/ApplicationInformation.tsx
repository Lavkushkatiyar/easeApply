import { Input } from "../../components/Input";
import type { UserProfile } from "../profile.types";

const fields = [
  { key: "address", label: "Street address (optional)", placeholder: "Street, apartment, or unit" },
  { key: "city", label: "City" },
  { key: "region", label: "State or province" },
  { key: "country", label: "Country of residence" },
  { key: "postalCode", label: "Postal code" },
  { key: "yearsOfExperience", label: "Total years of experience", placeholder: "e.g. 2.5" },
  { key: "availableStartDate", label: "Earliest available start date", type: "date" },
  { key: "noticePeriod", label: "Notice period", placeholder: "e.g. 30 days" },
] as const;

type ApplicationField = (typeof fields)[number]["key"];

interface ApplicationInformationProps {
  profile: UserProfile;
  onFieldChange: (field: ApplicationField, value: string) => void;
}

export function ApplicationInformation({ profile, onFieldChange }: ApplicationInformationProps) {
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold text-[#252923]">Location and availability</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {fields.map(({ key, label, ...input }) => (
          <Input
            key={key}
            id={key}
            label={label}
            {...input}
            value={profile[key]}
            onChange={event => onFieldChange(key, event.target.value)}
          />
        ))}
      </div>
    </section>
  );
}
