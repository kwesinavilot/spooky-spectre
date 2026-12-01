/**
 * Vite's import.meta.glob, used to bundle the markdown files at build time. Declared here, as a module the
 * entry imports, so the declaration travels with the package into every project that compiles it.
 */
declare global {
  interface ImportMeta {
    glob<T = unknown>(
      pattern: string,
      options: { query: '?raw'; import: 'default'; eager: true },
    ): Record<string, T>;
  }
}

export {};
