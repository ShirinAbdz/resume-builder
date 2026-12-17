import type { Resume } from './resume';

export const sampleResume = {
  name: 'Jane Doe',
  headline: 'Senior Software Engineer (Frontend)',
  contact: {
    phone: '(+1) 555-010-0100',
    email: 'jane@example.com',
    location: 'Berlin, Germany',
    links: [
      { label: 'GitHub', url: 'https://github.com/janedoe' },
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/janedoe/' },
    ],
    languages: ['English (Fluent)', 'German (Conversational)'],
  },
  summary: 'Frontend engineer with 8 years of experience building accessible web products and design systems. Turns complex workflows into efficient interfaces for teams and customers.',
  experience: [
    {
      company: 'Acme Studio',
      title: 'Senior Front-End Engineer',
      start: '2024-02',
      end: null,
      location: 'Remote',
      description: 'A collaboration platform for distributed design and engineering teams.',
      items: [
        'Led a dashboard rebuild that reduced time to interactive by 38%.',
        'Published 24 accessible components adopted by 5 product teams.',
        'Cut duplicate support tickets by 17% with clearer error messages and recovery flows.',
      ],
    },
    {
      company: 'Northstar Labs',
      title: 'Front-End Engineer',
      start: '2020-06',
      end: '2024-01',
      location: 'Berlin, Germany',
      description: 'An independent studio building tools for the modern office.',
      items: [
        'Migrated 12 customer-facing screens to TypeScript and React.',
        'Introduced browser regression tests for the onboarding flow.',
      ],
    },
  ],
  skills: [
    { stack: 'Frontend', tools: ['TypeScript', 'JavaScript', 'React', 'CSS'] },
    { stack: 'Quality', tools: ['Playwright', 'Vitest', 'Accessibility', 'Performance'] },
    { stack: 'Tooling', tools: ['Vite', 'Storybook', 'Git'] },
  ],
  projects: [
    {
      name: 'Contrast Kit',
      url: 'https://example.com/contrast-kit',
      description: 'An open-source utility for reviewing color contrast in design tokens.',
      items: ['Added 16 rules for accessible foreground and background pairs.'],
    },
  ],
  education: [
    {
      school: 'Westbridge University',
      degree: 'B.Sc. in Computer Science',
      start: '2012-09',
      end: '2016-06',
      items: ['Graduated with first-class honours in a cohort of 120.'],
    },
  ],
  certifications: [
    { name: 'Certified Accessibility Specialist', issuer: 'Open Web Academy', date: '2023-08' },
  ],
  sectionOrder: ['summary', 'experience', 'skills', 'projects', 'education', 'certifications'],
} satisfies Resume;

export const sampleJson = JSON.stringify(sampleResume, null, 2);
