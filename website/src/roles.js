// Open roles at JobFiller: shown on /careers (pages/Careers.jsx) and checked by /api/apply (api/apply.js), which emails
// each application, résumé attached, to the team. Edit here to add, change or close a role.
export const ROLES = [
  {
    id: 'ui-designer', title: 'UI Designer', team: 'Design', where: 'Remote', type: 'Full time',
    about: 'Design the dock, the profile pages and the website that thousands of job seekers use every day. You’ll own how JobFiller looks and feels, from first install to the hundredth application.',
    do: [
      'Design new features end to end: flows, wireframes, high-fidelity screens and prototypes.',
      'Keep the dock calm and clear on top of every job site, from Workday to a company’s own careers page.',
      'Grow our design system: components, type, colour, motion and the AI states.',
      'Test designs with real job seekers and turn what you learn into simpler screens.',
      'Work closely with engineers, down to the last pixel and animation curve.',
    ],
    need: [
      '3+ years designing web or browser products, with a portfolio that shows your process.',
      'Expert in Figma: auto layout, components, variables and interactive prototypes.',
      'A strong eye for typography, spacing and hierarchy in dense, practical interfaces.',
      'Accessibility basics: contrast, focus order, keyboard and screen-reader use.',
      'Clear writing: you care about the words on a button as much as its colour.',
    ],
    nice: ['Motion design (Framer, Rive or CSS).', 'Front-end skills: HTML, CSS, a little React.', 'Experience with AI features or productivity tools.'],
  },
  {
    id: 'fullstack-engineer', title: 'Full-stack Engineer', team: 'Engineering', where: 'Remote', type: 'Full time',
    about: 'Build the Chrome extension that fills job applications on any site, and the services behind it. You’ll ship features that save people hours on every job hunt.',
    do: [
      'Build and ship features across the extension (React, TypeScript/JavaScript, Chrome APIs) and the backend.',
      'Teach JobFiller new applicant systems: Workday, Greenhouse, Lever, iCIMS and companies’ own forms.',
      'Work on the AI features: résumé reading, answer writing, prompts and evaluation.',
      'Own sync, accounts and billing on Postgres, Supabase and Stripe.',
      'Keep quality high with tests on real job sites, and keep users’ data private by design.',
    ],
    need: [
      '4+ years building production web applications, front end and back end.',
      'Strong JavaScript or TypeScript, React, and the DOM and browser APIs.',
      'Backend experience: Node.js, REST APIs, SQL (Postgres) and authentication.',
      'Comfortable debugging other people’s web pages: iframes, shadow DOM, React-controlled inputs.',
      'Care for privacy, security and the details users notice.',
    ],
    nice: ['Chrome extension (Manifest V3) experience.', 'LLM APIs in production (OpenAI or Anthropic).', 'Supabase or Stripe.', 'Experience with recruiting or HR tech.'],
  },
];
export const roleById = id => ROLES.find(r => r.id === id) || null;
