# Keep the editor awake during batches

Status: Built and completed in 3.2.31 (APP-064); unit-tested only.

Priority: Useful
Size: Small.

## What was seen
A minimized editor hangs tool calls for about 15 minutes, and hot reload is skipped while it is minimized.

## Idea
- Hold keep-awake and avoid background throttling while a batch runs.
- Show a notice if the window is minimized during a batch.

## Done when
A long batch runs at full speed with the window in the background.
