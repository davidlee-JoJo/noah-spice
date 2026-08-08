import { COMPONENT_TYPES, rotatePoint } from "../models/schematic.js";

const STROKE = "#0b2e4f";
const FILL_EMPTY = "#ffffff";
function ctxPush(ctx) {
  ctx.save();
  ctx.strokeStyle = STROKE;
  ctx.fillStyle = STROKE;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) ctx.fill();
  else ctx.stroke();
}

function resistor(ctx) {
  const h = 6;
  const segs = 5;
  const total = 30;
  const step = total / segs;
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  const startX = -30 + step / 2;
  for (let i = 0; i < segs; i++) {
    const x = startX + i * step;
    ctx.lineTo(x - step / 2, -h);
    ctx.lineTo(x + step / 2, h);
  }
  ctx.lineTo(30, 0);
  ctx.stroke();
}

function capacitor(ctx) {
  line(ctx, -20, 0, -4, 0);
  line(ctx, 4, 0, 20, 0);
  line(ctx, -4, -11, -4, 11);
  line(ctx, 4, -11, 4, 11);
}

function inductor(ctx) {
  line(ctx, -30, 0, -20, 0);
  const r = 8;
  const cx = -14;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(cx + i * 16, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  line(ctx, 28, 0, 30, 0);
}

function vsource(ctx) {
  circle(ctx, 0, 0, 16);
  line(ctx, 0, -25, 0, -16);
  line(ctx, 0, 16, 0, 25);
  circle(ctx, -5, -4, 1.4, true);
  circle(ctx, 5, 4, 1.4, true);
  line(ctx, -8, 4, -2, 4);
  line(ctx, -5, 1, -5, 7);
}

function isource(ctx) {
  circle(ctx, 0, 0, 16);
  line(ctx, 0, -25, 0, -16);
  line(ctx, 0, 16, 0, 25);
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.lineTo(0, 6);
  ctx.lineTo(-7, 12);
  ctx.stroke();
}

function diode(ctx) {
  line(ctx, -25, 0, -9, 0);
  line(ctx, 9, 0, 25, 0);
  // triangle pointing right
  ctx.beginPath();
  ctx.moveTo(-9, -9);
  ctx.lineTo(9, 0);
  ctx.lineTo(-9, 9);
  ctx.closePath();
  ctx.fillStyle = FILL_EMPTY;
  ctx.fill();
  ctx.stroke();
  // cathode bar
  line(ctx, 9, -9, 9, 9);
}

function ground(ctx) {
  line(ctx, -10, 0, 10, 0);
  line(ctx, -6, 6, 6, 6);
  line(ctx, -3, 12, 3, 12);
}

export const DRAWERS = {
  r: resistor,
  c: capacitor,
  l: inductor,
  v: vsource,
  i: isource,
  d: diode,
  gnd: ground,
};

// Return the bounding box (in symbol coords, before rotation) of a component for hit-testing.
export function drawComponent(ctx, comp) {
  const def = COMPONENT_TYPES[comp.type];
  if (!def) return;
  ctxPush(ctx);
  ctx.translate(comp.x, comp.y);
  ctx.rotate((comp.rotation * Math.PI) / 180);
  const draw = DRAWERS[comp.type];
  if (draw) draw(ctx);
  ctx.restore();
}

export function pinHitWindows(comp) {
  const def = COMPONENT_TYPES[comp.type];
  if (!def) return [];
  return def.pins.map((p) => {
    const r = rotatePoint(p.x, p.y, comp.rotation);
    return { compId: comp.id, pin: p.name, x: comp.x + r.x, y: comp.y + r.y };
  });
}

// world-space bounding box of a component (for hit testing)
export function compWorldBounds(comp) {
  const def = COMPONENT_TYPES[comp.type];
  if (!def) return null;
  const m = 8;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of def.pins) {
    const r = rotatePoint(p.x, p.y, comp.rotation);
    minX = Math.min(minX, r.x);
    maxX = Math.max(maxX, r.x);
    minY = Math.min(minY, r.y);
    maxY = Math.max(maxY, r.y);
  }
  return {
    minX: comp.x + minX - m,
    maxX: comp.x + maxX + m,
    minY: comp.y + minY - m,
    maxY: comp.y + maxY + m,
  };
}
