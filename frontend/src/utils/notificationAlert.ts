// Utilitário de alerta sonoro, vibração e piscar título da aba (estilo WhatsApp)

let blinkTimer: number | null = null;
let originalTitle = '';

export function stopTitleBlink() {
  if (blinkTimer !== null) {
    window.clearInterval(blinkTimer);
    blinkTimer = null;
    if (originalTitle) {
      document.title = originalTitle;
    }
  }
}

export function startTitleBlink(alertLabel = '🔔 Nova Notificação • SIG-Manut') {
  if (typeof window === 'undefined') return;
  if (!originalTitle) originalTitle = document.title;
  if (blinkTimer !== null) return;

  let showAlert = true;
  blinkTimer = window.setInterval(() => {
    document.title = showAlert ? alertLabel : originalTitle;
    showAlert = !showAlert;
  }, 700);

  const onFocus = () => {
    stopTitleBlink();
    window.removeEventListener('focus', onFocus);
  };
  window.addEventListener('focus', onFocus);
}

/**
 * Toca um som duplo limpo estilo mensageiro usando Web Audio API (sem arquivos MP3 externos).
 */
export function playNotificationChime() {
  if (typeof window === 'undefined') return;

  // Vibração tátil reforçada no celular
  try {
    if ('vibrate' in navigator) {
      navigator.vibrate([300, 120, 300, 120, 450]);
    }
  } catch {
    // ignora
  }

  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.22, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    // Dupla nota harmônica estilo alerta instantâneo (B5 -> E6)
    playTone(987.77, 0, 0.14);
    playTone(1318.51, 0.15, 0.24);
  } catch {
    // Navegador pode bloquear áudio antes da primeira interação do usuário
  }
}

export function triggerIncomingAlert(title?: string) {
  playNotificationChime();
  if (typeof document !== 'undefined') {
    startTitleBlink(title ? `🔔 ${title}` : '🔔 Nova Notificação • SIG-Manut');
  }
}
