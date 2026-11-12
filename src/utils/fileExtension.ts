/** Reject display-name punctuation (including an ellipsis) as a file extension. */
export const getFileExtension = (name: string): string | undefined => {
  const match = name.trim().toLowerCase().match(/\.([a-z0-9]{1,5})$/);
  return match?.[1];
};
