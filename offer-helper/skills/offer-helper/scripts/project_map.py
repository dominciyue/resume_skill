"""Turn Git object metadata into small, reviewable source locations. No code output."""

from collections import Counter
from pathlib import PurePosixPath
import re

LANGUAGES = {
    ".py": "Python", ".ipynb": "Notebook", ".js": "JavaScript", ".jsx": "JSX",
    ".ts": "TypeScript", ".tsx": "TSX", ".vue": "Vue", ".svelte": "Svelte",
    ".go": "Go", ".rs": "Rust", ".java": "Java", ".kt": "Kotlin", ".swift": "Swift",
    ".c": "C", ".cc": "C++", ".cpp": "C++", ".h": "C/C++", ".sql": "SQL",
    ".dart": "Dart", ".cs": "C#", ".php": "PHP", ".rb": "Ruby", ".scala": "Scala",
    ".html": "HTML", ".css": "CSS", ".sh": "Shell", ".m": "Objective-C/MATLAB",
}
MANIFESTS = {
    "pom.xml", "build.gradle", "build.gradle.kts", "go.mod", "package.json",
    "pyproject.toml", "cargo.toml", "requirements.txt", "environment.yml",
    "dockerfile", "compose.yml", "docker-compose.yml", "cmakelists.txt", "pubspec.yaml",
}
IGNORED = {"node_modules", "vendor", "dist", "build", "target", "generated", ".next",
           "third_party", "third-party", ".venv", "venv", "__pycache__", "coverage"}
ENTRY = re.compile(r"^(main|app|server|index|manage|train|predict|inference|cli|.+application)\.", re.I)
TEST = re.compile(r"(^test[_-]|[_-]test\.|\.spec\.|\.test\.|Test\.|Tests\.)")
PRIVATE = re.compile(r"(^|/)(\.env($|\.)|\.ssh/|id_rsa|credentials?[./]|secrets?[./])|"
                     r"\.(pem|key|p12|pfx)$|@|[\x00-\x1f]", re.I)
HUNK = re.compile(rb"^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@", re.M)

# These are reading leads, not proof that a mechanism works or who designed it.
PATTERNS = [
    ("entry", "请求入口", r"@(Get|Post|Put|Request|Delete)Mapping|@\w+\.(route|get|post)\(|\b(app|router)\.(get|post|put|delete)\("),
    ("database", "数据读写", r"\b(SELECT .+ FROM|INSERT INTO|UPDATE .+ SET|DELETE FROM)\b|@(Query|Insert|Update)\b|\.findById\("),
    ("concurrency", "并发与事务", r"\b(synchronized|Mutex|atomic|compareAndSet|select_for_update|for update|@?Transactional)\b|version\s*=\s*version\s*\+"),
    ("cache", "缓存策略", r"\b(redis|RedisTemplate|StringRedisTemplate|Cacheable|lru_cache)\b|\.opsForValue\("),
    ("frontend", "界面状态与异步请求", r"\b(useEffect|watchEffect|onMounted|useState|AbortController|fetch)\s*\(|axios\."),
    ("model", "训练与验证", r"\b(train_test_split|fit_transform|DataLoader|cross_val_score|backward|predict|eval)\("),
    ("retrieval", "检索与排序", r"\b(embed_query|similarity_search|rerank|topk|knn_search|faiss|BM25Okapi)\b"),
    ("test", "自动化断言", r"\b(assert\w*|expect|pytest\.raises|it)\b|@Test\b"),
]
PATTERNS = [(key, title, re.compile(regex, re.I)) for key, title, regex in PATTERNS]


def kind(path):
    file = PurePosixPath(path)
    name = file.name.lower()
    if PRIVATE.search(path) or len(path) > 280:
        return "omitted"
    if (IGNORED.intersection(part.lower() for part in file.parts)
            or name.endswith((".min.js", ".min.css", ".lock", ".map", ".pb.go"))
            or name in {"package-lock.json", "pnpm-lock.yaml", "go.sum"}):
        return "generated"
    if name in MANIFESTS:
        return "manifest"
    if file.suffix.lower() in LANGUAGES and (TEST.search(file.name)
            or any(p.lower() in {"test", "tests", "__tests__", "spec"} for p in file.parts[:-1])):
        return "test"
    if file.suffix.lower() in LANGUAGES:
        return "source"
    if name.endswith((".md", ".rst", ".txt")):
        return "docs"
    return "other"


def inventory(paths, truncated=False):
    counts, languages, modules = Counter(), Counter(), Counter()
    refs = {k: [] for k in ("entrypoints", "manifests", "tests", "source")}
    for path in paths:
        category = kind(path)
        counts[category] += 1
        file = PurePosixPath(path)
        if category == "source":
            languages[LANGUAGES[file.suffix.lower()]] += 1
            modules[file.parts[0] if len(file.parts) > 1 else "."] += 1
            if ENTRY.search(file.name):
                refs["entrypoints"].append(path)
            refs["source"].append(path)
        if category in ("test", "manifest"):
            refs[category + "s"].append(path)
    return {
        "file_counts": dict(counts), "languages_by_source_files": dict(languages.most_common(12)),
        "top_directories_by_source_files": dict(modules.most_common(8)),
        "tree_truncated": truncated, "locations": {k: v[:6] for k, v in refs.items()},
    }


def ranges(patch):
    """Keep coordinates and fixed labels from added lines, never actual source text."""
    hunks = HUNK.findall(patch)
    signals = {}
    line = None
    for raw in patch.splitlines():
        header = HUNK.match(raw)
        if header:
            line = int(header[3])
        elif line is not None and raw.startswith((b"+", b" ")):
            if raw.startswith(b"+"):
                content = raw[1:1201].decode("utf-8", errors="replace").strip()
                if not content.startswith(("#", "//", "/*", "*", "--")):
                    for key, title, regex in PATTERNS:
                        if key not in signals and regex.search(content):
                            signals[key] = {"topic": key, "label": title, "line": line}
            line += 1
    return {
        "signals": list(signals.values()),
        "hunks": [{"before": [int(a), int(n or 1)], "after": [int(b), int(m or 1)]}
                  for a, n, b, m in hunks[:5]],
        "hunks_truncated": len(hunks) > 5,
    }


def changes(items, patch_for):
    """items are (path, added, deleted, Git-specific patch reference) tuples."""
    ranked = []
    ignored = 0
    for path, added, deleted, handle in items:
        category = kind(path)
        if category in {"omitted", "generated"}:
            ignored += 1
            continue
        ranked.append((category, path, added, deleted, handle))
    priority = ["source", "test", "manifest", "docs", "other"]
    ranked.sort(key=lambda row: (priority.index(row[0]), row[2] == 0))
    result = []
    for category, path, add, delete, handle in ranked[:20]:
        record = {"path": path, "kind": category, "added": add, "deleted": delete}
        if (len(result) < 6 and category in ("source", "test") and add is not None
                and add + delete <= 2000):
            record.update(ranges(patch_for(handle)))
        result.append(record)
    return {
        "files": [item["path"] for item in result], "changes": result,
        "files_truncated": len(ranked) > 20, "excluded": ignored,
    }
