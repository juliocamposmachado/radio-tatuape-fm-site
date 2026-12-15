import { Download } from 'lucide-react';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';

/**
 * Botão "Instalar o app" — só aparece quando o navegador oferece a
 * instalação (Android/Chrome/Edge). No iPhone, a instalação é pelo
 * menu Compartilhar → Adicionar à Tela de Início.
 */
export default function InstallAppButton({ className = '' }: { className?: string }) {
  const { canInstall, promptInstall } = useInstallPrompt();
  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={promptInstall}
      className={`inline-flex items-center gap-2 rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-500 ${className}`}
    >
      <Download className="h-4 w-4" />
      Instalar o app
    </button>
  );
}
