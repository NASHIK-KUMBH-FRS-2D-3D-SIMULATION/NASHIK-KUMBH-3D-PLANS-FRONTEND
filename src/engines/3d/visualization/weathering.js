/**
 * Large-scale weathering for big surfaces (roof sheets, flat roofs, paving, roads): a soft,
 * world-space tonal variation of a few per cent, tens of metres across, like dust, sun-fade and
 * rain-washed patches seen on real roofs and ground from the air. It needs no extra UVs or
 * textures and does not tile, so wide planes stop looking flat and computer-uniform.
 */

const VERT_PARS = /* glsl */ `
varying vec3 vWeatherPos;`;

const VERT = /* glsl */ `
{
  vec4 wpW = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wpW = instanceMatrix * wpW;
  #endif
  vWeatherPos = (modelMatrix * wpW).xyz;
}`;

const FRAG_PARS = /* glsl */ `
varying vec3 vWeatherPos;
uniform float uWeatherStrength;
uniform float uWeatherScale;
uniform float uSheetVar;
float weatherHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float weatherNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(weatherHash(i), weatherHash(i + vec2(1.0, 0.0)), u.x), mix(weatherHash(i + vec2(0.0, 1.0)), weatherHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float weatherFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int k = 0; k < 4; k++) {
    v += a * weatherNoise(p);
    p = p * 2.03 + vec2(17.1, 9.7);
    a *= 0.5;
  }
  return v;
}`;

const FRAG = /* glsl */ `
{
  vec2 wp = vWeatherPos.xz / uWeatherScale;
  float w = weatherFbm(wp) - 0.47;
  // A slightly warmer, dustier tint in the darker patches
  diffuseColor.rgb *= 1.0 - uWeatherStrength * w * 2.0;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.03, 1.0, 0.95), clamp(w * 2.0, 0.0, 1.0) * uWeatherStrength * 4.0);
  #ifdef USE_MAP
    // Sheet-to-sheet tone (one colour-texture repeat across ≈ one sheet), as laid sheets differ
    if (uSheetVar > 0.0) diffuseColor.rgb *= 1.0 + (weatherHash(vec2(floor(vMapUv.x), 3.7)) - 0.5) * uSheetVar;
  #endif
}`;

/**
 * Add weathering to a standard material (once).
 * @param {import('three').MeshStandardMaterial} material
 * @param {number} strength tonal variation (0.04 ≈ ±4 %)
 * @param {number} [scale] size of the patches (m)
 * @param {number} [sheetVar] tone difference between neighbouring sheets (roof sheeting), 0 for none
 */
export function addWeathering(material, strength, scale = 38, sheetVar = 0) {
  if (material.userData.weathered) return;
  material.userData.weathered = true;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (sh, renderer) => {
    prev?.call(material, sh, renderer);
    sh.uniforms.uWeatherStrength = { value: strength };
    sh.uniforms.uWeatherScale = { value: scale };
    sh.uniforms.uSheetVar = { value: sheetVar };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>${VERT_PARS}`)
      .replace('#include <project_vertex>', `#include <project_vertex>${VERT}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>${FRAG_PARS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>${FRAG}`);
  };
  const prevKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|weather`;
  material.needsUpdate = true;
}
