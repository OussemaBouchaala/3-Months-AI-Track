"""The learner's progress, in progress.local.json (git ignores it).

The page never sends the whole file back, only the values that changed, so two open tabs or a
half-loaded page can't erase anything. The file is copied to backups/ once a day before its
first change, and if it ever becomes unreadable, the newest backup is used.
"""
import json
import shutil
import threading
from datetime import datetime
from pathlib import Path

KEEP_BACKUPS = 30


class Progress:
    def __init__(self, folder):
        folder = Path(folder)
        self.file, self.backups = folder / "progress.local.json", folder / "backups"
        self.first_version = folder / "progress.json"     # where progress lived at first; only read, never written
        self.lock = threading.Lock()

    def load(self):
        for path in (self.file, *sorted(self.backups.glob("progress-*.json"), reverse=True), self.first_version):
            try:
                return dict(json.loads(path.read_text(encoding="utf-8")))
            except FileNotFoundError:
                continue
            except (ValueError, TypeError):
                if path == self.file:
                    self.backups.mkdir(exist_ok=True)
                    path.replace(self.backups / f"unreadable-{datetime.now():%Y-%m-%d-%H%M%S}.json")
        return {}

    def update(self, changes):
        """Apply [[path, value], ...]: path is a list of keys, and the value null removes the last one."""
        with self.lock:
            data = self.load()
            for path, value in changes:
                *parents, last = path
                node = data
                for key in parents:
                    node = node.setdefault(key, {})
                if value is None:
                    node.pop(last, None)
                else:
                    node[last] = value
            self._back_up()
            draft = self.file.with_suffix(".tmp")
            draft.write_text(json.dumps(data, indent=1, ensure_ascii=False), encoding="utf-8")
            draft.replace(self.file)     # in one step, so a crash can't leave half a file

    def _back_up(self):
        copy = self.backups / f"progress-{datetime.now():%Y-%m-%d}.json"
        if self.file.exists() and not copy.exists():
            self.backups.mkdir(exist_ok=True)
            shutil.copyfile(self.file, copy)
            for old in sorted(self.backups.glob("progress-*.json"))[:-KEEP_BACKUPS]:
                old.unlink()
