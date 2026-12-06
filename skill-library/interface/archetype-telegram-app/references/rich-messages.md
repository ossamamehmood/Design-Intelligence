# Rich Messages — Bot API 10.3

Rich messages replace "one long HTML string" with typed blocks. Use them when
content has structure: receipts, comparisons, articles, changelogs, galleries.
Short conversational replies stay plain text.

## When to reach for it

| Content | Plain text is fine | Use rich messages |
|---|---|---|
| One sentence answer | yes | no |
| Receipt with line items | no | table + footer |
| Comparison of three plans | no | table |
| Release notes | no | headings + list + details |
| Photo set | no | collage or slideshow |
| Long explanation | no | heading, paragraphs, details |

## Block catalog

| Block | Use for | Watch out |
|---|---|---|
| `paragraph` | Body copy | Keep under four lines on mobile |
| `section_heading` | Scan anchors | Never more than two levels deep |
| `list` | Steps, options | Number only for sequences |
| `table` | Prices, comparisons | Always include a header row |
| `details` | Optional depth | Label it with the question it answers |
| `block_quotation` | Quotes | Attribute it in the footer |
| `pull_quotation` | One line you want remembered | One per message |
| `divider` | Section break | More than two means the message should split |
| `preformatted` | Code, IDs, logs | Never for prose |
| `mathematical_expression` | Formulas | Provide the plain-language result too |
| `collage` | Two to four images | Equal aspect ratios |
| `slideshow` | Five or more images | Caption each slide |
| `map` | Location | Always add a text address |
| `thinking` | Model reasoning, status | Never the only content |
| `buttons` | Actions inside a rich message | Mirror the inline keyboard rules |
| `footer` | Metadata, legal, timestamps | One line |
| `document` | File attachment | Name the file in the label |

## Shape

Two ways to build `InputRichMessage`:

- `markdown` or `html` plus optional `media` — fastest migration from existing
  copy. Use it when the content is mostly prose.
- `blocks` — typed blocks. Use it when the structure matters, because it survives
  client-side rendering differences.

Keep the two in sync: if the block version and the HTML fallback say different
things, the fallback becomes a lie for older clients.

## Streaming

`sendRichMessageDraft` renders a partial rich message and replaces it as more
content arrives. That is how a long answer appears to type itself.

```js
const draft = await sendRichMessageDraft(chatId, partial);
for (const chunk of chunks) {
  buffer += chunk;
  if (Date.now() - last < 400) continue;   // throttle, never per token
  last = Date.now();
  await sendRichMessageDraft(chatId, render(buffer));
}
await sendRichMessage(chatId, render(buffer));  // final, durable message
```

- Throttle to 250-500 ms. One update per token hits rate limits and looks jittery.
- Always finish with a durable message. A draft that is never promoted disappears.
- If the request fails mid-stream, keep the last good draft and show the error in
  the final message rather than sending a second reply.

## Fallback

Clients older than 10.3 do not render rich messages. Ship a branch:

```js
if (isVersionAtLeast("10.3")) {
  await sendRichMessage(chatId, rich);
} else {
  await sendMessage(chatId, toHtml(rich), { parse_mode: "HTML" });
}
```

The fallback is not optional. A missing branch is a blank chat and the auditor
reports it as `TG-17`.

## Ephemeral replies

Ephemeral messages are visible to one user and can replace the message a button
belongs to. Use them for:

- confirmations ("Saved") that should not accumulate in history;
- permission-sensitive answers inside a group;
- replacing a stale inline keyboard after an action.

They are not a substitute for editing shared state: everyone else still needs to
see the durable change.

## Content rules

- A table without headers is a wall. Headers are the structure.
- `details` describes what is inside, not "More".
- Numbers are formatted for the audience, with the unit in the header, not in
  every cell.
- Every image block carries alt text; a collage without captions is decoration.
- Do not end a rich message with a button that duplicates the inline keyboard.
  One action surface per message.

## Checklist

- [ ] Structure exists; the content is not prose pretending to be a table.
- [ ] Streaming is throttled and promoted to a durable message.
- [ ] A fallback path exists for pre-10.3 clients.
- [ ] Tables have headers; images have alt text.
- [ ] Buttons inside the message follow the keyboard budget.
