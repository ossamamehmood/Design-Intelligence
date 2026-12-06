---
name: di-ux-principles
description: UX and product design with DESIGN INTELLIGENCE - user goals, flows, information architecture, interaction states, forms, navigation, feedback, empty/loading/error states, onboarding, dashboards, mobile patterns and usability heuristics - so interfaces are easy, not just pretty. Use when designing app screens, user flows, dashboards, forms, onboarding or navigation, or when reviewing a product's usability.
license: MIT
compatibility: DI tools optional. With DI: di_design_project (dashboard, mobile-app), di_audit_design, di_critique_design.
---

# DI UX principles

Good UX is invisible: the user reaches their goal and never thinks about the interface.

## Start from the job

- Write the top 3 user jobs as "When ___, I want to ___, so I can ___".
- Map the happy path for each in the fewest steps. Then map what goes wrong.
- Information architecture: group by user mental model (card-sort thinking), not by org chart. Max 7 top-level nav items.

## Laws worth applying

- **Hick:** fewer, clearer choices. One primary action per screen.
- **Fitts:** important targets big and close; 44x44 px minimum touch targets.
- **Jakob:** use conventions users already know (logo top-left goes home, cart top-right).
- **Miller/chunking:** group long forms and lists.
- **Doherty:** respond within 400 ms; show progress for anything longer.
- **Peak-end:** design the best moment and the last moment (success screens matter).
- **Tesler:** absorb complexity in the system, not the user.

## Every component has every state

Default, hover, focus-visible, active, disabled, loading, empty, error, success, skeleton. Design the empty state as onboarding: say what goes here and give the one action to fill it.

## Forms

Single column, labels above fields, inline validation after blur, specific error text ("Use 8+ characters", not "Invalid"), keep user input on error, correct input types (`email`, `tel`, `inputmode="numeric"`), autofill attributes, group related fields, mark optional (not required) fields.

## Multi-step forms, onboarding and booking

- **Branch early.** Ask the use case or role first and skip steps that don't apply. People quit over fields that weren't for them.
- **Honest progress.** If the number of steps depends on answers, say so ("about 3 more steps") instead of a progress bar that jumps.
- **On submit with errors**, don't send. Move focus to the first error and scroll to it. Messages say how to fix it ("Phone number needs an area code").
- **Save and resume** only helps if people trust it: say where it's saved and how to come back.
- **Skipping setup** is allowed unless it truly can't be: say what they'll miss ("Without this, reports stay empty. Skip anyway?") and offer a way back in the product.
- **Spam:** a hidden honeypot field costs real users nothing. Avoid puzzles unless abuse is real.
- **After submit:** an inline success message for short forms, and a confirmation email for sign-ups, bookings and purchases.
- **Booking:** ask the one question that prepares the call. If someone doesn't show, follow up a limited number of times, then stop.

## Feedback and trust

Optimistic UI for reversible actions, undo instead of "Are you sure?", toasts for background results, confirmation only for destructive or costly actions, show system status always.

## Dashboards

Lead with the one number that answers "am I okay?", then trends, then detail. Comparison over raw values (vs last period, vs target). Charts: start bar axes at zero, label directly, max 5-7 series, colour for meaning only. Tables: tabular numerals, right-align numbers, sticky header, row actions on hover plus a visible menu.

## Mobile

Bottom navigation for 3-5 primary destinations, thumb zone for primary actions, sheets over modals, respect safe areas, support system dark mode and dynamic type.

## Heuristic review (Nielsen, fast pass)

Visibility of status, match with the real world, user control and undo, consistency, error prevention, recognition over recall, flexibility (shortcuts), minimalism, clear error recovery, help where needed. Report issues as: severity, where, why it hurts, the fix.

The multi-step form, onboarding and booking section pairs with `multi-step-form-design`, `onboarding-wizard-design` and `scheduler-and-booking-design` in the DI library.
