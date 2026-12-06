# BOT.md — the bot direction document

`BOT.md` is to a bot what `DESIGN.md` is to a page: the decisions that stop the
next handler from inventing its own navigation. Write it before the first
`bot.command` line. Keep it under two pages; it is a contract, not a novel.

## Template

```markdown
# <Bot name> — BOT.md

## 1. Product
- One job: <the single outcome the bot delivers>
- Success metric: <what number proves it worked>
- Non-goal: <what this bot refuses to become>

## 2. Roles
| Role | Can | Cannot |
|---|---|---|
| Visitor | browse, start checkout | see other orders |
| Customer | pay, reschedule, cancel | refund |
| Admin | refund, broadcast, inspect | impersonate |

## 3. Command surface
| Command | Description (<120 chars) | Roles |
|---|---|---|
| /start | Open the main menu and the primary action | all |
| /help | Show navigation and support contact | all |

## 4. Screen inventory
| Screen | Job | Entry | Exit | States |
|---|---|---|---|---|
| Menu | Route to one of three actions | /start, Home | any action | loading, error |
| Item | Decide to buy | Menu | Buy, Back | loading, sold-out, error |
| Checkout | Pay | Item | Paid, Cancel | pending, paid, failed |

## 5. Keyboard map
| Screen | Row | Label | callback_data | Bytes |
|---|---|---|---|---|
| Menu | 1 | Browse | menu:browse | 11 |
| Menu | 2 | My orders | orders:list:0 | 13 |
| Menu | 2 | Help | menu:help | 9 |

## 6. Callback namespace
| Namespace | Actions | Payload |
|---|---|---|
| menu | open, help | none |
| item | open, page | numeric id |
| orders | list, open, cancel | order id + page |
| pay | start, check | invoice id |

## 7. State machine
idle -> menu -> item -> checkout -> (paid | failed) -> menu

## 8. Data model
- user(telegram_id pk, locale, created_at)
- order(id pk, user_id, state, amount_xtr, charge_id unique)

## 9. Failure modes
| Failure | Screen copy | Recovery |
|---|---|---|
| Item sold out | "Sold out. Browse what is available." | back to Menu |
| Payment failed | "Payment was not completed. Nothing was charged." | retry or cancel |
| Stale button | "That screen expired. Reopen from the menu." | Home |

## 10. Rich content
| Where | Blocks | Fallback |
|---|---|---|
| Receipt | section heading, table, footer | HTML sendMessage |

## 11. Mini App (if any)
- Launch: inline button with web_app url, HTTPS only
- Auth: initData HMAC verified server-side, auth_date < 24h
- Theme: CSS variables from themeParams
- Primary action: MainButton, disabled while submitting

## 12. Monetization
- Product, price in XTR, refund policy, where the charge id is stored

## 13. Evidence
- Keyboard matrix screenshots at 320/768/1440
- Callback table exported and byte-checked
- Audit output pasted
```

## Worked example — a studio booking bot

Product: book one of three recording rooms and pay a deposit in Stars.
Success metric: confirmed bookings per week without a manual message from staff.

Role split that matters: a customer can cancel 24 hours before, an admin can
cancel any time and refund. That single rule decides which screens need a
confirmation step and where the audit expects `refundStarPayment`.

Screen budget: five screens (Menu, Rooms, Room, Checkout, Booking). Each screen
gets three rows maximum, so the whole bot fits in a phone screen without
scrolling. Room selection paginates at six rooms; page index lives in
`rooms:page:<n>`.

Failure copy is written before the handlers:

| Failure | Copy | Next action |
|---|---|---|
| Room taken between browse and pay | "That slot was just taken. Pick another time." | back to Room |
| Payment abandoned | "Checkout closed. Your slot is held for 10 more minutes." | reopen Checkout |
| Stale menu button | "This menu is out of date. Reopening the current one." | edit to Menu |

## Checklist before coding

- [ ] One job, one success metric, one explicit non-goal.
- [ ] Roles have both a can and a cannot column.
- [ ] Command list has seven entries or fewer, each with a role.
- [ ] Every screen has entry, exit, and four states.
- [ ] Every button has a `callback_data` and a byte count under 64.
- [ ] The callback namespace table has no unallocated prefix.
- [ ] Failure copy exists for sold out, payment failure, and stale buttons.
- [ ] The data model names the unique key that makes each handler idempotent.
