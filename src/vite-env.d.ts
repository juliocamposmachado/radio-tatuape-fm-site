/// <reference types="vite/client" />

interface YT {
  PlayerState: {
    UNSTARTED: -1;
    ENDED: 0;
    PLAYING: 1;
    PAUSED: 2;
    BUFFERING: 3;
    CUED: 5;
  };
  Player: YT.Player;
}

interface YTPlayerEvent {
  target: YT.Player;
  data: number;
}

declare namespace YT {
  interface PlayerEvent {
    target: Player;
    data: number;
  }
  interface PlayerStateChangeEvent {
    target: Player;
    data: number;
  }
  interface Player {
    loadVideoById(videoId: string): void;
    cueVideoById(videoId: string): void;
    playVideo(): void;
    pauseVideo(): void;
    stopVideo(): void;
    mute(): void;
    unMute(): void;
    getPlayerState(): number;
    getDuration(): number;
    getCurrentTime(): number;
    setVolume(volume: number): void;
    seekTo(seconds: number, allowSeekAhead: boolean): void;
  }
  interface PlayerOptions {
    videoId?: string;
    playerVars?: Record<string, unknown>;
    events?: {
      onReady?: (event: PlayerEvent) => void;
      onStateChange?: (event: PlayerStateChangeEvent) => void;
      onError?: (event: PlayerEvent) => void;
    };
  }
}

declare global {
  interface Window {
    YT: YT;
  }
}

export {};
