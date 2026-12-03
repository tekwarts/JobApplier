// Bundled default profile (Eddie Li resume, Nov 2026). Seeded once into chrome.storage.local
// by background.js; after seeding, edits made in the options page are the source of truth.
(() => {
  const work = (id, title, company, location, startDate, endDate, bullets, technologies, employmentType = 'Full-time') => ({
    id, company, title, employmentType, location, startDate, endDate, current: false,
    description: bullets.join('\n'), bullets, technologies,
  });

  const profile = {
    id: 'default-eddie-li',
    name: 'Eddie Li',
    firstName: 'Eddie',
    lastName: 'Li',
    preferredName: 'Eddie',
    email: 'eddie.li.cs@gmail.com',
    phone: '+1 437-889-9598', phoneType: 'Mobile',
    address: '33 Charles St E', address2: '', postalCode: 'M4Y 0A2',
    city: 'Toronto', state: 'Ontario', country: 'Canada',
    jobTitle: 'AI Full Stack Engineer',
    previouslyEmployed: 'No', previouslyApplied: 'No',
    currentCompany: 'TaskUp',
    yearsOfExperience: '5',
    expectedSalary: '', noticePeriod: '',
    linkedin: '', github: '', portfolio: '',
    workAuthorized: 'Yes',
    requiresSponsorship: 'No',
    willingToRelocate: '', workLocation: '',
    relativesAtEmployer: 'No', knowsEmployee: 'No', governmentOfficial: 'No', seniorCommercialReferral: 'No', conflictOfInterest: 'No',
    resumeId: '',
    summary: 'AI / full stack engineer with 5+ years building LLM applications (RAG, LangGraph agents, LLMOps) and scalable backend microservices. Canadian Permanent Resident – no sponsorship required. English (C1), French (C1).',
    technicalSkills: [
      'Languages: Python, Java, JavaScript, TypeScript, SQL, HTML, CSS',
      'AI & LLM: PyTorch, Deep Learning, LLM APIs, RAG, LangChain, LangGraph, LangSmith, AI Agents, MCP',
      'LLMOps: Fine-tuning, LLM Evaluation, Observability, Prompt Engineering, Token Optimization',
      'Backend & Frontend: FastAPI, Pydantic, Spring Boot, Spring Data JPA, Node.js, Express.js, React.js',
      'Cloud & DevOps: AWS, Google Cloud Platform (GCP), Azure, Kubernetes, Docker, CI/CD',
      'Databases & Retrieval: PostgreSQL, pgvector, Pinecone, MySQL, Redis, MongoDB, DynamoDB, Elasticsearch',
      'Microservices & Messaging: Apache Kafka',
    ],
    certifications: [],
    spokenLanguages: ['English (Advanced)', 'French (Advanced)'],
    // Resume lists English C1 and French C1; edit levels per skill in the profile page.
    languages: [
      { language: 'English', fluent: true, overall: 'Advanced', reading: '', speaking: '', writing: '', listening: '' },
      { language: 'French', fluent: true, overall: 'Advanced', reading: '', speaking: '', writing: '', listening: '' },
    ],
    projectsText: '',
    historyConfirmed: true,
    historyComplete: true,
    customAnswers: [],
    // Answers to common screening questions (profile-specific; editable under Preferences → this profile).
    // Technology years are the union of dated roles whose tech list includes the tool; tools not in any role stay unset.
    // Salary, AI coding tools, driver's licence and criminal-record answers are deliberately left unset for manual review.
    applicationPreferences: {
      countries: {
        Canada: { immigrationStatus: 'Permanent Resident', workAuthorized: true, requiresSponsorship: false, futureSponsorship: false, workPermitRequired: false },
        'United States': { immigrationStatus: 'Not a US citizen or green-card holder', workAuthorized: false, requiresSponsorship: true, futureSponsorship: true, workPermitRequired: true },
      },
      // No military service: veteran questions answer No; other optional demographics are not disclosed.
      demographics: Object.fromEntries([['VETERAN_STATUS','No'],['PROTECTED_VETERAN_STATUS','No'],['MILITARY_SERVICE','No'],...['DISABILITY_STATUS','RACE_ETHNICITY','HISPANIC_LATINO','VISIBLE_MINORITY','INDIGENOUS_IDENTIFICATION','PRONOUNS','AGE_RANGE'].map(k => [k, 'non-disclosure'])]),
      compensation: { currency: 'CAD', negotiable: true },
      employment: {
        willingToRelocate: true, preferredOffice: 'Toronto, ON', onsite: true, hybrid: true, remote: true, commuting: true,
        businessTravel: true, travelPercentage: 25, overtime: true, onCall: true, weekends: true, shiftWork: false,
        applicationSource: 'LinkedIn', referredByEmployee: false, nonCompete: 'No', securityClearance: 'No',
        professionalYears: 5, fullTimeYears: 5, internshipYears: 0, backendYears: 5, frontendYears: 2.3, fullStackYears: 5, aiYears: 2.2,
      },
      availability: {
        immediate: true, noticePeriod: 'Immediately', fullTime: true, partTime: false, contract: true,
        backgroundCheck: true, drugScreening: true, referenceCheck: true,
      },
      eligibility: { legalAge: true },
      technicalExperience: {
        Python: { years: 2.2 }, Java: { years: 0.7 }, JavaScript: { years: 2.3 }, TypeScript: { years: 2.3 }, 'Spring Boot': { years: 0.7 },
        'Node.js': { years: 2.3 }, 'Express.js': { years: 2.3 }, React: { years: 2.3 }, FastAPI: { years: 2.2 }, PostgreSQL: { years: 3 },
        MySQL: { years: 3 }, MongoDB: { years: 3 }, Redis: { years: 0.7 }, Kafka: { years: 0.7 }, Elasticsearch: { years: 0.7 },
        LLMs: { years: 2.2 }, RAG: { years: 2.2 }, LangChain: { years: 2.2 }, LangGraph: { years: 2.2 }, 'AI Agents': { years: 2.2 },
      },
    },
    workHistory: [
      work('w1', 'AI Full Stack Engineer', 'TaskUp', 'Toronto, Canada', '2026-09', '2026-11', [
        'Developed an AI-powered task planning platform using Python, FastAPI, LangChain, and LLM APIs, automating task decomposition, personalized scheduling, and productivity analysis based on historical activity.',
        'Designed stateful LangGraph-based agentic workflows using Groq LLM APIs, tool calling, and Pydantic structured outputs, implementing output validation and AI guardrails to improve workflow reliability.',
        'Implemented Retrieval-Augmented Generation (RAG) using Pinecone, Cohere embeddings, and PostgreSQL, integrating LangSmith for LLM evaluation, execution tracing, latency monitoring, and token usage analysis, and deployed containerized AI services on Google Cloud.',
      ], ['Python', 'FastAPI', 'LangChain', 'LangGraph', 'Groq', 'Pydantic', 'Pinecone', 'Cohere', 'PostgreSQL', 'LangSmith', 'Google Cloud'], 'Contract'),
      work('w2', 'AI Engineer', 'Ruiting Tech', 'Shanghai, China', '2024-08', '2026-08', [
        'Developed a production-oriented AI-powered property intelligence service using Python, FastAPI, LangChain, and LLM APIs, generating property descriptions and structured summaries, with prompt optimization and token usage management.',
        'Implemented Retrieval-Augmented Generation (RAG) using PostgreSQL, pgvector, and vector embeddings, optimizing semantic retrieval, evaluating retrieval relevance and response groundedness, and mitigating LLM hallucinations.',
        'Designed and orchestrated agentic AI workflows using LangGraph, implementing stateful agents, tool calling, conditional routing, error handling, and automated testing using Pytest to ensure reliable multi-step property management operations.',
      ], ['Python', 'FastAPI', 'LangChain', 'LangGraph', 'PostgreSQL', 'pgvector', 'Pytest']),
      work('w3', 'Software Engineer II', 'Ruiting Tech', 'Shanghai, China', '2023-11', '2024-07', [
        'Developed scalable property management microservices using Java, Spring Boot, Spring Data JPA, and Hibernate, implementing RESTful APIs for property listings, reservations, leasing, and inventory management.',
        'Optimized Elasticsearch index mappings, query execution, and filtering strategies for multi-dimensional property searches, reducing search latency by 35% under high-volume workloads.',
        'Built event-driven data synchronization pipelines using Apache Kafka, integrating MongoDB property metadata with Elasticsearch through idempotent consumers, retries, and asynchronous indexing.',
        'Implemented distributed concurrency control using Redis, MySQL, PostgreSQL, and optimistic locking, maintaining reservation consistency under concurrent requests.',
      ], ['Java', 'Spring Boot', 'Spring Data JPA', 'Hibernate', 'Elasticsearch', 'Apache Kafka', 'MongoDB', 'Redis', 'MySQL', 'PostgreSQL']),
      work('w4', 'Software Engineer I', 'Ruiting Tech', 'Shanghai, China', '2021-07', '2023-10', [
        'Developed an internal property management website using Node.js, Express.js, React, and TypeScript, enabling operations teams to manage property listings, reservations, and leasing workflows.',
        'Designed and implemented RESTful APIs using Node.js and Express.js, integrating MySQL and MongoDB for property records, user accounts, and reservation management.',
        'Built responsive administrative dashboards using React, TypeScript, and Tailwind CSS, implementing reusable UI components, dynamic property search filters, and interactive management interfaces.',
      ], ['Node.js', 'Express.js', 'React', 'TypeScript', 'MySQL', 'MongoDB', 'Tailwind CSS']),
    ],
    education: [{
      id: 'e1', school: 'Shanghai University', degree: 'Bachelor of Engineering', degreeLevel: 'Bachelor',
      fieldOfStudy: 'Information Engineering', location: 'Shanghai, China',
      startDate: '2017-09', endDate: '2021-07', gpa: '', description: '', current: false,
    }],
  };

  // Fictional second profile for testing profile switching. Do not submit real applications with it.
  const mock = {
    id: 'mock-alex-morgan',
    name: 'Mock — Alex Morgan',
    firstName: 'Alex', lastName: 'Morgan', preferredName: 'Alex',
    email: 'alex.morgan.mock@example.com',
    phone: '+1 416-555-0142', phoneType: 'Mobile',
    address: '100 Example Street', address2: '', postalCode: 'M5V 0A1',
    city: 'Toronto', state: 'Ontario', country: 'Canada',
    jobTitle: 'Senior Data Engineer', currentCompany: 'Northwind Analytics',
    yearsOfExperience: '7', expectedSalary: '', noticePeriod: '2 weeks',
    linkedin: 'https://www.linkedin.com/in/alex-morgan-mock', github: 'https://github.com/alex-morgan-mock', portfolio: '',
    workAuthorized: 'Yes', requiresSponsorship: 'No', willingToRelocate: 'No', workLocation: 'Hybrid',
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
    historyComplete: false,
    customAnswers: [],
    workHistory: [
      work('m1', 'Senior Data Engineer', 'Northwind Analytics', 'Toronto, Canada', '2022-03', '', [
        'Led migration of nightly batch ETL to streaming pipelines on Kafka and Spark Structured Streaming, cutting data latency from 24 hours to 5 minutes.',
        'Designed dbt models and data contracts for a Snowflake warehouse serving 40+ analysts.',
      ], ['Python', 'Kafka', 'Spark', 'dbt', 'Snowflake', 'Airflow']),
      work('m2', 'Data Engineer', 'Contoso Retail', 'Vancouver, Canada', '2019-01', '2022-02', [
        'Built Airflow pipelines ingesting point-of-sale data from 300 stores into BigQuery.',
        'Implemented data quality checks that reduced reporting incidents by 60%.',
      ], ['Python', 'Airflow', 'BigQuery', 'Terraform']),
    ],
    education: [{
      id: 'me1', school: 'University of Toronto', degree: 'Master of Science', degreeLevel: 'Master',
      fieldOfStudy: 'Computer Science', location: 'Toronto, Canada',
      startDate: '2017-09', endDate: '2018-12', gpa: '', description: '', current: false,
    }, {
      id: 'me2', school: 'University of British Columbia', degree: 'Bachelor of Science', degreeLevel: 'Bachelor',
      fieldOfStudy: 'Statistics', location: 'Vancouver, Canada',
      startDate: '2013-09', endDate: '2017-05', gpa: '', description: '', current: false,
    }],
  };
  mock.workHistory[0].current = true;

  // seedVersion 2 adds the mock profile; 3 adds language levels to seeded profiles that have none;
  // 4 adds common-question answers (applicationPreferences) underneath any values already set;
  // 5 adds referral answers and marks the bundled work history complete;
  // 6 adds the conflict-of-interest profile fields (No) where unset; 7 adds phoneType where unset;
  // 8 adds the default profile's street address/postal code and previous-employment defaults where unset. Edits are never overwritten.
  // 9 switches the default profile's veteran/military answers from the seeded non-disclosure to No (if still unchanged).
  // 11 copies the default profile's veteran/military answers (No) to the user's other profiles for the same person where unset.
  // 10 moves the default profile's street address to 33 Charles St E, M4Y 0A2 (only if the old bundled address is unchanged).
  const api = { profile, profiles: [profile, mock], seedVersion: 11 };
  globalThis.ApplyKitDefaultProfile = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
