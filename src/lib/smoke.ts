import type { Point } from "./projection"

export type SmokeSource = Point & { level: number; blank: number }
export type SmokeState = { sources: SmokeSource[]; map: number; reach: number; time: number; fade: number }

const MAX_SOURCES = 64
const CELL = 6

const SCREEN = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`

const DENSITY = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec4 sources[${MAX_SOURCES}];
uniform int total;
uniform float map;
uniform float reach;
uniform float time;
out vec4 result;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 part = fract(p);
  part = part * part * (3.0 - 2.0 * part);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), part.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), part.x),
    part.y
  );
}

float billow(vec2 p) {
  float sum = 0.0;
  float weight = 0.55;
  for (int octave = 0; octave < 5; octave++) {
    sum += weight * abs(noise(p) * 2.0 - 1.0);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1;
    weight *= 0.5;
  }
  return sum;
}

float cloud(vec2 p) {
  vec2 drift = vec2(time * 0.02, 0.0);
  float mass = noise(p * 0.55 + drift * 0.6) * 0.62 + noise(p * 1.1 + 4.0 + drift) * 0.38;
  return mass * 0.9 + billow(p * 1.25 + drift) * 0.62;
}

void main() {
  vec2 pixel = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 p = pixel / size.y * 2.6;
  float body = cloud(p);
  float lit = body - cloud(p + vec2(-0.11, 0.16));
  vec2 place = pixel / size;
  float tall = step(size.x, size.y);
  float rise = mix(smoothstep(0.42, 1.25, place.x * 0.95 + place.y * 0.42), smoothstep(0.45, 1.1, place.y), tall);
  float quiet = 1.0 - mix(0.85 * smoothstep(0.74, 0.5, place.x) * smoothstep(1.0, 0.72, place.y), 0.9 * smoothstep(0.86, 0.72, place.y), tall);
  float bank = smoothstep(0.48, 0.66, body * (0.66 + 0.5 * rise));
  float sky = clamp(bank * (0.36 + 3.4 * lit) * quiet, 0.0, 1.0);

  float weights = 0.0001;
  float levels = 0.0;
  float hole = 0.0;
  float rim = 0.0;
  float near = 0.0;
  for (int index = 0; index < total; index++) {
    vec4 source = sources[index];
    float away = distance(pixel, source.xy) / reach;
    float weight = 1.0 / (away * away * away + 0.02);
    weights += weight;
    levels += weight * source.z;
    near = max(near, exp(-away * away * 0.16));
    hole = max(hole, source.w * (1.0 - smoothstep(0.62, 0.74, away)));
    rim = max(rim, source.w * (1.0 - smoothstep(0.74, 1.5, away)));
  }
  float field = levels / weights;
  float smog = clamp((field * 1.25 + 0.05) * near * (0.5 + 0.75 * body), 0.0, 1.0);
  float density = mix(sky, smog, map);
  density *= 1.0 - hole * map;
  result = vec4(density, rim * map * (1.0 - hole), 0.0, 1.0);
}`

const DOTS = `#version 300 es
precision highp float;
uniform sampler2D field;
uniform vec2 grid;
uniform float cell;
uniform float fade;
uniform float height;
out vec4 result;

float bayer(ivec2 p) {
  int x = p.x & 3;
  int y = p.y & 3;
  int table[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(table[y * 4 + x]) + 0.5) / 16.0;
}

void main() {
  vec2 place = gl_FragCoord.xy / cell;
  ivec2 at = ivec2(floor(place));
  vec4 value = texture(field, (vec2(at) + 0.5) / grid);
  float level = pow(value.r, 0.85) * fade;
  float dither = bayer(at);
  float size = clamp(level * 1.15 + (level - dither) * 0.34, 0.0, 1.0) * 0.58;
  float edge = length(fract(place) - 0.5);
  float dot = (1.0 - smoothstep(size - 0.1, size + 0.06, edge)) * step(0.05, size);
  vec3 ink = vec3(0.039, 0.071, 0.086);
  vec3 bone = vec3(0.953, 0.925, 0.839);
  vec3 slate = vec3(0.29, 0.44, 0.49);
  vec3 marigold = vec3(1.0, 0.56, 0.13);
  vec3 tint = mix(slate, bone, smoothstep(0.12, 0.5, level));
  tint = mix(tint, marigold, clamp(value.g * 1.15, 0.0, 1.0));
  result = vec4(mix(ink, tint, dot), 1.0);
}`

const compile = (gl: WebGL2RenderingContext, fragment: string) => {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, SCREEN], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader")
    gl.attachShader(program, shader)
  }
  gl.bindAttribLocation(program, 0, "corner")
  gl.linkProgram(program)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  return { program, uniform }
}

export const createSmoke = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false })
  if (!gl) return null
  const density = compile(gl, DENSITY)
  const dots = compile(gl, DOTS)
  const corners = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const texture = gl.createTexture()
  const target = gl.createFramebuffer()
  const packed = new Float32Array(MAX_SOURCES * 4)
  let columns = 1
  let lines = 1
  let ratio = 1

  const resize = () => {
    ratio = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
    columns = Math.ceil(canvas.clientWidth / CELL)
    lines = Math.ceil(canvas.clientHeight / CELL)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, columns, lines, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
      [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) gl.texParameteri(gl.TEXTURE_2D, name, value)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
  }

  const draw = (state: SmokeState) => {
    state.sources.forEach((source, index) => packed.set([source.x / CELL, source.y / CELL, source.level, source.blank], index * 4))
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.viewport(0, 0, columns, lines)
    gl.useProgram(density.program)
    gl.uniform2f(density.uniform("size"), columns, lines)
    gl.uniform4fv(density.uniform("sources"), packed)
    gl.uniform1i(density.uniform("total"), state.sources.length)
    gl.uniform1f(density.uniform("map"), state.map)
    gl.uniform1f(density.uniform("reach"), state.reach / CELL)
    gl.uniform1f(density.uniform("time"), state.time)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.useProgram(dots.program)
    gl.uniform2f(dots.uniform("grid"), columns, lines)
    gl.uniform1f(dots.uniform("cell"), CELL * ratio)
    gl.uniform1f(dots.uniform("fade"), state.fade)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  return { resize, draw }
}
