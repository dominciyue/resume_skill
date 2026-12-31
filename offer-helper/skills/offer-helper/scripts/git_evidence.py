"""List candidate commits for a confirmed Git author name in a local checkout.

Standard library only. No clone, fetch, checkout, email output or repository code.
The result is evidence for manual diff review, never an ownership verdict.
"""

import argparse
import json
import os
from pathlib import Path
import subprocess
import sys


def inspect(repo, authors, limit=300):
    names = {name.encode("utf-8") for name in authors if name.strip()}
    if not names or not 1 <= limit <= 5000:
        raise ValueError("需指定非空作者名，扫描上限为 1 到 5000。")
    root = Path(repo).resolve(strict=True)
    env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    env.update(GIT_TERMINAL_PROMPT="0", GIT_NO_LAZY_FETCH="1", GIT_OPTIONAL_LOCKS="0",
               GIT_NO_REPLACE_OBJECTS="1")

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
    # Some older Git versions ignore GIT_NO_LAZY_FETCH in partial clones.
    try:
        git("config", "--get-regexp", r"^(extensions\.partialclone|remote\..*\.promisor)$")
    except subprocess.CalledProcessError as exc:
        if exc.returncode != 1:
            raise
    else:
        raise ValueError("部分克隆可能需要联网补全对象，请改用完整的本地副本或提供 PR。")

    shallow = git("rev-parse", "--is-shallow-repository").strip() == b"true"
    head = git("rev-parse", "--verify", "HEAD").strip().decode("ascii")
    # Ask Git only for the presence of the trailer, not co-author identities.
    fmt = "%H%x00%an%x00%as%x00%P%x00%(trailers:key=Co-authored-by,keyonly,separator=%x2C)"
    data = git("log", "--no-patch", "--no-merges", "--no-decorate", "-z",
               "--format=" + fmt, "-n", str(limit + 1), head, "--")
    tokens = data.split(b"\0")[:-1]
    if len(tokens) % 5:
        raise ValueError("无法可靠解析 Git 输出。")
    entries = [tokens[i:i+5] for i in range(0, len(tokens), 5)]

    matches = []
    for sha, name, date, parents, trailers in entries[:limit]:
        if name not in names:
            continue
        if len(matches) >= 10:
            break
        commit = sha.decode("ascii")
        candidate = {"commit": commit, "date": date.decode("ascii"),
                     "coauthor_trailer": bool(trailers)}
        # A shallow boundary looks like a root commit. Its apparent 'additions'
        # could be the entire project and must never be attributed to this person.
        if shallow and not parents:
            candidate["files_unavailable"] = "shallow_boundary"
        else:
            raw = git("diff-tree", "--root", "--no-commit-id", "--no-ext-diff",
                      "--no-textconv", "--no-renames", "--name-only", "-r", "-z", commit, "--")
            paths = raw.decode("utf-8", errors="replace").split("\0")[:-1]
            candidate.update(files=paths[:20], files_truncated=len(paths) > 20)
        matches.append(candidate)
    return {
        "head": head, "scope": "non-merge commits reachable from HEAD",
        "shallow": shallow, "limit_reached": len(entries) > limit,
        "examined": min(len(entries), limit),
        "matches": sum(entry[1] in names for entry in entries[:limit]),
        "matches_with_coauthor_trailer": sum(
            entry[1] in names and bool(entry[4]) for entry in entries[:limit]
        ),
        "candidate_sample": matches,
        "note": "仅按作者显示名筛选候选。全部命中也不能推出独立开发，未命中不能排除贡献。请核对身份、共同署名与分工。",
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", type=Path, help="本地 Git 工作区根目录")
    parser.add_argument("--author", action="append", required=True, help="完整 Git 作者显示名，可重复")
    parser.add_argument("--limit", type=int, metavar="N", default=300)
    args = parser.parse_args()
    try:
        result = inspect(args.repo, args.author, args.limit)
    except ValueError as exc:
        parser.exit(2, str(exc) + "\n")
    except (OSError, subprocess.SubprocessError):
        parser.exit(2, "无法读取本地 Git 历史。请检查 Git、工作区根目录和 HEAD，或提供脱敏的 PR 片段。\n")
    sys.stdout.buffer.write((json.dumps(result, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))


if __name__ == "__main__":
    main()
