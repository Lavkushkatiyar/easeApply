import { Input } from "../../components/Input";
import type { UserProfile } from "../profile.types";

const countries = [
  "India",
  "Afghanistan",
  "Argentina",
  "Australia",
  "Austria",
  "Bangladesh",
  "Belgium",
  "Bhutan",
  "Brazil",
  "Canada",
  "China",
  "Denmark",
  "Egypt",
  "Finland",
  "France",
  "Germany",
  "Ghana",
  "Indonesia",
  "Ireland",
  "Israel",
  "Italy",
  "Japan",
  "Kenya",
  "Malaysia",
  "Mexico",
  "Nepal",
  "Netherlands",
  "New Zealand",
  "Nigeria",
  "Norway",
  "Pakistan",
  "Philippines",
  "Poland",
  "Portugal",
  "Qatar",
  "Russia",
  "Saudi Arabia",
  "Singapore",
  "South Africa",
  "South Korea",
  "Spain",
  "Sri Lanka",
  "Sweden",
  "Switzerland",
  "Thailand",
  "Turkey",
  "Ukraine",
  "United Arab Emirates",
  "United Kingdom",
  "United States",
  "Vietnam",
  "Other",
] as const;

const indianStatesAndTerritories = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
] as const;

const fields = [
  { key: "city", label: "City" },
  { key: "postalCode", label: "ZIP / Postal code" },
  { key: "availableStartDate", label: "Available start date", type: "date" },
  { key: "noticePeriod", label: "Notice period", placeholder: "e.g. 30 days" },
] as const;

type ApplicationField =
  | (typeof fields)[number]["key"]
  | "address"
  | "country"
  | "region"
  | "yearsOfExperience";

interface ApplicationInformationProps {
  profile: UserProfile;
  onFieldChange: (field: ApplicationField, value: string) => void;
}

export function ApplicationInformation({ profile, onFieldChange }: ApplicationInformationProps) {
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold text-[#252923]">Location and availability</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="country" className="mb-1.5 block text-sm font-medium text-[#252923]">
            Country
          </label>
          <select
            id="country"
            className="profile-select"
            value={countries.includes(profile.country as (typeof countries)[number])
              ? profile.country
              : profile.country ? "Other" : ""}
            onChange={event => onFieldChange("country", event.target.value)}
          >
            <option value="">Select a country</option>
            {countries.map(country => <option key={country} value={country}>{country}</option>)}
          </select>
          {profile.country === "Other" && (
            <Input
              id="custom-country"
              label="Enter country"
              value=""
              onChange={event => onFieldChange("country", event.target.value)}
            />
          )}
          {profile.country !== "" && profile.country !== "Other" &&
            !countries.includes(profile.country as (typeof countries)[number]) && (
              <Input
                id="custom-country"
                label="Enter country"
                value={profile.country}
                onChange={event => onFieldChange("country", event.target.value)}
              />
            )}
        </div>
        <div>
          {profile.country === "India" ? (
            <>
              <label htmlFor="region" className="mb-1.5 block text-sm font-medium text-[#252923]">
                State / Union territory
              </label>
              <select
                id="region"
                className="profile-select"
                value={indianStatesAndTerritories.includes(profile.region as (typeof indianStatesAndTerritories)[number])
                  ? profile.region
                  : profile.region ? "Other" : ""}
                onChange={event => onFieldChange("region", event.target.value)}
              >
                <option value="">Select a state or territory</option>
                {indianStatesAndTerritories.map(state => <option key={state} value={state}>{state}</option>)}
                <option value="Other">Other / not listed</option>
              </select>
              {profile.region === "Other" && (
                <Input
                  id="custom-region"
                  label="Enter state / territory"
                  value=""
                  onChange={event => onFieldChange("region", event.target.value)}
                />
              )}
              {profile.region !== "" && profile.region !== "Other" &&
                !indianStatesAndTerritories.includes(profile.region as (typeof indianStatesAndTerritories)[number]) && (
                  <Input
                    id="custom-region"
                    label="Enter state / territory"
                    value={profile.region}
                    onChange={event => onFieldChange("region", event.target.value)}
                  />
                )}
            </>
          ) : (
            <Input
              id="region"
              label="State / Province / Region"
              value={profile.region}
              onChange={event => onFieldChange("region", event.target.value)}
            />
          )}
        </div>
        <Input
          id="yearsOfExperience"
          label="Years of experience"
          type="number"
          min="0"
          max="60"
          step="1"
          placeholder="e.g. 5"
          value={profile.yearsOfExperience}
          onChange={event => onFieldChange("yearsOfExperience", event.target.value)}
        />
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
        <div className="sm:col-span-2">
          <Input
            id="address"
            label="Street address (optional)"
            value={profile.address}
            placeholder="House number and street"
            onChange={event => onFieldChange("address", event.target.value)}
          />
        </div>
      </div>
    </section>
  );
}
