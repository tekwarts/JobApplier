// Heuristic extraction deliberately returns an editable draft, never a saved profile.
(() => {
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const monthWord = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
  const dateToken = `(?:${monthWord}[.,]?\\s+\\d{4}|(?:0?[1-9]|1[0-2])[/]\\d{4}|\\d{4}-(?:0[1-9]|1[0-2])|(?:19|20)\\d{2})`;
  const rangePattern = new RegExp(`(${dateToken})\\s*(?:[-–—]|to|through)\\s*(${dateToken}|present|current|now|ongoing)`, 'i');
  // Job-title words, tech and non-tech alike ("Operations Supervisor", "Registered Nurse", "Store Clerk").
  const role = /\b(engineer|developer|manager|analyst|designer|intern|consultant|director|specialist|scientist|associate|assistant|lead|president|architect|researcher|officer|coordinator|professor|founder|accountant|technician|representative|supervisor|administrator|executive|planner|buyer|recruiter|nurse|teacher|instructor|tutor|operator|clerk|cashier|advisor|adviser|auditor|controller|bookkeeper|paralegal|attorney|lawyer|pharmacist|therapist|counsel(?:l?or)?|editor|writer|producer|strategist|programmer|foreman|superintendent|dispatcher|estimator|inspector|mechanic|electrician|chef|barista|receptionist|secretary|banker|underwriter|actuary|economist|statistician|librarian|curator)\b/i;
  const institution = /\b(university|college|institute|school|polytechnic|academy)\b/i;
  const degree = /\b(bachelor|master|doctor|ph\.?d|b\.?s\.?c?|m\.?s\.?c?|b\.?a|m\.?a|mba|beng|meng|diploma|certificate|associate of)\b/i;
  const bullet = text => /^[•●▪◦*\-]\s|^\d+[.)]\s/.test(text);
  const provinces=['Ontario','Quebec','Québec','British Columbia','Alberta','Manitoba','Saskatchewan','Nova Scotia','New Brunswick','Newfoundland and Labrador','Prince Edward Island','Yukon','Nunavut','Northwest Territories'];
  const locationPattern=new RegExp(`^[\\p{L} .'-]+,\\s*(?:[A-Z]{2}|${provinces.join('|')}|Canada|United States|USA|United Kingdom|UK|China|Hong Kong|Taiwan|Japan|Korea|South Korea|Singapore|India|Australia|New Zealand|Ireland|Germany|France|Spain|Italy|Netherlands|Switzerland|Sweden|Poland|Brazil|Mexico|United Arab Emirates|UAE)(?:\\b|,)`,'u');
  const locationLike = s => /^(remote|hybrid|on[- ]site)(?:\b|$)/i.test(s) || locationPattern.test(s);
  const provinceCodes = { ON:'Ontario', QC:'Quebec', BC:'British Columbia', AB:'Alberta', MB:'Manitoba', SK:'Saskatchewan', NS:'Nova Scotia', NB:'New Brunswick', NL:'Newfoundland and Labrador', PE:'Prince Edward Island', YT:'Yukon', NU:'Nunavut', NT:'Northwest Territories' };
  // "Category: a, b, c" skill lines keep the items, not the category label.
  const skillItems = lines => lines.flatMap(line => line.replace(/^[•●▪◦*\-]\s*/, '').replace(/^[^:]{1,48}:\s*/, '').split(/[,;|•]/)).map(s => s.trim()).filter(Boolean);
  // Wrapped bullet text continues on the following line; join it back into one bullet.
  function joinBullets(text) {
    const out = [];
    for (const line of String(text || '').split('\n').map(s => s.trim()).filter(Boolean)) {
      if (!out.length || bullet(line) || !bullet(out.at(-1))) out.push(line);
      else out[out.length - 1] += (/-$/.test(out.at(-1)) ? '' : ' ') + line;
    }
    return out;
  }
  // Bullets, employment type and mentioned technologies for one work entry (heuristic or model-extracted).
  function annotateWork(entry) {
    const technologies = globalThis.ApplyKitPolicy?.TECHNOLOGIES || ['Java','Python','JavaScript','TypeScript','Spring Boot','Node.js','React','PostgreSQL','MySQL','MongoDB','Redis','Kafka','AWS','Azure','GCP','Docker','Kubernetes','LLMs','RAG','LangChain','LangGraph','MCP'];
    entry.bullets = joinBullets(entry.description);
    entry.employmentType = entry.employmentType || /\b(?:full[- ]time|part[- ]time|internship|contract|freelance)\b/i.exec(entry.title+' '+entry.description)?.[0] || (/\bintern\b/i.test(entry.title)?'Internship':'');
    entry.title = entry.title.replace(/\s*[(\[](?:full[- ]time|part[- ]time|internship|contract|contractor|freelance|temporary)[)\]]\s*$/i, '');
    entry.technologies = technologies.filter(tech => new RegExp('(?:^|[^a-z0-9])'+tech.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:$|[^a-z0-9])','i').test(entry.description));
    return entry;
  }
  function parseDate(text) {
    const value = text.trim().replace(/[.,]/g, '');
    if (/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(value)) return value;
    const numeric = /^(0?[1-9]|1[0-2])\/(\d{4})$/.exec(value); if (numeric) return `${numeric[2]}-${numeric[1].padStart(2, '0')}`;
    const word = /^(\w+)\s+(\d{4})$/.exec(value); const index = word ? months.indexOf(word[1].slice(0, 3).toLowerCase()) : -1;
    return index < 0 ? '' : `${word[2]}-${String(index + 1).padStart(2, '0')}`;
  }
  function parseDateRange(text) {
    const match = rangePattern.exec(text); if (!match) return null;
    const current = /present|current|now|ongoing/i.test(match[2]);
    return { startDate: parseDate(match[1]), endDate: current ? '' : parseDate(match[2]), current, text: match[0], index: match.index };
  }
  function heading(line) {
    const text = line.toLowerCase().replace(/[^a-z ]/g, '').trim();
    if (/^(?:professional |career )?(?:summary|profile|objective)$/.test(text)) return 'summary';
    if (/^(?:(?:technical|core|professional) )?skills(?: and tools)?$/.test(text)) return 'skills';
    if (/^(?:(?:selected|personal|relevant) )?projects$/.test(text)) return 'projects';
    if (/^(?:certifications?|licenses? and certifications?)$/.test(text)) return 'certifications';
    if (/^(?:spoken )?languages$/.test(text)) return 'languages';
    if (/^(?:(?:work|professional|relevant|employment|career|industry) )?(?:experience|history)$|^employment$|^work experience(?: and internships)?$/.test(text)) return 'work';
    if (/^(education|academic background|academic qualifications|educational background|education and qualifications|academic history|educational qualifications)$/.test(text)) return 'education';
    if (/^(?:(?:technical|professional|core|selected|personal|additional|relevant) )?(skills(?: and tools)?|projects|certifications|awards|publications|summary(?: of qualifications)?|profile|objective|interests|languages|volunteering|volunteer experience|references|achievements)$/.test(text)) return 'other';
    return null;
  }
  function splitHeader(parts, kind) {
    const clean = parts.map(s => s.replace(/^[|,;\s]+|[|,;\s]+$/g, '')).filter(Boolean);
    const chunks = clean.flatMap(s => s.split(/\s*[|•\t]\s*|\s+@\s+|\s+at\s+|\s+[-–—]\s+|\s{2,}/)).map(s => s.trim()).filter(Boolean);
    if (kind === 'work') {
      const titleLike = s => role.test(s) && !/\b(?:Inc\.?|LLC|Ltd\.?|Labs|Systems|Technologies|Corporation|Group|Bank)\s*$/i.test(s);
      const titleIndex = chunks.findIndex(titleLike);
      const location = chunks.find(locationLike) || '';
      if (titleIndex >= 0) return { title: chunks[titleIndex], company: chunks.find((s, i) => i !== titleIndex && !locationLike(s)) || '', location };
      // Unrecognized titles stay visible in notes instead of being guessed as employers.
      return { title: '', company: chunks[0] || '', location: '', description: chunks.length > 1 ? chunks.slice(1).join('\n') : '' };
    }
    const schoolIndex = chunks.findIndex(s => institution.test(s)), degreeIndex = chunks.findIndex(s => degree.test(s) && !institution.test(s));
    const school = schoolIndex >= 0 ? chunks[schoolIndex] : degreeIndex !== 0 ? chunks[0] || '' : '';
    let qualification = degreeIndex >= 0 ? chunks[degreeIndex] : '';
    const separate = /^(.*?)(?:,\s*|\s+in\s+)([^,]+)$/i.exec(qualification);
    let field = separate?.[2] || '';
    if (separate) qualification = separate[1].trim();
    if (!field) {
      const abbreviation = /^((?:B\.?\s?S\.?\s?C?\.?|M\.?\s?S\.?\s?C?\.?|B\.?A\.?|M\.?A\.?|MBA|BEng|MEng|Ph\.?D\.?))\s+(.+)$/i.exec(qualification);
      if (abbreviation) { qualification = abbreviation[1]; field = abbreviation[2]; }
    }
    if (!field && degreeIndex >= 0) field = chunks.find((s, i) => i !== schoolIndex && i !== degreeIndex && !locationLike(s) && !/^gpa\b/i.test(s)) || '';
    // "Bachelor of Science" is a degree, not a field of study.
    return { school, degree: qualification, fieldOfStudy: /^(science|arts|engineering|business administration)$/i.test(field) ? '' : field, location: chunks.find(locationLike) || '', description: chunks.filter((s, i) => i !== schoolIndex && i !== degreeIndex && s !== school && s !== field && !locationLike(s)).join('\n') };
  }
  function history(lines, kind, warnings) {
    const anchors = [];
    for (let i = 0; i < lines.length; i++) {
      let dates = parseDateRange(lines[i]);
      if (!dates && kind === 'education' && /expected|graduat/i.test(lines[i])) {
        const match = new RegExp(dateToken, 'i').exec(lines[i]);
        if (match) dates = { startDate: '', endDate: parseDate(match[0]), current: false, text: match[0], index: match.index };
      }
      if (dates) anchors.push({ index: i, dates });
    }
    if (!anchors.length) {
      if (lines.length) { warnings.push(`The ${kind === 'work' ? 'work' : 'education'} section had no recognizable date ranges. Review the entry and add its dates.`); return [{ ...splitHeader(lines.slice(0, 2), kind), startDate: '', endDate: '', current: false, description: lines.join('\n') }]; }
      return [];
    }
    // A section opening with "Title | Dates" (nothing above it) keeps each employer on the line below,
    // so lines above later date lines belong to the previous entry.
    // "Title, Company (Jan 2020 - Present)": the brackets that held the dates go with them.
    const undated = anchor => lines[anchor.index].replace(anchor.dates.text, '').replace(/\s*[(\[]\s*[)\]]/g, '');
    const firstInline = undated(anchors[0]);
    const employerBelow = kind === 'work' && anchors[0].index === 0 && role.test(firstInline);
    const inlineOf = anchor => undated(anchor).replace(/^[|,;\s–—-]+|[|,;\s–—-]+$/g, '').trim();
    // One employer with several roles: "Employer | overall dates", an optional tagline/location line,
    // then "Title | dates" rows nested inside the overall range. Each role inherits the employer.
    const within = (inner, outer) => inner.startDate >= outer.startDate && (outer.current || (!inner.current && (inner.endDate || inner.startDate) <= (outer.endDate || '9999')));
    const groupOf = new Map(), groupAnchors = new Set();
    for (let i = 0; kind === 'work' && i < anchors.length - 1; i++) {
      const outer = anchors[i], inline = inlineOf(outer), between = lines.slice(outer.index + 1, anchors[i + 1].index);
      if (!inline || role.test(inline) || between.length > 2 || between.some(l => bullet(l) || l.length > 140)) continue;
      const chunks = [inline, ...between].flatMap(s => s.split(/\s*[|•\t]\s*|\s+[-–—]\s+|\s{2,}/)).map(s => s.trim()).filter(Boolean);
      const group = { company: chunks[0], location: chunks.find(locationLike) || '' };
      let members = 0;
      for (let j = i + 1; j < anchors.length && role.test(inlineOf(anchors[j])) && within(anchors[j].dates, outer.dates); j++) { groupOf.set(j, group); members++; }
      if (members) groupAnchors.add(i);
    }
    const entries = anchors.map((anchor, i) => {
      const inline = inlineOf(anchor);
      const previous = i ? anchors[i - 1].index + 1 : 0; let start = anchor.index;
      const before = [];
      // Most resumes place the role and employer, or school and degree, immediately above dates.
      while (!employerBelow && !groupOf.has(i) && start > previous && before.length < 2) {
        const candidate = lines[start - 1];
        if (bullet(candidate) || candidate.length > 140 || /[.!?]$/.test(candidate) || /^gpa\b/i.test(candidate)) break;
        if (inline && kind === 'work' && !role.test(candidate) && !role.test(inline) && !/^(remote|hybrid|on[- ]site)\b/i.test(inline)) break;
        before.unshift(candidate); start--;
      }
      const entry = { ...splitHeader([...before, inline].filter(Boolean), kind), ...anchor.dates, headerStart: start, anchor: anchor.index };
      const group = groupOf.get(i);
      if (group) { if (!entry.company) entry.company = group.company; if (!entry.location) entry.location = group.location; }
      return entry;
    });
    return entries.slice(0, 50).map((entry, i) => {
      const end = entries[i + 1]?.headerStart ?? lines.length;
      let cursor = entry.anchor + 1;
      // Many layouts put the employer/school and dates on one line, then the title/degree below.
      while (cursor < end && cursor <= entry.anchor + 2) {
        const candidate = lines[cursor];
        if (bullet(candidate) || candidate.length > 140) break;
        if (kind === 'work' && !entry.title && role.test(candidate)) {
          const parsed = splitHeader([entry.company, candidate], kind); entry.title = parsed.title; entry.company = parsed.company; entry.location = entry.location || parsed.location; cursor++; continue;
        }
        // "Title | Dates" followed by "Company | Location".
        if (kind === 'work' && entry.title && !entry.company && candidate.length <= 100 && !/[.!?]$/.test(candidate)) {
          const parsed = splitHeader([entry.title, candidate], kind);
          if (parsed.company) { entry.company = parsed.company; entry.location = entry.location || parsed.location; cursor++; continue; }
        }
        if (kind === 'education' && ((!entry.degree && degree.test(candidate)) || (!entry.school && institution.test(candidate)))) {
          const parsed = splitHeader([entry.school, entry.degree, candidate].filter(Boolean), kind);
          entry.school = parsed.school; entry.degree = parsed.degree; entry.fieldOfStudy = parsed.fieldOfStudy; cursor++; continue;
        }
        break;
      }
      const notes = lines.slice(cursor, end).join('\n');
      const gpa = kind === 'education' ? /\bGPA\s*:?\s*([\d.]+(?:\s*\/\s*[\d.]+)?)/i.exec(notes)?.[1] || '' : undefined;
      const { text, index, headerStart, anchor, ...data } = entry;
      return { ...data, ...(kind === 'education' ? { gpa } : {}), description: [entry.description, notes].filter(Boolean).join('\n') };
    }).filter((_, i) => !groupAnchors.has(i));
  }
  function parse(text, name = 'Imported resume') {
    if (typeof text !== 'string' || text.length > 1000000) throw new Error('Resume text is too large.');
    const lines = text.replace(/\r/g, '').replace(/\u00a0/g, ' ').split('\n').map(s => s.trim()).filter(Boolean);
    const dateEnd=new RegExp(`${dateToken}\\s*(?:[-–—]|to|through)?\\s*$`,'i');
    const continuation=new RegExp(`^(?:[-–—]|to|through)?\\s*(?:${dateToken}|present|current|now|ongoing)$`,'i');
    for(let i=0;i<lines.length-1;i++)if(!parseDateRange(lines[i])&&dateEnd.test(lines[i])){
      const count=/^(?:[-–—]|to|through)$/.test(lines[i+1])?2:1;
      const tail=lines.slice(i+1,i+1+count).join(' ');
      if(continuation.test(tail)&&parseDateRange(lines[i]+' '+tail))lines.splice(i,count+1,lines[i]+' '+tail);
    }
    if (!lines.length) throw new Error('No resume text found. Paste selectable resume text or choose another file.');
    const warnings = ['Extracted details are suggestions. Review names, employers, schools, dates, and entry order before saving.'];
    const sections = { work: [], education: [], summary: [], skills: [], projects: [], certifications: [], languages: [], other: [] }; let section = null;
    for (const line of lines) { const next = heading(line); if (next) { section = next; continue; } if (sections[section]) sections[section].push(line); }
    const firstSection = lines.findIndex(line => heading(line));
    const header = lines.slice(0, firstSection >= 0 ? Math.min(firstSection, 12) : 8);
    const contact = header.join('\n');
    // Header contact details take precedence over references, project links and metrics.
    const email = contact.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || '';
    const url = host => { const match = contact.match(new RegExp(`(?:https?:\\/\\/)?(?:www\\.)?${host}\\/[^\\s|<>]+`, 'i'))?.[0]?.replace(/[),.;]+$/, ''); return match ? /^https?:/i.test(match) ? match : 'https://' + match : ''; };
    const phone = header.flatMap(line => (line.replace(/https?:\/\/\S+|\S+@\S+/gi, '').match(/(?:\+\d{1,3}[ .-]?)?(?:\(?\d{2,4}\)?[ .-]?){2,4}\d{3,4}/g) || []))
      .find(s => { const n = s.replace(/\D/g, '').length; return n >= 10 && n <= 15 && !parseDateRange(s); }) || '';
    const headerParts = header.flatMap(s => s.split(/\s*[|•\t]\s*|\s{2,}/)).map(s => s.replace(/^(?:full name|name)\s*:\s*/i, '').replace(/,\s*(?:ph\.?d\.?|m\.?s\.?c\.?|mba)$/i, '').trim());
    const person = headerParts.find(s => s.length < 70 && !heading(s) && !role.test(s) && !institution.test(s) && !/resume|curriculum|contact|portfolio|https?|@|\d|remote|canada|united states|united kingdom/i.test(s) && /^[\p{L}][\p{L}'’.\-]*(?:\s+[\p{L}][\p{L}'’.\-]*){1,5}$/u.test(s));
    const names = person?.split(/\s+/) || [];
    const work = history(sections.work, 'work', warnings), education = history(sections.education, 'education', warnings);
    // Without a "Present" role, the most recent position is the best current title/employer.
    const recency = w => w.current ? '9999' : w.endDate || w.startDate || '';
    const current = work.find(w => w.current) || work.reduce((best, w) => !best || recency(w) > recency(best) ? w : best, null);
    const portfolio = (contact.match(/https?:\/\/[^\s|<>]+/gi) || []).find(value => !/linkedin\.com|github\.com/i.test(value))?.replace(/[),.;]+$/, '') || '';
    const location = headerParts.find(s => locationPattern.test(s));
    const locationParts = location?.split(',').map(s => s.trim()) || [];
    const country = locationParts.slice(1).find(s => /^(Canada|United States(?: of America)?|USA|United Kingdom|UK|Australia|Germany|France|India)$/i.test(s)) || '';
    const stateCode = locationParts.slice(1).find(s => provinces.includes(s) || /^[A-Z]{2}$/.test(s) && !/^(US|UK)$/.test(s)) || '';
    // Applications list provinces by full name; a Canadian province code also establishes the country.
    const state = provinceCodes[stateCode] || stateCode;
    const resolvedCountry = country || (provinceCodes[stateCode] || provinces.includes(stateCode) ? 'Canada' : '');
    const postalCode = contact.match(/\b[A-Z]\d[A-Z][ -]?\d[A-Z]\d\b/i)?.[0]?.toUpperCase().replace(/\s+/g,' ') || '';
    const address = headerParts.find(s => /^\d+\s+[\p{L}0-9 .'-]+\b(?:street|st\.?|avenue|ave\.?|road|rd\.?|drive|dr\.?|lane|ln\.?|boulevard|blvd\.?|way)\b/iu.test(s)) || '';
    const preferredName = /\b(?:preferred name|go by)\s*:\s*([^|\n]+)/i.exec(contact)?.[1]?.trim() || '';
    for (const entry of work) annotateWork(entry);
    for (const entry of education) entry.degreeLevel = /doctor|ph\.?d/i.test(entry.degree)?'Doctorate':/master|m\.?s|mba|meng/i.test(entry.degree)?'Master':/bachelor|b\.?s|b\.?a|beng/i.test(entry.degree)?'Bachelor':/associate/i.test(entry.degree)?'Associate':'';
    const technicalSkills = [...new Set(skillItems(sections.skills))];
    const projects = [];
    for (const line of sections.projects) {
      if (!projects.length || !bullet(line) && projects.at(-1).description && !/^https?:/i.test(line)) projects.push({name:line,description:'',urls:[]});
      else { projects.at(-1).description += (projects.at(-1).description?'\n':'')+line; }
      projects.at(-1).urls.push(...(line.match(/https?:\/\/[^\s|<>]+/gi)||[]));
    }
    if (!person) warnings.push('Name could not be confidently identified. Enter your name.');
    if (!email) warnings.push('No email address found. Enter your email.');
    if (!work.length) warnings.push('No work history identified. Add entries manually if needed.');
    if (!education.length) warnings.push('No education history identified. Add entries manually if needed.');
    const fieldConfidence = {firstName:person?0.85:0,email:email?0.99:0,phone:phone?0.9:0,location:location?0.85:0,workHistory:work.length?0.75:0,education:education.length?0.75:0};
    return { profile: { name: name.replace(/\.(pdf|docx?|txt)$/i, ''), firstName: names[0] || '', lastName: names.slice(1).join(' '), preferredName, email, phone: phone.trim(), address, postalCode, city: locationParts[0] || '', state, country: resolvedCountry, portfolio, linkedin: url('linkedin\\.com/in'), github: url('github\\.com'), currentCompany: current?.company || '', jobTitle: current?.title || '', workHistory: work, education, summary:sections.summary.join('\n'),technicalSkills,certifications:sections.certifications,projects,spokenLanguages:sections.languages,sourceSections:sections,fieldConfidence }, warnings };
  }
  const api = { parse, parseDate, parseDateRange, annotateWork };
  globalThis.ApplyKitResumeParser = api; if (typeof module !== 'undefined') module.exports = api;
})();
