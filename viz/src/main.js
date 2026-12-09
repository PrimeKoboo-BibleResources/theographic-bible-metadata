import ForceGraph3D from '3d-force-graph';
import SpriteText from 'three-spritetext';

const SUPPLEMENT_BORDER = '#ffd400';

const data = await (await fetch('data/genealogy.json')).json();
const { colors, center } = data;

// ---- generations from God (radius of each node) ------------------------------------------
// child -> parent edges; a node's generation = 1 + max(parents' generation).
// Spouses without parents in the set take their husband's generation.
const parents = new Map();
for (const l of data.links) {
  if (l.type === 'SpouseIs') continue;
  parents.set(l.source, new Set([...(parents.get(l.source) ?? []), l.target]));
}
const gen = new Map([[center, 0]]);
const genOf = (id, stack = new Set()) => {
  if (gen.has(id)) return gen.get(id);
  if (stack.has(id)) return 0;
  stack.add(id);
  const ps = [...(parents.get(id) ?? [])];
  const g = ps.length ? 1 + Math.max(...ps.map((p) => genOf(p, stack))) : null;
  if (g !== null) gen.set(id, g);
  return g;
};
data.nodes.forEach((n) => genOf(n.id));
for (const l of data.links) {
  if (l.type === 'SpouseIs' && !gen.has(l.target)) gen.set(l.target, gen.get(l.source) ?? 0);
}

const nodeById = new Map(data.nodes.map((n) => [n.id, n]));

// ---- node / link presentation ------------------------------------------------------------
const isSupplement = (n) => Object.values(n.gospels).every((g) => g.reason !== 'tagged');
const GOSPEL_LABEL = Object.fromEntries(data.gospels.map((g) => [g.key, g.label]));
const REASON_LABEL = {
  tagged: '本文タグ',
  'father-bridge': 'データ補完（父系）',
  'mother-bridge': 'データ補完（母系）',
  'wife-of': 'データ補完（「〜の妻」）',
};

// ---- layout: fixed 3D spiral around God ---------------------------------------------------
// radius / angle = generations from God (constant arc length per generation), so the same
// generation of Matthew and Luke sits at the same angle. Single-gospel branches that split off
// a shared ancestor (Solomon / Nathan after David) move to their own layer: Matthew +z, Luke -z.
const ARC = 16;            // distance between consecutive generations along the spiral
const R0 = 18;             // radius of the first generation
const TURN = 52;           // gap between spiral turns
const LAYER_Z = 44;        // z offset of the Matthew / Luke layers
const LAYER_R = 6;         // small radial offset so the layers do not hide each other head-on
const SPOUSE_R = 10;       // spouses without parents are placed just outside their husband

for (const n of data.nodes) n.gen = gen.get(n.id) ?? 0;
const maxGen = Math.max(...data.nodes.map((n) => n.gen));
const theta = [0];
for (let g = 1; g <= maxGen; g++) {
  const r = R0 + (TURN / (2 * Math.PI)) * theta[g - 1];
  theta[g] = theta[g - 1] + ARC / Math.max(r, R0);
}
const spiral = (g, dr = 0) => {
  const r = (g === 0 ? 0 : R0 + (TURN / (2 * Math.PI)) * theta[g]) + dr;
  return { x: r * Math.cos(theta[g]), y: r * Math.sin(theta[g]) };
};

const gospelsOf = (n) => Object.keys(n.gospels);
const isShared = (n) => gospelsOf(n).length > 1;
const hasSharedAncestor = (id, seen = new Set()) => [...(parents.get(id) ?? [])].some((p) => {
  if (seen.has(p)) return false;
  seen.add(p);
  return isShared(nodeById.get(p)) || hasSharedAncestor(p, seen);
});
const SIDE = { matthew: 1, luke: -1 };
const sideOf = (n) => (!isShared(n) && hasSharedAncestor(n.id) ? SIDE[gospelsOf(n)[0]] : 0);

const husbandOf = new Map(data.links.filter((l) => l.type === 'SpouseIs').map((l) => [l.target, l.source]));
const place = (n) => {
  if (n.fx !== undefined) return;
  if (!parents.has(n.id) && husbandOf.has(n.id) && n.id !== center) {
    const h = nodeById.get(husbandOf.get(n.id));
    place(h);
    const side = SIDE[gospelsOf(n)[0]] ?? 0;
    const { x, y } = spiral(h.gen, h.side * LAYER_R + SPOUSE_R);
    Object.assign(n, { side, fx: x, fy: y, fz: h.fz });
    return;
  }
  n.side = sideOf(n);
  const { x, y } = spiral(n.gen, n.side * LAYER_R);
  Object.assign(n, { fx: x, fy: y, fz: n.side * LAYER_Z });
};
data.nodes.forEach(place);

// same child -> parent relation in both gospels: bend them apart so both colours stay visible
const pairKey = (l) => `${l.source}|${l.target}|${l.type}`;
const pairCount = new Map();
data.links.forEach((l) => pairCount.set(pairKey(l), (pairCount.get(pairKey(l)) ?? 0) + 1));
for (const l of data.links) {
  const shared = pairCount.get(pairKey(l)) > 1;
  l.curvature = shared ? 0.25 : 0;
  l.rotation = shared && l.gospel === 'luke' ? Math.PI : 0;
  l.color = l.type === 'SpouseIs' ? colors.spouse : colors[l.gospel];
}

const tooltip = (n) => {
  const rows = Object.entries(n.gospels)
    .map(([g, v]) => `${GOSPEL_LABEL[g]}: ${v.verse ?? '-'} / ${REASON_LABEL[v.reason] ?? v.reason}`)
    .join('<br>');
  return `<div class="tt"><b>${n.title}</b><br><small>${rows}</small></div>`;
};

const nodeObject = (n) => {
  const s = new SpriteText(n.name);
  s.color = '#ffffff';
  s.backgroundColor = colors[n.gender] ?? '#777777';
  s.textHeight = n.id === center ? 8 : 4;
  s.padding = [2, 1];
  s.borderRadius = 2;
  s.fontWeight = '600';
  if (isSupplement(n)) {
    s.borderWidth = 0.6;
    s.borderColor = SUPPLEMENT_BORDER;
  }
  return s;
};

// ---- graph ---------------------------------------------------------------------------------
const el = document.getElementById('graph');
const visible = Object.fromEntries(data.gospels.map((g) => [g.key, true]));

const graph = new ForceGraph3D(el, { controlType: 'trackball' }) // trackball = free 3-axis rotation
  .backgroundColor('#0d1220')
  .graphData({ nodes: data.nodes, links: data.links })
  .nodeId('id')
  .nodeLabel(tooltip)
  .nodeThreeObject(nodeObject)
  .linkColor((l) => l.color)
  .linkWidth(0.8)
  .linkOpacity(0.9)
  .linkCurvature('curvature')
  .linkCurveRotation('rotation')
  .linkDirectionalArrowLength(3)
  .linkDirectionalArrowRelPos(0.92)
  .linkDirectionalArrowColor((l) => l.color)
  .enableNodeDrag(false)
  .onNodeClick(null); // node click is reserved for a later phase

const applyVisibility = () => graph
  .nodeVisibility((n) => Object.keys(n.gospels).some((g) => visible[g]))
  .linkVisibility((l) => visible[l.gospel]);
applyVisibility();

// positions are fixed (fx/fy/fz), so the simulation only needs to settle once
graph.cooldownTicks(1).cameraPosition({ x: 0, y: -500, z: 650 }, { x: 0, y: 0, z: 0 });

const resize = () => graph.width(el.clientWidth).height(el.clientHeight);
addEventListener('resize', resize);
resize();

// fit the whole picture once the layout settles
let fitted = false;
graph.onEngineStop(() => {
  if (fitted) return;
  fitted = true;
  graph.zoomToFit(0, 40);
});

// ---- switches ------------------------------------------------------------------------------
const inputs = Object.fromEntries([...document.querySelectorAll('.switches input')].map((i) => [i.name, i]));
const refresh = () => {
  inputs.all.checked = data.gospels.every((g) => visible[g.key]);
  inputs.all.indeterminate = false;
  for (const g of data.gospels) inputs[g.key].checked = visible[g.key];
  applyVisibility(); // fresh accessors -> re-evaluated without restarting the layout
};
inputs.all.addEventListener('change', () => {
  data.gospels.forEach((g) => { visible[g.key] = inputs.all.checked; });
  refresh();
});
for (const g of data.gospels) {
  inputs[g.key].addEventListener('change', () => { visible[g.key] = inputs[g.key].checked; refresh(); });
}

// debugging / later phases
window.genealogy = { graph, data, nodeById, visible };
