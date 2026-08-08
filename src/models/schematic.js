import { nextId } from "../mvvm/store.js";

// Component type definitions: symbol geometry + pin layout + netlist serialization.
// Pins are described in "symbol coordinates" relative to the block's rotational handle.
// Rotation is a multiple of 90 degrees. Pin coordinates are transformed by the rotation.

export const COMPONENT_TYPES = Object.freeze({
  r: {
    label: "電阻 R",
    pinCount: 2,
    pins: [
      { name: "1", x: -30, y: 0 },
      { name: "2", x: 30, y: 0 },
    ],
    params: { value: "1k" },
  },
  c: {
    label: "電容 C",
    pinCount: 2,
    pins: [
      { name: "1", x: -20, y: 0 },
      { name: "2", x: 20, y: 0 },
    ],
    params: { value: "1u" },
  },
  l: {
    label: "電感 L",
    pinCount: 2,
    pins: [
      { name: "1", x: -30, y: 0 },
      { name: "2", x: 30, y: 0 },
    ],
    params: { value: "1m" },
  },
  v: {
    label: "電壓源 V",
    pinCount: 2,
    pins: [
      { name: "+", x: 0, y: -25 },
      { name: "-", x: 0, y: 25 },
    ],
    params: {
      dctype: "SIN",
      dc: "5",
      ac: "1",
      sinAmplitude: "1",
      sinFreq: "1k",
      pulseV1: "0",
      pulseV2: "5",
      pulseDelay: "0",
      pulseRise: "1n",
      pulseFall: "1n",
      pulseWidth: "1m",
      pulsePeriod: "2m",
    },
  },
  i: {
    label: "電流源 I",
    pinCount: 2,
    pins: [
      { name: "+", x: 0, y: -25 },
      { name: "-", x: 0, y: 25 },
    ],
    params: {
      dctype: "SIN",
      dc: "1m",
      sinAmplitude: "1m",
      sinFreq: "1k",
    },
  },
  d: {
    label: "二極體 D",
    pinCount: 2,
    pins: [
      { name: "A", x: -25, y: 0 },
      { name: "K", x: 25, y: 0 },
    ],
    params: { value: "" },
  },
  gnd: {
    label: "接地 GND",
    pinCount: 1,
    pins: [{ name: "0", x: 0, y: -10 }],
    params: {},
  },
});

let instanceCounter = { r: 0, c: 0, l: 0, v: 0, i: 0, d: 0, gnd: 0 };
const typePrefix = { r: "R", c: "C", l: "L", v: "V", i: "I", d: "D", gnd: "GND" };

export function createComponent(type, x, y) {
  const def = COMPONENT_TYPES[type];
  instanceCounter[type] += 1;
  const params = {};
  for (const [k, v] of Object.entries(def.params)) params[k] = typeof v === "string" ? v : String(v);
  return {
    id: nextId("comp"),
    type,
    x,
    y,
    rotation: 0,
    ref: `${typePrefix[type]}${instanceCounter[type]}`,
    params,
  };
}

export function createWire(aCompId, aPin, bCompId, bPin) {
  return { id: nextId("wire"), a: { compId: aCompId, pin: aPin }, b: { compId: bCompId, pin: bPin } };
}

// rotate a point (x,y) about origin by angle degrees (0/90/180/270)
export function rotatePoint(x, y, angle) {
  const r = ((angle % 360) + 360) % 360;
  switch (r) {
    case 90:
      return { x: -y, y: x };
    case 180:
      return { x: -x, y: -y };
    case 270:
      return { x: y, y: -x };
    default:
      return { x, y };
  }
}

// world position of a given pin on a component
export function pinWorldPos(comp, def, pinName) {
  const pin = def.pins.find((p) => p.name === pinName);
  const r = rotatePoint(pin.x, pin.y, comp.rotation);
  return { x: comp.x + r.x, y: comp.y + r.y };
}

// non-ground pins of a component (excludes single ground pin)
export function compPins(def) {
  return def.pins.map((p) => p.name);
}
