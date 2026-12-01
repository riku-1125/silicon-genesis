/**
 * SILICON GENESIS — Universal Pin Navigation Engine
 *
 * Guides players step-by-step across all 48 circuit stages (`stage_00`..`stage_52`)
 * by matching the player's current board against the canonical blueprint in
 * `STANDARD_BLUEPRINTS`, recognizing commutative 2-input pin swaps without nagging,
 * and surfacing the next actionable wire or chip placement in plain Japanese.
 */

import { STANDARD_BLUEPRINTS } from './blueprints.js';
import { getChipDef, getChipPorts, parsePinSpec, sameEndpoint } from './circuit.js';

const COMMUTATIVE_2IN = new Set(['NAND', 'AND', 'OR', 'XOR', 'HALF_ADDER']);

function getBpNodePos(bpNode, idx) {
  return {
    x: bpNode.x ?? 180 + (idx % 3) * 145,
    y: bpNode.y ?? 90 + Math.floor(idx / 3) * 110,
  };
}

function epKey(ep) {
  if (!ep) return '';
  if (ep.kind === 'node') return `node:${ep.nodeId}:${ep.pin}`;
  return `${ep.kind}:${ep.pin}`;
}

function distSq(a, b) {
  const dx = (a.x ?? 0) - (b.x ?? 0);
  const dy = (a.y ?? 0) - (b.y ?? 0);
  return dx * dx + dy * dy;
}

function buildIncomingIndex(wires) {
  const map = new Map();
  for (const w of wires) {
    if (!w?.from || !w?.to) continue;
    const key = epKey(w.to);
    let list = map.get(key);
    if (!list) {
      list = [];
      map.set(key, list);
    }
    list.push(w.from);
  }
  return map;
}

function hasWireInIndex(incomingIndex, fromEp, toEp) {
  const list = incomingIndex.get(epKey(toEp));
  if (!list || list.length === 0) return false;
  return list.some((src) => sameEndpoint(src, fromEp));
}

function hasAnyWireTo(incomingIndex, toEp) {
  const list = incomingIndex.get(epKey(toEp));
  return Boolean(list && list.length > 0);
}

function mapResolvedEndpoint(bpEp, bpToPlayer) {
  if (!bpEp) return null;
  if (bpEp.kind === 'input' || bpEp.kind === 'output') {
    return { kind: bpEp.kind, pin: bpEp.pin };
  }
  const pNode = bpToPlayer.get(bpEp.nodeId);
  if (!pNode) return null;
  return { kind: 'node', nodeId: pNode.id, pin: bpEp.pin };
}

function scoreNodePairAffinity(bpNode, pNode, bpIncomingByNode, bpOutgoingByNode, bpToPlayer, incomingIndex) {
  let wireMatches = 0;
  let wireConflicts = 0;

  const incWires = bpIncomingByNode.get(bpNode.id) || [];
  if (COMMUTATIVE_2IN.has(bpNode.type) && incWires.length > 0) {
    const evalOrientation = (swap) => {
      let m = 0;
      let c = 0;
      for (const [bpFrom, bpTo] of incWires) {
        const mappedFrom = mapResolvedEndpoint(bpFrom, bpToPlayer);
        const targetPin = swap ? (bpTo.pin === 0 ? 1 : bpTo.pin === 1 ? 0 : bpTo.pin) : bpTo.pin;
        const targetEp = { kind: 'node', nodeId: pNode.id, pin: targetPin };
        if (mappedFrom) {
          if (hasWireInIndex(incomingIndex, mappedFrom, targetEp)) {
            m += 1;
          } else if (hasAnyWireTo(incomingIndex, targetEp)) {
            c += 1;
          }
        }
      }
      return { m, c, score: m - 0.5 * c };
    };
    const normal = evalOrientation(false);
    const swapped = evalOrientation(true);
    const best = swapped.score > normal.score ? swapped : normal;
    wireMatches += best.m;
    wireConflicts += best.c;
  } else {
    for (const [bpFrom, bpTo] of incWires) {
      const mappedFrom = mapResolvedEndpoint(bpFrom, bpToPlayer);
      if (!mappedFrom) continue;
      const targetEp = { kind: 'node', nodeId: pNode.id, pin: bpTo.pin };
      if (hasWireInIndex(incomingIndex, mappedFrom, targetEp)) {
        wireMatches += 1;
      } else if (hasAnyWireTo(incomingIndex, targetEp)) {
        wireConflicts += 1;
      }
    }
  }

  const outWires = bpOutgoingByNode.get(bpNode.id) || [];
  for (const [bpFrom, bpTo] of outWires) {
    const mappedTo = mapResolvedEndpoint(bpTo, bpToPlayer);
    if (!mappedTo) continue;
    const srcEp = { kind: 'node', nodeId: pNode.id, pin: bpFrom.pin };
    if (hasWireInIndex(incomingIndex, srcEp, mappedTo)) {
      wireMatches += 1;
    } else if (
      bpTo.kind === 'node' &&
      COMMUTATIVE_2IN.has(bpToPlayer.get(bpTo.nodeId)?.type) &&
      (bpTo.pin === 0 || bpTo.pin === 1)
    ) {
      const altTo = { kind: 'node', nodeId: mappedTo.nodeId, pin: bpTo.pin === 0 ? 1 : 0 };
      if (hasWireInIndex(incomingIndex, srcEp, altTo)) {
        wireMatches += 1;
      }
    }
  }

  return {
    wireMatches,
    wireConflicts,
    score: wireMatches - 0.5 * wireConflicts,
  };
}

function matchBlueprintNodes(bp, playerNodes, incomingIndex) {
  const bpToPlayer = new Map();
  const matchedBpIdx = new Set();
  const matchedPlayerIds = new Set();

  const playerById = new Map();
  for (const pn of playerNodes) {
    playerById.set(pn.id, pn);
  }

  // Pass 1: exact (id, type) matches (e.g. Starter Boards & loaded blueprints)
  for (let i = 0; i < bp.nodes.length; i++) {
    const bn = bp.nodes[i];
    const pn = playerById.get(bn.id);
    if (pn && pn.type === bn.type && !matchedPlayerIds.has(pn.id)) {
      bpToPlayer.set(bn.id, pn);
      matchedBpIdx.add(i);
      matchedPlayerIds.add(pn.id);
    }
  }

  // Pass 1.5: unambiguous 1-to-1 unique-type matches (1 unmatched bp node & 1 unmatched player node of type T)
  {
    const unmatchedBpByType = new Map();
    for (let bi = 0; bi < bp.nodes.length; bi++) {
      if (matchedBpIdx.has(bi)) continue;
      const t = bp.nodes[bi].type;
      if (!unmatchedBpByType.has(t)) unmatchedBpByType.set(t, []);
      unmatchedBpByType.get(t).push(bi);
    }
    const unmatchedPlayerByType = new Map();
    for (const pn of playerNodes) {
      if (matchedPlayerIds.has(pn.id)) continue;
      if (!unmatchedPlayerByType.has(pn.type)) unmatchedPlayerByType.set(pn.type, []);
      unmatchedPlayerByType.get(pn.type).push(pn);
    }
    for (const [t, bpIndices] of unmatchedBpByType.entries()) {
      const pList = unmatchedPlayerByType.get(t);
      if (bpIndices.length === 1 && pList && pList.length === 1) {
        const bi = bpIndices[0];
        const pn = pList[0];
        bpToPlayer.set(bp.nodes[bi].id, pn);
        matchedBpIdx.add(bi);
        matchedPlayerIds.add(pn.id);
      }
    }
  }

  // Pre-index blueprint wires per node for Pass 2a wire-anchored affinity
  const bpIncomingByNode = new Map();
  const bpOutgoingByNode = new Map();
  for (const wire of bp.wires) {
    const [from, to] = wire;
    if (to.kind === 'node') {
      let arr = bpIncomingByNode.get(to.nodeId);
      if (!arr) {
        arr = [];
        bpIncomingByNode.set(to.nodeId, arr);
      }
      arr.push(wire);
    }
    if (from.kind === 'node') {
      let arr = bpOutgoingByNode.get(from.nodeId);
      if (!arr) {
        arr = [];
        bpOutgoingByNode.set(from.nodeId, arr);
      }
      arr.push(wire);
    }
  }

  // Pass 2a: lock already-wired nodes consistently (preferring unambiguous margin-first
  // matches so shared clock/enable lines never hijack a uniquely wired gate).
  while (matchedBpIdx.size < bp.nodes.length && matchedPlayerIds.size < playerNodes.length) {
    const scored = [];
    for (let bi = 0; bi < bp.nodes.length; bi++) {
      if (matchedBpIdx.has(bi)) continue;
      const bn = bp.nodes[bi];
      const bPos = getBpNodePos(bn, bi);
      for (let pi = 0; pi < playerNodes.length; pi++) {
        const pn = playerNodes[pi];
        if (matchedPlayerIds.has(pn.id) || pn.type !== bn.type) continue;
        const aff = scoreNodePairAffinity(
          bn,
          pn,
          bpIncomingByNode,
          bpOutgoingByNode,
          bpToPlayer,
          incomingIndex
        );
        if (aff.wireMatches <= 0 || aff.score <= 0) continue;
        scored.push({
          bi,
          pi,
          bn,
          pn,
          score: aff.score,
          wireMatches: aff.wireMatches,
          d2: distSq(bPos, pn),
        });
      }
    }
    if (scored.length === 0) break;

    let best = null;
    for (const cand of scored) {
      let rivalScore = 0;
      for (const other of scored) {
        if (other === cand) continue;
        if (other.bi === cand.bi || other.pi === cand.pi) {
          if (other.score > rivalScore) rivalScore = other.score;
        }
      }
      const margin = cand.score - rivalScore;
      if (
        !best ||
        margin > best.margin ||
        (margin === best.margin && cand.score > best.score) ||
        (margin === best.margin && cand.score === best.score && cand.wireMatches > best.wireMatches) ||
        (margin === best.margin &&
          cand.score === best.score &&
          cand.wireMatches === best.wireMatches &&
          cand.d2 < best.d2) ||
        (margin === best.margin &&
          cand.score === best.score &&
          cand.wireMatches === best.wireMatches &&
          cand.d2 === best.d2 &&
          (cand.bi < best.bi || (cand.bi === best.bi && cand.pi < best.pi)))
      ) {
        best = { ...cand, margin };
      }
    }
    if (!best) break;
    bpToPlayer.set(best.bn.id, best.pn);
    matchedBpIdx.add(best.bi);
    matchedPlayerIds.add(best.pn.id);
  }

  // Pass 2b: greedy nearest (x, y) among remaining unmatched player nodes of the same type
  const candidates = [];
  for (let bi = 0; bi < bp.nodes.length; bi++) {
    if (matchedBpIdx.has(bi)) continue;
    const bn = bp.nodes[bi];
    const bPos = getBpNodePos(bn, bi);
    for (let pi = 0; pi < playerNodes.length; pi++) {
      const pn = playerNodes[pi];
      if (matchedPlayerIds.has(pn.id) || pn.type !== bn.type) continue;
      candidates.push({ bi, pi, bn, pn, d2: distSq(bPos, pn) });
    }
  }
  candidates.sort((a, b) => a.d2 - b.d2 || a.bi - b.bi || a.pi - b.pi);
  for (const c of candidates) {
    if (matchedBpIdx.has(c.bi) || matchedPlayerIds.has(c.pn.id)) continue;
    bpToPlayer.set(c.bn.id, c.pn);
    matchedBpIdx.add(c.bi);
    matchedPlayerIds.add(c.pn.id);
  }

  return { bpToPlayer, bpIncomingByNode };
}

function detectSwappedCommutativeNodes(bp, bpToPlayer, bpIncomingByNode, incomingIndex) {
  const swappedBpNodeIds = new Set();
  for (const bn of bp.nodes) {
    if (!COMMUTATIVE_2IN.has(bn.type)) continue;
    const pn = bpToPlayer.get(bn.id);
    if (!pn) continue;
    const inc = bpIncomingByNode.get(bn.id) || [];
    const w0 = inc.find(([, to]) => to.pin === 0);
    const w1 = inc.find(([, to]) => to.pin === 1);
    const src0 = w0 ? mapResolvedEndpoint(w0[0], bpToPlayer) : null;
    const src1 = w1 ? mapResolvedEndpoint(w1[0], bpToPlayer) : null;
    if (!src0 && !src1) continue;

    const dst0 = { kind: 'node', nodeId: pn.id, pin: 0 };
    const dst1 = { kind: 'node', nodeId: pn.id, pin: 1 };

    const normalScore =
      (src0 && hasWireInIndex(incomingIndex, src0, dst0) ? 1 : 0) +
      (src1 && hasWireInIndex(incomingIndex, src1, dst1) ? 1 : 0);
    const swappedScore =
      (src0 && hasWireInIndex(incomingIndex, src0, dst1) ? 1 : 0) +
      (src1 && hasWireInIndex(incomingIndex, src1, dst0) ? 1 : 0);

    if (swappedScore > normalScore) {
      swappedBpNodeIds.add(bn.id);
    }
  }
  return swappedBpNodeIds;
}

function buildNodeLabelMap(bp, playerNodes, customChips) {
  const bpTypeCounts = new Map();
  for (const bn of bp.nodes) {
    bpTypeCounts.set(bn.type, (bpTypeCounts.get(bn.type) || 0) + 1);
  }
  const playerTypeCounts = new Map();
  for (const pn of playerNodes) {
    playerTypeCounts.set(pn.type, (playerTypeCounts.get(pn.type) || 0) + 1);
  }

  const runningIndex = new Map();
  const labelByPlayerId = new Map();
  for (const pn of playerNodes) {
    const def = getChipDef(pn.type, customChips);
    const baseName = def?.name || pn.type;
    const needNum = (bpTypeCounts.get(pn.type) || 0) > 1 || (playerTypeCounts.get(pn.type) || 0) > 1;
    const idx = (runningIndex.get(pn.type) || 0) + 1;
    runningIndex.set(pn.type, idx);
    labelByPlayerId.set(pn.id, needNum ? `${baseName}#${idx}` : baseName);
  }
  return labelByPlayerId;
}

function formatEndpointInfo(ep, side, { stageInputs, stageOutputs, playerById, nodeLabelMap, customChips, busMode }) {
  if (ep.kind === 'input') {
    const raw = stageInputs[ep.pin] ?? `IN${ep.pin}`;
    const spec = parsePinSpec(raw);
    return {
      label: `入力 ${raw}`,
      rawPin: raw,
      width: spec.width,
    };
  }
  if (ep.kind === 'output') {
    const raw = stageOutputs[ep.pin] ?? `OUT${ep.pin}`;
    const spec = parsePinSpec(raw);
    return {
      label: `出力 ${raw}`,
      rawPin: raw,
      width: spec.width,
    };
  }
  const pn = playerById.get(ep.nodeId);
  const def = pn ? getChipDef(pn.type, customChips) : null;
  const ports = getChipPorts(def, busMode);
  const pinList = side === 'from' ? ports.outputs : ports.inputs;
  const raw = pinList[ep.pin] ?? `P${ep.pin}`;
  const spec = parsePinSpec(raw);
  const nodeLabel = nodeLabelMap.get(ep.nodeId) || def?.name || pn?.type || ep.nodeId;
  return {
    label: `${nodeLabel} の ${raw}`,
    rawPin: raw,
    width: spec.width,
  };
}

export function hasPinGuide(stageId) {
  const id = typeof stageId === 'string' ? stageId : stageId?.id;
  return Boolean(STANDARD_BLUEPRINTS[id]);
}

export function computePinGuideStep(stage, circuit, customChips = {}) {
  const bp = stage ? STANDARD_BLUEPRINTS[stage.id] : null;
  if (!stage || !bp) {
    return { supported: false };
  }

  const safeCircuit = circuit || {
    inputs: stage.inputs || [],
    outputs: stage.outputs || [],
    busMode: Boolean(stage.busMode),
    nodes: [],
    wires: [],
  };
  const playerNodes = Array.isArray(safeCircuit.nodes) ? safeCircuit.nodes : [];
  const playerWires = Array.isArray(safeCircuit.wires) ? safeCircuit.wires : [];
  const busMode = Boolean(safeCircuit.busMode || bp.busMode || stage.busMode);
  const stageInputs = Array.isArray(safeCircuit.inputs) && safeCircuit.inputs.length > 0
    ? safeCircuit.inputs
    : bp.inputs || stage.inputs || [];
  const stageOutputs = Array.isArray(safeCircuit.outputs) && safeCircuit.outputs.length > 0
    ? safeCircuit.outputs
    : bp.outputs || stage.outputs || [];

  const incomingIndex = buildIncomingIndex(playerWires);
  const { bpToPlayer, bpIncomingByNode } = matchBlueprintNodes(bp, playerNodes, incomingIndex);
  const swappedBpNodeIds = detectSwappedCommutativeNodes(bp, bpToPlayer, bpIncomingByNode, incomingIndex);

  const totalNodes = bp.nodes.length;
  const placedNodes = bpToPlayer.size;
  const totalWires = bp.wires.length;

  let doneWires = 0;
  let firstReadyWire = null;

  for (const [bpFrom, bpTo] of bp.wires) {
    const mappedFrom = mapResolvedEndpoint(bpFrom, bpToPlayer);
    let mappedTo = mapResolvedEndpoint(bpTo, bpToPlayer);
    if (mappedTo && bpTo.kind === 'node' && swappedBpNodeIds.has(bpTo.nodeId)) {
      if (bpTo.pin === 0 || bpTo.pin === 1) {
        mappedTo = { ...mappedTo, pin: bpTo.pin === 0 ? 1 : 0 };
      }
    }

    if (mappedFrom && mappedTo) {
      if (hasWireInIndex(incomingIndex, mappedFrom, mappedTo)) {
        doneWires += 1;
      } else if (!firstReadyWire) {
        firstReadyWire = { from: mappedFrom, to: mappedTo };
      }
    }
  }

  const remainingWires = totalWires - doneWires;

  // Priority 1: Next ready missing wire whose both endpoints exist on the player's board
  if (firstReadyWire) {
    const playerById = new Map(playerNodes.map((n) => [n.id, n]));
    const nodeLabelMap = buildNodeLabelMap(bp, playerNodes, customChips);
    const fmtCtx = { stageInputs, stageOutputs, playerById, nodeLabelMap, customChips, busMode };
    const fromInfo = formatEndpointInfo(firstReadyWire.from, 'from', fmtCtx);
    const toInfo = formatEndpointInfo(firstReadyWire.to, 'to', fmtCtx);
    const replacesExistingWire = hasAnyWireTo(incomingIndex, firstReadyWire.to);
    const busWidth = Math.max(fromInfo.width, toInfo.width);
    const widthNote = busWidth > 1 ? `（${busWidth}bitバス）` : '';

    const messageJa = replacesExistingWire
      ? `${fromInfo.label} → ${toInfo.label} につなぎ替えよう`
      : `${fromInfo.label} → ${toInfo.label} をつなごう`;
    const detailJa = replacesExistingWire
      ? `① ${fromInfo.label} から ② ${toInfo.label} へ${widthNote}配線を引きます。つながっている古い線は自動で置き換わります。`
      : `① ${fromInfo.label} から ② ${toInfo.label} へ${widthNote}配線を引きます。`;

    return {
      supported: true,
      kind: 'wire',
      from: firstReadyWire.from,
      to: firstReadyWire.to,
      fromLabel: fromInfo.label,
      toLabel: toInfo.label,
      replacesExistingWire,
      messageJa,
      detailJa,
      doneWires,
      totalWires,
      remainingWires,
      placedNodes,
      totalNodes,
    };
  }

  // Priority 2: Next missing blueprint node to place on the board
  for (let i = 0; i < bp.nodes.length; i++) {
    const bn = bp.nodes[i];
    if (bpToPlayer.has(bn.id)) continue;
    const def = getChipDef(bn.type, customChips);
    const chipLabel = def?.name || bn.type;
    const titleExtra = def?.titleJa && def.titleJa !== chipLabel ? `（${def.titleJa}）` : '';
    const ghostPos = getBpNodePos(bn, i);
    const alreadySameType = playerNodes.filter((n) => n.type === bn.type).length;
    const ordinalText = alreadySameType > 0 ? `（${alreadySameType + 1}個目）` : '';

    return {
      supported: true,
      kind: 'place_node',
      chipType: bn.type,
      chipLabel,
      ghostPos,
      messageJa: `パレットから ${chipLabel}${ordinalText} を盤面に置こう`,
      detailJa: `光っている位置に ${chipLabel}${titleExtra} を置くと、次の配線ガイドが表示されます。`,
      doneWires,
      totalWires,
      remainingWires,
      placedNodes,
      totalNodes,
    };
  }

  // Priority 3: All blueprint nodes and wires are matched
  return {
    supported: true,
    kind: 'complete',
    messageJa: '基準配線がすべて揃いました！「▶ テスト実行」で検証しよう！',
    detailJa: '',
    doneWires: totalWires,
    totalWires,
    remainingWires: 0,
    placedNodes: totalNodes,
    totalNodes,
  };
}
