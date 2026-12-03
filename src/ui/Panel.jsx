/**
 * Floating panel container styled with theme tokens.
 * @param {{ className?: string, children: import('react').ReactNode, role?: string, 'aria-label'?: string }} props
 */
export function Panel({ className = '', children, ...rest }) {
  const classes = ['panel', className].filter(Boolean).join(' ');
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}
