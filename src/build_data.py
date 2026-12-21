"""Build docs/data/cpi.json from the FRED CPI downloads in raw/cpi_all.csv (national)
and raw/cpi_ny.csv (New York-Newark-Jersey City area).

Series are seasonally adjusted CPI-U indexes from the Bureau of Labor Statistics, via FRED.
October 2025 was never published for most series (2025 federal shutdown), so it stays empty.
"""
import json, pathlib
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parents[1]
df = pd.read_csv(ROOT / "raw" / "cpi_all.csv", parse_dates=["observation_date"])
df = df[df.observation_date >= "2000-01-01"].reset_index(drop=True)

SERIES = {
    "all": ("CPIAUCSL", "All items (the headline CPI)"),
    "rent": ("CUSR0000SEHA", "Rent of primary residence"),
    "groceries": ("CUSR0000SAF11", "Food at home"),
    "eatout": ("CUSR0000SEFV", "Food away from home"),
    "gas": ("CUSR0000SETB01", "Gasoline (all types)"),
    "power": ("CUSR0000SEHF01", "Electricity"),
    "transport": ("CPITRNSL", "Transportation"),
    "usedcar": ("CUSR0000SETA02", "Used cars and trucks"),
    "health": ("CPIMEDSL", "Medical care"),
    "clothes": ("CPIAPPSL", "Apparel"),
    "fun": ("CPIRECSL", "Recreation"),
    "phone": ("CPIEDUSL", "Education and communication"),
    "food": ("CPIUFDSL", "Food"),
    "energy": ("CPIENGSL", "Energy"),
    "shelter": ("CUSR0000SAH1", "Shelter"),
}
out = {"dates": df.observation_date.dt.strftime("%Y-%m").tolist(), "series": {}, "names": {}}
for key, (col, name) in SERIES.items():
    out["series"][key] = [None if pd.isna(v) else round(float(v), 3) for v in df[col]]
    out["names"][key] = [col, name]
# New York-Newark-Jersey City area (BLS area S12A, FRED code A101), from raw/cpi_ny.csv.
# These are not seasonally adjusted (BLS doesn't adjust area indexes). Used cars has no area index,
# and the area electricity index stops in December 2024, so those two fall back to national in the app.
ny = pd.read_csv(ROOT / "raw" / "cpi_ny.csv").set_index("month").reindex(out["dates"])
NY = {
    "all": "CUURA101SA0", "rent": "CUURA101SEHA", "groceries": "CUURA101SAF11", "eatout": "CUURA101SEFV",
    "gas": "CUURA101SETB01", "transport": "CUURA101SAT", "health": "CUURA101SAM", "clothes": "CUURA101SAA",
    "fun": "CUURA101SAR", "phone": "CUURA101SAE", "food": "CUURA101SAF1", "energy": "CUURA101SA0E", "shelter": "CUURA101SAH1",
}
out["ny"] = {"series": {}, "names": {}}
for key, col in NY.items():
    out["ny"]["series"][key] = [None if pd.isna(v) else round(float(v), 3) for v in ny[col]]
    out["ny"]["names"][key] = [col, out["names"][key][1] + ", New York area"]
(ROOT / "docs" / "data" / "cpi.json").write_text(json.dumps(out, separators=(",", ":")))
last = out["dates"][-1]
print("months", len(out["dates"]), out["dates"][0], "->", last, "size", (ROOT / "docs/data/cpi.json").stat().st_size)
gaps = {k: [d for d, v in zip(out["dates"], s) if v is None] for k, s in out["series"].items()}
print({k: v for k, v in gaps.items() if v})
