/**
 * Brand font resource. The @font-face rule lives in app/tokens.css; this export is for
 * code that needs the file URL (e.g. preloading or canvas text).
 */
export { default as plusJakartaSans } from '../assets/fonts/PlusJakartaSans-VariableFont_wght.ttf';

/** CSS font stack used across the app (matches `--font-sans` in tokens.css). */
export const FONT_SANS = "'Plus Jakarta Sans', 'Segoe UI', Roboto, Arial, sans-serif";
