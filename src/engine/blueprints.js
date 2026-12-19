/**
 * SILICON GENESIS — Canonical Bottom-Up Circuit Blueprints
 *
 * Used when provisioning standard working circuits for players who launch
 * Chapter 2 directly from the Home screen, and for automated integration tests.
 *
 * Provisioned chips are marked with `provisioned: true` so the UI and save data
 * clearly distinguish "provisioned standard chips (支給品)" from "player-forged
 * chips (自作済み)".
 */

import { STAGES, getStageById } from '../data/stages.js';
import { createEmptyCircuit, connectWire, computeCircuitMetrics } from './circuit.js';

const inp = (pin) => ({ kind: 'input', pin });
const out = (pin) => ({ kind: 'output', pin });
const np = (nodeId, pin) => ({ kind: 'node', nodeId, pin });

export const STANDARD_BLUEPRINTS = {
  stage_00: {
    nodes: [
      { id: 'vcc', type: 'CONST_1' },
      { id: 'sw1', type: 'SW' },
      { id: 'sw2', type: 'SW' },
      { id: 'pull', type: 'PULL' },
    ],
    wires: [
      [np('vcc', 0), np('sw1', 0)],
      [inp(0), np('sw1', 1)],
      [np('sw1', 0), np('sw2', 0)],
      [inp(1), np('sw2', 1)],
      [np('sw2', 0), np('pull', 0)],
      [np('pull', 0), out(0)],
    ],
  },
  stage_01: {
    nodes: [{ id: 'g1', type: 'NAND' }],
    wires: [
      [inp(0), np('g1', 0)],
      [inp(0), np('g1', 1)],
      [np('g1', 0), out(0)],
    ],
  },
  stage_02: {
    nodes: [
      { id: 'n1', type: 'NAND' },
      { id: 'i1', type: 'NOT' },
    ],
    wires: [
      [inp(0), np('n1', 0)],
      [inp(1), np('n1', 1)],
      [np('n1', 0), np('i1', 0)],
      [np('i1', 0), out(0)],
    ],
  },
  stage_03: {
    nodes: [
      { id: 'na', type: 'NOT' },
      { id: 'nb', type: 'NOT' },
      { id: 'g', type: 'NAND' },
    ],
    wires: [
      [inp(0), np('na', 0)],
      [inp(1), np('nb', 0)],
      [np('na', 0), np('g', 0)],
      [np('nb', 0), np('g', 1)],
      [np('g', 0), out(0)],
    ],
  },
  stage_04: {
    nodes: [
      { id: 'o1', type: 'OR' },
      { id: 'n1', type: 'NAND' },
      { id: 'a1', type: 'AND' },
    ],
    wires: [
      [inp(0), np('o1', 0)],
      [inp(1), np('o1', 1)],
      [inp(0), np('n1', 0)],
      [inp(1), np('n1', 1)],
      [np('o1', 0), np('a1', 0)],
      [np('n1', 0), np('a1', 1)],
      [np('a1', 0), out(0)],
    ],
  },
  stage_05: {
    nodes: [
      { id: 'x1', type: 'XOR' },
      { id: 'a1', type: 'AND' },
    ],
    wires: [
      [inp(0), np('x1', 0)],
      [inp(1), np('x1', 1)],
      [inp(0), np('a1', 0)],
      [inp(1), np('a1', 1)],
      [np('x1', 0), out(0)],
      [np('a1', 0), out(1)],
    ],
  },
  stage_06: {
    nodes: [
      { id: 'ha1', type: 'HALF_ADDER' },
      { id: 'ha2', type: 'HALF_ADDER' },
      { id: 'o1', type: 'OR' },
    ],
    wires: [
      [inp(0), np('ha1', 0)],
      [inp(1), np('ha1', 1)],
      [np('ha1', 0), np('ha2', 0)],
      [inp(2), np('ha2', 1)],
      [np('ha2', 0), out(0)],
      [np('ha1', 1), np('o1', 0)],
      [np('ha2', 1), np('o1', 1)],
      [np('o1', 0), out(1)],
    ],
  },
  stage_07: {
    nodes: [
      { id: 'fa0', type: 'FULL_ADDER' },
      { id: 'fa1', type: 'FULL_ADDER' },
      { id: 'fa2', type: 'FULL_ADDER' },
      { id: 'fa3', type: 'FULL_ADDER' },
    ],
    wires: [
      [inp(0), np('fa0', 0)], [inp(4), np('fa0', 1)], [inp(8), np('fa0', 2)], [np('fa0', 0), out(0)],
      [inp(1), np('fa1', 0)], [inp(5), np('fa1', 1)], [np('fa0', 1), np('fa1', 2)], [np('fa1', 0), out(1)],
      [inp(2), np('fa2', 0)], [inp(6), np('fa2', 1)], [np('fa1', 1), np('fa2', 2)], [np('fa2', 0), out(2)],
      [inp(3), np('fa3', 0)], [inp(7), np('fa3', 1)], [np('fa2', 1), np('fa3', 2)], [np('fa3', 0), out(3)],
      [np('fa3', 1), out(4)],
    ],
  },
  stage_08: {
    nodes: [
      { id: 'ns', type: 'NOT' },
      { id: 'a0', type: 'AND' },
      { id: 'a1', type: 'AND' },
      { id: 'o1', type: 'OR' },
    ],
    wires: [
      [inp(2), np('ns', 0)],
      [inp(0), np('a0', 0)], [np('ns', 0), np('a0', 1)],
      [inp(1), np('a1', 0)], [inp(2), np('a1', 1)],
      [np('a0', 0), np('o1', 0)], [np('a1', 0), np('o1', 1)],
      [np('o1', 0), out(0)],
    ],
  },
  stage_09: {
    nodes: [
      { id: 'm0', type: 'MUX' },
      { id: 'm1', type: 'MUX' },
      { id: 'm2', type: 'MUX' },
      { id: 'm3', type: 'MUX' },
    ],
    wires: [
      [inp(0), np('m0', 0)], [inp(4), np('m0', 1)], [inp(8), np('m0', 2)], [np('m0', 0), out(0)],
      [inp(1), np('m1', 0)], [inp(5), np('m1', 1)], [inp(8), np('m1', 2)], [np('m1', 0), out(1)],
      [inp(2), np('m2', 0)], [inp(6), np('m2', 1)], [inp(8), np('m2', 2)], [np('m2', 0), out(2)],
      [inp(3), np('m3', 0)], [inp(7), np('m3', 1)], [inp(8), np('m3', 2)], [np('m3', 0), out(3)],
    ],
  },
  stage_10: {
    nodes: [
      { id: 'n0', type: 'NOT' },
      { id: 'n1', type: 'NOT' },
      { id: 'y0', type: 'AND' },
      { id: 'y1', type: 'AND' },
      { id: 'y2', type: 'AND' },
      { id: 'y3', type: 'AND' },
    ],
    wires: [
      [inp(0), np('n0', 0)],
      [inp(1), np('n1', 0)],
      [np('n0', 0), np('y0', 0)], [np('n1', 0), np('y0', 1)], [np('y0', 0), out(0)],
      [inp(0), np('y1', 0)], [np('n1', 0), np('y1', 1)], [np('y1', 0), out(1)],
      [np('n0', 0), np('y2', 0)], [inp(1), np('y2', 1)], [np('y2', 0), out(2)],
      [inp(0), np('y3', 0)], [inp(1), np('y3', 1)], [np('y3', 0), out(3)],
    ],
  },
  stage_11: {
    nodes: [
      { id: 'ns', type: 'NOT' },
      { id: 'nr', type: 'NOT' },
      { id: 'q', type: 'NAND' },
      { id: 'qn', type: 'NAND' },
    ],
    wires: [
      [inp(0), np('ns', 0)],
      [inp(1), np('nr', 0)],
      [np('ns', 0), np('q', 0)],
      [np('qn', 0), np('q', 1)],
      [np('nr', 0), np('qn', 0)],
      [np('q', 0), np('qn', 1)],
      [np('q', 0), out(0)],
      [np('qn', 0), out(1)],
    ],
  },
  stage_12: {
    nodes: [
      { id: 'nd', type: 'NOT' },
      { id: 'as', type: 'AND' },
      { id: 'ar', type: 'AND' },
      { id: 'sr', type: 'SR_LATCH' },
    ],
    wires: [
      [inp(0), np('nd', 0)],
      [inp(0), np('as', 0)], [inp(1), np('as', 1)],
      [np('nd', 0), np('ar', 0)], [inp(1), np('ar', 1)],
      [np('as', 0), np('sr', 0)],
      [np('ar', 0), np('sr', 1)],
      [np('sr', 0), out(0)],
    ],
  },
  stage_13: {
    nodes: [
      { id: 'nc', type: 'NOT' },
      { id: 'm', type: 'D_LATCH' },
      { id: 's', type: 'D_LATCH' },
    ],
    wires: [
      [inp(1), np('nc', 0)],
      [inp(0), np('m', 0)], [np('nc', 0), np('m', 1)],
      [np('m', 0), np('s', 0)], [inp(1), np('s', 1)],
      [np('s', 0), out(0)],
    ],
  },
  stage_14: {
    nodes: [
      { id: 'mx', type: 'MUX_4BIT' },
      { id: 'f0', type: 'D_FF' },
      { id: 'f1', type: 'D_FF' },
      { id: 'f2', type: 'D_FF' },
      { id: 'f3', type: 'D_FF' },
    ],
    wires: [
      [np('f0', 0), np('mx', 0)],
      [np('f1', 0), np('mx', 1)],
      [np('f2', 0), np('mx', 2)],
      [np('f3', 0), np('mx', 3)],
      [inp(0), np('mx', 4)],
      [inp(1), np('mx', 5)],
      [inp(2), np('mx', 6)],
      [inp(3), np('mx', 7)],
      [inp(4), np('mx', 8)],
      [np('mx', 0), np('f0', 0)], [inp(5), np('f0', 1)], [np('f0', 0), out(0)],
      [np('mx', 1), np('f1', 0)], [inp(5), np('f1', 1)], [np('f1', 0), out(1)],
      [np('mx', 2), np('f2', 0)], [inp(5), np('f2', 1)], [np('f2', 0), out(2)],
      [np('mx', 3), np('f3', 0)], [inp(5), np('f3', 1)], [np('f3', 0), out(3)],
    ],
  },
  stage_15: {
    nodes: [
      { id: 'x0', type: 'XOR' },
      { id: 'x1', type: 'XOR' },
      { id: 'x2', type: 'XOR' },
      { id: 'x3', type: 'XOR' },
      { id: 'add', type: 'ADD_4BIT' },
    ],
    wires: [
      [inp(0), np('add', 0)], [inp(1), np('add', 1)], [inp(2), np('add', 2)], [inp(3), np('add', 3)],
      [inp(4), np('x0', 0)], [inp(8), np('x0', 1)], [np('x0', 0), np('add', 4)],
      [inp(5), np('x1', 0)], [inp(8), np('x1', 1)], [np('x1', 0), np('add', 5)],
      [inp(6), np('x2', 0)], [inp(8), np('x2', 1)], [np('x2', 0), np('add', 6)],
      [inp(7), np('x3', 0)], [inp(8), np('x3', 1)], [np('x3', 0), np('add', 7)],
      [inp(8), np('add', 8)],
      [np('add', 0), out(0)], [np('add', 1), out(1)], [np('add', 2), out(2)], [np('add', 3), out(3)],
      [np('add', 4), out(4)],
    ],
  },
  stage_16: {
    nodes: [
      { id: 'c0', type: 'CONST_0' },
      { id: 'c1', type: 'CONST_1' },
      { id: 'add', type: 'ADD_4BIT' },
      { id: 'mx', type: 'MUX_4BIT' },
      { id: 'reg', type: 'REG_4BIT' },
    ],
    wires: [
      [np('reg', 0), np('add', 0)], [np('reg', 1), np('add', 1)], [np('reg', 2), np('add', 2)], [np('reg', 3), np('add', 3)],
      [np('c0', 0), np('add', 4)], [np('c0', 0), np('add', 5)], [np('c0', 0), np('add', 6)], [np('c0', 0), np('add', 7)],
      [np('c1', 0), np('add', 8)],
      [np('add', 0), np('mx', 0)], [np('add', 1), np('mx', 1)], [np('add', 2), np('mx', 2)], [np('add', 3), np('mx', 3)],
      [inp(0), np('mx', 4)], [inp(1), np('mx', 5)], [inp(2), np('mx', 6)], [inp(3), np('mx', 7)],
      [inp(4), np('mx', 8)],
      [np('mx', 0), np('reg', 0)], [np('mx', 1), np('reg', 1)], [np('mx', 2), np('reg', 2)], [np('mx', 3), np('reg', 3)],
      [np('c1', 0), np('reg', 4)],
      [inp(5), np('reg', 5)],
      [np('reg', 0), out(0)], [np('reg', 1), out(1)], [np('reg', 2), out(2)], [np('reg', 3), out(3)],
    ],
  },
  stage_17: {
    nodes: [
      { id: 'alu', type: 'ALU_4BIT' },
      { id: 'mx', type: 'MUX_4BIT' },
      { id: 'reg', type: 'REG_4BIT' },
    ],
    wires: [
      [np('reg', 0), np('alu', 0)], [np('reg', 1), np('alu', 1)], [np('reg', 2), np('alu', 2)], [np('reg', 3), np('alu', 3)],
      [inp(0), np('alu', 4)], [inp(1), np('alu', 5)], [inp(2), np('alu', 6)], [inp(3), np('alu', 7)],
      [inp(4), np('alu', 8)],
      [np('alu', 0), np('mx', 0)], [np('alu', 1), np('mx', 1)], [np('alu', 2), np('mx', 2)], [np('alu', 3), np('mx', 3)],
      [inp(0), np('mx', 4)], [inp(1), np('mx', 5)], [inp(2), np('mx', 6)], [inp(3), np('mx', 7)],
      [inp(5), np('mx', 8)],
      [np('mx', 0), np('reg', 0)], [np('mx', 1), np('reg', 1)], [np('mx', 2), np('reg', 2)], [np('mx', 3), np('reg', 3)],
      [inp(6), np('reg', 4)],
      [inp(7), np('reg', 5)],
      [np('reg', 0), out(0)], [np('reg', 1), out(1)], [np('reg', 2), out(2)], [np('reg', 3), out(3)],
    ],
  },
  stage_18: {
    nodes: [
      { id: 'o01', type: 'OR' },
      { id: 'o23', type: 'OR' },
      { id: 'oall', type: 'OR' },
      { id: 'inv', type: 'NOT' },
    ],
    wires: [
      [inp(0), np('o01', 0)], [inp(1), np('o01', 1)],
      [inp(2), np('o23', 0)], [inp(3), np('o23', 1)],
      [np('o01', 0), np('oall', 0)], [np('o23', 0), np('oall', 1)],
      [np('oall', 0), np('inv', 0)],
      [np('inv', 0), out(0)],
    ],
  },
  stage_19: {
    nodes: [
      { id: 'z4', type: 'ZERO_4BIT' },
      { id: 'nz', type: 'NOT' },
      { id: 'and', type: 'AND' },
      { id: 'pc', type: 'PC_4BIT' },
    ],
    wires: [
      [inp(0), np('z4', 0)], [inp(1), np('z4', 1)], [inp(2), np('z4', 2)], [inp(3), np('z4', 3)],
      [np('z4', 0), np('nz', 0)],
      [np('nz', 0), np('and', 0)], [inp(8), np('and', 1)],
      [inp(4), np('pc', 0)], [inp(5), np('pc', 1)], [inp(6), np('pc', 2)], [inp(7), np('pc', 3)],
      [np('and', 0), np('pc', 4)],
      [inp(9), np('pc', 5)],
      [np('pc', 0), out(0)], [np('pc', 1), out(1)], [np('pc', 2), out(2)], [np('pc', 3), out(3)],
    ],
  },
  stage_20: {
    nodes: [
      { id: 'dec', type: 'DEC_2TO4' },
      { id: 'not', type: 'NOT' },
    ],
    wires: [
      [inp(0), np('dec', 0)], [inp(1), np('dec', 1)],
      [np('dec', 2), out(0)],
      [np('dec', 0), out(1)],
      [np('dec', 3), np('not', 0)], [np('not', 0), out(2)],
      [np('dec', 3), out(3)],
    ],
  },
  stage_21: {
    nodes: [
      { id: 'idec', type: 'INST_DEC' },
      { id: 'cpu', type: 'ARK4_CORE' },
      { id: 'cpc', type: 'COND_PC' },
    ],
    wires: [
      [inp(0), np('idec', 0)], [inp(1), np('idec', 1)],
      [inp(2), np('cpu', 0)], [inp(3), np('cpu', 1)], [inp(4), np('cpu', 2)], [inp(5), np('cpu', 3)],
      [inp(2), np('cpc', 4)], [inp(3), np('cpc', 5)], [inp(4), np('cpc', 6)], [inp(5), np('cpc', 7)],
      [np('idec', 0), np('cpu', 4)],
      [np('idec', 1), np('cpu', 5)],
      [np('idec', 2), np('cpu', 6)],
      [np('idec', 3), np('cpc', 8)],
      [inp(6), np('cpu', 7)],
      [inp(6), np('cpc', 9)],
      [np('cpu', 0), out(0)], [np('cpu', 1), out(1)], [np('cpu', 2), out(2)], [np('cpu', 3), out(3)],
      [np('cpu', 0), np('cpc', 0)], [np('cpu', 1), np('cpc', 1)], [np('cpu', 2), np('cpc', 2)], [np('cpu', 3), np('cpc', 3)],
      [np('cpc', 0), out(4)], [np('cpc', 1), out(5)], [np('cpc', 2), out(6)], [np('cpc', 3), out(7)],
    ],
  },
  stage_asm_enc: {
    inputs: ['LDI', 'ADD', 'SUB', 'JNZ'],
    outputs: ['I0', 'I1', 'KEY'],
    nodes: [
      { id: 'oi0', type: 'OR' },
      { id: 'oi1', type: 'OR' },
      { id: 'ok1', type: 'OR' },
      { id: 'ok2', type: 'OR' },
    ],
    wires: [
      [inp(1), np('oi0', 0)], [inp(3), np('oi0', 1)], [np('oi0', 0), out(0)],
      [inp(2), np('oi1', 0)], [inp(3), np('oi1', 1)], [np('oi1', 0), out(1)],
      [inp(0), np('ok1', 0)], [inp(1), np('ok1', 1)],
      [np('ok1', 0), np('ok2', 0)], [np('oi1', 0), np('ok2', 1)], [np('ok2', 0), out(2)],
    ],
  },
  stage_rom_4w: {
    nodes: [
      { id: 'dec', type: 'DEC_2TO4' },
      { id: 'oi0', type: 'OR' },
      { id: 'oi1', type: 'OR' },
      { id: 'om0', type: 'OR' },
      { id: 'om2', type: 'OR' },
    ],
    wires: [
      [inp(0), np('dec', 0)], [inp(1), np('dec', 1)],
      [np('dec', 1), np('oi0', 0)], [np('dec', 3), np('oi0', 1)], [np('oi0', 0), out(0)],
      [np('dec', 2), np('oi1', 0)], [np('dec', 3), np('oi1', 1)], [np('oi1', 0), out(1)],
      [np('dec', 0), np('om0', 0)], [np('dec', 1), np('om0', 1)], [np('om0', 0), out(2)],
      [np('dec', 1), out(3)],
      [np('dec', 0), np('om2', 0)], [np('dec', 2), np('om2', 1)], [np('om2', 0), out(4)],
      [np('dec', 3), out(5)],
    ],
  },
  // ============================================================================
  // CHAPTER 3 — THE LAND OF MEMORY (RAM, 8-Bit Data Path & ARK-8 Computer)
  // ============================================================================
  stage_27: {
    busMode: true,
    nodes: [
      { id: 'm01', type: 'MUX_4BIT', x: 220, y: 110 },
      { id: 'm23', type: 'MUX_4BIT', x: 220, y: 260 },
      { id: 'mout', type: 'MUX_4BIT', x: 430, y: 185 },
    ],
    wires: [
      [inp(0), np('m01', 0)], [inp(1), np('m01', 1)], [inp(4), np('m01', 2)],
      [inp(2), np('m23', 0)], [inp(3), np('m23', 1)], [inp(4), np('m23', 2)],
      [np('m01', 0), np('mout', 0)], [np('m23', 0), np('mout', 1)], [inp(5), np('mout', 2)],
      [np('mout', 0), out(0)],
    ],
  },
  stage_28: {
    busMode: true,
    nodes: [
      { id: 'dec', type: 'DEC_2TO4', x: 170, y: 140 },
      { id: 'we0', type: 'AND', x: 280, y: 60 },
      { id: 'we1', type: 'AND', x: 280, y: 140 },
      { id: 'we2', type: 'AND', x: 280, y: 220 },
      { id: 'we3', type: 'AND', x: 280, y: 300 },
      { id: 'r0', type: 'REG_4BIT', x: 400, y: 50 },
      { id: 'r1', type: 'REG_4BIT', x: 400, y: 140 },
      { id: 'r2', type: 'REG_4BIT', x: 400, y: 230 },
      { id: 'r3', type: 'REG_4BIT', x: 400, y: 320 },
      { id: 'mux', type: 'MUX4_4B', x: 560, y: 160 },
    ],
    wires: [
      [inp(0), np('dec', 0)], [inp(1), np('dec', 1)],
      [np('dec', 0), np('we0', 0)], [inp(3), np('we0', 1)],
      [np('dec', 1), np('we1', 0)], [inp(3), np('we1', 1)],
      [np('dec', 2), np('we2', 0)], [inp(3), np('we2', 1)],
      [np('dec', 3), np('we3', 0)], [inp(3), np('we3', 1)],
      [inp(2), np('r0', 0)], [np('we0', 0), np('r0', 1)], [inp(4), np('r0', 2)],
      [inp(2), np('r1', 0)], [np('we1', 0), np('r1', 1)], [inp(4), np('r1', 2)],
      [inp(2), np('r2', 0)], [np('we2', 0), np('r2', 1)], [inp(4), np('r2', 2)],
      [inp(2), np('r3', 0)], [np('we3', 0), np('r3', 1)], [inp(4), np('r3', 2)],
      [np('r0', 0), np('mux', 0)], [np('r1', 0), np('mux', 1)],
      [np('r2', 0), np('mux', 2)], [np('r3', 0), np('mux', 3)],
      [inp(0), np('mux', 4)], [inp(1), np('mux', 5)],
      [np('mux', 0), out(0)],
    ],
  },
  stage_29: {
    busMode: true,
    nodes: [
      { id: 'sa', type: 'SPLIT8', x: 180, y: 110 },
      { id: 'sb', type: 'SPLIT8', x: 180, y: 240 },
      { id: 'alo', type: 'ADD_4BIT', x: 340, y: 100 },
      { id: 'ahi', type: 'ADD_4BIT', x: 340, y: 240 },
      { id: 'js', type: 'JOIN8', x: 520, y: 170 },
    ],
    wires: [
      [inp(0), np('sa', 0)], [inp(1), np('sb', 0)],
      [np('sa', 0), np('alo', 0)], [np('sb', 0), np('alo', 1)], [inp(2), np('alo', 2)],
      [np('sa', 1), np('ahi', 0)], [np('sb', 1), np('ahi', 1)], [np('alo', 1), np('ahi', 2)],
      [np('alo', 0), np('js', 0)], [np('ahi', 0), np('js', 1)],
      [np('js', 0), out(0)], [np('ahi', 1), out(1)],
    ],
  },
  stage_30: {
    busMode: true,
    nodes: [
      { id: 'sd', type: 'SPLIT8', x: 170, y: 110 },
      { id: 'z0', type: 'CONST_0', x: 170, y: 230 },
      { id: 'orL', type: 'OR', x: 270, y: 310 },
      { id: 'mlo', type: 'MUX_4BIT', x: 310, y: 80 },
      { id: 'mhi', type: 'MUX_4BIT', x: 310, y: 200 },
      { id: 'rlo', type: 'REG_4BIT', x: 450, y: 80 },
      { id: 'rhi', type: 'REG_4BIT', x: 450, y: 200 },
      { id: 'jq', type: 'JOIN8', x: 580, y: 140 },
    ],
    wires: [
      [inp(0), np('sd', 0)],
      [inp(1), np('orL', 0)], [inp(2), np('orL', 1)],
      [np('sd', 0), np('mlo', 0)], [np('z0', 0), np('mlo', 1)], [inp(2), np('mlo', 2)],
      [np('sd', 1), np('mhi', 0)], [np('z0', 0), np('mhi', 1)], [inp(2), np('mhi', 2)],
      [np('mlo', 0), np('rlo', 0)], [np('orL', 0), np('rlo', 1)], [inp(3), np('rlo', 2)],
      [np('mhi', 0), np('rhi', 0)], [np('orL', 0), np('rhi', 1)], [inp(3), np('rhi', 2)],
      [np('rlo', 0), np('jq', 0)], [np('rhi', 0), np('jq', 1)],
      [np('jq', 0), out(0)],
    ],
  },
  stage_31: {
    busMode: true,
    nodes: [
      { id: 'sp', type: 'SPLIT4', x: 180, y: 150 },
      { id: 'x0', type: 'XOR', x: 330, y: 60 },
      { id: 'x1', type: 'XOR', x: 330, y: 130 },
      { id: 'x2', type: 'XOR', x: 330, y: 200 },
      { id: 'x3', type: 'XOR', x: 330, y: 270 },
      { id: 'jn', type: 'JOIN4', x: 490, y: 150 },
    ],
    wires: [
      [inp(0), np('sp', 0)],
      [np('sp', 0), np('x0', 0)], [inp(1), np('x0', 1)], [np('x0', 0), np('jn', 0)],
      [np('sp', 1), np('x1', 0)], [inp(1), np('x1', 1)], [np('x1', 0), np('jn', 1)],
      [np('sp', 2), np('x2', 0)], [inp(1), np('x2', 1)], [np('x2', 0), np('jn', 2)],
      [np('sp', 3), np('x3', 0)], [inp(1), np('x3', 1)], [np('x3', 0), np('jn', 3)],
      [np('jn', 0), out(0)],
    ],
  },
  stage_32: {
    busMode: true,
    nodes: [
      { id: 'sb', type: 'SPLIT8', x: 160, y: 170 },
      { id: 'xlo', type: 'XOR_4B', x: 260, y: 110 },
      { id: 'xhi', type: 'XOR_4B', x: 260, y: 230 },
      { id: 'jb', type: 'JOIN8', x: 360, y: 170 },
      { id: 'add', type: 'ADD_8B', x: 450, y: 130 },
      { id: 'sy', type: 'SPLIT8', x: 540, y: 230 },
      { id: 'zlo', type: 'ZERO_4BIT', x: 420, y: 310 },
      { id: 'zhi', type: 'ZERO_4BIT', x: 420, y: 380 },
      { id: 'zand', type: 'AND', x: 550, y: 340 },
      { id: 'sh', type: 'SPLIT4', x: 550, y: 420 },
    ],
    wires: [
      [inp(1), np('sb', 0)],
      [np('sb', 0), np('xlo', 0)], [inp(2), np('xlo', 1)],
      [np('sb', 1), np('xhi', 0)], [inp(2), np('xhi', 1)],
      [np('xlo', 0), np('jb', 0)], [np('xhi', 0), np('jb', 1)],
      [inp(0), np('add', 0)], [np('jb', 0), np('add', 1)], [inp(2), np('add', 2)],
      [np('add', 0), out(0)], [np('add', 1), out(2)],
      [np('add', 0), np('sy', 0)],
      [np('sy', 0), np('zlo', 0)], [np('sy', 1), np('zhi', 0)],
      [np('zlo', 0), np('zand', 0)], [np('zhi', 0), np('zand', 1)], [np('zand', 0), out(1)],
      [np('sy', 1), np('sh', 0)], [np('sh', 3), out(3)],
    ],
  },
  stage_33: {
    busMode: true,
    nodes: [
      { id: 's0', type: 'SPLIT8', x: 180, y: 60 },
      { id: 's1', type: 'SPLIT8', x: 180, y: 140 },
      { id: 's2', type: 'SPLIT8', x: 180, y: 220 },
      { id: 's3', type: 'SPLIT8', x: 180, y: 300 },
      { id: 'mlo', type: 'MUX4_4B', x: 360, y: 110 },
      { id: 'mhi', type: 'MUX4_4B', x: 360, y: 260 },
      { id: 'jy', type: 'JOIN8', x: 540, y: 185 },
    ],
    wires: [
      [inp(0), np('s0', 0)], [inp(1), np('s1', 0)], [inp(2), np('s2', 0)], [inp(3), np('s3', 0)],
      [np('s0', 0), np('mlo', 0)], [np('s1', 0), np('mlo', 1)], [np('s2', 0), np('mlo', 2)], [np('s3', 0), np('mlo', 3)],
      [inp(4), np('mlo', 4)], [inp(5), np('mlo', 5)],
      [np('s0', 1), np('mhi', 0)], [np('s1', 1), np('mhi', 1)], [np('s2', 1), np('mhi', 2)], [np('s3', 1), np('mhi', 3)],
      [inp(4), np('mhi', 4)], [inp(5), np('mhi', 5)],
      [np('mlo', 0), np('jy', 0)], [np('mhi', 0), np('jy', 1)],
      [np('jy', 0), out(0)],
    ],
  },
  stage_34: {
    busMode: true,
    nodes: [
      { id: 'dec', type: 'DEC_2TO4', x: 160, y: 150 },
      { id: 'we0', type: 'AND', x: 260, y: 60 },
      { id: 'we1', type: 'AND', x: 260, y: 140 },
      { id: 'we2', type: 'AND', x: 260, y: 220 },
      { id: 'we3', type: 'AND', x: 260, y: 300 },
      { id: 'r0', type: 'REG_8B', x: 370, y: 50 },
      { id: 'r1', type: 'REG_8B', x: 370, y: 140 },
      { id: 'r2', type: 'REG_8B', x: 370, y: 230 },
      { id: 'r3', type: 'REG_8B', x: 370, y: 320 },
      { id: 'ma', type: 'MUX4_8B', x: 540, y: 100 },
      { id: 'mb', type: 'MUX4_8B', x: 540, y: 270 },
    ],
    wires: [
      [inp(0), np('dec', 0)], [inp(1), np('dec', 1)],
      [np('dec', 0), np('we0', 0)], [inp(3), np('we0', 1)],
      [np('dec', 1), np('we1', 0)], [inp(3), np('we1', 1)],
      [np('dec', 2), np('we2', 0)], [inp(3), np('we2', 1)],
      [np('dec', 3), np('we3', 0)], [inp(3), np('we3', 1)],
      [inp(2), np('r0', 0)], [np('we0', 0), np('r0', 1)], [inp(8), np('r0', 2)], [inp(9), np('r0', 3)],
      [inp(2), np('r1', 0)], [np('we1', 0), np('r1', 1)], [inp(8), np('r1', 2)], [inp(9), np('r1', 3)],
      [inp(2), np('r2', 0)], [np('we2', 0), np('r2', 1)], [inp(8), np('r2', 2)], [inp(9), np('r2', 3)],
      [inp(2), np('r3', 0)], [np('we3', 0), np('r3', 1)], [inp(8), np('r3', 2)], [inp(9), np('r3', 3)],
      [np('r0', 0), np('ma', 0)], [np('r1', 0), np('ma', 1)], [np('r2', 0), np('ma', 2)], [np('r3', 0), np('ma', 3)],
      [inp(4), np('ma', 4)], [inp(5), np('ma', 5)], [np('ma', 0), out(0)],
      [np('r0', 0), np('mb', 0)], [np('r1', 0), np('mb', 1)], [np('r2', 0), np('mb', 2)], [np('r3', 0), np('mb', 3)],
      [inp(6), np('mb', 4)], [inp(7), np('mb', 5)], [np('mb', 0), out(1)],
    ],
  },
  stage_35: {
    busMode: true,
    nodes: [
      { id: 'sd', type: 'SPLIT8', x: 180, y: 170 },
      { id: 'rlo', type: 'RAM_4W', x: 340, y: 100 },
      { id: 'rhi', type: 'RAM_4W', x: 340, y: 240 },
      { id: 'jq', type: 'JOIN8', x: 520, y: 170 },
    ],
    wires: [
      [inp(2), np('sd', 0)],
      [inp(0), np('rlo', 0)], [inp(1), np('rlo', 1)], [np('sd', 0), np('rlo', 2)], [inp(3), np('rlo', 3)], [inp(4), np('rlo', 4)],
      [inp(0), np('rhi', 0)], [inp(1), np('rhi', 1)], [np('sd', 1), np('rhi', 2)], [inp(3), np('rhi', 3)], [inp(4), np('rhi', 4)],
      [np('rlo', 0), np('jq', 0)], [np('rhi', 0), np('jq', 1)],
      [np('jq', 0), out(0)],
    ],
  },
  stage_36: {
    busMode: true,
    nodes: [
      { id: 'sa', type: 'SPLIT4', x: 150, y: 130 },
      { id: 'dec', type: 'DEC_2TO4', x: 240, y: 210 },
      { id: 'we0', type: 'AND', x: 330, y: 60 },
      { id: 'we1', type: 'AND', x: 330, y: 140 },
      { id: 'we2', type: 'AND', x: 330, y: 220 },
      { id: 'we3', type: 'AND', x: 330, y: 300 },
      { id: 'b0', type: 'RAM4_8B', x: 430, y: 50 },
      { id: 'b1', type: 'RAM4_8B', x: 430, y: 140 },
      { id: 'b2', type: 'RAM4_8B', x: 430, y: 230 },
      { id: 'b3', type: 'RAM4_8B', x: 430, y: 320 },
      { id: 'mq', type: 'MUX4_8B', x: 580, y: 170 },
    ],
    wires: [
      [inp(0), np('sa', 0)],
      [np('sa', 2), np('dec', 0)], [np('sa', 3), np('dec', 1)],
      [np('dec', 0), np('we0', 0)], [inp(2), np('we0', 1)],
      [np('dec', 1), np('we1', 0)], [inp(2), np('we1', 1)],
      [np('dec', 2), np('we2', 0)], [inp(2), np('we2', 1)],
      [np('dec', 3), np('we3', 0)], [inp(2), np('we3', 1)],
      [np('sa', 0), np('b0', 0)], [np('sa', 1), np('b0', 1)], [inp(1), np('b0', 2)], [np('we0', 0), np('b0', 3)], [inp(3), np('b0', 4)],
      [np('sa', 0), np('b1', 0)], [np('sa', 1), np('b1', 1)], [inp(1), np('b1', 2)], [np('we1', 0), np('b1', 3)], [inp(3), np('b1', 4)],
      [np('sa', 0), np('b2', 0)], [np('sa', 1), np('b2', 1)], [inp(1), np('b2', 2)], [np('we2', 0), np('b2', 3)], [inp(3), np('b2', 4)],
      [np('sa', 0), np('b3', 0)], [np('sa', 1), np('b3', 1)], [inp(1), np('b3', 2)], [np('we3', 0), np('b3', 3)], [inp(3), np('b3', 4)],
      [np('b0', 0), np('mq', 0)], [np('b1', 0), np('mq', 1)], [np('b2', 0), np('mq', 2)], [np('b3', 0), np('mq', 3)],
      [np('sa', 2), np('mq', 4)], [np('sa', 3), np('mq', 5)],
      [np('mq', 0), out(0)],
    ],
  },
  stage_37: {
    busMode: true,
    nodes: [
      { id: 'sv', type: 'SPLIT8', x: 160, y: 70 },
      { id: 'zlo', type: 'ZERO_4BIT', x: 250, y: 50 },
      { id: 'zhi', type: 'ZERO_4BIT', x: 250, y: 120 },
      { id: 'zand', type: 'AND', x: 350, y: 80 },
      { id: 'notZ', type: 'NOT', x: 430, y: 80 },
      { id: 'jmpA', type: 'AND', x: 510, y: 100 },
      { id: 'z0', type: 'CONST_0', x: 160, y: 240 },
      { id: 'c1', type: 'CONST_1', x: 160, y: 310 },
      { id: 'add', type: 'ADD_8B', x: 270, y: 240 },
      { id: 'mux', type: 'MUX4_8B', x: 410, y: 230 },
      { id: 'notH', type: 'NOT', x: 410, y: 370 },
      { id: 'reg', type: 'REG_8B', x: 550, y: 240 },
    ],
    wires: [
      [inp(0), np('sv', 0)],
      [np('sv', 0), np('zlo', 0)], [np('sv', 1), np('zhi', 0)],
      [np('zlo', 0), np('zand', 0)], [np('zhi', 0), np('zand', 1)],
      [np('zand', 0), np('notZ', 0)],
      [np('notZ', 0), np('jmpA', 0)], [inp(2), np('jmpA', 1)],
      [np('reg', 0), np('add', 0)], [np('z0', 0), np('add', 1)], [np('c1', 0), np('add', 2)],
      [np('add', 0), np('mux', 0)], [inp(1), np('mux', 1)], [np('z0', 0), np('mux', 2)], [np('z0', 0), np('mux', 3)],
      [np('jmpA', 0), np('mux', 4)], [np('z0', 0), np('mux', 5)],
      [inp(3), np('notH', 0)],
      [np('mux', 0), np('reg', 0)], [np('notH', 0), np('reg', 1)], [inp(4), np('reg', 2)], [inp(5), np('reg', 3)],
      [np('reg', 0), out(0)],
    ],
  },
  stage_38: {
    nodes: [
      { id: 'elo', type: 'ASM_ENC', x: 200, y: 110 },
      { id: 'ehi', type: 'ASM_ENC', x: 200, y: 260 },
      { id: 'o0', type: 'OR', x: 420, y: 90 },
      { id: 'o1', type: 'OR', x: 420, y: 185 },
      { id: 'ok', type: 'OR', x: 420, y: 285 },
    ],
    wires: [
      [inp(0), np('elo', 0)], [inp(1), np('elo', 1)], [inp(2), np('elo', 2)], [inp(3), np('elo', 3)],
      [inp(4), np('ehi', 0)], [inp(5), np('ehi', 1)], [inp(6), np('ehi', 2)], [inp(7), np('ehi', 3)],
      [np('elo', 0), np('o0', 0)], [np('ehi', 0), np('o0', 1)], [np('o0', 0), out(0)],
      [np('elo', 1), np('o1', 0)], [np('ehi', 1), np('o1', 1)], [np('o1', 0), out(1)],
      [np('ehi', 2), out(2)],
      [np('elo', 2), np('ok', 0)], [np('ehi', 2), np('ok', 1)], [np('ok', 0), out(3)],
    ],
  },
  stage_39: {
    nodes: [
      { id: 'dec', type: 'DEC_2TO4', x: 160, y: 130 },
      { id: 'n2', type: 'NOT', x: 160, y: 280 },
      { id: 'a_sub', type: 'AND', x: 310, y: 40 },
      { id: 'a_addi', type: 'AND', x: 310, y: 100 },
      { id: 'a_ldi', type: 'AND', x: 310, y: 160 },
      { id: 'a_ld', type: 'AND', x: 310, y: 220 },
      { id: 'a_st', type: 'AND', x: 310, y: 280 },
      { id: 'a_br', type: 'AND', x: 310, y: 340 },
      { id: 'a_hlt', type: 'AND', x: 310, y: 400 },
      { id: 'o_no1', type: 'OR', x: 440, y: 300 },
      { id: 'o_no2', type: 'OR', x: 520, y: 330 },
      { id: 'n_we', type: 'NOT', x: 590, y: 240 },
    ],
    wires: [
      [inp(0), np('dec', 0)], [inp(1), np('dec', 1)], [inp(2), np('n2', 0)],
      [np('dec', 2), np('a_sub', 0)], [np('n2', 0), np('a_sub', 1)], [np('a_sub', 0), out(0)],
      [np('dec', 2), np('a_addi', 0)], [inp(2), np('a_addi', 1)], [np('a_addi', 0), out(1)],
      [np('dec', 0), np('a_ldi', 0)], [np('n2', 0), np('a_ldi', 1)], [np('a_ldi', 0), out(2)],
      [np('dec', 0), np('a_ld', 0)], [inp(2), np('a_ld', 1)], [np('a_ld', 0), out(3)],
      [np('dec', 1), np('a_st', 0)], [inp(2), np('a_st', 1)], [np('a_st', 0), out(5)],
      [np('dec', 3), np('a_br', 0)], [np('n2', 0), np('a_br', 1)], [np('a_br', 0), out(6)],
      [np('dec', 3), np('a_hlt', 0)], [inp(2), np('a_hlt', 1)], [np('a_hlt', 0), out(7)],
      [np('a_br', 0), np('o_no1', 0)], [np('a_st', 0), np('o_no1', 1)],
      [np('o_no1', 0), np('o_no2', 0)], [np('a_hlt', 0), np('o_no2', 1)],
      [np('o_no2', 0), np('n_we', 0)], [np('n_we', 0), out(4)],
    ],
  },
  stage_40: {
    busMode: true,
    nodes: [
      { id: 'dec', type: 'INST_DEC8', x: 170, y: 60 },
      { id: 'rf', type: 'REGFILE_4', x: 330, y: 80 },
      { id: 'z0', type: 'CONST_0', x: 170, y: 260 },
      { id: 'simm', type: 'SPLIT8', x: 170, y: 340 },
      { id: 'mb', type: 'MUX4_8B', x: 470, y: 170 },
      { id: 'alu', type: 'ALU_8B', x: 590, y: 80 },
      { id: 'ram', type: 'SRAM_16B', x: 330, y: 320 },
      { id: 'mwb', type: 'MUX4_8B', x: 480, y: 330 },
      { id: 'pc', type: 'PC_8B', x: 590, y: 250 },
    ],
    wires: [
      [inp(0), np('dec', 0)], [inp(1), np('dec', 1)], [inp(2), np('dec', 2)],
      // REGFILE_4: WA0, WA1, WD, WE, RA0, RA1, RB0, RB1, RST, CLK
      [inp(3), np('rf', 0)], [inp(4), np('rf', 1)], [np('mwb', 0), np('rf', 2)], [np('dec', 4), np('rf', 3)],
      [inp(3), np('rf', 4)], [inp(4), np('rf', 5)], [inp(5), np('rf', 6)], [inp(6), np('rf', 7)],
      [inp(8), np('rf', 8)], [inp(9), np('rf', 9)],
      // ALU B-MUX: QB vs IMM
      [np('rf', 1), np('mb', 0)], [inp(7), np('mb', 1)], [np('z0', 0), np('mb', 2)], [np('z0', 0), np('mb', 3)],
      [np('dec', 1), np('mb', 4)], [np('z0', 0), np('mb', 5)],
      // ALU_8B: QA, B_in, SUB
      [np('rf', 0), np('alu', 0)], [np('mb', 0), np('alu', 1)], [np('dec', 0), np('alu', 2)],
      // SRAM_16B: IMM[3:0], QB, MEM_WE, CLK
      [inp(7), np('simm', 0)],
      [np('simm', 0), np('ram', 0)], [np('rf', 1), np('ram', 1)], [np('dec', 5), np('ram', 2)], [inp(9), np('ram', 3)],
      // Writeback MUX4_8B: 00=ALU, 01=IMM, 10=MEM, 11=0
      [np('alu', 0), np('mwb', 0)], [inp(7), np('mwb', 1)], [np('ram', 0), np('mwb', 2)], [np('z0', 0), np('mwb', 3)],
      [np('dec', 2), np('mwb', 4)], [np('dec', 3), np('mwb', 5)],
      // PC_8B: V=QA, J=IMM, BR, HALT, RST, CLK
      [np('rf', 0), np('pc', 0)], [inp(7), np('pc', 1)], [np('dec', 6), np('pc', 2)],
      [np('dec', 7), np('pc', 3)], [inp(8), np('pc', 4)], [inp(9), np('pc', 5)],
      // Outputs: QA[7:0], MEM[7:0], PC[7:0], Z, HALT
      [np('rf', 0), out(0)], [np('ram', 0), out(1)], [np('pc', 0), out(2)],
      [np('alu', 1), out(3)], [np('dec', 7), out(4)],
    ],
  },
  // ============================================================================
  // CHAPTER 4 — OS-READY PC HARDWARE COMPLETE (ARK8_OS_HW, STAGES 43–52)
  // ============================================================================
  stage_43: {
    busMode: true,
    nodes: [
      { id: 'z0', type: 'CONST_0', x: 150, y: 240 },
      { id: 'c1', type: 'CONST_1', x: 150, y: 340 },
      { id: 'amux', type: 'MUX4_8B', x: 250, y: 80 },
      { id: 'sp', type: 'SPLIT8', x: 390, y: 120 },
      { id: 'zh', type: 'ZERO_4BIT', x: 500, y: 60 },
      { id: 'arom', type: 'AND', x: 610, y: 80 },
      { id: 'invh', type: 'XOR_4B', x: 490, y: 180 },
      { id: 'zf', type: 'ZERO_4BIT', x: 610, y: 180 },
      { id: 'oblk', type: 'OR', x: 500, y: 290 },
      { id: 'nblk', type: 'NOT', x: 590, y: 290 },
      { id: 'arwe', type: 'AND', x: 670, y: 310 },
    ],
    wires: [
      [inp(0), np('amux', 0)], [inp(1), np('amux', 1)], [np('z0', 0), np('amux', 2)], [np('z0', 0), np('amux', 3)],
      [inp(2), np('amux', 4)], [np('z0', 0), np('amux', 5)],
      [np('amux', 0), out(0)],
      [np('amux', 0), np('sp', 0)],
      [np('sp', 1), np('zh', 0)],
      [inp(3), np('arom', 0)], [np('zh', 0), np('arom', 1)], [np('arom', 0), out(1)],
      [np('sp', 1), np('invh', 0)], [np('c1', 0), np('invh', 1)],
      [np('invh', 0), np('zf', 0)], [np('zf', 0), out(2)],
      [np('arom', 0), np('oblk', 0)], [np('zf', 0), np('oblk', 1)],
      [np('oblk', 0), np('nblk', 0)],
      [inp(4), np('arwe', 0)], [np('nblk', 0), np('arwe', 1)], [np('arwe', 0), out(3)],
    ],
  },
  stage_44: {
    busMode: true,
    nodes: [
      { id: 's8', type: 'SPLIT8', x: 150, y: 120 },
      { id: 's4', type: 'SPLIT4', x: 260, y: 120 },
      { id: 'o23', type: 'OR', x: 370, y: 250 },
      { id: 'n23', type: 'NOT', x: 460, y: 250 },
      { id: 'en', type: 'AND', x: 550, y: 250 },
      { id: 'dec', type: 'DEC_2TO4', x: 380, y: 80 },
      { id: 'a0', type: 'AND', x: 560, y: 40 },
      { id: 'a1', type: 'AND', x: 560, y: 100 },
      { id: 'a2', type: 'AND', x: 560, y: 160 },
      { id: 'a3', type: 'AND', x: 560, y: 220 },
      { id: 'awe', type: 'AND', x: 560, y: 330 },
    ],
    wires: [
      [inp(0), np('s8', 0)],
      [np('s8', 0), np('s4', 0)],
      [np('s4', 2), np('o23', 0)], [np('s4', 3), np('o23', 1)],
      [np('o23', 0), np('n23', 0)],
      [inp(1), np('en', 0)], [np('n23', 0), np('en', 1)],
      [np('s4', 0), np('dec', 0)], [np('s4', 1), np('dec', 1)],
      [np('dec', 0), np('a0', 0)], [np('en', 0), np('a0', 1)], [np('a0', 0), out(0)],
      [np('dec', 1), np('a1', 0)], [np('en', 0), np('a1', 1)], [np('a1', 0), out(1)],
      [np('dec', 2), np('a2', 0)], [np('en', 0), np('a2', 1)], [np('a2', 0), out(2)],
      [np('dec', 3), np('a3', 0)], [np('en', 0), np('a3', 1)], [np('a3', 0), out(3)],
      [inp(1), np('awe', 0)], [inp(2), np('awe', 1)], [np('awe', 0), out(4)],
    ],
  },
  stage_45: {
    busMode: true,
    nodes: [
      { id: 'z0', type: 'CONST_0', x: 140, y: 50 },
      { id: 'c1', type: 'CONST_1', x: 140, y: 120 },
      { id: 'j4', type: 'JOIN4', x: 230, y: 60 },
      { id: 'one', type: 'JOIN8', x: 330, y: 60 },
      { id: 'init', type: 'JOIN8', x: 330, y: 340 },
      { id: 'os0', type: 'OR', x: 230, y: 210 },
      { id: 'os1', type: 'OR', x: 230, y: 290 },
      { id: 'alu', type: 'ALU_8B', x: 440, y: 60 },
      { id: 'mea', type: 'MUX4_8B', x: 580, y: 60 },
      { id: 'mop', type: 'MUX4_8B', x: 360, y: 200 },
      { id: 'mrst', type: 'MUX4_8B', x: 500, y: 230 },
      { id: 'olen', type: 'OR', x: 500, y: 380 },
      { id: 'reg', type: 'REG_8B', x: 630, y: 230 },
    ],
    wires: [
      [np('c1', 0), np('j4', 0)], [np('z0', 0), np('j4', 1)], [np('z0', 0), np('j4', 2)], [np('z0', 0), np('j4', 3)],
      [np('j4', 0), np('one', 0)], [np('z0', 0), np('one', 1)],
      [np('z0', 0), np('init', 0)], [np('c1', 0), np('init', 1)],
      [inp(1), np('os0', 0)], [inp(3), np('os0', 1)],
      [inp(2), np('os1', 0)], [inp(3), np('os1', 1)],
      [np('reg', 0), np('alu', 0)], [np('one', 0), np('alu', 1)], [inp(1), np('alu', 2)],
      [np('reg', 0), np('mea', 0)], [np('alu', 0), np('mea', 1)], [np('z0', 0), np('mea', 2)], [np('z0', 0), np('mea', 3)],
      [inp(1), np('mea', 4)], [np('z0', 0), np('mea', 5)],
      [np('reg', 0), np('mop', 0)], [np('alu', 0), np('mop', 1)], [np('alu', 0), np('mop', 2)], [inp(0), np('mop', 3)],
      [np('os0', 0), np('mop', 4)], [np('os1', 0), np('mop', 5)],
      [np('mop', 0), np('mrst', 0)], [np('init', 0), np('mrst', 1)], [np('z0', 0), np('mrst', 2)], [np('z0', 0), np('mrst', 3)],
      [inp(5), np('mrst', 4)], [np('z0', 0), np('mrst', 5)],
      [inp(4), np('olen', 0)], [inp(5), np('olen', 1)],
      [np('mrst', 0), np('reg', 0)], [np('olen', 0), np('reg', 1)], [np('z0', 0), np('reg', 2)], [inp(6), np('reg', 3)],
      [np('reg', 0), out(0)], [np('mea', 0), out(1)],
    ],
  },
  stage_46: {
    busMode: true,
    nodes: [
      { id: 'c1', type: 'CONST_1', x: 180, y: 240 },
      { id: 'alu', type: 'ALU_8B', x: 330, y: 120 },
      { id: 'nlt', type: 'NOT', x: 520, y: 200 },
    ],
    wires: [
      [inp(0), np('alu', 0)], [inp(1), np('alu', 1)], [np('c1', 0), np('alu', 2)],
      [np('alu', 1), out(0)], [np('alu', 2), out(2)],
      [np('alu', 2), np('nlt', 0)], [np('nlt', 0), out(1)],
    ],
  },
  stage_47: {
    busMode: true,
    nodes: [
      { id: 'z0', type: 'CONST_0', x: 150, y: 60 },
      { id: 'c1', type: 'CONST_1', x: 150, y: 140 },
      { id: 'j4', type: 'JOIN4', x: 240, y: 80 },
      { id: 'one', type: 'JOIN8', x: 340, y: 80 },
      { id: 'alu', type: 'ALU_8B', x: 450, y: 60 },
      { id: 'cmp0', type: 'CMP_8B', x: 250, y: 260 },
      { id: 'orld', type: 'OR', x: 390, y: 260 },
      { id: 'mux', type: 'MUX4_8B', x: 510, y: 210 },
      { id: 'reg', type: 'REG_8B', x: 650, y: 160 },
    ],
    wires: [
      [np('c1', 0), np('j4', 0)], [np('z0', 0), np('j4', 1)], [np('z0', 0), np('j4', 2)], [np('z0', 0), np('j4', 3)],
      [np('j4', 0), np('one', 0)], [np('z0', 0), np('one', 1)],
      [np('reg', 0), np('alu', 0)], [np('one', 0), np('alu', 1)], [np('c1', 0), np('alu', 2)],
      [np('reg', 0), np('cmp0', 0)], [np('z0', 0), np('cmp0', 1)],
      [inp(1), np('orld', 0)], [np('alu', 1), np('orld', 1)],
      [np('alu', 0), np('mux', 0)], [inp(0), np('mux', 1)], [np('z0', 0), np('mux', 2)], [inp(0), np('mux', 3)],
      [np('orld', 0), np('mux', 4)], [np('cmp0', 0), np('mux', 5)],
      [np('mux', 0), np('reg', 0)], [np('c1', 0), np('reg', 1)], [inp(2), np('reg', 2)], [inp(3), np('reg', 3)],
      [np('reg', 0), out(0)], [np('alu', 1), out(1)],
    ],
  },
  stage_48: {
    busMode: true,
    nodes: [
      { id: 'z0', type: 'CONST_0', x: 150, y: 310 },
      { id: 'cmp', type: 'CMP_8B', x: 270, y: 60 },
      { id: 'add', type: 'ADD_8B', x: 270, y: 190 },
      { id: 'mux', type: 'MUX4_8B', x: 430, y: 180 },
      { id: 'oob', type: 'OR', x: 430, y: 60 },
      { id: 'nu', type: 'NOT', x: 430, y: 330 },
      { id: 'auf', type: 'AND', x: 540, y: 90 },
      { id: 'aflt', type: 'AND', x: 640, y: 110 },
      { id: 'bus', type: 'MEM_BUS8', x: 560, y: 240 },
      { id: 'amm', type: 'AND', x: 690, y: 280 },
    ],
    wires: [
      [inp(0), np('cmp', 0)], [inp(2), np('cmp', 1)],
      [inp(1), np('add', 0)], [inp(0), np('add', 1)], [np('z0', 0), np('add', 2)],
      [np('add', 0), np('mux', 0)], [inp(0), np('mux', 1)], [np('z0', 0), np('mux', 2)], [np('z0', 0), np('mux', 3)],
      [inp(3), np('mux', 4)], [np('z0', 0), np('mux', 5)], [np('mux', 0), out(0)],
      [np('cmp', 2), np('oob', 0)], [np('add', 1), np('oob', 1)],
      [inp(3), np('nu', 0)],
      [np('nu', 0), np('auf', 0)], [np('oob', 0), np('auf', 1)],
      [np('auf', 0), np('aflt', 0)], [inp(4), np('aflt', 1)], [np('aflt', 0), out(1)],
      [np('mux', 0), np('bus', 0)], [np('z0', 0), np('bus', 1)], [np('z0', 0), np('bus', 2)], [np('z0', 0), np('bus', 3)], [np('z0', 0), np('bus', 4)],
      [np('bus', 2), np('amm', 0)], [inp(4), np('amm', 1)], [np('amm', 0), out(2)],
    ],
  },
  stage_49: {
    busMode: false,
    nodes: [
      { id: 'opr', type: 'OR', x: 170, y: 60 },
      { id: 'nk', type: 'NOT', x: 170, y: 160 },
      { id: 'apf', type: 'AND', x: 290, y: 80 },
      { id: 'airq', type: 'AND', x: 290, y: 180 },
      { id: 'oflt', type: 'OR', x: 410, y: 100 },
      { id: 'ois', type: 'OR', x: 410, y: 200 },
      { id: 'otr', type: 'OR', x: 520, y: 150 },
      { id: 'nsf', type: 'NOT', x: 630, y: 210 },
      { id: 'oesc', type: 'OR', x: 410, y: 310 },
      { id: 'ni', type: 'NOT', x: 170, y: 350 },
      { id: 'ahd', type: 'AND', x: 290, y: 350 },
      { id: 'okn', type: 'OR', x: 520, y: 330 },
      { id: 'ff', type: 'D_FF', x: 630, y: 320 },
    ],
    wires: [
      [inp(0), np('opr', 0)], [inp(1), np('opr', 1)],
      [np('ff', 0), np('nk', 0)],
      [np('nk', 0), np('apf', 0)], [np('opr', 0), np('apf', 1)],
      [inp(3), np('airq', 0)], [np('nk', 0), np('airq', 1)], [np('airq', 0), out(1)],
      [inp(5), np('oflt', 0)], [np('apf', 0), np('oflt', 1)], [np('oflt', 0), out(2)],
      [np('airq', 0), np('ois', 0)], [inp(4), np('ois', 1)],
      [np('oflt', 0), np('otr', 0)], [np('ois', 0), np('otr', 1)], [np('otr', 0), out(3)],
      [np('otr', 0), np('nsf', 0)], [np('nsf', 0), out(4)],
      [inp(6), np('oesc', 0)], [np('otr', 0), np('oesc', 1)],
      [inp(2), np('ni', 0)],
      [np('ff', 0), np('ahd', 0)], [np('ni', 0), np('ahd', 1)],
      [np('oesc', 0), np('okn', 0)], [np('ahd', 0), np('okn', 1)],
      [np('okn', 0), np('ff', 0)], [inp(7), np('ff', 1)], [np('ff', 0), out(0)],
    ],
  },
  stage_50: {
    busMode: true,
    nodes: [
      { id: 'z0', type: 'CONST_0', x: 140, y: 50 },
      { id: 'c1', type: 'CONST_1', x: 140, y: 120 },
      { id: 'sf', type: 'SPLIT4', x: 140, y: 200 },
      { id: 'nsys', type: 'NOT', x: 140, y: 310 },
      { id: 'airq', type: 'AND', x: 230, y: 310 },
      { id: 'enc', type: 'ASM_ENC', x: 320, y: 290 },
      { id: 'j4', type: 'JOIN4', x: 430, y: 310 },
      { id: 'j8', type: 'JOIN8', x: 520, y: 310 },
      { id: 'add1', type: 'ADD_8B', x: 640, y: 50 },
      { id: 'mepc', type: 'MUX4_8B', x: 500, y: 50 },
      { id: 'epc', type: 'REG_8B', x: 640, y: 160 },
      { id: 'os0', type: 'OR', x: 250, y: 180 },
      { id: 'os1', type: 'OR', x: 250, y: 240 },
      { id: 'ojmp', type: 'OR', x: 250, y: 120 },
      { id: 'ofc', type: 'OR', x: 350, y: 140 },
      { id: 'obr', type: 'OR', x: 440, y: 140 },
      { id: 'mv', type: 'MUX4_8B', x: 360, y: 40 },
      { id: 'mj', type: 'MUX4_8B', x: 500, y: 180 },
      { id: 'pc', type: 'PC_8B', x: 640, y: 290 },
    ],
    wires: [
      [inp(3), np('sf', 0)],
      [inp(5), np('nsys', 0)],
      [inp(4), np('airq', 0)], [np('nsys', 0), np('airq', 1)],
      [np('z0', 0), np('enc', 0)], [np('airq', 0), np('enc', 1)], [inp(5), np('enc', 2)], [inp(6), np('enc', 3)],
      [np('z0', 0), np('j4', 0)], [np('z0', 0), np('j4', 1)], [np('enc', 0), np('j4', 2)], [np('enc', 1), np('j4', 3)],
      [np('j4', 0), np('j8', 0)], [np('z0', 0), np('j8', 1)],
      [np('pc', 0), np('add1', 0)], [np('z0', 0), np('add1', 1)], [np('c1', 0), np('add1', 2)],
      [np('pc', 0), np('mepc', 0)], [np('add1', 0), np('mepc', 1)], [np('z0', 0), np('mepc', 2)], [np('z0', 0), np('mepc', 3)],
      [inp(5), np('mepc', 4)], [np('z0', 0), np('mepc', 5)],
      [np('mepc', 0), np('epc', 0)], [np('enc', 2), np('epc', 1)], [inp(8), np('epc', 2)], [inp(9), np('epc', 3)],
      [np('enc', 2), np('os0', 0)], [np('sf', 2), np('os0', 1)],
      [np('enc', 2), np('os1', 0)], [inp(7), np('os1', 1)],
      [np('sf', 1), np('ojmp', 0)], [np('sf', 2), np('ojmp', 1)],
      [np('os1', 0), np('ofc', 0)], [np('ojmp', 0), np('ofc', 1)],
      [np('sf', 0), np('obr', 0)], [np('ofc', 0), np('obr', 1)],
      [inp(0), np('mv', 0)], [np('c1', 0), np('mv', 1)], [np('z0', 0), np('mv', 2)], [np('z0', 0), np('mv', 3)],
      [np('ofc', 0), np('mv', 4)], [np('z0', 0), np('mv', 5)],
      [inp(1), np('mj', 0)], [inp(2), np('mj', 1)], [np('epc', 0), np('mj', 2)], [np('j8', 0), np('mj', 3)],
      [np('os0', 0), np('mj', 4)], [np('os1', 0), np('mj', 5)],
      [np('mv', 0), np('pc', 0)], [np('mj', 0), np('pc', 1)], [np('obr', 0), np('pc', 2)],
      [np('sf', 3), np('pc', 3)], [inp(8), np('pc', 4)], [inp(9), np('pc', 5)],
      [np('pc', 0), out(0)], [np('epc', 0), out(1)], [np('add1', 0), out(2)],
    ],
  },
  stage_51: {
    busMode: true,
    nodes: [
      { id: 'sop', type: 'SPLIT4', x: 140, y: 170 },
      { id: 'd8', type: 'INST_DEC8', x: 240, y: 50 },
      { id: 'dec', type: 'DEC_2TO4', x: 240, y: 260 },
      { id: 'z0', type: 'CONST_0', x: 140, y: 50 },
      { id: 'n3', type: 'NOT', x: 240, y: 400 },
      { id: 'sp1', type: 'AND', x: 370, y: 220 },
      { id: 'sp0', type: 'AND', x: 370, y: 280 },
      { id: 'stk', type: 'OR', x: 470, y: 250 },
      { id: 'ind', type: 'AND', x: 370, y: 340 },
      { id: 'pop', type: 'AND', x: 370, y: 40 },
      { id: 'wd1', type: 'OR', x: 470, y: 50 },
      { id: 'rwe', type: 'MUX', x: 470, y: 120 },
      { id: 'mwe', type: 'OR', x: 470, y: 190 },
      { id: 'mop', type: 'OR', x: 560, y: 190 },
      { id: 'call', type: 'AND', x: 560, y: 280 },
      { id: 'ret', type: 'AND', x: 560, y: 340 },
      { id: 'sys', type: 'AND', x: 370, y: 400 },
      { id: 'iret', type: 'AND', x: 470, y: 400 },
      { id: 'hlt', type: 'AND', x: 560, y: 400 },
      { id: 'jc', type: 'JOIN4', x: 370, y: 110 },
      { id: 'mc', type: 'MUX_4BIT', x: 560, y: 40 },
      { id: 'jm', type: 'JOIN4', x: 660, y: 120 },
      { id: 'js', type: 'JOIN4', x: 660, y: 240 },
    ],
    wires: [
      [inp(0), np('sop', 0)],
      [np('sop', 0), np('d8', 0)], [np('sop', 1), np('d8', 1)], [np('sop', 2), np('d8', 2)],
      [np('sop', 1), np('dec', 0)], [np('sop', 2), np('dec', 1)],
      [np('sop', 3), np('n3', 0)],
      [np('sop', 3), np('sp1', 0)], [np('dec', 0), np('sp1', 1)],
      [np('sop', 3), np('sp0', 0)], [np('dec', 1), np('sp0', 1)],
      [np('sp0', 0), np('stk', 0)], [np('sp1', 0), np('stk', 1)],
      [np('sop', 3), np('ind', 0)], [np('dec', 2), np('ind', 1)],
      [np('sop', 3), np('pop', 0)], [np('d8', 2), np('pop', 1)],
      [np('d8', 3), np('wd1', 0)], [np('pop', 0), np('wd1', 1)],
      [np('d8', 4), np('rwe', 0)], [np('wd1', 0), np('rwe', 1)], [np('sop', 3), np('rwe', 2)],
      [np('d8', 5), np('mwe', 0)], [np('sp0', 0), np('mwe', 1)],
      [np('dec', 2), np('mop', 0)], [np('stk', 0), np('mop', 1)],
      [np('sp0', 0), np('call', 0)], [np('sop', 0), np('call', 1)], [np('call', 0), out(3)],
      [np('sp1', 0), np('ret', 0)], [np('sop', 0), np('ret', 1)], [np('ret', 0), out(4)],
      [np('sop', 3), np('sys', 0)], [np('d8', 1), np('sys', 1)], [np('sys', 0), out(5)],
      [np('sop', 3), np('iret', 0)], [np('d8', 7), np('iret', 1)], [np('iret', 0), out(6)],
      [np('n3', 0), np('hlt', 0)], [np('d8', 7), np('hlt', 1)], [np('hlt', 0), out(7)],
      [np('d8', 7), out(8)],
      [np('d8', 0), np('jc', 0)], [np('d8', 1), np('jc', 1)], [np('d8', 2), np('jc', 2)], [np('d8', 6), np('jc', 3)],
      [np('jc', 0), np('mc', 0)], [np('z0', 0), np('mc', 1)], [np('sop', 3), np('mc', 2)], [np('mc', 0), out(0)],
      [np('wd1', 0), np('jm', 0)], [np('rwe', 0), np('jm', 1)], [np('mwe', 0), np('jm', 2)], [np('mop', 0), np('jm', 3)], [np('jm', 0), out(1)],
      [np('ind', 0), np('js', 0)], [np('stk', 0), np('js', 1)], [np('sp0', 0), np('js', 2)], [np('sp1', 0), np('js', 3)], [np('js', 0), out(2)],
    ],
  },
  stage_52: {
    busMode: true,
    nodes: [
      { id: 'dec', type: 'INST_DEC16', x: 140, y: 40 },
      { id: 'sc', type: 'SPLIT4', x: 270, y: 40 },
      { id: 'sm', type: 'SPLIT4', x: 270, y: 120 },
      { id: 'ss', type: 'SPLIT4', x: 270, y: 200 },
      { id: 'sreg', type: 'SPLIT4', x: 140, y: 290 },
      { id: 'z0', type: 'CONST_0', x: 140, y: 390 },
      { id: 'rf', type: 'REGFILE_4', x: 370, y: 40 },
      { id: 'mb', type: 'MUX4_8B', x: 520, y: 40 },
      { id: 'alu', type: 'ALU_8B', x: 660, y: 40 },
      { id: 'mwb', type: 'MUX4_8B', x: 520, y: 180 },
      { id: 'sp', type: 'STACK_PTR', x: 370, y: 300 },
      { id: 'mda', type: 'MUX4_8B', x: 520, y: 320 },
      { id: 'mmu', type: 'MMU_8B', x: 660, y: 200 },
      { id: 'priv', type: 'PRIV_CTRL', x: 660, y: 340 },
      { id: 'jfl', type: 'JOIN4', x: 370, y: 470 },
      { id: 'vec', type: 'IRQ_VEC', x: 520, y: 470 },
      { id: 'mwd', type: 'MUX4_8B', x: 660, y: 490 },
      { id: 'arwe', type: 'AND', x: 270, y: 310 },
      { id: 'amwe', type: 'AND', x: 270, y: 380 },
      { id: 'ahlt', type: 'AND', x: 270, y: 450 },
    ],
    wires: [
      [inp(0), np('dec', 0)],
      [np('dec', 0), np('sc', 0)],
      [np('dec', 1), np('sm', 0)],
      [np('dec', 2), np('ss', 0)],
      [inp(1), np('sreg', 0)],
      // Safety gates (suppressed by SAFE=NOT(TRAP), HALT restricted to Kernel K=1)
      [np('sm', 1), np('arwe', 0)], [np('priv', 4), np('arwe', 1)],
      [np('sm', 2), np('amwe', 0)], [np('priv', 4), np('amwe', 1)],
      [np('dec', 7), np('ahlt', 0)], [np('priv', 0), np('ahlt', 1)],
      // REGFILE_4: WA0,WA1, WD, WE, RA0,RA1, RB0,RB1, RST, CLK
      [np('sreg', 2), np('rf', 0)], [np('sreg', 3), np('rf', 1)], [np('mwb', 0), np('rf', 2)], [np('arwe', 0), np('rf', 3)],
      [np('sreg', 2), np('rf', 4)], [np('sreg', 3), np('rf', 5)], [np('sreg', 0), np('rf', 6)], [np('sreg', 1), np('rf', 7)],
      [inp(8), np('rf', 8)], [inp(9), np('rf', 9)],
      // ALU B-MUX & ALU_8B
      [np('rf', 1), np('mb', 0)], [inp(2), np('mb', 1)], [np('z0', 0), np('mb', 2)], [np('z0', 0), np('mb', 3)],
      [np('sc', 1), np('mb', 4)], [np('z0', 0), np('mb', 5)],
      [np('rf', 0), np('alu', 0)], [np('mb', 0), np('alu', 1)], [np('sc', 0), np('alu', 2)],
      // Writeback MUX: 00=ALU, 01=IMM, 10=RDATA
      [np('alu', 0), np('mwb', 0)], [inp(2), np('mwb', 1)], [inp(3), np('mwb', 2)], [np('z0', 0), np('mwb', 3)],
      [np('sc', 2), np('mwb', 4)], [np('sm', 0), np('mwb', 5)],
      // STACK_PTR: DIN=QB, PUSH=SP0, POP=SP1, LOAD=SP_LD, EN=SAFE, RST, CLK
      [np('rf', 1), np('sp', 0)], [np('ss', 2), np('sp', 1)], [np('ss', 3), np('sp', 2)],
      [inp(7), np('sp', 3)], [np('priv', 4), np('sp', 4)], [inp(8), np('sp', 5)], [inp(9), np('sp', 6)],
      // Virtual Data Address MUX: 00=IMM, 01=QB(Rs), 10=SP.EA
      [inp(2), np('mda', 0)], [np('rf', 1), np('mda', 1)], [np('sp', 1), np('mda', 2)], [np('z0', 0), np('mda', 3)],
      [np('ss', 0), np('mda', 4)], [np('ss', 1), np('mda', 5)],
      // MMU_8B: VA, BASE, LIMIT, K_MODE, EN=MEM_OP
      [np('mda', 0), np('mmu', 0)], [inp(4), np('mmu', 1)], [inp(5), np('mmu', 2)],
      [np('priv', 0), np('mmu', 3)], [np('sm', 3), np('mmu', 4)],
      // PRIV_CTRL: PRIV_OP, MMIO_EN, IRET, IRQ, SYSCALL, MMU_FAULT, RST, CLK
      [np('dec', 8), np('priv', 0)], [np('mmu', 2), np('priv', 1)], [np('dec', 6), np('priv', 2)],
      [inp(6), np('priv', 3)], [np('dec', 5), np('priv', 4)], [np('mmu', 1), np('priv', 5)],
      [inp(8), np('priv', 6)], [inp(9), np('priv', 7)],
      // FLOW[3:0] = [BR, CALL, RET, HALT_EFF] -> IRQ_VEC
      [np('sc', 3), np('jfl', 0)], [np('dec', 3), np('jfl', 1)], [np('dec', 4), np('jfl', 2)], [np('ahlt', 0), np('jfl', 3)],
      [np('rf', 0), np('vec', 0)], [inp(2), np('vec', 1)], [inp(3), np('vec', 2)], [np('jfl', 0), np('vec', 3)],
      [np('priv', 1), np('vec', 4)], [np('dec', 5), np('vec', 5)], [np('priv', 2), np('vec', 6)],
      [np('dec', 6), np('vec', 7)], [inp(8), np('vec', 8)], [inp(9), np('vec', 9)],
      // WDATA MUX: 00=QB(STOR/PUSH), 01=QA(STR), 10=PC+1(CALL)
      [np('rf', 1), np('mwd', 0)], [np('rf', 0), np('mwd', 1)], [np('vec', 2), np('mwd', 2)], [np('z0', 0), np('mwd', 3)],
      [np('ss', 0), np('mwd', 4)], [np('dec', 3), np('mwd', 5)],
      // Outputs: QA, PA, WDATA, PC, SP, EPC, MEM_WE, K_MODE, TRAP, HALT
      [np('rf', 0), out(0)], [np('mmu', 0), out(1)], [np('mwd', 0), out(2)],
      [np('vec', 0), out(3)], [np('sp', 0), out(4)], [np('vec', 1), out(5)],
      [np('amwe', 0), out(6)], [np('priv', 0), out(7)], [np('priv', 3), out(8)], [np('ahlt', 0), out(9)],
    ],
  },

  // =========================================================================
  // OPTIONAL SUB-MISSIONS (EX-1..EX-3): KEY_ASCII, FONT_ROM, CRT_CORE
  // =========================================================================
  sub_key_ascii: {
    nodes: [
      { id: 'z0', type: 'CONST_0', x: 110, y: 310 },
      { id: 'o0a', type: 'OR', x: 180, y: 60 },
      { id: 'o0b', type: 'OR', x: 300, y: 60 },
      { id: 'o1', type: 'OR', x: 240, y: 145 },
      { id: 'o6a', type: 'OR', x: 180, y: 230 },
      { id: 'o6b', type: 'OR', x: 300, y: 230 },
      { id: 'ov', type: 'OR', x: 430, y: 270 },
      { id: 'jl', type: 'JOIN4', x: 430, y: 90 },
      { id: 'jh', type: 'JOIN4', x: 430, y: 185 },
      { id: 'j8', type: 'JOIN8', x: 560, y: 135 },
    ],
    wires: [
      // b0 = K_A | K_K | K_BANG
      [inp(0), np('o0a', 0)], [inp(2), np('o0a', 1)],
      [np('o0a', 0), np('o0b', 0)], [inp(3), np('o0b', 1)],
      // b1 = K_R | K_K
      [inp(1), np('o1', 0)], [inp(2), np('o1', 1)],
      // b6 = K_A | K_R | K_K
      [inp(0), np('o6a', 0)], [inp(1), np('o6a', 1)],
      [np('o6a', 0), np('o6b', 0)], [inp(2), np('o6b', 1)],
      // VALID = b6 | K_BANG
      [np('o6b', 0), np('ov', 0)], [inp(3), np('ov', 1)],
      // L[3:0] = [b0, b1, 0, K_K]
      [np('o0b', 0), np('jl', 0)], [np('o1', 0), np('jl', 1)],
      [np('z0', 0), np('jl', 2)], [inp(2), np('jl', 3)],
      // H[3:0] = [K_R, K_BANG, b6, 0]
      [inp(1), np('jh', 0)], [inp(3), np('jh', 1)],
      [np('o6b', 0), np('jh', 2)], [np('z0', 0), np('jh', 3)],
      // ASCII[7:0] = JOIN8(L, H), VALID = ov
      [np('jl', 0), np('j8', 0)], [np('jh', 0), np('j8', 1)],
      [np('j8', 0), out(0)], [np('ov', 0), out(1)],
    ],
  },

  sub_font_rom: {
    nodes: [
      { id: 'c0', type: 'CONST_0', x: 75, y: 75 },
      { id: 'c1', type: 'CONST_1', x: 75, y: 155 },
      { id: 'p0', type: 'JOIN4', x: 185, y: 40 },
      { id: 'p6', type: 'JOIN4', x: 185, y: 120 },
      { id: 'p9', type: 'JOIN4', x: 185, y: 200 },
      { id: 'p12', type: 'JOIN4', x: 185, y: 280 },
      { id: 'p14', type: 'JOIN4', x: 185, y: 360 },
      { id: 'p15', type: 'JOIN4', x: 185, y: 440 },
      { id: 'ma', type: 'MUX4_4B', x: 355, y: 95 },
      { id: 'mr', type: 'MUX4_4B', x: 355, y: 230 },
      { id: 'mk', type: 'MUX4_4B', x: 355, y: 365 },
      { id: 'mc', type: 'MUX4_4B', x: 530, y: 220 },
    ],
    wires: [
      // 6 constant 4-dot row patterns
      [np('c0', 0), np('p0', 0)], [np('c0', 0), np('p0', 1)], [np('c0', 0), np('p0', 2)], [np('c0', 0), np('p0', 3)],
      [np('c0', 0), np('p6', 0)], [np('c1', 0), np('p6', 1)], [np('c1', 0), np('p6', 2)], [np('c0', 0), np('p6', 3)],
      [np('c1', 0), np('p9', 0)], [np('c0', 0), np('p9', 1)], [np('c0', 0), np('p9', 2)], [np('c1', 0), np('p9', 3)],
      [np('c0', 0), np('p12', 0)], [np('c0', 0), np('p12', 1)], [np('c1', 0), np('p12', 2)], [np('c1', 0), np('p12', 3)],
      [np('c0', 0), np('p14', 0)], [np('c1', 0), np('p14', 1)], [np('c1', 0), np('p14', 2)], [np('c1', 0), np('p14', 3)],
      [np('c1', 0), np('p15', 0)], [np('c1', 0), np('p15', 1)], [np('c1', 0), np('p15', 2)], [np('c1', 0), np('p15', 3)],
      // Glyph 'A' (6, 9, 15, 9) by (R0, R1)
      [np('p6', 0), np('ma', 0)], [np('p9', 0), np('ma', 1)], [np('p15', 0), np('ma', 2)], [np('p9', 0), np('ma', 3)],
      [inp(2), np('ma', 4)], [inp(3), np('ma', 5)],
      // Glyph 'R' (14, 9, 14, 9) by (R0, R1)
      [np('p14', 0), np('mr', 0)], [np('p9', 0), np('mr', 1)], [np('p14', 0), np('mr', 2)], [np('p9', 0), np('mr', 3)],
      [inp(2), np('mr', 4)], [inp(3), np('mr', 5)],
      // Glyph 'K' (9, 12, 12, 9) by (R0, R1)
      [np('p9', 0), np('mk', 0)], [np('p12', 0), np('mk', 1)], [np('p12', 0), np('mk', 2)], [np('p9', 0), np('mk', 3)],
      [inp(2), np('mk', 4)], [inp(3), np('mk', 5)],
      // Character select (00=space, 01=A, 10=R, 11=K) by (C0, C1)
      [np('p0', 0), np('mc', 0)], [np('ma', 0), np('mc', 1)], [np('mr', 0), np('mc', 2)], [np('mk', 0), np('mc', 3)],
      [inp(0), np('mc', 4)], [inp(1), np('mc', 5)],
      [np('mc', 0), out(0)],
    ],
  },

  sub_crt_core: {
    nodes: [
      { id: 'z0', type: 'CONST_0', x: 95, y: 310 },
      { id: 'nwe', type: 'NOT', x: 110, y: 205 },
      { id: 'pc', type: 'PC_8B', x: 225, y: 230 },
      { id: 'spc', type: 'SPLIT8', x: 350, y: 230 },
      { id: 'ma', type: 'MUX4_4B', x: 240, y: 75 },
      { id: 'vram', type: 'SRAM_16B', x: 380, y: 75 },
      { id: 'sq', type: 'SPLIT8', x: 510, y: 75 },
      { id: 's4', type: 'SPLIT4', x: 615, y: 75 },
      { id: 'font', type: 'FONT_ROM', x: 730, y: 95 },
    ],
    wires: [
      // Cursor counter: PC_8B with BR=0, HALT=NOT(WE), RST, CLK -> CUR[3:0]
      [inp(1), np('nwe', 0)],
      [np('z0', 0), np('pc', 2)],
      [np('nwe', 0), np('pc', 3)],
      [inp(5), np('pc', 4)],
      [inp(6), np('pc', 5)],
      [np('pc', 0), np('spc', 0)],
      [np('spc', 0), out(1)],
      // VRAM address MUX: WE=0 -> COL, WE=1 -> CUR
      [inp(2), np('ma', 0)],
      [np('spc', 0), np('ma', 1)],
      [inp(1), np('ma', 4)],
      [np('z0', 0), np('ma', 5)],
      // 16-char Text VRAM (SRAM_16B)
      [np('ma', 0), np('vram', 0)],
      [inp(0), np('vram', 1)],
      [inp(1), np('vram', 2)],
      [inp(6), np('vram', 3)],
      // Lower 2 bits of ASCII -> FONT_ROM -> PIX[3:0]
      [np('vram', 0), np('sq', 0)],
      [np('sq', 0), np('s4', 0)],
      [np('s4', 0), np('font', 0)],
      [np('s4', 1), np('font', 1)],
      [inp(3), np('font', 2)],
      [inp(4), np('font', 3)],
      [np('font', 0), out(0)],
    ],
  },
};

export function buildBlueprintCircuit(stageIdOrStage) {
  const stage = typeof stageIdOrStage === 'string' ? getStageById(stageIdOrStage) : stageIdOrStage;
  const bp = STANDARD_BLUEPRINTS[stage?.id];
  if (!stage || !bp) return null;

  const inputs = bp.inputs ? [...bp.inputs] : [...stage.inputs];
  const outputs = bp.outputs ? [...bp.outputs] : [...stage.outputs];
  let c = createEmptyCircuit(inputs, outputs, { busMode: Boolean(bp.busMode || stage.busMode) });
  c.nodes = bp.nodes.map((n, idx) => ({
    id: n.id,
    type: n.type,
    x: n.x ?? 180 + (idx % 3) * 145,
    y: n.y ?? 90 + Math.floor(idx / 3) * 110,
  }));
  let wid = 1;
  for (const [from, to] of bp.wires) {
    c = connectWire(c, from, to, () => `w${wid++}`);
  }
  return c;
}

function wirePairKey(from, to) {
  const f = from.kind === 'node' ? `n:${from.nodeId}:${from.pin}` : `${from.kind}:${from.pin}`;
  const t = to.kind === 'node' ? `n:${to.nodeId}:${to.pin}` : `${to.kind}:${to.pin}`;
  return `${f}->${t}`;
}

function createStarterBoard(stageId, { title, subtitle, summary, foundationPoints, coreGoalPoints, coreWires }) {
  const bp = STANDARD_BLUEPRINTS[stageId];
  const omitSet = new Set(coreWires.map(([from, to]) => wirePairKey(from, to)));
  const starterWires = bp.wires
    .filter(([from, to]) => !omitSet.has(wirePairKey(from, to)))
    .map(([from, to]) => [{ ...from }, { ...to }]);
  const totalWireCount = bp.wires.length;
  const coreWireCount = totalWireCount - starterWires.length;
  return {
    stageId,
    busMode: Boolean(bp.busMode),
    ...(bp.inputs ? { inputs: [...bp.inputs] } : {}),
    ...(bp.outputs ? { outputs: [...bp.outputs] } : {}),
    title,
    subtitle,
    summary,
    foundationPoints,
    coreGoalPoints,
    totalWireCount,
    foundationWireCount: starterWires.length,
    coreWireCount,
    nodes: bp.nodes.map((n) => ({ ...n })),
    wires: starterWires,
  };
}

/**
 * Large-circuit Starter Boards for Chapter 4 Finale stages (Stage 50 / 51 / 52).
 * Pre-wires already-learned foundation plumbing while intentionally omitting the
 * 18–20 core OS-feature wires so players genuinely build the OS breakthrough by hand.
 */
export const STARTER_BOARDS = {
  stage_50: createStarterBoard('stage_50', {
    title: 'IRQ_VEC スターター基板（割込ベクタ生成＆基本配線済み）',
    subtitle: '土台 40本配線済み ／ 仕上げの核心 18本',
    summary:
      '既習のPC+1加算・FLOW分岐・ASM_ENCによる3種ベクタ番地生成（0x04/0x08/0x0C）とリセット系を土台として組み上げた基板です。OS制御の核心である「EPC退避」「4系統ジャンプ先切替」「PC_8Bへの強制跳躍統合」の18本をあなたの手で仕上げましょう。',
    foundationPoints: [
      'FLOW[3:0] の4ビット分解（SPLIT4）と、強制ジャンプ判定のOR連鎖（os0・os1・ojmp・ofc・obr）を配線済み',
      '第2章の ASM_ENC と JOIN4/JOIN8 による優先度付きベクタ番地生成（0x04 IRQ / 0x08 SYSCALL / 0x0C FAULT）を配線済み',
      'ADD_8B による次命令番地 PC+1 の計算と、各MUXの未使用端子（0固定）・PC_8Bの HALT/RST/CLK を配線済み',
      'EPCレジスタ（REG_8B）の RST/CLK 共通制御線を接続済み',
    ],
    coreGoalPoints: [
      'EPC退避回路（5本）：SYSCALL時はPC+1・IRQ/FAULT時はPCを選び、TRAP発生拍だけ EPC へ保存する',
      '4系統ジャンプ先MUX（6本）：IMM・RDATA・EPC・ベクタ番地の4候補を os0/os1 で切り替える',
      '強制ジャンプ統合（4本）：ofc線でV入力を1へ上書きし、mv・mj・obr を PC_8B へ接続して全制御を統一する',
      '最終出力（3本）：PC[7:0]・EPC[7:0]・PC1[7:0] を出力ピンへ接続して完成！',
    ],
    coreWires: [
      // EPC save MUX + REG_8B (5)
      [np('pc', 0), np('mepc', 0)],
      [np('add1', 0), np('mepc', 1)],
      [inp(5), np('mepc', 4)],
      [np('mepc', 0), np('epc', 0)],
      [np('enc', 2), np('epc', 1)],
      // 4-way jump target MUX4_8B (6)
      [inp(1), np('mj', 0)],
      [inp(2), np('mj', 1)],
      [np('epc', 0), np('mj', 2)],
      [np('j8', 0), np('mj', 3)],
      [np('os0', 0), np('mj', 4)],
      [np('os1', 0), np('mj', 5)],
      // Forced-jump override & PC_8B integration (4)
      [np('ofc', 0), np('mv', 4)],
      [np('mv', 0), np('pc', 0)],
      [np('mj', 0), np('pc', 1)],
      [np('obr', 0), np('pc', 2)],
      // Final outputs (3)
      [np('pc', 0), out(0)],
      [np('epc', 0), out(1)],
      [np('add1', 0), out(2)],
    ],
  }),

  stage_51: createStarterBoard('stage_51', {
    title: 'INST_DEC16 スターター基板（下位8命令＆拡張グループ分解済み）',
    subtitle: '土台 40本配線済み ／ 仕上げの核心 20本',
    summary:
      '第3章の INST_DEC8 の再利用・上位 DEC_2TO4 によるスタック／間接グループ判定・出力バス結束（JOIN4）の土台を組み上げた基板です。16命令拡張の核心である「メモリ制御合成」「OS特殊命令＆PRIV」「3大制御バス出力」の20本を仕上げましょう。',
    foundationPoints: [
      'OP[3:0] の4ビット分解（SPLIT4）から、第3章の INST_DEC8・上位 DEC_2TO4・NOT(OP3) への入力線を配線済み',
      'OP3=1 拡張命令のグループ判定（SP1[POP/RET]・SP0[PUSH/CALL]・STK・IND[LDR/STR]）を配線済み',
      'CALL・RET・SYS・IRET・HALT 各判定ANDゲートの入力側を配線済み',
      'CORE・MEM・STK 各4ビット出力バス用の結束コネクタ（JOIN4）と CORE 遮断MUX入力を配線済み',
    ],
    coreGoalPoints: [
      'メモリ制御合成（11本）：POP・WD1・REG_WE切替MUX・MEM_WE・MMU有効線 MEM_OP を組み上げる',
      'OS特殊命令＆特権線（6本）：CALL・RET・SYS・IRET・HALT と、INST_DEC8.HALT 直結の PRIV を出力へ繋ぐ',
      '3大制御バス出力（3本）：CORE[3:0]・MEM[3:0]・STK[3:0] を出力ピンへ接続して全16命令を解放！',
    ],
    coreWires: [
      // Memory-bus synthesis: pop / wd1 / rwe / mwe / mop (11)
      [np('sop', 3), np('pop', 0)],
      [np('d8', 2), np('pop', 1)],
      [np('d8', 3), np('wd1', 0)],
      [np('pop', 0), np('wd1', 1)],
      [np('d8', 4), np('rwe', 0)],
      [np('wd1', 0), np('rwe', 1)],
      [np('sop', 3), np('rwe', 2)],
      [np('d8', 5), np('mwe', 0)],
      [np('sp0', 0), np('mwe', 1)],
      [np('dec', 2), np('mop', 0)],
      [np('stk', 0), np('mop', 1)],
      // Special OS control outputs & PRIV direct wire (6)
      [np('call', 0), out(3)],
      [np('ret', 0), out(4)],
      [np('sys', 0), out(5)],
      [np('iret', 0), out(6)],
      [np('hlt', 0), out(7)],
      [np('d8', 7), out(8)],
      // Final CORE / MEM / STK bus outputs (3)
      [np('mc', 0), out(0)],
      [np('jm', 0), out(1)],
      [np('js', 0), out(2)],
    ],
  }),

  stage_52: createStarterBoard('stage_52', {
    title: 'ARK8_OS_HW スターター基板（第3章CPUデータパス土台済み）',
    subtitle: '土台 72本配線済み ／ OS化アップグレードの核心 20本',
    summary:
      '第3章 ARK8_SYS で習得済みのレジスタファイル・ALU・書戻しMUX・書込データMUX・デコーダ展開・全クロック／リセット配線を土台に組み上げた基板です。OS対応CPUへの決定的な飛躍となる「3つのSAFE安全門」「MMU保護」「特権リング⇄割込ベクタ連携」「OS出力」の20本をあなたの手で完成させましょう。',
    foundationPoints: [
      'INST_DEC16 の各制御バス展開（CORE/MEM/STK）と REG[3:0] 分解・全モジュールの RST/CLK 共通線を配線済み',
      '第3章と同じ REGFILE_4・ALU_8B・ALU右MUX・書戻しMUX・WDATA書込MUXの計算データパスを配線済み',
      'STACK_PTR の基本入力（QB/PUSH/POP/SP_LD）と仮想データ番地MUX（IMM/QB/SP.EA）の選択線を配線済み',
      'MMU_8B の BASE/LIMIT/MEM_OP、PRIV_CTRL と IRQ_VEC の基本入力および従来出力（QA・WDATA・PC）を配線済み',
    ],
    coreGoalPoints: [
      '3つの黄金安全門（6本）：REG_WE＆SAFE、MEM_WE＆SAFE、HALT＆K_MODE のANDゲートで不正破壊を物理遮断',
      'スタック凍結＆MMU接続（3本）：SAFE でスタックを保護し、仮想番地と K_MODE を MMU_8B へ繋ぐ',
      '特権リング⇄割込ベクタ連携（4本）：MMUの MMIO_EN/FAULT を PRIV_CTRL へ、実効IRQとFAULTを IRQ_VEC へ結ぶ',
      'OS専用出力（7本）：PA・SP・EPC・MEM_WE・K_MODE・TRAP・HALT を出力ピンへ接続して完全体CPU起動！',
    ],
    coreWires: [
      // 3 SAFE / K_MODE safety gates (6)
      [np('sm', 1), np('arwe', 0)],
      [np('priv', 4), np('arwe', 1)],
      [np('sm', 2), np('amwe', 0)],
      [np('priv', 4), np('amwe', 1)],
      [np('dec', 7), np('ahlt', 0)],
      [np('priv', 0), np('ahlt', 1)],
      // STACK_PTR SAFE freeze + virtual addr mda -> MMU_8B + K_MODE -> MMU_8B (3)
      [np('priv', 4), np('sp', 4)],
      [np('mda', 0), np('mmu', 0)],
      [np('priv', 0), np('mmu', 3)],
      // MMU_8B -> PRIV_CTRL <-> IRQ_VEC OS protection loop (4)
      [np('mmu', 2), np('priv', 1)],
      [np('mmu', 1), np('priv', 5)],
      [np('priv', 1), np('vec', 4)],
      [np('priv', 2), np('vec', 6)],
      // OS dedicated outputs: PA, SP, EPC, MEM_WE, K_MODE, TRAP, HALT (7)
      [np('mmu', 0), out(1)],
      [np('sp', 0), out(4)],
      [np('vec', 1), out(5)],
      [np('amwe', 0), out(6)],
      [np('priv', 0), out(7)],
      [np('priv', 3), out(8)],
      [np('ahlt', 0), out(9)],
    ],
  }),

  sub_font_rom: createStarterBoard('sub_font_rom', {
    title: 'EX-2 ドット定数・初期配置盤面',
    subtitle: '6種の4ドット行パターンを配置済み！ MUX4_4B×4 で文字と行を選ぶ中核だけ組もう',
    summary: '4×4ドット絵に使う6種類の行パターン（0=.... / 6=.##. / 9=#..# / 12=##.. / 14=###. / 15=####）を左側に束線済み。A/R/K の各行MUXと文字選択MUXを繋ぐだけで完成します。',
    foundationPoints: [
      '6種の4ドット行定数（p0, p6, p9, p12, p14, p15）への CONST_0 / CONST_1 配線',
    ],
    coreGoalPoints: [
      'A / R / K 用の MUX4_4B×3 に各4行のドット定数と (R0, R1) を接続',
      '最終 MUX4_4B で (空白, A, R, K) を (C0, C1) で切り替えて PIX[3:0] へ出力',
    ],
    coreWires: [
      [np('p6', 0), np('ma', 0)], [np('p9', 0), np('ma', 1)], [np('p15', 0), np('ma', 2)], [np('p9', 0), np('ma', 3)],
      [inp(2), np('ma', 4)], [inp(3), np('ma', 5)],
      [np('p14', 0), np('mr', 0)], [np('p9', 0), np('mr', 1)], [np('p14', 0), np('mr', 2)], [np('p9', 0), np('mr', 3)],
      [inp(2), np('mr', 4)], [inp(3), np('mr', 5)],
      [np('p9', 0), np('mk', 0)], [np('p12', 0), np('mk', 1)], [np('p12', 0), np('mk', 2)], [np('p9', 0), np('mk', 3)],
      [inp(2), np('mk', 4)], [inp(3), np('mk', 5)],
      [np('p0', 0), np('mc', 0)], [np('ma', 0), np('mc', 1)], [np('mr', 0), np('mc', 2)], [np('mk', 0), np('mc', 3)],
      [inp(0), np('mc', 4)], [inp(1), np('mc', 5)],
      [np('mc', 0), out(0)],
    ],
  }),
};

export function hasStarterBoard(stageId) {
  const id = typeof stageId === 'string' ? stageId : stageId?.id;
  return Boolean(STARTER_BOARDS[id]);
}

export function getStarterBoardMeta(stageId) {
  const id = typeof stageId === 'string' ? stageId : stageId?.id;
  const sb = STARTER_BOARDS[id];
  if (!sb) return null;
  return {
    stageId: id,
    title: sb.title,
    subtitle: sb.subtitle,
    summary: sb.summary,
    foundationPoints: [...sb.foundationPoints],
    coreGoalPoints: [...sb.coreGoalPoints],
    coreWireCount: sb.coreWireCount,
    totalWireCount: sb.totalWireCount,
    foundationWireCount: sb.foundationWireCount,
  };
}

export function buildStarterCircuit(stageIdOrStage) {
  const stage = typeof stageIdOrStage === 'string' ? getStageById(stageIdOrStage) : stageIdOrStage;
  const starter = STARTER_BOARDS[stage?.id];
  if (!stage || !starter) return null;

  const inputs = starter.inputs ? [...starter.inputs] : [...stage.inputs];
  const outputs = starter.outputs ? [...starter.outputs] : [...stage.outputs];
  let c = createEmptyCircuit(inputs, outputs, { busMode: Boolean(starter.busMode || stage.busMode) });
  c.nodes = starter.nodes.map((n, idx) => ({
    id: n.id,
    type: n.type,
    x: n.x ?? 180 + (idx % 3) * 145,
    y: n.y ?? 90 + Math.floor(idx / 3) * 110,
  }));
  let wid = 1;
  for (const [from, to] of starter.wires) {
    c = connectWire(c, from, to, () => `w${wid++}`);
  }
  return c;
}

export function buildStandardChipDef(stageIdOrStage, customChips, { provisioned = true } = {}) {
  const stage = typeof stageIdOrStage === 'string' ? getStageById(stageIdOrStage) : stageIdOrStage;
  const reward = stage?.rewardChip;
  if (!stage || !reward || reward.isLabReward) return null;
  const circuit = buildBlueprintCircuit(stage);
  if (!circuit) return null;
  const metrics = computeCircuitMetrics(circuit, customChips);
  return {
    ...reward,
    inputs: reward.inputs ? [...reward.inputs] : [...circuit.inputs],
    outputs: reward.outputs ? [...reward.outputs] : [...circuit.outputs],
    circuit,
    nandCount: metrics.nandCount,
    swCount: metrics.swCount,
    pullCount: metrics.pullCount,
    depth: metrics.depth,
    stageId: stage.id,
    provisioned,
    createdAt: Date.now(),
  };
}

/**
 * Provisions any missing standard chips into `customChips` without overwriting
 * any chips the player has already forged. Always ensures Stage 00-C (`NAND`)
 * is provisioned first so all compiled hardware runs on true MOSFET+Resistor silicon.
 */
export function provisionStandardChips(
  customChips,
  {
    includeChapter2Hardware = false,
    includeChapter3Hardware = false,
    includeChapter4Hardware = false,
    provisioned = true,
  } = {}
) {
  if (!customChips.NAND) {
    const st0 = getStageById('stage_00');
    if (st0) {
      const def = buildStandardChipDef(st0, customChips, { provisioned });
      if (def) customChips.NAND = def;
    }
  }

  const maxChapter = includeChapter4Hardware
    ? 4
    : includeChapter3Hardware
      ? 3
      : includeChapter2Hardware
        ? 2
        : 1;
  const targetStages = STAGES.filter(
    (s) => (s.chapter || 1) <= maxChapter && s.mode !== 'physics'
  );

  for (const st of targetStages) {
    const reward = st.rewardChip;
    if (!reward || reward.isLabReward) continue;
    if (!customChips[reward.id]) {
      const def = buildStandardChipDef(st, customChips, { provisioned });
      if (def) {
        customChips[reward.id] = def;
      }
    }
  }
  return customChips;
}
