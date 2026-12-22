import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { MailService } from './services/mailService.js';

// Carrega variáveis de ambiente da raiz ou do diretório local
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config();

const app = express();
const port = process.env.PORT || 3001;
const mailService = new MailService();

app.use(cors());
app.use(express.json({ limit: '256kb' }));

// Health check sem exposição de dados sensíveis/pessoais (PSI v.05)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'online',
    service: 'SIG-Manut v3.0 Notification Engine',
    timestamp: new Date().toISOString(),
  });
});

// Disparo de aviso para Supervisor e Gestão na abertura via QR Code
app.post('/api/notify/ticket-opened', async (req: Request, res: Response) => {
  try {
    const payload = req.body;

    if (!payload?.ticketId || !payload?.ambiente || !payload?.solicitante || !payload?.descricao) {
      return res.status(400).json({
        error: 'Payload incompleto. ticketId, ambiente, solicitante e descricao são obrigatórios.',
      });
    }

    const resultado = await mailService.sendTicketOpenedNotification(payload);

    return res.status(200).json({
      success: true,
      message: 'Notificação de abertura processada.',
      detalhes: resultado,
    });
  } catch (error: any) {
    console.error('[SIG-Manut Backend] Erro ao notificar abertura:', error?.message || 'erro');
    return res.status(500).json({
      success: false,
      error: error.message || 'Erro interno no servidor de envio.',
    });
  }
});

// Disparo de notificação quando a O.S. é aprovada pelo Supervisor
app.post('/api/notify/ticket-completed', async (req: Request, res: Response) => {
  try {
    const payload = req.body;

    if (!payload?.ticketId || !payload?.avaliacao || !payload?.solicitante) {
      return res.status(400).json({
        error: 'Carga incompleta. ticketId, avaliacao e solicitante são obrigatórios.',
      });
    }

    const resultado = await mailService.sendCompletionNotification(payload);

    return res.status(200).json({
      success: true,
      message: 'Processamento de e-mails concluído.',
      detalhes: resultado,
    });
  } catch (error: any) {
    console.error('[SIG-Manut Backend] Erro ao processar notificação de conclusão:', error?.message || 'erro');
    return res.status(500).json({
      success: false,
      error: error.message || 'Erro interno no servidor de envio.',
    });
  }
});

app.listen(port, () => {
  console.log(`[SIG-Manut Backend] Servidor rodando na porta ${port}`);
});
