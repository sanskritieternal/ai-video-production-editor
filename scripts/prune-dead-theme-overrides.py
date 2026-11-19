#!/usr/bin/env python3
"""Deletes (or trims) CSS rules in index.css whose selectors target Tailwind colour utilities
(bg-gray-900, hover:text-white ...) that no longer appear anywhere in src/. Those rules were the
per-workspace light-mode patches; once components use semantic tokens they are dead weight.
  python scripts/prune-dead-theme-overrides.py          # apply
  python scripts/prune-dead-theme-overrides.py --dry    # report only"""
import re, sys, glob

dry = '--dry' in sys.argv
used = set()
for f in glob.glob('src/**/*.ts*', recursive=True):
    try: txt = open(f, encoding='utf-8').read()
    except Exception: continue
    used.update(re.findall(r'[A-Za-z0-9:_\-/.\[\]#%!]+', txt))

COLOR_CLS = re.compile(r'^(?:[a-z-]+:)*(?:bg|text|border|ring|divide|from|via|to|placeholder|fill|stroke|outline)-(?:gray|slate|zinc|neutral|stone|white|black|red|green|blue|amber|yellow|orange|emerald|teal|cyan|sky|indigo|violet|purple|fuchsia|pink|rose|lime)(?:-\d{2,3})?(?:/\d+)?$')

def classes(sel):
    out = []
    bs = chr(92)
    for m in re.finditer(r'[.]((?:[' + bs + bs + '][^ ]|[A-Za-z0-9_-])+)', sel):
        out.append(m.group(1).replace(chr(92), ''))
    return out

def selector_dead(sel):
    cs = [c for c in classes(sel) if COLOR_CLS.match(c)]
    return bool(cs) and any(c not in used for c in cs)

s = open('index.css', encoding='utf-8').read()
removed_rules = trimmed = 0
def fix(m):
    global removed_rules, trimmed
    sel_text, body = m.group(1), m.group(2)
    stripped = sel_text.strip()
    if stripped.startswith('@'):
        return m.group(0)
    sels = [x.strip() for x in sel_text.split(',') if x.strip()]
    keep = [x for x in sels if not selector_dead(x)]
    if len(keep) == len(sels): return m.group(0)
    if not keep:
        removed_rules += 1
        return ''
    trimmed += 1
    lead = re.match(r'\s*', sel_text).group(0)
    return lead + ',\n'.join(keep) + ' {' + body + '}'
out = re.sub(r'((?:^|(?<=[;}]))[^{}@]+)\{([^{}]*)\}', fix, s, flags=re.M)
# collapse the blank-line runs left behind
out = re.sub(r'\n{3,}', '\n\n', out)
print(f'removed {removed_rules} rules, trimmed {trimmed}; {len(s.splitlines())} -> {len(out.splitlines())} lines')
if not dry: open('index.css', 'w', encoding='utf-8', newline='').write(out)
