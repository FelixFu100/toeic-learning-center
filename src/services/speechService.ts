export interface SpeechOptions {
  accent: 'en-US' | 'en-GB';
  rate: number; // 0.65 - 1.25
  voiceUri?: string;
  fallbackTtsEndpoint?: string;
}

export interface SpeechResult {
  ok: boolean;
  error?: string;
  usedFallback?: boolean;
}

export interface AvailableEnglishVoice {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
}

class InAppSpeechService {
  private voices: SpeechSynthesisVoice[] = [];
  private listeners: Set<() => void> = new Set();
  private activeAudio: HTMLAudioElement | null = null;
  private initialized = false;

  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  public init(): void {
    if (this.initialized || !this.isSupported()) return;
    this.initialized = true;
    this.refreshVoices();

    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        this.refreshVoices();
      });
    } else {
      window.speechSynthesis.onvoiceschanged = () => {
        this.refreshVoices();
      };
    }

    // Safari / iOS / Android Chrome often populate voices asynchronously after first query
    setTimeout(() => this.refreshVoices(), 250);
    setTimeout(() => this.refreshVoices(), 1000);
  }

  public refreshVoices(): SpeechSynthesisVoice[] {
    if (!this.isSupported()) return [];
    const loaded = window.speechSynthesis.getVoices();
    if (loaded.length > 0) {
      this.voices = loaded;
      this.listeners.forEach((cb) => cb());
    }
    return this.voices;
  }

  public onVoicesChanged(callback: () => void): () => void {
    this.init();
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  public getEnglishVoices(accent?: 'en-US' | 'en-GB'): AvailableEnglishVoice[] {
    this.init();
    const list = this.voices.length > 0 ? this.voices : this.refreshVoices();
    const english = list.filter((v) => v.lang.toLowerCase().startsWith('en'));
    const filtered = accent
      ? english.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(accent.toLowerCase()))
      : english;
    const result = filtered.length > 0 ? filtered : english;
    return result.map((v) => ({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
      localService: v.localService,
    }));
  }

  public stop(): void {
    if (this.isSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors on strict browsers
      }
    }
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio = null;
    }
  }

  private resolveVoice(accent: 'en-US' | 'en-GB', voiceUri?: string): SpeechSynthesisVoice | null {
    const list = this.voices.length > 0 ? this.voices : this.refreshVoices();
    if (voiceUri) {
      const exact = list.find((v) => v.voiceURI === voiceUri);
      if (exact) return exact;
    }

    const normalizedAccent = accent.toLowerCase();
    // Prefer high-quality system voices (Samantha, Daniel, Google US/UK English, Enhanced)
    const accentVoices = list.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(normalizedAccent));
    if (accentVoices.length > 0) {
      const preferred =
        accentVoices.find((v) => /google|samantha|daniel|alex|aria|jenny|enhanced|natural/i.test(v.name)) ??
        accentVoices[0];
      return preferred;
    }

    const anyEnglish = list.find((v) => v.lang.toLowerCase().startsWith('en'));
    return anyEnglish ?? null;
  }

  /**
   * Speaks English text directly inside the App using Web Speech API.
   * Never redirects to external dictionary/translation sites.
   */
  public async speak(text: string, options: SpeechOptions): Promise<SpeechResult> {
    const cleaned = text.trim();
    if (!cleaned) return { ok: false, error: '沒有可朗讀的英文內容。' };

    this.init();
    this.stop();

    const safeRate = Math.max(0.65, Math.min(1.25, options.rate || 0.85));

    if (this.isSupported()) {
      const voice = this.resolveVoice(options.accent, options.voiceUri);

      return new Promise<SpeechResult>((resolve) => {
        // Brief timeout after cancel() works around Chrome/iOS WebKit silent-drop bug
        setTimeout(() => {
          try {
            const utterance = new SpeechSynthesisUtterance(cleaned);
            utterance.lang = voice?.lang || options.accent;
            utterance.rate = safeRate;
            utterance.pitch = 1.0;
            utterance.volume = 1.0;
            if (voice) {
              utterance.voice = voice;
            }

            let settled = false;
            const finish = (res: SpeechResult) => {
              if (!settled) {
                settled = true;
                resolve(res);
              }
            };

            utterance.onend = () => finish({ ok: true });
            utterance.onerror = async (event) => {
              if (event.error === 'interrupted' || event.error === 'canceled') {
                finish({ ok: true });
                return;
              }
              if (options.fallbackTtsEndpoint) {
                const fb = await this.playFallbackAudio(cleaned, options);
                finish(fb);
                return;
              }
              finish({
                ok: false,
                error:
                  event.error === 'not-allowed'
                    ? '瀏覽器阻擋了自動發音，請直接點擊發音按鈕（需要使用者點擊手勢）。'
                    : `語音播放失敗 (${event.error})。請確認裝置已安裝英文語音套件，或於設定中切換英文語音。`,
              });
            };

            // Resume paused synth on Chrome desktop
            if (window.speechSynthesis.paused) {
              window.speechSynthesis.resume();
            }
            window.speechSynthesis.speak(utterance);

            // Safety resolve if browser fires neither onend nor onerror promptly on start
            setTimeout(() => {
              if (!settled && !window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
                finish({ ok: true });
              }
            }, 4000);
          } catch (err) {
            resolve({
              ok: false,
              error: `無法啟動裝置語音引擎：${err instanceof Error ? err.message : String(err)}`,
            });
          }
        }, 40);
      });
    }

    if (options.fallbackTtsEndpoint) {
      return this.playFallbackAudio(cleaned, options);
    }

    return {
      ok: false,
      error: '此瀏覽器不支援 Web Speech API，且未設定備援 TTS 音訊端點。請使用 Chrome、Safari 或於設定中配置內嵌/雲端 TTS 備援。',
    };
  }

  private async playFallbackAudio(text: string, options: SpeechOptions): Promise<SpeechResult> {
    if (!options.fallbackTtsEndpoint) {
      return { ok: false, error: '未設定備援 TTS 服務端點。' };
    }
    try {
      const url = new URL(options.fallbackTtsEndpoint);
      url.searchParams.set('text', text);
      url.searchParams.set('lang', options.accent);
      url.searchParams.set('rate', String(options.rate));

      const audio = new Audio(url.toString());
      this.activeAudio = audio;
      await audio.play();
      return { ok: true, usedFallback: true };
    } catch {
      return {
        ok: false,
        error: '備援語音播放失敗，請檢查網路狀態或設定中的 TTS 端點。',
      };
    }
  }
}

export const speechService = new InAppSpeechService();
