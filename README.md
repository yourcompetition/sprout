# Sprout

An iPhone-friendly tracker for income, expenses and investments, with spending limits that drain like a battery.

**Open it:** https://yourcompetition.github.io/sprout/

On iPhone, open the link in Safari, tap **Share**, then **Add to Home Screen**. It opens full screen like an app and works offline.

## What it does

- **Balance:** the first thing on Home. Tap it to see what it is made of or to change the starting balance.
- **Limits:** a monthly limit on any expense category, or on all spending. The bar starts full on the 1st and empties as you spend, with what is left and how much that is per day. It turns red with a quarter left and hatched once you go over.
- **Investments:** spending that pays you back later, such as a SIP, gold, a course or work gear. The Invest tab shows the total you put in, not today's market value.
- **Income and expenses:** amount, category, date and an optional note. Tap any entry to edit or delete it, with undo.
- **Categories:** add, rename, recolor and delete your own for income, expenses and investments. Entries in a deleted category move to Other.
- **Repeats:** mark an entry Monthly (rent, salary, a SIP) and it adds itself.
- **Graphs:** balance plus investments over time, a month-by-month comparison, and a category breakdown, by month or year.
- **Extras:** search, hide amounts, nine currencies, light and dark mode, backup and restore, CSV export.

## Your data

Entries stay in this browser's storage on your device. Nothing is uploaded, and there is no account. Deleting the app from the Home Screen deletes its data, so use **Settings → Save a backup** now and then.

## Files

No build step. `index.html` is the app, `sw.js` keeps it working offline, and `icon.svg` is the source for the PNG icons. When you change the app, raise the version in `sw.js`.

`title-font.py` draws the block title font and writes it into `index.html` (needs fontTools). Everything else uses the phone's own font, SF Pro on iPhone.
