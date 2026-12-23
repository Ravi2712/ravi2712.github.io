#!/usr/bin/env python3
"""Fetch Google Scholar profile stats and publications into _data/scholar.json.

Run weekly by .github/workflows/scholar.yml, or by hand:
    python3 scripts/update_scholar.py

Scholar has no API, so this reads the public profile page (one request).
If the page can't be parsed (layout change, CAPTCHA), the script exits
non-zero and leaves the existing JSON untouched.
"""

import json
import sys
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

SCHOLAR_USER = "8SNiVc4AAAAJ"
PROFILE_URL = f"https://scholar.google.com/citations?user={SCHOLAR_USER}&hl=en"
FETCH_URL = PROFILE_URL + "&cstart=0&pagesize=100&sortby=pubdate"
OUT = Path(__file__).resolve().parent.parent / "_data" / "scholar.json"
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)


class ProfileParser(HTMLParser):
    """Collects the stats table cells (td.gsc_rsb_std) and publication rows (tr.gsc_a_tr)."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stats = []
        self.pubs = []
        self._pub = None
        self._field = None  # which field the current text belongs to
        self._gray = 0      # count of div.gs_gray seen in the current row

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = (a.get("class") or "").split()
        if tag == "td" and "gsc_rsb_std" in cls:
            self._field = "stat"
            self.stats.append("")
        elif tag == "tr" and "gsc_a_tr" in cls:
            self._pub = {"title": "", "url": "", "authors": "", "venue": "",
                         "year": "", "citations": "", "citations_url": ""}
            self._gray = 0
        elif self._pub is None:
            return
        elif tag == "a" and "gsc_a_at" in cls:
            self._field = "title"
            self._pub["url"] = "https://scholar.google.com" + a.get("href", "")
        elif tag == "div" and "gs_gray" in cls:
            self._field = "authors" if self._gray == 0 else "venue"
            self._gray += 1
        elif tag == "a" and "gsc_a_ac" in cls:
            self._field = "citations"
            self._pub["citations_url"] = a.get("href", "")
        elif tag == "span" and "gsc_a_h" in cls:
            self._field = "year"

    def handle_endtag(self, tag):
        if tag in ("td", "a", "div", "span"):
            self._field = None
        if tag == "tr" and self._pub is not None:
            self.pubs.append(self._pub)
            self._pub = None

    def handle_data(self, data):
        if self._field == "stat":
            self.stats[-1] += data
        elif self._field and self._pub is not None:
            self._pub[self._field] += data


def to_int(s):
    s = s.strip()
    return int(s) if s.isdigit() else 0


def main():
    req = urllib.request.Request(FETCH_URL, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as resp:
        html = resp.read().decode("utf-8", errors="replace")

    parser = ProfileParser()
    parser.feed(html)

    # Stats table is 3 rows x 2 columns: (all, since-year) for citations, h-index, i10-index.
    if len(parser.stats) < 6 or not parser.pubs:
        sys.exit("Could not parse the Scholar profile (blocked or layout changed); "
                 f"keeping {OUT.name} as is.")
    s = [to_int(x) for x in parser.stats]

    pubs = []
    for p in parser.pubs:
        venue = p["venue"].strip()
        # Scholar appends ", 2024" to the venue line; the year has its own column.
        if p["year"].strip() and venue.endswith(", " + p["year"].strip()):
            venue = venue[: -len(", " + p["year"].strip())]
        pubs.append({
            "title": p["title"].strip(),
            "url": p["url"],
            "authors": p["authors"].strip(),
            "venue": venue,
            "year": to_int(p["year"]) or None,
            "citations": to_int(p["citations"]),
            "citations_url": p["citations_url"],
        })

    data = {
        "profile_url": PROFILE_URL,
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "citations": s[0],
        "citations_recent": s[1],
        "h_index": s[2],
        "h_index_recent": s[3],
        "i10_index": s[4],
        "i10_index_recent": s[5],
        "publications": pubs,
    }

    # Skip the write when only the date changed, so the weekly job doesn't commit noise.
    if OUT.exists():
        old = json.loads(OUT.read_text())
        if {k: v for k, v in old.items() if k != "updated"} == \
           {k: v for k, v in data.items() if k != "updated"}:
            print("No changes.")
            return

    OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    print(f"Wrote {OUT.name}: {data['citations']} citations, h-index {data['h_index']}, "
          f"{len(pubs)} publications.")


if __name__ == "__main__":
    main()
