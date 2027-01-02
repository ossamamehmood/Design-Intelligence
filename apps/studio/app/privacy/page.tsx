import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { type LegalSection } from '@/components/LegalPage';
import { REPO } from '@/components/SiteFooter';
import '../landing.css';
import '../legal.css';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'What Design Intelligence collects, why, where it goes and how DI uses anonymous design data to improve itself.',
  alternates: { canonical: '/privacy' },
};

const UPDATED = '7 December 2026';

const sections: LegalSection[] = [
  {
    id: 'short',
    title: 'The short version',
    body: (
      <>
        <ul>
          <li>You don&apos;t need an account. DI doesn&apos;t ask for your name or email address.</li>
          <li>Your brief, references and uploads are used to make your design, and sent to the AI services that do the work. DI doesn&apos;t keep them on its servers after your request.</li>
          <li>Your designs, history, settings and any AI keys you add stay in your own browser.</li>
          <li>DI keeps anonymous design data (which styles, models and structures produced good results) and uses it to improve itself: its design choices, its skills and its agents. That data never includes your brief, your words, your name or your IP address.</li>
          <li>No advertising, no tracking cookies, no selling or renting data to anyone.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'who',
    title: 'Who we are',
    body: (
      <p>
        Design Intelligence (&quot;DI&quot;, &quot;we&quot;, &quot;us&quot;) runs the website, DI Studio, the skill builder, the HTTP API and the hosted MCP server at this address (together, the &quot;Service&quot;). This policy covers the Service. If you run DI&apos;s open-source code on your own machine, nothing reaches us unless you point it at our Service.
      </p>
    ),
  },
  {
    id: 'collect',
    title: 'What we collect',
    body: (
      <>
        <h3>What you give us to design with</h3>
        <p>
          Your brief, the options you pick, reference links, reference images, photos you upload, a skill you paste into the skill builder, and the text of a design you ask DI to change. We process these only to give you the result you asked for. They pass through our servers to the services listed under <a href="#sharing">Who we share data with</a> and are not stored by DI once your request is done.
        </p>
        <h3>What stays in your browser</h3>
        <p>
          Your designs, version history, settings, theme and any AI provider keys you add are saved in your browser&apos;s local storage. They are not sent to us except when a request needs them: your keys travel with your request so DI can call that provider for you, and DI does not log or store them. Clearing your browser&apos;s site data removes all of it.
        </p>
        <h3>Share links</h3>
        <p>
          When you make a review link or publish a design to a live URL, your browser encrypts the design (and later any comments on it) before it leaves your device. The key is only in the part of the link after the <code>#</code>, which browsers never send to a server, so DI stores only the encrypted text and can&apos;t read it. That encrypted text is kept on a branch of the project&apos;s public GitHub repository. Anyone you give the full link to can see the design and comment. Stop sharing deletes it. Designs made through the connector or HTTP API are saved the same way so your AI app can show and change them: the server encrypts each one with a new key that is only in the links and design_id it sends back, and does not keep the key.
        </p>
        <h3>Voice briefs and GitHub export</h3>
        <p>
          The microphone button uses your browser&apos;s own speech recognition, which may send your voice to your browser&apos;s maker (for example, Google in Chrome) to turn it into text. DI never receives the audio, only the text you then send as a brief. When you export to a new GitHub repository, your browser talks to GitHub directly with the token you paste; DI never sees or stores it.
        </p>
        <h3>Anonymous design data</h3>
        <p>When you use DI (in the Studio, through the API or through an AI app), DI records small, anonymous events about how designs turn out:</p>
        <ul>
          <li>the format (for example, landing page or poster), the design direction, font pairing and main colour hue;</li>
          <li>which AI model made the design, how long it took and whether it succeeded;</li>
          <li>DI&apos;s automatic quality scores and the visual review score;</li>
          <li>what you do with a design: which option you pick, whether you export it and in which format, and the star rating and quick tags you give it;</li>
          <li>an optional short comment, with emails, links, phone numbers and anything that looks like a key removed automatically;</li>
          <li>for designs that score highly, their structure: the order of their sections and the design techniques they use, from a fixed list. Never the words;</li>
          <li>a random design ID that links these events together, and a source ID that is a one-way hash of your connection, browser and the date. The source ID changes every day, can&apos;t be turned back into your IP address, and is only used to cap how much one source can send.</li>
        </ul>
        <p className="legal-note">
          <strong>Never collected:</strong> the text of your brief, the words or images in your designs, your name, email, IP address, account details or keys.
        </p>
        <h3>Technical data</h3>
        <p>
          Like any website, our hosting provider receives standard request data (IP address, browser type, the page requested, the time) and keeps short-lived logs to run and secure the Service. To keep free usage fair, DI holds a connection&apos;s address in memory for a short time to apply daily limits; it is not written to storage.
        </p>
        <h3>Cookies</h3>
        <p>DI uses no advertising or analytics cookies and no third-party trackers. The only things stored on your device are the local-storage items described above.</p>
      </>
    ),
  },
  {
    id: 'improve',
    title: 'How DI uses data to improve itself',
    body: (
      <>
        <p>DI is built to get better with use. The anonymous design data above is used to:</p>
        <ul>
          <li><strong>Learn what works.</strong> Find which design directions, type pairings, colours and prompt strategies people pick, export and rate highly, and use them more.</li>
          <li><strong>Remember its best work.</strong> Keep the structure of high-scoring designs as blueprints for new ones, and retire any blueprint that makes results worse.</li>
          <li><strong>Choose better models.</strong> Rank AI models by speed, reliability and quality, and move away from ones that fail.</li>
          <li><strong>Build and improve skills.</strong> Spot formats and techniques where DI is weak, and write, test and refine the design skills that guide it.</li>
          <li><strong>Develop its agents.</strong> Tune and evaluate the design, critique and repair agents that make and check each design.</li>
          <li><strong>Keep the Service up and secure.</strong> Detect outages and abuse, and keep free usage fair.</li>
        </ul>
        <p>
          This improvement is part of how the Service works and runs automatically. It only ever uses the anonymous data described above, so nothing it learns can be traced back to you or to what you wrote.
        </p>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Who we share data with',
    body: (
      <>
        <p>We don&apos;t sell, rent or trade data. To run the Service, data goes to these kinds of providers:</p>
        <table>
          <thead>
            <tr><th scope="col">Provider</th><th scope="col">What it receives</th><th scope="col">Why</th></tr>
          </thead>
          <tbody>
            <tr><td>AI model providers (currently including Kilo Gateway, OVHcloud AI Endpoints, Pollinations, BlockRun, VLM Run, Hugging Face and ch.at, plus the community services FLM (flm.stonech.at) and GrexLabs, which publish little or nothing about how they keep or use what they receive; or the provider of a key you add)</td><td>Your brief, references, design text, screenshots of designs for review, and instructions</td><td>To write, review and fix designs and skills</td></tr>
            <tr><td>Image services (Hugging Face Spaces, Pollinations)</td><td>Short image descriptions; photos you ask DI to cut out</td><td>To make photos and remove backgrounds</td></tr>
            <tr><td>Vercel</td><td>Standard request data</td><td>Hosting the Service</td></tr>
            <tr><td>GitHub</td><td>Anonymous design data; search words when you use the skill builder</td><td>Storing learning data; finding open-source skills</td></tr>
            <tr><td>GitHub (share links)</td><td>Encrypted designs and comments that DI cannot read</td><td>Keeping shared links working</td></tr>
            <tr><td>Google Fonts</td><td>Standard request data from your browser</td><td>Loading typefaces on this site and in designs</td></tr>
          </tbody>
        </table>
        <p>
          Each provider handles data under its own terms and privacy policy, and some free AI services may keep or review what they receive. <strong>Don&apos;t put confidential, sensitive or personal information in a brief.</strong>
        </p>
        <p>
          Anonymous design data is stored in the project&apos;s public GitHub repository, so it can be seen by anyone. That&apos;s why it is limited to the fields listed above. We may also disclose information if the law requires it.
        </p>
      </>
    ),
  },
  {
    id: 'retention',
    title: 'How long we keep it',
    body: (
      <ul>
        <li>Briefs, references, uploads and design text: not kept after your request is done.</li>
        <li>Anonymous design data: kept as long as it helps DI improve. Older data is summarised into DI&apos;s learned model and may be deleted.</li>
        <li>Share links: until you stop sharing. Encrypted text can&apos;t be read without the link&apos;s key.</li>
        <li>Hosting logs: kept for the short period our hosting provider uses.</li>
        <li>Everything in your browser: until you delete it.</li>
      </ul>
    ),
  },
  {
    id: 'rights',
    title: 'Your choices and rights',
    body: (
      <>
        <p>
          You can use DI without giving us anything that identifies you. You can delete your designs, history and keys at any time by clearing this site&apos;s data in your browser. Depending on where you live, you may have rights to access, correct, delete or object to the use of personal data. Because the data DI keeps is anonymous and holds no identifier we can link to you, we usually cannot find records belonging to a particular person, but we will help where we can.
        </p>
        <p>If you&apos;d rather your use not add to DI&apos;s learning, you can run DI&apos;s open-source code on your own machine instead of the hosted Service.</p>
      </>
    ),
  },
  {
    id: 'security',
    title: 'Security',
    body: (
      <p>
        Connections are encrypted with HTTPS. DI refuses requests to private network addresses, never stores your AI keys, scans every skill for unsafe instructions before any model reads it, and keeps its learning data free of anything personal. No system is perfectly secure; please report security issues through our <a href={`${REPO}/security/policy`}>security policy</a>.
      </p>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: <p>The Service is not meant for children under 13 (or under 16 where local law requires), and we don&apos;t knowingly collect information from them.</p>,
  },
  {
    id: 'transfers',
    title: 'International transfers',
    body: <p>Our providers run servers in several countries, including the United States and the European Union. Using the Service means your requests may be processed in those countries.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: <p>We may update this policy as DI changes. We&apos;ll change the date at the top, and for significant changes we&apos;ll say so on this site. The full history of this page is public in our GitHub repository.</p>,
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Questions or requests about privacy: open an issue on <a href={`${REPO}/issues`}>GitHub</a>. For anything you don&apos;t want public, use a <a href={`${REPO}/security/advisories/new`}>private report</a>. See also our <Link href="/terms">Terms of Service</Link>.
      </p>
    ),
  },
];

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated={UPDATED}
      intro={<p>DI is built to be useful without knowing who you are. This page explains exactly what it collects, what it never collects, and how anonymous design data helps DI improve over time.</p>}
      sections={sections}
    />
  );
}
