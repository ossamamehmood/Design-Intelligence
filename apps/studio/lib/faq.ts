import { KINDS } from './prompt';
import { LANGS } from './lang';

/** One question on the landing page. `a` is plain text (it also feeds the FAQPage structured data for search). */
export type Faq = { q: string; a: string; link?: { href: string; label: string } };

/**
 * The landing page's questions. Every answer must stay true to the product: when a feature, a number or a policy
 * changes, change it here too. Counts come from the code, so they never go stale.
 */
export const FAQS: Faq[] = [
  {
    q: 'Is DI really free? Do I need an account or an API key?',
    a: 'Yes, it is free. There is no sign-up and no key to paste. DI designs on a pool of free AI models that need no key, with a fair daily allowance per visitor. If you want priority or a specific model, you can add your own key in Settings; it stays in your browser.',
  },
  {
    q: 'What can it design?',
    a: `${KINDS.length} formats: landing pages and full websites, app screens and dashboards, social posts and stories, posters and covers, logos and brand identities, pitch decks, ads, emails, print pieces, infographics, App Store screenshots and short motion pieces.`,
    link: { href: '/work', label: 'See real examples' },
  },
  {
    q: 'How is this different from asking ChatGPT or Claude for a page?',
    a: 'A chat model guesses. DI decides the system first: it picks a design direction for your brief, solves colours so every text pair passes WCAG AA, sets a type scale, and loads the design skills for that exact job. Then several free models write at once, the strongest result wins, and DI checks it in a real browser for broken layout, overlapping text and unreadable contrast before you see it.',
  },
  {
    q: 'Can I use DI inside ChatGPT, Claude, Cursor or Copilot?',
    a: 'Yes. Paste DI’s MCP address into your AI app’s connector settings and ask for a design in the chat. No key and no install. There are step-by-step guides for Claude, ChatGPT, Cursor, VS Code, Windsurf, Gemini CLI and Codex, and a plain HTTP API for scripts and automation tools.',
    link: { href: '/connect', label: 'Connect your AI app' },
  },
  {
    q: 'Who owns the designs? Can I use them commercially?',
    a: 'You do. The designs DI makes for you are yours to use, change and sell, to the extent the law allows ownership of AI-made work. Before you register a logo or brand name, check it yourself: AI output is not cleared for trademark or copyright.',
    link: { href: '/terms', label: 'Read the terms' },
  },
  {
    q: 'What can I export?',
    a: 'Figma (file or paste), React, HTML, PNG and JPEG at twice the size, PDF and print-ready PDF, SVG, PowerPoint with editable text, Photoshop and Illustrator scripts that rebuild every layer, design tokens as CSS, Tailwind or JSON, a DESIGN.md, MP4 video and Lottie animation.',
  },
  {
    q: 'Can I change a design after it is made?',
    a: 'Yes. Click any part of the design and describe the change, and only that part is redesigned. You can also edit text in place, switch light and dark, change the colours, try another direction or ask for a new version with one sentence.',
  },
  {
    q: 'What happens to my brief and my data?',
    a: 'Your brief, references and uploads are used to make your design and are not stored on DI’s servers afterwards. Your designs and settings live in your browser. DI keeps only anonymous design data, such as which styles and models produced good results, and never your words, your name or your IP address. No ads, no trackers.',
    link: { href: '/privacy', label: 'Read the privacy policy' },
  },
  {
    q: 'Does DI get better over time?',
    a: 'Yes, on its own. It learns from what people pick, export and rate, retrains every two hours and puts the winning choices live without a deploy. Every free model is also re-tested on real briefs twice a day, and the strongest ones get the most work.',
  },
  {
    q: 'What if a free model is busy or down?',
    a: 'You won’t notice. DI tries the next model, even in the middle of a design, and rests a model that keeps failing until it recovers. The status page shows which models are working right now.',
    link: { href: '/status', label: 'Check the status page' },
  },
  {
    q: 'Which languages does it design in?',
    a: `${LANGS.length} languages, right to left included, each set in fonts made for its script. Write your brief in any of them and the design comes back in that language.`,
  },
  {
    q: 'Is it open source? Can I run it myself?',
    a: 'Yes. DI is MIT licensed. You can run the Studio on your own server, use the command line tool, or plug its full toolset into your own AI app on your machine. The design skills can be used on their own too.',
    link: { href: 'https://github.com/ossamamehmood/Design-Intelligence', label: 'View on GitHub' },
  },
];

/** The FAQPage node for the landing page's structured data. */
export const faqJsonLd = () => ({
  '@type': 'FAQPage',
  mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});
