
export interface UserProfile {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;

    education: {
        institution: string;
        degree: string;
        startDate: string;
        endDate: string;
        fieldOfStudy: string;
        };

    experience: {
        company: string;
        jobTitle: string;
        startDate: string;
        endDate: string;
        responsibilities: string[];
    };

    skills: Set<string>;

    links: {
        linkedin: string;
        github: string;
        portfolio: string;
    };
}
