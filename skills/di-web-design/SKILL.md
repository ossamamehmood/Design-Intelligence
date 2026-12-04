---
name: di-web-design
description: Design and build award-level websites and landing pages with DESIGN INTELLIGENCE - narrative structure, hero concepts, section anatomy, conversion craft, proof, pricing, CTAs, imagery, micro-interactions, performance and SEO basics - that look authored and convert. Use when the user asks for a website, landing page, homepage, portfolio, product page, pricing page or redesign, or wants a site that looks like it belongs on Awwwards rather than a template.
license: Proprietary (owner's private repository)
compatibility: DI tools optional. With DI: di_design_project (landing-page, portfolio, ecommerce), di_audit_design, di_fix_design, di_motion_system, di_3d_scene.
---

# DI web design

A website is an argument. Every section is a step in it.

## Narrative (outline before layout)

1. **Hook:** what it is + why it matters, in one line the competitor can't say. Sub-line names who it's for.
2. **Show:** the product or outcome, real or convincingly mocked. Not an abstract blob.
3. **Prove:** numbers, logos, a quote with a role, a case study.
4. **Explain:** how it works in 3 steps, or the 3 features that matter (not 9).
5. **Remove doubt:** pricing, FAQ, security, guarantees.
6. **Ask:** one clear CTA, repeated with new context, never new wording for the same action.

## Hero concepts that beat "headline + gradient + mockup"

Oversized type crop, product in motion, live interactive demo, a single bold photograph with type over a scrim, kinetic number, split statement/visual, editorial cover layout, 3D object tied to the product's mechanic (DI `di_3d_scene`), shader field in brand colours (DI `hero_visual: shader`). Choose from the brand's truth, not from trend.

## Section craft

- Vary macrostructure per section (see di-layout-responsive). One full-bleed moment.
- Feature sections: show the feature (UI crop, animation) beside the claim. Icons alone don't sell.
- Social proof: real names, roles, numbers. Logo walls in monochrome at one optical size.
- Pricing: 2-3 tiers, highlight one, annual toggle with saving, feature differences only (not 40 checkmarks).
- Footer: useful, not a sitemap dump.

## Conversion basics

Primary CTA visible above the fold on mobile, verb + outcome labels ("Start free trial", not "Submit"), friction notes under CTAs ("No card needed"), sticky header CTA on long pages, fast pages (LCP < 2.5 s).

## Motion (see di-motion-design)

One signature moment (hero reveal, scroll-linked product story or a magnetic CTA). Reveal on scroll with short distance (8-24 px) and stagger. Respect `prefers-reduced-motion`. Animate transform and opacity only.

## Imagery

One photographic or illustration style. Consistent light, crop and colour grade. No mismatched stock. If no assets, use typography, product UI, data or generative art in brand colours instead of fake photos.

## Ship checklist

Semantic HTML (one h1, landmarks), meta title and description, Open Graph image, favicon set, alt text, 404 page, form states, analytics hooks, Lighthouse 90+ performance and 100 accessibility, no layout shift, works at 320 px.
