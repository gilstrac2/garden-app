# Garden

A garden planner for a low-desert yard (Gilbert, AZ) where vegetables, landscape plants and house plants live side by side. It runs in any browser and installs on a phone's home screen, and works offline.

## What it does

- **This week:** planting windows open now and in the next 3 weeks, from the University of Arizona [Vegetable Planting Calendar for Maricopa County](https://extension.arizona.edu/pubs/vegetable-planting-calendar-maricopa-county), including when to start seeds indoors.
- **Weather alerts:** frost (36°F, 32°F, 28°F), heat (100°F, 110°F) and wind (30 mph) from the [Open-Meteo](https://open-meteo.com/) forecast, naming the outdoor plants at risk.
- **Yard:** beds, landscape areas, containers and indoor rooms. Any spot can hold any plant.
- **Rotation and companions:** warns when a crop family repeats in a spot within 3 years, and flags good and poor neighbors.
- **Seed math:** seeds to start for a target number of transplants, and how many plants fit in a bed.
- **Bed map:** one-foot squares for placing each planting, climbing supports on any side or inside the bed, and shade cast by taller plants by month and time of day.
- **Photo or sketch of a bed:** line up its four corners and it appears flattened under the bed map, so plants can be tapped into place. Plants are not recognized automatically.
- **Sun:** start and end of direct sun for each spot in the cool and hot seasons, checked against what each crop needs.
- **Watering times:** minutes and days between waterings for Garden Grid, drip tape or a measured flow.
- **Crop plan:** star favorites to see 12 months of planting and harvest dates, and an order of crops that keeps a bed full without repeating a family.
- **Seedling trays:** batches with hardening off and transplant dates, sprout counts, and a move-to-bed step.
- **Care:** watering, feeding, pruning and repotting reminders (none for drip-irrigated spots), including the Arizona citrus feeding dates.
- **Journal:** harvests with amounts, notes and photos.
- **Bed preparation** checklists for spring, fall and summer solarizing.
- **Export:** CSV of plantings and journal, plus a JSON backup and restore.

Data lives in the browser (IndexedDB). Every record carries a household and author so cloud sync and family sharing can be added without a migration.

## Where the watering numbers come from

Run time = daily water use × days between waterings × area ÷ flow, assuming 75% of the water reaches roots.

- Daily water use: reference evapotranspiration from the Open-Meteo forecast, or the [AZMET Phoenix Encanto monthly averages](https://cales.arizona.edu/AZMET/data/15mnor.pdf) when there is no forecast, times a crop factor that grows with plant age.
- Garden Grid flow: the maker's [output table](https://gardeninminutes.com/water-output-from-the-garden-grid) by size.
- Drip tape flow: emitters × flow per emitter. Defaults are Drip Depot 5/8 in tape with 6 in spacing at 0.79 GPH per emitter.

Plant heights, sun needs and picking seasons in `src/domain/traits.ts` are general guidance.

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

## Sync (Supabase)

Phone and computer stay in step through a [Supabase](https://supabase.com) project.

1. Create a Supabase project, open the SQL editor, and run `supabase/schema.sql` once.
2. Put the project URL and publishable key in `.env.local` (or the host's build settings):
   ```
   VITE_SUPABASE_URL=https://<project>.supabase.co
   VITE_SUPABASE_KEY=sb_publishable_...
   ```
3. In Supabase, under Authentication, set the Site URL to where the app is hosted, so confirmation emails link back to it.

Each change is queued locally (the `outbox` table) and pushed within a few seconds; the app pulls changes every minute, on focus and when back online. Row level security limits every row to members of its household. Photos go to a private `photos` storage bucket and download on other devices the first time they're shown.
