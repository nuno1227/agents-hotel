"""Read public video search results. Playback stays in YouTube's player."""
import json
import re
from urllib.parse import urlencode
from urllib.request import Request, urlopen


def search_videos(query):
    url = "https://www.youtube.com/results?" + urlencode({"search_query": query, "hl": "pt"})
    with urlopen(Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=8) as response:
        page = response.read(4_000_000).decode("utf-8", errors="replace")
    marker = re.search(r"(?:var\s+)?ytInitialData\s*=\s*", page)
    if not marker:
        raise ValueError("Search unavailable")
    data, _ = json.JSONDecoder().raw_decode(page, marker.end())
    results = []
    seen = set()

    def walk(node):
        if len(results) >= 5:
            return
        if isinstance(node, list):
            for item in node:
                walk(item)
        elif isinstance(node, dict):
            video = node.get("videoRenderer", {})
            vid = video.get("videoId", "")
            if re.fullmatch(r"[A-Za-z0-9_-]{11}", vid) and vid not in seen:
                title = "".join(r.get("text", "") for r in video.get("title", {}).get("runs", []))
                if title:
                    seen.add(vid)
                    results.append({"id": vid, "title": title})
            for value in node.values():
                walk(value)

    walk(data["contents"])
    return results
def search_audio(query):
    url = "https://api.deezer.com/search?" + urlencode({"q": query, "limit": 12})
    with urlopen(url, timeout=8) as response:
        rows = json.load(response)["data"]
    return [{"id": str(t["id"]), "title": t["artist"]["name"] + " — " + t["title"],
             "preview": t["preview"]} for t in rows if t.get("preview", "").startswith("https://")][:5]
