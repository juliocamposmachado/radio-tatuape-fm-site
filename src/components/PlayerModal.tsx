import { useEffect } from 'react';
import { X } from 'lucide-react';
import RadioPlayer from './RadioPlayer';

interface PlayerModalProps {
  open: boolean;
  onClose: () => void;
}

export default function PlayerModal({ open, onClose }: PlayerModalProps) {
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Player da Rádio Tatuapé FM"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-rock-black/80 backdrop-blur-md"
        onClick={onClose}
      />

      <button
        onClick={onClose}
        aria-label="Fechar player"
        className="fixed right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-rock-black/70 text-white/70 backdrop-blur transition hover:text-rock-red"
      >
        <X className="h-5 w-5" />
      </button>

      {/* Modal */}
      <div className="relative z-10 flex min-h-full items-center justify-center p-4 py-16">
        <div className="w-full max-w-lg animate-fadeUp">
          <RadioPlayer />
        </div>
      </div>
    </div>
  );
}
