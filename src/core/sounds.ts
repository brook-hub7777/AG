export type SoundKey = "jump" | "brick" | "score" | "button";

export const ORIGINAL_AUDIO_FILES: Record<SoundKey, string> = {
  jump: "assets/original/audio/jump.ogg",
  brick: "assets/original/audio/brick.ogg",
  score: "assets/original/audio/score.ogg",
  button: "assets/original/audio/button.ogg",
};

/**
 * Authentic audio player using the original APK `.ogg` clips (`jump.ogg`, `brick.ogg`,
 * `score.ogg`, `button.ogg`) via Web Audio API `AudioBuffer` decoding with HTML5 `<audio>` fallback.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private preloaded = false;
  private readonly buffers = new Map<SoundKey, AudioBuffer>();
  private readonly loading = new Map<SoundKey, Promise<AudioBuffer | null>>();

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getAudioUrl(key: SoundKey): string {
    const base = typeof import.meta !== "undefined" && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : "/";
    return `${base}${ORIGINAL_AUDIO_FILES[key]}`;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public async preloadAll(): Promise<void> {
    if (typeof window === "undefined" || this.preloaded) return;
    this.preloaded = true;
    await Promise.all((Object.keys(ORIGINAL_AUDIO_FILES) as SoundKey[]).map((k) => this.loadBuffer(k)));
  }

  private loadBuffer(key: SoundKey): Promise<AudioBuffer | null> {
    const existing = this.buffers.get(key);
    if (existing) return Promise.resolve(existing);
    const inflight = this.loading.get(key);
    if (inflight) return inflight;

    const promise = (async () => {
      try {
        const ctx = this.ensureContext();
        if (!ctx || typeof fetch === "undefined") return null;
        const res = await fetch(this.getAudioUrl(key));
        if (!res.ok) return null;
        const buf = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(buf);
        this.buffers.set(key, decoded);
        return decoded;
      } catch {
        return null;
      }
    })();

    this.loading.set(key, promise);
    return promise;
  }

  private playClip(key: SoundKey): void {
    if (this.muted || typeof window === "undefined") return;
    const ctx = this.ensureContext();
    const cached = this.buffers.get(key);

    if (ctx && cached) {
      const src = ctx.createBufferSource();
      src.buffer = cached;
      src.connect(ctx.destination);
      src.start(0);
      return;
    }

    // Kick off Web Audio buffer decode for subsequent low-latency plays and trigger HTML5 Audio now
    void this.loadBuffer(key);
    try {
      const audio = new Audio(this.getAudioUrl(key));
      audio.volume = 1.0;
      void audio.play().catch(() => {
        // Autoplay may be blocked before first user gesture
      });
    } catch {
      // Ignore in restricted environments
    }
  }

  public playJump(): void {
    this.playClip("jump");
  }

  public playBrick(): void {
    this.playClip("brick");
  }

  public playScore(): void {
    this.playClip("score");
  }

  public playButton(): void {
    this.playClip("button");
  }
}

export const Sounds = new SoundEngine();
