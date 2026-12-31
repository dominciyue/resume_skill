"""Exercise the shipped CLI against local, disposable Git repositories."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from tools.build_release import SKILL


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.repo = self.root / "小组 project"
        self.repo.mkdir()
        self.env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
        self.env.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull, PYTHONUTF8="1")
        self.git("init", "-q", "-b", "main")
        self.git("config", "user.email", "private@example.com")
        self.git("config", "user.name", "Reviewer")
        self.first = self.commit("小林", "选课.md")
        self.last = self.commit("小林同学", "README.md")

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.repo, env=self.env).decode().strip()

    def commit(self, author, name):
        (self.repo / name).write_text("private-content", encoding="utf-8")
        self.git("add", "--", name)
        self.git("commit", "-qm", "private-message", "--author", f"{author} <private@example.com>")
        return self.git("rev-parse", "HEAD")

    def run_cli(self, *args, repo=None, ok=True):
        result = subprocess.run(
            [sys.executable, str(SKILL / "scripts/git_evidence.py"), str(repo or self.repo), *args],
            env=self.env, capture_output=True, encoding="utf-8", timeout=30,
        )
        self.assertNotIn("private", result.stdout + result.stderr)
        self.assertNotIn("Traceback", result.stderr)
        if ok:
            self.assertEqual(result.returncode, 0, result.stderr)
            return json.loads(result.stdout)
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(result.stdout)

    def test_older_commit_exact_author_and_no_modifications(self):
        (self.repo / "keep").write_text("other work")
        before = self.git("status", "--porcelain")
        report = self.run_cli("--author", "小林")
        self.assertEqual(report["head"], self.last)
        self.assertEqual(report["matches"], 1)
        self.assertEqual(report["examined"], 2)
        self.assertFalse(report["shallow"] or report["limit_reached"])
        self.assertEqual(report["candidate_sample"][0]["commit"], self.first)
        self.assertEqual(report["candidate_sample"][0]["files"], ["选课.md"])
        self.assertEqual(self.git("status", "--porcelain"), before)

    def test_aliases_are_literal_not_patterns(self):
        report = self.run_cli("--author", "小林", "--author", "小林同学")
        self.assertEqual(report["matches"], 2)
        self.assertEqual(self.run_cli("--author", ".*")["matches"], 0)

    def test_coauthor_flag_does_not_publish_identity_or_credit_sole_authorship(self):
        self.git("commit", "--allow-empty", "-qm", "review\n\nCo-Authored-By: private name <private@example.com>")
        report = self.run_cli("--author", "Reviewer", "--author", "小林", "--author", "小林同学")
        self.assertEqual(report["examined"], report["matches"])
        self.assertEqual(report["matches_with_coauthor_trailer"], 1)
        self.assertTrue(report["candidate_sample"][0]["coauthor_trailer"])
        self.assertFalse(report["candidate_sample"][1]["coauthor_trailer"])

    def test_truncated_history_is_disclosed(self):
        report = self.run_cli("--author", "小林", "--limit", "1")
        self.assertTrue(report["limit_reached"])
        self.assertEqual(report["matches"], 0)
        self.assertEqual(report["examined"], 1)

    def test_shallow_boundary_cannot_claim_all_files(self):
        copy = self.root / "shallow"
        self.git("clone", "-q", "--no-local", "--depth", "1", str(self.repo), str(copy))
        report = self.run_cli("--author", "小林同学", repo=copy)
        self.assertTrue(report["shallow"])
        self.assertEqual(report["candidate_sample"][0]["files_unavailable"], "shallow_boundary")
        self.assertNotIn("files", report["candidate_sample"][0])
        self.assertEqual(self.run_cli("--author", "小林", repo=copy)["matches"], 0)

    def test_merge_does_not_credit_merger_with_feature(self):
        self.git("switch", "-qc", "feature")
        self.commit("Other", "feature")
        self.git("switch", "-q", "main")
        self.git("merge", "--no-ff", "-qm", "merge", "feature")
        report = self.run_cli("--author", "Reviewer")
        self.assertEqual(report["examined"], 3)
        self.assertEqual(report["matches"], 0)

    def test_sample_limit_does_not_hide_match_count(self):
        for n in range(10):
            self.commit("小林", f"sample{n}")
        report = self.run_cli("--author", "小林")
        self.assertEqual(report["matches"], 11)
        self.assertEqual(len(report["candidate_sample"]), 10)

    def test_invalid_and_partial_inputs_stop_cleanly(self):
        self.run_cli("--author", "a", repo=self.root, ok=False)
        self.run_cli("--author", " ", ok=False)
        self.run_cli("--author", "a", "--limit", "5001", ok=False)
        child = self.repo / "not-a-repo"
        child.mkdir()
        self.run_cli("--author", "a", repo=child, ok=False)
        self.git("config", "remote.origin.promisor", "true")
        self.run_cli("--author", "a", ok=False)
