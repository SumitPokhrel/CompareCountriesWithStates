"""
Build src/data/countries.csv and src/data/states.csv from countries_list.xlsx.

One-time build step. The app never runs this; it reads the committed CSVs.

    python3 -m venv .venv
    source .venv/bin/activate
    pip install pandas openpyxl
    python tools/build_data.py path/to/countries_list.xlsx
"""

import re
import sys
from pathlib import Path

import pandas as pd

# ---------------------------------------------------------------- countries

# The area sheet uses UN-style names; the GDP and population sheets use short
# names. Both sides are mapped onto one spelling so the three sheets join.
COUNTRY_ALIASES = {
    # area sheet spellings
    "Brunei Darussalam": "Brunei",
    "China, Hong Kong SAR": "Hong Kong",
    "China, Macao SAR": "Macao",
    "Republic of North Macedonia": "North Macedonia",
    "Saint Barth\u00e9lemy": "Saint Barthelemy",
    # population sheet spellings
    "Czech Republic (Czechia)": "Czechia",
    "Saint Kitts & Nevis": "Saint Kitts and Nevis",
    "Saint Pierre & Miquelon": "Saint Pierre and Miquelon",
    "Sao Tome & Principe": "Sao Tome and Principe",
    "St. Vincent & Grenadines": "Saint Vincent and the Grenadines",
    "Turks and Caicos": "Turks and Caicos Islands",
    "U.S. Virgin Islands": "United States Virgin Islands",
    "Wallis & Futuna": "Wallis and Futuna Islands",
    # GDP sheet spellings
    "Cape Verde": "Cabo Verde",
    "Czech Republic": "Czechia",
    "Faroe Islands": "Faeroe Islands",
    "Federated States of Micronesia": "Micronesia",
    "Ivory Coast": "C\u00f4te d'Ivoire",
    "Macau": "Macao",
    "Palestine": "State of Palestine",
    "S\u00e3o Tom\u00e9 and Pr\u00edncipe": "Sao Tome and Principe",
}

# The United States itself, plus anything that is part of it. A US state should
# not be matched against another piece of the United States.
US_AND_TERRITORIES = {
    "United States",
    "Puerto Rico",
    "Guam",
    "American Samoa",
    "Northern Mariana Islands",
    "United States Virgin Islands",
}

# Dependencies, overseas territories, and constituent parts of another state.
# None of these govern themselves in full, so none belong in a pool of countries.
DEPENDENCIES = {
    "Anguilla",
    "Aruba",
    "Bermuda",
    "British Virgin Islands",
    "Caribbean Netherlands",
    "Cayman Islands",
    "Cook Islands",
    "Cura\u00e7ao",
    "Faeroe Islands",
    "Falkland Islands",
    "French Guiana",
    "French Polynesia",
    "Gibraltar",
    "Greenland",
    "Guadeloupe",
    "Hong Kong",
    "Isle of Man",
    "Macao",
    "Martinique",
    "Mayotte",
    "Montserrat",
    "New Caledonia",
    "Niue",
    "R\u00e9union",
    "Saint Barthelemy",
    "Saint Helena",
    "Saint Martin",
    "Saint Pierre and Miquelon",
    "Sint Maarten",
    "Tokelau",
    "Turks and Caicos Islands",
    "Wallis and Futuna Islands",
    # present in the GDP sheet only
    "Channel Islands",
    "Zanzibar",
}

# Entries whose status is contested rather than settled. The line drawn here is
# UN membership: these four are not UN member states, so they are excluded.
# That is a criterion, not a verdict. Delete any line to put that entry back.
NOT_UN_MEMBERS = {
    "Holy See",
    "Kosovo",
    "State of Palestine",
    "Taiwan",
    "Western Sahara",
}

EXCLUDED_COUNTRIES = US_AND_TERRITORIES | DEPENDENCIES | NOT_UN_MEMBERS

# ------------------------------------------------------------------- states

# FIPS is the join key to the map geometry. Codes are alphabetical but not
# contiguous: 03, 07, 14, 43 and 52 do not exist.
STATE_CODES = {
    "Alabama": ("01", "AL"),
    "Alaska": ("02", "AK"),
    "Arizona": ("04", "AZ"),
    "Arkansas": ("05", "AR"),
    "California": ("06", "CA"),
    "Colorado": ("08", "CO"),
    "Connecticut": ("09", "CT"),
    "Delaware": ("10", "DE"),
    "District of Columbia": ("11", "DC"),
    "Florida": ("12", "FL"),
    "Georgia": ("13", "GA"),
    "Hawaii": ("15", "HI"),
    "Idaho": ("16", "ID"),
    "Illinois": ("17", "IL"),
    "Indiana": ("18", "IN"),
    "Iowa": ("19", "IA"),
    "Kansas": ("20", "KS"),
    "Kentucky": ("21", "KY"),
    "Louisiana": ("22", "LA"),
    "Maine": ("23", "ME"),
    "Maryland": ("24", "MD"),
    "Massachusetts": ("25", "MA"),
    "Michigan": ("26", "MI"),
    "Minnesota": ("27", "MN"),
    "Mississippi": ("28", "MS"),
    "Missouri": ("29", "MO"),
    "Montana": ("30", "MT"),
    "Nebraska": ("31", "NE"),
    "Nevada": ("32", "NV"),
    "New Hampshire": ("33", "NH"),
    "New Jersey": ("34", "NJ"),
    "New Mexico": ("35", "NM"),
    "New York": ("36", "NY"),
    "North Carolina": ("37", "NC"),
    "North Dakota": ("38", "ND"),
    "Ohio": ("39", "OH"),
    "Oklahoma": ("40", "OK"),
    "Oregon": ("41", "OR"),
    "Pennsylvania": ("42", "PA"),
    "Rhode Island": ("44", "RI"),
    "South Carolina": ("45", "SC"),
    "South Dakota": ("46", "SD"),
    "Tennessee": ("47", "TN"),
    "Texas": ("48", "TX"),
    "Utah": ("49", "UT"),
    "Vermont": ("50", "VT"),
    "Virginia": ("51", "VA"),
    "Washington": ("53", "WA"),
    "West Virginia": ("54", "WV"),
    "Wisconsin": ("55", "WI"),
    "Wyoming": ("56", "WY"),
}


def read_sheet(book: pd.ExcelFile, name: str) -> pd.DataFrame:
    df = pd.read_excel(book, name)
    df.columns = [str(c).strip() for c in df.columns]
    return df


# The GDP sheet offers three sources. World Bank 2025 is the one used, because
# the state figures are 2025 and the two agree on the US to within 0.02 percent
# (30,769,700 against the BEA's 30,762,099 million). IMF 2026 and UN 2024 are
# left in the workbook if you ever want to switch.
GDP_COLUMN = "World bank 2025"


def clean_country(value: object) -> str:
    """Strip the non-breaking space and [n 4] footnotes Wikipedia leaves behind."""
    name = str(value).replace("\xa0", " ")
    name = re.sub(r"\[[^\]]*\]", "", name).strip()
    return COUNTRY_ALIASES.get(name, name)


def parse_money(value: object) -> float:
    """
    Cells look like 30769700, "1,096 (2022)", or an em-dash placeholder.
    Returns the number; anything unparseable becomes NaN and is skipped later.
    """
    text = str(value).replace("\xa0", " ").strip()
    match = re.match(r"^([\d,.]+)\s*(?:\((\d{4})\))?$", text)
    if not match:
        return float("nan")
    return float(match.group(1).replace(",", ""))


def build_countries(book: pd.ExcelFile) -> pd.DataFrame:
    area = read_sheet(book, "countries_area")
    gdp = read_sheet(book, "countries_gdp")
    pop = read_sheet(book, "countries_population")

    area = pd.DataFrame(
        {
            "name": area["Country"].map(clean_country),
            "area_km2": area["Tot. Area (Km\u00b2)"],
        }
    )
    gdp = pd.DataFrame(
        {
            "name": gdp["Countries or teritory"].map(clean_country),
            # Already in millions of US dollars, matching the state sheet.
            "gdp_musd": gdp[GDP_COLUMN].map(parse_money),
        }
    )
    pop = pd.DataFrame(
        {
            "name": pop["Country (or dependency)"].map(clean_country),
            "population": pop["Population 2026"],
        }
    )

    merged = area.merge(gdp, on="name", how="outer").merge(pop, on="name", how="outer")
    merged = merged[~merged["name"].isin(EXCLUDED_COUNTRIES)]

    # A surviving row with no area or no population means a name failed to join
    # across sheets, or a new entry appeared that no exclusion set covers.
    orphans = merged[merged["area_km2"].isna() | merged["population"].isna()]
    if not orphans.empty:
        raise SystemExit(f"unjoined entries: {sorted(orphans['name'])}")

    merged = merged[["name", "area_km2", "population", "gdp_musd"]]
    merged["area_km2"] = merged["area_km2"].astype("Int64")
    merged["population"] = merged["population"].astype("Int64")
    return merged.sort_values("name", kind="stable")


def build_states(book: pd.ExcelFile) -> pd.DataFrame:
    gdp_pop = read_sheet(book, "states_gdp_population")
    area = read_sheet(book, "states_area")

    gdp_pop = pd.DataFrame(
        {
            "name": gdp_pop["State or Federal District"].astype(str).str.strip(),
            "population": gdp_pop["Population"],
            "gdp_musd": gdp_pop["GDP 2025 (millions of USD)"],
        }
    )
    area = pd.DataFrame(
        {
            "name": area["state or territory"].astype(str).str.strip(),
            "area_km2": area["area in sq km"],
        }
    )

    merged = gdp_pop.merge(area, on="name", how="outer")

    # Drops the national row, the territories, and the rollup rows
    # ("Contiguous US", "50 States", "50 States and DC").
    merged = merged[merged["name"].isin(STATE_CODES)]

    missing = set(STATE_CODES) - set(merged["name"])
    if missing:
        raise SystemExit(f"missing states in the workbook: {sorted(missing)}")

    merged["fips"] = merged["name"].map(lambda n: STATE_CODES[n][0])
    merged["postal"] = merged["name"].map(lambda n: STATE_CODES[n][1])

    merged = merged[["name", "fips", "postal", "area_km2", "population", "gdp_musd"]]
    for column in ("area_km2", "population", "gdp_musd"):
        merged[column] = merged[column].astype("Int64")
    return merged.sort_values("fips", kind="stable")


def report(label: str, df: pd.DataFrame, out: Path) -> None:
    df.to_csv(out, index=False)
    print(f"{label}: wrote {len(df)} rows to {out}")
    for column in ("area_km2", "population", "gdp_musd"):
        print(f"    {column}: {df[column].notna().sum()} with a figure")


def main(xlsx_path: str) -> None:
    book = pd.ExcelFile(xlsx_path)
    data_dir = Path(__file__).resolve().parents[1] / "src" / "data"
    report("countries", build_countries(book), data_dir / "countries.csv")
    report("states", build_states(book), data_dir / "states.csv")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python tools/build_data.py <countries_list.xlsx>")
    main(sys.argv[1])
