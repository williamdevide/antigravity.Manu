import React from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { MamutLogo } from './MamutLogo';

interface PwaInstallPromptProps {
  visible: boolean;
  isIos: boolean;
  hasNativePrompt: boolean;
  onInstall: () => void;
  onDismiss: () => void;
}

export const PwaInstallPrompt: React.FC<PwaInstallPromptProps> = ({
  visible,
  isIos,
  hasNativePrompt,
  onInstall,
  onDismiss,
}) => {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 p-3 sm:p-4 print:hidden"
      role="dialog"
      aria-label="Instalar aplicativo SIG-Manut"
    >
      <div className="max-w-md mx-auto bg-white dark:bg-[#111827] border-2 border-[#b01020] rounded-2xl shadow-2xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <MamutLogo size="md" />
            <div>
              <h3 className="font-black text-sm text-[#0f172a] dark:text-white leading-tight">
                Instalar SIG-Manut no celular
              </h3>
              <p className="text-[11px] text-[#4b5563] dark:text-slate-400 mt-0.5 leading-snug">
                Acesso direto pela tela inicial e alertas sonoros em tempo real mesmo fora do app.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fechar convite de instalação"
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {hasNativePrompt ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onInstall}
              className="flex-1 min-h-[44px] rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Instalar Aplicativo</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="px-4 min-h-[44px] rounded-xl border border-[#d8d9e0] dark:border-slate-700 text-xs font-bold text-[#4b5563] dark:text-slate-300 cursor-pointer"
            >
              Agora não
            </button>
          </div>
        ) : isIos ? (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#d8d9e0] dark:border-slate-700 p-3 text-xs space-y-1.5">
            <div className="font-bold text-[#0f172a] dark:text-white">
              Como instalar no iPhone / iPad:
            </div>
            <div className="flex items-center gap-2 text-[#374151] dark:text-slate-300">
              <Share className="w-4 h-4 text-[#004B8D] dark:text-sky-400 shrink-0" />
              <span>
                1. Toque no botão <strong>Compartilhar</strong> do Safari
              </span>
            </div>
            <div className="flex items-center gap-2 text-[#374151] dark:text-slate-300">
              <PlusSquare className="w-4 h-4 text-[#b01020] dark:text-red-400 shrink-0" />
              <span>
                2. Escolha <strong>Adicionar à Tela de Início</strong>
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default PwaInstallPrompt;
