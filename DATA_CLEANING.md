# Data cleaning and wrangling

How five raw spreadsheet tables became `src/data/countries.csv` and
`src/data/states.csv`. Everything described here is implemented in
`tools/build_data.py` and runs as a single one-time build step. The application
itself does no cleaning; it reads the two finished comma-separated values files.

---

## 1. Sources

Country side, from Worldometer:

- Area: https://www.worldometers.info/geography/largest-countries-in-the-world/
- Population: https://www.worldometers.info/world-population/population-by-country/
- Gross domestic product (initial version, later replaced):
  https://www.worldometers.info/gdp/gdp-by-country/

Country gross domestic product, final version, from Wikipedia:

- List of countries by GDP (nominal), which carries three side-by-side source
  columns: International Monetary Fund 2026, World Bank 2025, and United
  Nations 2024.

State side, from Wikipedia:

- List of U.S. states and territories by GDP, sourced from the Bureau of
  Economic Analysis
- List of U.S. states and territories by area, sourced from the Census Bureau

All five tables were pasted into one workbook, `countries_list.xlsx`, on the
sheets `countries_area`, `countries_gdp`, `countries_population`,
`states_gdp_population`, and `states_area`.

---

## 2. Target schema

`src/data/countries.csv`

    name,area_km2,population,gdp_musd

`src/data/states.csv`

    name,fips,postal,area_km2,population,gdp_musd

Units are fixed across both files: square kilometres for area, people for
population, and millions of United States dollars for gross domestic product.
Comparing a state to a country is only meaningful if both sides are on the same
scale, so unit normalisation happens at build time rather than at display time.

---

## 3. Raw shape of each sheet

| Sheet | Rows | Notes |
| --- | --- | --- |
| countries_area | 234 | Countries and dependencies together |
| countries_gdp | 221 | Three source columns, different coverage each |
| countries_population | 234 | Same list as the area sheet |
| states_gdp_population | 52 | United States row plus 50 states plus District of Columbia |
| states_area | 61 | States, territories, and aggregate rows |

---

## 4. Problems found, and what was done about each

### 4.1 Leading non-breaking space on every country name

Wikipedia renders a flag icon before each country name. Pasting that produces a
leading U+00A0 non-breaking space, so `United States` was actually
`\xa0United States`. This is invisible in a spreadsheet and matched nothing on
join. Every country name is passed through a cleaner that replaces U+00A0 with
an ordinary space before trimming.

### 4.2 Footnote markers embedded in names

Fourteen names in the gross domestic product sheet carry Wikipedia footnote
markers: `Taiwan[n 3]`, `Hong Kong[n 4]`, `Ukraine[n 5]`, `Tanzania[n 6]`,
`Macau[n 7]`, `Cyprus[n 8]`, `Georgia[n 9]`, `Moldova[n 10]`,
`Palestine[n 11][n 12]`, and others. A regular expression strips any bracketed
run from the name.

### 4.3 Three different naming conventions

Each of the three country sheets uses a different spelling convention. The area
sheet follows United Nations style, the population sheet uses abbreviated forms,
and the gross domestic product sheet uses common English names.

| Area sheet | Population sheet | GDP sheet | Canonical |
| --- | --- | --- | --- |
| Brunei Darussalam | Brunei | Brunei | Brunei |
| Cabo Verde | Cabo Verde | Cape Verde | Cabo Verde |
| Czechia | Czech Republic (Czechia) | Czech Republic | Czechia |
| Cote d'Ivoire | Cote d'Ivoire | Ivory Coast | Cote d'Ivoire |
| Micronesia | Micronesia | Federated States of Micronesia | Micronesia |
| Republic of North Macedonia | North Macedonia | North Macedonia | North Macedonia |
| Sao Tome and Principe | Sao Tome & Principe | Sao Tome and Principe | Sao Tome and Principe |
| China, Macao SAR | Macao | Macau | Macao |
| China, Hong Kong SAR | Hong Kong | Hong Kong | Hong Kong |
| State of Palestine | State of Palestine | Palestine | State of Palestine |
| Saint Vincent and the Grenadines | St. Vincent & Grenadines | Saint Vincent and the Grenadines | Saint Vincent and the Grenadines |
| Saint Kitts and Nevis | Saint Kitts & Nevis | Saint Kitts and Nevis | Saint Kitts and Nevis |
| Saint Pierre and Miquelon | Saint Pierre & Miquelon | Saint Pierre and Miquelon | Saint Pierre and Miquelon |
| Turks and Caicos Islands | Turks and Caicos | Turks and Caicos Islands | Turks and Caicos Islands |
| Faeroe Islands | Faeroe Islands | Faroe Islands | Faeroe Islands |
| United States Virgin Islands | U.S. Virgin Islands | U.S. Virgin Islands | United States Virgin Islands |
| Wallis and Futuna Islands | Wallis & Futuna | Wallis and Futuna Islands | Wallis and Futuna Islands |
| Saint Barthelemy | Saint Barthelemy | Saint Barthelemy | Saint Barthelemy |

The mapping lives in `COUNTRY_ALIASES` in the build script. Both non-canonical
spellings map onto the same canonical name, so all three sheets join on one key.

### 4.4 Gross domestic product values stored as text

Where the World Bank has no 2025 figure, the cell holds text rather than a
number, in the form `1,096 (2022)`. Missing values appear as an em dash
placeholder. A parser strips thousands separators, discards the trailing year in
parentheses, and returns not-a-number for anything that does not match. Rows are
kept rather than dropped, so a country with a 2022 figure still competes.

### 4.5 Flattened multi-row header on the state gross domestic product table

The Wikipedia table uses a merged two-row header. Pasting collapses it and one
column loses its label entirely. The unlabelled column is the year-over-year
change in millions of dollars, confirmed arithmetically: for California,
4,250,841 minus 4,048,108 equals 202,733, which is the value in that column.
Only three columns are actually used, so the rest are ignored.

### 4.6 Trailing space in a header

The state population column is named `Population ` with a trailing space. All
sheet headers are trimmed on read so this does not require a special case.

### 4.7 Aggregate and territory rows in the state area table

The area table contains rows that are not states: Puerto Rico, Guam, American
Samoa, the Northern Mariana Islands, the United States Virgin Islands, the
Minor Outlying Islands, and three aggregate rows labelled Contiguous United
States, 50 States, and 50 States and District of Columbia. Rather than
enumerate what to remove, the state builder keeps only names present in the
`STATE_CODES` mapping, which contains exactly the 50 states plus the District of
Columbia. Anything else falls away.

### 4.8 Gross domestic product in whole dollars, first version only

The original Worldometer gross domestic product sheet held whole United States
dollars, so the build divided by one million. The replacement Wikipedia sheet is
already in millions, matching the state table, so no conversion is applied now.

### 4.9 Holy See listed at zero square kilometres

The area sheet gives the Holy See an area of 0, a rounding artefact rather than
a measurement. It was originally blanked so a false zero could not win a match.
It is now excluded from the pool entirely on sovereignty grounds, so the special
case was removed.

### 4.10 Entries present in only one sheet

The gross domestic product sheet introduces Kosovo, Channel Islands, and
Zanzibar, none of which appear in the area or population sheets. All three fall
outside the country pool anyway, and are named explicitly in the exclusion sets
so they do not survive as rows with two blank columns.

---

## 5. Joining

The three country sheets are combined with two successive outer joins on the
canonical name. An outer join is used deliberately: an inner join would silently
drop any name that failed to reconcile, which is precisely the failure mode
worth catching.

After filtering, a guard raises an error if any surviving row is missing area or
population. That condition is the signature of a name that failed to join across
sheets, or of a new entry that no exclusion set covers. The build fails loudly
rather than producing a quietly incomplete file.

---

## 6. Filtering the country pool

Three named sets in the build script reduce 234 raw entries to 192.

`US_AND_TERRITORIES` removes the United States itself plus Puerto Rico, Guam,
American Samoa, the Northern Mariana Islands, and the United States Virgin
Islands. A United States state should not be matched against another part of the
United States.

`DEPENDENCIES` removes 34 overseas territories, crown dependencies, and
constituent parts of another state: Anguilla, Aruba, Bermuda, British Virgin
Islands, Caribbean Netherlands, Cayman Islands, Channel Islands, Cook Islands,
Curacao, Faeroe Islands, Falkland Islands, French Guiana, French Polynesia,
Gibraltar, Greenland, Guadeloupe, Hong Kong, Isle of Man, Macao, Martinique,
Mayotte, Montserrat, New Caledonia, Niue, Reunion, Saint Barthelemy, Saint
Helena, Saint Martin, Saint Pierre and Miquelon, Sint Maarten, Tokelau, Turks
and Caicos Islands, Wallis and Futuna Islands, and Zanzibar.

`NOT_UN_MEMBERS` removes the Holy See, Kosovo, the State of Palestine, Taiwan,
and Western Sahara. United Nations membership is used as the dividing line
because it is a checkable criterion rather than a judgement about any of these
cases. Removing a name from this set puts that entry back.

The result was verified against the list of 193 United Nations member states:
the output is exactly those 193 minus the United States, with nothing missing
and nothing extra.

---

## 7. Assembling the state file

Federal Information Processing Standards codes and postal abbreviations are
attached from a mapping held in the build script rather than typed into the
spreadsheet. The codes are the join key to the map geometry in the us-atlas
TopoJSON file, which identifies each shape by code rather than by name.

Two properties of these codes matter. They are alphabetical but not contiguous,
so 03, 07, 14, 43, and 52 do not exist and cannot be generated by counting. And
the leading zero is significant, so California is 06 rather than 6. Codes are
written and stored as text throughout, and the loader in the application pads a
two-character code as a defensive measure in case a spreadsheet strips it later.

The District of Columbia is kept in the output file but excluded from the map,
since at 177 square kilometres it cannot practically be hovered at national
scale. It becomes live if `11` is removed from `EXCLUDED_FIPS` in
`src/components/UsMap.tsx`.

---

## 8. Source and vintage decisions

Area uses total area on both sides, including inland water. The state table
publishes total, land, and water columns separately; the total column is the one
selected, to match the Worldometer country figures.

Gross domestic product uses the World Bank 2025 column rather than International
Monetary Fund 2026 or United Nations 2024. The state figures are 2025, and the
World Bank puts the United States at 30,769,700 million against the Bureau of
Economic Analysis figure of 30,762,099 million. That is a difference of 0.02
percent, so the two sides sit on effectively the same scale. The International
Monetary Fund 2026 column would have introduced a 5 percent systematic offset,
which matters because matching is by absolute difference. The column is
selected by the `GDP_COLUMN` constant and can be changed in one place.

Population uses the Worldometer 2026 projection for countries against the 2025
figure for states, because the source workbook carries no 2025 country column.
This is the one remaining unaligned metric, at roughly a 2 percent offset. It is
disclosed in the footer of the application.

---

## 9. Validation performed

Run against the finished files:

- No duplicate country names, state names, or codes
- No blank, non-numeric, zero, or negative values, with one intentional
  exception noted below
- All 51 codes are two characters with the leading zero intact
- Every code resolves to a real shape in the map geometry
- All postal abbreviations are two uppercase letters
- Every state has a figure on all three metrics
- The country pool matches the United Nations member list exactly

---

## 10. Known limitations

Thirteen countries carry a World Bank gross domestic product figure from an
earlier year, because 2025 is not published for them: Eritrea (2011), South
Sudan (2015), Yemen (2018), Cuba (2020), Syria (2022), San Marino and Tuvalu
(2023), and the United Arab Emirates, Lebanon, Afghanistan, the Bahamas, Monaco,
and Liechtenstein (2024).

North Korea has no World Bank figure at all. Its gross domestic product cell is
blank, and the matching function skips countries with no figure for the metric
under comparison rather than treating a blank as zero. North Korea still
competes on area and population.

Country population is a 2026 projection against 2025 state figures, as described
above.

Area definitions are not perfectly comparable in principle. The Census Bureau
and Worldometer measure total area using different conventions for coastal and
territorial waters. The discrepancy is small relative to the gaps between
countries and does not visibly affect matches.

---

## 11. Reproducing the output

    python3 -m venv .venv
    source .venv/bin/activate
    pip install pandas openpyxl
    python tools/build_data.py path/to/countries_list.xlsx

The script overwrites both files in `src/data/` and prints a row count with
per-metric coverage. The virtual environment is only needed for this step; the
application has no Python dependency and no network dependency at runtime.
