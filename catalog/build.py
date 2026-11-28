"""בונה את prototypes/D004/catalog/index.html מנתוני ההדגמה של הקטלוג (factory/demo/canned/archive_catalog.json).
דטרמיניסטי, בלי רשת. הרצה: python3 prototypes/D004/catalog/build.py  (D-15)"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
data = json.loads((ROOT / "factory/demo/canned/archive_catalog.json").read_text(encoding="utf-8"))
blob = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")

HTML = """<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>קטלוג ארכיון הר ברכה: הדגמה ללמידה</title>
<style>
:root{--bg:#14121f;--card:#1f1c33;--ink:#f1ead9;--mute:#b7b0c8;--acc:#e8b86a;--line:#3a3658}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 system-ui,"Segoe UI",Arial,sans-serif}
header,main{max-width:960px;margin:auto;padding:16px}
h1{font-size:1.6rem;margin:.4em 0}h2{font-size:1.2rem;color:var(--acc);margin-top:1.6em}
.note{background:#3a2d12;border:1px solid var(--acc);padding:10px 14px;border-radius:10px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.chips button{background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:999px;padding:8px 14px;font:inherit;cursor:pointer;min-height:44px}
.chips button[aria-pressed=true]{background:var(--acc);color:#1b1608}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px}
.card h3{margin:.2em 0;font-size:1.05rem}.tag{display:inline-block;font-size:.8rem;border:1px solid var(--line);border-radius:6px;padding:1px 8px;margin-inline-end:6px;color:var(--mute)}
table{width:100%;border-collapse:collapse;font-size:.95rem}td,th{border-bottom:1px solid var(--line);padding:8px;text-align:start;vertical-align:top}
code{direction:ltr;unicode-bidi:isolate;color:var(--acc)}
details{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 14px;margin:8px 0}
.wrap{overflow-x:auto}
</style>
</head>
<body>
<header>
<h1>קטלוג ארכיון הר ברכה</h1>
<p class="note">הדגמה. אין כאן תוכן היסטורי אמיתי. הפריטים בדויים ונועדו להסביר את שדות הקטלוג. כדי לענות על השאלה "האם השדות והסוגים מכסים את הארכיון?", עברו על הסוגים, על השדות ועל הפריטים, וכתבו מה חסר.</p>
</header>
<main>
<h2>1. סוגי פריטים</h2>
<p>כל פריט בארכיון הוא אחד מהסוגים האלה. אם חסר סוג שאתם מכירים (למשל "קול קורא", "מכתב", "ציור ילדים"), רשמו אותו.</p>
<div class="chips" id="types" role="group" aria-label="סינון לפי סוג"></div>

<h2>2. הפריטים</h2>
<div class="grid" id="items" aria-live="polite"></div>

<h2>3. שדות הקטלוג</h2>
<div class="wrap"><table id="fields"><thead><tr><th>שדה</th><th>מה זה</th><th>ערכים אפשריים</th></tr></thead><tbody></tbody></table></div>

<h2>4. מקורות</h2>
<div id="sources"></div>

<h2>5. מה הכללים אומרים</h2>
<ul>
<li>טענה בלי מקור לא נכנסת לקטלוג.</li>
<li>פריט עולה לאתר רק אם אישרתם אותו, הזכויות שלו ידועות, והוא לא רגיש.</li>
<li>אדם חי מוזכר רק עם הסכמה. שם של נפגע מופיע רק אם פורסם בפומבי במקור, ורק אחרי אישורכם לכל שם.</li>
<li>חומר שנגזר מיצירה של מחבר מתפרסם בציבור רק אחרי אישור המחבר.</li>
</ul>
<p><a href="../archive/index.html?mode=site">חזרה לאתר הארכיון</a> · <a href="../time-hall/index.html">אולם הזמן</a></p>
</main>
<script type="application/json" id="catalog">__DATA__</script>
<script>
const D = JSON.parse(document.getElementById('catalog').textContent);
const TYPES = {photo:'תצלום',document:'מסמך',testimony:'עדות',map:'מפה',video:'סרטון',audio:'הקלטת שמע'};
const CLAIM = {fact:'עובדה',testimony:'עדות',estimate:'הערכה',interpretation:'פרשנות',dispute:'מחלוקת'};
const RIGHTS = {unknown:'לא ידוע',owned:'בבעלות',licensed:'ברישיון',public_domain:'נחלת הכלל',permission_granted:'ברשות'};
const SENS = {public:'ציבורי',community:'קהילתי',private:'פרטי',restricted:'מוגבל',security:'ביטחוני'};
const FIELDS = [
 ['id','מזהה ייחודי','HB-…'],['type','סוג הפריט',Object.values(TYPES).join(' · ')],['title_he','כותרת בעברית','טקסט'],
 ['description_he','תיאור','טקסט'],['date','תאריך: ערך, דיוק (יום/שנה/עשור) ובסיס (למשל EXIF, תיקייה, הערכה)','תאריך או "unknown"'],
 ['places','מקומות (בלי קואורדינטות)','רשימה'],['people','אנשים. לכל אחד: חי/לא, הסכמה, ושם רק באישור','רשימה'],
 ['claims','טענות. לכל אחת סוג ולפחות מקור אחד',Object.values(CLAIM).join(' · ')],
 ['rights','זכויות: סטטוס ובעלים',Object.values(RIGHTS).join(' · ')],
 ['sensitivity','רגישות',Object.values(SENS).join(' · ')],
 ['publish_status','סטטוס פרסום','טיוטה, מאושר, נדחה'],['is_demo','סימון הדגמה','כן/לא']];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let cur = 'all';
function chips(){
  const present = [...new Set(D.items.map(i => i.type))];
  const all = ['all', ...Object.keys(TYPES)];
  document.getElementById('types').innerHTML = all.map(t => {
    const n = t === 'all' ? D.items.length : D.items.filter(i => i.type === t).length;
    return `<button aria-pressed="${cur===t}" data-t="${t}">${t==='all'?'הכל':TYPES[t]} (${n})</button>`;}).join('');
}
function items(){
  const list = D.items.filter(i => cur === 'all' || i.type === cur);
  document.getElementById('items').innerHTML = list.map(i => `<article class="card">
    <span class="tag">${TYPES[i.type]||esc(i.type)}</span><span class="tag">${SENS[i.sensitivity]||''}</span><span class="tag">הדגמה</span>
    <h3>${esc(i.title_he)}</h3><p>${esc(i.description_he)}</p>
    <p>תאריך: ${esc(i.date?.value)} (${esc(i.date?.precision)}, ${esc(i.date?.basis)})<br>זכויות: ${RIGHTS[i.rights?.status]||''}<br>מקומות: ${esc((i.places||[]).join(', ')||'—')}</p>
    <details><summary>טענות (${(i.claims||[]).length})</summary>${(i.claims||[]).map(c => `<p>${esc(c.text_he)}<br><span class="tag">${CLAIM[c.type]||esc(c.type)}</span> מקורות: ${esc((c.sources||[]).join(', '))}</p>`).join('')}</details>
  </article>`).join('') || '<p>אין פריטים מהסוג הזה בהדגמה.</p>';
}
document.getElementById('types').addEventListener('click', e => { const t = e.target.closest('button')?.dataset.t; if (t) { cur = t; chips(); items(); } });
document.querySelector('#fields tbody').innerHTML = FIELDS.map(f => `<tr><td><code>${f[0]}</code></td><td>${f[1]}</td><td>${f[2]}</td></tr>`).join('');
document.getElementById('sources').innerHTML = D.sources.map(s => `<details><summary>${esc(s.id)}</summary>${esc(s.citation_he)}</details>`).join('');
chips(); items();
</script>
</body>
</html>
"""
out = Path(__file__).with_name("index.html")
out.write_text(HTML.replace("__DATA__", blob), encoding="utf-8")
print("wrote", out)
