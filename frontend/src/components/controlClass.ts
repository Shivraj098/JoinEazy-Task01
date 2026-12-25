export const controlClass = (error?: string) =>
  `block min-h-11 w-full rounded-md border bg-white px-3 py-2 ${error ? "border-over" : "border-line"}`;
