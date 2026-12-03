import { Icon } from './icons.jsx';

/**
 * Pill switch with its label inside the track: the knob sits on one side and the active
 * option's text fills the other (e.g. "2D ●" / "● 3D", "☀ Light" / "Dark ☾").
 * @param {{
 *   checked: boolean,
 *   onChange: (checked: boolean) => void,
 *   ariaLabel: string,
 *   offLabel: string,
 *   onLabel: string,
 *   title?: string,
 *   offIcon?: string,
 *   onIcon?: string,
 *   className?: string,
 * }} props
 */
export function TextSwitch({ checked, onChange, ariaLabel, offLabel, onLabel, title, offIcon, onIcon, className = '' }) {
  const icon = checked ? onIcon : offIcon;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      title={title}
      className={`tsw ${checked ? 'is-on' : ''} ${className}`}
      onClick={() => onChange(!checked)}
    >
      <span className="tsw-label tsw-off" aria-hidden="true">
        {offLabel}
      </span>
      <span className="tsw-label tsw-on" aria-hidden="true">
        {onLabel}
      </span>
      <span className="tsw-knob" aria-hidden="true">
        {icon ? <Icon name={icon} size="sm" /> : null}
      </span>
    </button>
  );
}
