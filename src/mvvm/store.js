import { BehaviorSubject } from "rxjs";

export const Tool = Object.freeze({
  SELECT: "select",
  WIRE: "wire",
  PAN: "pan",
  PROBE: "probe",
  PLACE_RESISTOR: "place:r",
  PLACE_CAPACITOR: "place:c",
  PLACE_INDUCTOR: "place:l",
  PLACE_VSOURCE: "place:v",
  PLACE_ISOURCE: "place:i",
  PLACE_DIODE: "place:d",
  PLACE_GND: "place:gnd",
});

let seq = 0;
export const nextId = (prefix) => `${prefix}_${++seq}_${Math.random().toString(36).slice(2, 7)}`;

export class Store {
  constructor() {
    this.components$ = new BehaviorSubject([]);
    this.wires$ = new BehaviorSubject([]);
    this.selection$ = new BehaviorSubject(null); // { compId } | { wireId } | null
    this.tool$ = new BehaviorSubject(Tool.SELECT);
    this.mode$ = new BehaviorSubject("edit"); // 'edit' | 'sim'
    this.netlist$ = new BehaviorSubject("");
    this.analysis$ = new BehaviorSubject({ tstep: "10u", tstop: "5m", tstart: "0" });
    this.simStatus$ = new BehaviorSubject("idle"); // idle | running | done | error
    this.signals$ = new BehaviorSubject([]); // [{name,slots:'time'},...]
    this.probes$ = new BehaviorSubject([]); // probe objects [{id,type,terminal,node,label,signal,colorIdx}]
    this.scopeData$ = new BehaviorSubject(null); // {data, names, dataType}
    this.schematicNodes$ = new BehaviorSubject(new Map()); // nodeNumber -> {terminals,refs,label}; nodeOfTerminal inside
    this.error$ = new BehaviorSubject(null);
    this.counter$ = new BehaviorSubject(0); // bump to redraw netlist/scope
    this.netlistDirty$ = new BehaviorSubject(0);
  }

  bump() {
    this.counter$.next(this.counter$.value + 1);
  }
}

export const store = new Store();
