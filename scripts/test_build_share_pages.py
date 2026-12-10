import hashlib
import json
import os
from pathlib import Path
import tempfile
import unittest
from xml.etree import ElementTree as ET

try:
    from PIL import Image
except ImportError:  # the scraper workflow runs every test file without installing Pillow
    raise unittest.SkipTest("Pillow is not installed")

from build_share_pages import build, compact, encode_card, page_html, pick_entries, render_card, safe_text

DATASET = {
    "countries": {
        "Colombia": {
            "name": "Colombia",
            "last_updated": "2026-12-08T00:52:46+00:00",
            "top_developers": [
                {"rank": 3, "login": "ana", "name": 'Ana <b>"Pérez"</b>', "live_contributions": 21969, "estimated_commits": 1500,
                 "stars_received": 12, "followers": 1200000, "languages": ["Rust", "Go"]},
                {"rank": 1, "login": "zed", "name": "山田太郎", "languages": []},
            ],
        },
        "World": {
            "name": "Global / Worldwide",
            "top_developers": [
                {"rank": 9, "login": "ANA", "country": "Colombia"},
                {"rank": 1, "login": "kim", "name": "Kim", "country": "Nowhere"},
            ],
        },
    }
}


class SharePagesTests(unittest.TestCase):
    def test_country_list_wins_and_world_rank_is_attached(self):
        picked = pick_entries(DATASET)
        self.assertEqual(picked["ana"]["key"], "Colombia")
        self.assertEqual(picked["ana"]["world_rank"], 9)
        self.assertEqual(picked["kim"]["key"], "World")
        self.assertEqual(set(picked), {"ana", "zed", "kim"})

    def test_helpers(self):
        self.assertEqual(compact(999), "999")
        self.assertEqual(compact(21969), "22K")
        self.assertEqual(compact(1200000), "1.2M")
        self.assertEqual(safe_text("山田太郎", "fallback"), "fallback")
        self.assertEqual(safe_text("José  Núñez"), "José Núñez")

    def test_page_escapes_content_and_points_to_the_card(self):
        entry = pick_entries(DATASET)["ana"]
        page = page_html(entry, "card-example.jpg")
        self.assertNotIn("<b>", page)
        self.assertIn("&lt;b&gt;", page)
        self.assertIn('property="og:image" content="https://devcop95.github.io/gitrank/share/ana/card-example.jpg"', page)
        self.assertIn('rel="canonical" href="https://devcop95.github.io/gitrank/share/ana/"', page)
        self.assertNotIn('http-equiv="refresh"', page)
        self.assertNotIn("location.replace", page)
        self.assertIn("#3 in Colombia", page)
        self.assertIn("?country=Colombia&amp;dev=ana", page)
        self.assertIn("<dt>Contributions</dt><dd>21,969</dd>", page)
        self.assertIn('<time datetime="2026-12-08T00:52:46+00:00">2026-12-08</time>', page)
        self.assertIn("山田太郎", page_html(pick_entries(DATASET)["zed"], "card-example.jpg"))

    def test_card_bytes_change_when_stats_or_avatar_change(self):
        entry = pick_entries(DATASET)["ana"]
        updated = {**entry, "dev": {**entry["dev"], "rank": 2, "stars_received": 99}}
        original = encode_card(entry, None)
        self.assertNotEqual(original, encode_card(updated, None))
        self.assertNotEqual(original, encode_card(entry, Image.new("RGB", (240, 240), (200, 50, 50))))

    def test_card_has_the_social_size_with_and_without_avatar(self):
        entry = pick_entries(DATASET)["ana"]
        self.assertEqual(render_card(entry).size, (1200, 630))
        self.assertEqual(render_card(entry, Image.new("RGB", (240, 240), (200, 50, 50))).size, (1200, 630))
        self.assertEqual(render_card(pick_entries(DATASET)["zed"]).size, (1200, 630))

    def test_build_writes_a_folder_per_login(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "data.json")
            with open(path, "w", encoding="utf-8") as fh:
                json.dump(DATASET, fh)
            out = os.path.join(tmp, "out")
            self.assertEqual(build(path, out, download=False), 3)
            for login in ("ana", "zed", "kim"):
                folder = Path(out) / "share" / login
                [card] = folder.glob("card-*.jpg")
                digest = hashlib.sha256(card.read_bytes()).hexdigest()[:16]
                self.assertEqual(card.name, f"card-{digest}.jpg")
                self.assertIn(card.name, (folder / "index.html").read_text(encoding="utf-8"))
            sitemap = ET.parse(Path(out) / "sitemap.xml")
            locations = [element.text for element in sitemap.findall(".//{*}loc")]
            site = "https://devcop95.github.io/gitrank/"
            self.assertEqual(locations, [site, *(f"{site}share/{login}/" for login in ("ana", "kim", "zed"))])


if __name__ == "__main__":
    unittest.main()
