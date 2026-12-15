import { useEffect, useRef } from 'react';
import { useRadioStatus } from '@/hooks/useRadioStatus';
import { identifyTrack } from '@/utils/songTitle';
import { fetchAlbumArt } from '@/hooks/useRadioStatus';
import { SUPABASE_ANON_KEY } from '@/data/site';

/**
 * useTrackRegistration — watches the radio "now playing" and registers
 * each new song to the Supabase tracks/artists tables via the register-track
 * edge function. This populates the SEO pages and sitemap automatically.
 */
export function useTrackRegistration() {
  const { metadata } = useRadioStatus();
  const lastSongRef = useRef('');

  useEffect(() => {
    const song = metadata.currentSong;
    if (!song || song === lastSongRef.current) return;
    if (!metadata.online) return;

    lastSongRef.current = song;

    const track = identifyTrack(song);
    if (!track.artist || !track.title) return;

    // Fire and forget — don't block the UI
    (async () => {
      try {
        // Get album art first (cached)
        const coverUrl = await fetchAlbumArt(track.artist, track.title);

        const resp = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/register-track`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(SUPABASE_ANON_KEY ? { apikey: SUPABASE_ANON_KEY } : {}),
            },
            body: JSON.stringify({
              artist: track.artist,
              title: track.title,
              artistRaw: track.artistRaw,
              titleRaw: track.titleRaw,
              version: track.version || undefined,
              coverUrl: coverUrl || undefined,
            }),
          },
        );

        if (resp.ok) {
          console.log('[SEO] Track registered:', track.artist, '-', track.title);
        } else {
          console.error('[SEO] Register failed:', resp.status);
        }
      } catch (err) {
        console.error('[SEO] Register error:', err);
      }
    })();
  }, [metadata.currentSong, metadata.online]);
}
