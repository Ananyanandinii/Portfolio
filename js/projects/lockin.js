/**
 * LockIN Chamber Interactive Micro-Preview
 * - 25:00 Pomodoro timer (Start / Pause / Reset)
 * - Privacy toggle badge ("Cam: Local Only" / "Cam: Paused", visual only)
 * - Synthesized Rain audio (white noise -> lowpass @ 850Hz -> gain 0.08)
 * - 5 playable SVG harp strings (C4 D4 E4 G4 A4)
 */
export function initLockInProject() {
  let audioCtx = null;

  function getAudioContext() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioCtx = new AudioCtx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  // Pomodoro Timer
  let timerSeconds = 25 * 60;
  let timerInterval = null;
  const timerDisplay = document.getElementById('lockin-timer');
  const startBtn = document.getElementById('lockin-start-btn');
  const resetBtn = document.getElementById('lockin-reset-btn');
  const privacyBtn = document.getElementById('lockin-privacy-btn');
  const privacyText = document.getElementById('lockin-privacy-text');

  if (!timerDisplay || !startBtn || !resetBtn || !privacyBtn || !privacyText) return;

  function updateTimerUI() {
    const m = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
    const s = String(timerSeconds % 60).padStart(2, '0');
    timerDisplay.textContent = `${m}:${s}`;
  }

  startBtn.addEventListener('click', () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
      startBtn.textContent = 'Start';
      startBtn.classList.remove('active');
    } else {
      startBtn.textContent = 'Pause';
      startBtn.classList.add('active');
      timerInterval = setInterval(() => {
        if (timerSeconds > 0) {
          timerSeconds--;
          updateTimerUI();
        } else {
          clearInterval(timerInterval);
          timerInterval = null;
          startBtn.textContent = 'Start';
          startBtn.classList.remove('active');
        }
      }, 1000);
    }
  });

  resetBtn.addEventListener('click', () => {
    clearInterval(timerInterval);
    timerInterval = null;
    timerSeconds = 25 * 60;
    startBtn.textContent = 'Start';
    startBtn.classList.remove('active');
    updateTimerUI();
  });

  let privacyCamOn = true;
  privacyBtn.addEventListener('click', () => {
    privacyCamOn = !privacyCamOn;
    privacyBtn.classList.toggle('active', privacyCamOn);
    privacyText.textContent = privacyCamOn ? 'Cam: Local Only' : 'Cam: Paused';
  });

  // Synthesized Rain Audio (white noise -> lowpass @ 850Hz -> gain 0.08)
  const rainBtn = document.getElementById('lockin-rain-btn');
  let rainNode = null;

  if (rainBtn) {
    rainBtn.addEventListener('click', () => {
      const ctx = getAudioContext();
      if (!ctx) return;

      if (rainNode) {
        rainNode.stop();
        rainNode.disconnect();
        rainNode = null;
        rainBtn.textContent = '🌧 Rain: Off';
        rainBtn.classList.remove('active');
        return;
      }

      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      rainNode = ctx.createBufferSource();
      rainNode.buffer = noiseBuffer;
      rainNode.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 850;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.08;

      rainNode.connect(filter);
      filter.connect(rainGain);
      rainGain.connect(ctx.destination);
      rainNode.start();

      rainBtn.textContent = '🌧 Rain: On';
      rainBtn.classList.add('active');
    });
  }

  // 5 Playable SVG Harp Strings (C4, D4, E4, G4, A4)
  document.querySelectorAll('.harp-string').forEach((str) => {
    const pluck = () => {
      const baseY = Number(str.dataset.y);
      const freq = Number(str.dataset.note);
      str.classList.add('plucked');

      let frame = 0;
      const anim = setInterval(() => {
        frame++;
        const amp = Math.exp(-frame * 0.18) * 9 * Math.sin(frame * 1.4);
        str.setAttribute('d', `M 4 ${baseY} Q 130 ${baseY + amp} 256 ${baseY}`);
        if (frame > 22) {
          clearInterval(anim);
          str.setAttribute('d', `M 4 ${baseY} Q 130 ${baseY} 256 ${baseY}`);
          str.classList.remove('plucked');
        }
      }, 20);

      const ctx = getAudioContext();
      if (ctx) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.85);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.85);
      }
    };

    str.addEventListener('mouseenter', pluck);
    str.addEventListener('click', pluck);
  });
}
