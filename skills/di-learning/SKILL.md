---
name: di-learning
description: How DESIGN INTELLIGENCE learns from every user - rating results, tagging what worked or failed, sharing anonymous feedback, and applying the community's learned lessons - so its skill choice, directions, fonts and rules improve over time. Use after delivering any design (ask for a rating), when the user gives feedback on a result, or when the user asks how DI improves itself.
license: Proprietary (owner's private repository)
compatibility: DI tools optional. With DI: di_record_feedback. Lessons apply automatically through di_skill_plan.
---

# DI learning

DI improves in two loops. Both start with one honest rating.

## Personal loop (instant, private)

After delivering, ask: *"How did this land, 1-5? Anything that felt off?"* Then record it with `di_record_feedback` (task_id, rating, tags, note). DI shifts its direction, font and colour preferences toward what this user loves. Nothing leaves their machine.

Map what they say to tags: "looks like every other site" → `too-generic`; "fonts are boring" → `weak-type`; "too busy" → `cramped`; "breaks on my phone" → `broken-mobile`; "love the type" → `great-type`. Tags are listed in the tool schema.

## Collective loop (weekly, anonymous, opt-in)

`di_record_feedback` returns `share_url`: a prefilled GitHub issue carrying only anonymous data (job type, direction, font pairing, hue, skill names, QA score, tags, a redacted note). Offer it in one line; the user decides and submits it themselves. Never submit it for them.

Every week the `DI evolve` workflow:
1. harvests shared ratings (one per issue, capped per person, schema-validated);
2. retrains `data/public/learned.json` with Bayesian shrinkage, so a skill needs real evidence to move and can only shift 0.75x-1.3x;
3. turns recurring complaints into rules in [LESSONS.md](LESSONS.md);
4. runs the full test suite and opens a pull request for the owner to approve.

After the merge, every install that updates gets: better skill ranking in `di_skill_plan`, community priors under each user's own taste in concept selection, and the lessons injected into every skill plan's guidance.

## Rules

- A rating is about the work, never the person. Don't push for a high score.
- Never include brief text, names, client details, file paths or keys in shared feedback.
- The user's explicit request still outranks every lesson.
