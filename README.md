# Garden

A garden planner for a low-desert yard (Gilbert, AZ) where vegetables, landscape plants and house plants live side by side. It runs in any browser and installs on a phone's home screen, and works offline.

## What it does

- **This week:** planting windows open now and in the next 3 weeks, from the University of Arizona [Vegetable Planting Calendar for Maricopa County](https://extension.arizona.edu/pubs/vegetable-planting-calendar-maricopa-county), including when to start seeds indoors.
- **Weather alerts:** frost (36°F, 32°F, 28°F), heat (100°F, 110°F) and wind (30 mph) from the [Open-Meteo](https://open-meteo.com/) forecast, naming the outdoor plants at risk.
- **Yard:** beds, landscape areas, containers and indoor rooms. Any spot can hold any plant.
- **Rotation and companions:** warns when a crop family repeats in a spot within 3 years, and flags good and poor neighbors.
- **Seed math:** seeds to start for a target number of transplants, and how many plants fit in a bed.
- **Care:** watering, feeding, pruning and repotting reminders (none for drip-irrigated spots), including the Arizona citrus feeding dates.
- **Journal:** harvests with amounts, notes and photos.
- **Bed preparation** checklists for spring, fall and summer solarizing.
- **Export:** CSV of plantings and journal, plus a JSON backup and restore.

Data lives in the browser (IndexedDB). Every record carries a household and author so cloud sync and family sharing can be added without a migration.

## Develop

```sh
npm install
npm run dev      # local dev server
npm test         # planning logic tests
npm run build    # type check and production build into dist/
```

The build uses relative paths, so `dist/` can be served from any static host.

## Layout

- `src/domain/` planning logic with no UI: plant library, season engine, seed math, rotation, companions, alerts, care, prep checklists.
- `src/pages/` screens: Today, Yard, Spot, Planting, Plants, Journal, Settings.
- `src/db.ts` local database (Dexie).
