"""Example wordings for each closed application question JobFiller answers from the profile.

The names match the intents in extension/question-engine.js, which turns an intent into an answer. Embeddings only
decide WHICH question is being asked; the extension still works out Yes/No, negation ("do you NOT require…") and the
country from the question text. OPEN_ENDED holds essay questions so they are never mistaken for a closed one, and the
KEEP_RULES intents are only there to be compared with (see embeddings.decide).
Add a wording here when a real application phrases a question in a new way, then check it with `python -m eval.run`;
held-out wordings in eval/cases.json must not be copied here.
"""

INTENTS: dict[str, list[str]] = {
    "WORK_AUTHORIZATION": [
        "Are you legally authorized to work in the United States?",
        "Are you currently authorized to work in the country for which you are applying?",
        "Are you legally eligible to work in Canada?",
        "Do you have the legal right to work in this country?",
        "Are you permitted to work in the location of this role without restriction?",
        "Can you provide proof of eligibility to work?",
        "Work authorization status",
        "Are you eligible to be employed here?",
    ],
    "VISA_SPONSORSHIP": [
        "Do you require visa sponsorship?",
        "Will you require the company to sponsor a work visa for you?",
        "Do you need an employer to sponsor your work permit?",
        "Will you need H-1B sponsorship to work for us?",
        "Do you require sponsorship for employment visa status?",
        "Would you need immigration support to take this job?",
    ],
    "FUTURE_SPONSORSHIP": [
        "Will you now or in the future require sponsorship for employment visa status?",
        "Will you in the future require sponsorship to continue working?",
        "Will you need visa sponsorship at any time in the future?",
        "Will you now, or in the future, need the company to sponsor an immigration case?",
    ],
    "WORK_PERMIT": [
        "Do you require a work permit to work in this country?",
        "Do you need a work permit?",
    ],
    "TRAVEL_VISA": [
        "Will you require a visa to travel to the US for business?",
        "Do you need a visa to travel for work?",
    ],
    "CITIZENSHIP": [
        "Are you a U.S. citizen?",
        "Please list each country where you hold citizenship.",
        "What is your nationality?",
        "Country of citizenship",
        "Are you a Canadian citizen or permanent resident?",
        "Are you a U.S. citizen, national, lawful permanent resident, asylee or refugee?",
        "Do you hold dual citizenship?",
        "What citizenship(s) do you hold?",
    ],
    "IMMIGRATION_STATUS": [
        "What is your current immigration status?",
        "Are you a permanent resident?",
        "What type of work permit or visa do you currently hold?",
        "Residency status",
    ],
    "OTHER_PERMANENT_RESIDENCE": [
        "List each country in the past five years where you held permanent resident status but were not a citizen.",
        "In which countries have you had permanent residency without citizenship?",
    ],
    "OTHER_RESIDENCE": [
        "List each country in the past five years where you resided but were not a citizen or permanent resident.",
        "Countries where you lived on a student or work visa in the last five years",
    ],
    "SALARY_EXPECTATION": [
        "What are your salary expectations?",
        "Can you please provide your expected salary range?",
        "Desired annual compensation",
        "What is your expected base pay?",
        "What hourly rate are you looking for?",
        "Minimum acceptable salary",
        "Compensation expectations for this role",
        "What is your target total compensation?",
    ],
    "NON_COMPETE": [
        "Do you have a non-compete agreement?",
        "Do you have any contractual or policy restrictions with your current or previous employer that could limit your ability to work for us?",
        "Are you subject to any non-solicitation or non-disclosure agreement that would restrict this role?",
        "Are you bound by any restrictive covenants from a prior employer?",
        "Is there any employment agreement that would prevent you from joining us?",
    ],
    "PREVIOUS_EMPLOYMENT": [
        "Have you ever worked for this company?",
        "Have you ever worked for Nasdaq or any of its subsidiaries or affiliates?",
        "Have you previously been employed by us?",
        "Are you a former employee or contractor of this organization?",
        "Are you a current employee of the company?",
        "Have you previously applied to this company?",
    ],
    "RELOCATION": [
        "Are you willing to relocate?",
        "Would you be open to relocating for this position?",
        "Are you able to move to the job location?",
        "Do you require relocation assistance?",
        "Would you relocate to the city where this job is based?",
    ],
    "WORK_ARRANGEMENT": [
        "Are you willing to work onsite?",
        "Are you willing to report to the office at least 3 days a week?",
        "This is a hybrid role. Are you comfortable coming into the office?",
        "Are you open to remote work?",
        "Can you commute to our office daily?",
        "Are you able to work from our Toronto office three times per week?",
        "This position is fully in-office. Is that okay with you?",
    ],
    "WORK_FROM_LOCATION": [
        "Which state will you be working from?",
        "Please select the location you intend to work from.",
    ],
    "WORK_LOCATION": [
        "Which office location do you prefer?",
        "What time zone are you in?",
    ],
    "BUSINESS_TRAVEL": [
        "Are you willing to travel for work?",
        "This role requires up to 25% travel. Are you comfortable with that?",
        "Are you able to travel occasionally for business?",
    ],
    "TRAVEL_PERCENTAGE": [
        "What percentage of travel are you willing to do?",
        "How much travel are you open to?",
        "Up to what percentage of time can you travel?",
    ],
    "EXTENDED_HOURS": [
        "Are you willing to work overtime?",
        "Can you work evenings and weekends when needed?",
        "Are you available for on-call shifts?",
        "Are you comfortable with rotating night shifts?",
    ],
    "WORK_HOURS": [
        "Please list the days and hours you are available to work.",
        "Which shifts are you available for?",
    ],
    "COMMITMENT_DURATION": [
        "How long can you commit to this position?",
        "How long do you plan to stay in this role?",
    ],
    "AVAILABILITY": [
        "When can you start?",
        "What is your earliest available start date?",
        "Are you available to start immediately?",
        "Are you available for full-time employment?",
        "Are you open to a contract position?",
        "How quickly could you start a new role?",
    ],
    "NOTICE_PERIOD": [
        "What is your notice period?",
        "How many weeks notice do you need to give your current employer?",
    ],
    "BACKGROUND_CHECK": [
        "Are you willing to undergo a background check?",
        "Will you consent to a criminal background and reference check?",
        "Are you willing to complete pre-employment screening?",
    ],
    "DRUG_SCREENING": [
        "Are you willing to take a drug test?",
        "Will you submit to pre-employment drug screening?",
    ],
    "CRIMINAL_RECORD": [
        "Have you ever been convicted of a crime?",
        "Do you have a criminal record?",
        "Have you been convicted of a felony?",
    ],
    "LEGAL_AGE": [
        "Are you at least 18 years of age?",
        "Are you over the age of majority?",
    ],
    "DRIVERS_LICENSE": [
        "Do you have a valid driver's license?",
        "Do you hold a current driving licence?",
    ],
    "EMPLOYEE_REFERRAL": [
        "Were you referred by a current employee?",
        "Did an employee refer you to this position?",
    ],
    "APPLICATION_SOURCE": [
        "How did you hear about this position?",
        "Where did you find this job posting?",
        "How did you learn about us?",
        "Source",
        "How did you come across this job?",
    ],
    "FAMILY_RELATIONSHIP": [
        "Do you have any relatives working for this company?",
        "Is a family member or partner employed here?",
        "Are you related to anyone who works at the company?",
    ],
    "KNOWS_EMPLOYEE": [
        "Do you know anyone who currently works here?",
        "Do you have a personal relationship with any of our employees?",
        "Do you have any friends who work at the company?",
    ],
    "CONTACT_METHOD": [
        "What is your preferred method of contact?",
        "How would you like us to contact you?",
    ],
    "CONFLICT_OF_INTEREST": [
        "Do you have any outside business activities?",
        "Do you have any potential conflicts of interest?",
        "Do you hold a directorship or ownership interest in another business?",
        "Do you have outside employment?",
    ],
    "CONFIDENTIAL_INFO": [
        "Have you been entrusted with confidential information in previous roles?",
    ],
    "GOVERNMENT_OFFICIAL": [
        "Are you or a close relative a government official?",
        "Are you a politically exposed person?",
        "Have you been employed by a government agency in the last two years?",
        "Do you hold, or have you held, a public office or a role at a state-owned company?",
    ],
    "SECURITY_CLEARANCE": [
        "Do you hold an active security clearance?",
        "Are you able to obtain a government security clearance?",
    ],
    "TALENT_POOL": [
        "Would you like to be considered for other roles?",
        "May we keep your application on file and contact you about future opportunities?",
        "Would you like to join our talent community?",
    ],
    "SECURITIES_LICENSE": [
        "Do you currently hold or plan to register any securities licenses or registrations?",
        "Do you hold FINRA Series 7 or 63 licenses?",
    ],
    "REGULATORY_DISCIPLINE": [
        "Have you ever had disciplinary actions or sanctions imposed by FINRA or the SEC?",
        "Have you been sanctioned by a financial regulator or securities exchange?",
    ],
    "EDUCATION_LEVEL": [
        "What is the highest level of education you have completed?",
        "Highest degree obtained",
        "Do you have a bachelor's degree?",
    ],
    "PROFESSIONAL_EXPERIENCE": [
        "How many years of professional experience do you have?",
        "How many years of relevant work experience do you have for this role?",
    ],
    "TECHNOLOGY_EXPERIENCE": [
        "How many years of experience do you have with Java?",
        "How many years have you used React professionally?",
        "Do you have hands-on experience with Kubernetes?",
    ],
    "CURRENT_RESIDENCE": [
        "Where do you currently reside?",
        "Which country do you live in?",
        "Are you currently located in the Greater Toronto Area?",
    ],
    "CURRENTLY_EMPLOYED": [
        "Are you currently employed?",
        "Are you working right now?",
    ],
    "OPEN_ENDED": [
        "Why do you want to work here?",
        "Why are you interested in this role?",
        "Tell us about the product you are most proud of.",
        "Describe a challenging project and how you handled it.",
        "What makes you a great fit for this position?",
        "Tell us about yourself.",
        "Describe your experience with distributed systems.",
        "Is there anything else you would like us to know?",
        "Please share a cover letter.",
        "What would you accomplish in your first 90 days?",
    ],
}

# Wordings JobFiller never answers by guessing (the extension's own rules always decide these): demographics,
# consent and signatures. Embeddings never overrule the rules into or out of these.
RULES_ONLY = {"GENDER", "GENDER_IDENTITY", "SEX", "SEXUAL_ORIENTATION", "LGBTQ_IDENTIFICATION", "RACE_ETHNICITY",
              "HISPANIC_LATINO", "VETERAN_STATUS", "PROTECTED_VETERAN_STATUS", "MILITARY_SERVICE", "DISABILITY_STATUS",
              "VISIBLE_MINORITY", "INDIGENOUS_IDENTIFICATION", "PRONOUNS", "AGE_RANGE", "LEGAL_CONSENT",
              "CONDITIONAL_DETAILS", "REFERRER_NAME"}

# Matches that never replace the rules: essays, and experience questions, whose answers (a number of years) would be
# wrong in an essay box such as "How many years of DevOps experience do you have, and at what scale?".
KEEP_RULES = {"OPEN_ENDED", "PROFESSIONAL_EXPERIENCE", "TECHNOLOGY_EXPERIENCE"}

# The rules' own essay intents, compared with OPEN_ENDED.
RULES_ALIAS = {"MOTIVATION": "OPEN_ENDED", "COMPANY_INTEREST": "OPEN_ENDED"}

# Fixes for wordings that are known to go wrong, checked before the embeddings and always applied (except to the
# RULES_ONLY intents): (pattern, intent). The pattern is searched in the question lowercased with punctuation removed
# (embeddings.normalize). Intent "UNKNOWN" overrules a wrong rules match without naming another, so the question goes
# to JobFiller AI or to the user. Every intent here must be one the extension's question engine knows.
# Example: (r"\bat least 21\b", "UNKNOWN")
CORRECTIONS: list[tuple[str, str]] = []
