// Writes two kinds of line into the editor's diagnostics log (renderer console warnings are copied there), so the next
// "editor is not responding" names its cause: a long freeze of the page, and a jump in the page's memory with the page that was open.
// It reads only numbers, never project data. (APP-925)

export const LONG_TASK_MS = 1500;
export const HEAP_REPORT_FLOOR_MB = 400;
export const HEAP_JUMP_MB = 250;

let currentWorkspace = 'unknown';
export const noteWorkspace = (name: string): void => {
  currentWorkspace = name;
};

/** True when the heap is worth a line: it is large, or it grew a lot since the last line. */
export const shouldReportHeap = (heapMb: number, lastReportedMb: number): boolean =>
  heapMb >= HEAP_REPORT_FLOOR_MB && (lastReportedMb === 0 || heapMb - lastReportedMb >= HEAP_JUMP_MB);

export const installHealthProbe = (target: Window = window): void => {
  try {
    const Observer = (target as unknown as { PerformanceObserver?: typeof PerformanceObserver }).PerformanceObserver;
    if (Observer && Observer.supportedEntryTypes?.includes('longtask')) {
      new Observer((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration >= LONG_TASK_MS) {
            console.warn(`[health] the page was busy for ${Math.round(entry.duration)} ms on ${currentWorkspace}`);
          }
        }
      }).observe({ entryTypes: ['longtask'] });
    }
  } catch {
    // Not supported here: the memory line below still works.
  }
  let last = 0;
  window.setInterval(() => {
    const memory = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    if (!memory) return;
    const heapMb = Math.round(memory.usedJSHeapSize / 1048576);
    if (shouldReportHeap(heapMb, last)) {
      console.warn(`[health] page memory ${heapMb} MB (was ${last} MB) on ${currentWorkspace}`);
      last = heapMb;
    }
  }, 20000);
};
