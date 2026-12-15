import { X } from 'lucide-react';
import RadioPlayer from './RadioPlayer';

interface PlayerModalProps {
  open: boolean;
  onClose: () => void;
}

export default function PlayerModal({ open, onClose }: PlayerModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-rock-black/80 backdrop-blur-md"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-lg animate-fadeUp">
        <button
          onClick={onClose}
          aria-label="Fechar player"
          className="absolute -top-12 right-0 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white/70 transition hover:text-rock-red"
        >
          <X className="h-5 w-5" />
        </button>
        <RadioPlayer />
      </div>
    </div>
  );
}
