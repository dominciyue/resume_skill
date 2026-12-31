"""Bounded, anonymous GitHub REST reads for an explicitly supplied public repository."""

import base64
import json
import re
import subprocess
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode
from urllib.request import build_opener, HTTPRedirectHandler, Request

from project_map import changes, inventory, snapshot

LINK = re.compile(r"https://github\.com/([\w-]{1,39})/([\w.-]{1,100}?)(?:\.git)?(?:/pull/([1-9]\d{0,9}))?/?", re.ASCII)
SHA = re.compile(r"[0-9a-f]{40}")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch(endpoint):
    req = Request("https://api.github.com/repos/" + endpoint,
                  headers={"Accept": "application/vnd.github+json", "User-Agent": "offer-helper"})
    try:
        with build_opener(NoRedirect).open(req, timeout=12) as response:
            data = response.read(8_000_001)
            if len(data) > 8_000_000:
                raise ValueError("公开响应太大，请用本地仓库或单个 PR。")
            return json.loads(data), 'rel="next"' in response.headers.get("Link", "")
    except HTTPError as exc:
        raise ValueError(f"GitHub HTTP {exc.code}。请检查公开地址、访问额度或改用本地副本。") from None
    except (URLError, TimeoutError, json.JSONDecodeError):
        raise ValueError("无法读取公开 GitHub 数据，可使用本地副本或脱敏 PR。") from None


def fetch_gh(endpoint):
    """Opt-in use of the user's GitHub CLI. No token parsing or token output."""
    proc = subprocess.run(["gh", "api", "--hostname", "github.com", "--include",
                           "/repos/" + endpoint], stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, timeout=25)
    if proc.returncode:
        raise ValueError("GitHub CLI 查询失败，请检查公开地址、登录状态或访问额度。")
    headers, _, body = proc.stdout.replace(b"\r\n", b"\n").partition(b"\n\n")
    if len(body) > 8_000_000:
        raise ValueError("响应过大，请改用本地仓库。")
    return json.loads(body), b'rel="next"' in headers


def inspect_public(url, login=None, ref=None, limit=30, page=1, offset=0, get=fetch, focus="", path=""):
    match = LINK.fullmatch(url)
    if not match or match[2] in {".", ".."}:
        raise ValueError("只接受公开 GitHub 仓库或 /pull/编号 的完整 HTTPS 地址。")
    if login is not None and not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9-]{0,38}", login):
        raise ValueError("请使用 GitHub 登录名，不要输入邮箱。")
    if (not 1 <= page <= 1000 or not 1 <= limit <= 100 or offset < 0
            or (ref and (match[3] or not re.fullmatch(r"[\w][\w./-]{0,199}", ref) or ".." in ref))):
        raise ValueError("检查分页或 ref。PR 版本由链接指定，每页 1 到 100 条。")
    repo = f"{match[1]}/{match[2]}"
    pr = match[3]

    def api(path):
        return get(repo + path)

    info, _ = api("")
    if info.get("private") or info.get("visibility", "public") != "public":
        raise ValueError("在线模式仅核对公开项目。私有项目请在获准的本地副本中处理。")
    branch = ref or info["default_branch"]
    meta = {}
    params = {"page": page, "per_page": limit}
    if pr:
        item, _ = api("/pulls/" + pr)
        head = item["head"]["sha"]
        meta = {"number": int(pr), "state": "merged" if item["merged"] else item["state"],
                "commits": item["commits"], "api_capped": item["commits"] > 250,
                "opened_by_login": bool(login and (item.get("user") or {}).get("login", "").lower() == login.lower())}
        commits_path = "/pulls/" + pr + "/commits"
    else:
        newest, _ = api("/commits?" + urlencode({"sha": branch, "per_page": 1}))
        if not newest:
            raise ValueError("当前分支没有提交。")
        head = newest[0]["sha"]
        commits_path = "/commits"
        params["sha"] = head
        if login:
            params["author"] = login
    if not SHA.fullmatch(head):
        raise ValueError("无法确定 GitHub 版本。")
    tree, _ = api("/git/trees/" + quote(head) + "?recursive=1")
    project = inventory((entry["path"] for entry in tree["tree"] if entry["type"] == "blob"),
                        bool(tree.get("truncated")))
    if focus or path:
        def read_blob(sha):
            result, _ = api("/git/blobs/" + sha)
            if result.get("encoding") != "base64" or result.get("sha") != sha:
                raise ValueError("快照内容不可用。")
            return base64.b64decode("".join(result["content"].split()), validate=True)

        snapshot(project, (e for e in tree["tree"] if e["type"] == "blob"), read_blob, focus, path)
    commits, more = api(commits_path + "?" + urlencode(params))
    nonmerge = [row for row in commits if len(row["parents"]) < 2]
    selected = [row for row in nonmerge if login and
                (row.get("author") or {}).get("login", "").lower() == login.lower()]
    # No matching identity: report project changes separately, never credit them to a person.
    candidates = selected if login else nonmerge
    sample = []
    for row in candidates[offset:offset+3]:
        sha = row["sha"]
        if not SHA.fullmatch(sha):
            raise ValueError("无效的提交 ID。")
        detail, more_files = api("/commits/" + sha)
        files = detail.get("files", [])
        evidence = changes(((file["filename"], file.get("additions"), file.get("deletions"),
                             file.get("patch") or "") for file in files), lambda patch: patch.encode())
        evidence["files_truncated"] |= more_files
        sample.append({
            **evidence, "commit": sha, "date": row["commit"]["author"]["date"][:10],
            "url": f"https://github.com/{repo}/commit/{sha}",
            "coauthor_trailer": bool(re.search(r"(?im)^co-authored-by:", row["commit"]["message"])),
        })
    return {
        "schema": "offer-project/1", "repo": repo, "head": head,
        "ref": "PR #" + pr if pr else branch, "pr": meta, "fork": bool(info["fork"]),
        "identity": "github_login" if login else "project_only",
        "scope": "GitHub API page, excluding merges from samples",
        "page": page, "examined": len(commits), "limit_reached": more,
        "unlinked_on_page": sum(not row.get("author") for row in nonmerge),
        "matches": len(selected), "candidate_sample": sample if login else [],
        "project_sample": [] if login else sample,
        "offset": offset, "next_offset": offset + 3 if len(candidates) > offset + 3 else None,
        "project": project,
        "note": "仅当前页。PR 发起人、关联账号和个人分工是三个不同问题。未关联账号的提交可用本地显示名核对。",
    }
