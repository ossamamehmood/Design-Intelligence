# Bot anti-patterns

Ten failures that make a bot feel amateur, with the rule that catches each one.

## 1. The wall of commands

`/start` replies with eleven lines of bold headings and a list of slash commands.
Nobody reads it, and every later screen has to repeat the same wall.

**Instead:** one job, one sentence, three buttons. `/help` exists for the rest.
`BOT.md` command table caps the surface at seven.

## 2. Buttons that do nothing visible

The handler runs, the message does not change, and the spinner keeps turning
because nobody called `answerCallbackQuery`.

**Instead:** answer first, then edit. Every namespace answers unknown data with a
stale-screen message. Caught by `TG-03`.

## 3. Payload as label

`callback_data: "Order #1293 — Blue hoodie, size M"` — 34 bytes today, over the
limit the moment the product name grows, and it changes identity whenever the
label is edited.

**Instead:** `order:open:1293`. Labels live in the message, ids live in the
callback. Caught by `TG-01` and `TG-02`.

## 4. Delete and resend navigation

Every tap deletes the old message and sends a new one. History fills with ghosts,
the screen jumps to the bottom, and Back has nothing to go back to.

**Instead:** edit the message; send only for a genuinely new turn. Caught by
`TG-19`.

## 5. Five buttons per row

The keyboard wraps on narrow screens, labels truncate, and the primary action
disappears into a grid.

**Instead:** three per row, twelve per screen, paginate beyond that. Caught by
`TG-04` and `TG-05`.

## 6. Token in the client

The Mini App ships `TELEGRAM_BOT_TOKEN` in the bundle so the frontend can call the
API directly. Anyone can read it in devtools and take over the bot.

**Instead:** the browser never talks to the Bot API. Caught by `TG-07`.

## 7. Trusting initData

The Mini App posts `initDataUnsafe.user` to the server and the server creates an
account from it. A crafted request buys someone else's content.

**Instead:** verify the HMAC signature and `auth_date`. Caught by `TG-12`.

## 8. Hardcoded theme

White cards on a dark Telegram theme, or a black page on a light one, with an
accent that clashes in both.

**Instead:** `themeParams` into CSS variables, listen for `themeChanged`. Caught
by `TG-10`.

## 9. Silent double charge

`successful_payment` is handled by "send the product", and retries send it again.

**Instead:** unique charge id, insert once, deliver on the insert. Caught by
`TG-15`.

## 10. Streaming without throttle

A draft update per token floods the API, trips rate limits, and the message
flickers instead of typing.

**Instead:** 250-500 ms throttle and a durable final message. Caught by `TG-16`.

## Review pass

Run the auditor, then read the bot as a first-time user:

- Where do I land after `/start`, and what is the one thing I can do?
- Can I get back from every screen with one tap?
- What happens when I tap a button from an hour ago?
- What does the bot say when the item is gone, the payment fails, or the network
  drops?
- If I stay on one screen for five minutes, does it still make sense?
