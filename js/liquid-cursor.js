/**
 * Liquid Cursor Reveal (WebGL2 Fragment Shader Metaball Reveal)
 * Composites artwork or procedural editorial design strictly inside the
 * fluid metaball radius, with alpha = 0 everywhere outside.
 */

function hexToVec3(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}

function generateFbmNoiseTexture(gl) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);

  // Tileable value noise helper
  function hash(x, y, period) {
    const px = ((x % period) + period) % period;
    const py = ((y % period) + period) % period;
    const s = Math.sin(px * 127.1 + py * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function tileNoise(u, v, freq) {
    const x = u * freq;
    const y = v * freq;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);

    const n00 = hash(ix, iy, freq);
    const n10 = hash(ix + 1, iy, freq);
    const n01 = hash(ix, iy + 1, freq);
    const n11 = hash(ix + 1, iy + 1, freq);

    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      let val = 0;
      let amp = 0.5;
      let freq = 4;
      for (let o = 0; o < 4; o++) {
        val += tileNoise(u, v, freq) * amp;
        freq *= 2;
        amp *= 0.5;
      }
      const byte = Math.min(255, Math.max(0, Math.round(val * 255)));
      const idx = (y * size + x) * 4;
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

function createPlaceholderTexture(gl) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(
    gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
    new Uint8Array([17, 36, 27, 255])
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

export async function initLiquidCursor(prefersReducedMotion) {
  const canvas = document.getElementById('reveal-canvas');
  const fallbackEl = document.getElementById('reveal-css-fallback');

  if (prefersReducedMotion || !canvas) {
    return;
  }

  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false
  });

  if (!gl) {
    // Graceful CSS radial-gradient fallback
    document.body.classList.add('reveal-fallback-active');
    window.addEventListener('mousemove', (e) => {
      if (fallbackEl) {
        fallbackEl.style.left = `${e.clientX}px`;
        fallbackEl.style.top = `${e.clientY}px`;
      }
    }, { passive: true });
    return;
  }

  let vertSrc, fragSrc;
  try {
    const [vRes, fRes] = await Promise.all([
      fetch('./shaders/reveal.vert'),
      fetch('./shaders/reveal.frag')
    ]);
    vertSrc = await vRes.text();
    fragSrc = await fRes.text();
  } catch (err) {
    console.warn('[LiquidCursor] Could not load shader files:', err);
    document.body.classList.add('reveal-fallback-active');
    return;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, vertSrc));
  gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, fragSrc));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[LiquidCursor] Shader link failed:', gl.getProgramInfoLog(program));
    return;
  }

  // Fullscreen quad
  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1,  1, -1, -1,  1,
    -1,  1,  1, -1,  1,  1
  ]), gl.STATIC_DRAW);

  const posLoc = gl.getAttribLocation(program, 'a_position');
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const uniforms = {
    u_time: gl.getUniformLocation(program, 'u_time'),
    u_resolution: gl.getUniformLocation(program, 'u_resolution'),
    u_mouse: gl.getUniformLocation(program, 'u_mouse'),
    u_velocity: gl.getUniformLocation(program, 'u_velocity'),
    u_velDir: gl.getUniformLocation(program, 'u_velDir'),
    u_revealTex: gl.getUniformLocation(program, 'u_revealTex'),
    u_revealTexNext: gl.getUniformLocation(program, 'u_revealTexNext'),
    u_noiseTex: gl.getUniformLocation(program, 'u_noiseTex'),
    u_accent: gl.getUniformLocation(program, 'u_accent'),
    u_warm: gl.getUniformLocation(program, 'u_warm'),
    u_hasReveal: gl.getUniformLocation(program, 'u_hasReveal'),
    u_crossfade: gl.getUniformLocation(program, 'u_crossfade'),
    u_clipRect: gl.getUniformLocation(program, 'u_clipRect')
  };

  const noiseTex = generateFbmNoiseTexture(gl);
  let revealTexA = createPlaceholderTexture(gl);
  let revealTexB = createPlaceholderTexture(gl);

  let manifestImages = [];
  let currentImgIdx = 0;
  let hasReveal = 0.0;
  let crossfade = 0.0;
  let isCycling = false;
  let cycleStartTime = 0;

  function loadImageToTexture(filename) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        resolve(tex);
      };
      img.onerror = () => resolve(null);
      img.src = `./assets/reveal/${filename}`;
    });
  }

  // Load /assets/reveal/reveal-1.jpg (and optional manifest images)
  const directReveal = await loadImageToTexture('reveal-1.jpg');
  if (directReveal) {
    revealTexA = directReveal;
    hasReveal = 1.0;
  }

  try {
    const res = await fetch('./assets/reveal/manifest.json');
    const json = await res.json();
    if (Array.isArray(json.images) && json.images.length > 0) {
      manifestImages = json.images;
      if (!directReveal) {
        const loaded = await loadImageToTexture(manifestImages[0]);
        if (loaded) {
          revealTexA = loaded;
          hasReveal = 1.0;
        }
      }
    }
  } catch {
    // Procedural mode remains active if no image found
  }

  // Cycle images on click if 2+ images in manifest
  window.addEventListener('click', async () => {
    if (manifestImages.length < 2 || isCycling) return;
    const nextIdx = (currentImgIdx + 1) % manifestImages.length;
    const nextTex = await loadImageToTexture(manifestImages[nextIdx]);
    if (!nextTex) return;
    revealTexB = nextTex;
    isCycling = true;
    cycleStartTime = performance.now();
    currentImgIdx = nextIdx;
  });

  // Mouse physics state (declared before resize/listeners to avoid TDZ)
  let rawX = window.innerWidth * 0.5;
  let rawY = window.innerHeight * 0.5;
  let prevRawX = rawX;
  let prevRawY = rawY;
  let smoothX = rawX;
  let smoothY = rawY;
  let velDirX = 1.0;
  let velDirY = 0.0;
  let forceRender = true;
  let rectDirty = true;
  let cachedRect = null;
  let wasCleared = false;
  let rafId = 0;
  let lastTime = performance.now();

  const accentVec = hexToVec3('#BF8F93');
  const warmVec = hexToVec3('#E3A17D');
  const heroEl = document.getElementById('hero');

  // Cap at DPR 1 (soft metaball shader looks identical at 1x and uses 4x fewer pixels)
  const dpr = 1;
  function resize() {
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    rectDirty = true;
    scheduleRender();
  }

  function clearOnce() {
    if (!wasCleared) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      wasCleared = true;
    }
  }

  function scheduleRender() {
    if (document.hidden) return;
    forceRender = true;
    if (!rafId) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(render);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', () => {
    rectDirty = true;
    if (heroEl && heroEl.style.visibility === 'hidden') {
      clearOnce();
    } else {
      scheduleRender();
    }
  }, { passive: true });

  window.addEventListener('mousemove', (e) => {
    rawX = e.clientX;
    rawY = e.clientY;
    if (!heroEl || heroEl.style.visibility === 'hidden') {
      clearOnce();
      return;
    }
    scheduleRender();
  }, { passive: true });

  // Cycle images on click if 2+ images in manifest
  window.addEventListener('click', () => {
    if (isCycling) scheduleRender();
  }, { passive: true });

  function render(now) {
    rafId = 0;
    if (document.hidden) return;

    const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.1);
    lastTime = now;

    // 1. Skip layout reads and stop RAF when #hero is hidden
    if (!heroEl || heroEl.style.visibility === 'hidden') {
      clearOnce();
      return;
    }

    if (rectDirty || !cachedRect) {
      cachedRect = heroEl.getBoundingClientRect();
      rectDirty = false;
    }

    const rect = cachedRect;
    const offScreen =
      rect.width <= 0 ||
      rect.height <= 0 ||
      rect.bottom <= 0 ||
      rect.top >= window.innerHeight ||
      rect.right <= 0 ||
      rect.left >= window.innerWidth;

    if (offScreen) {
      clearOnce();
      return;
    }

    const clip = {
      x: rect.left / window.innerWidth,
      y: 1 - (rect.bottom / window.innerHeight),
      z: rect.width / window.innerWidth,
      w: rect.height / window.innerHeight
    };

    // Critically-damped spring smoothing
    const springFactor = 1 - Math.pow(0.001, dt);
    smoothX += (rawX - smoothX) * springFactor;
    smoothY += (rawY - smoothY) * springFactor;

    const dx = rawX - prevRawX;
    const dy = rawY - prevRawY;
    const distMoved = Math.hypot(dx, dy);
    const speedPxPerSec = distMoved / dt;
    const uVelocity = Math.tanh(speedPxPerSec / 1800);

    if (distMoved > 0.25) {
      velDirX = dx / distMoved;
      velDirY = -dy / distMoved; // Invert Y for GL coords
    }
    prevRawX = rawX;
    prevRawY = rawY;

    if (isCycling) {
      const elapsedCycle = now - cycleStartTime;
      crossfade = Math.min(1.0, elapsedCycle / 300);
      hasReveal = 0.5;
      if (crossfade >= 1.0) {
        revealTexA = revealTexB;
        crossfade = 0.0;
        hasReveal = 1.0;
        isCycling = false;
      }
      forceRender = true;
    }

    wasCleared = false;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(program);
    gl.bindVertexArray(vao);

    gl.uniform1f(uniforms.u_time, now * 0.001);
    gl.uniform2f(uniforms.u_resolution, canvas.width, canvas.height);
    // Flip Y for gl_FragCoord
    gl.uniform2f(uniforms.u_mouse, smoothX * dpr, canvas.height - smoothY * dpr);
    gl.uniform1f(uniforms.u_velocity, uVelocity);
    gl.uniform2f(uniforms.u_velDir, velDirX, velDirY);
    gl.uniform3fv(uniforms.u_accent, accentVec);
    gl.uniform3fv(uniforms.u_warm, warmVec);
    gl.uniform1f(uniforms.u_hasReveal, hasReveal);
    gl.uniform1f(uniforms.u_crossfade, crossfade);
    gl.uniform4f(uniforms.u_clipRect, clip.x, clip.y, clip.z, clip.w);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, revealTexA);
    gl.uniform1i(uniforms.u_revealTex, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, revealTexB);
    gl.uniform1i(uniforms.u_revealTexNext, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, noiseTex);
    gl.uniform1i(uniforms.u_noiseTex, 2);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Only keep RAF running while spring is settling or crossfading
    const settleDist = Math.hypot(rawX - smoothX, rawY - smoothY);
    if (settleDist >= 0.5 || isCycling || uVelocity >= 0.005) {
      rafId = requestAnimationFrame(render);
    } else {
      forceRender = false;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && forceRender) {
      scheduleRender();
    }
  });

  scheduleRender();
}
