# Sprout

An iPhone-friendly tracker for income, expenses and investments. A little 3D sprout grows into a full tree as your savings grow.

**Open it:** https://yourcompetition.github.io/sprout/

On iPhone, open the link in Safari, tap **Share**, then **Add to Home Screen**. It opens full screen like an app and works offline.

## What it does

- **The sprout:** seven 3D stages, from seed to a full tree with gold coins. Its size is your balance plus everything you've invested, compared with your goal. Its mood is your last 30 days: green and smiling when more came in than you spent, yellow and dropping leaves when it didn't. Drag sideways to turn it.
- **Investments:** spending that pays you back later, such as a SIP, gold, a course or work gear. It leaves your balance but still counts toward the tree, and never makes it droop. The Invest tab shows the total you put in, not today's market value.
- **Income and expenses:** amount, category, date and an optional note. Tap any entry to edit or delete it, with undo.
- **Categories:** add, rename, recolor and delete your own for income, expenses and investments, with an optional monthly limit on expense ones. Entries in a deleted category move to Other.
- **Repeats:** mark an entry Monthly (rent, salary, a SIP) and it adds itself.
- **Graphs:** balance plus investments over time, a month-by-month comparison, and a category breakdown, by month or year.
- **Extras:** search, hide amounts, nine currencies, light and dark mode, backup and restore, CSV export.

## Stages

| Stage | Share of your goal saved or invested |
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

No build step. `index.html` is the app, `tree.js` draws the 3D tree, `sw.js` keeps everything working offline, and `icon.svg` is the source for the PNG icons. If 3D isn't available, a flat drawing takes its place. When you change the app, raise the version in `sw.js`.

The 3D tree uses [three.js](https://threejs.org) r170 (`three.r170.min.js`), under the MIT license in `three.LICENSE.txt`.
