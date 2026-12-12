import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NavControls3D } from "./NavControls3D.jsx";

afterEach(cleanup);

const fakeEngine = () => ({
  held: new Set(),
  hold: vi.fn(),
  setStick: vi.fn(),
  standard: vi.fn(),
  resetView: vi.fn(),
  setDragMode: vi.fn(),
  dolly: vi.fn(),
});
const setup = () => {
  const engine = fakeEngine();
  const ref = { current: engine };
  const r = render(<NavControls3D engineRef={ref} />);
  const dial = r.container.querySelector(".pad-dial");
  dial.getBoundingClientRect = () => ({
    left: 100,
    top: 100,
    width: 116,
    height: 116,
    right: 216,
    bottom: 216,
  });
  return { engine, r, dial };
};
const at = (dial, type, x, y) =>
  act(() =>
    fireEvent[type](dial, { clientX: 158 + x, clientY: 158 + y, pointerId: 1 }),
  );
const lastStick = (e) => e.setStick.mock.calls.at(-1);

it("has the dial, move / zoom buttons and no separate turn / tilt buttons", () => {
  const { r, dial } = setup();
  expect(dial).toBeTruthy();
  const labels = [...r.container.querySelectorAll("#pad3 > button")].map((b) =>
    b.getAttribute("aria-label"),
  );
  expect(labels).toHaveLength(9);
  expect(labels.join()).not.toMatch(/Turn left|Turn right|Tilt up|Tilt down/);
  expect(labels).toContain("Standard view: Manmad end on the left");
});

it("pushing right turns right at full speed, up looks up, and letting go stops", () => {
  const { engine, dial, r } = setup();
  at(dial, "pointerDown", 60, 0);
  let [x, y] = lastStick(engine);
  expect(x).toBeCloseTo(1, 5);
  expect(y).toBeCloseTo(0, 5);
  // knob stays inside its circle
  expect(
    r.container
      .querySelector(".pad-dial g[transform]")
      .getAttribute("transform"),
  ).toBe("translate(38 0)");
  at(dial, "pointerMove", 0, -19);
  [x, y] = lastStick(engine);
  expect(x).toBeCloseTo(0, 5);
  expect(y).toBeLessThan(0);
  expect(y).toBeGreaterThan(-0.5); // half-way push = gentle speed
  at(dial, "pointerUp", 0, -19);
  expect(lastStick(engine)).toEqual([0, 0]);
  expect(
    r.container
      .querySelector(".pad-dial g[transform]")
      .getAttribute("transform"),
  ).toBe("translate(0 0)");
});

it("a tiny push near the centre does not move the view; moving without pressing does nothing", () => {
  const { engine, dial } = setup();
  at(dial, "pointerMove", 30, 0);
  expect(engine.setStick).not.toHaveBeenCalled();
  at(dial, "pointerDown", 2, 1);
  expect(lastStick(engine)).toEqual([0, 0]);
  at(dial, "pointerCancel", 2, 1);
  expect(lastStick(engine)).toEqual([0, 0]);
});

it("stops turning when the window loses focus or the view closes, and the house button gives the standard view", () => {
  const { engine, r } = setup();
  act(() => window.dispatchEvent(new Event("blur")));
  expect(lastStick(engine)).toEqual([0, 0]);
  fireEvent.click(r.getByLabelText("Standard view: Manmad end on the left"));
  expect(engine.standard).toHaveBeenCalled();
  engine.setStick.mockClear();
  r.unmount();
  expect(lastStick(engine)).toEqual([0, 0]);
});

it("keyboard Q / E / R / F still turn and tilt", () => {
  const { engine } = setup();
  for (const key of ["q", "e", "r", "f"])
    act(() => fireEvent.keyDown(window, { key }));
  expect(engine.hold.mock.calls.map((c) => c[0])).toEqual([
    "rotL",
    "rotR",
    "tiltUp",
    "tiltDn",
  ]);
});
