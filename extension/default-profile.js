// Bundled default profile: a mock, US-based candidate. Seeded once into chrome.storage.local by background.js; after
// seeding, edits made in the JobFiller window are the source of truth.
(() => {
  const work = (id, title, company, location, startDate, endDate, bullets, technologies, employmentType = 'Full-time') => ({
    id, company, title, employmentType, location, startDate, endDate, current: false,
    description: bullets.join('\n'), bullets, technologies,
  });

  // The bundled starter profile: a made-up, US-based candidate so JobFiller works the moment it's installed. Replace
  // it with your own résumé (onboarding does). Do not submit real applications with it.
  const profile = {
    id: 'mock-alex-morgan',
    name: 'Mock — Alex Morgan',
    firstName: 'Alex', lastName: 'Morgan', preferredName: 'Alex',
    email: 'alex.morgan.mock@example.com',
    phone: '+1 512-555-0142', phoneType: 'Mobile',
    address: '100 Congress Ave', address2: '', postalCode: '78701',
    city: 'Austin', state: 'Texas', country: 'United States',
    jobTitle: 'Senior Data Engineer', currentCompany: 'Northwind Analytics',
    yearsOfExperience: '7', expectedSalary: '', noticePeriod: '2 weeks',
    linkedin: 'https://www.linkedin.com/in/alex-morgan-mock', github: 'https://github.com/alex-morgan-mock', portfolio: '',
    workAuthorized: 'Yes', requiresSponsorship: 'No', willingToRelocate: 'Yes', workLocation: 'Hybrid',
    previouslyEmployed: 'No', previouslyApplied: 'No',
    relativesAtEmployer: 'No', knowsEmployee: 'No', governmentOfficial: 'No', seniorCommercialReferral: 'No', conflictOfInterest: 'No',
    resumeId: '',
    summary: 'MOCK PROFILE. Data engineer with 7 years building batch and streaming pipelines, warehouse models and data platform tooling.',
    technicalSkills: [
      'Languages: Python, SQL, Scala, Go',
      'Data: Apache Spark, Apache Kafka, Airflow, dbt, Snowflake, BigQuery, PostgreSQL',
      'Cloud & DevOps: AWS, Terraform, Docker, Kubernetes, GitHub Actions',
    ],
    certifications: ['AWS Certified Data Engineer – Associate'],
    spokenLanguages: ['English (Native)', 'Spanish (Intermediate)'],
    languages: [
      { language: 'English', fluent: true, overall: 'Native', reading: '', speaking: '', writing: '', listening: '' },
      { language: 'Spanish', fluent: false, overall: 'Intermediate', reading: 'Advanced', speaking: 'Intermediate', writing: 'Beginner', listening: 'Advanced' },
    ],
    projectsText: '',
    historyConfirmed: true,
    historyComplete: true,
    customAnswers: [],
    applicationPreferences: {
      countries: { 'United States': { workAuthorized: true, requiresSponsorship: false, futureSponsorship: false, workPermitRequired: false } },
      compensation: { currency: 'USD', negotiable: true },
      employment: { professionalYears: 7, fullTimeYears: 7, internshipYears: 0 },
    },
    workHistory: [
      work('m1', 'Senior Data Engineer', 'Northwind Analytics', 'Austin, TX', '2022-03', '', [
        'Led migration of nightly batch ETL to streaming pipelines on Kafka and Spark Structured Streaming, cutting data latency from 24 hours to 5 minutes.',
        'Designed dbt models and data contracts for a Snowflake warehouse serving 40+ analysts.',
      ], ['Python', 'Kafka', 'Spark', 'dbt', 'Snowflake', 'Airflow']),
      work('m2', 'Data Engineer', 'Contoso Retail', 'Seattle, WA', '2019-01', '2022-02', [
        'Built Airflow pipelines ingesting point-of-sale data from 300 stores into BigQuery.',
        'Implemented data quality checks that reduced reporting incidents by 60%.',
      ], ['Python', 'Airflow', 'BigQuery', 'Terraform']),
    ],
    education: [{
      id: 'me1', school: 'University of Texas at Austin', degree: 'Master of Science', degreeLevel: 'Master',
      fieldOfStudy: 'Computer Science', location: 'Austin, TX',
      startDate: '2017-09', endDate: '2018-12', gpa: '', description: '', current: false,
    }, {
      id: 'me2', school: 'University of Washington', degree: 'Bachelor of Science', degreeLevel: 'Bachelor',
      fieldOfStudy: 'Statistics', location: 'Seattle, WA',
      startDate: '2013-09', endDate: '2017-06', gpa: '', description: '', current: false,
    }],
  };
  profile.workHistory[0].current = true;

  // seedVersion 2 adds the mock profile; 3 adds language levels to seeded profiles that have none;
  // 4 adds common-question answers (applicationPreferences) underneath any values already set;
  // 5 adds referral answers and marks the bundled work history complete;
  // 6 adds the conflict-of-interest profile fields (No) where unset; 7 adds phoneType where unset;
  // 8 adds the default profile's street address/postal code and previous-employment defaults where unset. Edits are never overwritten.
  // 9 switches the default profile's veteran/military answers from the seeded non-disclosure to No (if still unchanged).
  // 11 copies the default profile's veteran/military answers (No) to the user's other profiles for the same person where unset.
  // 10 moved an older bundled street address (only where unchanged).
  // 12 makes the bundled profile one mock, US-based candidate (existing installs keep every profile they have).
  const api = { profile, profiles: [profile], seedVersion: 12 };
  globalThis.ApplyKitDefaultProfile = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
