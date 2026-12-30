let context: AudioContext | undefined;

/** 短い 2 音を鳴らす。鳴らせなくても、通知と画面で伝わるため無視する。 */
export async function playChime() {
  try {
    context ??= new AudioContext();
    await context.resume();
    for (const [i, frequency] of [659.25, 880].entries()) {
      const start = context.currentTime + i * 0.22;
      const tone = context.createOscillator();
      const volume = context.createGain();
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(0.25, start + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.001, start + 0.9);
      tone.connect(volume).connect(context.destination);
      tone.start(start);
      tone.stop(start + 0.9);
    }
  } catch (error) {
    console.error("cannot play the chime:", error);
  }
}
