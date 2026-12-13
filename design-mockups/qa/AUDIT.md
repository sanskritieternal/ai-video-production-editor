# Completeness audit (final): real source text vs mockup pages

Strings pulled from the real .tsx files behind each page and searched in the mockup page text (including folded and hidden parts). Remaining "not found" strings were judged to be code fragments, not on-screen text. Only mapped files are read (not the 12.8k-line hub file). Script Generator pages are counted together.

Total 4094 strings, 45 not found (98.9% found).

| Page | Strings | Not found | Found % |
|---|---|---|---|
| upscale | 10 | 2 | 80% |
| guide | 42 | 2 | 95.2% |
| photo | 218 | 9 | 95.9% |
| color | 132 | 5 | 96.2% |
| previs | 27 | 1 | 96.3% |
| nodes | 170 | 5 | 97.1% |
| analysis | 39 | 1 | 97.4% |
| review-director | 38 | 1 | 97.4% |
| composite | 270 | 6 | 97.8% |
| set-design | 203 | 4 | 98% |
| timeline | 176 | 3 | 98.3% |
| video | 145 | 2 | 98.6% |
| sg (group) | 507 | 3 | 99.4% |
| images | 271 | 1 | 99.6% |
| script | 44 | 0 | 100% |
| world | 191 | 0 | 100% |
| concept | 189 | 0 | 100% |
| storyboard | 54 | 0 | 100% |
| filming | 182 | 0 | 100% |
| pipeline-review | 28 | 0 | 100% |
| marketing | 5 | 0 | 100% |
| pipeline-director | 27 | 0 | 100% |
| export | 193 | 0 | 100% |
| dashboard | 41 | 0 | 100% |
| projects | 46 | 0 | 100% |
| distribution | 13 | 0 | 100% |
| team | 52 | 0 | 100% |
| library | 40 | 0 | 100% |
| moodboard | 53 | 0 | 100% |
| brand-kit | 18 | 0 | 100% |
| research | 3 | 0 | 100% |
| plugins | 16 | 0 | 100% |
| microdrama | 65 | 0 | 100% |
| scriptflow | 86 | 0 | 100% |
| bulk-queue | 49 | 0 | 100% |
| import | 0 | 0 | 100% |
| design | 47 | 0 | 100% |
| scene-map | 23 | 0 | 100% |
| world-gen | 30 | 0 | 100% |
| avatar | 53 | 0 | 100% |
| voice | 158 | 0 | 100% |
| sound | 54 | 0 | 100% |
| trim | 38 | 0 | 100% |
| requests | 7 | 0 | 100% |
| changelog | 6 | 0 | 100% |
| mcp | 11 | 0 | 100% |
| design-system | 24 | 0 | 100% |

## Remaining not-found strings

### upscale
- Record
- ): Promise

### guide
- ( PLAIN_CELL.test(text) ?
- PLAIN_CELL.test(text)

### photo
- Uint8ClampedArray): Promise
- Math.abs(s.x - x)
- Math.abs(s.y - y)
- a.x - tol && s.x
- a.y - tol && s.y
- new Promise
- n + s.points.length, 0)
- [name, (args: Record
- onPatch(patch as Partial

### color
- : null) ??
- (prev && Math.abs(prev.left - next.left)
- Math.abs(y - 0.5)
- Math.abs(x - y)
- Math.abs(x - p[0])

### previs
- [name, (args: Record

### nodes
- ): React.FC
- , sourceHandle: string, target: Node
- , inProgress: Set
- , args: Record
- Math.pow(r - keyR, 2) + Math.pow(g - keyG, 2) + Math.pow(b - keyB, 2)

### analysis
- 0 && effectiveEnd

### review-director
- (event: React.ChangeEvent

### composite
- range.end + 1e-6 || next
- (Math.abs(prev.width - rect.width)
- Math.abs(node.x - pos.x)
- Math.abs(k - t) * pps
- (e.shiftKey && Math.abs(t - time) * pps
- Math.abs(t - time)

### set-design
- Math.round(obj.position.z / snap) * snap
- Math.abs(p.widthMm - camera.sensorWidthMm)
- Math.abs(p.widthMm - active.sensorWidthMm)
- Math.hypot(p.x - x, p.y - y)

### timeline
- clip.start + 1e-4 && time
- [name, (args: Record
- , laneRef: React.RefObject

### video
- Math.abs(value - requested)
- , aspectRatio: AspectRatioOption | 'auto', ): Promise

### sg (group)
- [f.key, ''])) as Record
- [info.key, []])) as Record
- (item: T | null): [T | null, (patch: Partial

### images
- mergedLensPresets(LENS_PRESETS_BUILT_IN, customLensList) as Array
