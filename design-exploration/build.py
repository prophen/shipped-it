"""Inline real public sample metadata into each board. Run: python3 design-exploration/build.py"""
import json, pathlib, re
root = pathlib.Path(__file__).resolve().parent
sample = json.loads((root.parent / "sample" / "sample-2026.json").read_text())
out = {"year": sample["year"], "items": [], "monthly": {}, "coverage": {}}
for s in sample["sources"]:
    src = s["source"]
    out["monthly"][src] = s.get("monthlyCounts", {})
    out["coverage"][src] = {"count": s["coverage"]["count"], "scope": s["coverage"]["scope"]}
    for it in s.get("catalog") or s["items"]:
        x = {"id": it["id"], "src": src, "t": it["title"], "d": it["date"][:10], "u": it["url"]}
        if it.get("description"): x["desc"] = it["description"]
        if it.get("language"): x["lang"] = it["language"]
        if src == "youtube": x["yt"] = it["id"].split(":", 1)[1]
        out["items"].append(x)
gh = next(s for s in sample["sources"] if s["source"] == "github")
out["commits"] = gh["commits"]["count"]
# Suggested starting picks: spread across the saved dates and sources. Not a ranking.
out["picks"] = ["github:prophen/component-library", "substack:" + next(i["id"].split(":")[1] for i in out["items"] if i["t"].startswith("Just (re)start")),
  "youtube:EFeR-W4iiL4", "github:prophen/california-black-stories", "substack:" + next(i["id"].split(":")[1] for i in out["items"] if i["t"].startswith("October Updates")),
  "youtube:K-CVyUl0Pvk", "github:prophen/dot-md", "youtube:aciY87FQbxQ", "github:prophen/side-quest-studio"]
ids = {i["id"] for i in out["items"]}
assert all(p in ids for p in out["picks"]), "pick missing"
data = "window.D=" + json.dumps(out, ensure_ascii=False) + ";"
for f in sorted((root / "src").glob("*.html")):
    (root / f.name).write_text(f.read_text().replace("/*DATA*/", data))
    print("built", f.name)
