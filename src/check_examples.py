"""Recompute the example budgets outside the browser, to check the JavaScript gets the same answers."""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
D = json.loads((ROOT / "docs" / "data" / "cpi.json").read_text())
dates, S = D["dates"], D["series"]
INDEX = {"rent": "rent", "groceries": "groceries", "eatout": "eatout", "gas": "gas", "power": "power", "transport": "transport",
         "health": "health", "clothes": "clothes", "fun": "fun", "phone": "phone", "other": "all", "mortgage": None}
EXAMPLES = {
    "Student renting": {"rent": 1100, "groceries": 320, "eatout": 180, "power": 60, "transport": 120, "health": 60, "clothes": 50, "fun": 70, "phone": 90, "other": 150},
    "Family, two cars": {"mortgage": 2200, "groceries": 950, "eatout": 350, "gas": 320, "power": 190, "transport": 420, "health": 520, "clothes": 180, "fun": 260, "phone": 230, "other": 600},
    "Retired homeowner": {"groceries": 480, "eatout": 140, "gas": 120, "power": 150, "transport": 180, "health": 720, "clothes": 50, "fun": 160, "phone": 120, "other": 380},
}


def my_inflation(budget, start, end=None):
    """Amounts are today's spending. Work back to what the same things cost at the start, then compare."""
    i0, i1 = dates.index(start), dates.index(end or dates[-1])
    ratio = lambda k: (S[INDEX[k]][i1] / S[INDEX[k]][i0]) if INDEX[k] else 1.0
    then = sum(amt / ratio(k) for k, amt in budget.items())
    return sum(budget.values()) / then - 1


for start in ["2020-01", dates[-13]]:
    official = S["all"][-1] / S["all"][dates.index(start)] - 1
    print(f"Since {start} (official CPI {official:+.1%})")
    for name, b in EXAMPLES.items():
        print(f"  {name:<18} {my_inflation(b, start):+.1%}")
