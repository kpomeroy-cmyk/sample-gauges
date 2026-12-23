# Blood sample gauges

A public dashboard of classic car gauges for blood samples expected, samples received, samples completed per day and average processing time in days.

**It currently shows sample data.** To connect a real source, replace `read` in `scripts/source.mjs` and set `isSampleData` to `false`.

## Put it online

1. Push this folder to a public GitHub repository, on the `main` branch.
2. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. In **Actions**, run **Publish dashboard**. The run shows the public link.

It then republishes every hour. GitHub pauses this schedule after 60 days with no commits in a public repository; re-enable it under **Actions**.

## Settings

Edit `settings.json`:

- `timezone`: the lab's timezone (for example `America/Chicago`)
- `updateTimes`: when each reading is due
- `historyWeeks`: how many past weeks set the usual range
- `expectedSpread` and `warningSpread`: how far from the middle of past readings the green and amber bands reach

## Privacy

Anyone with the link can see everything in `site/`, including `data.json`. Publish totals only, never patient details. Store any keys for the real source as GitHub Actions secrets.

## Run it locally

`npm start`, then open http://localhost:4173. `npm test` runs the tests.
