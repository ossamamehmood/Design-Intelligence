# Payments and Stars

Selling in a bot means three things must be true: the invoice describes the
product, the pre-checkout answer arrives in time, and the successful payment is
recorded exactly once.

## Payment flow

```text
user taps Buy
  -> sendInvoice (or createInvoiceLink for a web/group surface)
  -> user pays in the Telegram client
  -> pre_checkout_query arrives, bot answers within 10 seconds
  -> successful_payment arrives with charge ids
  -> bot records the charge id once, then delivers
```

Digital goods and services use `currency: "XTR"` (Stars) with an empty
`provider_token`. Physical goods and anything requiring a card processor use a
provider token instead; do not mix the two.

## Invoice

- `title` is the product name, under 32 characters.
- `description` states what the buyer receives and the refund rule.
- `payload` is your own short reference, under 128 bytes, stored before sending.
- `prices` sums to `total_amount`; a mismatch is rejected by Telegram.
- One invoice per intent. Reusing a payload for a different amount is a support
  incident waiting to happen.

## Pre-checkout

```js
bot.on("pre_checkout_query", async (ctx) => {
  const ok = await canFulfil(ctx.preCheckoutQuery.invoice_payload);
  await ctx.answerPreCheckoutQuery(ok, ok ? undefined : "This item just sold out.");
});
```

The 10-second window is real. Answer before doing anything slow: read the payload,
check stock and price, answer, and only then run side effects. A timeout cancels
the payment and the user sees a generic failure.

## Recording the payment

`successful_payment` carries `telegram_payment_charge_id`,
`provider_payment_charge_id`, `total_amount`, `currency`, and `invoice_payload`.
Store `telegram_payment_charge_id` under a unique constraint and treat a duplicate
delivery as the same payment.

```sql
create table payment (
  charge_id text primary key,
  user_id bigint not null,
  amount integer not null,
  payload text not null,
  created_at timestamptz not null default now()
);

insert into payment (charge_id, user_id, amount, payload)
values ($1, $2, $3, $4)
on conflict (charge_id) do nothing;
```

Deliver only when the insert affected a row. Re-sending the product on a retried
update is the most common double-delivery bug.

Verify before delivering: amount equals the stored price, currency matches, and
payload resolves to an intent you created.

## Refunds

`refundStarPayment` takes the user id and `telegram_payment_charge_id`. Record the
refund against the same charge row; never invent a balance. Refund policy belongs
in `BOT.md` and in the invoice description.

## Subscriptions

Stars subscriptions use `subscription_period` (seconds; 2592000 is 30 days).
Renewal arrives as another `successful_payment` with the same payload. Your
idempotency key must therefore include the charge id, not the payload.

## Failure table

| Failure | Symptom | Fix |
|---|---|---|
| Pre-checkout not answered | Payment cancelled, no reason shown | Answer within 10 s, always |
| Payload reused for a new price | Charged the old amount | New payload per intent |
| Charge id not unique | Product delivered twice | Unique index + insert-once check |
| Amount trusted from client | Underpayment | Compare against stored price |
| Refund without charge id | Refund silently fails | Store `telegram_payment_charge_id` |

## Checklist

- [ ] XTR for digital goods, explicit price, refund rule in the description.
- [ ] Payload stored before the invoice is sent.
- [ ] Pre-checkout answered in under 10 seconds on every path.
- [ ] `telegram_payment_charge_id` unique and used as the idempotency key.
- [ ] Amount and currency verified before delivery.
- [ ] Refund path recorded against the charge.
