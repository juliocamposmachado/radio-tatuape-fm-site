import { useEffect } from 'react';
import { usePlayer } from '@/context/PlayerContext';
import { parseSong } from '@/hooks/useRadioStatus';

interface Props {
  currentSong: string;
  cover: string | null;
}

/**
 * Liga o player à tela de bloqueio / notificação de mídia do celular
 * (Media Session API): mostra música, artista, capa e botões play/pause
 * fora da página — essencial quando o site está instalado como app.
 */
export default function MediaSessionBridge({ currentSong, cover }: Props) {
  const { status, play, pause } = usePlayer();

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    const { artist, title } = parseSong(currentSong || '');
    const artwork: MediaImage[] = cover
      ? [{ src: cover, sizes: '300x300', type: 'image/jpeg' }]
      : [{ src: import.meta.env.BASE_URL + 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }];

    navigator.mediaSession.metadata = new MediaMetadata({
      title: title || 'Rádio Tatuapé FM ao vivo',
      artist: artist || 'Rádio Tatuapé FM',
      album: 'Rádio Tatuapé FM — São Paulo',
      artwork,
    });
  }, [currentSong, cover]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.playbackState =
      status === 'playing' ? 'playing' : status === 'paused' ? 'paused' : 'none';
  }, [status]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.setActionHandler('play', () => play());
    navigator.mediaSession.setActionHandler('pause', () => pause());
    navigator.mediaSession.setActionHandler('stop', () => pause());
    return () => {
      navigator.mediaSession.setActionHandler('play', null);
      navigator.mediaSession.setActionHandler('pause', null);
      navigator.mediaSession.setActionHandler('stop', null);
    };
  }, [play, pause]);

  return null;
}
