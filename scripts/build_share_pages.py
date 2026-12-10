"""Builds one static share page + preview image per developer.

Social networks read Open Graph tags without running JavaScript, so a single
index.html cannot show a different preview per developer. This script runs after
`vite build` and writes, for every login in the dataset:

    dist/share/<login>/index.html          Crawlable profile with Open Graph and X tags
    dist/share/<login>/card-<hash>.jpg     1200x630 preview with content-hashed name so social crawlers refresh
    dist/sitemap.xml                      Canonical URLs for the homepage and profiles

Usage (repo root):  python scripts/build_share_pages.py [dataset.json] [out_dir]
Needs Pillow. Avatars are downloaded when reachable; otherwise initials are drawn.
"""
import hashlib
import html
import io
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from functools import lru_cache
from xml.etree import ElementTree as ET

from PIL import Image, ImageDraw, ImageFont

SITE = "https://devcop95.github.io/gitrank/"
W, H = 1200, 630
BLACK = (9, 9, 11)
PANEL = (24, 24, 27)
BORDER = (63, 63, 70)
WHITE = (250, 250, 250)
GRAY = (161, 161, 170)
GREEN = (46, 160, 67)
WORLD_KEY = "World"
GITHUB_LOGIN = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,38}")
SITEMAP_NS = "http://www.sitemaps.org/schemas/sitemap/0.9"
METRICS = (
    ("Contributions", "live_contributions"),
    ("Public commits", "estimated_commits"),
    ("Stars", "stars_received"),
    ("Followers", "followers"),
)


@lru_cache(maxsize=None)
def font(size, bold=True):
    names = ["DejaVuSans-Bold.ttf", "arialbd.ttf"] if bold else ["DejaVuSans.ttf", "arial.ttf"]
    for name in names:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size)


def safe_text(value, fallback=""):
    """Keeps only characters the bundled Latin fonts can draw (no tofu boxes)."""
    text = "".join(ch for ch in str(value or "") if ch.isprintable() and (ord(ch) < 0x250 or 0x2010 <= ord(ch) <= 0x2027))
    text = " ".join(text.split())
    return text or fallback


def fit(draw, text, f_size, max_width, bold=True):
    """Shrinks the font, then truncates with an ellipsis, until the text fits."""
    size = f_size
    while size > 22 and draw.textlength(text, font=font(size, bold)) > max_width:
        size -= 2
    f = font(size, bold)
    while len(text) > 1 and draw.textlength(text, font=f) > max_width:
        text = text[:-2].rstrip() + "…"
    return text, f


def compact(n):
    n = int(n or 0)
    for limit, suffix in ((1_000_000, "M"), (1_000, "K")):
        if n >= limit:
            value = n / limit
            return f"{value:.1f}".rstrip("0").rstrip(".") + suffix
    return str(n)


def pick_entries(dataset):
    """Selects one profile per GitHub login, retaining its published spelling.

    The country list wins over World so the card reads "#3 in Colombia"; World
    is only used for developers whose country has no list of its own.
    """
    countries = dataset.get("countries", {})
    picked = {}
    for key, entry in countries.items():
        if key == WORLD_KEY:
            continue
        for dev in entry.get("top_developers", []):
            login = dev.get("login", "")
            if not isinstance(login, str) or not GITHUB_LOGIN.fullmatch(login):
                continue
            current = picked.get(login.lower())
            if current is None or dev.get("rank", 10**9) < current["dev"].get("rank", 10**9):
                picked[login.lower()] = {
                    "dev": dev,
                    "key": key,
                    "name": entry.get("name") or key,
                    "world_rank": None,
                    "last_updated": entry.get("last_updated"),
                }
    for dev in countries.get(WORLD_KEY, {}).get("top_developers", []):
        login = dev.get("login", "")
        if not isinstance(login, str) or not GITHUB_LOGIN.fullmatch(login):
            continue
        if login.lower() in picked:
            picked[login.lower()]["world_rank"] = dev.get("rank")
        else:
            picked[login.lower()] = {"dev": dev, "key": WORLD_KEY, "name": "Worldwide", "world_rank": dev.get("rank")}
    return {entry["dev"]["login"]: entry for entry in picked.values()}


def headline(entry):
    dev = entry["dev"]
    label = " ".join((dev.get("name") or dev["login"]).split()) or dev["login"]
    place = f"#{dev.get('rank', '?')} {'Worldwide' if entry['key'] == WORLD_KEY else 'in ' + entry['name']}"
    return label, place


def fetch_avatar(url):
    if not url:
        return None
    sep = "&" if "?" in url else "?"
    for _ in range(2):
        try:
            with urllib.request.urlopen(urllib.request.Request(f"{url}{sep}s=240", headers={"User-Agent": "gitrank-share"}), timeout=10) as res:
                return Image.open(io.BytesIO(res.read())).convert("RGB")
        except Exception:
            continue
    return None


def circle(img, size):
    img = img.resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask.resize((size, size), Image.LANCZOS))
    return out


def render_card(entry, avatar=None):
    dev = entry["dev"]
    name, place = headline(entry)
    name = safe_text(name, dev["login"])
    place = safe_text(place)
    img = Image.new("RGB", (W, H), BLACK)
    d = ImageDraw.Draw(img)

    # Avatar (or initials)
    size, ax, ay = 220, 80, 80
    d.ellipse((ax - 6, ay - 6, ax + size + 6, ay + size + 6), outline=GREEN, width=4)
    if avatar is not None:
        rounded = circle(avatar, size)
        img.paste(rounded, (ax, ay), rounded)
    else:
        d.ellipse((ax, ay, ax + size, ay + size), fill=PANEL)
        initial = safe_text(name[:1] or dev["login"][:1]).upper() or "?"
        d.text((ax + size / 2, ay + size / 2), initial, font=font(110), fill=WHITE, anchor="mm")

    # Name + login
    text_x, max_w = 350, W - 350 - 80
    name_text, name_font = fit(d, name, 60, max_w)
    d.text((text_x, 92), name_text, font=name_font, fill=WHITE)
    d.text((text_x, 175), f"@{dev['login']}", font=font(34, bold=False), fill=GRAY)

    # Rank
    place_text, place_font = fit(d, place, 66, max_w)
    d.text((text_x, 235), place_text, font=place_font, fill=GREEN)
    if entry["key"] != WORLD_KEY and entry.get("world_rank"):
        d.text((text_x, 318), f"#{entry['world_rank']} in the global top", font=font(28, bold=False), fill=GRAY)

    # Stats
    box_w, gap, y0 = 245, 20, 380
    for i, (label, key) in enumerate(METRICS):
        x = 80 + i * (box_w + gap)
        d.rounded_rectangle((x, y0, x + box_w, y0 + 120), radius=18, fill=PANEL, outline=BORDER, width=2)
        d.text((x + 24, y0 + 22), compact(dev.get(key)), font=font(46), fill=WHITE)
        d.text((x + 24, y0 + 84), label, font=font(22, bold=False), fill=GRAY)

    # Languages + footer
    langs = [safe_text(l) for l in (dev.get("languages") or []) if safe_text(l)][:4]
    d.text((80, 540), "  ·  ".join(langs) if langs else "Open source", font=font(26, bold=False), fill=GRAY)
    d.text((W - 80, 556), "GitTop  |  devcop95.github.io/gitrank", font=font(26), fill=GRAY, anchor="rs")
    return img


def encode_card(entry, avatar):
    output = io.BytesIO()
    render_card(entry, avatar).save(output, format="JPEG", quality=75, optimize=True, progressive=True, subsampling=2)
    return output.getvalue()


def share_page_url(login):
    return f"{SITE}share/{urllib.parse.quote(login, safe='')}/"


def snapshot_label(timestamp):
    if not isinstance(timestamp, str):
        return ""
    try:
        date = datetime.fromisoformat(timestamp)
    except ValueError:
        return ""
    return f'<p>Profile data synced on <time datetime="{date.isoformat()}">{date.date().isoformat()}</time>.</p>'


def page_html(entry, card_name):
    dev = entry["dev"]
    name, place = headline(entry)
    login = dev["login"]
    page_url = share_page_url(login)
    image_url = f"{page_url}{card_name}"
    app_url = f"{SITE}?{urllib.parse.urlencode({'country': entry['key'], 'dev': login})}"
    github_url = f"https://github.com/{urllib.parse.quote(login, safe='')}"
    title = f"{name} (@{login}) - {place} | GitTop"
    desc = (
        f"{place} on GitTop: {compact(dev.get('live_contributions'))} contributions, "
        f"{compact(dev.get('estimated_commits'))} public commits in the last year, "
        f"{compact(dev.get('stars_received'))} stars."
    )
    e = html.escape
    image_alt = f"GitTop ranking card for @{login} ({place})"
    bio = " ".join((dev.get("bio") or "").split())
    bio_html = f"<p>{e(bio)}</p>" if bio else ""
    languages = ", ".join(dev.get("languages") or [])
    languages_html = f"<p>Languages: {e(languages)}</p>" if languages else ""
    metric_html = []
    for label, key in METRICS:
        value = dev.get(key)
        formatted = f"{value:,}" if value is not None else "—"
        metric_html.append(f"<div><dt>{label}</dt><dd>{formatted}</dd></div>")
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{e(page_url)}">
<link rel="icon" type="image/svg+xml" href="{SITE}favicon.svg">
<meta property="og:type" content="profile">
<meta property="profile:username" content="{e(login)}">
<meta property="og:site_name" content="GitTop">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{e(page_url)}">
<meta property="og:image" content="{e(image_url)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="{W}">
<meta property="og:image:height" content="{H}">
<meta property="og:image:alt" content="{e(image_alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(title)}">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{e(image_url)}">
<meta name="twitter:image:alt" content="{e(image_alt)}">
<style>
  :root {{ color-scheme: dark; background: #09090b; color: #fafafa; font-family: system-ui, sans-serif; }}
  main {{ max-width: 44rem; margin: 3rem auto; padding: 0 1.25rem; overflow-wrap: anywhere; }}
  a {{ color: #86efac; }}
  h1 {{ margin: 1.5rem 0 .25rem; }}
  dl {{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem; }}
  dl div {{ background: #18181b; border-radius: .75rem; padding: 1rem; }}
  dd {{ margin: .25rem 0 0; font-size: 1.25rem; font-weight: 700; }}
  p {{ line-height: 1.5; }}
</style>
</head>
<body>
<main>
<nav aria-label="Site"><a href="{SITE}">GitTop leaderboard</a></nav>
<h1>{e(name)} <small>(@{e(login)})</small></h1>
<p>{e(place)} on GitTop</p>
{bio_html}
<dl>{''.join(metric_html)}</dl>
<p>Contributions and public commits cover the last year.</p>
{snapshot_label(entry.get('last_updated'))}
{languages_html}
<p><a href="{e(app_url)}">Open in GitTop</a> · <a href="{e(github_url)}">View GitHub profile</a></p>
</main>
</body>
</html>
"""


def write_sitemap(out_dir, entries):
    sitemap = ET.Element("urlset", xmlns=SITEMAP_NS)
    for url in [SITE, *(share_page_url(login) for login in sorted(entries, key=str.lower))]:
        ET.SubElement(ET.SubElement(sitemap, "url"), "loc").text = url
    ET.indent(sitemap)
    ET.ElementTree(sitemap).write(os.path.join(out_dir, "sitemap.xml"), encoding="utf-8", xml_declaration=True)


def build(dataset_path, out_dir, download=True):
    with open(dataset_path, encoding="utf-8") as fh:
        dataset = json.load(fh)
    entries = pick_entries(dataset)
    os.makedirs(out_dir, exist_ok=True)

    def work(item):
        login, entry = item
        avatar = fetch_avatar(entry["dev"].get("avatar_url")) if download else None
        folder = os.path.join(out_dir, "share", login)
        os.makedirs(folder, exist_ok=True)
        jpeg = encode_card(entry, avatar)
        card_name = f"card-{hashlib.sha256(jpeg).hexdigest()[:16]}.jpg"
        with open(os.path.join(folder, card_name), "wb") as fh:
            fh.write(jpeg)
        with open(os.path.join(folder, "index.html"), "w", encoding="utf-8", newline="\n") as fh:
            fh.write(page_html(entry, card_name))

    with ThreadPoolExecutor(max_workers=12) as pool:
        list(pool.map(work, entries.items()))
    write_sitemap(out_dir, entries)
    return len(entries)


if __name__ == "__main__":
    dataset_arg = sys.argv[1] if len(sys.argv) > 1 else "public/data/committers.json"
    out_arg = sys.argv[2] if len(sys.argv) > 2 else "dist"
    print(f"share pages written: {build(dataset_arg, out_arg)} -> {out_arg}/share")
