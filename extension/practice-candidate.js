// The practice candidate: a made-up Operations Manager used only on the onboarding's practice application
// (practice.html), so a first-time user sees JobFiller work before giving it their own résumé. Never stored with
// the user's profiles. The résumé file is practice/Sam-Rivera-Resume.pdf (same facts).
(() => {
  const profile = {
    id: 'practice-sam-rivera', name: 'Practice — Sam Rivera', displayName: 'Practice',
    firstName: 'Sam', lastName: 'Rivera', preferredName: 'Sam',
    email: 'sam.rivera.practice@example.com', phone: '+1 416-555-0187', phoneType: 'Mobile',
    address: '200 Example Avenue', address2: '', postalCode: 'M5V 2T6', city: 'Toronto', state: 'Ontario', country: 'Canada',
    jobTitle: 'Operations Manager', currentCompany: 'Harbor Fresh Distribution', yearsOfExperience: '8',
    expectedSalary: '98000', noticePeriod: '3 weeks',
    linkedin: 'https://www.linkedin.com/in/sam-rivera-practice', github: '', portfolio: '',
    workAuthorized: 'Yes', requiresSponsorship: 'No', willingToRelocate: 'No', workLocation: 'Hybrid',
    previouslyEmployed: 'No', previouslyApplied: 'No', relativesAtEmployer: 'No', knowsEmployee: 'No', governmentOfficial: 'No', seniorCommercialReferral: 'No', conflictOfInterest: 'No',
    resumeId: 'practice-sam-rivera-resume',
    summary: 'Operations manager with 8 years running warehouse and fulfillment operations for grocery and consumer-goods distribution.',
    technicalSkills: ['Lean Six Sigma', 'Manhattan WMS', 'S&OP planning', 'Vendor management', 'Budgeting and forecasting', 'Excel', 'Power BI', 'Workforce scheduling'],
    certifications: ['Lean Six Sigma Green Belt', 'APICS CSCP'],
    spokenLanguages: ['English (Native)'], languages: [{ language: 'English', fluent: true, overall: 'Native', reading: '', speaking: '', writing: '', listening: '' }],
    historyConfirmed: true, historyComplete: true, customAnswers: [],
    workHistory: [
      { id: 'p1', company: 'Harbor Fresh Distribution', title: 'Operations Manager', employmentType: 'Full-time', location: 'Toronto, Canada', startDate: '2021-03', endDate: '', current: true,
        description: 'Lead a 45-person fulfillment team across two shifts in a 120,000 sq ft grocery warehouse.\nCut order cycle time 32% by redesigning pick paths and rolling out Manhattan WMS.\nRaised on-time delivery from 91% to 98.5% for 300+ independent grocery stores.\nOwn a $6.2M annual operating budget; reduced overtime spend 18% year over year.' },
      { id: 'p2', company: 'Maple Leaf Logistics', title: 'Operations Supervisor', employmentType: 'Full-time', location: 'Mississauga, Canada', startDate: '2017-06', endDate: '2021-02', current: false,
        description: 'Supervised 20 associates in inbound receiving and inventory control.\nRan a Lean Six Sigma program that saved $380K a year; inventory accuracy reached 99.6%.\nTrained 12 team leads and wrote the site safety onboarding program.' },
    ],
    education: [{ id: 'pe1', school: 'York University', degree: 'Bachelor of Commerce', degreeLevel: 'Bachelor', fieldOfStudy: 'Supply Chain Management', location: 'Toronto, Canada', startDate: '2013-09', endDate: '2017-05', current: false, gpa: '', description: '' }],
  };
  const resume = { id: 'practice-sam-rivera-resume', name: 'Sam-Rivera-Resume.pdf', type: 'application/pdf', path: 'practice/Sam-Rivera-Resume.pdf' };
  const api = { profile, resume };
  globalThis.ApplyKitPracticeCandidate = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
