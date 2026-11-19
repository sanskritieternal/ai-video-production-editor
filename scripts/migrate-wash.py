#!/usr/bin/env python3
"""Replace translucent white washes (rgb(255 255 255 / a), rgba(255,255,255,a)) in chrome rules with
rgb(var(--wash) / a). --wash is white in dark and ink in light, so hover/selected/hairline washes stay visible
on both. Rules for media surfaces (viewers, thumbnails, overlays, badges) and light-theme-scoped rules keep white."""
import re, glob
SKIP = re.compile(r'stage|viewer|thumb|scope|surface|media|preview|viewport|canvas|badge|tooltip|overlay|poster|quicklook|origin|__tag|waveform|meter|clip(?!strip)|playhead|passepartout|busy|__flag|lib-inspector|mood-preview|mood-item--image|ref-card__media|style-pick__tile|tr-tile|fusion-viewer|color-viewer|scenemap3d|wb-map|trim-range__bar|cutp-dt__ruler|auth-screen|data-theme="light"', re.I)
WHITE = re.compile(r'rgba?\(\s*255\s*[ ,]\s*255\s*[ ,]\s*255\s*(?:[,/]\s*)([\d.]+)\s*\)')
files = ['index.css'] + sorted(glob.glob('src/workspaces/*/*.css'))
total = 0
for f in files:
    s = open(f, encoding='utf-8').read()
    # protect generated light blocks and comments
    parts = re.split(r'(/\* BEGIN light-theme.*?/\* END light-theme \*/|/\*.*?\*/)', s, flags=re.S)
    out = []
    for part in parts:
        if part.startswith('/*'):
            out.append(part); continue
        def rule(m):
            global total
            sel, body = m.group(1), m.group(2)
            if SKIP.search(sel) or sel.strip().startswith('@'): return m.group(0)
            new, n = WHITE.subn(lambda mm: f'rgb(var(--wash) / {mm.group(1)})', body)
            total += n
            return f'{sel}{{{new}}}'
        out.append(re.sub(r'([^{}]+)\{([^{}]*)\}', rule, part))
    res = ''.join(out)
    if res != s: open(f, 'w', encoding='utf-8', newline='').write(res)
print('converted', total)
