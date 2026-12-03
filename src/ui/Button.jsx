import { Icon } from './icons.jsx';

/**
 * Shared button with optional leading/trailing line icon and required tooltip support.
 * @param {{
 *   variant?: 'header' | 'footer' | 'primary',
 *   active?: boolean,
 *   icon?: string,
 *   trailingIcon?: string,
 *   title?: string,
 *   className?: string,
 *   children?: import('react').ReactNode,
 *   onClick?: (e: import('react').MouseEvent<HTMLButtonElement>) => void,
 *   type?: 'button' | 'submit' | 'reset',
 *   'aria-label'?: string,
 *   'aria-expanded'?: boolean,
 *   disabled?: boolean,
 * }} props
 */
export function Button({
  variant = 'footer',
  active = false,
  icon,
  trailingIcon,
  title,
  className = '',
  children,
  type = 'button',
  ...rest
}) {
  const baseClass = variant === 'header' ? 'hb' : 'fbtn';
  const variantClass = variant === 'primary' ? 'pri' : '';
  const activeClass = active ? 'on' : '';
  const classes = [baseClass, variantClass, activeClass, className]
    .filter(Boolean)
    .join(' ');

  return (
    <button type={type} className={classes} title={title} {...rest}>
      {icon ? <Icon name={icon} /> : null}
      {children}
      {trailingIcon ? <Icon name={trailingIcon} size="sm" /> : null}
    </button>
  );
}
