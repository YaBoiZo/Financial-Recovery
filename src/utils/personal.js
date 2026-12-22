// Optional private settings. Copy src/personal.example.js to src/personal.local.js
// and fill it in. Git ignores *.local.js, so it never leaves your machine.
const found = import.meta.glob('../personal.local.js', { eager: true });
export const PERSONAL = Object.values(found)[0]?.default || {};
