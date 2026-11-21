#!/usr/bin/env python3
"""One-off: in the pro workspace stylesheets, replace neutral hard-coded greys in *chrome* rules
(toolbars, inputs, menus, panels) with the workspace's own theme variables. Viewer/media surfaces
(stage, thumb, scope, viewport ...) keep their literal darks so footage is always judged on black.
Run scripts/gen-pro-light-themes.py afterwards so the variables have a light value."""
import re, glob

WELL = {'cp':'well','cutp':'well','ppx':'well','xp':'well','aev':'well','fx':'panel-2','mpx':'well','psx':'well','sdx':'field-dim','snd':'panel-2','ups':'well'}
HEAD = {'cp':'head','cutp':'head','ppx':'head','xp':'head','aev':'head','fx':'head','mpx':'head','psx':'bar','sdx':'header','snd':'panel-2','ups':'panel-2'}
TEXT = {p:'text' for p in WELL}
DIM  = {p:'dim' for p in WELL}
VIEWER = re.compile(r'stage|viewer(?!__(?:bar|foot|head))|thumb|scope|surface|media(?!-bin)|preview|viewport|trimview|passepartout|canvas|__frame|\bimg\b|\bvideo\b|\.cv-|ng-grid|waveform|meter|fader__track|loud__bar|snd-viewer|wheel__disc|\.ng-node|curves__svg|cutp-ov\b', re.I)

def lum(h):
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c*2 for c in h)
    r,g,b = [int(h[i:i+2],16)/255 for i in (0,2,4)]
    f = lambda v: v/12.92 if v <= .03928 else ((v+.055)/1.055)**2.4
    return .2126*f(r)+.7152*f(g)+.0722*f(b)
def neutral(h):
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c*2 for c in h)
    r,g,b = [int(h[i:i+2],16) for i in (0,2,4)]
    return max(r,g,b)-min(r,g,b) <= 14

for f in sorted(glob.glob('src/workspaces/*/*.css')):
    s = open(f, encoding='utf-8').read()
    pm = re.search(r'^\.([a-z]+)[a-z0-9-]*\s*\{[^}]*--(?!app)([a-z]+)-(?:gap|bg|panel)', s, flags=re.M)
    prefix = pm.group(2) if pm else None
    if prefix not in WELL: print('skip', f, prefix); continue
    n = 0
    def fix_rule(m):
        global n
        sel, body = m.group(1), m.group(2)
        if 'data-theme' in sel or sel.strip().startswith('@') or VIEWER.search(sel): return m.group(0)
        def bg(mm):
            global n
            h = mm.group(2)
            if not neutral(h) or lum(h) > 0.07: return mm.group(0)
            n += 1
            role = WELL[prefix] if lum(h) < 0.015 else HEAD[prefix]
            return f'{mm.group(1)}var(--{prefix}-{role})'
        body2 = re.sub(r'(background(?:-color)?\s*:\s*)(#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b)', bg, body)
        def col(mm):
            global n
            h = mm.group(2)
            if h.lower() in ('#fff','#ffffff','#000','#000000') or not neutral(h): return mm.group(0)
            L = lum(h)
            if L > 0.5: n += 1; return f'{mm.group(1)}var(--{prefix}-{TEXT[prefix]})'
            if 0.12 < L <= 0.5: n += 1; return f'{mm.group(1)}var(--{prefix}-{DIM[prefix]})'
            return mm.group(0)
        body2 = re.sub(r'((?<![-\w])color\s*:\s*)(#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b)', col, body2)
        return sel_open(m, body2)
    def sel_open(m, body2): return f'{m.group(1)}{{{body2}}}'
    out = re.sub(r'([^{}]+)\{([^{}]*)\}', fix_rule, s)
    if out != s: open(f, 'w', encoding='utf-8', newline='').write(out)
    print(f'{f.split("/")[-1]}: prefix {prefix}, {n} literals -> vars')
