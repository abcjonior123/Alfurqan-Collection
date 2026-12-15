export interface CaptureParticipantRef {
  name: string;
  role: string;
  userId?: string;
}

export type CaptureAgentState = 'idle' | 'recording' | 'finalizing' | 'sent' | 'error';

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to encode audio chunk.'));
    reader.readAsDataURL(blob);
  });
}

function chooseSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c)) return c;
    } catch {
      // Ignore probe error
    }
  }
  return 'audio/webm';
}

export class LiveClassAudioCaptureController {
  private authToken: string;
  private roomCode: string;
  private title?: string;
  private courseTitle?: string;
  private templateId?: string;
  private getParticipants: () => CaptureParticipantRef[];
  private getElapsedMinutes: () => number;
  private onStateChange?: (state: CaptureAgentState, detail?: string) => void;

  private audioCtx: AudioContext | null = null;
  private mixDest: MediaStreamAudioDestinationNode | null = null;
  private connectedKeys = new Set<string>();
  private recorder: MediaRecorder | null = null;
  private mimeType = 'audio/webm';
  private sessionId: string | null = null;
  private reportId: string | null = null;
  private chunkIndex = 0;
  private uploadedChunks = 0;
  private uploadChain: Promise<void> = Promise.resolve();
  private stoppedPromise: Promise<void> | null = null;
  private finalized = false;

  constructor(params: {
    authToken: string;
    roomCode: string;
    title?: string;
    courseTitle?: string;
    templateId?: string;
    getParticipants: () => CaptureParticipantRef[];
    getElapsedMinutes: () => number;
    onStateChange?: (state: CaptureAgentState, detail?: string) => void;
  }) {
    this.authToken = params.authToken;
    this.roomCode = params.roomCode;
    this.title = params.title;
    this.courseTitle = params.courseTitle;
    this.templateId = params.templateId;
    this.getParticipants = params.getParticipants;
    this.getElapsedMinutes = params.getElapsedMinutes;
    this.onStateChange = params.onStateChange;
  }

  get activeSessionId(): string | null {
    return this.sessionId;
  }

  get activeReportId(): string | null {
    return this.reportId;
  }

  get uploadedChunkCount(): number {
    return this.uploadedChunks;
  }

  async start(initialStreams: Array<{ key: string; stream: MediaStream | null | undefined }>): Promise<boolean> {
    if (this.sessionId || this.finalized) return Boolean(this.sessionId);
    if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
      return false;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      const dest = ctx.createMediaStreamDestination();
      this.audioCtx = ctx;
      this.mixDest = dest;
      this.mimeType = chooseSupportedAudioMime();

      // Keep destination active even during brief silent spans by adding an imperceptible gain node
      const keepAliveOsc = ctx.createOscillator();
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0.00001;
      keepAliveOsc.connect(silentGain);
      silentGain.connect(dest);
      keepAliveOsc.start();

      for (const item of initialStreams) {
        this.attachStream(item.key, item.stream);
      }

      const startResp = await fetch('/api/classroom/ai-session/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          roomCode: this.roomCode,
          title: this.title,
          courseTitle: this.courseTitle,
          templateId: this.templateId,
          participants: this.getParticipants(),
          audioMimeType: this.mimeType,
        }),
      });
      const startJson = (await startResp.json()) as {
        ok?: boolean;
        sessionId?: string;
        reportId?: string;
        error?: string;
      };
      if (!startResp.ok || !startJson.ok || !startJson.sessionId) {
        this.disposeAudioContext();
        this.onStateChange?.('error', startJson.error || 'Could not start AI class capture.');
        return false;
      }

      this.sessionId = startJson.sessionId;
      this.reportId = startJson.reportId || null;

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(dest.stream, {
          mimeType: this.mimeType,
          audioBitsPerSecond: 48000,
        });
      } catch {
        recorder = new MediaRecorder(dest.stream);
      }
      this.recorder = recorder;

      this.stoppedPromise = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
      });

      recorder.ondataavailable = (ev) => {
        if (!ev.data || ev.data.size === 0 || !this.sessionId) return;
        const seq = this.chunkIndex++;
        const slice = ev.data;
        const sid = this.sessionId;
        this.uploadChain = this.uploadChain
          .then(async () => {
            const audioBase64 = await blobToBase64(slice);
            if (!audioBase64) return;
            const resp = await fetch(
              `/api/classroom/ai-session/${encodeURIComponent(sid)}/chunk`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${this.authToken}`,
                },
                body: JSON.stringify({
                  chunkIndex: seq,
                  audioBase64,
                  mimeType: this.mimeType,
                }),
                keepalive: true,
              }
            );
            if (resp.ok) {
              this.uploadedChunks += 1;
            }
          })
          .catch(() => {
            // Do not crash subsequent chunk uploads if one slice fails
          });
      };

      recorder.start(20000); // Upload compressed Opus audio every 20 seconds
      this.onStateChange?.('recording');
      return true;
    } catch (err) {
      this.disposeAudioContext();
      this.onStateChange?.(
        'error',
        err instanceof Error ? err.message : 'Unable to start audio capture.'
      );
      return false;
    }
  }

  attachStream(key: string, stream: MediaStream | null | undefined): void {
    if (!this.audioCtx || !this.mixDest || !stream || this.finalized) return;
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return;
    const uniqueKey = `${key}:${audioTracks.map((t) => t.id).join(',')}`;
    if (this.connectedKeys.has(uniqueKey)) return;

    try {
      const audioOnlyStream = new MediaStream(audioTracks);
      const source = this.audioCtx.createMediaStreamSource(audioOnlyStream);
      source.connect(this.mixDest);
      this.connectedKeys.add(uniqueKey);
    } catch {
      // Ignore incompatible browser stream
    }
  }

  async finalize(options?: { templateId?: string; courseTitle?: string }): Promise<boolean> {
    if (this.finalized) return false;
    this.finalized = true;

    const sid = this.sessionId;
    if (!sid) {
      this.disposeAudioContext();
      return false;
    }

    this.onStateChange?.('finalizing');

    try {
      if (this.recorder && this.recorder.state !== 'inactive') {
        try {
          this.recorder.requestData();
        } catch {
          // Ignore
        }
        this.recorder.stop();
        if (this.stoppedPromise) {
          await Promise.race([
            this.stoppedPromise,
            new Promise<void>((resolve) => setTimeout(resolve, 2000)),
          ]);
        }
      }

      await Promise.race([
        this.uploadChain,
        new Promise<void>((resolve) => setTimeout(resolve, 6000)),
      ]);

      const resp = await fetch(
        `/api/classroom/ai-session/${encodeURIComponent(sid)}/finalize`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.authToken}`,
          },
          body: JSON.stringify({
            durationMinutes: this.getElapsedMinutes(),
            participants: this.getParticipants(),
            templateId: options?.templateId || this.templateId,
            courseTitle: options?.courseTitle || this.courseTitle,
          }),
          keepalive: true,
        }
      );

      this.disposeAudioContext();
      if (resp.ok) {
        this.onStateChange?.('sent');
        return true;
      }
      this.onStateChange?.('error', 'Failed to queue post-class AI report.');
      return false;
    } catch {
      this.disposeAudioContext();
      return false;
    }
  }

  cancel(): void {
    if (this.finalized) return;
    this.finalized = true;
    try {
      if (this.recorder && this.recorder.state !== 'inactive') {
        this.recorder.ondataavailable = null;
        this.recorder.stop();
      }
    } catch {
      // Ignore stop error
    }
    this.recorder = null;
    this.sessionId = null;
    this.disposeAudioContext();
    this.onStateChange?.('idle');
  }

  private disposeAudioContext(): void {
    this.connectedKeys.clear();
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;
    this.mixDest = null;
  }
}
