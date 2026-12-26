"""Regression checks for the static and embedded copies of the project directory."""
import json
import unittest

from scripts import build_gallery as gallery


class GalleryTest(unittest.TestCase):
    def setUp(self):
        self.data = json.loads((gallery.ROOT / "repos.json").read_text(encoding="utf-8"))
        self.checks = json.loads((gallery.ROOT / "checks.json").read_text(encoding="utf-8"))
        self.page = (gallery.ROOT / "index.html").read_text(encoding="utf-8")

    def test_snapshot_and_static_links(self):
        result = gallery.build(self.page, self.data, self.checks)
        self.assertEqual(result, self.page)
        for r in self.data["repos"]:
            self.assertEqual(result.count(f'<li><a href="{r["url"]}">{r["name"]}</a>'), 1)
        for name, check in self.checks.items():
            for suffix in ("tree/main/" + check["suite"], "actions/workflows/" + check["workflow"]):
                self.assertIn(f'href="{gallery.ORG}/{name}/{suffix}"', result)

    def test_new_descriptions_are_text_in_both_views(self):
        s = 'test </script><img src="x"> & Ｇ'
        self.data["repos"][0]["description"] = s
        result = gallery.build(self.page, self.data, self.checks)
        self.assertNotIn(s, result)
        self.assertIn("test &lt;/script&gt;&lt;img", result)
        embedded = result.split('<script id="data" type="application/json">')[1].split("</script>")[0]
        self.assertEqual(json.loads(embedded), self.data)

    def test_bad_snapshot(self):
        for key, value in (
            ("url", "https://example.invalid/project"),
            ("name", self.data["repos"][1]["name"]),
            ("thumbnails", ["https://example.invalid/preview.png"]),
            ("category", "nonexistent"),
        ):
            with self.subTest(key=key), self.assertRaises(ValueError):
                row = {**self.data["repos"][0], key: value}
                gallery.validate({**self.data, "repos": [row, *self.data["repos"][1:]]}, self.checks)

    def test_unknown_project_or_workflow(self):
        with self.assertRaises(ValueError):
            gallery.validate(self.data, {**self.checks, "unknown": {}})
        for key, value in (("suite", "../test"), ("workflow", "../ci.yml")):
            with self.subTest(key=key), self.assertRaises(ValueError):
                name, check = next(iter(self.checks.items()))
                gallery.validate(self.data, {name: {**check, key: value}})

    def test_counts_distinguish_profile_and_projects(self):
        for key in ("project_count", "public_repo_count"):
            with self.subTest(key=key), self.assertRaises(ValueError):
                gallery.validate({**self.data, key: self.data[key] + 1}, self.checks)
        self.data["categories"][0]["count"] += 1
        with self.assertRaises(ValueError):
            gallery.validate(self.data, self.checks)


if __name__ == "__main__":
    unittest.main()
