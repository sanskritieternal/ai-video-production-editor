"""Makes frozen/mutations.json: what tools/check_project.py (the generator folder's checker) says about the unbroken fixture projects and about
every deliberate breakage of them (the lines that appear or disappear compared with the unbroken project).

Run it by hand when the Python checker changes or a fixture changes:   python -B src/scriptgen/checker/mutationsFreeze.py
It needs the generator folder (D:\\AI Video Production Editor Script Generator Main Files, or the folder in GENERATOR_FOLDER).

The breakages themselves (the "edits" of each entry) are kept as they are in frozen/mutations.json; only the answers are made again.
With --speaker-name it first moves the fixtures and the breakages from the old speaker line `voiceCharacterId: CH-X` to the current
`voiceCharacterName: <the character's name>` (GEN-048), the way the generator folder did for its own projects.
"""
import json
import os
import re
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
GENERATOR = Path(os.environ.get("GENERATOR_FOLDER", r"D:\AI Video Production Editor Script Generator Main Files"))
sys.path.insert(0, str(GENERATOR / "tools"))
import check_project as cp  # noqa: E402

FILES = {"brief": "1_Brief.md", "research": "2_Research.md", "bible": "3_Production_Bible.md", "script": "4_Script.txt",
         "shots": "5_Shots.md", "youtube": "Extras/YouTube_Metadata.md"}
FROZEN = HERE / "frozen" / "mutations.json"


def read(path):
    with open(path, encoding="utf-8", newline="") as handle:
        return handle.read()


def load(base):
    out = {}
    for key, rel in FILES.items():
        path = HERE / "fixtures" / base / rel
        if path.exists():
            out[key] = re.sub(r"\r\n?", "\n", read(path))
    return out


def character_names(bible):
    """id -> name of every character block in section 7 of the bible."""
    names = {}
    for block in re.findall(r"```\n(id: .*?)```", bible, re.S):
        fields = dict(re.findall(r"^([A-Za-z]+):\s*(.*)$", block, re.M))
        if fields.get("id"):
            names[fields["id"].strip()] = fields.get("name", "").strip()
    return names


def move_fixtures_to_names():
    """Rewrite `voiceCharacterId: CH-X` in the fixtures' shots as `voiceCharacterName: <name>`; returns the id -> name maps."""
    maps = {}
    for base in ("juno", "makar"):
        names = character_names(load(base)["bible"])
        maps[base] = names
        path = HERE / "fixtures" / base / "5_Shots.md"

        def swap(match, names=names):
            value = match.group(1)
            return f"voiceCharacterName:{(' ' + names[value]) if value else ''}{match.group(2)}"

        text = re.sub(r"^voiceCharacterId:[ \t]*(\S*)([ \t]*\r?)$", swap, read(path), flags=re.M)
        with open(path, "w", encoding="utf-8", newline="") as handle:
            handle.write(text)
    return maps


UNKNOWN = {"CH-NOBODY": "Nobody", "ENV-ROOM": "Room"}


def move_edits_to_names(frozen, maps):
    for mu in frozen["mutations"]:
        for edit in mu["edits"]:
            if edit.get("op") == "setField" and edit.get("key") == "voiceCharacterId":
                edit["key"] = "voiceCharacterName"
                value = edit["value"]
                if value:
                    edit["value"] = maps[mu["base"]].get(value) or UNKNOWN.get(value, value)
        mu["id"] = mu["id"].replace("voiceCharacterId", "voiceCharacterName")


def block_range(lines, block):
    if "shot" in block:
        start = next((i for i, l in enumerate(lines) if l.startswith(f"### Shot {block['shot']} ")), -1)
        end = next((i for i, l in enumerate(lines) if i > start and l.startswith("### Shot ")), -1)
        return start, (len(lines) if end < 0 else end)
    start = next((i for i, l in enumerate(lines) if l == f"id: {block['charId']}"), -1)
    end = next((i for i, l in enumerate(lines) if i > start and l.startswith("```")), -1)
    return start, (len(lines) if end < 0 else end)


def apply_edit(files, edit):
    text = files[edit["file"]]
    op = edit["op"]
    if op == "clear":
        files[edit["file"]] = ""
    elif op == "replaceAll":
        assert edit["find"] in text, f"not found: {edit['find'][:40]}"
        files[edit["file"]] = text.replace(edit["find"], edit["replace"])
    elif op == "replace":
        assert edit["find"] in text, f"not found: {edit['find'][:40]}"
        files[edit["file"]] = text.replace(edit["find"], edit["replace"], 1)
    else:
        lines = text.split("\n")
        start, end = block_range(lines, edit["block"])
        assert start >= 0, "block not found"
        key, value = edit["key"], edit["value"]
        idx = next((i for i in range(start, end) if lines[i].startswith(f"{key}:")), -1)
        line = None if value is None else (f"{key}: {value}" if value != "" else f"{key}:")
        if idx >= 0:
            j = idx + 1
            while j < end and lines[j][:1] in (" ", "\t"):
                j += 1
            lines[idx:j] = [] if line is None else [line]
        elif line is not None:
            k = end
            while k > start + 1 and lines[k - 1].strip() == "":
                k -= 1
            lines.insert(k, line)
        files[edit["file"]] = "\n".join(lines)


def check(files):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "Extras").mkdir()
        for key, text in files.items():
            with open(root / FILES[key], "w", encoding="utf-8", newline="") as handle:
                handle.write(text)
        return cp.check(root)


def delta(now, before):
    def count(items):
        counts = {}
        for item in items:
            counts[item] = counts.get(item, 0) + 1
        return counts
    a, b = count(now), count(before)
    add = [k for k, n in a.items() for _ in range(n - b.get(k, 0))]
    gone = [k for k, n in b.items() for _ in range(n - a.get(k, 0))]
    return sorted(add), sorted(gone)


def main():
    frozen = json.loads(read(FROZEN))
    if "--speaker-name" in sys.argv:
        maps = move_fixtures_to_names()
        move_edits_to_names(frozen, maps)
    bases = {}
    for base in frozen["bases"]:
        errors, warnings, shots, scenes = check(load(base))
        bases[base] = {"errors": errors, "warnings": warnings, "shots": shots, "scenes": scenes}
    mutations = []
    for mu in frozen["mutations"]:
        files = load(mu["base"])
        for edit in mu["edits"]:
            apply_edit(files, edit)
        entry = {"id": mu["id"], "base": mu["base"], "edits": mu["edits"]}
        try:
            errors, warnings, shots, scenes = check(files)
        except Exception as error:  # the Python checker crashed on this input; the port must simply not throw
            entry["crash"] = f"{type(error).__name__}: {error}"
            mutations.append(entry)
            continue
        base = bases[mu["base"]]
        add_e, del_e = delta(errors, base["errors"])
        add_w, del_w = delta(warnings, base["warnings"])
        entry.update({"addE": add_e, "delE": del_e, "addW": add_w, "delW": del_w, "shots": shots, "scenes": scenes})
        mutations.append(entry)
    with open(FROZEN, "w", encoding="utf-8", newline="") as handle:
        handle.write(json.dumps({"bases": bases, "mutations": mutations}, ensure_ascii=False, separators=(",", ":")))
    crashes = sum(1 for m in mutations if "crash" in m)
    print(f"{len(bases)} bases, {len(mutations)} breakages frozen ({crashes} crashed Python)")


if __name__ == "__main__":
    main()
