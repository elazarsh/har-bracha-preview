#!/usr/bin/env python3
"""מזריק את archive/chapters.yaml אל cinema/index.html כ-<script type="application/json" id="chapters">.
שדות `sensitive` מוסרים לגמרי (Q14): הם לא מגיעים לשום תצוגה. הרצה: python3 prototypes/D004/cinema/inject_chapters.py"""
import json, pathlib, re, sys
import yaml
ROOT = pathlib.Path(__file__).resolve().parents[3]

def build(chapters_path=ROOT / "archive/chapters.yaml"):
    data = yaml.safe_load(chapters_path.read_text(encoding="utf8"))
    chs = []
    for c in data["chapters"]:
        c = {k: v for k, v in c.items() if k != "sensitive"}
        c["is_placeholder"] = True
        chs.append(c)
    return json.dumps({"chapters": chs}, ensure_ascii=False, indent=1)

def inject(html_path=ROOT / "prototypes/D004/cinema/index.html"):
    s = html_path.read_text(encoding="utf8")
    pat = re.compile(r'(<script type="application/json" id="chapters">)(.*?)(</script>)', re.S)
    new = pat.sub(lambda m: m.group(1) + build() + m.group(3), s, count=1)
    html_path.write_text(new, encoding="utf8")

if __name__ == "__main__":
    inject(); print("chapters injected", file=sys.stderr)
