"""Validate one Conventional Commits subject per input line."""

import re
import sys
from pathlib import Path

SUBJECT = re.compile(
    r"(?:build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)"
    r"(?:\([\w./-]+\))?!?: \S.*"
)


def main() -> int:
    if len(sys.argv) == 2:
        lines = Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()[:1]
    else:
        lines = sys.stdin.read().splitlines()
    for line in lines or [""]:
        if not SUBJECT.fullmatch(line):
            print(
                "Expected a Conventional Commit subject such as 'fix(api): handle timeout'.",
                file=sys.stderr,
            )
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
