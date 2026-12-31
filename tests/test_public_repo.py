import json
import sys
import unittest
from urllib.parse import parse_qs, urlsplit

from tools.build_release import SKILL

sys.path.insert(0, str(SKILL / "scripts"))
from public_repo import inspect_public

URL = "https://github.com/example/course"
SHA = "a" * 40


class PublicTests(unittest.TestCase):
    def setUp(self):
        self.queries = []
        self.private = False
        self.state = "closed"
        self.merged = False

    def fake(self, path):
        self.queries.append(path)
        route = urlsplit(path).path
        if route == "example/course":
            return {"default_branch": "main", "fork": True, "private": self.private}, False
        if route.endswith("/pulls/12"):
            return {"head": {"sha": SHA}, "state": self.state, "merged": self.merged,
                    "commits": 270, "user": {"login":"Student"}}, False
        if "/git/trees/" in path:
            return {"truncated":True, "tree":[{"type":"blob","path":"src/main.go"}]}, False
        if route.endswith("/commits/" + SHA):
            return {"files": [{"filename":"src/main.go","additions":1,"deletions":0,
                               "patch":"@@ -3,3 +3,4 @@\n first\n+redis.get('private')\n last"}]}, False
        if route.endswith("/commits"):
            return [{"sha":SHA, "author":identity, "parents":[{}],
                     "commit":{"author":{"date":"2026-06-01T00:00:00Z"},
                               "message":"work\n\nCo-Authored-By: private@example.com"}}
                    for identity in [{"login":"Student"},None,{"login":"Teammate"}]], True
        self.fail(path)

    def test_only_linked_author_with_pr_state_and_capped_scope(self):
        data = inspect_public(URL+"/pull/12", "student", get=self.fake)
        self.assertEqual(data["matches"],1)
        self.assertTrue(data["fork"] and data["pr"]["api_capped"])
        self.assertEqual(data["pr"]["state"],"closed")
        self.assertTrue(data["project"]["tree_truncated"])
        self.assertEqual(data["unlinked_on_page"],1)
        self.assertTrue(data["candidate_sample"][0]["coauthor_trailer"])
        self.assertEqual(data["candidate_sample"][0]["changes"][0]["signals"][0]["line"],4)
        self.assertNotIn("private",json.dumps(data))
        self.merged = True
        self.assertEqual(inspect_public(URL+"/pull/12","Student",get=self.fake)["pr"]["state"],"merged")

    def test_project_only_never_returns_personal_candidates(self):
        data = inspect_public(URL + ".git", get=self.fake)
        self.assertFalse(data["candidate_sample"])
        self.assertTrue(data["project_sample"])
        self.assertTrue(data["limit_reached"])

    def test_remote_page_and_ref_pinned_to_sha(self):
        data = inspect_public(URL, "Student", ref="feature/a", limit=10, page=2, get=self.fake)
        self.assertEqual(data["page"],2)
        q = [parse_qs(urlsplit(p).query) for p in self.queries if "/commits?" in p]
        self.assertEqual(q[0]["sha"], ["feature/a"])
        self.assertEqual(q[1],{"sha":[SHA],"page":["2"],"per_page":["10"],"author":["Student"]})

    def test_reject_private_or_non_github_inputs(self):
        for url in [URL+"/pull/3/files",URL+"?secret=abc","https://github.com.evil.tld/user/repo",
                    "http://github.com/a/b","https://github.com/a/..", "file:///tmp/demo"]:
            with self.assertRaises(ValueError):
                inspect_public(url,get=self.fake)
        self.assertEqual(self.queries,[])
        self.private = True
        with self.assertRaises(ValueError):
            inspect_public(URL,get=self.fake)
        self.assertEqual(len(self.queries),1)
