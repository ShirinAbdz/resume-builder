import { Document, Link, Page, Text, View } from '@react-pdf/renderer';
import { Fragment } from 'react';
import type { Resume } from '../schema/resume';
import type { resumeContent, Paragraph } from './content';
import type { ResolvedTheme } from './theme';

const ruleStyle = (theme: ResolvedTheme) => ({
  borderBottomWidth: theme.rules ? 0.5 : 0,
  borderBottomColor: theme.colors.rule,
});

function PdfParagraph({ runs, theme }: { runs: Paragraph; theme: ResolvedTheme }) {
  const role = runs[0].role;
  const baseStyle = theme.text[role];
  return (
    <Text style={role === 'bullet' ? { ...baseStyle, marginLeft: 7 } : baseStyle} orphans={2} widows={2}>
      {runs.map(({ role, text, href }, index) => {
        const style = theme.text[role];
        if (!href) return role === runs[0].role ? text : <Text key={index} style={style}>{text}</Text>;
        const color = style.linkColor ?? (href.startsWith('mailto:') ? theme.colors.email : theme.colors.link);
        return (
          <Link key={index} src={href} style={{ ...style, color, textDecoration: 'none' }}>
            {text}
          </Link>
        );
      })}
    </Text>
  );
}

function Entry({ item, theme, spaceAbove }: {
  item: ReturnType<typeof resumeContent>['sections'][number]['entries'][number];
  theme: ResolvedTheme;
  spaceAbove: number;
}) {
  const [first, ...remaining] = item.bullets;
  const lead = first ? [...item.lead, first] : item.lead;
  return (
    <View style={{ marginTop: spaceAbove }}>
      <View wrap={false}>
        {lead.map((runs, index) => <PdfParagraph key={index} runs={runs} theme={theme} />)}
      </View>
      {remaining.map((runs, index) => (
        <View key={index} wrap={false}>
          <PdfParagraph runs={runs} theme={theme} />
        </View>
      ))}
    </View>
  );
}

export function ResumeDocument({ resume, theme, content }: {
  resume: Resume;
  theme: ResolvedTheme;
  content: ReturnType<typeof resumeContent>;
}) {
  const { header, sections } = content;
  const skills = (resume.skills ?? []).flatMap(skill => skill.tools ?? []).filter(Boolean);
  return (
    <Document
      title={`${resume.name} — Resume`}
      author={resume.name}
      subject={resume.headline}
      keywords={[...new Set(skills)].join(', ')}
      language="en-US"
      onRender={result => verifyUnbreakableBlocks(result, theme)}
    >
      <Page size={[theme.width, theme.height]} style={{
        paddingTop: theme.margins.top,
        paddingRight: theme.margins.right,
        paddingBottom: theme.margins.bottom,
        paddingLeft: theme.margins.left,
        backgroundColor: '#FFFFFF',
      }}>
        <View wrap={false} style={{ ...ruleStyle(theme), paddingBottom: theme.rules ? 4 : 0 }}>
          {header.map((runs, index) => <PdfParagraph key={index} runs={runs} theme={theme} />)}
        </View>
        {sections.map(section => {
          const [first, ...remaining] = section.entries;
          const heading = <PdfParagraph runs={section.heading} theme={theme} />;
          const headingStyle = { ...ruleStyle(theme), paddingBottom: 1.5, marginBottom: 3 };
          const keepWith = theme.text.summary.fontSize * theme.text.summary.lineHeight * 2;
          if (section.name === 'summary') {
            return (
              <Fragment key={section.name}>
                <View wrap={false} style={{ ...headingStyle, marginTop: theme.sectionSpacing }} minPresenceAhead={keepWith}>
                  {heading}
                </View>
                <PdfParagraph runs={first.lead[0]} theme={theme} />
              </Fragment>
            );
          }
          const [, ...firstBullets] = first.bullets;
          const firstLead = { ...first, bullets: first.bullets.slice(0, 1) };
          const compact = section.name === 'skills' || section.name === 'certifications';
          return (
            <View key={section.name} style={{ marginTop: theme.sectionSpacing }}>
              <View wrap={false}>
                <View style={headingStyle} minPresenceAhead={keepWith}>{heading}</View>
                <Entry item={firstLead} theme={theme} spaceAbove={0} />
              </View>
              {firstBullets.map((runs, index) => (
                <View key={index} wrap={false}>
                  <PdfParagraph runs={runs} theme={theme} />
                </View>
              ))}
              {remaining.map((item, index) => (
                <Entry key={index} item={item} theme={theme} spaceAbove={compact ? 1 : 4} />
              ))}
            </View>
          );
        })}
      </Page>
    </Document>
  );
}

type LayoutNode = {
  box?: { height?: number };
  props?: { wrap?: boolean };
  lines?: Array<{ box: { height: number } }>;
  children?: LayoutNode[];
};

function verifyUnbreakableBlocks(result: object, theme: ResolvedTheme) {
  // react-pdf may retain extra text lines in a box that Yoga shrank to fit
  // the page. Check the rendered line heights as well as the group boxes.
  if (!('_INTERNAL__LAYOUT__DATA_' in result)) return;
  const layout = result._INTERNAL__LAYOUT__DATA_ as LayoutNode;
  const available = theme.height - theme.margins.top - theme.margins.bottom;
  function tooTall(node: LayoutNode): boolean {
    const height = node.box?.height ?? 0;
    const lineHeight = node.lines?.reduce((total, line) => total + line.box.height, 0) ?? 0;
    return (node.props?.wrap === false && height > available + 0.05)
      || lineHeight > height + 0.05
      || Boolean(node.children?.some(tooTall));
  }
  if (tooTall(layout)) {
    throw new Error('Some text cannot fit together on one page. Use a taller page, reduce the type size or margins, or shorten the bullet or entry.');
  }
}
