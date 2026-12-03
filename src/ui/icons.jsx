import { ICON_PATHS } from './iconPaths.js';

/**
 * Line icon component rendered on a 24x24 stroke grid using currentColor.
 * @param {{ name: keyof typeof ICON_PATHS, size?: 'md' | 'sm', className?: string }} props
 */
export function Icon({ name, size = 'md', className = '' }) {
  const markup = ICON_PATHS[name] ?? '';
  const classes = ['ic', size === 'sm' ? 'sm' : '', className]
    .filter(Boolean)
    .join(' ');

  return (
    <svg
      className={classes}
      viewBox="0 0 24 24"
      aria-hidden="true"
      data-icon={name}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
