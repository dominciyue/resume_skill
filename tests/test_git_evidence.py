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

    def test_feature_only_range_does_not_change_current_branch(self):
        self.git("switch", "-qc", "feature/course")
        (self.repo / "src").mkdir()
        (self.repo / "src/main.py").write_text(
            "# Redis\n@app.get('/lookup')\ndef read():\n    return redis.get('private')\n",
            encoding="utf-8")
        self.git("add", ".")
        self.git("commit", "-qm", "feat")
        self.git("switch", "-q", "main")
        report = self.run_cli("--author", "Reviewer", "--base", "main", "--ref", "feature/course")
        self.assertEqual(report["examined"], 1)
        self.assertEqual(report["base"], self.last)
        self.assertEqual(self.git("branch", "--show-current"), "main")
        self.assertEqual(report["project"]["locations"]["entrypoints"], ["src/main.py"])
        change = report["candidate_sample"][0]["changes"][0]
        self.assertEqual(change["added"], 4)
        self.assertEqual([(i["topic"], i["line"]) for i in change["signals"]],
                         [("entry", 2), ("cache", 4)])
        self.assertEqual(change["hunks"][0]["after"], [1, 4])

    def test_same_name_with_different_emails_remains_unresolved(self):
        self.git("commit", "--allow-empty", "-qm", "new", "--author", "小林 <private2@example.com>")
        report = self.run_cli("--author", "小林")
        self.assertTrue(report["ambiguous_name"])
        self.assertEqual(report["matches"], 2)
        self.assertTrue(all(row["ambiguous_name"] for row in report["candidate_sample"]))

    def test_project_only_excludes_credentials_and_build_outputs(self):
        (self.repo / "vendor").mkdir()
        for path in ("vendor/bundle.js", ".env", "real.ts", "real.test.ts", "package.json"):
            (self.repo / path).write_text("private-content")
        self.git("add", "-f", ".")
        self.git("commit", "-qm", "demo")
        report = self.run_cli()
        self.assertEqual(report["identity"], "project_only")
        self.assertFalse(report["candidate_sample"])
        self.assertEqual(report["project_sample"][0]["excluded"], 2)
        self.assertEqual(report["matches"], 0)
        self.assertEqual(report["project"]["locations"]["tests"], ["real.test.ts"])
        self.assertEqual(report["project"]["locations"]["manifests"], ["package.json"])
        evidence = self.run_cli("--author", "Reviewer")["candidate_sample"][0]
        self.assertEqual(evidence["excluded"], 2)
        self.assertEqual(set(evidence["files"]), {"real.ts", "real.test.ts", "package.json"})

    def test_unattributed_changes_paginate_separately_from_personal_matches(self):
        self.commit("Other", "design.txt")
        self.commit("Other", "main.py")
        report = self.run_cli()
        self.assertEqual(report["next_offset"], 3)
        self.assertEqual(len(report["project_sample"]), 3)
        more = self.run_cli("--offset", "3")
        self.assertEqual(more["project_sample"][0]["commit"], self.first)
        self.assertIsNone(more["next_offset"])
        self.assertFalse(self.run_cli("--author", "Unmatched")["project_sample"])

    def test_depth_two_discloses_shallow_parent_and_real_change(self):
        copy = self.root / "depth2"
        self.commit("小林", "latest.py")
        self.git("clone", "-q", "--no-local", "--depth", "2", str(self.repo), str(copy))
        data = self.run_cli("--author", "小林", "--author", "小林同学", repo=copy)
        self.assertTrue(data["shallow"])
        self.assertEqual(data["candidate_sample"][0]["files"], ["latest.py"])
        self.assertEqual(data["candidate_sample"][1]["files_unavailable"], "shallow_boundary")

    def test_ref_and_offset_validation(self):
        for flag in ("--tags", "main..feature", ":/pattern"):
            self.run_cli("--ref=" + flag, ok=False)
        self.run_cli("--offset=-1", ok=False)
        self.assertFalse(self.run_cli("--author", "小林", "--offset", "1")["candidate_sample"])
        self.run_cli("--login", "x", ok=False)

    def test_project_id_is_explicit_and_never_a_local_path(self):
        self.assertEqual(self.run_cli("--project", "选课 A")["project_id"], "选课 A")
        self.assertNotIn("project_id", self.run_cli())
        for value in ("", "user@example.com", "C:\\Users\\student", "13812345678"):
            self.run_cli("--project", value, ok=False)
