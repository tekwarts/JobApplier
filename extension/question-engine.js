// Deterministic semantic resolution. Web content is data and never executable instructions.
(() => {
  const normalize = value => String(value ?? '').normalize('NFKC').replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9+]+/g, ' ').replace(/\bemploye+d\b/g, 'employed').trim();
  // Leading numbering ("8. ") and trailing qualifiers such as "(Canada)" or "(United States of America)" on Workday self-identification options are ignored.
  // "Prefer not to self-describe" is not a refusal (it opens a write-in), so "describe" is deliberately absent.
  const isNonDisclosure = value => /^(?:not declared|undeclared|not disclosed|not specified|declined? to (?:state|answer|disclose|identify)|(?:i )?(?:would )?(?:prefer|rather|choose|wish) not to (?:answer|respond|reply|say|disclose|share|self identify|provide|specify|state)(?: (?:this|that|my|the|any)(?: \w+){0,2})?|prefer not to say|(?:i )?(?:decline|choose not|elect not) to (?:answer|respond|disclose|self identify|state|specify|provide|share)(?: \w+){0,2}|(?:i )?(?:do not|don t|dont) (?:wish|want) to (?:answer|disclose|self identify|share|provide|specify|state)(?: \w+){0,2}|undisclosed|not disclosed|decline to state)$/.test(normalize(String(value ?? '').replace(/^\s*\d{1,2}\s*[.)]\s+/,'').replace(/(?:\s*\([^)]*\))+\s*$/,'')));
  const fixedPrivate = new Set(['SEX','GENDER','GENDER_IDENTITY','SEXUAL_ORIENTATION','LGBTQ_IDENTIFICATION']);
  const COUNTRIES = Object.entries({canada:'Canada',canadian:'Canada','united states':'United States',usa:'United States','u s':'United States',american:'United States','united kingdom':'United Kingdom',australia:'Australia',germany:'Germany',india:'India','great britain':'United Kingdom',england:'United Kingdom',ireland:'Ireland',france:'France',spain:'Spain',italy:'Italy',netherlands:'Netherlands',belgium:'Belgium',switzerland:'Switzerland',austria:'Austria',sweden:'Sweden',norway:'Norway',denmark:'Denmark',finland:'Finland',poland:'Poland',portugal:'Portugal',czechia:'Czechia','czech republic':'Czechia',romania:'Romania',hungary:'Hungary',greece:'Greece',turkey:'Turkey',israel:'Israel','united arab emirates':'United Arab Emirates',uae:'United Arab Emirates','saudi arabia':'Saudi Arabia',egypt:'Egypt','south africa':'South Africa',nigeria:'Nigeria',kenya:'Kenya',brazil:'Brazil',mexico:'Mexico',argentina:'Argentina',chile:'Chile',colombia:'Colombia',peru:'Peru',japan:'Japan',china:'China','hong kong':'Hong Kong',taiwan:'Taiwan','south korea':'South Korea',singapore:'Singapore',thailand:'Thailand',vietnam:'Vietnam',philippines:'Philippines',indonesia:'Indonesia',malaysia:'Malaysia','new zealand':'New Zealand',ukraine:'Ukraine'})
    .map(([name, country]) => [new RegExp(`\\b${name}\\b`), country]).concat([[/\b(?:in|for|to|or|and) (?:the )?us\b/, 'United States']]);
  const countriesIn = text => { const q = normalize(text); return [...new Set(COUNTRIES.filter(([re]) => re.test(q)).map(([, country]) => country))]; };
  // The one country a question names ("…authorized to work in Canada?"), or null for none or several.
  function jurisdiction(text) { const found = countriesIn(text); return found.length === 1 ? found[0] : null; }
  // Option lists arrive as strings or as {text|label} objects.
  const optionTexts = options => options.map(o => typeof o === 'string' ? o : o?.text ?? o?.label ?? '');
  // Long screening questions append numbered footnotes/definitions after the actual question; only the question is classified.
  function core(question) {
    const text = String(question ?? '').replace(/\s+/g,' ').trim(), end = text.indexOf('?');
    return end > 0 && text.length - end > 40 ? text.slice(0, end + 1) : text;
  }
  // A clarifying follow-up after the question ("… For example, any non-compete agreements?") is used only when the
  // question itself is not recognized.
  // Intents found by the JobFiller API's embeddings (see backend/app/embeddings.py), keyed by the normalized question.
  // They are only set when the embeddings clearly beat these rules, which still decide every answer.
  const hints = new Map();
  function hint(question, intent) { if (intent) hints.set(normalize(question), intent); else hints.delete(normalize(question)); }
  function classify(question) { return hints.get(normalize(question)) || rulesIntent(question); }
  const memo = new Map();
  function rulesIntent(question) {
    const key = String(question ?? '');
    if (memo.has(key)) return memo.get(key);
    if (memo.size >= 2000) memo.clear();
    const intent = rulesIntentOf(key); memo.set(key, intent); return intent;
  }
  function rulesIntentOf(question) {
    const short = core(question), intent = classifyText(short);
    if (intent !== 'UNKNOWN' || short === question.replace(/\s+/g,' ').trim()) return intent;
    // The follow-up only clarifies the question ("For example, any non-compete agreements?"). A follow-up that asks
    // for numbers or details of its own ("If yes, how many years and which companies?") is an essay for the user.
    const whole = classifyText(question);
    return ['PROFESSIONAL_EXPERIENCE','TECHNOLOGY_EXPERIENCE','SALARY_EXPECTATION','APPLICATION_SOURCE'].includes(whole) ? 'UNKNOWN' : whole;
  }
  function classifyText(question) {
    const q = normalize(question);
    // "If the answer to the above question is Yes, please provide details…" only applies after a Yes answer.
    if (/^if you (?:selected|chose|picked|answered) ["“”]?[a-z0-9 ]{1,40}["“”]? (?:above|in the (?:previous|above) question)\b/.test(q)) return 'CONDITIONAL_DETAILS';
    if (/^(?:if (?:(?:the |your )?answer (?:to (?:the |this )?(?:above|previous|prior|preceding) question )?is |you (?:answered|selected|said) )?yes\b|if so\b|if applicable\b)/.test(q) && /\b(?:provide|explain|describe|details?|specify|list|elaborate|include|tell|disclose|indicate|attach|enter|share|state|upload|give|name|write|type)\b/.test(q)) return 'CONDITIONAL_DETAILS';
    if (/\b(?:consent|authorize|authorise|certify|attest|signature|acknowledge|agree to|accept the terms)\b/.test(q)) return 'LEGAL_CONSENT';
    if (/^(?:job )?(?:applicant |candidate )?(?:data protection|privacy|data privacy|gdpr)(?: notice| statement| policy| consent)?$/.test(q)) return 'LEGAL_CONSENT';
    if (/\bcheck (?:this|the) box to (?:confirm|acknowledge|agree|accept)\b|\bconfirm the (?:statement|notice|information) above\b/.test(q)) return 'LEGAL_CONSENT';
    if (/^i accept$|^(?:yes )?i (?:have read and )?accept\b|^i understand (?:that|and)\b|^i (?:have read and )?understood?\b/.test(q)) return 'LEGAL_CONSENT';
    // "I have read the above statement." (CIBC's voluntary-survey notice) acknowledges a notice.
    if (/^i (?:have )?read (?:and understood? )?(?:the|this|these) (?:above |preceding |following )?(?:statement|notice|policy|information|terms|disclosure)s?\b/.test(q)) return 'LEGAL_CONSENT';
    if (/\b(?:i agree|i consent|i authorize|i certify|by submitting|terms and conditions|privacy policy|electronic signature|legal authorization|accept the terms)\b/.test(q)) return 'LEGAL_CONSENT';
    // Attestations ("The information I have provided … is accurate and fully discloses …") are acknowledgements.
    if (/\b(?:information|answers|statements?|details)\b(?: \w+){0,4} provided\b.*\b(?:accurate|true|correct|complete)\b|\b(?:true|accurate) (?:and|&) (?:complete|correct)\b/.test(q)) return 'LEGAL_CONSENT';
    // "If I am not selected, I am interested in being considered for other similar roles" (talent pool).
    if (/\b(?:considered|consideration) for (?:other|future|similar|additional)\b|\btalent (?:pool|community|network)\b|\bregarding (?:other |future )(?:roles|positions|opportunities|openings|jobs)\b|\b(?:interested|consider(?:ed)?|contact(?:ed)?)\b.*\b(?:other|future) (?:similar )?(?:job |career |employment )?(?:roles|positions|opportunities|openings|jobs)\b/.test(q)) return 'TALENT_POOL';
    if (/^(?:did|have|do) you (?:include|included|provide|provided|add|added|attach|attached|share|shared|enter|entered|list|listed|submit|submitted)\b.*\b(?:linked ?in|github|git hub|portfolio|personal (?:website|site))\b/.test(q)) return 'PROFILE_LINK_INCLUDED';
    if (/\b(?:senior government officials?|government officials?|public officials?|foreign officials?|politically exposed|pep|sgo|government (?:employees?|employment|officers?))\b/.test(q)) return 'GOVERNMENT_OFFICIAL';
    if (/\b(?:senior commercial (?:person|persons|personnel)|scp)\b/.test(q)) return 'SENIOR_COMMERCIAL';
    if (/\bconflicts? of interest\b|\boutside (?:business|employment|business activities|activities|directorships?)\b|\b(?:financial|ownership|business) interests? in\b|\b(?:director|officer|board member) (?:of|at|for|on) (?:another|any other|a competitor|any competitor)\b/.test(q)) return 'CONFLICT_OF_INTEREST';
    if (/\b(?:relatives?|family members?|immediate family|related to|spouses?|in laws?|household members?|covered relationships?|romantic|intimate relationship)\b/.test(q) && /\b(?:work|works|working|employ|employed|employees?|staff|management|officers?|directors?)\b/.test(q)) return 'FAMILY_RELATIONSHIP';
    if ((/\b(?:know|acquainted with|friends? with|(?:personal|close|social) relationships? with)\b.*\b(?:anyone|someone|any ?one|any (?:current )?(?:employees?|persons?|individuals?|people|staff)|current employees?|employees?|staff|people)\b/.test(q)
      || /\b(?:friends?|acquaintances?)\b.*\b(?:work|works|working|employed|employees?|staff)\b/.test(q)) && !/\b(?:refer|referred|referral)\b/.test(q)) return 'KNOWS_EMPLOYEE';
    // Agreements with an employer come before availability: "…an agreement that would limit your availability".
    if (/\bnon (?:compete|competition|solicit|solicitation)\b|\brestrictive covenants?\b|\b(?:contractual|contract|legal|policy) (?:or (?:policy|contractual|legal) )?(?:restrictions?|obligations?|limitations?)\b|\bemployment agreement restrictions?\b/.test(q)
      || /\bagreements?\b.*\b(?:current|former|previous|prior|past) employers?\b.*\b(?:impact|affect|restrict|prevent|limit|prohibit)|\b(?:restrictions?|restricted|limitations?)\b.*\bagreements?\b.*\b(?:current|former|previous|prior|past) employers?\b/.test(q)) return 'NON_COMPETE';
    // Financial-industry screening (Nasdaq, banks): securities licences and regulator discipline.
    if (/\b(?:securities|finra|series \d+|sec) (?:licen[cs]es?|registrations?)\b|\b(?:hold|register)\b.*\bsecurities licen[cs]es?\b|\bsecurities licen[cs]es? or registrations?\b|\bregistered (?:with|by) (?:a |any )?(?:financial|securities|investment) (?:regulator|regulatory|authority|body)\b|\b(?:finra|iiroc|ciro|fca) (?:registered|certified|approved)\b/.test(q)) return 'SECURITIES_LICENSE';
    if (/\b(?:disciplinary actions?|sanctions?)\b/.test(q) && /\b(?:finra|securities|sec|regulator|regulatory|exchange|self regulatory|professional body|licensing body)\b/.test(q)) return 'REGULATORY_DISCIPLINE';
    // Country lists: "Please list each country where you hold citizenship / held permanent resident status / resided…".
    if (/\b(?:each|which|all|list|the) countr(?:y|ies)\b/.test(q) && /\bpermanent resident\b/.test(q) && /\bnot (?:a )?citizen\b/.test(q) && !/\bresided but\b/.test(q)) return 'OTHER_PERMANENT_RESIDENCE';
    if (/\b(?:each|which|all|list|the) countr(?:y|ies)\b/.test(q) && /\bresided\b/.test(q) && /\bnot (?:a )?citizen\b/.test(q)) return 'OTHER_RESIDENCE';
    if (/\b(?:sexual orientation)\b/.test(q)) return 'SEXUAL_ORIENTATION';
    if (/\b(?:[2s]*lgbt[qia+]*|queer community)\b/.test(q)) return 'LGBTQ_IDENTIFICATION';
    if (/\bgender identity\b/.test(q)) return 'GENDER_IDENTITY';
    if (/\bgender\b/.test(q)) return 'GENDER';
    if (/\b(?:sex|sex assigned at birth)\b/.test(q)) return 'SEX';
    if (/\bprotected veteran\b/.test(q)) return 'PROTECTED_VETERAN_STATUS';
    if (/\bveterans?\b|\bmilitary status\b/.test(q)) return 'VETERAN_STATUS';
    if (/\bmilitary (?:service|history)\b|\barmed forces\b|\b(?:served|serving|serve) (?:in|with) (?:the )?(?:military|army|navy|air force|marines?|marine corps|coast guard|national guard|reserves?|space force|canadian forces)\b|\bnational guard\b|\bactive duty\b/.test(q)) return 'MILITARY_SERVICE';
    if (/\bdisabilit(?:y|ies)\b/.test(q)) return 'DISABILITY_STATUS';
    if (/\b(?:hispanic|latino|latina|latinx)\b/.test(q)) return 'HISPANIC_LATINO';
    if (/\bvisible minorit(?:y|ies)\b/.test(q)) return 'VISIBLE_MINORITY';
    if (/\b(?:indigenous|aboriginal|first nations|metis|inuit)\b/.test(q)) return 'INDIGENOUS_IDENTIFICATION';
    if (/\b(?:race|ethnicity|ethnic)\b/.test(q)) return 'RACE_ETHNICITY';
    if (/\bpronouns?\b/.test(q)) return 'PRONOUNS';
    if (/\b(?:18|eighteen|legal (?:working )?age|age of majority|minimum age)\b/.test(q) && /\b(?:age|older|years old|at least|over|above)\b/.test(q)) return 'LEGAL_AGE';
    if (/\b(?:age range|age group|how old)\b/.test(q)) return 'AGE_RANGE';
    if (/\b(?:citizen|citizenship|nationality)\b/.test(q) || /\bu ?s person\b/.test(q)) return 'CITIZENSHIP';
    if (/\b(?:immigration status|permanent residen[ct]|residency status)\b/.test(q)) return 'IMMIGRATION_STATUS';
    if (/\b(?:sponsorship|sponsor|spon\w{0,4}ship|work permit|visa)\b/.test(q)) {
      if ((/\b(?:without|no need for|no sponsorship)\b/.test(q) && /\b(?:work|authorized|authorised|able|eligible)\b/.test(q)) || /\b(?:do not require|dont require|not require)\b/.test(q)&&/\b(?:authorized|authorised|eligible|able)\b/.test(q)) return 'WORK_AUTHORIZATION';
      if (/\bwork permit\b/.test(q) && !/\bsponsor/.test(q)) return 'WORK_PERMIT';
      if (/\btravel\b/.test(q)) return 'TRAVEL_VISA';
      return /\b(?:future|later|eventually|at (?:some|any) (?:point|time)|going forward|down the road)\b/.test(q) ? 'FUTURE_SPONSORSHIP' : 'VISA_SPONSORSHIP';
    }
    // "Can you submit verification of your identity and authorization to work…" is answered by being authorized.
    if (/\b(?:submit|provide|present|produce)\b.*\b(?:verification|proof|documentation|documents?)\b.*\b(?:authori[sz]ation|eligibility|right)\b.*\b(?:work|employ)/.test(q)) return 'WORK_AUTHORIZATION';
    if (/\b(?:authorized|authorised|eligible|right|permitted|entitled|allowed|legally able)\b.*\bwork\b|\bwork authori[sz]ation\b|\bauthori[sz]ation to (?:work|be employed)\b/.test(q)) return 'WORK_AUTHORIZATION';
    // iCIMS "Desired Salary": Amount (Numbers only) · Currency · Time Frame.
    if (/^(?:desired |expected )?amount(?: numbers only)?$/.test(q)) return 'SALARY_EXPECTATION';
    if (/\b(?:salary|compensation|hourly rate|pay expectations|contract rate|preferred currency|salary currency|wage|wages|rate of pay|pay rate|desired pay|expected pay)\b/.test(q)||q==='currency') return 'SALARY_EXPECTATION';
    if (/\b(?:trusted|entrusted|handled?|handling|access(?:ed)? to|worked with|responsible for)\b.*\bconfidential (?:information|data|records|matters)\b/.test(q)) return 'CONFIDENTIAL_INFO';
    if (/\b(?:convicted|conviction|criminal (?:record|offen[cs]es?|charges?)|felony|felonies|misdemeanou?rs?|pled guilty|pleaded guilty)\b/.test(q) && !/\bcheck\b/.test(q)) return 'CRIMINAL_RECORD';
    if (/\bdrivers? licen[cs]e\b|\bdriving licen[cs]e\b/.test(q)) return 'DRIVERS_LICENSE';
    if (/\btravel\b/.test(q) && (/%/.test(String(question)) || /\b(?:percent|percentage|how much|how often|what (?:amount|level|portion|proportion)|up to)\b/.test(q)) && (/\b(?:what|how|which)\b/.test(q) || !/\b(?:are|will|would|can|could|do|is) you\b|^(?:are|will|would|can|could|do|is)\b/.test(q))) return 'TRAVEL_PERCENTAGE';
    if (/\b(?:overtime|on call|weekends?|evenings?|night shifts?|shift work|rotating shifts?|extended hours|outside (?:of )?(?:normal|regular|standard|business) (?:working )?hours)\b/.test(q)) return 'EXTENDED_HOURS';
    if (/\bcurrently (?:employed|working)\b/.test(q) && !/\b(?:at|for|by|with)\b/.test(q)) return 'CURRENTLY_EMPLOYED';
    // "Please select the location you intend to work from" (Ashby, Thumbtack) asks where the candidate is, not remote yes/no.
    // "Where do you currently reside / live?" asks for the candidate's own location.
    // "Are you based in or willing to relocate to the Bay Area?" is answered by relocation (Yes when either holds).
    if (/^are you (?:currently )?(?:living|residing|located|based) in\b/.test(q) && !/\brelocat/.test(q)) return 'CURRENT_RESIDENCE';
    if (/^(?:where|in which (?:country|province|state|city)|which (?:country|province|state|city)) (?:do|are) you (?:currently )?(?:reside|live|located|based)\b|\bcountry of residence\b|\bcurrent(?:ly)? (?:reside|residing)\b/.test(q)) return 'CURRENT_RESIDENCE';
    if (/\b(?:province|state|territory|location|region)\b.*\byou(?: ll| will|ll| are going to| would| plan to)? be working from\b|\b(?:location|where)\b.*\b(?:intend|plan|going|expect|want)s? to work from\b|\bwork(?:ing)? from (?:which|what) (?:location|state|province|country)\b|\bselect (?:the|your) location\b|\bwhich (?:state|province|location) (?:will|would) you (?:be )?work(?:ing)? from\b/.test(q)) return 'WORK_FROM_LOCATION';
    if (/\brelocat(?:e|ion|ing)\b/.test(q)) return 'RELOCATION';
    // Open-ended "Tell us about / describe your experience working remotely" is an essay, not a Yes/No preference.
    if (/^(?:tell us|tell me|describe|explain|share|walk us through|talk about|what (?:is|was) your experience)\b/.test(q)) return 'UNKNOWN';
    if (/\b(?:onsite|on site|hybrid|remote|commut)\b/.test(q)) return 'WORK_ARRANGEMENT';
    if (/\b(?:work|working|be) (?:from|at|in) (?:our|the)\b.{0,40}\b(?:hq|headquarters|office|offices|campus)\b/.test(q)) return 'WORK_ARRANGEMENT';
    // "Are you able to come into our Toronto office 3 times per week?" asks about in-office attendance.
    if (/\b(?:come|coming|go|going|be|work|working|report|commute)\b(?: \w+){0,2} (?:in|into|to|at|from) (?:the|our|an?)?(?: \w+){0,2} office\b|\bin office\b|\bin the office\b/.test(q)) return 'WORK_ARRANGEMENT';
    if (/\b(?:willing.*travel|business travel)\b/.test(q) || /\btravel\b/.test(q) && /\b(?:able|comfortable|open|okay|ok|requires?|required|involves?)\b/.test(q)) return 'BUSINESS_TRAVEL';
    if (/\b(?:office location|preferred location|time zone|timezone)\b/.test(q)) return 'WORK_LOCATION';
    if (/\b(?:notice period|weeks notice)\b/.test(q)) return 'NOTICE_PERIOD';
    // Schedule questions ("Please list the days and hours you are available to work", "How long can you commit to
    // this availability?") are not start-date questions.
    if (/\bpreferred (?:contact|method of contact|contact method|way to (?:contact|reach))\b|\bhow (?:should|would you like|do you prefer) (?:we|us to) (?:contact|reach)\b/.test(q)) return 'CONTACT_METHOD';
    if (/\b(?:days and hours|days hours|hours you are available|days you are available|available (?:days|hours|shifts)|list the days|what (?:days|hours|shifts)|which (?:days|shifts)|shift availability|schedule availability|weekly availability)\b/.test(q)) return 'WORK_HOURS';
    if (/\bhow long (?:can|could|will|would) you commit\b|\bcommit to (?:this|the|that) (?:availability|schedule|role|position|job)\b|\bhow long (?:do you plan|are you planning|would you plan) to stay\b|\blength of (?:commitment|employment)\b/.test(q)) return 'COMMITMENT_DURATION';
    if (/\b(?:earliest|available|availability|start date|full time|part time|contract availability|when (?:can|could|would) you (?:start|begin|join)|able to (?:start|begin|join))\b/.test(q)) return 'AVAILABILITY';
    if (/\b(?:background|reference) checks?\b/.test(q) || /\bbackground screening\b/.test(q)) return 'BACKGROUND_CHECK';
    if (/\bdrug\b/.test(q)) return 'DRUG_SCREENING';
    if (/\bsecurity clearance\b/.test(q)) return 'SECURITY_CLEARANCE';
    if (/\bdebar(?:red|ment)\b|\bdeclared ineligible\b|\bexcluded from (?:any )?(?:federal|government) (?:contracts?|programs?|procurement)\b/.test(q)) return 'DEBARMENT';
    if (/\b(?:family|relatives|relationship)\b/.test(q)) return 'FAMILY_RELATIONSHIP';
    // "Who referred you?" / "Referrer's name" asks for a person, not Yes/No.
    if (/\bwho (?:referred|refer)\b|\b(?:name|email) of (?:the )?(?:person|employee|individual|referr\w*) (?:who )?refer|\breferr(?:er|ing (?:employee|person))(?: s)? (?:name|email|full name)\b|^referred by$|^referral name$|^referrer$/.test(q)) return 'REFERRER_NAME';
    if (/\b(?:referr(?:ed|al|ing)|employee referral|referring employee|were you referred|refers? you)\b/.test(q)) return 'EMPLOYEE_REFERRAL';
    if (/\b(?:hear(?:d)? about|learn(?:ed)? (?:about|of)|find out|came? across|discovery source|how did you (?:find|learn|hear) (?:out )?(?:about )?(?:us|this|the (?:job|role|position|posting|opportunity|opening)|our|[a-z]+ (?:job|role|position))|how did you hear\b|first hear|application source|source of hire|where did you (?:see|find|hear)|how did you come to know)\b/.test(q)) return 'APPLICATION_SOURCE';
    // "What best describes the type/s of companies you've worked for?" is about kinds of employers, not this one.
    if (/\b(?:types?|kinds?|sorts?) (?:s )?of (?:companies|employers|organi[sz]ations|businesses)\b/.test(q)) return 'UNKNOWN';
    if (/\b(?:ever worked|previously employed|previous employment|worked (?:at|for)|worked with (?:us|our (?:company|team|firm))\b|employed (?:by|at|with)|been employed|employee of|former employee|partner (?:at|of|with)|were you a partner|currently (?:work|employed)|current (?:associate|employee|team member|staff member)|paid employee|previously applied)\b/.test(q)) return 'PREVIOUS_EMPLOYMENT';
    if (/\b(?:highest degree|highest.*education|education level|highest qualification)\b/.test(q)) return 'EDUCATION_LEVEL';
    // Workday "Languages" entries: the language, then its levels (Listening / Oral/Speaking / Reading / Writing / Overall).
    if (/^(?:listening|reading|writing|oral|speaking|oral ?\/? ?speaking|overall|comprehension|fluency|proficiency)(?: (?:level|proficiency|skills?))?$/.test(q)) return 'LANGUAGE_LEVEL';
    if (/^(?:language|languages)$/.test(q)) return 'SPOKEN_LANGUAGES';
    if (/\blanguages? (?:do )?you (?:speak|know)\b|\blanguages you speak\b|\bwhich languages\b|\bspoken languages?\b|\blanguages? (?:spoken|fluency)\b/.test(q)) return 'SPOKEN_LANGUAGES';
    if (/^(?:today'?s |current |signature |signed )?date(?: signed| of signature| today)?$|^date \(?mm\/dd\/yyyy\)?$/.test(q)) return 'TODAY_DATE';
    // "When are you graduating? (month and year)": the end of your latest education.
    if (/\bwhen (?:are|did|will|do) you (?:expect to )?graduat|\b(?:expected|anticipated) (?:graduation|completion)(?: date)?\b|\bgraduation (?:month|month and year)\b/.test(q) && !/\bhigh school\b/.test(q)) return 'GRADUATION_DATE';
    // "Which university are you attending or did you last attend?" / "School name": the school itself, from education.
    if (!/\bhigh school\b/.test(q) && (/\b(?:which|what|name of (?:the |your )?)\b.{0,30}\b(?:university|college|school|institution)\b.{0,40}\b(?:attend\w*|graduat\w*|stud(?:y|ied|ying)|enrolled)\b/.test(q) || /^(?:(?:your )?(?:school|university|college|institution)(?: name)?|name of (?:school|university|college|institution))$/.test(q))) return 'SCHOOL';
    // "Do you have a minimum of 7 years of experience building software?": a Yes/No on total professional years.
    if (/\b(?:minimum of|at least|more than|over|min) \d+\+? years?\b|\b\d+\+ years?\b/.test(q) && /\b(?:experience|worked|working)\b/.test(q) && /\b(?:software|engineering|professional|industry|developer|engineer|programming|coding|building|work)\b/.test(q) && !technology(q) && /^(?:do|did|have|has|are|is|can)\b/.test(q)) return 'PROFESSIONAL_EXPERIENCE';
    if (/\b(?:experience|how many years|years using|years with)\b/.test(q)) {
      if (/\bhow many years\b/.test(q) && /\b(?:directly related to|related to (?:this|the) (?:role|position|job)|relevant (?:to (?:this|the) (?:role|position))?|for (?:this|the) (?:role|position))\b/.test(q) && !technology(q)) return 'PROFESSIONAL_EXPERIENCE';
      if (/\b(?:professional|industry|work|full time|internship|software (?:development|engineering)|backend|frontend|full stack|ai engineering)\b/.test(q) && !technology(q)) return 'PROFESSIONAL_EXPERIENCE';
      if (technology(q) || /\b(?:tools|technolog|programming|framework|cloud|database|ai assisted)\b/.test(q)) return 'TECHNOLOGY_EXPERIENCE';
    }
    if (/\b(?:why.*interested|interest.*company|why.*join)\b/.test(q)) return 'COMPANY_INTEREST';
    if (/\b(?:why|motivation|resonates|tell us|describe|achievements|challenging project|leadership|system design)\b/.test(q)) return 'MOTIVATION';
    return 'UNKNOWN';
  }
  const techAliases = {JavaScript:['javascript','java script'],TypeScript:['typescript','type script'],'Node.js':['node js','nodejs'],'Express.js':['express js','expressjs'],'Spring Boot':['spring boot'],PostgreSQL:['postgresql','postgres'],AWS:['aws','amazon web services'],GCP:['gcp','google cloud'],LLMs:['llms','llm','large language model'],React:['react','reactjs','react js'],Java:['java'],Python:['python'],NestJS:['nestjs','nest js'],FastAPI:['fastapi','fast api'],MySQL:['mysql','my sql'],MongoDB:['mongodb','mongo db'],Redis:['redis'],Kafka:['kafka'],Elasticsearch:['elasticsearch','elastic search'],Azure:['azure'],Docker:['docker'],Kubernetes:['kubernetes','k8s'],RAG:['rag','retrieval augmented generation'],LangChain:['langchain','lang chain'],LangGraph:['langgraph','lang graph'],'AI Agents':['ai agents','ai agent'],MCP:['mcp','model context protocol']};
  const techPatterns = Object.entries(techAliases).sort((a,b) => b[1][0].length-a[1][0].length).map(([name, aliases]) => [name, new RegExp(`\\b(?:${aliases.join('|')})\\b`)]);
  function technology(q) { return techPatterns.find(([, re]) => re.test(q))?.[0] || null; }
  // Job level from the title, then the posting's required experience; mid when nothing says otherwise.
  const DEFAULT_SALARY = { entry: 75000, mid: 85000, senior: 100000 };
  function seniority(title = '', description = '') {
    const t = ' ' + normalize(title) + ' ';
    if (/ (?:senior|sr|staff|principal|lead|architect|head|director|manager|vp|vice president|chief|distinguished|fellow|iii|iv|v|l5|l6|l7|e5|e6|level (?:3|4|5|iii|iv)) /.test(t)) return { level: 'senior', reason: `"${title.trim()}" is a senior title` };
    if (/ (?:junior|jr|entry level|entry|new grad|new graduate|graduate|intern|internship|co op|coop|apprentice|trainee|early career|i|1|level (?:1|i)|l3|e3) /.test(t)) return { level: 'entry', reason: `"${title.trim()}" is an entry-level title` };
    if (/ (?:ii|2|intermediate|mid|mid level|level (?:2|ii)|l4|e4) /.test(t)) return { level: 'mid', reason: `"${title.trim()}" is a mid-level title` };
    const years = [...normalize(description).matchAll(/\b(\d{1,2}) ?\+? ?(?:(?:-|to|–| ) ?\d{1,2} ?\+? ?)?(?:plus )?(?:or more )?years?\b(?: of)?(?: [\w-]+){0,4} (?:experience|exp)\b/g)].map(m => Number(m[1])).filter(n => n > 0 && n < 30);
    // The largest figure is the overall requirement ("8+ years … with a minimum of 2 years of TypeScript").
    if (years.length) { const min = Math.max(...years); return { level: min <= 2 ? 'entry' : min <= 4 ? 'mid' : 'senior', reason: `the posting asks for ${min}+ years of experience` }; }
    return { level: 'mid', reason: 'no level in the title or posting, so mid level is assumed' };
  }
  function professionalYears(entries, now = new Date()) {
    if (!entries?.length || entries.some(e => !/^\d{4}-\d{2}$/.test(e.startDate) || !e.current && !/^\d{4}-\d{2}$/.test(e.endDate))) return null;
    const month = date => Number(date.slice(0,4))*12 + Number(date.slice(5,7))-1;
    const current = now.getUTCFullYear()*12 + now.getUTCMonth();
    const ranges = entries.map(e => [month(e.startDate), e.current ? current : Math.min(current,month(e.endDate)+1)]).filter(([a,b]) => a < b).sort((a,b) => a[0]-b[0]);
    let total = 0, end = -Infinity;
    for (const [start, finish] of ranges) { total += Math.max(0,finish-Math.max(start,end)); end = Math.max(end,finish); }
    return Math.floor(total/12*10)/10;
  }
  // Degree level of free text ("Master's Degree", "M.Sc.", "Graduate Degree (Masters)", "Undergraduate") for answer matching.
  function degreeLevel(value) {
    const t = ' ' + normalize(value) + ' ';
    if (/ some (?:college|university)| no degree | incomplete /.test(t)) return null;
    if (/ (?:phd|ph d|doctorate|doctoral|doctor of|dphil|d phil) /.test(t)) return 'doctorate';
    if (/ (?:master|masters|msc|m sc|ms|m s|ma|m a|mba|meng|m eng|mfa|llm|postgraduate|post graduate)(?: |$)/.test(t) || / graduate (?:degree|level|school) /.test(t) && !/ undergraduate /.test(t)) return 'master';
    if (/ (?:bachelor|bachelors|bsc|b sc|bs|b s|ba|b a|beng|b eng|bba|bcom|undergraduate|baccalaureate|university degree) /.test(t)) return 'bachelor';
    if (/ (?:associate|associates|aa|as|aas) (?:degree|of)? ?/.test(t) && / associate/.test(t)) return 'associate';
    if (/ (?:college|diploma|advanced diploma|cegep|technical|vocational|trade) /.test(t)) return 'diploma';
    if (/ (?:high school|secondary|ged|grade 12) /.test(t)) return 'high school';
    return null;
  }
  // Where-did-you-hear lists often have categories instead of site names ("Social Network", "Job Board").
  // Returns the best option for a source answer when no option names it, or null; "Other" is never chosen.
  const SOURCE_FALLBACK = [
    [/^linked ?in$/, [/\bsocial (?:network|networking|media|site)s?\b|\blinked ?in\b/, /\bjob (?:board|site|posting|search|portal)s?\b|\bonline job/, /\b(?:internet|online)\b/]],
    [/^(?:indeed|glassdoor|zip ?recruiter|monster|workopolis|job ?bank|simply ?hired|wellfound|angel ?list|dice)$/, [/\bjob (?:board|site|posting|search|portal)s?\b|\bonline job/, /\b(?:internet|online)\b/]],
    [/^(?:company|corporate|career|careers) (?:website|site|page)$/, [/\b(?:company|corporate|career|careers) (?:website|site|page)\b/, /^website$/]],
  ];
  // Months an option stands for ("6-12 months" → 12, "1 year+" → 13, "Long term / Permanent" → 999), or null.
  function months(option) {
    const o = normalize(option);
    if (/\b(?:long term|permanent|indefinite(?:ly)?|ongoing|no end|as long as)\b/.test(o)) return 999;
    const nums = [...o.matchAll(/(\d+(?:\.\d+)?) ?(?:\+|plus)? ?(?:(?:-|to) ?(\d+(?:\.\d+)?) ?)?(months?|years?|yrs?|weeks?)/g)].map(m => Number(m[2] ?? m[1]) * (/^y/.test(m[3]) ? 12 : /^w/.test(m[3]) ? 0.25 : 1));
    if (!nums.length) return null;
    return Math.max(...nums) + (/\+|\bplus\b|\bmore than\b|\bover\b|\bor (?:more|longer)\b/.test(o) ? 1 : 0);
  }
  function optionFallback(options, answer) {
    const a = normalize(answer);
    if (/^(?:long term|longest|permanent|indefinite(?:ly)?)$/.test(a)) {
      const scored = optionTexts(options).map(o => [o, months(o)]).filter(([, m]) => m !== null);
      if (!scored.length) return null;
      const best = Math.max(...scored.map(([, m]) => m)), top = scored.filter(([, m]) => m === best);
      return top.length === 1 ? top[0][0] : null;
    }
    // Places: "California, United States" → "California (CA)" — the option that starts with the region name.
    if (String(answer).includes(',')) {
      const region = normalize(String(answer).split(',')[0]), texts0 = optionTexts(options);
      const hits = region ? texts0.filter(o => { const n = normalize(o); return n === region || n.startsWith(region + ' '); }) : [];
      if (hits.length === 1) return hits[0];
    }
    // Start-date choices: "Immediately" → "Can start immediately - no notice required"; "2 weeks" → "Need to give 2 weeks notice".
    const texts = optionTexts(options);
    if (/^(?:immediately|immediate|asap|now)$/.test(a)) { const hits = texts.filter(o => /\bimmediate(?:ly)?\b/.test(normalize(o)) && !/\bnot\b/.test(normalize(o))); return hits.length === 1 ? hits[0] : null; }
    const weeks = /^(\d+) weeks?(?: notice)?$/.exec(a);
    if (weeks) { const hits = texts.filter(o => new RegExp(`\\b${weeks[1]} ?\\+? weeks?\\b`).test(normalize(o))); return hits.length === 1 ? hits[0] : null; }
    // "No" on a list without a No ("Former Employee / Former Intern / … / N/A"): the not-applicable option.
    // "Yes" to a one-box acknowledgement whose only option is the notice's own name ("Job Applicant Data Protection Notice").
    if (a === 'yes' && texts.length === 1 && !/\b(?:no|not|decline|dont|disagree)\b/.test(normalize(texts[0]))) return texts[0];
    if (a === 'no') { const hits = texts.filter(o => /^(?:n a|na|none|not applicable|never|none of the above|i have not|i have never|no(?: [a-z]+){0,3})$/.test(normalize(o))); return hits.length === 1 ? hits[0] : null; }
    const tiers = SOURCE_FALLBACK.find(([re]) => re.test(a))?.[1];
    if (!tiers) return null;
    const labels = optionTexts(options).filter(o => !/^other\b/i.test(normalize(o)));
    for (const tier of tiers) { const hits = labels.filter(o => tier.test(normalize(o))); if (hits.length === 1) return hits[0]; if (hits.length > 1) return null; }
    return null;
  }
  function optionMatch(option, answer) {
    const a = normalize(answer), o = normalize(String(option ?? '').replace(/\s*\((?:canada|united states(?: of america)?|usa|us|uk|united kingdom)\)\s*$/i,''));
    if (isNonDisclosure(answer)) return isNonDisclosure(option);
    if (o === a || o.replace(/ /g,'') === a.replace(/ /g,'')) return true;
    // Self-identification options are often phrased as statements, e.g. "I am not a protected veteran".
    if (a === 'no' && /^(?:i am not|im not|i m not|i have not|i havent|i have never|not a|never served|never)\b/.test(o)) return true;
    if (a === 'yes' && /^(?:i (?:agree|consent|accept|acknowledge|understand|confirm|have read)|agree|accept|acknowledged?)\b/.test(o) && !/\b(?:not|dont|disagree|decline)\b/.test(o)) return true;
    if (a === 'yes' || a === 'no') return new RegExp(`^${a}(?:$| )`).test(o);
    if (/^\d+(?:\.\d+)?$/.test(a)) {
      const n = Number(a), range = /^(\d+(?:\.\d+)?) (?:to )?(\d+(?:\.\d+)?)(?: years?)?$/.exec(o);
      if (range) return n >= Number(range[1]) && n <= Number(range[2]);
      const lower = /^(\d+(?:\.\d+)?)\+(?: years?)?$/.exec(o);
      if (lower) return n >= Number(lower[1]);
      const less = /^(?:less than|under) (\d+(?:\.\d+)?)(?: years?)?$/.exec(o);
      if (less) return n < Number(less[1]);
      const upTo = /^(?:up to|maximum|max) (\d+(?:\.\d+)?)(?: years?)?$|^(\d+(?:\.\d+)?) or less$/.exec(o);
      if (upTo) return n <= Number(upTo[1] ?? upTo[2]);
    }
    const da = degreeLevel(a), dopt = degreeLevel(o);
    return Boolean(da && dopt && da === dopt);
  }
  // Citizenships that visit without a visa (visa waiver / ETA / eTA), by destination.
  const VWP = ['Andorra','Australia','Austria','Belgium','Brunei','Chile','Croatia','Czech Republic','Denmark','Estonia','Finland','France','Germany','Greece','Hungary','Iceland','Ireland','Israel','Italy','Japan','Latvia','Liechtenstein','Lithuania','Luxembourg','Malta','Monaco','Netherlands','New Zealand','Norway','Poland','Portugal','Qatar','Romania','San Marino','Singapore','Slovakia','Slovenia','South Korea','Korea','Spain','Sweden','Switzerland','Taiwan','United Kingdom','UK'];
  const VISA_FREE = { 'United States': ['Canada','Bermuda',...VWP], Canada: ['United States',...VWP,'Mexico'], 'United Kingdom': ['United States','Canada',...VWP.filter(c => c !== 'United Kingdom' && c !== 'UK')] };
  const AUTHORIZATION = new Set(['WORK_AUTHORIZATION','VISA_SPONSORSHIP','FUTURE_SPONSORSHIP','IMMIGRATION_STATUS','CITIZENSHIP','WORK_PERMIT','TRAVEL_VISA']);
  const DEMOGRAPHIC = new Set(['VETERAN_STATUS','PROTECTED_VETERAN_STATUS','MILITARY_SERVICE','DISABILITY_STATUS','RACE_ETHNICITY','HISPANIC_LATINO','VISIBLE_MINORITY','INDIGENOUS_IDENTIFICATION','PRONOUNS','AGE_RANGE']);
  // Intents answered from one saved preference: [section, key, source, confidence].
  const PREFERENCE = {
    SECURITIES_LICENSE:['eligibility','securitiesLicense','eligibility-preference',1], REGULATORY_DISCIPLINE:['eligibility','regulatoryDiscipline','eligibility-preference',1],
    GOVERNMENT_OFFICIAL:['eligibility','governmentOfficial','eligibility-preference',1], SENIOR_COMMERCIAL:['eligibility','seniorCommercialReferral','eligibility-preference',1],
    LEGAL_AGE:['eligibility','legalAge','eligibility-preference',1], DRIVERS_LICENSE:['eligibility','driversLicense','eligibility-preference',1],
    CRIMINAL_RECORD:['eligibility','criminalConviction','eligibility-preference',1],
    DEBARMENT:['eligibility','debarred','eligibility-preference',1],
    RELOCATION:['employment','willingToRelocate','employment-preference'], NON_COMPETE:['employment','nonCompete','employment-preference'],
    SECURITY_CLEARANCE:['employment','securityClearance','employment-preference'],
    NOTICE_PERIOD:['availability','noticePeriod','availability-preference'], WORK_HOURS:['availability','workHours','availability-preference',0.9],
    COMMITMENT_DURATION:['availability','commitment','availability-preference',0.9],
  };
  // Intents with an employer-specific answer (Preferences → companies) before the general one: [company key, employment key, source].
  const COMPANY_PREFERENCE = {
    FAMILY_RELATIONSHIP:['familyRelationship','relativesAtEmployer','employment-preference'], EMPLOYEE_REFERRAL:['referral','referredByEmployee','employment-preference'],
    KNOWS_EMPLOYEE:['knowsEmployee','knowsEmployee','profile-conflict-of-interest'], CONFLICT_OF_INTEREST:['conflictOfInterest','conflictOfInterest','profile-conflict-of-interest'],
  };
  function resolve(question, options = [], profile = {}, context = {}) {
    const policy = globalThis.ApplyKitPolicy || (typeof require === 'function' ? require('./application-policy.js') : null);
    const preferences = policy.effective(context.preferences, profile), q = normalize(core(question)), fullQ = normalize(question), intent = classify(question);
    // A question that names several countries has no single jurisdiction; one that names none is about the job's.
    // "…to remain in your current location" / "where you currently live" is about the candidate's own country, not the job's.
    const ownPlace = /\b(?:remain|stay|work) in your current (?:location|country)\b|\bwhere you (?:currently )?(?:live|reside)\b|\byour (?:current )?country of residence\b|\b(?:country|location|place) (?:where |that |which )?you (?:currently )?(?:live|reside|are based)\b/.test(q);
    const country = jurisdiction(question) || (ownPlace && profile.country) || (countriesIn(q).length ? null : context.country) || null;
    const result = { originalQuestion: question, intent, resolvedAnswer: null, matchingAvailableOption: null, source: 'manual-review', confidence: 0, jurisdiction: country, manualReview: true, reason: 'No confirmed answer is available.' };
    function done(answer, source, confidence = 0.98) {
      if (answer === undefined || answer === null || answer === '') return result;
      const value = typeof answer === 'boolean' ? answer ? 'Yes' : 'No' : String(answer);
      let matches = optionTexts(options).filter(o => optionMatch(o,value));
      // Schools listed per campus ("University of Washington - Seattle"): the campus where you studied.
      if (!matches.length && intent === 'SCHOOL' && globalThis.ApplyKitAdapters) matches = optionTexts(options).filter(o => ApplyKitAdapters.matches(o, value, 'school', profile));
      if (!matches.length && options.length) { const near = optionFallback(options, value); if (near) matches = [near]; }
      // "LinkedIn" when the list has "LinkedIn (Job Posting)" / "LinkedIn (Company Page)": the job-posting one, else the first.
      if (!matches.length && options.length && !/^(?:yes|no)$/i.test(value)) { const starts = optionTexts(options).filter(o => normalize(o).startsWith(normalize(value) + ' ')); if (starts.length) matches = [starts.find(o => /\b(?:job|post|posting|listing|ad|advert)\b/i.test(o)) || starts[0]]; }
      result.resolvedAnswer = value; result.source = source; result.confidence = confidence;
      if (options.length && !matches.length) { result.reason = 'The configured answer has no matching available option.'; return result; }
      if (new Set(matches.map(normalize)).size > 1 && !isNonDisclosure(value)) { result.reason = 'More than one option matches; review the ambiguous choices.'; return result; }
      result.matchingAvailableOption = matches[0] || null; result.manualReview = false; result.reason = ''; return result;
    }
    // Marketing opt-ins (SMS / WhatsApp / newsletters / "receive communications about future openings") are always
    // left unticked, or answered with the opt-out choice, whatever the consent setting says.
    const MARKETING = /\b(?:sms|text messages?|texts|whats ?app|newsletters?|marketing|promotional|job alerts?|email updates|receive (?:communications|emails?|updates|news|information))\b/;
    const optionWords = normalize(optionTexts(options).join(' | '));
    if (['LEGAL_CONSENT','TALENT_POOL','UNKNOWN'].includes(intent) && (MARKETING.test(fullQ) || options.length <= 4 && MARKETING.test(optionWords))) {
      const out = optionTexts(options).find(o => /^(?:no|not|i do not|i don t|i dont|do not|don t|decline|opt out|unsubscribe)\b/.test(normalize(o)) || /\bdo not (?:consent|agree|wish|want|contact)\b|\bnot (?:interested|contact)\b/.test(normalize(o)));
      if (out) return done(out, 'marketing-opt-out', 1);
      if (!options.length) return done('No', 'marketing-opt-out', 1);
      result.reason = 'Marketing opt-ins are left to you.'; return result;
    }
    if (intent === 'LEGAL_CONSENT') {
      // Opt-out preference: acknowledgement/consent boxes ("I have read and consent") may be accepted. Signatures stay manual,
      // and so do consents to biometric analysis or interview recording (Gem/Blue J), which are real choices.
      if (preferences.automatic?.autoConsent === true && !/\b(?:signature|sign(?:ed)? (?:your|my|full)? ?name|type your (?:full )?name|initials)\b/.test(fullQ) && !/\b(?:biometric|facial|voice (?:print|characteristics)|recording|recorded|record (?:my|the|your) interview|deepfake)\b/.test(fullQ)) return done('Yes','consent-preference',1);
      result.reason = 'Legal consent and submission are manual only.'; return result;
    }
    // "If you answered Yes, please give details. If you answered No, enter N/A": the No branch has a set answer.
    if (intent === 'CONDITIONAL_DETAILS' && /\bif (?:you (?:answered|selected|said|chose)|(?:the |your )?answer (?:is|was)) no\b[^?]*?\b(?:enter|write|type|put|input|answer|state)\b (?:n a|na|none|not applicable)\b/.test(fullQ)) return done('N/A','conditional-no-answer',0.95);
    if (intent === 'CONDITIONAL_DETAILS') { result.reason = 'Details are only needed after answering Yes to the previous question.'; return result; }
    if (fixedPrivate.has(intent)) return done('Prefer not to answer','mandatory-non-disclosure',1);
    if (intent === 'CITIZENSHIP') {
      // Citizenship: your answer in Common Q&A, otherwise your home country when you can work there with no sponsorship
      // now or later (set it in Common Q&A if you are a permanent resident there, not a citizen).
      const home = profile.country || preferences.location?.country, homeFacts = preferences.countries?.[home] || {};
      const unrestricted = facts => facts && facts.workAuthorized === true && facts.requiresSponsorship !== true && facts.futureSponsorship !== true;
      const saved = String(preferences.eligibility.citizenship || '').split(/\s*[,;/]\s*|\s+and\s+/).map(v => v.trim()).filter(Boolean);
      const list = saved.length ? saved : unrestricted(homeFacts) && home ? [home] : [];
      const named = jurisdiction(question);
      // "Are you a U.S. citizen, national, lawful permanent resident, asylee or refugee?" (US-person status).
      // "Are you a U.S. Person?" (export control) means citizen, national, permanent resident, asylee or refugee.
      if (named && (/\bpermanent resident|green card|asylee|refugee\b/.test(fullQ) || /\bu ?s person\b/.test(q)) && /^(?:are|is) you\b/.test(q)) {
        const facts = preferences.countries?.[named];
        if (list.includes(named) || unrestricted(facts)) return done('Yes','citizenship-preference',0.95);
        if (facts?.futureSponsorship === true || facts?.requiresSponsorship === true || facts?.workAuthorized === false) return done('No','citizenship-preference',0.95);
        return result;
      }
      if (named && /^(?:are|is) you\b/.test(q)) return list.length ? done(list.includes(named) ? 'Yes' : 'No','citizenship-preference',saved.length ? 1 : 0.85) : result;
      // "Are you a citizen, national or permanent resident of Iran, Cuba, North Korea or Syria?": Yes only if one of yours is listed.
      const LISTED = ['Iran','Cuba','North Korea','Syria','Russia','Belarus','Venezuela','Sudan','Myanmar','China','Canada','United States','United Kingdom','India','Germany','Australia','Mexico','France'];
      const several = LISTED.filter(c => new RegExp(`\\b${normalize(c)}\\b`).test(q));
      if (several.length > 1 && /\b(?:are|is) you (?:a |an )?(?:citizen|national|permanent resident|resident)\b/.test(fullQ) && list.length) {
        const pr = /\bpermanent resident\b/.test(fullQ) ? String(preferences.eligibility.otherPermanentResidence || '').split(/\s*[,;/]\s*/).filter(v => v && !/^none$/i.test(v)) : [];
        return done([...list, ...pr].some(c => several.some(x => normalize(x) === normalize(c))) ? 'Yes' : 'No', 'citizenship-preference', saved.length ? 1 : 0.85);
      }
      // Lists and free text ("Please list each country where you hold citizenship", "Nationality").
      if (!named && list.length) {
        const texts = optionTexts(options);
        if (!texts.length) return done(list.join(', '),'citizenship-preference',saved.length ? 1 : 0.85);
        const pick = list.map(c => texts.find(t => normalize(t) === normalize(c) || optionMatch(t, c) || (c === 'United States' && /^(?:us|usa|u s|united states(?: of america)?)$/.test(normalize(t))))).find(Boolean);
        if (pick) return done(pick,'citizenship-preference',saved.length ? 1 : 0.85);
      }
    }
    const authorizationIntent = AUTHORIZATION.has(intent);
    // Work rights for any country: your saved answers for that country, else your list of countries where you need no
    // sponsorship (empty: where you live) and, everywhere else, your answer about sponsorship elsewhere.
    const home = profile.country || '';
    const workCountries = (Array.isArray(preferences.eligibility.workCountries) ? preferences.eligibility.workCountries : []).filter(Boolean);
    const freeIn = workCountries.length ? workCountries : home && preferences.countries?.[home]?.workAuthorized !== false && preferences.countries?.[home]?.requiresSponsorship !== true ? [home] : [];
    const defaultFacts = (globalThis.ApplyKitPolicy || policy).defaults().countries;
    const rightsFor = c => {
      const saved = preferences.countries?.[c];
      // The built-in United States answers don't count once your list says where you can work.
      // Older profiles say only "authorized, no sponsorship now": with no sponsorship now, none is needed later either.
      if (saved && !(workCountries.length && !workCountries.includes(c) && JSON.stringify(saved) === JSON.stringify(defaultFacts[c]))) return saved.workAuthorized === true && saved.requiresSponsorship === false && typeof saved.futureSponsorship !== 'boolean' ? { ...saved, futureSponsorship: false } : saved;
      if (!freeIn.length) return null;
      if (freeIn.includes(c)) return { workAuthorized: true, requiresSponsorship: false, futureSponsorship: false, workPermitRequired: false };
      const sponsor = preferences.eligibility.sponsorshipElsewhere !== false;
      return { workAuthorized: false, requiresSponsorship: sponsor, futureSponsorship: sponsor, workPermitRequired: true };
    };
    // "Describe your legal right to work…" in a text box: one plain statement from those facts.
    if (['WORK_AUTHORIZATION','VISA_SPONSORSHIP','FUTURE_SPONSORSHIP','WORK_PERMIT','IMMIGRATION_STATUS'].includes(intent) && !options.length && !context.combo && (context.inputType === 'textarea' || context.inputType === 'text' && /\b(?:describe|explain|details?|what (?:type|kind)|status|provide|list|specify|elaborate)\b/.test(fullQ)) && freeIn.length) {
      const the = c => /^(?:United States|United Kingdom|Netherlands|Philippines|United Arab Emirates|Czech Republic|Dominican Republic|Bahamas)$/.test(c) ? 'the ' + c : c;
      const list = l => (l = l.map(the), l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0]);
      const facts = country ? rightsFor(country) : null, visa = String(preferences.eligibility.visaStatus || '').trim();
      const citizen = String(preferences.eligibility.citizenship || '').trim();
      const parts = [`I am authorized to work in ${list(freeIn)} without sponsorship${citizen ? ` (citizen of ${citizen})` : ''}.`];
      if (visa) parts.push(`My current status: ${visa.replace(/\.$/, '')}.`);
      if (country && !freeIn.includes(country)) parts.push(facts?.requiresSponsorship ? `I would need visa sponsorship to work in ${the(country)}.` : `I would not need visa sponsorship to work in ${the(country)}.`);
      else if (!country) parts.push(preferences.eligibility.sponsorshipElsewhere !== false ? 'I would need visa sponsorship to work in other countries.' : 'I would not need visa sponsorship to work in other countries.');
      // A Yes/No question in a text box ("Do you … require sponsorship…?") starts with the answer itself.
      if (/^(?:do|does|are|is|will|would|have|has|can|could)\b/.test(q) && facts) {
        const yes = ['VISA_SPONSORSHIP','FUTURE_SPONSORSHIP'].includes(intent) ? (/\bnow\b/.test(q) && /\bfuture\b/.test(q) ? facts.requiresSponsorship || facts.futureSponsorship : intent === 'FUTURE_SPONSORSHIP' ? facts.futureSponsorship : facts.requiresSponsorship) : facts.workAuthorized;
        if (typeof yes === 'boolean') parts.unshift(yes ? 'Yes.' : 'No.');
      }
      return done(parts.join(' '), 'country-preference', 0.95);
    }
    if(authorizationIntent&&!country){result.reason='Job jurisdiction is unknown; a Canadian answer cannot be assumed.';return result;}
    const allAnswers = [...(preferences.answers || []), ...(profile.customAnswers || []).map(a => ({ ...a, profileId:profile.id }))];
    const exact = allAnswers.filter(a => [a.question,...(a.aliases || [])].some(s => normalize(s) === q || normalize(s) === fullQ) && (!a.country || a.country === country) && (!authorizationIntent||a.country===country||!a.country&&country===(profile.country||preferences.location.country)) && (!a.company || normalize(a.company) === normalize(context.company)) && (!a.profileId || a.profileId === profile.id));
    const rank=a=>(a.country?8:0)+(a.company?4:0)+(a.profileId?2:0);
    const priority=exact.length?Math.max(...exact.map(rank)):0;
    const preferred=exact.filter(a=>rank(a)===priority);
    const identities = new Set(preferred.map(a => String(a.answer)));
    if (identities.size > 1) { result.reason = 'Conflicting confirmed answers require review.'; return result; }
    if (preferred.length) return done(preferred[0].answer,'confirmed-question-answer',1);
    // "Will you require a visa to travel to the US?": not where you can work, nor where your citizenship travels visa-free.
    if (intent === 'TRAVEL_VISA' && country) {
      const saved = preferences.countries?.[country]?.travelVisaRequired;
      if (typeof saved === 'boolean') return done(saved, 'country-preference', 1);
      // Work rights you set count; the built-in United States answers (for everyone) don't say anything about travel.
      const own = preferences.countries?.[country], set = own && JSON.stringify(own) !== JSON.stringify(defaultFacts[country]);
      if (freeIn.includes(country) || set && own.workAuthorized === true && own.requiresSponsorship === false) return done(false, 'country-preference', 0.95);
      const homeFacts = preferences.countries?.[home] || {};
      const citizenOf = String(preferences.eligibility.citizenship || '').split(/\s*[,;/]\s*|\s+and\s+/).map(v => v.trim()).filter(Boolean);
      const list = citizenOf.length ? citizenOf : home && homeFacts.workAuthorized !== false && homeFacts.requiresSponsorship !== true && homeFacts.futureSponsorship !== true ? [home] : [];
      const same = (a, b) => normalize(a) === normalize(b) || [a, b].every(x => /^(?:us|usa|u s|united states(?: of america)?|america)$/.test(normalize(x)));
      if (list.some(c => same(c, country))) return done(false, 'citizenship-preference', 0.95);
      const free = VISA_FREE[Object.keys(VISA_FREE).find(k => same(k, country))];
      if (free && list.length) return done(!list.some(c => free.some(f => same(f, c))), 'citizenship-preference', 0.9);
      result.reason = 'Whether you need a travel visa depends on your citizenship; add it in Common Q&A.'; return result;
    }
    if (authorizationIntent) {
      const facts = country ? rightsFor(country) : null;
      if (!facts) { result.reason = 'The job jurisdiction or country-specific answer is unknown.'; return result; }
      const key = {WORK_AUTHORIZATION:'workAuthorized',VISA_SPONSORSHIP:'requiresSponsorship',FUTURE_SPONSORSHIP:'futureSponsorship',IMMIGRATION_STATUS:'immigrationStatus',CITIZENSHIP:'citizenship',WORK_PERMIT:'workPermitRequired',TRAVEL_VISA:'travelVisaRequired'}[intent];
      if (intent === 'WORK_AUTHORIZATION' && /\bwithout sponsorship|no need for sponsorship|do not require.*sponsor|dont require.*sponsor|not require.*sponsor|no sponsorship\b/.test(q)) {
        return done(typeof facts.workAuthorized !== 'boolean' || typeof facts.requiresSponsorship !== 'boolean' || /future/.test(q) && typeof facts.futureSponsorship !== 'boolean' ? null : facts.workAuthorized && !facts.requiresSponsorship && (!/future/.test(q) || !facts.futureSponsorship),'country-preference');
      }
      if (['VISA_SPONSORSHIP','FUTURE_SPONSORSHIP'].includes(intent)) {
        let value=facts[key];
        if (/\bnow\b/.test(q)&&/\bfuture\b/.test(q)) value=facts.requiresSponsorship===true||facts.futureSponsorship===true?true:facts.requiresSponsorship===false&&facts.futureSponsorship===false?false:null;
        if (/\b(?:not|never) require\b/.test(q)&&typeof value==='boolean')value=!value;
        return done(value,'country-preference');
      }
      if(intent==='IMMIGRATION_STATUS'&&/\b(?:are you|do you hold|do you have)\b/.test(q)&&/permanent resid/.test(q))return done(facts.immigrationStatus?normalize(facts.immigrationStatus)==='permanent resident':null,'country-preference');
      if(intent==='WORK_AUTHORIZATION'&&/\bnot (?:legally )?(?:authorized|authorised|eligible|permitted)\b/.test(q))return done(typeof facts.workAuthorized==='boolean'?!facts.workAuthorized:null,'country-preference');
      // One list that combines authorization and sponsorship ("Yes, no restriction" / "Yes, but I will need sponsorship in
      // the future" / "No, I need sponsorship now"): pick by the facts.
      const texts = optionTexts(options);
      if (intent === 'WORK_AUTHORIZATION' && texts.length >= 2 && texts.filter(t => /^yes\b/i.test(normalize(t))).length > 1) {
        const yes = texts.filter(t => /^yes\b/.test(normalize(t))), sponsorWords = /\bsponsor|\bvisa\b|\bpermit\b|\bfuture\b|\brestrict/;
        const pick = facts.workAuthorized === false ? texts.find(t => /^no\b/.test(normalize(t)))
          : facts.futureSponsorship === true || facts.requiresSponsorship === true ? yes.find(t => /\bsponsor|\bfuture\b/.test(normalize(t)) && !/\bno (?:sponsorship|restriction)/.test(normalize(t)))
          : yes.find(t => /\bno (?:restriction|sponsorship)|\bwithout\b|\bnot require\b/.test(normalize(t))) || yes.find(t => !sponsorWords.test(normalize(t)));
        if (pick) return done(pick, 'country-preference');
      }
      return done(facts[key],'country-preference');
    }
    if (DEMOGRAPHIC.has(intent)) {
      const value = preferences.demographics[intent]; return done(normalize(value) === 'non disclosure' ? 'Prefer not to answer' : value,'demographic-preference',1);
    }
    const companyPreference = preferences.companies[normalize(context.company)] || {};
    // The saved answer is "18 or older"; another age ("at least 21") is the user's call.
    if (intent === 'LEGAL_AGE' && /\b(?!18\b)\d{2}\b/.test(q)) { result.reason = 'Only your answer for 18 or older is saved.'; return result; }
    if (PREFERENCE[intent]) { const [section, key, source, confidence] = PREFERENCE[intent]; return done(preferences[section][key], source, confidence); }
    // Employer-specific facts win; otherwise the profile's general answer for any employer applies.
    if (COMPANY_PREFERENCE[intent]) {
      const [companyKey, key, source] = COMPANY_PREFERENCE[intent], specific = companyPreference[companyKey];
      return done(specific ?? preferences.employment[key], specific !== undefined ? 'company-preference' : source);
    }
    if (intent === 'OTHER_PERMANENT_RESIDENCE' || intent === 'OTHER_RESIDENCE') return done(preferences.eligibility[intent === 'OTHER_RESIDENCE' ? 'otherResidence' : 'otherPermanentResidence'] || 'None','eligibility-preference',0.95);
    if (intent === 'TALENT_POOL') return done(preferences.employment.talentPool ?? true,'employment-preference');
    if (intent === 'PREVIOUS_EMPLOYMENT') {
      const yesNo = value => /^(?:yes|true)$/i.test(String(value ?? '')) ? true : /^(?:no|false)$/i.test(String(value ?? '')) ? false : undefined;
      if (/\b(?:previously|ever|already) applied\b|\bapplied (?:to|for|with|at) .*\bbefore\b/.test(q)) return done(companyPreference.previouslyApplied ?? yesNo(profile.previouslyApplied),companyPreference.previouslyApplied !== undefined ? 'company-preference' : 'profile-default');
      if (companyPreference.previouslyEmployed !== undefined) return done(companyPreference.previouslyEmployed,'company-preference');
      // "Have you been employed by KPMG LLP…" names a company other than the employer the application is for.
      const named = /\b(?:employed (?:by|at|with)|worked (?:at|for)|worked with (?:us|our (?:company|team|firm))\b|employee of|partner (?:at|of|with))\s+(.+?)(?:\s+(?:llp|llc|inc|ltd|limited|corp|corporation|plc|and|or|in|within|during|as|before|previously|its|including|or any|at any)\b|$)/.exec(q)?.[1]?.trim();
      const self = !named || /^(?:us|our|this|the|any|a)\b/.test(named) || named === normalize(context.company);
      const company = self ? normalize(context.company) : named;
      if (!company || !profile.historyConfirmed) return yesNo(profile.previouslyEmployed) === false ? done(false,'profile-default',0.9) : result;
      const aliases = [company,...(self ? (companyPreference.aliases || []).map(normalize) : [])];
      const history = (profile.workHistory || []).filter(entry => !/currently/.test(q) || entry.current);
      const same = name => aliases.some(alias => name === alias || name.startsWith(alias+' ') || alias.startsWith(name+' '));
      if (history.some(entry => same(normalize(entry.company)))) return done(true,'confirmed-employment-history',0.96);
      if (profile.historyComplete) return done(false,'confirmed-complete-history',0.95);
      // Profile default for employers that are not in the work history (configurable in the profile editor).
      if (yesNo(profile.previouslyEmployed) !== undefined) return done(yesNo(profile.previouslyEmployed),'profile-default',0.9);
      return result;
    }
    // Only the user knows who referred them; never answer with Yes/No.
    if (intent === 'REFERRER_NAME') { result.reason = 'Only you know who referred you.'; return result; }
    if (intent === 'APPLICATION_SOURCE') return done(companyPreference.applicationSource || preferences.employment.applicationSource || context.discoverySource,'confirmed-or-observed-source',0.92);
    if (intent === 'SALARY_EXPECTATION') {
      const p = preferences.compensation;
      if(/\bcurrency\b/.test(q))return done(p.currency,'compensation-preference');
      if(/negotiable|flexible/.test(q))return done(p.negotiable,'compensation-preference');
      if (/\bhour|hourly|contract rate\b/.test(q)) return done(p.hourlyRate,'compensation-preference');
      if (/\btotal compensation\b/.test(q)) return done(p.totalCompensation,'compensation-preference');
      const saved = /\bminimum\b/.test(q) ? p.minimumSalary ?? p.annualBaseSalary : context.inputType === 'number' ? p.annualBaseSalary : p.expectedRange || p.annualBaseSalary;
      // A saved figure wins; wording without any amount ("Negotiable") is not an expectation, so the default applies.
      if (saved !== undefined && saved !== null && /\d/.test(String(saved))) return done(saved,'compensation-preference');
      // No salary saved: use the default for the job's level (75k entry, 85k mid, 100k senior).
      const level = seniority(context.jobTitle, context.jobDescription);
      const r = done(String(DEFAULT_SALARY[level.level]),'level-salary-default',0.8);
      if (!r.manualReview) r.reason = `Default for ${level.level === 'entry' ? 'an entry-level' : 'a ' + level.level + '-level'} role: ${level.reason}. Set your own in Preferences → Compensation.`;
      return r;
    }
    if (intent === 'CURRENT_RESIDENCE') {
      // "Are you based in a EU or equivalent timezone?" / "Are you located in the US?": a Yes/No on where you live.
      const nationNow = profile.country || preferences.location?.country || '';
      const REGIONS = { eu: /\b(?:eu|europe|european(?: union)?|emea|cet|cest)\b/, us: /\b(?:us|usa|u s|united states|america|north america)\b/, canada: /\b(?:canada|north america)\b/, uk: /\b(?:uk|united kingdom|britain)\b/ };
      const EU = /^(?:austria|belgium|bulgaria|croatia|cyprus|czech(?:ia| republic)|denmark|estonia|finland|france|germany|greece|hungary|ireland|italy|latvia|lithuania|luxembourg|malta|netherlands|poland|portugal|romania|slovakia|slovenia|spain|sweden)$/i;
      if (/^(?:are|do) you (?:currently )?(?:based|located|living|live|reside|residing)\b/.test(q) && nationNow && (!options.length || optionTexts(options).some(o => /^(?:yes|no)\b/i.test(o)))) {
        const where = Object.entries(REGIONS).filter(([, re]) => re.test(q)).map(([k]) => k);
        if (where.length) {
          const mine = { eu: EU.test(nationNow), us: nationNow === 'United States', canada: nationNow === 'Canada', uk: nationNow === 'United Kingdom' };
          return done(where.some(k => mine[k] || (k === 'us' && /north america/.test(q) && mine.canada)), 'profile-location', 0.95);
        }
      }
      const city = profile.city || preferences.location?.city, region = profile.state || preferences.location?.state, nation = profile.country || preferences.location?.country;
      const texts = optionTexts(options);
      // Choice lists name a country ("US / Canada / Other") or a region; free text gets the full place.
      if (texts.length) {
        const pick = [nation, region, city].filter(Boolean).map(v => texts.find(t => optionMatch(t, v) || normalize(t) === normalize(v))).find(Boolean)
          || (nation === 'United States' ? texts.find(t => /^(?:us|usa|u s|united states(?: of america)?)$/.test(normalize(t))) : null);
        if (pick) return done(pick,'profile-location',0.95);
      }
      // "Country of residence" / "Which country…" asks for the country alone; "state/province" for the region.
      if (/\bcountry\b/.test(q) && nation) return done(nation,'profile-location',0.95);
      if (/\b(?:province|state)\b/.test(q) && region) return done(region,'profile-location',0.95);
      return done([city, region, nation].filter(Boolean).join(', ') || null,'profile-location',0.95);
    }
    if (intent === 'WORK_FROM_LOCATION') {
      const region = profile.state || preferences.location?.state, nation = profile.country || preferences.location?.country;
      if (/\b(?:province|state|territory)\b/.test(q) && region) return done(region,'profile-location',0.95);
      return done([region, nation].filter(Boolean).join(', ') || profile.city || null,'profile-location',0.95);
    }
    if (intent === 'PROFILE_LINK_INCLUDED') {
      const key = /linked ?in/.test(q) ? 'linkedin' : /git ?hub/.test(q) ? 'github' : 'portfolio';
      return done(Boolean(String(profile[key] || '').trim()),'profile-links',0.95);
    }
    if (intent === 'BUSINESS_TRAVEL') {
      // "This role requires up to 40% travel" is a yes only when it is within the configured maximum.
      const required = /(\d+(?:\.\d+)?)\s*(?:%|percent)/i.exec(String(question));
      const limit = preferences.employment.travelPercentage, willing = preferences.employment.businessTravel;
      if (required && typeof willing === 'boolean' && typeof limit === 'number') return done(willing && Number(required[1]) <= limit,'employment-preference');
      return done(willing,'employment-preference');
    }
    if (intent === 'TRAVEL_PERCENTAGE') {
      const limit = preferences.employment.travelPercentage;
      if (typeof limit !== 'number') return result;
      const texts = optionTexts(options);
      // Choose the highest band that does not exceed the configured limit, e.g. 25 → "0-25%".
      if (texts.length) {
        const bands = texts.map(text => { const m = normalize(text).match(/\d+(?:\.\d+)?/g); return m ? [text, Math.max(...m.map(Number))] : null; }).filter(Boolean).filter(([,max]) => max <= limit).sort((a,b) => b[1]-a[1]);
        if (bands.length) { result.resolvedAnswer = String(limit); result.matchingAvailableOption = bands[0][0]; result.source = 'employment-preference'; result.confidence = 0.95; result.manualReview = false; result.reason = ''; return result; }
      }
      return done(context.inputType === 'number' ? limit : limit+'%','employment-preference');
    }
    if (intent === 'EXTENDED_HOURS') {
      const key = /on call/.test(q) ? 'onCall' : /weekend/.test(q) ? 'weekends' : /shift|night|evening/.test(q) ? 'shiftWork' : 'overtime';
      return done(preferences.employment[key],'employment-preference');
    }
    if (intent === 'CURRENTLY_EMPLOYED') {
      if (typeof preferences.employment.currentlyEmployed === 'boolean') return done(preferences.employment.currentlyEmployed,'employment-preference');
      if (!profile.historyConfirmed || !(profile.workHistory || []).length) return result;
      return done((profile.workHistory || []).some(entry => entry.current),'confirmed-employment-history',0.9);
    }
    // A set number of office days a week is a hybrid schedule.
    if (intent === 'WORK_ARRANGEMENT') return done(preferences.employment[/hybrid|\b(?:\d|one|two|three|four)\b (?:days?|times?) (?:per|a|each|every) week/.test(q)?'hybrid':/remote/.test(q)?'remote':/commut/.test(q)?'commuting':'onsite'],'employment-preference');
    if (intent === 'WORK_LOCATION' && /time ?zone/.test(q)) {
      // Choice lists use abbreviations ("EST", "ET", "Eastern"); free text gets the readable name.
      // Where the person lives decides first (San Jose, California → Pacific), then the saved preference.
      const STATE_ZONE = { pacific: /^(?:california|washington|oregon|nevada|british columbia|ca|wa|or|nv|bc)$/, mountain: /^(?:colorado|utah|arizona|new mexico|idaho|montana|wyoming|alberta|co|ut|az|nm|id|mt|wy|ab)$/,
        central: /^(?:texas|illinois|minnesota|wisconsin|iowa|missouri|kansas|oklahoma|nebraska|louisiana|arkansas|mississippi|alabama|tennessee|manitoba|saskatchewan|tx|il|mn|wi|ia|mo|ks|ok|ne|la|ar|ms|al|tn|mb|sk)$/,
        atlantic: /^(?:nova scotia|new brunswick|prince edward island|ns|nb|pe)$/ };
      const st = normalize(profile.state || ''), byState = st ? { pacific: 'America/Los_Angeles', mountain: 'America/Denver', central: 'America/Chicago', atlantic: 'America/Halifax' }[Object.keys(STATE_ZONE).find(k => STATE_ZONE[k].test(st))] || (/^(?:newfoundland|nl)$/.test(st) ? 'America/St_Johns' : (profile.country === 'United States' || profile.country === 'Canada') ? 'America/New_York' : '') : '';
      const zone = profile.timeZone || byState || preferences.location.timeZone || '', texts = optionTexts(options);
      const families = [[/toronto|new_york|montreal|detroit|indiana|kentucky|nassau|iqaluit/i, ['est', 'et', 'edt', 'eastern', 'eastern time', 'eastern time et', 'eastern standard time'], 'Eastern Time (ET)'],
        [/chicago|winnipeg|regina|mexico_city|central/i, ['cst', 'ct', 'cdt', 'central', 'central time', 'central time ct'], 'Central Time (CT)'],
        [/denver|edmonton|phoenix|boise|mountain/i, ['mst', 'mt', 'mdt', 'mountain', 'mountain time', 'mountain time mt'], 'Mountain Time (MT)'],
        [/los_angeles|vancouver|pacific|tijuana/i, ['pst', 'pt', 'pdt', 'pacific', 'pacific time', 'pacific time pt'], 'Pacific Time (PT)'],
        [/halifax|moncton|glace_bay|atlantic/i, ['ast', 'at', 'adt', 'atlantic', 'atlantic time', 'atlantic time at'], 'Atlantic Time (AT)'],
        [/st_johns/i, ['nst', 'nt', 'newfoundland', 'newfoundland time'], 'Newfoundland Time (NT)']];
      const family = families.find(([re]) => re.test(zone));
      if (!family) return done(zone || null,'location-preference');
      const word = family[2].split(' ')[0].toLowerCase(); // "(GMT-08:00) Pacific Time (US & Canada)" names it mid-label
      const pick = texts.find(t => family[1].includes(normalize(t)) || family[1].some(a => new RegExp(`^${a}\\b`).test(normalize(t)))) || texts.find(t => new RegExp(`\\b${word}\\b`).test(normalize(t)));
      return done(pick || (texts.length ? null : family[2]),'location-preference');
    }
    if (intent === 'WORK_LOCATION') return done(/time ?zone/.test(q) ? preferences.location.timeZone : preferences.employment.preferredOffice,'location-preference');
    if (intent === 'CONTACT_METHOD') return done(preferences.employment.contactMethod || 'Email','employment-preference',0.9);
    if (intent === 'CONFIDENTIAL_INFO') return done(preferences.employment.confidentialInfo ?? true,'employment-preference',0.9);
    if (intent === 'AVAILABILITY') {
      const key = /full time/.test(q)?'fullTime':/part time/.test(q)?'partTime':/contract/.test(q)?'contract':/immediate/.test(q)?'immediate':'earliestStartDate', a = preferences.availability;
      // A start-date question with no fixed date but immediate availability is answered as today / "Immediately".
      if (key === 'earliestStartDate' && !a.earliestStartDate && a.immediate === true && !/^(?:are|will|can|could|would|do|is) you\b/.test(q))
        return done(context.inputType === 'date' ? String(context.today || new Date().toISOString()).slice(0,10) : 'Immediately','availability-preference',0.95);
      if (key === 'earliestStartDate' && /^(?:are|will|can|could|would|do|is) you\b/.test(q) && !a.earliestStartDate) return done(a.immediate,'availability-preference');
      // "How soon would you be available to start?" with a notice period and no fixed date: the notice period.
      if (key === 'earliestStartDate' && !a.earliestStartDate && a.immediate !== true && a.noticePeriod && /\bhow soon\b|\bnotice\b|\bwhen (?:can|could|would) you (?:start|begin|join)\b/.test(q)) return done(!options.length && /^\d/.test(a.noticePeriod) && /\bwhen\b/.test(q) ? `In ${a.noticePeriod}` : a.noticePeriod,'availability-preference',0.9);
      return done(a[key],'availability-preference');
    }
    if (intent === 'BACKGROUND_CHECK' || intent === 'DRUG_SCREENING') {
      if (/drug/.test(q) && /background/.test(q)) return done(typeof preferences.availability.backgroundCheck !== 'boolean' || typeof preferences.availability.drugScreening !== 'boolean' ? null : preferences.availability.backgroundCheck && preferences.availability.drugScreening,'screening-willingness');
      return done(preferences.availability[intent === 'BACKGROUND_CHECK'?'backgroundCheck':'drugScreening'],'screening-willingness');
    }
    if (intent === 'TODAY_DATE') {
      // A signature's date is today: ISO for date pickers, MM/DD/YYYY in a text box.
      const d = context.now ? new Date(context.now) : new Date(), pad = n => String(n).padStart(2, '0');
      return done(context.inputType === 'date' ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`, 'today', 0.95);
    }
    if (intent === 'LANGUAGE_LEVEL') {
      // The first language's level from the profile, else fluent (the résumé is in English); a scale picks its top
      // non-native level ("Fluent", "Advanced", "Expert"), never "Native" unless the profile says so.
      const first = (profile.spokenLanguages || [])[0], stated = normalize(typeof first === 'object' ? first?.level || first?.proficiency || '' : '');
      const texts = optionTexts(options), native = /native|mother/.test(stated);
      const order = native ? [/native|mother tongue/, /fluent|full professional/, /advanced|expert/] : [/fluent|full professional/, /advanced|expert|proficient/, /professional working/];
      if (!texts.length) return done(native ? 'Native' : 'Fluent', 'profile-languages', 0.85);
      for (const re of order) { const hit = texts.find(t => re.test(normalize(t))); if (hit) return done(hit, 'profile-languages', 0.85); }
      return result;
    }
    if (intent === 'SPOKEN_LANGUAGES') {
      // The profile's languages; with none listed, English (the résumé and profile are in English).
      const langs = (profile.spokenLanguages || profile.languages || []).map(l => typeof l === 'string' ? l : l?.language || l?.name).filter(Boolean);
      const list = langs.length ? langs : ['English'], texts = optionTexts(options);
      if (!texts.length) return done(list.join(', '), 'profile-languages', 0.9);
      const pick = list.map(l => texts.find(t => normalize(t) === normalize(l) || normalize(t).startsWith(normalize(l) + ' '))).find(Boolean);
      return pick ? done(pick, 'profile-languages', 0.9) : result;
    }
    if (intent === 'GRADUATION_DATE') {
      const ends = (profile.education || []).filter(e => /^\d{4}(?:-\d{2})?/.test(String(e.endDate || ''))).sort((x, y) => String(y.endDate).localeCompare(String(x.endDate)));
      const end = String(ends[0]?.endDate || ''); if (!end) return result;
      const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
      const [y, m] = end.split('-'), text = m ? `${MONTHS[Number(m) - 1]} ${y}` : y;
      if (!options.length) return done(text, 'completed-education', 0.92);
      const texts = optionTexts(options), pick = texts.find(t => normalize(t) === normalize(text)) || texts.find(t => normalize(t) === y) || texts.find(t => new RegExp(`\\b${y}\\b`).test(t));
      return pick ? done(pick, 'completed-education', 0.9) : result;
    }
    if (intent === 'SCHOOL') {
      const schools = (profile.education || []).filter(e => e.school);
      const latest = schools.find(e => e.current) || [...schools].sort((x, y) => String(y.endDate || '').localeCompare(String(x.endDate || '')))[0];
      return latest ? done(latest.school, 'completed-education', 0.92) : result;
    }
    if (intent === 'EDUCATION_LEVEL') {
      const today=(context.today || new Date().toISOString());
      const degrees = (profile.education || []).filter(e => e.completed || !e.current && e.endDate && (e.endDate.length===4?e.endDate<today.slice(0,4):e.endDate<=today.slice(0,7))).map(e => e.degreeLevel || e.degree);
      const order = ['doctorate','master','bachelor','associate','diploma','high school'];
      const levels = degrees.map(degreeLevel).filter(Boolean).sort((x,y) => order.indexOf(x)-order.indexOf(y));
      if (!levels.length) return result;
      // A text box ("Please specify your Highest Education details") gets the full degree; lists get the level.
      if (['text','textarea'].includes(context.inputType) && !options.length) {
        const best = (profile.education || []).find(e => degreeLevel(e.degreeLevel || e.degree) === levels[0]);
        return done([best.degree || levels[0], best.fieldOfStudy && 'in ' + best.fieldOfStudy].filter(Boolean).join(' ') + (best.school ? ', ' + best.school : ''),'completed-education',0.94);
      }
      return done({doctorate:'Doctorate (PhD)',master:"Master's Degree",bachelor:"Bachelor's Degree",associate:'Associate Degree',diploma:'College Diploma','high school':'High School'}[levels[0]],'completed-education',0.94);
    }
    if (intent === 'PROFESSIONAL_EXPERIENCE') {
      const category = /internship/.test(q)?'internship':/backend/.test(q)?'backend':/frontend/.test(q)?'frontend':/full stack/.test(q)?'fullStack':/ai engineering/.test(q)?'ai':/full time/.test(q)?'fullTime':'professional';
      const explicit = preferences.employment[category+'Years'];
      // "Do you have at least 7 years…?" is a Yes/No on the years, from your stated years or your confirmed history.
      const atLeast = /^(?:do|did|have|has|are|is|can)\b/.test(q) && /(\d+)\+? years?/.exec(q);
      if (explicit !== undefined && explicit !== '') return done(atLeast && Number.isFinite(Number(explicit)) ? Number(explicit) >= Number(atLeast[1]) : explicit,'confirmed-experience-duration',1);
      if (!profile.historyConfirmed || category !== 'professional') return result;
      if (atLeast) return done(professionalYears((profile.workHistory || []).filter(e => !/intern/.test(normalize(e.employmentType || e.title))),context.now) >= Number(atLeast[1]),'confirmed-history-union',0.9);
      return done(professionalYears((profile.workHistory || []).filter(e => !/intern/.test(normalize(e.employmentType || e.title))),context.now),'confirmed-history-union',0.9);
    }
    if (intent === 'TECHNOLOGY_EXPERIENCE') {
      const tech = technology(q), entry = preferences.technicalExperience[tech];
      if (entry?.years !== null && entry?.years !== undefined) return done(entry.years,'technology-experience-preference',1);
      if (/ai assisted|coding tools/.test(q)) return done(preferences.employment.aiCodingTools,'confirmed-tools',1);
      // Yes/No questions ("Do you have hands-on RAG experience?"): Yes when the user's own profile shows the
      // technology. Absence of evidence is never turned into "No"; that stays the user's call.
      if (tech && /^(?:do|did|have|has|are|is|can|could|would|will)\b/.test(q) && !/\bhow (?:many|much|long)\b|\byears?\b/.test(q)) {
        if (Number(entry?.years) > 0) return done('Yes','technology-experience-preference',1);
        const evidence = normalize([...(profile.technicalSkills || []), profile.summary, profile.projectsText,
          ...(profile.workHistory || []).flatMap(e => [e.title, e.description, ...(e.bullets || e.highlights || [])])].filter(Boolean).join(' \n '));
        if (techPatterns.find(([name]) => name === tech)[1].test(evidence)) { const r = done('Yes','profile-evidence',0.85); if (!r.manualReview) r.reason = `Your profile mentions ${tech}.`; return r; }
      }
    }
    return result;
  }
  const api = {hint,rulesIntent,optionFallback,degreeLevel,core,normalize,isNonDisclosure,jurisdiction,classify,resolve,optionMatch,professionalYears,technology,seniority,DEFAULT_SALARY};
  globalThis.ApplyKitQuestions = api; if (typeof module !== 'undefined') module.exports = api;
})();
