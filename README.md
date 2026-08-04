# CompareCountriesWithStates

An interactive map that answers one question: for a given United States state,
which country in the world is closest to it in size, in population, or in
economic output?

Pick a metric from the dropdown, hover a state, and the single closest country
appears beside it. California is about the size of Iraq. Texas produces roughly
what Russia produces. Montana covers about as much ground as Japan.

Runs entirely offline. No backend, no application programming interface keys,
no network calls at runtime. The whole dataset ships as two comma-separated
values files inside the bundle.

## Quick start

Requires Node.js 18 or newer.

    git clone https://github.com/<your-username>/CompareCountriesWithStates.git
    cd CompareCountriesWithStates
    npm install
    npm run dev

Then open http://localhost:5173

`npm run build` produces a static `dist/` directory that can be served from
anything, including a plain file server or a static host.

## How it works

Three metrics are available: total area, population, and nominal gross domestic
product. For the selected metric, every one of the 192 sovereign countries in
the pool is scored by absolute difference against the hovered state, and the
smallest difference wins. Countries with no published figure for that metric are
skipped rather than counted as zero.

Absolute difference is deliberate. Percentage difference would spread the
results more evenly, but the point of the tool is to name the one country a
state is genuinely comparable to, and absolute difference is what that means in
plain language.

Interaction:

- Hover a state for a live preview.
- Click to pin it, so the panel stays put while the mouse moves away.
- Clicking the pinned state again, clicking empty space, or pressing Escape
  releases the pin.
- States are keyboard reachable. Tab to one, then Enter or Space to pin.

## Built with

Vite, React, TypeScript, d3-geo for the projection, topojson-client and us-atlas
for the map geometry, and Papa Parse for reading the data files. Python with
pandas is used only for the one-time data build and is not needed to run the
application.

## Data

Two files in `src/data/`, both generated rather than hand-edited.

`src/data/countries.csv`

    name,area_km2,population,gdp_musd

`src/data/states.csv`

    name,fips,postal,area_km2,population,gdp_musd

Sources:

- Country area and population: Worldometer
- Country gross domestic product: Wikipedia, List of countries by GDP
  (nominal), World Bank 2025 column
- State gross domestic product and population: Wikipedia, List of U.S. states
  and territories by GDP, sourced from the Bureau of Economic Analysis
- State area: Wikipedia, List of U.S. states and territories by area

The country pool is the 193 United Nations member states minus the United
States. Dependencies and overseas territories are excluded, so a state is never
matched against Greenland, Hong Kong, or Puerto Rico.

`DATA_CLEANING.md` documents every source, every transformation, and every
judgement call in full, including the ones that were later reversed. Read that
before changing anything about the data.

To regenerate the two files from the source workbook:

    python3 -m venv .venv
    source .venv/bin/activate
    pip install pandas openpyxl
    python tools/build_data.py path/to/countries_list.xlsx

## Customizing

`src/lib/match.ts` holds `distance()`, the single comparator the entire
application ranks on. Switching from absolute to percentage difference is a
one-line change there and takes effect everywhere.

`src/lib/metrics.ts` defines the dropdown, the units, and the display
formatting. Adding a fourth metric means one entry there and one column in each
data file. Nothing else needs to change.

`EXCLUDED_FIPS` at the top of `src/components/UsMap.tsx` controls which shapes
are drawn. It currently drops the District of Columbia and the five territories.
The District of Columbia is 177 square kilometres and effectively unhoverable at
national scale, but its data row is already present, so removing `11` from that
set is all it takes to bring it in.

The projection is `geoAlbersUsa`, which draws Alaska and Hawaii as insets at the
lower left and scales Alaska down so it does not dominate the map.

## Project structure

    src/
      components/
        UsMap.tsx            map rendering, hover and pin handling
        ComparisonPanel.tsx  the readout beside the map
      lib/
        data.ts              loads and parses the two data files
        match.ts             the comparator and the closest-country search
        metrics.ts           metric definitions, units, formatting
      data/
        countries.csv
        states.csv
      App.tsx                metric selection and pin state
      styles.css
    tools/
      build_data.py          one-time data build from the source workbook
    DATA_CLEANING.md

## Known limitations

Gross domestic product figures are aligned at 2025 on both sides. Population is
not: country figures are 2026 projections against 2025 state figures, roughly a
2 percent offset. Thirteen countries carry a gross domestic product figure from
an earlier year because 2025 is unpublished for them, and North Korea has none
at all. All of this is set out in `DATA_CLEANING.md` and summarised in the
footer of the application itself.

## License

MIT. See `LICENSE`. Copy it, modify it, ship it, sell it. Attribution is
appreciated but not required.

The underlying data is not mine and is not covered by that license. It comes
from Worldometer and Wikipedia, and Wikipedia content is licensed under
Creative Commons Attribution-ShareAlike. Check those terms before redistributing
the data files on their own.

Copyright (c) 2026 Sumit Pokhrel
