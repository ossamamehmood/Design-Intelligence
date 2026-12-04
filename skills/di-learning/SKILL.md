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

## Collective loop (automatic, anonymous)

DI Studio records what people keep (direction picks, exports, refines, ratings with tags, model outcomes) and stores the anonymous events on the `di-learning` branch. Every 2 hours the `DI evolve` workflow retrains the learned model, evolves new prompt strategies from the winners (guardrailed), verifies, and publishes to `di-learning`. DI Studio and every DI install read it automatically: better skill ranking, community priors under personal taste, more reliable models first, strategies chosen by Thompson sampling, and lessons injected into every skill plan.

From the CLI or MCP, `di_record_feedback` sends the rating automatically when `DI_LEARN_ENDPOINT` is set (a Studio's `/api/learn`); otherwise it returns `share_url`, a prefilled anonymous GitHub issue the user can submit. Offer it; never submit it for them.

## Rules

- A rating is about the work, never the person. Don't push for a high score.
- Never include brief text, names, client details, file paths or keys in shared feedback.
- The user's explicit request still outranks every lesson.
