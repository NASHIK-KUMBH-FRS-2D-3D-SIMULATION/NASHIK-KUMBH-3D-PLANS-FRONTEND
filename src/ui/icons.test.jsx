import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ICON_PATHS, iconSvg } from './iconPaths.js';
import { Icon } from './icons.jsx';

describe('ported icon set', () => {
  const names = Object.keys(ICON_PATHS);

  it('contains all 33 line icons from the survey HTML plus the 8 app-shell and 7 crowd-simulation and 1 command-centre icons', () => {
    expect(names).toHaveLength(49);
    for (const added of ['menu', 'sun', 'moon', 'sparkle', 'prev', 'next', 'building', 'logout', 'crowd', 'train', 'alert', 'gate', 'bell', 'expand', 'collapse']) expect(names).toContain(added);
  });

  it('renders every icon as an accessible SVG element', () => {
    for (const name of names) {
      const { container, unmount } = render(<Icon name={name} />);
      const svg = container.querySelector('svg');
      expect(svg).toBeInTheDocument();
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
      expect(svg.innerHTML.length).toBeGreaterThan(0);
      unmount();
    }
  });

  it('produces SVG string markup via iconSvg', () => {
    const html = iconSvg('pin', 'sm');
    expect(html).toContain('class="ic sm"');
    expect(html).toContain('viewBox="0 0 24 24"');
    expect(html).toContain(ICON_PATHS.pin);
  });
});
