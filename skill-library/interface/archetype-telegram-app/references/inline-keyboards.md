# Inline keyboards — layout, budget, and routing

The inline keyboard is the bot's entire navigation. Treat each `callback_data`
string as an API route: short, typed, and allocated before code exists.

## Reply keyboard or inline keyboard

| Need | Use | Why |
|---|---|---|
| Navigate screens | Inline | Lives with the message, no client input |
| Pick one of a fixed set | Inline | State travels in the message |
| Request phone or location | Reply | Needs client permissions |
| Collect free text | Neither | Ask a question, then wait |
| Persistent composer shortcuts | Reply | Always visible, one tap |

A reply keyboard used for navigation hides the composer and makes the bot feel
like a form. Keep it for data entry only.

## Callback budget

`callback_data` is 1-64 bytes, UTF-8. Emoji cost 4 bytes; accented Latin up to 2.
Budget the schema, not the label:

```text
ns:action:id[:page]        bytes
menu:help                  9
item:open:42               12
orders:page:3              13
pay:check:inv_9f3c2a       21
```

Rules:

- The namespace is one of the prefixes in `BOT.md`, nothing else.
- IDs are numbers or short opaque tokens. Never put a title, email, or free text
  here: it costs bytes, leaks into logs, and changes the button identity.
- The total stays under 48 bytes so a future field fits without a migration.

## Grid

Three columns maximum, three rows per screen, twelve buttons before pagination.

```text
[  Browse  ] [ My orders ] [  Help  ]
```

- Primary action sits alone on the last row, full attention.
- Paired choices share a row; unrelated choices never do.
- Destructive actions never sit next to the primary action.
- Disabled concepts use a 1-byte no-op callback (`-`) and a label that explains
  why ("Sold out"), not a missing button.

## Pagination

Never scroll a keyboard; page it. Keep the cursor inside the callback:

```text
[  Prev  ] [ 2 / 5 ] [  Next  ]     page:prev:2   page:noop   page:next:2
[  Home  ]
```

- The middle button is inert and shows position; it costs one row and removes
  "where am I" support tickets.
- Prev/Next must clamp. A dead-end page with both arrows disabled is a bug unless
  the item count is genuinely zero, which is the empty state instead.
- Sorting or filtering resets the cursor to page 0.

## Toggles and destructive actions

- Toggles state themselves in the label: `Notifications: on` / `Notifications: off`.
  Color is not available and icon-only labels are a guessing game.
- Destructive actions get two buttons with verbs: `Cancel booking` / `Keep it`.
  `OK` / `Cancel` is ambiguous under pressure.
- Confirmations are a screen, not a popup. `answerCallbackQuery` supports a short
  alert but cannot hold a decision.

## Answer every press

```js
bot.callbackQuery(/^menu:/, async (ctx) => {
  await ctx.answerCallbackQuery();      // first, before any network call
  await ctx.editMessageText(renderMenu(), { reply_markup: menuKeyboard() });
});
```

- Answer before awaiting your database. The client spinner stops at 15 seconds
  and the tap feels broken after about two.
- Use `answerCallbackQuery({ text, show_alert: true })` only for outcomes that
  must interrupt, such as a payment failure. Routine success stays silent.
- Answering twice is harmless; not answering is a defect the auditor reports as
  `TG-03`.

## Edit or send

| Situation | Action |
|---|---|
| Same screen, new data | `editMessageText` |
| Same text, different buttons | `editMessageReplyMarkup` |
| Media caption changed | `editMessageCaption` |
| New conversational turn | `sendMessage` |
| Content that must not persist | ephemeral message |

Delete-then-send resets the scroll position, spams history, and breaks the
"stale button" recovery model. The auditor reports it as `TG-19`.

## Routing

Namespaced prefix routing keeps the handler file readable as the bot grows.

```js
const routes = {
  menu: menuHandler,     // menu:help
  item: itemHandler,     // item:open:42
  orders: ordersHandler, // orders:page:3
  pay: payHandler,       // pay:check:inv_9f3c2a
};

bot.on("callback_query:data", async (ctx) => {
  const [ns, action, ...rest] = ctx.callbackQuery.data.split(":");
  const handler = routes[ns];
  if (!handler) return ctx.answerCallbackQuery({ text: "That button expired." });
  return handler(ctx, action, rest);
});
```

The same shape in aiogram: one `CallbackQuery` filter per namespace rather than
one giant `if` chain. An unknown namespace answers with the stale-button copy
from `BOT.md` instead of throwing.

## Keyboard audit checklist

- [ ] Every `callback_data` is typed, namespaced, and under 48 bytes.
- [ ] No button payload contains user text or a display label.
- [ ] Rows are three wide or fewer; screens are twelve buttons or fewer.
- [ ] Pagination clamps and resets on filter change.
- [ ] Every screen has Back and Home, and Close where the flow ends.
- [ ] Toggles show state in the label.
- [ ] Destructive actions confirm with explicit verbs.
- [ ] Every namespace has a handler and a stale-button fallback.
