import React, { useEffect, useState } from 'react';
import { UserCheck, ShieldCheck } from 'lucide-react';
import { MamutLogo, SenaiBadge } from './MamutLogo';
import type { RoleDefinition, UserProfile } from '../types';

interface SplashScreenProps {
  user: UserProfile | null;
  roleDefinitions: RoleDefinition[];
  isLoadingAuth: boolean;
  isQRMode?: boolean;
  onFinish: () => void;
}

const APP_VERSION = 'v3.0.0';

export const SplashScreen: React.FC<SplashScreenProps> = ({
  user,
  roleDefinitions,
  isLoadingAuth,
  isQRMode = false,
  onFinish,
}) => {
  const [progress, setProgress] = useState(12);
  const [statusLabel, setStatusLabel] = useState('Iniciando módulos SIG-Manut...');
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => {
      setProgress(48);
      setStatusLabel('Sincronizando conexão em tempo real...');
    }, 450);

    const t2 = window.setTimeout(() => {
      setProgress(82);
      setStatusLabel(
        isQRMode ? 'Preparando abertura via QR Code...' : 'Carregando ambiente da unidade...',
      );
    }, 950);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [isQRMode]);

  useEffect(() => {
    if (isLoadingAuth) return;

    const t3 = window.setTimeout(() => {
      setProgress(100);
      setStatusLabel('Tudo pronto!');
    }, 1350);

    const t4 = window.setTimeout(() => {
      setClosing(true);
    }, 1700);

    const t5 = window.setTimeout(() => {
      onFinish();
    }, 2050);

    return () => {
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      window.clearTimeout(t5);
    };
  }, [isLoadingAuth, onFinish]);

  const roleDef = user ? roleDefinitions.find((r) => r.code === user.role) : undefined;

  return (
    <div
      className={`fixed inset-0 z-[100] bg-gradient-to-br from-[#0B0F19] via-[#111827] to-[#26070c] text-white flex flex-col items-center justify-between p-6 sm:p-10 transition-opacity duration-350 ${
        closing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="status"
      aria-live="polite"
    >
      {/* Topo institucional SENAI */}
      <div className="w-full max-w-md flex items-center justify-center pt-2">
        <div className="px-4 py-2 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15">
          <SenaiBadge inverted />
        </div>
      </div>

      {/* Centro: Emblema Mamute + Nome + Linha de Tradução + Barra */}
      <div className="w-full max-w-sm flex flex-col items-center text-center gap-6">
        <div className="relative">
          <div className="absolute -inset-3 rounded-[2rem] bg-[#b01020]/35 blur-2xl animate-pulse" />
          <div className="relative">
            <MamutLogo size="splash" showText showSubtitle version={APP_VERSION} inverted />
          </div>
        </div>

        {/* Usuário logado ou estado */}
        <div className="w-full rounded-2xl bg-white/8 backdrop-blur-sm border border-white/15 px-4 py-3 flex items-center gap-3 text-left">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            {user ? (
              <UserCheck className="w-5 h-5 text-emerald-300" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-red-200" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            {user ? (
              <>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                  Usuário conectado
                </div>
                <div className="text-sm font-extrabold truncate">{user.nome}</div>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span
                    className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full text-white"
                    style={{ backgroundColor: roleDef?.corHex || '#b01020' }}
                  >
                    {roleDef?.displayName || user.role}
                  </span>
                  <span className="text-[11px] font-mono text-slate-300">
                    NIF {user.nif}
                  </span>
                </div>
              </>
            ) : isQRMode ? (
              <>
                <div className="text-[10px] font-bold uppercase tracking-wider text-red-200">
                  Acesso Rápido
                </div>
                <div className="text-sm font-bold">Abertura via QR Code</div>
              </>
            ) : (
              <>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                  Sessão
                </div>
                <div className="text-sm font-bold">
                  {isLoadingAuth ? 'Verificando credenciais...' : 'Pronto para autenticação'}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Barra de carregamento */}
        <div className="w-full space-y-2">
          <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#b01020] via-red-400 to-white transition-all duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-300 font-medium">
            <span>{statusLabel}</span>
            <span className="font-mono font-bold text-white">{progress}%</span>
          </div>
        </div>
      </div>

      {/* Rodapé */}
      <div className="text-[11px] text-slate-400 text-center space-y-0.5">
        <div className="font-semibold text-slate-300">
          SIG-Manut {APP_VERSION} • Força e agilidade na manutenção
        </div>
        <div>PSI v.05 & LGPD • Escola SENAI de Ourinhos (7.94)</div>
      </div>
    </div>
  );
};

export default SplashScreen;
