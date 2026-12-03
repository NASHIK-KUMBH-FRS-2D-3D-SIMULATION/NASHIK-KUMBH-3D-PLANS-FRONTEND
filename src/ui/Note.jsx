import { Icon } from './icons.jsx';

/**
 * Quiet survey disclaimer shown at the top of the Details window and print-outs.
 * @param {{ title?: string, text?: string }} props
 */
export function Note({
  title = 'Note: quantities are based on the preliminary survey.',
  text = "All camera counts, poles, junction boxes and cable lengths in this plan come from the preliminary site survey. During execution they may vary depending on actual site conditions (final pole positions, obstructions, cable routes and the railway's approvals). Final quantities will be confirmed by a joint measurement at site.",
}) {
  return (
    <div className="mnote" role="note">
      <Icon name="info" />
      <p>
        <b>{title}</b> {text}
      </p>
    </div>
  );
}
