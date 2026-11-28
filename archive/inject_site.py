#!/usr/bin/env python3
"""מזריק אל archive/index.html את הזמנים (chapters.yaml, בלי `sensitive`), פריטי מקום־שמור ושאלות מקום־שמור.
הרצה: python3 prototypes/D004/archive/inject_site.py"""
import json, pathlib, re, sys
import yaml
ROOT = pathlib.Path(__file__).resolve().parents[3]
HTML = ROOT / "prototypes/D004/archive/index.html"
TYPES = ["תמונה", "מסמך", "עדות", "וידאו"]

def chapters():
    data = yaml.safe_load((ROOT / "archive/chapters.yaml").read_text(encoding="utf8"))["chapters"]
    out = []
    for c in data:
        c = {k: v for k, v in c.items() if k != "sensitive"}
        c["is_placeholder"] = True
        out.append(c)
    return out

def items(chs):
    res = []
    for c in chs:
        for n in range(1, 5):
            t = TYPES[(n - 1) % len(TYPES)]
            res.append({"id": f"it-{c['id']}-{n}", "era": c["id"], "type": t, "title": f"[{t} מקום־שמור {n}]",
                        "date": "unknown", "source": "[מקור: יוזן עם הקטלוג]", "rights": "unknown", "is_placeholder": True})
    return res

def questions(chs):
    res = []
    for i, c in enumerate(chs):
        prev = chs[i - 1]["label"] if i else None
        q = f"[מה השתנה בין {prev} ל{c['label']}?]" if prev else "[מה היה כאן לפני כל השאר?]"
        res.append({"era": c["id"], "claim_id": f"[claim-{c['id']}-1]", "q": q,
                    "a": "[תשובה: תיכתב מהמקור]", "source": "[מקור: יוזן]", "is_placeholder": True})
    return res

def dump(o): return json.dumps(o, ensure_ascii=False, indent=1)

def inject():
    chs = chapters(); s = HTML.read_text(encoding="utf8")
    for id_, data in (("chapters", {"chapters": chs}), ("items", {"items": items(chs)}), ("questions", {"questions": questions(chs)})):
        pat = re.compile(r'(<script type="application/json" id="%s">)(.*?)(</script>)' % id_, re.S)
        assert pat.search(s), id_
        s = pat.sub(lambda m: m.group(1) + dump(data) + m.group(3), s, count=1)
    HTML.write_text(s, encoding="utf8")

if __name__ == "__main__":
    inject(); print("site data injected", file=sys.stderr)
