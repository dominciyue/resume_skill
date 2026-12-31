"""Build the portable skill ZIP from an explicit allowlist (Python 3.9+)."""

import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = ROOT / "offer-helper"
SKILL = PLUGIN / "skills" / "offer-helper"
FILES = (
    "SKILL.md",
    "experience/github.md", "experience/intake.md", "experience/profile.template.md",
    "interview/behavioral.md", "interview/feedback.md", "interview/history.md",
    "interview/pressure.md", "interview/reverse-questions.md", "interview/self-intro.md",
    "references/export-guide.md", "references/resume-quality.md",
    "resume/anti-fabrication.md", "resume/checkup.md", "resume/jd-analysis.md",
    "resume/self-check.md", "resume/star-rules.md",
    "scripts/git_evidence.py", "templates/resume.html",
)


def build(output):
    output.mkdir(parents=True, exist_ok=True)
    target = output / "offer-helper.zip"
    with ZipFile(target, "w") as archive:
        for relative in (*FILES, "LICENSE"):
            base = ROOT if relative == "LICENSE" else SKILL
            path = base / relative
            if not path.resolve().is_relative_to(base.resolve()) or path.is_symlink():
                raise ValueError(f"Unexpected link: {relative}")
            # Fixed timestamps, permissions and LF produce the same bytes on Windows and Linux.
            entry = ZipInfo(f"offer-helper/{relative}")
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, path.read_text(encoding="utf-8").encode("utf-8"))
    digest = hashlib.sha256(target.read_bytes()).hexdigest()
    (output / "SHA256SUMS.txt").write_bytes(f"{digest}  {target.name}\n".encode("ascii"))
    return target


if __name__ == "__main__":
    version = json.loads((PLUGIN / ".claude-plugin/plugin.json").read_text(encoding="utf-8"))["version"]
    print(f"offer-helper v{version}: {build(ROOT / 'dist')}")
