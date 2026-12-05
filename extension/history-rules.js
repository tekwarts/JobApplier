(() => {
  const normalize = text => String(text || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function kind(labels, title = '') {
    const values = labels.map(normalize), heading = normalize(title);
    if (/reference|referral|emergency|screening/.test(heading)) return null;
    // Do not mistake a broad wrapper containing contact details for one history entry.
    if (values.some(s => /\b(first name|last name|email|e mail|phone|linkedin)\b/.test(s))) return null;
    // A screening question containing "to" (e.g. a visa question) is not a date.
    // Nor should a whole application containing contact fields become one history entry.
    if (values.some(s => /^(first name|last name|full name|email|email address|phone|phone number)$/.test(s))) return null;
    const hasDates = values.some(s => /^(?:(?:employment|work|education|school|attendance) )?(?:(start|end|from|to|graduation|completion)(?: date)?(?: month| year)?|date of (?:graduation|completion))(?: required)?$/.test(s));
    const school = values.some(s => /\b(school|university|institution|college)\b/.test(s));
    const qualification = values.some(s => /\b(degree|field of study|major)\b/.test(s));
    if (school && (qualification || hasDates)) return 'education';
    if (!hasDates && !/work|employment|experience/.test(heading)) return null;
    if (values.some(s => /\b(company|employer|organization)\b/.test(s)) && (values.some(s => /\b(title|position)\b/.test(s)) || /work|employ|experience|position/.test(heading))) return 'work';
    return null;
  }
  // control 'text': a box you type into. "Current or most recent employer" there is the company, not the
  // "I currently work here" switch, which is always a checkbox, radio or dropdown.
  function classify(label, type, control = '') {
    const text = normalize(label);
    if (/\b(why|how|salary|reason|reference|authorization|sponsorship|consent|agree|birth|contact|phone|email|website)\b/.test(text)) return null;
    if (control !== 'text' && /\b(current(?:ly)?|present)\b/.test(text) && /work|employ|job|study|studying|attend|enroll|current position|currently here/.test(text)) return 'current';
    // "Still Student?" (Ashby), "Still working here?"
    if (control !== 'text' && /\bstill\b/.test(text) && /student|study|studying|enrolled|attend|work|employ|here/.test(text)) return 'current';
    const start = /\b(start|from|begin|commencement)\b/.test(text), end = /\b(end|to|graduation|completion)\b/.test(text);
    if (start || end) {
      const key = start ? 'startDate' : 'endDate';
      if (/\byear\b/.test(text)) return key + ':year';
      if (/\bmonth\b/.test(text)) return key + ':month';
      if (/date|start|end|from|graduation|completion/.test(text)) return key;
    }
    // "Employer Country" / "Employer City" (Oracle) are the job's place, not the employer's name.
    if (/\bcountry\b/.test(text)) return 'country';
    if (/\b(city|town)\b/.test(text)) return 'city';
    if (/\b(province|state|region)\b/.test(text)) return 'state';
    if (type === 'work') {
      if (/\b(company|employer|organization)\b/.test(text)) return 'company';
      if (/\b(title|position|role)\b/.test(text)) return 'title';
    } else {
      if (/\b(school|university|institution|college)\b/.test(text)) return 'school';
      if (/\b(degree|qualification)\b/.test(text)) return 'degree';
      if (/\b(field of study|major|discipline|specialization)\b/.test(text)) return 'fieldOfStudy';
      if (/\bgpa\b/.test(text)) return 'gpa';
    }
    if (/\b(location|city)\b/.test(text)) return 'location';
    if (/\b(description|responsibilities|achievements|summary)\b/.test(text)) return 'description';
    return null;
  }
  function value(entry, key, element = {}) {
    if (!entry || !key) return null;
    const [field, part] = key.split(':'); let result = entry[field];
    if (field === 'current') return entry.current === true;
    // An entry keeps one place, "Toronto, Ontario, Canada": city first, country last.
    if (['city', 'country', 'state'].includes(field)) {
      const parts = String(entry.location || '').split(',').map(s => s.trim()).filter(Boolean);
      if (field === 'city') return entry.city || parts[0] || null;
      if (field === 'country') return entry.country || (parts.length > 1 ? parts.at(-1) : null);
      return entry.state || (parts.length > 2 ? parts[1] : null);
    }
    if (!result || ((field === 'endDate') && entry.current)) return null;
    if (part === 'year') return result.slice(0, 4);
    if (part === 'month') return result.length === 7 ? String(Number(result.slice(5))) : null;
    if (field.endsWith('Date')) {
      if (element.type === 'date') return null; // A resume month/year is not a known calendar day.
      if (element.type === 'month') return result.length === 7 ? result : null;
      if (/mm\s*[/\-]\s*yyyy/i.test(element.placeholder || '')) return result.length === 7 ? result.slice(5) + '/' + result.slice(0, 4) : null;
      if (/^yyyy$/i.test(element.placeholder || '')) return result.slice(0, 4);
    }
    return result;
  }
  const api = { kind, classify, value }; globalThis.ApplyKitHistoryRules = api; if (typeof module !== 'undefined') module.exports = api;
})();
