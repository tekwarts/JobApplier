// Join class names, skipping falsy ones.
export const cx = (...a) => a.flat().filter(Boolean).join(' ');
