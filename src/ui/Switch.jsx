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

/**
 * Three-way pill switch (one control, several states), e.g. Follow: Off | Inside | Outside.
 * A white knob slides under the selected option; the track turns blue when not on the first
 * ("off") option. Arrow keys move the selection (radio-group pattern).
 * @param {{
 *   value: string,
 *   options: Array<{ value: string, label: string, title?: string }>,
 *   onChange: (value: string) => void,
 *   ariaLabel: string,
 *   icon?: string,
 *   caption?: string,
 *   className?: string,
 * }} props
 */
export function SegmentSwitch({ value, options, onChange, ariaLabel, icon, caption, className = '' }) {
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  const onKeyDown = (e) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = options[(i + step + options.length) % options.length];
    onChange(next.value);
    e.currentTarget.querySelector(`[data-v="${next.value}"]`)?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`seg3 ${i > 0 ? 'is-on' : ''} ${className}`}
      style={{ '--seg-i': i, '--seg-n': options.length }}
      onKeyDown={onKeyDown}
    >
      {icon ? (
        <span className="seg3-ico" aria-hidden="true">
          <Icon name={icon} size="sm" />
          {caption ? <span className="seg3-cap">{caption}</span> : null}
        </span>
      ) : null}
      <span className="seg3-track">
        <span className="seg3-knob" aria-hidden="true" />
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            data-v={o.value}
            aria-checked={o.value === value}
            tabIndex={o.value === value ? 0 : -1}
            title={o.title}
            className={o.value === value ? 'on' : ''}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </span>
    </div>
  );
}
