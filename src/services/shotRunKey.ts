// Which shot run is the only one open right now (plan 99).
//
// A task started while exactly one shot is being made is tied to that shot, so Stop on the shot can cancel the provider job behind it.
// With two or more shots running at once a task cannot be told apart, so none is tied and Stop only ends the wait (see shotRunControl.ts).
// Kept in its own file so the task centre can read it without importing the shot registry.

let soleKey: string | null = null;

export const getSoleRunKey = (): string | null => soleKey;
export const setSoleRunKey = (key: string | null): void => { soleKey = key; };
