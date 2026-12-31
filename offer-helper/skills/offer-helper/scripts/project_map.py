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
    ("idempotency", "重复请求与去重", r"idempoten|dedup|(?:find|get|by)(?:\w{0,15})(?:msg|request|order|message)_?id|on conflict|insert ignore"),
    ("cacheLoad", "并发加载", r"single_?flight|computeIfAbsent|putIfAbsent|CompletableFuture|in_?flight|\.DoChan\("),
    ("component", "组件状态与时序", r"\b(?:watch|onUnmounted|setTimeout|clearTimeout|onBeforeUnmount|defineExpose|useImperativeHandle)\s*\(|<dialog\b"),
    ("rendering", "服务端数据与渲染", r"getServerSideProps|useAsyncData|useFetch\(|asyncData\(|process\.server|import\.meta\.server"),
    ("media", "音视频与相机", r"MediaPlayer|MediaRecorder|VideoCapture|CameraManager|AudioRecord|MediaCodec|ACTION_IMAGE_CAPTURE|BitmapFactory\.decode|takePhotoIntent"),
    ("model", "模型数据与预测汇总", r"\bread_csv\(|majority[_]?vote\(|\bVotingClassifier\("),
    ("entry", "请求入口", r"@(Get|Post|Put|Request|Delete)Mapping|@\w+\.(route|get|post)\(|\b(app|router)\.(get|post|put|delete)\("),
    ("database", "数据读写", r"\b(SELECT .+ FROM|INSERT INTO|UPDATE .+ SET|DELETE FROM)\b|@(Query|Insert|Update)\b|\.findById\("),
    ("concurrency", "并发与事务", r"\b(synchronized|Mutex|atomic|compareAndSet|select_for_update|for update|Transactional)\b|\.Lock\w*\(|version\s*=\s*version\s*\+"),
    ("cache", "缓存策略", r"\b(redis|RedisTemplate|StringRedisTemplate|Cacheable|lru_cache)\b|\.opsForValue\("),
    ("frontend", "界面状态与异步请求", r"\b(useEffect|watchEffect|onMounted|useState|AbortController|fetch)\s*\(|axios\."),
    ("model", "训练与验证", r"\b(train_test_split|fit_transform|DataLoader|cross_val_score|backward|predict|eval)\("),
    ("retrieval", "检索与排序", r"\b(embed_query|similarity_search|rerank|topk|knn_search|faiss|BM25Okapi)\b"),
    ("test", "测试或断言", r"\bassert\b|\b(?:assert\w+|expect|pytest\.raises|it)\s*\(|@Test\b|func Test\w+\("),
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


def collect_signals(signals, raw, line):
    content = raw[:1200].decode("utf-8", errors="replace").strip()
    if not content.startswith(("#", "//", "/*", "*", "--", "package ", "import ", "from ")):
        for key, title, regex in PATTERNS:
            if key not in signals and regex.search(content):
                signals[key] = {"topic": key, "label": title, "line": line}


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
                collect_signals(signals, raw[1:], line)
            line += 1
    return {
        "signals": list(signals.values()),
        "hunks": [{"before": [int(a), int(n or 1)], "after": [int(b), int(m or 1)]}
                  for a, n, b, m in hunks[:5]],
        "hunks_truncated": len(hunks) > 5,
    }


# Local query expansion. Only matched Git blob IDs can leave this process.
VOCABULARY = [
    ("交易|结算|转账", "trade trading transaction settle transfer"),
    ("支付|下单|订单", "payment order checkout"),
    ("幂等|去重|重放", "idempotent idempotency dedup replay"),
    ("并发|并行|同步|请求合并|击穿|同一?键|同一?key", "concurrent concurrency sync singleflight inflight"),
    ("锁|互斥", "lock mutex"),
    ("缓存|加载", "cache loader loading"),
    ("弹窗|对话框|弹层", "dialog modal popup"),
    ("表单|输入框", "form input"),
    ("选课|选修|课程", "course enroll selection"),
    ("文章|详情页|目录", "article post detail toc markdown"),
    ("页面|详情页", "page pages view views"),
    ("服务端渲染|ssr", "server ssr nuxt"),
    ("天气|预报", "weather forecast"),
    ("相机|拍照|视频|音频", "camera photo video audio media"),
    ("语音|识别|分类", "speech voice recogn recognition classify classifier"),
    ("模型|训练|评估|推理", "model train eval inference predict"),
    ("投票|集成学习", "majority vote voting ensemble"),
    ("向量|检索|召回|排序", "vector retrieval search recall rank"),
    ("登录|用户", "login user auth"),
    ("路由|接口", "router route controller api"),
]


def tokens(value):
    split = re.sub("([A-Z]+)([A-Z][a-z])", r"\1 \2", value)
    split = re.sub("([a-z])([A-Z0-9])", r"\1 \2", split).lower()
    return set(re.findall(r"[a-z][a-z0-9]+|[\u4e00-\u9fff]{2,}", split))


def snapshot(project, entries, read_blob, focus="", path=""):
    """Find source and test locations across the selected tree, independently of attribution."""
    if len(focus) > 240 or len(path) > 280 or (focus and not focus.strip()):
        raise ValueError("请使用 240 字以内的技术关键词或 280 字以内的仓库相对路径。")
    terms = tokens(focus)
    for pattern, words in VOCABULARY:
        if re.search(pattern, focus, re.I):
            terms.update(words.split())
    if focus and not terms:
        raise ValueError("请提供具体模块名或技术关键词。")
    if path and (path.startswith("/") or "\\" in path or ".." in path.split("/") or kind(path) not in ("source", "test")):
        raise ValueError("请提供仓库内非敏感的源文件或测试文件相对路径。")
    if path:
        terms.update(tokens(PurePosixPath(path).stem) - {"index", "main", "test", "spec"})
    ranked = {"source": [], "test": []}
    fallback = {"source": [], "test": []}
    for entry in entries:
        name = entry["path"]
        category = kind(name)
        if category not in ranked or entry.get("mode") not in ("100644", "100755"):
            continue
        file = PurePosixPath(name)
        stem = re.sub(r"(^test[_-]|[._-]?(?:test|spec)s?$)", "", file.stem, flags=re.I)
        direct = tokens(stem)
        parent = tokens(file.parent.name)
        score = (9 * len(terms & direct) + 6 * len(terms & parent)
                 + 4 * len(terms & tokens(str(file.parent.parent))))
        if score and direct & {"bench", "benchmark", "example", "demo"}:
            score = max(1, score - 8)
        if path and name == path:
            score += 10000
        if score:
            ranked[category].append((-score, len(name), name, entry))
        elif focus and not path:
            fallback[category].append((0, len(name), name, entry))
    for group in ranked.values():
        group.sort(key=lambda row: row[:3])
    if path and not any(group and group[0][2] == path for group in ranked.values()):
        raise ValueError("该版本未找到指定常规源文件，请核对路径或目录截断标记。")
    project["leads"] = []
    chosen = []
    for category, limit in (("source", 5), ("test", 3)):
        # Use spare reads for generic file names. A fallback is shown only on a content hit.
        fallback[category].sort(key=lambda row: (not ENTRY.search(PurePosixPath(row[2]).name), row[1], row[2]))
        chosen.extend((ranked[category] + fallback[category])[:limit])
    project["leads_truncated"] = len(chosen) < sum(map(len, ranked.values())) + sum(map(len, fallback.values()))
    project["snapshot_files_checked"] = 0
    for score, _, name, entry in sorted(chosen, key=lambda row: row[2] != path):
        item = {"path": name, "kind": kind(name), "signals": []}
        if score:
            project["leads"].append(item)
        size = entry.get("size")
        if not isinstance(size, int) or not 0 <= size <= 240000 or not re.fullmatch(
                r"(?:[a-f0-9]{40}|[a-f0-9]{64})", entry.get("sha", "")):
            item["skipped"] = "size_or_metadata"
            continue
        try:
            blob = read_blob(entry["sha"])
        except (OSError, ValueError):
            item["skipped"] = "unavailable"
            continue
        if len(blob) != size or b"\0" in blob:
            item["skipped"] = "binary_or_size"
            continue
        project["snapshot_files_checked"] += 1
        signals = {}
        hit = None
        for line, raw in enumerate(blob.split(b"\n"), 1):
            collect_signals(signals, raw, line)
            if not score and not hit and raw.strip() and not raw.lstrip().startswith((b"#", b"//", b"/*", b"*", b"--")):
                if terms & tokens(raw[:1200].decode("utf-8", errors="replace")):
                    hit = line
        if not score and hit:
            item["content_hit"] = hit
            if not any(s["line"] == hit for s in signals.values()):
                item["signals"].append({"topic": "architecture", "line": hit, "label": "关键词匹配"})
            project["leads"].append(item)
        item["signals"].extend(signals.values())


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
