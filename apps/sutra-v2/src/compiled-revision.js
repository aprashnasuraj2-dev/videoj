// Build-time identity, not a signed provenance assertion. Direct Vite dev builds are unpinned.
export const compiledRevision=typeof __SUTRA_COMPILED_REVISION__==='string'&&/^[a-f0-9]{40}$/.test(__SUTRA_COMPILED_REVISION__)?__SUTRA_COMPILED_REVISION__:null;
