// Keep each alias specific to one profile value. Generic dates need section context.
export const fieldDefinitions = {
  firstName: [
    "first name", "given name", "forename", "legal first name", "legal given name",
    "first name given name", "given name first name", "applicant first name",
    "candidate first name", "first name as per government id", "firstname", "fname",
  ],
  lastName: [
    "last name", "family name", "surname", "legal last name", "legal family name",
    "last name surname", "surname last name", "last name family name",
    "family name last name", "applicant last name", "candidate last name", "lastname", "lname",
  ],
  fullName: [
    "full name", "candidate name", "applicant name", "name of applicant",
    "first and last name", "full name first and last", "fullname",
  ],
  email: [
    "email", "email address", "e mail", "e mail address", "email id", "e mail id",
    "personal email", "personal email address", "personal email id", "primary email",
    "primary email address", "contact email", "contact email address", "candidate email",
    "applicant email", "emailaddress", "electronic mail address",
  ],
  phone: [
    "phone", "phone number", "mobile", "mobile number", "mobile phone", "mobile phone number",
    "cell phone", "cell phone number", "cell number", "telephone", "telephone number",
    "contact number", "contact phone", "primary phone", "primary phone number",
    "mobile no", "phone no", "mobilephone", "phonenumber", "tel",
  ],
  university: [
    "school", "institution", "university", "college", "college name", "school name",
    "university name", "institution name", "school or university", "college or university",
    "university or college", "school university", "college university", "institute name",
    "educational institution", "name of institution", "name of the college", "graduation institution",
  ],
  degree: [
    "degree", "degree name", "degree type", "academic degree", "degree obtained",
    "degree earned", "degree awarded", "qualification", "academic qualification",
    "educational qualification", "degree diploma", "name of degree",
  ],
  fieldOfStudy: [
    "field of study", "major", "major subject", "major area of study", "discipline",
    "area of study", "specialization", "specialisation", "branch of study", "course of study",
  ],
  company: [
    "company", "employer", "company name", "employer name", "organization name",
    "organisation name", "name of employer", "company or organization",
  ],
  currentCompany: [
    "current company", "current employer", "current company name", "current employer name",
    "present employer", "current organization", "current organisation", "present workplace",
  ],
  jobTitle: ["job title", "designation", "position title", "role title", "professional role", "jobtitle"],
  currentJobTitle: ["current designation", "current job title", "current position", "present designation"],
  responsibilities: ["responsibilities", "role description", "job responsibilities", "job description", "duties", "roles and responsibilities"],
  skills: ["skills", "add a skill", "key skills", "technical skills", "skill set", "skills list"],
  linkedin: ["linkedin", "linkedin profile", "linkedin url", "linkedin profile url", "linkedin profile link", "linkedin link"],
  github: ["github", "github profile", "github url", "github profile url", "github profile link", "github link"],
  portfolio: ["portfolio", "portfolio url", "portfolio link", "portfolio website", "personal portfolio", "online portfolio", "personal website", "website"],
  educationStart: ["education start date", "college start date", "course start date"],
  educationEnd: ["education end date", "college end date", "graduation date", "course end date"],
  employmentStart: ["employment start date", "job start date", "date of joining", "work start date"],
  employmentEnd: ["employment end date", "job end date", "date of leaving", "work end date"],
  yearsOfExperience: ["years of experience", "total work experience", "professional experience duration", "employment duration", "total years of experience"],
};

export type FieldKey = keyof typeof fieldDefinitions;

export const normalizeText = (text: string): string =>
  text.normalize("NFKC")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/\b(linked in|git hub)\b/g, brand => brand.replace(" ", ""))
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export const cleanQuery = (text: string): string =>
  normalizeText(text).replace(
    /^(?:(?:what is|what s) your|(?:please )?(?:enter|provide|type)(?: your)?|your) /,
    "",
  );

const lookup = new Map<string, FieldKey>();

for (const key of Object.keys(fieldDefinitions) as FieldKey[]) {
  for (const alias of fieldDefinitions[key]) {
    const label = normalizeText(alias);
    if (lookup.has(label)) throw new Error(`Duplicate field alias: ${label}`);
    lookup.set(label, key);
  }
}

export const matchAlias = (text: string) => lookup.get(cleanQuery(text));
