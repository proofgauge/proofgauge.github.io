"""Refresh the standalone gallery from reviewed JSON, without network requests."""
import argparse
import html
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1] / "gallery"
ORG = "https://github.com/proofgauge"


def unique(items, key):
    result = {item[key]: item for item in items}
    if len(result) != len(items):
        raise ValueError(f"Duplicate {key}")
    return result


def validate(data, checks):
    repos = unique(data["repos"], "name")
    categories = unique(data["categories"], "key")
    counts = Counter(r["category"] for r in repos.values())
    if (data["org_url"] != ORG or ".github" in repos
            or len(repos) != data["project_count"]
            or len(repos) + 1 != data["public_repo_count"]):
        raise ValueError("Count project repositories separately from the organization profile")
    if counts != {key: c["count"] for key, c in categories.items()} or "all" in categories:
        raise ValueError("Invalid category counts or keys")
    if not checks or not checks.keys() <= repos.keys():
        raise ValueError("Check links need a corresponding project")
    for name, repo in repos.items():
        if (not re.fullmatch(r"[A-Za-z0-9][\w.-]*", name) or repo["url"] != f"{ORG}/{name}"
                or repo["category_label"] != categories[repo["category"]]["label"]
                or not repo["description"].strip() or not repo["language"].strip()):
            raise ValueError(f"Invalid project metadata for {name}")
        for url in repo["thumbnails"]:
            parts = urlsplit(url)
            if (not url.startswith(f"https://raw.githubusercontent.com/proofgauge/{name}/")
                    or any(x in url for x in ("\\", "%", "?", "#"))
                    or ".." in parts.path.split("/")):
                raise ValueError(f"Invalid preview URL for {name}")
    for name, check in checks.items():
        if (check["suite"] not in ("test", "tests")
                or not re.fullmatch(r"[\w-]+\.ya?ml", check["workflow"])
                or not all(check[k].strip() for k in ("command", "focus", "terms"))):
            raise ValueError(f"Invalid test links for {name}")


def inline(data):
    # The HTML tokenizer recognizes an end tag even in a JSON string.
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def generated(data, checks):
    validate(data, checks)
    yield '<noscript><h2>Project directory</h2>'
    yield '<p>Enable JavaScript for filtering. Test links below cover selected projects.</p><ul>'
    for repo in data["repos"]:
        url, name = repo["url"], repo["name"]
        description = html.escape(re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", repo["description"]))
        row = f'<li><a href="{url}">{name}</a> — {description}'
        if name in checks:
            c = checks[name]
            row += (f' · <a href="{url}/tree/main/{c["suite"]}">Tests</a>'
                    f' · <a href="{url}/actions/workflows/{c["workflow"]}">CI history</a>')
        yield row + '</li>'
    yield '</ul></noscript>'
    yield f'<script id="data" type="application/json">{inline(data)}</script>'
    yield f'<script id="checks" type="application/json">{inline(checks)}</script>'


def build(source, data, checks):
    start, end = "<!-- generated:catalog -->", "<!-- /generated:catalog -->"
    if source.count(start) != 1 or source.count(end) != 1:
        raise ValueError("Missing or duplicate catalog markers")
    before, tail = source.split(start)
    _, after = tail.split(end)
    return "\n".join((before + start, *generated(data, checks), end + after))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="fail on stale HTML")
    args = parser.parse_args()
    page = ROOT / "index.html"
    source = page.read_text(encoding="utf-8")
    data, checks = (json.loads((ROOT / name).read_text(encoding="utf-8"))
                    for name in ("repos.json", "checks.json"))
    result = build(source, data, checks)
    if args.check and result != source:
        raise SystemExit("Gallery is stale. Run python scripts/build_gallery.py")
    if not args.check:
        page.write_text(result, encoding="utf-8")
    print(f'{len(data["repos"])} projects, {len(data["categories"])} categories, {len(checks)} test links')


if __name__ == "__main__":
    main()
