import json
import os

import pandas as pd

scripts_dir = os.path.dirname(os.path.realpath(__file__))
df = pd.read_excel(os.path.join(scripts_dir, "cards.xlsx"), sheet_name="Master")
df["id"] = df.index

# Sort cards: Dragons first (by number), then Caves (by number)
df['type_order'] = df['type'].map({'Dragon': 0, 'Cave': 1})
df = df.sort_values(['type_order', 'number'])
df = df.drop('type_order', axis=1)

# Add sort_id based on the desired order
df = df.reset_index(drop=True)
df["sort_id"] = df.index

# Cards that were printed twice with other words (scripts/printings.json) get
# both printings, in the order they were printed. The first is the card of
# the entry's own box, and the sheet holds its words: the two must agree.
with open(os.path.join(scripts_dir, "printings.json"), encoding="utf-8") as f:
    printed_twice = {(card["type"], card["number"]): card["printings"] for card in json.load(f)["cards"]}


def printings(card):
    found = printed_twice.pop((card["type"], card["number"]), None)
    if found is None:
        return None
    first = found[0]
    if first["expansion"] != card["expansion"] or first["ability"] != card["ability"]:
        raise SystemExit(
            f"{card['type']} {card['number']}: the first printing in printings.json "
            "and the card's row in cards.xlsx do not say the same"
        )
    return found


df.insert(
    df.columns.get_loc("expansion") + 1,
    "printings",
    [printings(card) for card in df.to_dict(orient="records")],
)
if printed_twice:
    raise SystemExit(f"printings.json names cards that cards.xlsx does not have: {sorted(printed_twice)}")

df.to_json(os.path.join(scripts_dir, "../src/assets/cards.json"), orient="records", indent=2)
