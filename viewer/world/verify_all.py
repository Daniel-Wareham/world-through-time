"""Optional print audit. Reopen each binary STL in trimesh and MeshLab."""

import gzip
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT))
from verify import inspect


def audit():
    with gzip.open(ROOT / "build/world-data.json.gz") as archive:
        names = json.load(archive)["names"]
    failures = []
    # Emit a line after each file closes, allowing the next mesh to be
    # generated concurrently with the previous one's independent checks.
    with (
        tempfile.TemporaryDirectory() as folder,
        subprocess.Popen(
            ["node", HERE / "test.mjs", *sys.argv[1:]],
            env=dict(os.environ, WORLD_AUDIT=folder),
            stdout=subprocess.PIPE,
            text=True,
            cwd=ROOT,
        ) as run,
    ):
        count = 0
        for line in run.stdout:
            if not line.startswith("STL "):
                print(line.strip(), flush=True)
                continue
            idx = int(line.split()[1])
            path = Path(folder) / f"{idx}.stl"
            try:
                inspect(path)
                count += 1
            except ValueError as error:
                failures.append(names[idx])
                print("Failed", names[idx], error, flush=True)
        if run.wait():
            raise RuntimeError("The atlas build tests failed")
    print(count, "independent checks passed")
    if failures:
        raise RuntimeError(f"Check these exports: {failures}")


if __name__ == "__main__":
    audit()
