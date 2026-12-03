"""Export the design canvas (design/project/*.dc.html) to plain static HTML in mockups/.

Why: .dc.html files need the Claude Design runtime to render. The mockups we
deploy to Vercel must be ordinary HTML, so this strips the runtime wrapper,
moves <helmet> into <head>, and rewrites links between screens.

Run: python3 scripts/export_mockups.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "design" / "project"
OUT = ROOT / "mockups"

BANNER = (
    "Research prototype mockups · synthetic sample records only · "
    "not an official KPM or Government of Malaysia system"
)


def page_name(dc_name: str) -> str:
    return dc_name.replace(".dc.html", ".html")


def convert(src: str) -> str:
    title = re.search(r"<title>(.*?)</title>", src, re.S).group(1).strip()
    lang = re.search(r'<html lang="([^"]+)"', src).group(1)
    body = re.search(r"<x-dc>(.*)</x-dc>", src, re.S).group(1)
    helmet = re.search(r"<helmet>(.*?)</helmet>", body, re.S)
    head_extra = helmet.group(1).strip() if helmet else ""
    body = body.replace(helmet.group(0), "") if helmet else body
    # Links between artboards: Foo.dc.html -> Foo.html
    body = re.sub(r'href="([A-Za-z0-9_]+)\.dc\.html"', r'href="\1.html"', body)
    if "{{" in body or "<sc-" in body or "<dc-import" in body:
        raise ValueError(f"{title}: template syntax found; export needs updating")
    return (
        f'<!doctype html>\n<html lang="{lang}">\n<head>\n<meta charset="utf-8">\n'
        f'<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        f'<meta name="robots" content="noindex">\n'
        f"<title>{title} · Policy Evidence Finder (mockup)</title>\n"
        f"{head_extra}\n</head>\n<body>\n{body.strip()}\n</body>\n</html>\n"
    )


def index(boards: list[tuple[str, str]]) -> str:
    items = "\n".join(
        f'<li><a href="{page_name(f)}">{title}</a></li>' for f, title in boards
    )
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Policy Evidence Finder · MVP screen mockups</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600;700&amp;display=swap">
<style>
body{{margin:0;font-family:'IBM Plex Sans',system-ui,sans-serif;color:#14202E;background:#F4F6F8}}
main{{max-width:760px;margin:0 auto;padding:48px 24px}}
h1{{margin:0;font-size:30px}}p{{color:#51616F;line-height:1.6}}
ol{{padding-left:0;list-style:none;display:grid;gap:10px}}
a{{display:block;padding:16px 18px;background:#fff;border:1px solid #DDE3E8;border-radius:12px;color:#0F5C6E;font-weight:600;text-decoration:none}}
a:hover{{border-color:#0F5C6E}}
.note{{background:#FFF4E0;color:#7A4300;padding:10px 14px;border-radius:8px;font-size:14px}}
</style>
</head>
<body>
<main>
<h1>Policy Evidence Finder: MVP screens</h1>
<p>Clickable mockups for the capstone <i>A Records Standard for Policy Evidence: AI-Ready Retrieval</i>.
<b>AI readiness begins with records readiness.</b></p>
<p class="note">{BANNER}. Screens are static: links move between screens, but forms do nothing.</p>
<ol>
{items}
</ol>
</main>
</body>
</html>
"""


def main() -> None:
    canvas = json.loads((SRC / "canvas.json").read_text())
    OUT.mkdir(exist_ok=True)
    boards = []
    for dc_name in canvas["order"]:
        src = (SRC / dc_name).read_text(encoding="utf-8")
        (OUT / page_name(dc_name)).write_text(convert(src), encoding="utf-8")
        boards.append((dc_name, canvas["boards"][dc_name].get("title", dc_name)))
    (OUT / "index.html").write_text(index(boards), encoding="utf-8")
    print(f"Exported {len(boards)} screens + index.html to {OUT.relative_to(ROOT)}/")


if __name__ == "__main__":
    main()
