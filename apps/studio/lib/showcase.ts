import wall from './wall.json';
import pages from './pages.json';

/** The format groups the featured work is filtered by, in tab order. */
export const CATS = ['Websites', 'Apps & dashboards', 'Mobile', 'Social & stories', 'Posters & covers', 'Brand & logos', 'Decks', 'Ads & thumbnails', 'Email & systems'] as const;
export type Cat = (typeof CATS)[number];

/** One finished piece in the featured work: real DI output (or a live site built with DI's skills), untouched. */
export type WallItem = {
  id: string;
  name: string;
  /** What it is, e.g. "Landing page" or "Story". */
  kind: string;
  cat: Cat;
  /** The small image the wall and grid show, and the large one the full-size view opens. */
  src: string;
  full: string;
  w: number;
  h: number;
  /** The brief it was made from, shown with the full-size view. */
  brief?: string;
  /** A site that opens live. */
  href?: string;
  /** A real site someone shipped with DI's skills, not a one-shot from the Studio. */
  live?: boolean;
};

export const WALL = wall as WallItem[];

/** Full pages for "Scroll the pages it built": live sites first, then the strongest one-shot landing pages. */
export type ShowPage = {
  id: string;
  name: string;
  /** Shown in the fake address bar. */
  url: string;
  brief: string;
  /** The long screenshot to scroll. */
  long: string;
  /** Where "Open" goes: the live site, or the page DI made. */
  href: string;
  live?: boolean;
  direction?: string;
  type?: string;
  palette: string[];
  secs?: number;
};

export const SHOWCASE = pages as ShowPage[];
