"""Create an empty module from the VERIX backend module template."""

import argparse
import keyword
import re
from pathlib import Path
from shutil import copytree


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z][a-z0-9]*(?:_[a-z0-9]+)*", args.name) or keyword.iskeyword(
        args.name
    ):
        parser.error("name must be a non-keyword in lowercase snake_case")

    backend = Path(__file__).resolve().parents[1] / "apps/backend"
    destination = backend / "src/verix/modules" / args.name
    try:
        copytree(backend / "templates/module", destination)
    except FileExistsError:
        parser.error(f"module {args.name!r} already exists")
    print(f"Created {destination.relative_to(backend.parent.parent)}")


if __name__ == "__main__":
    main()
