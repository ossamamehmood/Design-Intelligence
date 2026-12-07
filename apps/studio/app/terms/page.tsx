import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { type LegalSection } from '@/components/LegalPage';
import { REPO } from '@/components/SiteFooter';
import '../landing.css';
import '../legal.css';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'The terms for using Design Intelligence: DI Studio, the skill builder, the HTTP API and the hosted MCP server.',
  alternates: { canonical: '/terms' },
};

const UPDATED = '7 December 2026';

const sections: LegalSection[] = [
  {
    id: 'agreement',
    title: 'Agreement',
    body: (
      <p>
        These terms cover your use of Design Intelligence (&quot;DI&quot;, &quot;we&quot;, &quot;us&quot;): this website, DI Studio, the skill builder, the HTTP API and the hosted MCP server (together, the &quot;Service&quot;). By using the Service you agree to these terms and to our <Link href="/privacy">Privacy Policy</Link>. If you use the Service for an organisation, you agree on its behalf. If you don&apos;t agree, please don&apos;t use the Service.
      </p>
    ),
  },
  {
    id: 'service',
    title: 'The Service',
    body: (
      <>
        <p>
          DI turns a written brief into designs: websites, app screens, brand identities, decks, social posts, posters, motion and more. It is free to use within daily limits and runs on free AI models from third parties. Designs are made by AI, so results vary, and the models, features and limits behind them change over time.
        </p>
        <p>We may add, change or remove features, change usage limits, or pause the Service for maintenance, security or reasons outside our control, without notice.</p>
      </>
    ),
  },
  {
    id: 'content',
    title: 'Your content and your designs',
    body: (
      <>
        <p>
          <strong>You own what you bring and what you make.</strong> Your briefs, references and uploads stay yours. As between you and DI, the designs DI makes for you are yours to use, change and sell, to the extent the law allows ownership of AI-made work.
        </p>
        <p>
          You give DI permission to process your content to provide the Service, including sending it to the AI and image services that do the work, as described in the <Link href="/privacy">Privacy Policy</Link>.
        </p>
        <p>
          <strong>Improvement.</strong> You also agree that DI may record anonymous design data about how designs turn out (never your brief or the words in your designs) and use it to improve the Service, its design skills and its agents. This is how DI gets better over time, and it is part of the Service.
        </p>
        <p>
          You must have the rights to anything you upload or reference, and you are responsible for how you use what DI makes. Before you publish or register a design, check it yourself: AI output can contain mistakes, can resemble existing work, and is not checked for trademark or copyright clearance. This matters most for logos and brand names.
        </p>
      </>
    ),
  },
  {
    id: 'use',
    title: 'Acceptable use',
    body: (
      <>
        <p>Don&apos;t use the Service to:</p>
        <ul>
          <li>break the law, or infringe anyone&apos;s intellectual property, privacy or other rights;</li>
          <li>impersonate a real person, company or brand, or make pages that could be mistaken for theirs, such as fake login, payment or official pages;</li>
          <li>create content that deceives, harasses, threatens or exploits people, or that sexualises minors;</li>
          <li>build phishing pages, malware, or anything meant to collect credentials or payment details under false pretences;</li>
          <li>get around usage limits, overload the Service, scrape it at scale, or resell free access;</li>
          <li>probe, attack or bypass the Service&apos;s security, or use it to reach private networks;</li>
          <li>break the usage policies of the AI providers whose models the Service uses.</li>
        </ul>
        <p>The same rules apply to designs you share or publish with a link. You are responsible for who you give a link to and for what it shows. We can&apos;t read shared designs, but we may take down a link reported to break these rules.</p>
        <p>We may refuse requests, remove access or block traffic that breaks these rules.</p>
      </>
    ),
  },
  {
    id: 'keys',
    title: 'Your AI keys',
    body: (
      <p>
        You can add your own keys for AI providers. They stay in your browser and are sent only with your own requests, so DI can call that provider for you. You are responsible for your keys, for any costs on your provider account, and for following that provider&apos;s terms.
      </p>
    ),
  },
  {
    id: 'third-party',
    title: 'Third-party services',
    body: (
      <p>
        The Service relies on AI model providers, image services, hosting and GitHub. Their own terms and policies apply to what they receive. Some free services add attribution or a watermark to images they make; DI keeps it. We aren&apos;t responsible for third-party services, and their availability can change at any time.
      </p>
    ),
  },
  {
    id: 'skills',
    title: 'Skills and the skill builder',
    body: (
      <p>
        Every skill in DI&apos;s library is scanned for unsafe instructions before it is added, and unsafe lines are repaired or removed. Skills are still guidance for AI agents, provided as they are; review a skill before you rely on it. Skills you write with the skill builder are yours.
      </p>
    ),
  },
  {
    id: 'open-source',
    title: 'Open-source code',
    body: (
      <p>
        DI&apos;s source code is published under the <a href={`${REPO}/blob/main/LICENSE`}>MIT licence</a>, and that licence governs the code. These terms govern the hosted Service. The Design Intelligence name and logo identify this project; please don&apos;t use them in a way that suggests we made or endorse something we didn&apos;t.
      </p>
    ),
  },
  {
    id: 'warranty',
    title: 'No warranty',
    body: (
      <p>
        The Service is provided free, &quot;as is&quot; and &quot;as available&quot;, without warranties of any kind, express or implied, including fitness for a particular purpose, accuracy, availability and non-infringement. We don&apos;t promise that the Service will be uninterrupted, error-free or that any design will meet your needs.
      </p>
    ),
  },
  {
    id: 'liability',
    title: 'Limitation of liability',
    body: (
      <p>
        To the fullest extent the law allows, DI and the people behind it are not liable for any indirect, incidental, special, consequential or punitive damages, or for lost profits, revenue, data or goodwill, arising from your use of the Service. Our total liability for any claim about the Service is limited to the greater of the amount you paid us for it in the 12 months before the claim, or US$50. Some places don&apos;t allow these limits, so they may not all apply to you.
      </p>
    ),
  },
  {
    id: 'indemnity',
    title: 'Indemnity',
    body: <p>If your content or your use of the Service breaks these terms or the law and someone makes a claim against us because of it, you agree to cover the reasonable costs of that claim.</p>,
  },
  {
    id: 'ending',
    title: 'Ending use',
    body: <p>You can stop using the Service at any time. We may suspend or end access for anyone who breaks these terms or puts the Service or other people at risk. Sections that by their nature should continue (such as ownership, no warranty and limitation of liability) continue after that.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    body: <p>We may update these terms. We&apos;ll change the date at the top, and for significant changes we&apos;ll say so on this site. If you keep using the Service after a change, the new terms apply. The full history of this page is public in our GitHub repository.</p>,
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Questions about these terms: open an issue on <a href={`${REPO}/issues`}>GitHub</a>. Security reports go through our <a href={`${REPO}/security/policy`}>security policy</a>.
      </p>
    ),
  },
];

export default function Terms() {
  return (
    <LegalPage
      title="Terms of Service"
      updated={UPDATED}
      intro={<p>Plain terms for a free design service. What you make is yours; please use it responsibly; and DI uses anonymous design data to keep getting better.</p>}
      sections={sections}
    />
  );
}
