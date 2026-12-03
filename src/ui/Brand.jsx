import { BRAND } from '../resources/brand.js';
import { snrSMlogo, snrXLlogo } from '../resources/images.js';

/**
 * Company brand mark on a light plate (the logo artwork is dark grey and needs a light ground).
 * Full logo on wide screens, symbol only on narrow screens.
 * @param {{ variant?: 'header' | 'compact' | 'print' }} props
 */
export function Brand({ variant = 'header' }) {
  if (variant === 'compact') {
    return <img className="brand-mark" src={snrSMlogo} alt={BRAND.company} width={22} height={21} />;
  }
  if (variant === 'print') {
    return <img className="brand-print" src={snrXLlogo} alt={BRAND.company} height={34} />;
  }
  return (
    <div className="brand" title={BRAND.company}>
      <img className="brand-xl" src={snrXLlogo} alt={BRAND.company} height={36} />
      <img className="brand-sm" src={snrSMlogo} alt={BRAND.company} height={36} />
    </div>
  );
}
