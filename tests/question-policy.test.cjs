const {test}=require('node:test');const assert=require('node:assert/strict');
const policy=require('../extension/application-policy.js');const q=require('../extension/question-engine.js');
const yesno=['Yes','No'];
for(const question of ['Do you require work permit sponsorship in the United States?','Will you now or in the future require sponsorship for employment?','Will you now or in the future require sponsorship?'])test('US sponsorship defaults to No: '+question,()=>{const r=q.resolve(question,yesno,{}, {country:'United States'});assert.equal(r.resolvedAnswer,'No');assert.equal(r.manualReview,false);});
for(const question of ['Are you legally authorized to work in the United States?','Are you legally authorized to work in the United States without sponsorship now or in the future?','Are you authorised to work in the country in which this role is located?'])test('US authorization defaults to Yes: '+question,()=>assert.equal(q.resolve(question,yesno,{}, {country:'United States'}).resolvedAnswer,'Yes'));
for(const country of [null,'Canada','United Kingdom'])test('US answers are not applied to '+country,()=>{const r=q.resolve('Will you now or in the future require sponsorship?',yesno,{}, {country});assert.equal(r.resolvedAnswer,null);assert.equal(r.manualReview,true);});
const privateQuestions=['What is your gender identity?','What is your gender?','How would you describe your gender identity?','How would you describe your sexual orientation?','Do you consider yourself a member of the 2SLGBTQIA+ community?','Sex'];
const privateOptions=['Prefer not to answer','Prefer not to say','Decline to answer','Decline to self-identify','I do not wish to answer','I do not wish to disclose','I choose not to disclose','I do not wish to self-identify','Undisclosed'];
for(const question of privateQuestions)for(const option of privateOptions)test(question+' → '+option,()=>{const r=q.resolve(question,['Male','Female',option],{customAnswers:[{question,answer:'Male'}]});assert.equal(r.matchingAvailableOption,option);assert.equal(r.source,'mandatory-non-disclosure');assert.equal(r.manualReview,false);});
test('mandatory nondisclosure leaves a missing option unanswered',()=>{const r=q.resolve('What is your gender?',['Male','Female']);assert.equal(r.manualReview,true);assert.equal(r.matchingAvailableOption,null);});
test('veteran and protected veteran are separate facts; defaults never pick Yes or No',()=>{const p={applicationPreferences:{demographics:{VETERAN_STATUS:'No'}}};assert.equal(q.resolve('Are you a veteran?',yesno,p).resolvedAnswer,'No');const r=q.resolve('Protected veteran status',yesno,p);assert.equal(r.matchingAvailableOption,null);assert.notEqual(r.resolvedAnswer,'No');assert.equal(q.resolve('Protected veteran status',['Yes','No','I prefer not to answer'],p).matchingAvailableOption,'I prefer not to answer');})
test('disability defaults to non-disclosure and never selects Yes or No by itself',()=>{assert.equal(q.resolve('Do you have a disability?',yesno).matchingAvailableOption,null);assert.equal(q.resolve('Do you have a disability?',['Yes','No','Decline to answer']).matchingAvailableOption,'Decline to answer');assert.equal(q.resolve('Do you have a disability?',yesno,{applicationPreferences:{demographics:{DISABILITY_STATUS:'No'}}}).resolvedAnswer,'No');})
test('salary uses the level default (mid without a title); relocation and screening use editable defaults that the user can clear',()=>{assert.equal(q.resolve('What are your base salary expectations?').resolvedAnswer,'85000');for(const [question,path] of [['Are you willing to relocate?',{employment:{willingToRelocate:null}}],['Are you willing to complete a pre-employment drug/background check?',{availability:{drugScreening:null,backgroundCheck:null}}]]){assert.equal(q.resolve(question,yesno).resolvedAnswer,'Yes');assert.equal(q.resolve(question,yesno,{applicationPreferences:path}).resolvedAnswer,null,'a cleared default is not answered');}})
test('salary categories use independently configured figures',()=>{const p={applicationPreferences:{compensation:{annualBaseSalary:150000,hourlyRate:110,totalCompensation:190000}}};assert.equal(q.resolve('What are your base salary expectations?',[],p).resolvedAnswer,'150000');assert.equal(q.resolve('What is your hourly contract rate?',[],p).resolvedAnswer,'110');assert.equal(q.resolve('Expected total compensation?',[],p).resolvedAnswer,'190000');});
test('overlapping confirmed jobs are counted once',()=>{assert.equal(q.professionalYears([{startDate:'2020-01',endDate:'2021-12'},{startDate:'2021-01',endDate:'2022-12'}],new Date('2026-11-26')),3);assert.equal(q.professionalYears([{startDate:'2020',endDate:'2023'}]),null);});
test('technology skills do not imply professional duration',()=>{const p={technicalSkills:['Java'],workHistory:[{startDate:'2020-01',current:true,description:'Used Java once'}]};assert.equal(q.resolve('How many years of Java experience do you have?',[],p).resolvedAnswer,null);assert.equal(q.resolve('How many years of Java experience do you have?',[],{...p,applicationPreferences:{technicalExperience:{Java:{years:2.5}}}}).resolvedAnswer,'2.5');});
test('legal authorizations stay manual when auto-consent is turned off, even with an exact answer',()=>{const question='I authorize a background check and agree to these terms';assert.equal(q.resolve(question,['Yes'],{customAnswers:[{question,answer:'Yes'}]},{preferences:{automatic:{autoConsent:false}}}).resolvedAnswer,null);});
test('auto-consent (default on) accepts acknowledgements but never signatures',()=>{
 const consent=q.resolve('Yes, I have read and consent to the above.*');assert.equal(consent.intent,'LEGAL_CONSENT');assert.equal(consent.resolvedAnswer,'Yes');assert.equal(consent.manualReview,false);
 assert.equal(q.resolve('Do you consent to the privacy policy?',['I agree','I do not agree']).matchingAvailableOption,'I agree');
 assert.equal(q.resolve('Please type your full name as your electronic signature to certify').manualReview,true);
});
test('company absence is not evidence of never having worked there',()=>{assert.equal(q.resolve('Have you ever worked at Gopuff?',yesno,{historyConfirmed:true,workHistory:[{company:'Other'}]},{company:'Gopuff'}).resolvedAnswer,null);assert.equal(q.resolve('Have you ever worked at Gopuff?',yesno,{historyConfirmed:true,historyComplete:true,workHistory:[{company:'Other'}]},{company:'Gopuff'}).resolvedAnswer,'No');});
test('preference merges do not mutate defaults or accept prototype pollution keys',()=>{const a=policy.defaults();const b=policy.merge(a,JSON.parse('{"__proto__":{"polluted":true},"location":{"city":"Ottawa"}}'));assert.equal(a.location.city,undefined);assert.equal(a.location.country,'United States');assert.equal(b.location.city,'Ottawa');assert.equal({}.polluted,undefined);});

test('null facts, combined sponsorship and legal authorization remain conservative',()=>{
 const Q=require('../extension/question-engine.js');
 const p={applicationPreferences:{countries:{Canada:{workAuthorized:null,requiresSponsorship:false,futureSponsorship:false}},availability:{backgroundCheck:null,drugScreening:true}}};
 assert.equal(Q.resolve('Can you work without sponsorship in Canada?',[],p).manualReview,true);
 assert.equal(Q.resolve('Are you willing to complete a drug/background check?',[],p).manualReview,true);
 assert.equal(Q.resolve('Do you authorize a background check?',[],p).intent,'LEGAL_CONSENT');
 assert.equal(Q.resolve('Will you now or in the future require sponsorship in Canada?',[],{applicationPreferences:{countries:{Canada:{requiresSponsorship:true,futureSponsorship:false}}}}).resolvedAnswer,'Yes');
 assert.equal(Q.resolve('Are you legally authorized to work in Canada or the US?',[],{}, {country:'Canada'}).manualReview,true);
});
test('country-scoped confirmed rules outrank general rules without dropping global answers',()=>{
 const Q=require('../extension/question-engine.js');
 const context={country:'Canada',preferences:{answers:[{question:'Are you willing to relocate?',answer:'No'},{question:'Are you willing to relocate?',answer:'Yes',country:'Canada'}]}};
 const profile={id:'backend',applicationPreferences:{answers:[{question:'Which office?',answer:'Toronto'}]}};
 assert.equal(Q.resolve('Are you willing to relocate?',[],profile,context).resolvedAnswer,'Yes');
 assert.equal(Q.resolve('Which office?',[],profile,context).resolvedAnswer,'Toronto');
});
test('negated authorization wording reverses the affirmative US default',()=>{
 assert.equal(q.resolve('Are you not legally authorized to work in the United States?',yesno).resolvedAnswer,'No');
 assert.equal(q.resolve('Will you not require sponsorship in the United States?',yesno).resolvedAnswer,'Yes');
});
test('existing user-entered scalar preferences remain usable after upgrade',()=>{
 const p={noticePeriod:'Two weeks',expectedSalary:'150000 CAD',yearsOfExperience:'4',willingToRelocate:'No',country:'Canada',workAuthorized:'Yes',requiresSponsorship:'No'};
 assert.equal(q.resolve('What is your notice period?',[],p).resolvedAnswer,'Two weeks');
 assert.equal(q.resolve('What are your salary expectations?',[],p).resolvedAnswer,'150000 CAD');
 assert.equal(q.resolve('Are you willing to relocate?',yesno,p).resolvedAnswer,'No');
 assert.equal(q.resolve('How much professional software development experience do you have?',[],p).resolvedAnswer,'4');
 assert.equal(q.resolve('Are you authorized to work in the US?',yesno,p).resolvedAnswer,'Yes','the US default applies');
 assert.equal(q.resolve('Are you authorized to work in the UK?',yesno,p).manualReview,true);
});

test('bundled profile answers common screening questions',()=>{
 const seed=require('../extension/default-profile.js'),p=seed.profile,ctx={country:'United States',today:'2026-11-27'};
 const r=(question,options=[],c={})=>q.resolve(question,options,p,{...ctx,...c});
 assert.equal(r('Do you require visa sponsorship?',yesno).matchingAvailableOption,'No');
 assert.equal(r('Will you now or in the future require sponsorship to work in the US?',yesno).matchingAvailableOption,'No');
 assert.equal(r('Are you legally authorized to work in the United States?',yesno).matchingAvailableOption,'Yes');
 assert.equal(r('Are you willing to travel?',yesno).matchingAvailableOption,'Yes');
 assert.equal(r('What percentage of travel are you comfortable with?',['0%','Up to 25%','Up to 50%','75%+']).matchingAvailableOption,'Up to 25%');
 assert.equal(r('Are you at least 18 years of age?',yesno).matchingAvailableOption,'Yes');
 assert.equal(r('Are you willing to work in a hybrid environment?',yesno).matchingAvailableOption,'Yes');
 assert.equal(r('Are you open to relocation?',yesno).matchingAvailableOption,'Yes');
 assert.equal(r('What is your notice period?',['Immediately','2 weeks','1 month']).matchingAvailableOption,'2 weeks');
 assert.equal(r('Are you willing to undergo a background check?',yesno).matchingAvailableOption,'Yes');
 assert.equal(r('Do you have a disability?',['Yes','No','I do not wish to answer']).matchingAvailableOption,'I do not wish to answer');
 assert.equal(r('Have you ever been convicted of a criminal offence?',yesno).matchingAvailableOption,'No');
 assert.equal(r("Do you have a valid driver's license?",yesno).matchingAvailableOption,'Yes');
 assert.equal(r('What are your salary expectations?').source,'level-salary-default');
});

test('Workday bank screening questions with footnotes resolve from the bundled profile',()=>{
 const seed=require('../extension/default-profile.js'),questions=require('./citi-questions.json');
 const answers=questions.map(t=>q.resolve(t,['Yes','No'],seed.profile,{country:'United States',company:'citi'}));
 assert.deepEqual(answers.map(r=>r.intent),['WORK_AUTHORIZATION','FAMILY_RELATIONSHIP','PREVIOUS_EMPLOYMENT','GOVERNMENT_OFFICIAL','SENIOR_COMMERCIAL','FUTURE_SPONSORSHIP']);
 assert.deepEqual(answers.map(r=>r.matchingAvailableOption),['Yes','No','No','No','No','No']);
 // Without a known job country, authorization stays manual.
 assert.equal(q.resolve(questions[0],['Yes','No'],seed.profile,{company:'citi'}).manualReview,true);
});
test('a company named in the question is checked against history, not the hiring employer',()=>{
 const p={historyConfirmed:true,historyComplete:true,workHistory:[{company:'KPMG Canada',startDate:'2020-01',endDate:'2022-01'}]};
 assert.equal(q.resolve('Have you ever been employed by KPMG LLP or its affiliates?',['Yes','No'],p,{company:'citi'}).matchingAvailableOption,'Yes');
 assert.equal(q.resolve('Have you ever been employed by Deloitte?',['Yes','No'],p,{company:'citi'}).matchingAvailableOption,'No');
 assert.equal(q.resolve('Have you ever been employed by us?',['Yes','No'],{...p,historyComplete:false},{company:'citi'}).manualReview,true);
});
test('employer-specific relatives and referral facts override profile defaults',()=>{
 const p={applicationPreferences:{employment:{relativesAtEmployer:false,referredByEmployee:false}}};
 assert.equal(q.resolve('Do you have any relatives working for Citi?',['Yes','No'],p,{company:'citi'}).matchingAvailableOption,'No');
 assert.equal(q.resolve('Were you referred by an employee?',['Yes','No'],p,{company:'citi',preferences:{companies:{citi:{referral:true}}}}).matchingAvailableOption,'Yes');
});
test('Workday application steps take the job country from the URL slug and remember it',()=>{
 globalThis.ApplyKitQuestions=q;const ctx=require('../extension/page-context.js');const store=new Map();
 globalThis.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const doc={querySelectorAll:()=>[],querySelector:()=>null,title:''};
 const at=href=>{const u=new URL(href);return {href,hostname:u.hostname,pathname:u.pathname};};
 const first=ctx.fromDocument(doc,at('https://citi.wd5.myworkdayjobs.com/en-US/2/job/Mississauga-Ontario-Canada/Software-Engineer_25881234/apply/applyManually'));
 assert.equal(first.country,'Canada');assert.equal(first.company,'CITI');
 assert.equal(ctx.fromDocument(doc,at('https://x.wd1.myworkdayjobs.com/job/Irving-Texas/Engineer_1')).country,'United States');
 delete globalThis.sessionStorage;
});

const conflictQuestions={
 FAMILY_RELATIONSHIP:['Do you have any relatives currently working for Citi?','Are you related to anyone employed by RBC?','Do you have a family member who works at this company?','Is your spouse or partner employed by TD Bank?','Do you have any immediate family working at Scotiabank or its subsidiaries?','Are any of your relatives part of our senior management?'],
 KNOWS_EMPLOYEE:['Do you know anyone working at Citi?','Do you know anyone who currently works at Shopify?','Do you know any current employees of the company?','Do you have a personal relationship with any employee of BMO?','Are you friends with anyone at Google?'],
 CONFLICT_OF_INTEREST:['Do you have any potential conflicts of interest?','Do you have any outside business activities?','Do you hold a financial interest in a competitor, supplier or client?'],
 GOVERNMENT_OFFICIAL:['Are you a politically exposed person?','Are you a relative of a current Government Official?'],
};
for(const [intent,list] of Object.entries(conflictQuestions))for(const question of list)test('conflict-of-interest '+intent+': '+question,()=>{
 const seed=require('../extension/default-profile.js');const r=q.resolve(question,['Yes','No'],seed.profile,{company:'citi'});
 assert.equal(r.intent,intent);assert.equal(r.matchingAvailableOption,'No');
});
test('profile-editor conflict answers override bundled preferences and employer JSON overrides both',()=>{
 const seed=require('../extension/default-profile.js');
 assert.equal(q.resolve('Do you know anyone working at Citi?',['Yes','No'],{...seed.profile,knowsEmployee:'Yes'},{company:'citi'}).matchingAvailableOption,'Yes');
 assert.equal(q.resolve('Do you have any relatives working for Citi?',['Yes','No'],seed.profile,{company:'citi',preferences:{companies:{citi:{familyRelationship:true}}}}).matchingAvailableOption,'Yes');
 assert.equal(q.resolve('Do you know anyone working at Citi?',['Yes','No'],{},{company:'citi'}).matchingAvailableOption,'No','defaults to No');
});
test('previous employment defaults to the configurable profile answer; work history still wins',()=>{
 const base={historyConfirmed:true,historyComplete:false,workHistory:[{company:'Ruiting Tech'}],previouslyEmployed:'No',previouslyApplied:'No'};
 const r=(question,p=base,c={company:'citi'})=>q.resolve(question,['Yes','No'],p,c).matchingAvailableOption;
 assert.equal(r('Have you ever been employed by Citi or any of its predecessor companies?'),'No');
 assert.equal(r('Have you ever been employeed by KPMG LLP?'),'No');
 assert.equal(r('Have you ever worked for Ruiting Tech?'),'Yes');
 assert.equal(r('Have you previously applied to Citi?'),'No');
 assert.equal(r('Have you ever been employed by Citi?',{...base,previouslyEmployed:'Yes'}),'Yes');
 assert.equal(r('Have you ever been employed by Citi?',{...base,previouslyEmployed:''}),null);
 assert.equal(r('Have you ever been employed by Citi?',base,{company:'citi',preferences:{companies:{citi:{previouslyEmployed:true}}}}),'Yes');
});
test('military service defaults to No; veteran self-identification to prefer not to say',()=>{
 const p=require('../extension/default-profile.js').profile;
 const r=(question,options=['Yes','No'])=>q.resolve(question,options,p,{company:'citi'});
 const armed=r('Are you serving, or have you ever served in the Armed Forces of the United States of America (to include active duty, Reserves, or National Guard)?*');
 assert.equal(armed.intent,'MILITARY_SERVICE');assert.equal(armed.matchingAvailableOption,'No');
 assert.equal(q.resolve('Have you served in the military?',['Yes','No'],p,{preferences:{demographics:{MILITARY_SERVICE:true}}}).matchingAvailableOption,'Yes');
 assert.equal(r('Are you a veteran?',['Yes','No','I prefer not to answer']).matchingAvailableOption,'I prefer not to answer');
 assert.equal(r('Protected veteran status',['I identify as one or more of the classifications of protected veteran','I am not a protected veteran','I do not wish to self-identify']).matchingAvailableOption,'I do not wish to self-identify');
});
test('Workday country-qualified self-identification options match',()=>{
 const p=require('../extension/default-profile.js').profile;
 const options=["No, I don't have a disability (Canada)",'Prefer Not to Say (Canada)','Yes, I have a disability (or previously had a disability) (Canada)'];
 assert.equal(q.resolve('Disability',options,p).matchingAvailableOption,'Prefer Not to Say (Canada)');
 assert.equal(q.resolve('Sex',['Female','Male'],p).manualReview,true);
});

// Observed live on Ashby (Klue, 2026-12-01).
test('"authorization to work" and in-office attendance questions are recognized', () => {
  const Q = require('../extension/question-engine.js');
  assert.equal(Q.classify('Do you currently have authorization to work in Canada?'), 'WORK_AUTHORIZATION');
  assert.equal(Q.classify('Are you able to come into our Toronto office 3 times per week? Our address is 111 Peter St, Toronto, ON'), 'WORK_ARRANGEMENT');
  assert.equal(Q.classify('Which office would you like to work in?'), 'UNKNOWN');
});
test('refusal options are recognized in their common wordings, but self-describe is not a refusal', () => {
  const Q = require('../extension/question-engine.js');
  for (const option of ['Prefer not to say', 'Prefer not to share this information', "I don't wish to answer", 'I prefer not to disclose', 'Decline to self-identify']) assert.equal(Q.isNonDisclosure(option), true, option);
  for (const option of ['Prefer not to self-describe', 'Man', 'No']) assert.equal(Q.isNonDisclosure(option), false, option);
});
test('technology yes/no questions answer Yes only from profile evidence, never No', () => {
  const Q = require('../extension/question-engine.js'), P = require('../extension/application-policy.js');
  const profile = { technicalSkills: ['Python', 'Retrieval-augmented generation (RAG)'], workHistory: [{ title: 'ML Engineer', description: 'Shipped LLM features' }] };
  const ask = q => Q.resolve(q, ['Yes', 'No'], profile, { country: 'Canada', preferences: P.effective(P.defaults(), profile) });
  assert.equal(ask('Do you have hands-on RAG experience?').resolvedAnswer, 'Yes');
  assert.equal(ask("Do you have experience building with LLM's?").resolvedAnswer, 'Yes');
  assert.equal(ask('Do you have Kubernetes experience?').manualReview, true);
  assert.equal(ask('How many years of RAG experience do you have?').manualReview, true);
});

test('job level comes from the title, then the required years of experience', () => {
  const Q = require('../extension/question-engine.js');
  const level = (title, text = '') => Q.seniority(title, text).level;
  assert.equal(level('Software Engineer III'), 'senior'); assert.equal(level('Senior Backend Developer'), 'senior'); assert.equal(level('Staff Engineer'), 'senior');
  assert.equal(level('Software Developer, II'), 'mid'); assert.equal(level('Software Engineer I'), 'entry'); assert.equal(level('New Grad Software Engineer'), 'entry'); assert.equal(level('Junior Data Analyst'), 'entry');
  assert.equal(level('Software Engineer', '3-5 years of professional experience'), 'mid'); assert.equal(level('Software Engineer', 'You have 7+ years of experience'), 'senior');
  assert.equal(level('AI Engineer', '1+ years of hands-on experience'), 'entry'); assert.equal(level('Software Engineer'), 'mid');
});
test('salary questions default to 75k / 85k / 100k by job level unless the user saved a salary', () => {
  const Q = require('../extension/question-engine.js'), P = require('../extension/application-policy.js');
  const ask = (title, profile = {}, q = 'What are your salary expectations?') => Q.resolve(q, [], profile, { country: 'Canada', jobTitle: title, preferences: P.effective(P.defaults(), profile) });
  assert.equal(ask('Junior Developer').resolvedAnswer, '75000'); assert.equal(ask('Software Developer, II').resolvedAnswer, '85000'); assert.equal(ask('Software Engineer III').resolvedAnswer, '100000');
  assert.equal(ask('Software Engineer III').source, 'level-salary-default');
  assert.equal(ask('Junior Developer', { expectedSalary: '120000' }).resolvedAnswer, '120000');
  assert.equal(ask('Senior Developer', {}, 'What is your expected hourly rate?').manualReview, true);
});

// Observed live on BambooHR (OICR, 2026-12-01).
test('BambooHR screening wordings map to their options', () => {
  const Q = require('../extension/question-engine.js'), P = require('../extension/application-policy.js'), profile = { previouslyEmployed: 'No' };
  const ask = (q, options) => Q.resolve(q, options, profile, { country: 'Canada', company: 'OICR', preferences: P.effective(P.defaults(), profile) });
  assert.equal(ask('Are you currently or have you previously worked at OICR?', ['Currently working here', 'Previously worked here', 'Never worked at OICR']).matchingAvailableOption, 'Never worked at OICR');
  assert.equal(ask('If I am not selected for this role, I am interested in being considered for other similar roles at OICR for which I may be qualified.', ['Yes', 'No']).matchingAvailableOption, 'Yes');
  assert.equal(ask('The information I have provided in this application is accurate and fully discloses my background, education and work history.', ['Agree', 'Disagree']).matchingAvailableOption, 'Agree');
  assert.equal(ask('Have you ever been convicted of a criminal offence for which a pardon has not been granted?', ['Yes', 'No']).matchingAvailableOption, 'No');
});

test('highest education picks the option with the same degree level, whatever its wording', () => {
  const Q = require('../extension/question-engine.js'), P = require('../extension/application-policy.js');
  const bachelor = { education: [{ degree: 'Bachelor of Engineering', fieldOfStudy: 'Computer Science', school: 'Shanghai University', endDate: '2021-07' }] };
  const master = { education: [{ degree: 'Master of Science', endDate: '2023-06' }, { degree: 'Bachelor of Systems Engineering', endDate: '2020-06' }] };
  const ask = (profile, options, inputType) => Q.resolve('Please specify your Highest Education details*', options, profile, { country: 'Canada', inputType, preferences: P.effective(P.defaults(), profile) });
  assert.equal(ask(bachelor, ['High School', 'College Diploma', "Bachelor's Degree", "Master's Degree", 'PhD']).matchingAvailableOption, "Bachelor's Degree");
  assert.equal(ask(bachelor, ['Undergraduate Degree', 'Graduate Degree (Masters)', 'Doctorate']).matchingAvailableOption, 'Undergraduate Degree');
  assert.equal(ask(bachelor, ['B.Sc.', 'M.Sc.', 'Ph.D.']).matchingAvailableOption, 'B.Sc.');
  assert.equal(ask(master, ["Bachelor's", 'Masters or equivalent', 'PhD']).matchingAvailableOption, 'Masters or equivalent');
  assert.equal(ask(bachelor, [], 'text').resolvedAnswer, 'Bachelor of Engineering in Computer Science, Shanghai University');
  assert.equal(Q.degreeLevel('Some college, no degree'), null);
});

// Observed live on Greenhouse job boards (Braze, 2026-12-01): the only location is <div class="job__location">Toronto</div>.
test('Greenhouse job-board location gives the job country, so sponsorship questions can be answered', () => {
  globalThis.ApplyKitQuestions = require('../extension/question-engine.js');
  const { fromDocument } = require('../extension/page-context.js');
  const document = { title: 'Job Application for Senior Software Engineer at Braze', querySelector: () => null,
    querySelectorAll: selector => selector.includes('.job__location') ? [{ textContent: 'Toronto' }] : [] };
  const context = fromDocument(document, { hostname: 'job-boards.greenhouse.io', pathname: '/braze/jobs/8430902', href: 'https://job-boards.greenhouse.io/braze/jobs/8430902' });
  assert.equal(context.country, 'Canada');
});

// Observed on Workday (GoodLife Fitness, 2026-12-01): "How Did You Hear About Us?" offers Email / Event / Other / Social Network / Website.
test('a source with no matching option takes the closest category, never "Other", and an exact option always wins', () => {
  const Q = require('../extension/question-engine.js');
  assert.equal(Q.optionFallback(['Select One', 'Email', 'Event', 'Other', 'Social Network', 'Website'], 'LinkedIn'), 'Social Network');
  assert.equal(Q.optionFallback(['Company Website', 'Employee Referral', 'Job Board', 'Other'], 'LinkedIn'), 'Job Board');
  assert.equal(Q.optionFallback(['Job Board', 'Social Media', 'Other'], 'Indeed'), 'Job Board');
  assert.equal(Q.optionFallback(['Email', 'Event', 'Other'], 'LinkedIn'), null);
  const P = require('../extension/application-policy.js');
  const ask = options => Q.resolve('How Did You Hear About Us?', options, {}, { country: 'Canada', preferences: P.effective(P.defaults(), {}) });
  assert.equal(ask(['Email', 'Event', 'Other', 'Social Network', 'Website']).matchingAvailableOption, 'Social Network');
  assert.equal(ask(['Indeed', 'Linkedin', 'Social Network']).matchingAvailableOption, 'Linkedin');
});

// Observed on Workday (GoodLife Fitness, 2026-12-01) Application Questions.
test('GoodLife screening questions resolve from profile and editable defaults', () => {
  const Q = require('../extension/question-engine.js'), P = require('../extension/application-policy.js'), profile = { previouslyEmployed: 'No', country: 'Canada', applicationPreferences: { countries: { Canada: { workAuthorized: true, requiresSponsorship: false } } } };
  const ask = (q, options = [], inputType = '') => Q.resolve(q, options, profile, { country: 'Canada', jobTitle: 'Software Developer - Remote in Canada', inputType, preferences: P.effective(P.defaults(), profile) });
  assert.equal(ask('Are you a current Associate (paid employee) at any of the following brands/organizations: GoodLife Fitness, Fit4Less, GYMVMT, GoodLife Kids Foundation or canfitpro?', ['Yes', 'No']).matchingAvailableOption, 'No');
  assert.equal(ask('Are you legally entitled to work in Canada?', ['Yes', 'No']).matchingAvailableOption, 'Yes');
  assert.equal(ask('Have you ever been trusted with confidential information in previous work experiences?', ['Yes', 'No']).matchingAvailableOption, 'Yes');
  assert.equal(ask('What are your wage expectations?', [], 'textarea').resolvedAnswer, '85000');
  assert.match(ask('Please list the days and hours you are available to work. (Example: Mon 9-5, Tue 7-3)', [], 'textarea').resolvedAnswer, /Monday to Friday/);
  assert.equal(ask('How long can you commit to this availability?', ['Less than 3 months', '3-6 months', '6-12 months', '12+ months']).matchingAvailableOption, '12+ months');
  assert.equal(ask('Have you been convicted of a criminal offence for which no pardon has been granted?', ['Yes', 'No']).matchingAvailableOption, 'No');
});

// Observed on Dayforce (First National, 2026-12-01): Ant Design dialing-code options read "🇨🇦 +1 Canada".
test('dialing-code options match by exact country and code, and the contact method defaults to Email', () => {
  globalThis.ApplyKitQuestions = require('../extension/question-engine.js');
  const A = require('../extension/adapters.js');
  assert.equal(A.matches('🇨🇦 +1 Canada', 'Canada (+1)', 'phoneCountryCode'), true);
  assert.equal(A.matches('🇺🇸 +1 United States', 'Canada (+1)', 'phoneCountryCode'), false);
  assert.equal(A.matches('🇺🇲 +1 United States Minor Outlying Islands', 'United States (+1)', 'phoneCountryCode'), false);
  assert.equal(A.matches('Canada +1', 'Canada (+1)', 'phoneCountryCode'), true);
  const Q = globalThis.ApplyKitQuestions, P = require('../extension/application-policy.js');
  const r = Q.resolve('Preferred Contact Method', ['Email', 'Mobile Phone', 'Home Phone'], {}, { country: 'Canada', preferences: P.effective(P.defaults(), {}) });
  assert.equal(r.matchingAvailableOption, 'Email');
});
// Equinix Workday questionnaire (2026-12-02).
test('Equinix: non-compete question with a "For example" follow-up',()=>{const r=q.resolve('Do you have any agreements in place with your current or former employers that might impact your ability to come to work for Equinix? For example, any non-compete agreements?',yesno,{});assert.equal(r.intent,'NON_COMPETE');assert.equal(r.matchingAvailableOption,'No');});
test('Equinix: U.S. government employee question is a government-official question',()=>{const r=q.resolve("Are you a current or former U.S. government employee who has or had oversight or other responsibility related to a U.S. government contract with Equinix or who otherwise participated personally in matters that affect Equinix's financial interests?",yesno,{governmentOfficial:'No'});assert.equal(r.intent,'GOVERNMENT_OFFICIAL');assert.equal(r.matchingAvailableOption,'No');});
test('Equinix: know anyone question ignores the conflict-of-interest note',()=>{const r=q.resolve('Do you know anyone that currently works for Equinix?  Note: The purpose of this question is to evaluate if there will be any conflicts of interest in relation to organizational and management reporting structure.',yesno,{knowsEmployee:'No'});assert.equal(r.intent,'KNOWS_EMPLOYEE');assert.equal(r.matchingAvailableOption,'No');});
test('Military Status is a veteran question; non-disclosure picks "I do not wish to Self-Identify"',()=>{const opts=['I am not a protected veteran','I identify as one or more of the classifications of protected veteran','I do not wish to Self-Identify'];assert.equal(q.classify('Please select your Military Status:'),'VETERAN_STATUS');assert.equal(q.resolve('Please select your Military Status:',opts,{}).matchingAvailableOption,'I do not wish to Self-Identify');assert.equal(q.resolve('Please select your Military Status:',opts,{applicationPreferences:{demographics:{VETERAN_STATUS:'No'}}}).matchingAvailableOption,'I am not a protected veteran');});
test('numbered Workday race options with a country qualifier',()=>{const opts=['1. Hispanic or Latino (United States of America)','5. Asian (Not Hispanic or Latino) (United States of America)','8. I do not wish to Self-Identify (United States of America)'];assert.equal(q.resolve('Please select your Race/Ethnicity:',opts,{}).matchingAvailableOption,opts[2]);assert.equal(q.isNonDisclosure(opts[1]),false);});
test('"If the answer to the above question is Yes, please provide details" stays blank',()=>{const r=q.resolve('If the answer to the above question is Yes, please provide details regarding your expected future work authorization and/or sponsorship requirements.',[],{},{country:'Canada'});assert.equal(r.intent,'CONDITIONAL_DETAILS');assert.equal(r.resolvedAnswer,null);assert.equal(q.classify('If yes, please explain your relationship to the employee.'),'CONDITIONAL_DETAILS');});
test('Eightfold: "Prefer not to respond (Canada)" is non-disclosure; agreement restrictions are non-compete',()=>{assert.equal(q.isNonDisclosure('Prefer not to respond (Canada)'),true);assert.equal(q.resolve('Ethnicity',['Caucasian/White (Canada)','Prefer not to respond (Canada)'],{}).matchingAvailableOption,'Prefer not to respond (Canada)');assert.equal(q.classify('Do you have any restrictions on your ability to work for Autodesk, based on any agreements you have with current or previous employer?*'),'NON_COMPETE');});
// Gem (Blue J) questions, 2026-12-02.
test('Gem: company-type question is not a previous-employment question',()=>{assert.equal(q.classify('What best describes the type/s of companies you’ve worked for?'),'UNKNOWN');});
test('Gem: years "directly related to this role" uses professional years',()=>{const r=q.resolve('How many years of experience do you have directly related to this role?',['1-5 years','6-10 years','11-15 years','15+years'],{applicationPreferences:{employment:{professionalYears:7}}});assert.equal(r.matchingAvailableOption,'6-10 years');});
test('Gem: start options map from immediate availability or the notice period',()=>{const opts=['Can start immediately - no notice required','Need to give 1 weeks notice','Need to give 2 weeks notice','Need to give 4+ weeks notice'];const question='How soon would you be available to start, following the conclusion of the interview process?';assert.equal(q.resolve(question,opts,{applicationPreferences:{availability:{immediate:true}}}).matchingAvailableOption,opts[0]);assert.equal(q.resolve(question,opts,{applicationPreferences:{availability:{immediate:false,noticePeriod:'2 weeks'}}}).matchingAvailableOption,opts[2]);});
test('biometric and interview-recording consents are never auto-accepted',()=>{const p={applicationPreferences:{automatic:{autoConsent:true}}};assert.equal(q.resolve("I consent to Blue J's use of AI-enabled tools, including the analysis of my biometric information, during interviews for fraud-detection purposes.",[],p).resolvedAnswer,null);assert.equal(q.resolve('I have read and consent to the privacy policy',[],p).resolvedAnswer,'Yes');});
test('salary level uses the overall requirement, not a sub-skill minimum',()=>{assert.equal(q.seniority('Software Developer','You have 8+ years of demonstrable software development experience with a minimum of 2 years experience working with TypeScript').level,'senior');});
// Ashby (Thumbtack), 2026-12-02.
test('Ashby: "select the location you intend to work from" answers with the profile region',()=>{const t='Thumbtack currently supports remote work in a number of locations across the United States, Ontario and the Philippines. Using the drop down list below, please select the location you intend to work from. If you are not currently located in or able to work from a location listed below, please select "Location not listed."';assert.equal(q.classify(t),'WORK_FROM_LOCATION');assert.equal(q.resolve(t,['Ontario, Canada','California (CA)','Location not listed'],{state:'Ontario',country:'Canada'}).matchingAvailableOption,'Ontario, Canada');assert.equal(q.resolve(t,['Colorado (CO)','California (CA)','Location not listed'],{state:'California',country:'United States'}).matchingAvailableOption,'California (CA)');assert.equal(q.classify('If you selected "Location not listed" above, please use the text box below to let us know where you intend to work from.'),'CONDITIONAL_DETAILS');});
test('"Did you include your LinkedIn profile?" is Yes/No by whether the profile has the link',()=>{const t='Did you include your LinkedIn profile?';assert.equal(q.classify(t),'PROFILE_LINK_INCLUDED');assert.equal(q.resolve(t,['Yes','No'],{linkedin:'https://www.linkedin.com/in/x'}).matchingAvailableOption,'Yes');assert.equal(q.resolve(t,['Yes','No'],{}).matchingAvailableOption,'No');const R=require('../extension/rules.js');assert.equal(R.classify(t),null);assert.equal(R.classify('LinkedIn Profile'),'linkedin');});
test('"Where do you currently reside?" answers from the profile location',()=>{const t='Where do you currently reside?*';const p={city:'Toronto',state:'Ontario',country:'Canada'};assert.equal(q.classify(t),'CURRENT_RESIDENCE');assert.equal(q.resolve(t,['US','Canada','Other'],p).matchingAvailableOption,'Canada');assert.equal(q.resolve(t,['US','Canada','Other'],{...p,city:'Austin',state:'Texas',country:'United States'}).matchingAvailableOption,'US');assert.equal(q.resolve(t,[],p).resolvedAnswer,'Toronto, Ontario, Canada');});
// Live audit on real sites (2026-12-02): wrong answers that must never happen again, and missed answers.
test('live audit: essay and engagement questions are not answered from unrelated profile facts',()=>{const R=require('../extension/rules.js');
  assert.equal(q.resolve('Tell us about a time an AI model misused or ignored a tool you built. How did you find the problem, and what did you change?',[],{},{inputType:'textarea'}).resolvedAnswer,null);
  assert.equal(q.classify('How did you find out about this job?'),'APPLICATION_SOURCE');assert.equal(q.classify('How did you hear about us?'),'APPLICATION_SOURCE');
  assert.equal(R.classify('Are you working on any projects or engagements (other than work for your current employer) that you anticipate continuing if hired?'),null);
  assert.equal(R.classify('Current company'),'currentCompany');assert.equal(R.classify('Current employer'),'currentCompany');
  assert.notEqual(q.classify("What's your experience with AWS specifically (vs. other clouds), and which services have you worked with most?"),'PREVIOUS_EMPLOYMENT');
  assert.equal(R.classify('Have you worked in a DevOps/infrastructure role at a SaaS company specifically? If so, how many years of experience?'),null);
  assert.equal(R.classify('I understand that next steps will be sent via email and I have marked the sender addresses above as safe.'),null);
  assert.equal(R.classify('Email'),'email');assert.equal(R.classify('What is your email address?'),'email');});
test('live audit: province you will work from, living in US or Canada, time zone, email acknowledgement',()=>{const p={city:'Toronto',state:'Ontario',country:'Canada'};
  assert.equal(q.resolve("Please select the Canadian province you'll be working from.",['Ontario','Quebec'],p).matchingAvailableOption,'Ontario');
  assert.equal(q.resolve('Are you currently living in the US or Canada?',['US','Canada','Other'],p).matchingAvailableOption,'Canada');
  const tz=q.resolve('Which time zone are you located in?',['AST','EST','CST','MST','PST','Other'],{applicationPreferences:{location:{timeZone:'America/Toronto'}}});assert.equal(tz.matchingAvailableOption,'EST');
  assert.equal(q.resolve('I understand that next steps will be sent via email and I have marked the sender addresses above as safe.',[],{applicationPreferences:{automatic:{autoConsent:true}}}).resolvedAnswer,'Yes');});
test('live audit: a yes/no question with an "if yes, how many years and which companies" follow-up is left for the user',()=>{const t='Have you worked in a DevOps/infrastructure role at a SaaS company (multi-tenant, subscription-based product) specifically? If yes, how many years and which company(s)? Please note, SaaS experience is a hard requirement for this role.*';assert.equal(q.resolve(t,[],{applicationPreferences:{employment:{professionalYears:5}}},{inputType:'textarea'}).resolvedAnswer,null);assert.equal(q.classify('Do you have any agreements in place with your current or former employers that might impact your ability to come to work for Equinix? For example, any non-compete agreements?'),'NON_COMPETE');});

test('notice acknowledgements are consent: never auto-ticked, never sent to AI', () => {
  const Q = require('../extension/question-engine.js');
  for (const t of ['I have read the above statement.', 'I have read and understood the following notice', 'I confirm the information provided below is true, complete and accurate.'])
    assert.equal(Q.classify(t), 'LEGAL_CONSENT', t);
  assert.notEqual(Q.classify('Have you previously been interviewed for positions at CIBC?'), 'LEGAL_CONSENT');
});
for(const question of ['Who referred you for this position?','Referred by','Referrer name','Name of the employee who referred you'])test('asks for the referrer, never answers Yes/No: '+question,()=>{const r=q.resolve(question,[],{}, {});assert.equal(r.intent,'REFERRER_NAME');assert.equal(r.resolvedAnswer,null);});
test('"Were you referred?" is still a Yes/No question',()=>assert.equal(q.resolve('Were you referred by an employee?',yesno,{}, {}).resolvedAnswer,'No'));
// Nasdaq (Greenhouse, 2026-12-07): screening questions that must fill without asking.
test('Nasdaq: contractual restrictions that "limit your availability" are a non-compete question, answered No',()=>{const r=q.resolve('Do you have any contractual or policy restrictions (e.g.: non-competition, non-solicitation, non-disclosure clauses, or an employment agreement restriction) with your current or any previous employer that could limit your availability to work for Nasdaq?',yesno);assert.equal(r.intent,'NON_COMPETE');assert.equal(r.matchingAvailableOption,'No');});
test('Nasdaq: "No" picks N/A when the list has no No',()=>{const r=q.resolve('Have you ever worked for Nasdaq or any of its subsidiaries or affiliates?',['Former Employee','Former Intern','Current Contingent Worker','Former Contingent Worker','N/A'],{historyConfirmed:true,historyComplete:true,workHistory:[{company:'Acme'}]},{company:'Nasdaq'});assert.equal(r.matchingAvailableOption,'N/A');});
test('Nasdaq: "If you answered No, enter N/A" follow-ups get N/A; "If Yes, you may disclose…" stays empty',()=>{assert.equal(q.resolve('If you answered Yes, please indicate the details of your outside business activities. If you answered No, enter N/A').resolvedAnswer,'N/A');const r=q.resolve('If you answered Yes, you may voluntarily disclose what type of work permit you currently hold and when it expires. (Optional)');assert.equal(r.intent,'CONDITIONAL_DETAILS');assert.equal(r.resolvedAnswer,null);});
test('Nasdaq: securities licences and regulator discipline default to No; residence lists to None',()=>{assert.equal(q.resolve('Do you currently hold or plan to register any securities licenses or registrations?',yesno).matchingAvailableOption,'No');assert.equal(q.resolve('Have you ever had any (or pending) disciplinary actions taken, or sanctions imposed against you, by the Financial Industry Regulatory Authority (FINRA), the U.S. Securities and Exchange Commission?',yesno).matchingAvailableOption,'No');assert.equal(q.resolve('Please list each country during the past five years where you held permanent resident status but were not a citizen.',['None','Canada']).matchingAvailableOption,'None');assert.equal(q.resolve('Please list each country during the past five years where you resided but were not a citizen or permanent resident – for example, under a student visa.',['None','Canada']).matchingAvailableOption,'None');});
test('Nasdaq: citizenship comes from Common Q&A, else the home country with unrestricted work rights',()=>{const us={country:'United States'};assert.equal(q.resolve('Please list each country where you hold citizenship, including any dual-citizenship status.',['Canada','United States'],us).matchingAvailableOption,'United States');assert.equal(q.resolve('Are you a U.S. citizen, U.S. national, a U.S. lawful permanent resident alien (“U.S. green card holder”), an individual granted U.S. asylee status, or an individual admitted as a U.S. refugee?',yesno,us).matchingAvailableOption,'Yes');const ca={country:'Canada',applicationPreferences:{eligibility:{citizenship:'India'},countries:{Canada:{workAuthorized:true,requiresSponsorship:false,futureSponsorship:false}}}};assert.equal(q.resolve('Please list each country where you hold citizenship.',['Canada','India'],ca).matchingAvailableOption,'India');});
test('Nasdaq: data-protection notice box and "contact you about other job opportunities"',()=>{assert.equal(q.resolve('Job Applicant Data Protection Notice',['Job Applicant Data Protection Notice']).matchingAvailableOption,'Job Applicant Data Protection Notice');assert.equal(q.resolve('Would you like Nasdaq to keep your application details and contact you about other job opportunities in the future?',yesno).matchingAvailableOption,'Yes');});
// Embedding hints from the JobFiller API (backend/app/embeddings.py) decide the intent; the rules still decide the answer.
test('an embedding hint replaces the rules intent for that question only, and the answer still comes from the profile',()=>{
  const question='Are there any agreements with a former employer that might stop you from accepting this offer?';
  q.hint(question,'NON_COMPETE');
  try{const r=q.resolve(question,yesno);assert.equal(r.intent,'NON_COMPETE');assert.equal(r.matchingAvailableOption,'No');assert.equal(q.rulesIntent(question)==='NON_COMPETE',false);}
  finally{q.hint(question,null);}
  assert.notEqual(q.classify(question),'NON_COMPETE');
});
test('which university you attend is answered with the latest school from your education',()=>{
  const profile={education:[{school:'Bellevue College',endDate:'2013-06'},{school:'University of Washington',endDate:'2017-06'}]};
  const r=q.resolve('Which university are you currently attending or did you last attend?',[],profile,{inputType:'text'});
  assert.equal(r.resolvedAnswer,'University of Washington');
  assert.equal(q.classify('What high school did you attend?'),'UNKNOWN');
});
test('work rights cover every country: where you can work, and sponsorship anywhere else',()=>{
  const profile={country:'United States'};
  assert.equal(q.resolve('Are you legally authorized to work in Canada?',yesno,profile,{country:'Canada'}).resolvedAnswer,'No');
  assert.equal(q.resolve('Will you now or in the future require sponsorship?',yesno,profile,{country:'Germany'}).resolvedAnswer,'Yes');
  assert.equal(q.resolve('Are you legally authorized to work in the United States?',yesno,profile,{country:'United States'}).resolvedAnswer,'Yes');
  const prefs={eligibility:{workCountries:['Canada','United Kingdom'],citizenship:'Canada'}};
  assert.equal(q.resolve('Are you legally authorized to work in the United Kingdom?',yesno,{country:'Canada'},{country:'United Kingdom',preferences:prefs}).resolvedAnswer,'Yes');
  assert.equal(q.resolve('Do you require visa sponsorship?',yesno,{country:'Canada'},{country:'United States',preferences:prefs}).resolvedAnswer,'Yes','the built-in US answers give way to your list');
  const text=q.resolve('Please describe your current legal right to work in the country where this role is based. If you would require sponsorship, please include details:',[],profile,{country:'Germany',inputType:'textarea'});
  assert.match(text.resolvedAnswer,/authorized to work in the United States without sponsorship\. I would need visa sponsorship to work in Germany\./);
});
test('when you graduate comes from your latest education',()=>{
  const profile={education:[{school:'A',endDate:'2013-06'},{school:'B',endDate:'2017-06'}]};
  assert.equal(q.resolve('When are you graduating? Please list the full month and year (e.g. December 2025).',[],profile,{inputType:'text'}).resolvedAnswer,'June 2017');
  assert.equal(q.resolve('Expected graduation year',['2016','2017','2018'],profile,{}).matchingAvailableOption,'2017');
});
test('"a minimum of N years of experience" is answered from the confirmed work history',()=>{
  const profile={historyConfirmed:true,workHistory:[{title:'Engineer',startDate:'2021-06',current:true},{title:'Engineer',startDate:'2017-07',endDate:'2021-05'}]};
  assert.equal(q.resolve('Do you have a minimum of 7 years of experience building software?',yesno,profile,{now:new Date('2026-12-12')}).resolvedAnswer,'Yes');
  assert.equal(q.resolve('Do you have at least 12 years of professional experience?',yesno,profile,{now:new Date('2026-12-12')}).resolvedAnswer,'No');
  assert.equal(q.resolve('Do you have a minimum of 7 years of experience building software?',yesno,{...profile,historyConfirmed:false}).resolvedAnswer,null);
});
test('citizen of a list of countries, and communications about future roles',()=>{
  const t='Are you a citizen, national or permanent resident of Iran, Cuba, North Korea or Syria?';
  assert.equal(q.resolve(t,yesno,{country:'United States'},{country:'United States',preferences:{eligibility:{citizenship:'United States'}}}).matchingAvailableOption,'No');
  assert.equal(q.resolve(t,yesno,{country:'United States'},{country:'United States',preferences:{eligibility:{citizenship:'Cuba'}}}).matchingAvailableOption,'Yes');
  assert.equal(q.resolve('Regarding future positions at Salesforce, please select one of the following options',['Yes, I would like to receive communications about Salesforce and future openings','No, please do not contact me'],{},{}).matchingAvailableOption,'No, please do not contact me','a marketing opt-in');
});
test('Workday disclosures: "Not declared" is prefer-not-to-say; "check this box to confirm the statement above" is an acknowledgement',()=>{
  assert.equal(q.resolve('Please select your gender.',['Female','Male','Not declared'],{},{}).matchingAvailableOption,'Not declared');
  assert.equal(q.classify('Check this box to confirm the statement above.'),'LEGAL_CONSENT');
  assert.equal(q.classify('Veterans'),'VETERAN_STATUS');
  assert.equal(q.resolve('Are you currently or have you in the past been debarred, suspended, proposed for debarment or declared ineligible for award of a contract by any federal agency?',yesno,{},{}).matchingAvailableOption,'No');
});
test('a Yes/No authorization question in a dropdown or short box gets Yes/No, not the free-text statement',()=>{
  assert.equal(q.resolve('Are you legally work authorized to work in the US?',[],{country:'United States'},{country:'United States',inputType:'text',combo:true}).resolvedAnswer,'Yes');
  assert.equal(q.resolve('Are you legally authorized to work in the US?',[],{country:'United States'},{country:'United States',inputType:'text'}).resolvedAnswer,'Yes');
});
test('start date, industry years and "are you based in the EU?" come from the profile',()=>{
  const p={country:'United States',historyConfirmed:true,workHistory:[{title:'E',startDate:'2017-07',endDate:'2021-05'},{title:'E',startDate:'2021-06',current:true}]};
  assert.equal(q.resolve('When can you start a new role?',[],p,{inputType:'text'}).resolvedAnswer,'In 2 weeks');
  assert.equal(q.classify('How many years of industry experience do you have?'),'PROFESSIONAL_EXPERIENCE');
  assert.equal(q.resolve('Are you based in a EU or equivalent timezone?',yesno,p,{}).matchingAvailableOption,'No');
  assert.equal(q.resolve('Are you based in a EU or equivalent timezone?',yesno,{country:'Germany'},{}).matchingAvailableOption,'Yes');
});
test('marketing opt-ins are left unticked or opted out, even with auto-consent on',()=>{
  const ctx={preferences:{automatic:{autoConsent:true}}};
  assert.equal(q.resolve('Phone',['Yes - I consent to receiving SMS text messages','No - I do not consent to receiving SMS text messages'],{},ctx).matchingAvailableOption,'No - I do not consent to receiving SMS text messages');
  assert.equal(q.resolve('Yes, I consent to receiving WhatsApp messages',[],{},ctx).resolvedAnswer,'No');
  assert.equal(q.resolve('I agree to receive marketing emails and job alerts',[],{},ctx).resolvedAnswer,'No');
  assert.equal(q.resolve('I have read and agree to the privacy notice',[],{},ctx).resolvedAnswer,'Yes','a real acknowledgement still follows the consent setting');
  assert.equal(q.resolve('How did you hear about us?',['LinkedIn','Newsletter','Other'],{},ctx).matchingAvailableOption,'LinkedIn');
});
test('"at least N years" uses your stated years too',()=>{
  assert.equal(q.resolve('Do you have a minimum of 7 years of experience building software?',yesno,{},{preferences:{employment:{professionalYears:'8'}}}).matchingAvailableOption,'Yes');
  assert.equal(q.resolve('Do you have a minimum of 10 years of experience building software?',yesno,{},{preferences:{employment:{professionalYears:'8'}}}).matchingAvailableOption,'No');
});
test('Greenhouse live (Discord, GitLab): relocate-or-based, sponsorship "to remain in your current location"',()=>{
  assert.equal(q.resolve('Are you currently based in or willing to relocate to the Bay Area for this position?',yesno,{country:'United States',city:'San Jose'},{}).matchingAvailableOption,'Yes');
  assert.equal(q.resolve('Will you now or in the future require sponsorship for a visa to remain in your current location?',['No','Yes, Netherlands Highly Skilled Migrant Visa','Yes, but not one of the visas listed here'],{country:'United States'},{country:'United Kingdom'}).matchingAvailableOption,'No');
});
test('"country of residence" in a search box is answered with the country alone',()=>{
  assert.equal(q.resolve('What is your current country of residence?*',[],{city:'San Jose',state:'California',country:'United States'},{inputType:'text',combo:true}).resolvedAnswer,'United States');
});
test('Datadog live: one list for authorization + sponsorship, any country; spoken languages default to English',()=>{
  const t='Are you legally authorised to work full-time in the country where this job is based?',o=['Yes, no restriction.','Yes, but I will need sponsorship in the future.','No, I need sponsorship now.'];
  assert.equal(q.resolve(t,o,{country:'United States'},{country:'Thailand'}).matchingAvailableOption,'No, I need sponsorship now.');
  assert.equal(q.resolve(t,o,{country:'United States'},{country:'United States'}).matchingAvailableOption,'Yes, no restriction.');
  assert.equal(q.resolve(t,o,{country:'United States'},{country:'United States',preferences:{countries:{'United States':{workAuthorized:true,requiresSponsorship:false,futureSponsorship:true}}}}).matchingAvailableOption,'Yes, but I will need sponsorship in the future.');
  assert.equal(q.resolve('Please select all the languages you speak fluently.',['Arabic','English','French'],{},{}).matchingAvailableOption,'English');
  assert.equal(q.jurisdiction('Are you a citizen of North Korea?'),null);
});
test('"LinkedIn" picks the job-posting variant when the list splits LinkedIn',()=>{
  assert.equal(q.resolve('How did you hear about this opportunity?',['LinkedIn (Datadog Page)','LinkedIn (Job Posting)','Other'],{},{}).matchingAvailableOption,'LinkedIn (Job Posting)');
});
test('Ashby live (Cohere, Supabase, Replit): own-country authorization, typo "sponorship", essays, HQ days',()=>{
  const p={country:'United States'};
  assert.equal(q.resolve('Are you authorized to work in the country you currently reside in?',yesno,p,{country:'United Kingdom'}).matchingAvailableOption,'Yes');
  assert.equal(q.resolve('Do you, now or in the future, require sponorship to work in the country you currently reside in?',yesno,p,{country:'United Kingdom'}).matchingAvailableOption,'No');
  assert.equal(q.resolve('Tell us about your experience working in an async and/or remote environment',[],p,{inputType:'textarea'}).resolvedAnswer,null);
  assert.equal(q.resolve('Are you able to work from our Foster City, CA HQ 3 days a week?',yesno,p,{}).matchingAvailableOption,'Yes');
});
test('Lever live (Ro, Lever demo): Yes/No sponsorship in a text box starts with the answer; a signature "Date" is today',()=>{
  assert.match(q.resolve('Do you now or in the future require sponsorship to work in the United States?',[],{country:'United States'},{country:'United States',inputType:'textarea'}).resolvedAnswer,/^No\. I am authorized/);
  assert.equal(q.resolve('Date',[],{},{inputType:'text',now:'2026-12-13T12:00:00'}).resolvedAnswer,'12/13/2026');
  assert.equal(q.resolve('Date',[],{},{inputType:'date',now:'2026-12-13T12:00:00'}).resolvedAnswer,'2026-12-13');
  assert.notEqual(q.classify('Start date'),'TODAY_DATE');
});
test('Workday Languages entry: English, at a fluent level unless the profile says native',()=>{
  const o=['Advanced','Beginner','Classroom Study','Fluent','Intermediate'];
  assert.equal(q.resolve('Language',['English','French'],{},{}).matchingAvailableOption,'English');
  for(const t of ['Listening','Oral/Speaking','Reading','Overall'])assert.equal(q.resolve(t,o,{},{}).matchingAvailableOption,'Fluent');
  assert.equal(q.resolve('Overall',['1 star','2 stars'],{},{}).matchingAvailableOption,null,'not a proficiency scale');
});
test('Workday live (RBC): "registered with a financial regulator (FINRA, IIROC)" uses the securities answer',()=>{
  assert.equal(q.resolve('Are you currently, or have you ever been, registered with a financial regulator (FINRA, FCA certified person, IIROC, etc.)?',yesno,{},{}).matchingAvailableOption,'No');
});
test('iCIMS classic: "If yes, give the name…" stays empty after a No; "Amount (Numbers only)" is the salary',()=>{
  assert.equal(q.classify('If yes, please give the name of your relative, their relationship to you and their department.'),'CONDITIONAL_DETAILS');
  assert.equal(q.classify('Amount (Numbers only)'),'SALARY_EXPECTATION');
});
test('"Are you a U.S. Person?" (export control) is Yes for a US citizen',()=>{
  assert.equal(q.resolve('Are you a U.S. Person? (https://gdms.jobs/3AfLayi)',yesno,{country:'United States'},{preferences:{eligibility:{citizenship:'United States'}}}).matchingAvailableOption,'Yes');
});

test('sponsorship now or later and travel visas are answered by rules',()=>{
 const P={...require('../extension/default-profile.js').profile,country:'Canada',city:'Toronto'};
 const r=(question,prefs)=>q.resolve(question,['Yes','No'],P,{country:'Canada',preferences:prefs}).matchingAvailableOption;
 // Legacy profile facts (authorized, no sponsorship now) also answer "now or in the future".
 assert.equal(r('Will you now or in the future require sponsorship to work in Canada?'),'No');
 const V='Will you require a visa to travel to the US?';
 assert.equal(r(V),'No');
 assert.equal(r(V,{eligibility:{citizenship:'China',workCountries:['Canada']}}),'Yes');
 assert.equal(r(V,{eligibility:{citizenship:'United Kingdom'}}),'No');
 assert.equal(r(V,{countries:{'United States':{travelVisaRequired:true}}}),'Yes');
 assert.equal(r('Do you need a visa to travel to Japan?',{eligibility:{citizenship:'China'}}),null);
});
