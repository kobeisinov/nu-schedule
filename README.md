# nu/schedule

Schedule builder for Nazarbayev University courses. Static Vite + React app, no backend.

```sh
pnpm install
pnpm dev        # http://localhost:5173
pnpm check      # validate catalog files
pnpm build      # check + typecheck + build -> dist/
```

## Pages

| Path | Page |
|---|---|
| `/` | Welcome — pick term, school, level |
| `/schedule/<term>/<school>/<level>?s=…` | Schedule builder (lazy-loaded) |
| `/schedule` | Redirects to the last-used catalog |

`vercel.json` rewrites every path to `index.html` so deep links work.

## Adding a term or school

One file per term × school × level:

```
src/data/catalogs/<year>-<season>/<school>-<level>.json

src/data/catalogs/2027-spring/scai-g.json     →  /schedule/2027-spring/scai/g
src/data/catalogs/2027-spring/scai-phd.json   →  /schedule/2027-spring/scai/phd
src/data/catalogs/2027-fall/seds-ug.json      →  /schedule/2027-fall/seds/ug
```

Seasons, levels (`ug` / `g` / `phd`) and schools are registered in `src/data/meta.json`.
A new school needs one line there (code + full name); a new term or level of an existing
school needs nothing but the file. The path decides the URL and the storage key, so don't
rename published files.

```jsonc
{
  "start": "2027-08-16",
  "end": "2027-12-03",
  "updated": "2027-05-01",           // date printed on the registrar PDF
  "sections": [
    {
      "course": "CSCI 151", "section": "1L", "title": "Programming for Scientists and Engineers",
      "us": 4, "ects": 8,
      "days": "MWF",                 // in order from M T W R F S, or null for online/distant
      "time": "09:00-09:50",         // 24h, or null for online/distant
      "cap": 40, "faculty": "...", "room": "7.210"   // "online" if held online, null if none
      // "note": "..."                // optional, shown in the details popover
    }
  ]
}
```

One row per registrar line. When a section meets on different days in different rooms
(e.g. Tue in 7E.429, Thu online), the PDF lists it twice — copy both rows as-is; they are
merged into one section. Rows of the same section must not overlap in time.

Section kind is the letters after the number (`1L` → `L`, `1Lb` → `Lb`, `2R` → `R`, `1CLb` → `CLb`).
A course needs one section of every kind it has, so lecture + lab courses work automatically.

`pnpm build` runs `scripts/check-catalogs.mjs` first (unknown school/level, bad days/times,
duplicate sections, stray fields…), so a malformed file fails the deploy instead of shipping.
