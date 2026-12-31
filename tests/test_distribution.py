import hashlib
import json
from pathlib import Path
import re
import tempfile
import unittest
from zipfile import ZipFile

from tools.build_release import ROOT, PLUGIN, SKILL, build


class DistributionTests(unittest.TestCase):
    def test_marketplace_points_to_matching_plugin_and_skill(self):
        catalog = json.loads((ROOT / ".claude-plugin/marketplace.json").read_text(encoding="utf-8"))
        plugin = json.loads((PLUGIN / ".claude-plugin/plugin.json").read_text(encoding="utf-8"))
        item, = catalog["plugins"]
        self.assertEqual((ROOT / item["source"]).resolve(), PLUGIN)
        self.assertEqual(item["name"], plugin["name"])
        self.assertEqual(item["name"], SKILL.name)
        self.assertRegex(plugin["version"], r"^\d+\.\d+\.\d+$")
        header = (SKILL / "SKILL.md").read_text(encoding="utf-8").split("---", 2)[1]
        self.assertIn(f"name: {SKILL.name}\n", header)
        self.assertNotIn("displayName", plugin)
        self.assertTrue(catalog["metadata"]["description"])

    def test_archive_is_portable_complete_and_reproducible(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = build(Path(tmp))
            first = path.read_bytes()
            self.assertEqual(first, build(Path(tmp)).read_bytes())
            checksum = (path.parent / "SHA256SUMS.txt").read_bytes()
            page = path.with_name("offer-helper-lab.html")
            self.assertEqual(checksum, "".join(
                f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n"
                for p in (path, page)).encode())
            html = page.read_text(encoding="utf-8")
            self.assertNotIn("<script src=", html)
            for script in ("claims.js", "job.js", "coach.js", "lab.js"):
                self.assertIn((SKILL / "scripts" / script).read_text(encoding="utf-8"), html)
            with ZipFile(path) as archive:
                self.assertIsNone(archive.testzip())
                expected = {
                    f"offer-helper/{p.relative_to(SKILL).as_posix()}" for p in SKILL.rglob("*")
                    if p.is_file() and p.suffix in {".md", ".html", ".py", ".js"}
                }
                expected.add("offer-helper/LICENSE")
                self.assertCountEqual(archive.namelist(), expected)
                self.assertIn("offer-helper/SKILL.md", expected)
                for name in archive.namelist():
                    self.assertNotIn(b"\r", archive.read(name))
                archive.extractall(tmp)
            folder = Path(tmp) / "offer-helper"
            # Follow relative links from the extracted entry point. No dependency on the repo.
            pending = [folder / "SKILL.md"]
            visited = set()
            while pending:
                source = pending.pop()
                if source in visited:
                    continue
                visited.add(source)
                for href in re.findall(r"\]\(([^)]+)\)", source.read_text(encoding="utf-8")):
                    if href.startswith("https://"):
                        continue
                    target = (source.parent / href).resolve()
                    self.assertTrue(target.is_relative_to(folder.resolve()), href)
                    self.assertTrue(target.is_file(), href)
                    if target.suffix == ".md":
                        pending.append(target)
            self.assertEqual(visited, set(folder.rglob("*.md")))

    def test_public_document_links_resolve(self):
        for page in [ROOT / "README.md", *ROOT.glob("examples/*.md"), *ROOT.glob("docs/*.md")]:
            for ref in re.findall(r"\]\(([^)\s]+)\)", page.read_text(encoding="utf-8")):
                if "://" not in ref and not ref.startswith("#"):
                    self.assertTrue((page.parent / ref.split("#")[0]).exists(), f"{page.name}: {ref}")
