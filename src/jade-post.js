// AAA Cinema-Grade HDR Post-Processing Pipeline (WeChat & Mobile WebGL safe, inspired by unseen-blade/look/post.ts):
// Scene + 3D UI/VFX → HDR HalfFloat RenderTarget → Selective UnrealBloomPass (only bright gold glints,
// glowing lightbulb, silk arcs & impact flashes bloom!) → Filmic ACES + Warm Champagne / Deep Emerald Grade
// + Soft Vignette + Fine Dither → Screen!
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const FINAL_VS = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FINAL_FS = `
precision highp float;
uniform sampler2D tColor;
uniform sampler2D tBloom;
uniform float uBloomMix;
uniform float uExposure;
uniform float uSat;
uniform float uVig;
uniform float uFever;
uniform float uFlash;
uniform vec2 uRes;
varying vec2 vUv;

vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 toSRGB(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec3 col = texture2D(tColor, vUv).rgb;

  // Add velvety selective HDR bloom (clamped softly to prevent harsh blowout)
  if (uBloomMix > 0.001) {
    vec4 bt = texture2D(tBloom, vUv);
    vec3 bloom = min(bt.rgb * bt.a, vec3(1.35)) * uBloomMix;
    col += bloom;
  }

  // Impact warm gold micro-flash
  col += vec3(0.32, 0.24, 0.09) * uFlash;

  // Exposure + Filmic ACES tonemapping
  col *= uExposure;
  col = aces(col);

  // AAA Cinema Color Grading:
  // Cool jewel-emerald shadows + crisp clean pearl-champagne highlights (zero yellow cast!)
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 shadowTint = vec3(0.88, 1.00, 1.05);
  vec3 highTint   = vec3(1.01, 1.00, 0.99);
  col *= mix(shadowTint, highTint, smoothstep(0.14, 0.78, lum));

  // Gentle cinematic S-curve contrast for sculptural 3D pop
  vec3 scurve = col * col * (3.0 - 2.0 * col);
  col = mix(col, scurve, 0.19);

  // Rich saturation boost
  float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l2), col, uSat);

  // Moody parlor vignette (draws eye directly to the warm-lit mahjong stack!)
  vec2 q = vUv - 0.5;
  q.x *= (uRes.x / max(uRes.y, 1.0)) * 0.85;
  float vig = smoothstep(0.26, 0.94, length(q));
  col *= 1.0 - uVig * vig;

  // Subtle golden edge warmth when combo fever is active
  if (uFever > 0.01) {
    col += vec3(0.14, 0.095, 0.025) * uFever * smoothstep(0.35, 0.95, length(q));
  }

  col = toSRGB(clamp(col, 0.0, 1.0));
  // Fine film dither to eliminate 8-bit green gradient banding
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;

function canRenderHalfFloat(renderer) {
  try {
    const cap = renderer.capabilities, ext = renderer.extensions;
    if (cap.isWebGL2) return ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float');
    return ext.has('EXT_color_buffer_half_float') || ext.has('WEBGL_color_buffer_float');
  } catch {
    return false;
  }
}

export function createJadePost(renderer) {
  const hdr = canRenderHalfFloat(renderer);
  const msaa = renderer.capabilities.isWebGL2 && hdr ? Math.min(4, renderer.capabilities.maxSamples || 0) : 0;

  const rt = new THREE.WebGLRenderTarget(4, 4, {
    type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    samples: msaa,
  });

  // Refined selective bloom: high threshold (1.65) so ONLY true metallic speculars,
  // glowing lightbulb & pair impacts get a delicate silk halo — zero overexposed flare!
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.30, 0.48, 1.65);
  if (!hdr) {
    for (const target of [...(bloom.renderTargetsHorizontal || []), ...(bloom.renderTargetsVertical || []), bloom.renderTargetBright]) {
      if (target) target.texture.type = THREE.UnsignedByteType;
    }
  }

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: rt.texture },
      tBloom: { value: null },
      uBloomMix: { value: 0.40 },
      uExposure: { value: 0.84 },
      uSat: { value: 1.14 },
      uVig: { value: 0.36 },
      uFever: { value: 0 },
      uFlash: { value: 0 },
      uRes: { value: new THREE.Vector2(412, 860) },
    },
    vertexShader: FINAL_VS,
    fragmentShader: FINAL_FS,
    depthTest: false,
    depthWrite: false,
  });

  const quadScene = new THREE.Scene();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  quadScene.add(quad);

  let cssW = 4, cssH = 4, bufW = 4, bufH = 4;

  function setSize(w, h, dpr) {
    cssW = Math.max(1, w);
    cssH = Math.max(1, h);
    const W = Math.max(1, Math.round(w * dpr));
    const H = Math.max(1, Math.round(h * dpr));
    if (W === bufW && H === bufH) return;
    bufW = W;
    bufH = H;
    rt.setSize(W, H);
    bloom.setSize(Math.max(32, Math.round(W * 0.5)), Math.max(32, Math.round(H * 0.5)));
    mat.uniforms.uRes.value.set(W, H);
  }

  function begin() {
    renderer.setRenderTarget(rt);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, cssW, cssH);
    renderer.clear();
  }

  function finish({ fever = 0, flash = 0 } = {}) {
    bloom.renderToScreen = false;
    const oldCopyOpacity = bloom.copyUniforms?.opacity?.value;
    if (bloom.copyUniforms?.opacity) bloom.copyUniforms.opacity.value = 0;

    bloom.render(renderer, null, rt, 0, false);

    if (bloom.copyUniforms?.opacity && oldCopyOpacity != null) {
      bloom.copyUniforms.opacity.value = oldCopyOpacity;
    }

    const bloomTex = bloom.renderTargetsHorizontal?.[0]?.texture || null;
    mat.uniforms.tColor.value = rt.texture;
    mat.uniforms.tBloom.value = bloomTex;
    mat.uniforms.uBloomMix.value = bloomTex ? 0.40 : 0;
    mat.uniforms.uFever.value = fever;
    mat.uniforms.uFlash.value = flash;

    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, cssW, cssH);
    renderer.render(quadScene, quadCam);
  }

  return { setSize, begin, finish, rt };
}
