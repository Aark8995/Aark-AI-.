export interface BlueprintPart {
  id: string;
  name: string;
  group: string;
  material: string;
  color: string;
  position: [number, number, number];
  size: [number, number, number];
}

export interface BlueprintBuild {
  id: string;
  name: string;
  nameFa: string;
  description: string;
  descriptionFa: string;
  parts: BlueprintPart[];
}

export const SAMPLE_BLUEPRINTS: BlueprintBuild[] = [
  {
    id: 'watchtower-island',
    name: 'Watchtower island',
    nameFa: 'جزیره برج دیده‌بانی',
    description: 'A floating island split by a gap, with a bridge, a watchtower and one tree.',
    descriptionFa: 'یک جزیره معلق دوتکه با پل چوبی، برج دیده‌بانی سنگی و یک درخت.',
    parts: [
      { id: 'isl-l', name: 'LeftIslandBase', group: 'Terrain', material: 'Grass', color: '#6ea84f', position: [-10, 0, 0], size: [14, 3, 14] },
      { id: 'isl-l-sub', name: 'LeftIslandRock', group: 'Terrain', material: 'Slate', color: '#7a756c', position: [-10, -3, 0], size: [11, 3, 11] },
      { id: 'isl-r', name: 'RightIslandBase', group: 'Terrain', material: 'Grass', color: '#6ea84f', position: [10, 0, 0], size: [10, 3, 12] },
      { id: 'isl-r-sub', name: 'RightIslandRock', group: 'Terrain', material: 'Slate', color: '#7a756c', position: [10, -3, 0], size: [8, 3, 9] },
      { id: 'br-deck', name: 'BridgeDeck', group: 'Bridge', material: 'WoodPlanks', color: '#9c6e44', position: [1, 1.8, 0], size: [10, 0.7, 4] },
      { id: 'br-rail-1', name: 'BridgeRailNorth', group: 'Bridge', material: 'Wood', color: '#7d5330', position: [1, 3, -1.8], size: [10, 0.5, 0.4] },
      { id: 'br-rail-2', name: 'BridgeRailSouth', group: 'Bridge', material: 'Wood', color: '#7d5330', position: [1, 3, 1.8], size: [10, 0.5, 0.4] },
      { id: 'br-post-1', name: 'BridgePost1', group: 'Bridge', material: 'Wood', color: '#694324', position: [-3.5, 2.8, -1.8], size: [0.6, 2, 0.6] },
      { id: 'br-post-2', name: 'BridgePost2', group: 'Bridge', material: 'Wood', color: '#694324', position: [5.5, 2.8, -1.8], size: [0.6, 2, 0.6] },
      { id: 'tw-base', name: 'TowerFoundation', group: 'Watchtower', material: 'Cobblestone', color: '#a89f91', position: [-11, 2.5, -2], size: [6, 2, 6] },
      { id: 'tw-body', name: 'TowerShaft', group: 'Watchtower', material: 'Cobblestone', color: '#bdb4a4', position: [-11, 7.5, -2], size: [4.6, 8, 4.6] },
      { id: 'tw-deck', name: 'TowerPlatform', group: 'Watchtower', material: 'WoodPlanks', color: '#8f633c', position: [-11, 12, -2], size: [6, 0.8, 6] },
      { id: 'tw-roof', name: 'TowerRoof', group: 'Watchtower', material: 'Slate', color: '#45555c', position: [-11, 14.5, -2], size: [5, 2.2, 5] },
      { id: 'tw-spire', name: 'TowerFlagpole', group: 'Watchtower', material: 'Metal', color: '#3b4347', position: [-11, 17, -2], size: [0.4, 3, 0.4] },
      { id: 'tw-flag', name: 'TowerBanner', group: 'Watchtower', material: 'Fabric', color: '#f5c120', position: [-9.8, 17.8, -2], size: [2, 1.1, 0.2] },
      { id: 'tr-trunk', name: 'TreeTrunk', group: 'Foliage', material: 'Wood', color: '#6e4729', position: [10, 3.8, 2.5], size: [1.4, 4.5, 1.4] },
      { id: 'tr-leaf-1', name: 'TreeCanopyLower', group: 'Foliage', material: 'Grass', color: '#4c8237', position: [10, 6.8, 2.5], size: [4.5, 2.2, 4.5] },
      { id: 'tr-leaf-2', name: 'TreeCanopyUpper', group: 'Foliage', material: 'Grass', color: '#5c9942', position: [10, 8.7, 2.5], size: [3, 1.8, 3] },
      { id: 'lamp-glow', name: 'BridgeLantern', group: 'Lighting', material: 'Neon', color: '#ffd166', position: [5.5, 4.1, -1.8], size: [0.9, 0.9, 0.9] },
    ],
  },
  {
    id: 'obby-stage-one',
    name: 'Obby, stage one',
    nameFa: 'آبی، مرحله اول',
    description: 'Start spawn pad, stepping blocks across a lava gap, and a checkpoint gate.',
    descriptionFa: 'سکوی شروع، بلوک‌های پرش روی گدازه و دروازه چک‌پوینت مرحله یک.',
    parts: [
      { id: 'ob-start', name: 'StartPlatform', group: 'Spawn', material: 'SmoothPlastic', color: '#e5e7eb', position: [-14, 0, 0], size: [8, 1.5, 8] },
      { id: 'ob-spawn', name: 'SpawnLocation', group: 'Spawn', material: 'Neon', color: '#f5c120', position: [-14, 1, 0], size: [4, 0.5, 4] },
      { id: 'ob-p1', name: 'JumpPad_1', group: 'Course', material: 'SmoothPlastic', color: '#38bdf8', position: [-6, 1.2, 0], size: [4, 1, 4] },
      { id: 'ob-p2', name: 'JumpPad_2', group: 'Course', material: 'SmoothPlastic', color: '#38bdf8', position: [0, 2.2, -3], size: [4, 1, 4] },
      { id: 'ob-p3', name: 'JumpPad_3', group: 'Course', material: 'SmoothPlastic', color: '#f97316', position: [6, 3, 2], size: [4, 1, 4] },
      { id: 'ob-end', name: 'CheckpointPlatform', group: 'Finish', material: 'SmoothPlastic', color: '#d1fae5', position: [14, 3, 0], size: [8, 1.5, 8] },
      { id: 'ob-gate-l', name: 'GateLeft', group: 'Finish', material: 'Metal', color: '#334155', position: [15, 6.2, -3], size: [1, 5, 1] },
      { id: 'ob-gate-r', name: 'GateRight', group: 'Finish', material: 'Metal', color: '#334155', position: [15, 6.2, 3], size: [1, 5, 1] },
      { id: 'ob-gate-top', name: 'GateBeam', group: 'Finish', material: 'Neon', color: '#22c55e', position: [15, 9, 0], size: [1.2, 1, 7] },
      { id: 'ob-lava', name: 'HazardFloor', group: 'Hazard', material: 'Neon', color: '#ef4444', position: [0, -2.5, 0], size: [26, 0.6, 14] },
    ],
  },
  {
    id: 'market-stall',
    name: 'Market stall',
    nameFa: 'غرفه بازار',
    description: 'Compact wooden market stall with striped awning, counter, crates, and lantern.',
    descriptionFa: 'غرفه بازار چوبی با سایبان راه‌راه، پیشخوان، جعبه‌ها و فانوس آویزان.',
    parts: [
      { id: 'mk-floor', name: 'CobbleBase', group: 'Base', material: 'Cobblestone', color: '#8f9399', position: [0, 0, 0], size: [12, 1, 8] },
      { id: 'mk-ctr', name: 'WoodCounter', group: 'Counter', material: 'WoodPlanks', color: '#9c6638', position: [0, 2, 2.2], size: [10, 3, 2.2] },
      { id: 'mk-top', name: 'CounterTop', group: 'Counter', material: 'Wood', color: '#7c4c26', position: [0, 3.7, 2.2], size: [10.6, 0.5, 2.8] },
      { id: 'mk-p1', name: 'PostFL', group: 'Frame', material: 'Wood', color: '#6b4222', position: [-5, 4.5, 2.8], size: [0.8, 8, 0.8] },
      { id: 'mk-p2', name: 'PostFR', group: 'Frame', material: 'Wood', color: '#6b4222', position: [5, 4.5, 2.8], size: [0.8, 8, 0.8] },
      { id: 'mk-p3', name: 'PostBL', group: 'Frame', material: 'Wood', color: '#6b4222', position: [-5, 5.2, -2.8], size: [0.8, 9.5, 0.8] },
      { id: 'mk-p4', name: 'PostBR', group: 'Frame', material: 'Wood', color: '#6b4222', position: [5, 5.2, -2.8], size: [0.8, 9.5, 0.8] },
      { id: 'mk-awn-1', name: 'AwningGold', group: 'Roof', material: 'Fabric', color: '#f5c120', position: [-2.8, 9.2, 0], size: [5.6, 0.8, 7.6] },
      { id: 'mk-awn-2', name: 'AwningCream', group: 'Roof', material: 'Fabric', color: '#f3ead8', position: [2.8, 9.2, 0], size: [5.6, 0.8, 7.6] },
      { id: 'mk-crate-1', name: 'CrateA', group: 'Props', material: 'WoodPlanks', color: '#b07b48', position: [-3.2, 1.8, -1.2], size: [2.4, 2.4, 2.4] },
      { id: 'mk-crate-2', name: 'CrateB', group: 'Props', material: 'WoodPlanks', color: '#a06f3f', position: [2.8, 1.6, -1.4], size: [2, 2, 2] },
      { id: 'mk-lamp', name: 'HangingLantern', group: 'Lighting', material: 'Neon', color: '#ffd166', position: [-5.8, 6.8, 2.8], size: [1, 1.3, 1] },
    ],
  },
];
