# StockRoom - Week 2: BullMQ load job

Loads the client stock file in the background, with a row-by-row report. Loading twice gives the same result.

## Run
1. `docker compose up -d`        (starts Redis; or install Redis locally)
2. `npm install`
3. `npm run inspect -- path/to/ZD_STOCK_EXPORT_19NOV.xlsx`   (column names + first 5 rows)
4. Terminal A: `npm run worker`
5. Terminal B: `npm run load -- path/to/ZD_STOCK_EXPORT_19NOV.xlsx`
6. Run step 5 again, then `npm run report` - same counts, same data fingerprint.

Report CSV is written to `reports/`. If column names are not recognised, add them to ALIASES in `src/parse.ts`.

## Row rules
- loaded: row was clean
- corrected: loaded after a fix (spaces, upper-case code, text to number, unit names)
- skipped: missing code, bad/negative quantity, duplicate code in the file
