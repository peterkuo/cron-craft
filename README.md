# Cron Craft

A calm, offline-first 5-field Cron expression builder, translator, and schedule tester for desktop and mobile browsers. Build expressions visually or type them directly, translate them into plain English or Traditional Chinese, catch common pitfalls (every-minute billing risks, POSIX day/weekday `OR` behavior, impossible dates, 6/7-field mismatches), and preview the next 10 run times across local, UTC, and common international timezones.

## Highlights

- **Bidirectional 5-field builder**: switch between *Every*, *Interval*, *Range*, *Specific* tap grids, and raw manual input with instant sync.
- **Anti-footgun warnings**: flags high-frequency schedules (`* * * * *` / ≥ 288 runs/day), combined day-of-month + weekday `OR` semantics, leap-day schedules, impossible dates (e.g. Feb 31), and 6/7-field pasted expressions.
- **DST-safe next 10 runs**: skips nonexistent spring-forward times, runs repeated fall-back minutes once, shows UTC equivalents alongside non-UTC timezones, and estimates daily/monthly/yearly cadence.
- **Shareable links & presets**: includes common templates (*Every 5m*, *Hourly*, *Daily 09:00*, *Weekdays 09:00*, *Mon 09:00*, *Monthly 1st*), copy expression, copy next 10 runs, and copy/share `?expr=...&tz=...` links.
- **100% local & offline**: zero external CDNs, zero uploads, single-file offline HTML download (`Ctrl+S` / `⌘S`).

## Languages (Beta)

`v001 · Beta` provides full **English (`en`)** and **Traditional Chinese (`zh-TW`)** UI translations. Other languages fall back to English for cron labels during Beta while Help, updates, offline instructions, and `tools/directory-names.json` cover all 18 languages.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/cron-craft/`. The request uses a fixed title and a random cache buster, excluding URL parameters (`?expr=`, `?tz=`, `?lang=`), fragments, user input, and actions. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy and only updates via **? → Check for updates and install**. Both modes work offline with their last complete cached copy. Use `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a fixed standalone HTML snapshot that never auto-updates.

For iPhone and iPad, use Safari's Share menu → **Add to Home Screen**. For Android phones and tablets, open Chrome's menu → **Install** or **Add to Home screen**.

## Version history

Open **?** and expand **Version history** while online to open or download older fixed releases with isolated preferences.

## Development

Use Node.js 22.15+ or 24+ and Git from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Public directory metadata lives in `tools/directory-names.json` (all 18 localized names populated).

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
