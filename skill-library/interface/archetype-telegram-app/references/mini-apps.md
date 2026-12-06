# Mini Apps — the Telegram contract

A Mini App is a web page opened inside Telegram. The browser is fine; the
contract is not optional. Four things separate a Mini App that ships from a web
page in a frame: verified identity, theme tokens, safe areas, and button
ownership.

## Boot order

```js
const tg = window.Telegram.WebApp;
tg.ready();      // tells Telegram the page is interactive
tg.expand();     // uses the full viewport height
applyTheme(tg.themeParams);
tg.onEvent("themeChanged", () => applyTheme(tg.themeParams));
tg.BackButton.show();
tg.BackButton.onClick(() => history.back());
```

`ready()` missing means the loading skeleton stays on screen. `expand()` missing
means the app renders in a half-height sheet. The auditor reports both as `TG-09`.

## Verify initData on the server

`initData` is a URL-encoded query string signed by Telegram. The client copy is
untrusted until the signature checks out.

1. Parse the string, remove `hash`.
2. Sort the remaining fields, join as `key=value` with newlines: `data_check_string`.
3. `secret_key = HMAC_SHA256(key: "WebAppData", message: bot_token)`.
4. `computed = HMAC_SHA256(key: secret_key, message: data_check_string)`.
5. Compare `computed` to `hash` in constant time, then check `auth_date` age.

```js
import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyInitData(initData, botToken, maxAgeSeconds = 86400) {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");

  const checkString = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");

  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const computed = createHmac("sha256", secret).update(checkString).digest();
  const received = Buffer.from(hash, "hex");

  if (computed.length !== received.length) return null;
  if (!timingSafeEqual(computed, received)) return null;

  const authDate = Number(params.get("auth_date")) * 1000;
  if (Date.now() - authDate > maxAgeSeconds * 1000) return null;

  return Object.fromEntries(params);
}
```

Never send `initData` to a third party for "validation". Never trust `user.id`
from the client without the signature. The auditor catches the missing check as
`TG-12`.

## Theme

Read theme params into CSS variables at boot. Hardcoded colors break dark mode,
which is the default for a large share of users.

```css
:root {
  --bg: var(--tg-theme-bg-color, #ffffff);
  --text: var(--tg-theme-text-color, #111113);
  --hint: var(--tg-theme-hint-color, #707579);
  --button: var(--tg-theme-button-color, #2481cc);
  --button-text: var(--tg-theme-button-text-color, #ffffff);
  --section: var(--tg-theme-section-bg-color, #ffffff);
  --destructive: var(--tg-theme-destructive-text-color, #e53935);
}
body { background: var(--bg); color: var(--text); }
```

Header, background, and bottom bar colors are set through
`setHeaderColor`, `setBackgroundColor`, and `setBottomBarColor`; pick from
`themeParams` rather than inventing accents.

## Safe area and viewport

Fullscreen and devices with notches mean the edges are not yours.

```css
.app { padding-bottom: calc(16px + env(safe-area-inset-bottom)); }
```

- `safeAreaInset` and `contentSafeAreaInset` report the device and Telegram chrome
  insets; listen to `safeAreaChanged` and `contentSafeAreaChanged`.
- `viewportHeight` changes with the keyboard. Anchor the primary action to
  `MainButton`, not to a `position: fixed` footer at the bottom of the page.
- `disableVerticalSwipes()` when a horizontal gesture inside the app would
  otherwise close it.

## Buttons

| Control | Owns | Rules |
|---|---|---|
| MainButton | Primary action of the screen | One label, 30 chars max, disabled while submitting |
| SecondaryButton | Secondary action | Visible only when the primary is not enough |
| BackButton | Navigation | Mirror `history`, hide on the root screen |
| SettingsButton | App settings | Only when a settings screen exists |

```js
tg.MainButton.setText("Pay 120 Stars");
tg.MainButton.show();
tg.MainButton.onClick(submit);

async function submit() {
  if (busy) return;
  busy = true;
  tg.MainButton.disable();
  tg.MainButton.showProgress();
  try {
    await pay();
  } finally {
    tg.MainButton.hideProgress();
    tg.MainButton.enable();
    busy = false;
  }
}
```

Double-submit on a payment button is a real charge, not a UI glitch. The auditor
reports an unguarded MainButton as `TG-13`.

## Feedback

`HapticFeedback.impactOccurred("light")` on selection,
`notificationOccurred("success" | "error" | "warning")` on outcome,
`selectionChanged()` on toggles. No haptics on scrolling or page load.

## Deep links and launch data

- `tg.initDataUnsafe.start_param` carries `?startapp=` values.
- Validate the parameter on the server alongside `initData`; do not trust it as
  an identifier.
- `openTelegramLink` for `t.me` links, `openLink` for the outside web.

## Lifecycle

| Event | Use |
|---|---|
| `activated` / `deactivated` | Pause timers and polling |
| `themeChanged` | Re-apply tokens |
| `viewportChanged` | Re-anchor sticky controls |
| `invoiceClosed` | Reconcile a payment that ended outside your screen |
| `closingConfirmation` | Protect unsaved input only |

## Checklist

- [ ] HTTPS, and the URL is registered for the bot.
- [ ] `ready()`, `expand()`, theme applied, `themeChanged` handled.
- [ ] `initData` verified server-side with constant-time compare and `auth_date`.
- [ ] CSS uses theme variables and `env(safe-area-inset-*)`.
- [ ] MainButton guards double submit and shows progress.
- [ ] BackButton mirrors history; closing confirmation only for unsaved work.
- [ ] Haptics for selection and outcome, nowhere else.
