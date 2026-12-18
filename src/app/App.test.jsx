import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../store/useAppStore.js';
import { App } from './App.jsx';

const openMenu = () => fireEvent.click(screen.getByRole('button', { name: /Open menu/i }));
const menu = () => within(screen.getByRole('complementary', { name: 'Menu', hidden: true }));

describe('App shell', () => {
  beforeEach(() => {
    useAppStore.setState({
      mode: '2d',
      theme: 'light',
      currentRegion: null,
      detailsOpen: false,
      tourActive: false,
      menuOpen: false,
      followActive: false,
      followKind: 'outside',
      planSource: 'railway',
      selectedPointId: null,
    });
    delete document.documentElement.dataset.theme;
  });

  it('renders a header with brand, title and camera summary, and no survey date', () => {
    render(<App />);
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Nasik Road Railway Station' })).toBeInTheDocument();
    expect(screen.queryByText(/Survey 01-12-2026/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Camera summary')).not.toBeInTheDocument();
    expect(within(screen.getByRole('banner')).queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.getAllByAltText(/SNR EDatas/).length).toBeGreaterThan(0);
  });

  it('switches between 2D and 3D with the view switch', () => {
    render(<App />);
    expect(screen.getByLabelText('Station CCTV plan')).toBeInTheDocument();

    // 3D engine is code-split; jsdom has no WebGL, so only the lazy fallback is asserted here
    fireEvent.click(screen.getByRole('switch', { name: '3D view' }));
    expect(screen.getByRole('switch', { name: '3D view' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByLabelText('Station CCTV plan')).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading 3D station' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('switch', { name: '3D view' }));
    expect(screen.getByLabelText('Station CCTV plan')).toBeInTheDocument();
  });

  it('Follow switch (Off / Inside / Outside) shows in 3D only, starts the fly-through; only the switch stops it', () => {
    render(<App />);
    expect(screen.queryByRole('radiogroup', { name: 'Follow fly-through' })).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: '3D view' }));
    const follow = within(screen.getByRole('radiogroup', { name: 'Follow fly-through' }));
    expect(follow.getByRole('radio', { name: 'Off' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(follow.getByRole('radio', { name: 'Inside' }));
    expect(useAppStore.getState().followActive).toBe(true);
    expect(useAppStore.getState().followKind).toBe('inside');
    fireEvent.click(follow.getByRole('radio', { name: 'Outside' }));
    expect(useAppStore.getState().followKind).toBe('outside');
    expect(useAppStore.getState().followActive).toBe(true);
    expect(useAppStore.getState().mode).toBe('3d');
    act(() => useAppStore.getState().setFollowState({ partName: 'Whole station', partIndex: 1, totalParts: 6, speed: 1, paused: false, regionId: 'PCL' }));
    const footer = within(screen.getByRole('contentinfo'));
    expect(footer.getByRole('group', { name: 'Follow fly-through' })).toHaveTextContent(/1\/6.*Whole station.*Parcel office/);
    fireEvent.click(footer.getByRole('button', { name: 'Faster' }));
    expect(useAppStore.getState().followCommand.action).toBe('faster');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(useAppStore.getState().followActive).toBe(true);
    fireEvent.click(follow.getByRole('radio', { name: 'Off' }));
    expect(useAppStore.getState().followActive).toBe(false);
  });

  it('toggles light and dark theme with the theme switch', () => {
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('light');
    fireEvent.click(screen.getByRole('switch', { name: 'Dark theme' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(screen.getByRole('switch', { name: 'Dark theme' }));
    expect(document.documentElement.dataset.theme).toBe('light');
  });


  it('2D plan switch: Railways Plan (default) or SNR Internal Survey Plan, in 2D only', () => {
    const { container } = render(<App />);
    const sw = within(screen.getByRole('radiogroup', { name: '2D plan' }));
    const railway = sw.getByRole('radio', { name: 'Railways Plan' });
    const survey = sw.getByRole('radio', { name: 'SNR Internal Survey Plan' });
    const layerBtn = (name) => within(screen.getByRole('group', { name: 'Layers' })).queryByRole('button', { name });

    // Railways Plan first: the railway's drawing with its tool strip; no survey card, no coverage / people layers
    expect(railway).toHaveAttribute('aria-checked', 'true');
    expect(container.querySelector('#map.railplan')).not.toBeNull();
    expect(screen.getByRole('navigation', { name: 'Plan tools' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'SNR internal survey plan' })).toBeNull();
    expect(layerBtn('Coverage')).toBeNull();

    // SNR Internal Survey Plan: the survey plan, named, with its drawing as PDF and DXF
    useAppStore.setState({ currentRegion: null, selectedPointId: 'x' });
    fireEvent.click(survey);
    expect(useAppStore.getState().planSource).toBe('survey');
    expect(window.sessionStorage.getItem('nk-plan-source')).toBe('survey');
    expect(useAppStore.getState().selectedPointId).toBeNull();
    expect(survey).toHaveAttribute('aria-checked', 'true');
    expect(container.querySelector('#map.railplan')).toBeNull();
    expect(screen.getByLabelText('Station CCTV plan')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Plan tools' })).toBeNull();
    const card = within(screen.getByRole('region', { name: 'SNR internal survey plan' }));
    expect(card.getByRole('link', { name: /PDF/ }).getAttribute('href')).toMatch(/Nashik_Road_CCTV_Plan\.pdf$/);
    const dxf = card.getByRole('link', { name: /DXF/ });
    expect(dxf.getAttribute('href')).toMatch(/Nashik_Road_CCTV_Plan\.dxf$/);
    expect(dxf).toHaveAttribute('download', 'Nashik_Road_CCTV_Plan.dxf');
    expect(layerBtn('Coverage')).toBeInTheDocument();

    // 3D: no plan switch; back in 2D the chosen plan is still on
    fireEvent.click(screen.getByRole('switch', { name: '3D view' }));
    expect(screen.queryByRole('radiogroup', { name: '2D plan' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'SNR internal survey plan' })).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: '3D view' }));
    expect(screen.getByRole('region', { name: 'SNR internal survey plan' })).toBeInTheDocument();

    // And back to the Railways Plan
    fireEvent.click(within(screen.getByRole('radiogroup', { name: '2D plan' })).getByRole('radio', { name: 'Railways Plan' }));
    expect(useAppStore.getState().planSource).toBe('railway');
    expect(container.querySelector('#map.railplan')).not.toBeNull();
    expect(screen.queryByRole('region', { name: 'SNR internal survey plan' })).toBeNull();
  });

  it('shows the legend and layer chips in the footer', () => {
    render(<App />);
    const footer = within(screen.getByRole('contentinfo'));
    expect(footer.queryByRole('button', { name: 'Heatmap' })).not.toBeInTheDocument();
    expect(footer.getByRole('list', { name: 'Legend' })).toHaveTextContent(/Bullet.*Dome.*PTZ/);
    const ofc = within(footer.getByRole('group', { name: 'Layers' })).getByRole('button', { name: 'OFC' });
    // OFC and Cat-6E start off; a click shows them, another hides them again
    expect(ofc).toHaveAttribute('aria-pressed', 'false');
    expect(useAppStore.getState().layers.cat6).toBe(false);
    fireEvent.click(ofc);
    expect(useAppStore.getState().layers.ofc).toBe(true);
    fireEvent.click(ofc);
    expect(useAppStore.getState().layers.ofc).toBe(false);
    // Legend items highlight kinds, several at once; each toggles; "Show all" clears
    const legend = within(footer.getByRole('list', { name: 'Legend' }));
    const ptz = legend.getByRole('button', { name: 'PTZ' });
    fireEvent.click(ptz);
    fireEvent.click(legend.getByRole('button', { name: 'Junction box' }));
    expect(useAppStore.getState().legendFocus).toEqual(['P', 'jb']);
    expect(ptz).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(ptz);
    expect(useAppStore.getState().legendFocus).toEqual(['jb']);
    // The summary bar names what is highlighted, with counts, and clears it
    const sum = screen.getByRole('status', { name: 'Highlighted in the plan' });
    expect(sum).toHaveTextContent(/Junction boxes/);
    fireEvent.click(within(sum).getByRole('button', { name: 'Show all' }));
    expect(useAppStore.getState().legendFocus).toEqual([]);
    // Highlighting OFC joints switches their layer on, and off again afterwards
    expect(useAppStore.getState().layers.joints).toBe(false);
    fireEvent.click(legend.getByRole('button', { name: 'OFC joint' }));
    expect(useAppStore.getState().layers.joints).toBe(true);
    fireEvent.click(legend.getByRole('button', { name: 'OFC joint' }));
    expect(useAppStore.getState().layers.joints).toBe(false);

    // Reset clears every highlight and the region, and asks both views for the whole station
    fireEvent.click(legend.getByRole('button', { name: 'PTZ' }));
    act(() => useAppStore.getState().setCurrentRegion('PF1'));
    const seq = useAppStore.getState().viewResetSeq;
    fireEvent.click(footer.getByRole('button', { name: /Reset/ }));
    expect(useAppStore.getState().legendFocus).toEqual([]);
    expect(useAppStore.getState().currentRegion).toBe(null);
    expect(useAppStore.getState().viewResetSeq).toBe(seq + 1);
  });

  it('keeps a pinned sidebar open until it is unpinned', () => {
    act(() => useAppStore.getState().setDrawerPinned(true));
    expect(useAppStore.getState().scenario.drawer).toBe('alerts');
    expect(window.localStorage.getItem('nk-drawer-pinned')).toBe('1');
    act(() => useAppStore.getState().setDrawerPinned(false));
    expect(window.localStorage.getItem('nk-drawer-pinned')).toBe('0');
    act(() => useAppStore.getState().setScenario({ drawer: null }));
  });

  it('opens the side menu with overview, details and a region tree; Escape closes it', () => {
    render(<App />);
    openMenu();
    expect(useAppStore.getState().menuOpen).toBe(true);
    expect(menu().getByRole('button', { name: /Overview/ })).toBeInTheDocument();
    expect(menu().queryByRole('button', { name: /Tour/ })).not.toBeInTheDocument();
    expect(menu().getByRole('searchbox', { name: /Search cameras/ })).toBeInTheDocument();
    fireEvent.click(menu().getByRole('button', { name: /^Platforms/ }));

    fireEvent.click(menu().getByRole('button', { name: /Platform 1/ }));
    expect(useAppStore.getState().currentRegion).toBe('PF1');
    expect(useAppStore.getState().menuOpen).toBe(false);

    openMenu();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(useAppStore.getState().menuOpen).toBe(false);
  });

  it('opens Details from the menu with the caution note', () => {
    render(<App />);
    openMenu();
    fireEvent.click(menu().getByRole('button', { name: /Details/ }));
    expect(screen.getByRole('dialog', { name: /Plan details/i })).toBeInTheDocument();
    expect(screen.getAllByText(/may change once execution starts/i).length).toBeGreaterThan(0);
    const tabs = screen.getAllByRole('tab').map((t) => t.textContent);
    expect(tabs).toEqual(['Camera Particulars', 'Materials', 'Region-wise Quantities', 'OFC Cable', 'Camera List', 'All Stations']);
    // Camera Particulars first: the department's sheet line by line, every line drawn, 269 + 44 = 313
    expect(screen.getByRole('tab', { name: 'Camera Particulars' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getAllByText('PF No.1 – Bullet Cam covering Passage 12 No.')).toHaveLength(2);
    expect(screen.getByText('Stabling Lines (4 Lines) PTZ – 10 Nos')).toBeInTheDocument();
    expect(screen.queryAllByText('check')).toHaveLength(0);
    expect(screen.getAllByText('✓ drawn')).toHaveLength(41);
    expect(screen.getByText(/Total Cam at NK 269 Nos/)).toHaveTextContent('✓ matches the plan');
    const total = screen.getByText(/Total at Nasik Road \(maximum 313\)/).closest('tr');
    expect(within(total).getAllByRole('cell').map((c) => c.textContent)).toEqual(['', 'Total at Nasik Road (maximum 313)', '223', '34', '32', '24', '313', '']);
    fireEvent.click(screen.getByRole('tab', { name: 'Materials' }));
    expect(screen.getByRole('columnheader', { name: 'Material' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Close$/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
