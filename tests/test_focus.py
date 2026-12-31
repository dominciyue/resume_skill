import base64
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from tools.build_release import SKILL

sys.path.insert(0, str(SKILL / "scripts"))
from git_evidence import inspect
from project_map import snapshot
from public_repo import inspect_public


def blob(path, **options):
    return dict({"mode": "100644", "path": path, "type": "blob", "size": 4, "sha": "c"*40}, **options)


class FocusTests(unittest.TestCase):
    def test_head_snapshot_is_not_recent_history_or_worktree(self):
        with tempfile.TemporaryDirectory() as repo:
            def git(*args):
                return subprocess.check_output(["git", "-c", "user.name=Student",
                                                "-c", "user.email=demo@example.invalid",
                                                "-c", "commit.gpgSign=false", *args], cwd=repo)
            git("init", "-q")
            code = Path(repo) / "CourseService.java"
            code.write_text("// @Transactional\n@Transactional\n// private-text\n", encoding="utf-8")
            (Path(repo) / "CourseServiceTest.java").write_text("@Test\n", encoding="utf-8")
            git("add", ".")
            git("commit", "-qm", "module")
            git("tag", "course-v1")
            code.write_text("// new\n", encoding="utf-8")
            git("commit", "-qam", "update")
            code.write_text("redis.get(data)\n", encoding="utf-8")
            data = inspect(repo, ["Other"], ref="course-v1", focus="并发选课")
            self.assertFalse(data["candidate_sample"])
            self.assertNotIn("private-text", json.dumps(data))
            src, test = data["project"]["leads"]
            self.assertEqual((src["signals"][0]["line"], test["kind"]), (2, "test"))
            self.assertEqual(inspect(repo, path=code.name)["project"]["leads"][0]["signals"], [])

    def test_remote_query_uses_only_public_ids_and_fixes_lines_to_head(self):
        requests = []
        content = b"// it\nwatch(open, secretValue)\n"
        def api(route):
            requests.append(route)
            if route == "school/demo":
                return {"default_branch":"main", "fork":False}, False
            if "/git/trees/" in route:
                return {"tree":[blob("ui/ModalPanel.vue", size=len(content))]}, False
            if "/git/blobs/" in route:
                return {"encoding":"base64","sha":"c"*40,
                        "content":base64.b64encode(content).decode()}, False
            if "per_page=1" in route:
                return [{"sha":"a"*40}], False
            return [], False
        r = inspect_public("https://github.com/school/demo", focus="privateWord 弹窗", get=api)
        lead, = r["project"]["leads"]
        self.assertEqual(lead["signals"][0]["topic"], "component")
        self.assertEqual(lead["signals"][0]["line"], 2)
        self.assertIn("school/demo/git/blobs/"+"c"*40, requests)
        self.assertNotRegex(str(requests)+str(r), "secretValue|privateWord|弹窗")
        self.assertEqual(r["identity"], "project_only")

    def test_limits_exclusions_and_unavailable_blob(self):
        entries = [blob("src/cache"+str(i)+".js") for i in range(20)]
        entries += [blob("test/cache"+str(i)+".js") for i in range(10)]
        entries += [blob("cache.js",mode="120000"),blob("dist/cache.js"),blob("secrets/cache.js")]
        calls = []
        def read(sha):
            calls.append(sha)
            raise ValueError("unavailable")
        project = {}
        snapshot(project, entries, read, "缓存")
        self.assertTrue(project["leads_truncated"])
        self.assertEqual(len(calls), 8)
        self.assertTrue(all(p["skipped"] == "unavailable" for p in project["leads"]))
        for name in ["cache.js", "../cache.js", "dist/cache.js", "secrets/cache.js", "gone.py"]:
            with self.assertRaises(ValueError):
                snapshot({}, entries, read, path=name)
        snapshot(project, [blob("cache.js", size=240001), blob("cache_test.py", sha="bad")], read, "缓存")
        self.assertEqual(len(calls), 8)
        self.assertEqual(len(project["leads"]), 2)

    def test_exact_path_wins_and_no_hit_is_explicit(self):
        entries = [blob("ui/" + name + ".tsx") for name in ("Dialog", "Other")]
        project = {}
        snapshot(project, entries, lambda sha:b"test", "弹窗", "ui/Other.tsx")
        self.assertEqual(project["leads"][0]["path"], "ui/Other.tsx")
        snapshot(project, entries, lambda sha:b"test", "不存在")
        self.assertEqual(project["leads"], [])

    def test_generic_filename_found_from_bounded_content_sample(self):
        raw = b"# idempotency\ncheck_idempotency(order)\n"
        project = {}
        snapshot(project, [blob("src/service.py", size=len(raw))], lambda sha: raw, "幂等")
        lead, = project["leads"]
        self.assertEqual(lead["content_hit"], 2)
        self.assertEqual(lead["signals"][0]["topic"], "idempotency")
        self.assertNotIn("check_idempotency", json.dumps(project))
