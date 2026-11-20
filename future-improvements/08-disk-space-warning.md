# Disk-space warning before long renders

Priority: Useful
Size: Small.

## What was seen
Both F: and C: were nearly full during this test. 38 clips came to 322 MB, and the frames add more.

## Idea
- Check free space before a batch and warn when it is below the estimated size plus a margin.

## Done when
A batch does not start on a nearly full disk without a warning.
