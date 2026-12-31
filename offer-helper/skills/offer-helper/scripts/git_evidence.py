"""Review a local Git checkout or an explicit public github.com repository / PR URL."""

import argparse
from collections import defaultdict
import json
import os
from pathlib import Path
import re
import subprocess
import sys

sys.dont_write_bytecode = True
from project_map import changes, inventory, snapshot


def inspect(repo, authors=(), limit=300, ref="HEAD", base=None, offset=0, focus="", path=""):
    names = {name.encode("utf-8") for name in authors if name.strip()}
    if (authors and not names) or not 1 <= limit <= 5000 or offset < 0:
        raise ValueError("作者名不能为空，扫描上限为 1 到 5000，偏移量不得为负。")
    root = Path(repo).resolve(strict=True)
    env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    env.update(GIT_TERMINAL_PROMPT="0", GIT_NO_LAZY_FETCH="1", GIT_OPTIONAL_LOCKS="0",
               GIT_NO_REPLACE_OBJECTS="1", GIT_LITERAL_PATHSPECS="1")

    def git(*args):
        return subprocess.run(
            ["git", "--no-pager", "-c", "log.showSignature=false", *args],
            cwd=root, env=env, check=True, stdout=subprocess.PIPE,
            stderr=subprocess.PIPE, timeout=25,
        ).stdout

    if not root.is_dir() or git("rev-parse", "--show-prefix").rstrip(b"\r\n"):
        raise ValueError("请指定 Git 工作区的根目录。")
    if git("rev-parse", "--is-inside-work-tree").strip() != b"true":
        raise ValueError("需要普通 Git 工作区。")
    try:
        git("config", "--get-regexp", r"^(extensions\.partialclone|remote\..*\.promisor)$")
    except subprocess.CalledProcessError as exc:
        if exc.returncode != 1:
            raise
    else:
        raise ValueError("部分克隆可能需要联网补全对象，请改用完整的本地副本或提供 PR。")

    def resolve(name):
        if not re.fullmatch(r"[\w][\w./-]{0,199}", name) or ".." in name:
            raise ValueError("请使用单个分支、标签或提交 SHA。")
        return git("rev-parse", "--verify", "--end-of-options", name + "^{commit}").strip().decode("ascii")

    def changed(commit):
        opts = ["--no-ext-diff", "--no-textconv", "--no-renames"]
        stats = git("diff-tree", "--root", "--no-commit-id", "--numstat", "-r", "-z",
                    *opts, commit, "--")

        def paths():
            for line in stats.split(b"\0")[:-1]:
                add, delete, path = line.split(b"\t", 2)
                yield (path.decode("utf-8", errors="replace"),
                       int(add) if add.isdigit() else None, int(delete) if delete.isdigit() else None,
                       path.decode("utf-8", errors="replace"))

        def patch(path):
            return git("show", "--format=", "--no-color", "--unified=0", *opts, commit, "--", path)

        return changes(paths(), patch)

    shallow = git("rev-parse", "--is-shallow-repository").strip() == b"true"
    head = resolve(ref)
    boundary = resolve(base) if base else None
    revision = f"{boundary}..{head}" if boundary else head
    if focus or path:
        entries = []
        for record in git("ls-tree", "-rlz", head, "--").split(b"\0")[:-1]:
            meta, name = record.split(b"\t", 1)
            mode, obj, sha, size = meta.decode("ascii").split()
            if obj == "blob":
                entries.append({"mode": mode, "sha": sha, "size": int(size) if size.isdigit() else None,
                                "path": name.decode("utf-8", errors="replace")})
        project = inventory(e["path"] for e in entries)
        snapshot(project, entries, lambda sha: git("cat-file", "blob", sha), focus, path)
    else:
        tree = git("ls-tree", "-r", "-z", "--name-only", head, "--")
        project = inventory(tree.decode("utf-8", errors="replace").split("\0")[:-1])
    # Emails are used only to detect collisions and never emitted, even in hashed form.
    fmt = "%H%x00%an%x00%as%x00%P%x00%(trailers:key=Co-authored-by,keyonly,separator=%x2C)%x00%ae"
    data = git("log", "--no-patch", "--no-merges", "--no-decorate", "-z",
               "--format=" + fmt, "-n", str(limit + 1), revision, "--")
    tokens = data.split(b"\0")[:-1]
    if len(tokens) % 6:
        raise ValueError("无法可靠解析 Git 输出。")
    entries = [tokens[i:i+6] for i in range(0, len(tokens), 6)]
    matches = [row for row in entries[:limit] if row[1] in names]
    identities = defaultdict(set)
    for row in matches:
        identities[row[1]].add(row[5].strip().lower())

    # Unattributed samples help a student locate the implementation before confirming identity.
    pool, batch = (matches, 10) if names else (entries[:limit], 3)
    sample = []
    for sha, name, date, parents, trailers, _ in pool[offset:offset+batch]:
        commit = sha.decode("ascii")
        candidate = {"commit": commit, "date": date.decode("ascii"),
                     "coauthor_trailer": bool(trailers),
                     "ambiguous_name": len(identities[name]) > 1}
        # A shallow boundary is not a new project, even if Git presents it as a root.
        if shallow and not parents:
            candidate["files_unavailable"] = "shallow_boundary"
        else:
            candidate.update(changed(commit))
        sample.append(candidate)
    return {
        "schema": "offer-project/1", "head": head, "ref": ref, "base": boundary,
        "scope": "non-merge commits reachable from ref, excluding base history" if base
                 else "non-merge commits reachable from ref",
        "identity": "display_name" if names else "project_only",
        "project": project, "shallow": shallow, "limit_reached": len(entries) > limit,
        "examined": min(len(entries), limit), "matches": len(matches),
        "matches_with_coauthor_trailer": sum(bool(row[4]) for row in matches),
        "ambiguous_name": any(len(group) > 1 for group in identities.values()),
        "candidate_sample": sample if names else [], "project_sample": [] if names else sample,
        "offset": offset, "next_offset": offset + batch if len(pool) > offset + batch else None,
        "note": "只列项目事实和候选改动。作者名、仓库所有权、改动行数不能证明个人职责或独立开发。",
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", help="工作区根目录或公开 https://github.com/owner/repo[/pull/N]")
    parser.add_argument("--author", action="append", default=[], help="本地 Git 完整作者显示名，可重复")
    parser.add_argument("--login", help="公开仓库的 GitHub 账号")
    parser.add_argument("--gh", action="store_true", help="明确使用本机已登录的 GitHub CLI 读取公开项目")
    parser.add_argument("--ref", help="版本、分支或标签，默认当前 HEAD 或远程默认分支")
    parser.add_argument("--base", help="排除该版本可达的历史，仅限本地")
    parser.add_argument("--limit", type=int, help="本地默认检查 300 条，公开 API 每页默认 30 条")
    parser.add_argument("--offset", type=int, default=0, help="本地命中列表偏移，或 API 每页候选偏移")
    parser.add_argument("--page", type=int, default=1, help="GitHub API 页码")
    parser.add_argument("--project", help="用于核对导入目标的简短项目代号，不传给 GitHub")
    parser.add_argument("--focus", default="", help="在选定版本按技术关键词匹配实现与测试，最多读 8 个文件")
    parser.add_argument("--path", default="", help="优先核对指定版本中的源文件相对路径")
    args = parser.parse_args()
    try:
        if args.project is not None and (not re.fullmatch(r"[\w][\w .-]{0,49}", args.project)
                or re.search(r"1[3-9]\d{9}", args.project)):
            raise ValueError("请用 50 字以内的项目代号，限文字、数字、空格、点、下划线或短横线，不含个人信息。")
        if "://" in args.repo:
            if args.author or args.base:
                raise ValueError("公开链接按 GitHub 账号筛选，请使用 --login，或省略以只看项目。")
            from public_repo import fetch, fetch_gh, inspect_public
            result = inspect_public(args.repo, args.login, args.ref,
                                    30 if args.limit is None else args.limit, args.page, args.offset,
                                    fetch_gh if args.gh else fetch, args.focus, args.path)
        else:
            if args.login or args.gh or args.page != 1:
                raise ValueError("本地仓库请用 --author 和 --offset。")
            result = inspect(args.repo, args.author, 300 if args.limit is None else args.limit,
                             args.ref or "HEAD", args.base, args.offset, args.focus, args.path)
        if args.project:
            result["project_id"] = args.project.strip()
        sys.stdout.buffer.write((json.dumps(result, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))
    except ValueError as exc:
        parser.exit(2, str(exc) + "\n")
    except (OSError, subprocess.SubprocessError):
        parser.exit(2, "无法读取 Git 记录。请检查工作区、提交范围或网络，也可以提供脱敏 PR 片段。\n")


if __name__ == "__main__":
    main()
