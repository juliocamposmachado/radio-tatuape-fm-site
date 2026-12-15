/// <reference types="vite/client" />

declare global {
  interface YT {
    PlayerState: {
      UNSTARTED: -1;
      ENDED: 0;
      PLAYING: 1;
      PAUSED: 2;
      BUFFERING: 3;
      CUED: 5;
    };
    Player: typeof YT.Player;
  }

  interface YTPlayerEvent {
    target: YT.Player;
    data: number;
  }

  namespace YT {
    interface PlayerEvent {
      target: Player;
      data: number;
    }
    interface PlayerStateChangeEvent {
      target: Player;
      data: number;
    }
    interface LoadVideoOptions {
      videoId: string;
      startSeconds?: number;
      suggestedQuality?: string;
    }
    class Player {
      constructor(element: string | HTMLElement, options?: PlayerOptions);
      loadVideoById(videoId: string | LoadVideoOptions): void;
      cueVideoById(videoId: string | LoadVideoOptions): void;
      playVideo(): void;
      pauseVideo(): void;
      stopVideo(): void;
      mute(): void;
      unMute(): void;
      getPlayerState(): number;
      getDuration(): number;
      getCurrentTime(): number;
      getIframe(): HTMLIFrameElement;
      setVolume(volume: number): void;
      setPlaybackQuality(suggestedQuality: string): void;
      seekTo(seconds: number, allowSeekAhead: boolean): void;
      destroy(): void;
    }
    interface PlayerOptions {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, unknown>;
      events?: {
        onReady?: (event: PlayerEvent) => void;
        onStateChange?: (event: PlayerStateChangeEvent) => void;
        onError?: (event: PlayerEvent) => void;
      };
    }
  }

  interface Window {
    YT: YT;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export {};
