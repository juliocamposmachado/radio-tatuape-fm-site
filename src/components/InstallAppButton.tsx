import { Download, MonitorDown } from 'lucide-react';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';

/**
 * Botões de instalação:
 * - "Instalar o app" (PWA) — aparece quando o navegador oferece a
 *   instalação (Android/Chrome/Edge). No iPhone: Compartilhar →
 *   Adicionar à Tela de Início.
 * - "Instalar o player" (Windows) — baixa o instalador EXE do player
 *   desktop: ícone na área de trabalho, assets pesados locais e
 *   atualização leve ao abrir.
 */
export default function InstallAppButton({ className = '' }: { className?: string }) {
  const { canInstall, promptInstall } = useInstallPrompt();

  return (
    <span className={`inline-flex flex-wrap items-center gap-2 ${className}`}>
      {canInstall && (
        <button
          type="button"
          onClick={promptInstall}
          className="inline-flex items-center gap-2 rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-500"
        >
          <Download className="h-4 w-4" />
          Instalar o app
        </button>
      )}
      <a
        href="/radio-tatuape-fm-site/app-desktop/RadioTatuapeFM-Instalador.exe"
        download
        className="inline-flex items-center gap-2 rounded-full bg-yellow-400 px-4 py-2 text-sm font-bold text-black transition hover:bg-yellow-300"
        title="Player da Rádio Tatuapé FM para Windows: ícone na área de trabalho, abertura rápida e som com qualidade máxima"
      >
        <MonitorDown className="h-4 w-4" />
        Instalar o player
      </a>
    </span>
  );
}
