import {
  AdditiveBlending,
  type BufferGeometry,
  type CanvasTexture,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  type Matrix4,
  MeshBasicMaterial,
} from 'three';

/**
 * One instanced layer of textured quads with a per-instance opacity and, for an atlas, a per-instance cell.
 * Additive layers carry light (they fade by colour and can only brighten); normal layers carry paint (they
 * fade by alpha and can darken, so a scorch mark or a hero's colour holds up on the pale road). Shared by
 * the projectiles and the effects.
 */
export interface Layer {
  mesh: InstancedMesh;
  cells: InstancedBufferAttribute | null;
  alpha: InstancedBufferAttribute;
  count: number;
  max: number;
  /** Atlas cell size in UV units. */
  cellU: number;
  cellV: number;
  cols: number;
  rows: number;
}

export interface AtlasGrid {
  cols: number;
  rows: number;
}

export function createLayer(
  name: string,
  map: CanvasTexture,
  blend: 'add' | 'normal',
  max: number,
  atlas: AtlasGrid | null,
  order: number,
  geometry: BufferGeometry,
): Layer {
  const material = new MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    ...(blend === 'add' ? { blending: AdditiveBlending } : {}),
  });
  const cellU = atlas ? 1 / atlas.cols : 1;
  const cellV = atlas ? 1 / atlas.rows : 1;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float fxAlpha;\nvarying float vFxAlpha;${atlas ? '\nattribute vec2 fxCell;' : ''}`)
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>\n\tvFxAlpha = fxAlpha;${atlas ? `\n\tvMapUv = vMapUv * vec2(${cellU.toFixed(5)}, ${cellV.toFixed(5)}) + fxCell;` : ''}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFxAlpha;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n\tdiffuseColor${blend === 'add' ? '.rgb' : '.a'} *= vFxAlpha;`);
  };
  material.customProgramCacheKey = () => `riftward-fx-${name}-${blend}-${atlas ? `${atlas.cols}x${atlas.rows}` : 'plain'}`;
  const alpha = new InstancedBufferAttribute(new Float32Array(max), 1);
  alpha.setUsage(DynamicDrawUsage);
  geometry.setAttribute('fxAlpha', alpha);
  let cells: InstancedBufferAttribute | null = null;
  if (atlas) {
    cells = new InstancedBufferAttribute(new Float32Array(max * 2), 2);
    cells.setUsage(DynamicDrawUsage);
    geometry.setAttribute('fxCell', cells);
  }
  const mesh = new InstancedMesh(geometry, material, max);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.setColorAt(0, new Color());
  mesh.instanceColor!.setUsage(DynamicDrawUsage);
  mesh.renderOrder = order;
  mesh.frustumCulled = false;
  mesh.count = 0;
  return { mesh, cells, alpha, count: 0, max, cellU, cellV, cols: atlas?.cols ?? 1, rows: atlas?.rows ?? 1 };
}

/** Adds one instance to a layer; false when the layer is full this frame. */
export function pushInstance(layer: Layer, matrix: Matrix4, color: Color, opacity: number, cell = 0): boolean {
  if (layer.count >= layer.max) return false;
  const i = layer.count++;
  layer.mesh.setMatrixAt(i, matrix);
  layer.mesh.setColorAt(i, color);
  layer.alpha.setX(i, opacity);
  if (layer.cells) {
    // Canvas row 0 is the top of a flipY texture.
    const col = cell % layer.cols;
    const row = Math.floor(cell / layer.cols);
    layer.cells.setXY(i, col * layer.cellU, (layer.rows - 1 - row) * layer.cellV);
  }
  return true;
}

/** Hands a layer's instances to the GPU after a frame's writes. */
export function flushLayer(layer: Layer): void {
  layer.mesh.count = layer.count;
  layer.mesh.visible = layer.count > 0;
  if (layer.count === 0) return;
  layer.mesh.instanceMatrix.needsUpdate = true;
  layer.mesh.instanceColor!.needsUpdate = true;
  layer.alpha.needsUpdate = true;
  if (layer.cells) layer.cells.needsUpdate = true;
}

export function disposeLayer(layer: Layer): void {
  layer.mesh.removeFromParent();
  layer.mesh.geometry.dispose();
  (layer.mesh.material as MeshBasicMaterial).dispose();
  layer.mesh.dispose();
}

