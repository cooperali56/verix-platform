"""Remove generated CI credentials from archived Compose output."""

import sys
from pathlib import Path

passwords = [
    value
    for line in Path(sys.argv[1]).read_text().splitlines()
    for key, _, value in [line.partition("=")]
    if key.endswith(("PASSWORD", "_PASS", "_SIGNING_KEY")) and value
]
for line in sys.stdin:
    for password in passwords:
        line = line.replace(password, "[REDACTED]")
    sys.stdout.write(line)
