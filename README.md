# Sprout

An iPhone-friendly income and expense tracker. A little sprout grows into a full tree as your savings grow.

**Open it:** https://yourcompetition.github.io/sprout/

On iPhone, open the link in Safari, tap **Share**, then **Add to Home Screen**. It opens full screen like an app and works offline.

## What it does

- **The sprout:** seven stages, from seed to a full tree with gold coins. Its size is your total balance compared with your goal. Its mood is your last 30 days: green and smiling when more came in than went out, yellow and dropping leaves when it didn't.
- **Income and expenses:** amount, category, date and an optional note. Tap any entry to edit or delete it, with undo.
- **Categories:** add, rename, recolor and delete your own for both income and expenses, with an optional monthly limit on expense ones. Entries in a deleted category move to Other.
- **Repeats:** mark an entry Monthly (rent, salary, subscriptions) and it adds itself.
- **Graphs:** balance over time, income against expenses, and a category breakdown, by month or year.
- **Extras:** search, hide amounts, nine currencies, light and dark mode, backup and restore, CSV export.

## Stages

| Stage | Share of your goal saved |
|---|---|
| Seed | Nothing yet |
| Sprout | Anything above zero |
| Seedling | 10% |
| Sapling | 25% |
| Young tree | 50% |
| Big tree | 75% |
| Full tree | 100% |

## Your data

Entries stay in this browser's storage on your device. Nothing is uploaded, and there is no account. Deleting the app from the Home Screen deletes its data, so use **Settings → Save a backup** now and then.

## Files

One page, no build step: `index.html` is the whole app, `sw.js` keeps it working offline, and `icon.svg` is the source for the PNG icons. When you change the app, raise the version in `sw.js`.
