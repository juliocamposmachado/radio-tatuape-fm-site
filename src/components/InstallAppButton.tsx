import { useState } from 'react';
import { Check, Download, MonitorDown, X } from 'lucide-react';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';

/**
 * Botões de instalação:
 * - "Instalar o app" (PWA) — SEMPRE visível: quando o navegador oferece
 *   a instalação, abre o convite dele; quando não oferece, mostra o
 *   caminho manual (menu do navegador / Compartilhar no iPhone); se o
 *   app já está instalado, mostra "App instalado".
 * - "Instalar o player" (Windows) — baixa o instalador EXE do player
 *   desktop: ícone na área de trabalho, assets pesados locais e
 *   atualização leve ao abrir.
 */
export default function InstallAppButton({ className = '' }: { className?: string }) {
  const { canInstall, installed, promptInstall } = useInstallPrompt();
  const [showHelp, setShowHelp] = useState(false);

  const onInstallClick = () => {
    if (canInstall) {
      void promptInstall();
    } else {
      setShowHelp((v) => !v);
    }
  };

  return (
    <span className={`relative inline-flex flex-wrap items-center gap-2 ${className}`}>
      {installed ? (
        <span className="inline-flex items-center gap-2 rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white">
          <Check className="h-4 w-4" />
          App instalado
        </span>
      ) : (
        <button
          type="button"
          onClick={onInstallClick}
          aria-expanded={showHelp}
          className="inline-flex items-center gap-2 rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-500"
        >
          <Download className="h-4 w-4" />
          Instalar o app
        </button>
      )}
      {/* Player Windows: só aparece no computador (no celular o EXE não roda). */}
      <a
        href="/radio-tatuape-fm-site/app-desktop/RadioTatuapeFM-Instalador.exe"
        download
        className="hidden items-center gap-2 rounded-full bg-yellow-400 px-4 py-2 text-sm font-bold text-black transition hover:bg-yellow-300 lg:inline-flex"
        title="Player da Rádio Tatuapé FM para Windows: ícone na área de trabalho, abertura rápida e som com qualidade máxima"
      >
        <MonitorDown className="h-4 w-4" />
        Instalar o player
      </a>
      {showHelp && !installed && (
        <span className="absolute left-0 top-full z-50 mt-2 block w-72 max-w-[85vw] rounded-2xl border border-white/15 bg-neutral-900 p-4 text-left text-sm leading-relaxed text-neutral-100 shadow-2xl">
          <button
            type="button"
            onClick={() => setShowHelp(false)}
            aria-label="Fechar instruções de instalação"
            className="absolute right-2 top-2 rounded-full p-1 text-neutral-400 transition hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
          <strong className="block pr-6">Instalar a Rádio Tatuapé FM</strong>
          <span className="mt-2 block">
            No <strong>Chrome ou Edge</strong>: toque no menu <strong>⋮</strong> (ou no ícone de
            instalar na barra de endereço) e escolha <strong>“Instalar Rádio Tatuapé FM”</strong>.
          </span>
          <span className="mt-2 block">
            No <strong>iPhone</strong>: toque em <strong>Compartilhar</strong> e depois em{' '}
            <strong>“Adicionar à Tela de Início”</strong>.
          </span>
          <span className="mt-2 block text-neutral-400">
            Depois de instalar, a rádio abre como aplicativo, com ícone próprio.
          </span>
        </span>
      )}
    </span>
  );
}
