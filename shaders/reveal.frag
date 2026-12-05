#version 300 es
precision highp float;

uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
uniform float u_velocity;
uniform vec2 u_velDir;
uniform sampler2D u_revealTex;
uniform sampler2D u_revealTexNext;
uniform sampler2D u_noiseTex;
uniform vec3 u_accent;
uniform vec3 u_warm;
uniform float u_hasReveal;
uniform float u_crossfade;
uniform vec4 u_clipRect;

in vec2 v_uv;
out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

// Hand-crafted editorial artwork when manifest.json is empty
vec3 procedural_editorial(vec2 uv, float t, vec3 accent, vec3 warm) {
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

  // Rich Diamine Green archival base
  vec3 col = vec3(0.067, 0.141, 0.106);

  // Bold Playfair-style diagonal swashes (parallelogram strips rotated ~30 deg)
  float ang = 0.5236; // 30 degrees
  mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec2 rp = rot * p;
  float stripIdx = floor((rp.x + t * 0.015) * 6.0);
  float stripDist = abs(fract((rp.x + t * 0.015) * 6.0) - 0.5);
  float swash = 1.0 - smoothstep(0.18, 0.24, stripDist);
  vec3 swashCol = mod(stripIdx, 2.0) < 0.5 ? accent : warm;
  col = mix(col, swashCol * 0.65, swash * 0.28);

  // Botanical wireframe: sin(uv.x * 40 + t) * sin(uv.y * 40) grid lines
  float gx = abs(sin(uv.x * 40.0 + t * 0.6));
  float gy = abs(sin(uv.y * 40.0 - t * 0.35));
  float gridLine = smoothstep(0.94, 0.995, 1.0 - min(gx, gy) * 0.5);
  float wireWave = 0.5 + 0.5 * sin(uv.x * 6.0 + uv.y * 4.0 + t);
  vec3 wireCol = mix(accent, warm, wireWave);
  col = mix(col, wireCol, gridLine * 0.45);

  // Large soft typographic "A" SDF
  vec2 ap = p * 1.45;
  float leftStroke  = sdSegment(ap, vec2(-0.26, -0.34), vec2(0.0, 0.36));
  float rightStroke = sdSegment(ap, vec2(0.26, -0.34), vec2(0.0, 0.36));
  float crossBar    = sdSegment(ap, vec2(-0.14, -0.05), vec2(0.14, -0.05));
  float letterD = min(min(leftStroke, rightStroke), crossBar);
  float letterFill = 1.0 - smoothstep(0.022, 0.048, letterD);
  float letterHalo = 1.0 - smoothstep(0.04, 0.16, letterD);

  col += mix(accent, warm, uv.y) * letterHalo * 0.22;
  col = mix(col, mix(warm, vec3(0.957, 0.937, 0.902), 0.35), letterFill * 0.82);

  // Archival grain
  float grain = (hash21(uv * u_resolution + fract(t) * 100.0) - 0.5) * 0.06;
  col += grain;

  return clamp(col, 0.0, 1.0);
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);

  // Aspect-corrected coordinates
  vec2 p = uv;
  p.x *= aspect;

  vec2 m = u_mouse / max(u_resolution, vec2(1.0));
  m.x *= aspect;

  vec2 diff = p - m;

  // Squash along motion direction: widen blob perpendicular to motion
  vec2 dir = length(u_velDir) > 0.001 ? normalize(u_velDir) : vec2(1.0, 0.0);
  vec2 perp = vec2(-dir.y, dir.x);
  float along = dot(diff, dir);
  float across = dot(diff, perp);
  float squash = 1.0 + 0.32 * u_velocity;
  vec2 squashedDiff = dir * (along / squash) + perp * (across * (1.0 + 0.15 * u_velocity));

  float d = length(squashedDiff);

  // Organic wobble from 256x256 tiling fBm noise
  float wobble = texture(u_noiseTex, uv * 4.0 + u_time * 0.05).r * 0.06;
  d += wobble * smoothstep(0.9, 0.0, u_velocity);

  float radius = 0.18 + 0.06 * u_velocity;
  float mask = 1.0 - smoothstep(radius * 0.55, radius, d);

  // Scope reveal strictly to #hero bounding box (u_clipRect)
  float inX = step(u_clipRect.x, uv.x) * (1.0 - step(u_clipRect.x + u_clipRect.z, uv.x));
  float inY = step(u_clipRect.y, uv.y) * (1.0 - step(u_clipRect.y + u_clipRect.w, uv.y));
  mask *= (inX * inY);

  // Early out if completely outside blob or clip rect
  if (mask <= 0.001) {
    fragColor = vec4(0.0, 0.0, 0.0, 0.0);
    return;
  }

  vec3 reveal = vec3(0.0);

  if (u_hasReveal > 0.5) {
    // Gentle zoom-out centered in viewport, with smooth edge fade to avoid clamp streaks
    vec2 zoomedUV = (uv - 0.5) * 1.25 + 0.5;

    float inBounds =
      smoothstep(0.0, 0.05, zoomedUV.x) * (1.0 - smoothstep(0.95, 1.0, zoomedUV.x)) *
      smoothstep(0.0, 0.05, zoomedUV.y) * (1.0 - smoothstep(0.95, 1.0, zoomedUV.y));

    // Chromatic refraction at blob edge
    vec2 radialDir = length(uv - (u_mouse / max(u_resolution, vec2(1.0)))) > 0.0001
      ? normalize(uv - (u_mouse / max(u_resolution, vec2(1.0))))
      : vec2(0.0);
    vec2 offset = radialDir * 0.003 * mask;

    vec3 texA;
    texA.r = texture(u_revealTex, clamp(zoomedUV + offset, 0.002, 0.998)).r;
    texA.g = texture(u_revealTex, clamp(zoomedUV, 0.002, 0.998)).g;
    texA.b = texture(u_revealTex, clamp(zoomedUV - offset, 0.002, 0.998)).b;

    if (u_crossfade > 0.001) {
      vec3 texB;
      texB.r = texture(u_revealTexNext, clamp(zoomedUV + offset, 0.002, 0.998)).r;
      texB.g = texture(u_revealTexNext, clamp(zoomedUV, 0.002, 0.998)).g;
      texB.b = texture(u_revealTexNext, clamp(zoomedUV - offset, 0.002, 0.998)).b;
      reveal = mix(texA, texB, u_crossfade);
    } else {
      reveal = texA;
    }

    vec3 edgeBase = vec3(0.067, 0.141, 0.106);
    reveal = mix(edgeBase, reveal, inBounds);
  } else {
    reveal = procedural_editorial(uv, u_time, u_accent, u_warm);
  }

  // Subtle pigment rim highlight
  float rim = smoothstep(radius * 0.55, radius * 0.85, d) * mask;
  reveal += mix(u_accent, u_warm, 0.5) * rim * 0.18;

  // Premultiplied output guarantees (0,0,0,0) outside mask
  fragColor = vec4(reveal * mask, mask);
}
