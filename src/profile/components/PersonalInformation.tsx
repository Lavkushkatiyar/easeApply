
import type { UserProfile } from "../profile.types";
import {Input} from "../../components/input";

type PersonalFields = Pick<
    UserProfile,
    "firstName" | "lastName" | "email" | "phone"
>;

interface PersonalInformationProps {
    profile: PersonalFields;
    onFieldChange: (
        field: keyof PersonalFields,
        value: string
    ) => void;
}

export function PersonalInformation({
    profile,
    onFieldChange
}: PersonalInformationProps) {
    return (
        <section className="space-y-4">
            <div>
                <h2 className="text-lg font-semibold text-[#252923]">
                    Personal Information
                </h2>
                <p className="mt-1 text-sm text-[#777C74]">
                    Basic details used in your job applications.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                    id="firstName"
                    label="First name"
                    value={profile.firstName}
                    placeholder="Enter your first name"
                    required
                    onChange={(event) =>
                        onFieldChange("firstName", event.target.value)
                    }
                />

                <Input
                    id="lastName"
                    label="Last name"
                    value={profile.lastName}
                    placeholder="Enter your last name"
                    required
                    onChange={(event) =>
                        onFieldChange("lastName", event.target.value)
                    }
                />

                <Input
                    id="email"
                    label="Email address"
                    type="email"
                    value={profile.email}
                    placeholder="you@example.com"
                    required
                    onChange={(event) =>
                        onFieldChange("email", event.target.value)
                    }
                />

                <Input
                    id="phone"
                    label="Phone number"
                    type="tel"
                    value={profile.phone}
                    placeholder="Enter your phone number"
                    onChange={(event) =>
                        onFieldChange("phone", event.target.value)
                    }
                />
            </div>
        </section>
    );
}
