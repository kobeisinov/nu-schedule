# nu/schedule

Schedule builder for Nazarbayev University courses. Static Vite + React app, no backend.

```sh
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # -> dist/
```

## Adding a term or school

Drop a JSON file into `src/data/catalogs/`. It is picked up automatically; once there is
more than one catalog, a selector appears in the header and share links include `?t=<id>`.

```jsonc
{
  "id": "2027-fall-seds-bachelor",   // unique, used in URLs + localStorage
  "term": "Fall 2027",
  "school": "SEDS",
  "schoolName": "School of Engineering and Digital Sciences",
  "level": "Bachelor",
  "start": "2027-08-16",
  "end": "2027-12-03",
  "updated": "2027-05-01",           // date printed on the registrar PDF
  "sections": [
    {
      "course": "CSCI 151", "section": "1L", "title": "Programming for Scientists and Engineers",
      "us": 4, "ects": 8,
      "days": "MWF",                 // M T W R F S, or null for online/distant
      "time": "09:00-09:50",         // 24h, or null for online/distant
      "cap": 40, "faculty": "...", "room": "7.210"
    }
  ]
}
```

Section kind is the letters after the number (`1L` → `L`, `1Lb` → `Lb`, `2R` → `R`).
A course needs one section of every kind it has, so lecture + lab courses work automatically.
