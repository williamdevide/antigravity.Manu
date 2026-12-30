import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { RoomEnvironment } from '../types';

/**
 * Gera um PDF A4 com placas de QR Code em grade 2×3 (6 placas por página)
 * pronto para impressão e fixação nos ambientes e Unidades Móveis do SENAI Ourinhos.
 */
export async function exportRoomsQRPdf(
  rooms: RoomEnvironment[],
  baseOrigin: string
): Promise<void> {
  if (rooms.length === 0) return;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const marginX = 12;
  const marginY = 12;
  const gapX = 6;
  const gapY = 6;
  const cols = 2;
  const rows = 3;
  const cardW = (pageW - marginX * 2 - gapX * (cols - 1)) / cols;
  const cardH = (pageH - marginY * 2 - gapY * (rows - 1)) / rows;
  const perPage = cols * rows;

  const origin = baseOrigin.replace(/\/$/, '');

  for (let i = 0; i < rooms.length; i++) {
    if (i > 0 && i % perPage === 0) {
      doc.addPage();
    }

    const room = rooms[i];
    const slot = i % perPage;
    const col = slot % cols;
    const row = Math.floor(slot / cols);
    const x = marginX + col * (cardW + gapX);
    const y = marginY + row * (cardH + gapY);

    // Moldura tracejada de recorte
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.35);
    doc.setLineDashPattern([2, 1.5], 0);
    doc.roundedRect(x, y, cardW, cardH, 3, 3);
    doc.setLineDashPattern([], 0);

    // Cabeçalho institucional vermelho SENAI
    doc.setFillColor(176, 16, 32); // #b01020
    doc.roundedRect(x + 2, y + 2, cardW - 4, 13, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('SIG-Manut • SENAI OURINHOS (7.94)', x + 5, y + 8.8);
    doc.setFontSize(8.5);
    doc.text(room.codigo, x + cardW - 5, y + 8.8, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.text('SISTEMA INTERNO DE GESTÃO - MANUTENÇÃO (FR.7.94-36)', x + 5, y + 12.8);

    // QR Code em alta resolução
    const qrUrl = `${origin}/?localId=${encodeURIComponent(room.codigo)}`;
    const qrDataUrl = await QRCode.toDataURL(qrUrl, {
      width: 420,
      margin: 1,
      errorCorrectionLevel: 'H',
      color: { dark: '#0f172a', light: '#ffffff' },
    });

    const qrSize = 42;
    const qrX = x + (cardW - qrSize) / 2;
    const qrY = y + 18;
    doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

    // Título do ambiente / unidade móvel
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    const titleLines = doc.splitTextToSize(room.nome, cardW - 10).slice(0, 2);
    doc.text(titleLines, x + cardW / 2, qrY + qrSize + 5.5, { align: 'center' });

    // Localização
    const metaY = qrY + qrSize + (titleLines.length > 1 ? 13.5 : 10.5);
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    const sub = `${room.bloco} • ${room.setor}${room.placaOuId ? ` • ${room.placaOuId}` : ''}`;
    doc.text(doc.splitTextToSize(sub, cardW - 10).slice(0, 1), x + cardW / 2, metaY, {
      align: 'center',
    });

    // Localização SAP discreta (quando cadastrada)
    if (room.localizacaoSap) {
      doc.setTextColor(100, 116, 139);
      doc.setFont('courier', 'normal');
      doc.setFontSize(5.5);
      doc.text(doc.splitTextToSize(room.localizacaoSap, cardW - 10).slice(0, 1), x + cardW / 2, y + cardH - 8.2, {
        align: 'center',
      });
    }

    // Instrução de leitura
    doc.setTextColor(176, 16, 32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.text('Aponte a câmera do celular para abrir uma O.S.', x + cardW / 2, y + cardH - 4.5, {
      align: 'center',
    });
  }

  const stamp = new Date().toISOString().split('T')[0];
  doc.save(`qrcodes-sig-manut-senai-ourinhos-${stamp}.pdf`);
}
