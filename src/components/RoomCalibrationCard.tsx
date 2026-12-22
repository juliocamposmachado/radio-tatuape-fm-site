import { usePlayer } from '@/context/PlayerContext';

/**
 * Cartão discreto da Equalização Ativa (import dinâmico — fora do
 * carregamento inicial). Nunca para nem abaixa a música: é um convite
 * não-modal no canto da tela. "Agora não" silencia por 7 dias neste
 * ambiente.
 */
export default function RoomCalibrationCard() {
  const { roomNotice, roomMeasuring, roomProgress, roomAbOn, calibrateRoom, dismissRoomNotice, toggleRoomAb, deleteRoomProfile, openEmission } =
    usePlayer();

  if (roomMeasuring) {
    return (
      <div className="fixed bottom-24 left-1/2 z-[70] w-[min(92vw,380px)] -translate-x-1/2 rounded-2xl border border-white/15 bg-black/85 p-4 text-white shadow-2xl backdrop-blur">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
          </span>
          Microfone aberto — medindo… {Math.max(0, Math.ceil(8 * (1 - roomProgress)))}s
        </p>
        <p className="mt-1 text-xs text-white/70">
          Deixe a música tocar e o aparelho onde você escuta. Nada é gravado
          nem enviado; quando terminar, o microfone fecha na hora.
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full bg-amber-400 transition-all duration-300"
            style={{ width: `${Math.round(roomProgress * 100)}%` }}
          />
        </div>
        <button
          type="button"
          onClick={openEmission}
          className="mt-3 w-full rounded-xl border border-white/25 px-3 py-2 text-sm font-bold text-white/85"
        >
          Ver emissão × recepção ao vivo
        </button>
      </div>
    );
  }

  if (!roomNotice) return null;

  return (
    <div className="fixed bottom-24 left-1/2 z-[70] w-[min(92vw,380px)] -translate-x-1/2 rounded-2xl border border-white/15 bg-black/85 p-4 text-white shadow-2xl backdrop-blur">
      <p className="text-sm font-semibold">{roomNotice.title}</p>
      <p className="mt-1 text-xs leading-relaxed text-white/70">{roomNotice.body}</p>
      {roomNotice.kind === 'new-environment' ? (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => void calibrateRoom()}
            className="flex-1 rounded-xl bg-amber-400 px-3 py-2 text-sm font-bold text-black"
          >
            Pode medir
          </button>
          <button
            type="button"
            onClick={dismissRoomNotice}
            className="flex-1 rounded-xl border border-white/25 px-3 py-2 text-sm text-white"
          >
            Agora não
          </button>
        </div>
      ) : roomNotice.kind === 'calibrated' || roomNotice.kind === 'applied' ? (
        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={toggleRoomAb}
            className="w-full rounded-xl bg-amber-400 px-3 py-2 text-sm font-bold text-black"
          >
            {roomAbOn ? 'Ouvir sem calibração' : 'Ouvir com calibração'}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void calibrateRoom()}
              className="flex-1 rounded-xl border border-white/25 px-3 py-2 text-sm text-white"
            >
              Recalibrar
            </button>
            <button
              type="button"
              onClick={dismissRoomNotice}
              className="flex-1 rounded-xl border border-white/25 px-3 py-2 text-sm text-white"
            >
              Manter assim
            </button>
            <button
              type="button"
              onClick={deleteRoomProfile}
              className="flex-1 rounded-xl border border-red-400/50 px-3 py-2 text-sm text-red-300"
            >
              Apagar perfil
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={dismissRoomNotice}
          className="mt-3 w-full rounded-xl border border-white/25 px-3 py-2 text-sm text-white"
        >
          Entendi
        </button>
      )}
    </div>
  );
}
