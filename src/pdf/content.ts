import type { Resume } from '../schema/resume';
import { sectionNames, type SectionName } from '../schema/sections';
import type { Role } from './theme';

export type TextRun = { role: Role; text: string; href?: string };
export type Paragraph = TextRun[];
type Entry = { lead: Paragraph[]; bullets: Paragraph[] };

const sectionLabels: Record<SectionName, string> = {
  summary: 'Summary', experience: 'Experience', skills: 'Skills',
  projects: 'Projects', education: 'Education', certifications: 'Certifications',
};

function run(role: Role, text: string, href?: string): TextRun {
  return { role, text, href };
}

function paragraph(role: Role, text?: string, href?: string): Paragraph {
  return text ? [run(role, text, href)] : [];
}

function join(parts: Paragraph[], separator: TextRun): Paragraph {
  return parts.filter(part => part.length).flatMap((part, index) => index ? [separator, ...part] : part);
}

function entry(lead: Paragraph[], bullets: string[] = []): Entry {
  return {
    lead: lead.filter(part => part.length),
    bullets: bullets.filter(Boolean).map(text => paragraph('bullet', `• ${text}`)),
  };
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function dateLabel(date?: string | null) {
  if (date === null) return 'Present';
  if (!date) return '';
  const [year, month] = date.split('-');
  return month ? `${months[Number(month) - 1]} ${year}` : year;
}

function dateRange(start?: string, end?: string | null) {
  return [dateLabel(start), dateLabel(end)].filter(Boolean).join(' – ');
}

function entryTitle(name?: string, title?: string, dates?: string, location?: string): Paragraph {
  const titleRuns = join([paragraph('company', name), paragraph('jobTitle', title)], run('jobTitle', ' — '));
  const withDates = join([titleRuns, paragraph('dates', dates)], run('dates', '  '));
  return join([withDates, paragraph('dates', location)], run('dates', ' · '));
}

export function resumeContent(resume: Resume) {
  const { contact } = resume;
  const header = [
    paragraph('name', resume.name.toUpperCase()),
    paragraph('headline', resume.headline),
    join([
      paragraph('contact', contact.phone),
      paragraph('contact', contact.email, `mailto:${contact.email}`),
      paragraph('contact', contact.location),
      join((contact.links ?? []).map(link => paragraph('contact', link.label || link.url, link.url)), run('contact', ' · ')),
      paragraph('contact', (contact.languages ?? []).filter(Boolean).join(' · ')),
    ], run('contact', ' | ')),
  ].filter(part => part.length);

  const entries: Record<SectionName, Entry[]> = {
    summary: [entry([paragraph('summary', resume.summary)])],
    experience: (resume.experience ?? []).map(job => entry([
      entryTitle(job.company, job.title, dateRange(job.start, job.end), job.location),
      paragraph('jobDescription', job.description),
    ], job.items)),
    skills: (resume.skills ?? []).map(skill => entry([
      join([
        paragraph('skillStack', skill.stack),
        join((skill.tools ?? []).map(tool => paragraph('skillTools', tool)), run('skillTools', ' · ')),
      ], run('skillTools', ': ')),
    ])),
    projects: (resume.projects ?? []).map(project => entry([
      paragraph('company', project.name || project.url, project.url),
      paragraph('jobDescription', project.description),
    ], project.items)),
    education: (resume.education ?? []).map(education => entry([
      entryTitle(education.school, education.degree, dateRange(education.start, education.end)),
    ], education.items)),
    certifications: (resume.certifications ?? []).map(certification => entry([
      entryTitle(certification.name, certification.issuer, dateLabel(certification.date)),
    ])),
  };
  const sections = [...new Set([...(resume.sectionOrder ?? []), ...sectionNames])].flatMap(name => {
    const populated = entries[name].filter(item => item.lead.length || item.bullets.length);
    return populated.length ? [{
      name, heading: paragraph('sectionHeading', sectionLabels[name].toUpperCase()), entries: populated,
    }] : [];
  });

  return { header, sections };
}

export function allParagraphs(content: ReturnType<typeof resumeContent>): Paragraph[] {
  return [
    ...content.header,
    ...content.sections.flatMap(section => [
      section.heading, ...section.entries.flatMap(item => [...item.lead, ...item.bullets]),
    ]),
  ];
}
