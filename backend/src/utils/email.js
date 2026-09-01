/**
 * email.js — Servico de envio de e-mails via Resend
 *
 * Unica alteracao em relacao a versao anterior (Nodemailer):
 *   - Substitui o transporter Nodemailer pelo SDK do Resend
 *   - Os templates HTML, as funcoes exportadas e a interface
 *     publica sao identicos — nenhum outro arquivo precisa mudar.
 *
 * Variaveis de ambiente necessarias (.env do backend):
 *   RESEND_API_KEY   — chave da API do Resend (nunca no frontend)
 *   EMAIL_FROM       — ex: CidadeAtiva <noreply@seudominio.com>
 *   FRONTEND_URL     — ex: http://localhost:5173
 *   NODE_ENV         — development | production
 */

const { Resend } = require('resend');
const logger     = require('./logger');

// Instancia unica do cliente Resend
// A chave fica SOMENTE no backend — nunca em variaveis VITE_*
const resend = new Resend(process.env.RESEND_API_KEY);

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const EMAIL_FROM   = process.env.EMAIL_FROM   || 'CidadeAtiva <onboarding@resend.dev>';

// ── Template HTML base ────────────────────────────────────────────────────────

function templateBase(titulo, corpo) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${titulo}</title>
</head>
<body style="margin:0;padding:0;background:#F1F5F9;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table width="560" cellpadding="0" cellspacing="0"
               style="background:#FFFFFF;border-radius:16px;overflow:hidden;
                      box-shadow:0 4px 24px rgba(0,0,0,.08);">

          <!-- Cabecalho -->
          <tr>
            <td style="background:linear-gradient(135deg,#1D4ED8,#1E3A8A);
                        padding:32px;text-align:center;">
              <h1 style="margin:0;color:#FFFFFF;font-size:22px;font-weight:700;">
                CidadeAtiva
              </h1>
              <p style="margin:6px 0 0;color:#BFDBFE;font-size:13px;">
                Monitoramento Colaborativo Urbano
              </p>
            </td>
          </tr>

          <!-- Corpo -->
          <tr>
            <td style="padding:40px 36px;">
              ${corpo}
            </td>
          </tr>

          <!-- Rodape -->
          <tr>
            <td style="background:#F8FAFC;padding:20px 36px;
                        border-top:1px solid #E2E8F0;text-align:center;">
              <p style="margin:0;color:#94A3B8;font-size:12px;">
                Este e-mail foi enviado automaticamente. Nao responda a esta mensagem.
              </p>
              <p style="margin:6px 0 0;color:#94A3B8;font-size:12px;">
                &copy; ${new Date().getFullYear()} CidadeAtiva. Todos os direitos reservados.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ── Funcao interna de envio ───────────────────────────────────────────────────

async function enviar(destinatario, assunto, corpoHtml) {
  // Em desenvolvimento sem chave configurada: apenas loga, nao envia
  console.log('=== ENVIO DE EMAIL ===');
    console.log('Para:', destinatario);
    console.log('Assunto:', assunto);
    console.log('API configurada:', !!process.env.RESEND_API_KEY);
    console.log('Remetente:', EMAIL_FROM);
  if (!process.env.RESEND_API_KEY || process.env.RESEND_API_KEY === 'sua_chave_aqui') {
    logger.warn('Resend: RESEND_API_KEY nao configurada. E-mail simulado.', {
      para:    destinatario,
      assunto,
    });
    console.log(`\n📧  [SIMULADO] Para: ${destinatario} | Assunto: ${assunto}\n`);
    return { ok: true, simulado: true };
  }

  try {
    const { data, error } = await resend.emails.send({
      from:    EMAIL_FROM,
      to:      [destinatario],
      subject: assunto,
      html:    templateBase(assunto, corpoHtml),
    });

    if (error) {
      logger.error('Resend: erro ao enviar e-mail', {
        para:    destinatario,
        assunto,
        erro:    error.message,
      });
      return { ok: false, erro: error.message };
    }

    logger.info('Resend: e-mail enviado', {
      para:    destinatario,
      assunto,
      id:      data?.id,  // ID do Resend para rastreamento (nao e token sensivel)
    });

    return { ok: true, id: data?.id };
  } catch (err) {
    // Detecta erro de validacao do Resend (conta em modo teste sem dominio verificado)
    const msg = err?.message || (err?.error && err.error.message) || '';
    logger.error('Resend: excecao ao enviar e-mail', {
      erro: msg,
      para: destinatario,
    });

    const isTestingRestriction = /You can only send testing emails|verify a domain/i.test(msg) || err?.status === 403;

    // Fallback em desenvolvimento: reencaminha para um e-mail de teste configurado
    const TEST_EMAIL = process.env.RESEND_TEST_EMAIL || process.env.DEV_EMAIL || null;
    if (isTestingRestriction && TEST_EMAIL && process.env.NODE_ENV !== 'production') {
      try {
        logger.warn('Resend: conta em modo teste — reenviando para e-mail de teste configurado', {
          original_para: destinatario,
          teste_para: TEST_EMAIL,
        });

        const fallbackHtml = templateBase(assunto + ' (ENVIO DE TESTE)',
          `<p><strong>Original destinatario:</strong> ${destinatario}</p>` + corpoHtml);

        const { data: d2 } = await resend.emails.send({
          from:    EMAIL_FROM,
          to:      [TEST_EMAIL],
          subject: assunto + ' (TEST)',
          html:    fallbackHtml,
        });

        logger.info('Resend: e-mail de teste enviado', { para: TEST_EMAIL, id: d2?.id });
        return { ok: false, erro: msg, testingSent: true, testingTo: TEST_EMAIL };
      } catch (err2) {
        logger.error('Resend: falha ao enviar e-mail de teste', { erro: err2?.message });
        return { ok: false, erro: msg + ' | fallback_error: ' + (err2?.message || '') };
      }
    }

    return { ok: false, erro: msg };
  }
}

// ── E-mail de verificacao de conta ───────────────────────────────────────────

async function enviarVerificacaoEmail(destinatario, nome, token) {
  const link = `${FRONTEND_URL}/verificar-email?token=${token}`;

  const corpo = `
    <h2 style="margin:0 0 16px;color:#1E293B;font-size:20px;">
      Bem-vindo, ${nome}!
    </h2>
    <p style="color:#475569;font-size:15px;line-height:1.6;margin:0 0 24px;">
      Obrigado por se cadastrar no CidadeAtiva. Para ativar sua conta e comecar
      a reportar ocorrencias urbanas, confirme seu e-mail clicando no botao abaixo.
    </p>
    <div style="text-align:center;margin:32px 0;">
      <a href="${link}"
         style="display:inline-block;background:#1D4ED8;color:#FFFFFF;font-size:15px;
                font-weight:600;padding:14px 36px;border-radius:10px;text-decoration:none;">
        Verificar meu e-mail
      </a>
    </div>
    <p style="color:#94A3B8;font-size:13px;margin:0;">
      Este link expira em <strong>24 horas</strong>.
      Se voce nao criou uma conta, ignore este e-mail.
    </p>`;

  return enviar(destinatario, 'Confirme seu e-mail - CidadeAtiva', corpo);
}

// ── E-mail de recuperacao de senha ───────────────────────────────────────────

async function enviarResetSenha(destinatario, nome, token) {
  const link = `${FRONTEND_URL}/redefinir-senha?token=${token}`;

  const corpo = `
    <h2 style="margin:0 0 16px;color:#1E293B;font-size:20px;">
      Redefinir sua senha
    </h2>
    <p style="color:#475569;font-size:15px;line-height:1.6;margin:0 0 8px;">
      Ola, <strong>${nome}</strong>.
    </p>
    <p style="color:#475569;font-size:15px;line-height:1.6;margin:0 0 24px;">
      Recebemos uma solicitacao para redefinir a senha da sua conta.
      Clique no botao abaixo para criar uma nova senha.
    </p>
    <div style="text-align:center;margin:32px 0;">
      <a href="${link}"
         style="display:inline-block;background:#DC2626;color:#FFFFFF;font-size:15px;
                font-weight:600;padding:14px 36px;border-radius:10px;text-decoration:none;">
        Redefinir minha senha
      </a>
    </div>
    <p style="color:#94A3B8;font-size:13px;margin:0;">
      Este link expira em <strong>1 hora</strong>.
      Se voce nao solicitou a redefinicao, ignore este e-mail —
      sua senha permanece a mesma.
    </p>`;

  return enviar(destinatario, 'Redefinicao de senha - CidadeAtiva', corpo);
}

// ── E-mail de confirmacao de senha alterada ───────────────────────────────────

async function enviarConfirmacaoSenhaAlterada(destinatario, nome) {
  const corpo = `
    <h2 style="margin:0 0 16px;color:#1E293B;font-size:20px;">
      Senha alterada com sucesso
    </h2>
    <p style="color:#475569;font-size:15px;line-height:1.6;margin:0 0 16px;">
      Ola, <strong>${nome}</strong>.
    </p>
    <p style="color:#475569;font-size:15px;line-height:1.6;margin:0 0 24px;">
      Sua senha foi alterada com sucesso em
      <strong>${new Date().toLocaleString('pt-BR')}</strong>.
    </p>
    <div style="background:#FEF2F2;border:1px solid #FECACA;border-radius:10px;
                padding:16px;margin:0 0 24px;">
      <p style="margin:0;color:#991B1B;font-size:14px;">
        <strong>Nao foi voce?</strong> Redefina sua senha imediatamente.
      </p>
    </div>
    <div style="text-align:center;">
      <a href="${FRONTEND_URL}/esqueci-senha"
         style="display:inline-block;background:#DC2626;color:#FFFFFF;font-size:14px;
                font-weight:600;padding:12px 28px;border-radius:8px;text-decoration:none;">
        Nao fui eu — redefinir senha
      </a>
    </div>`;

  return enviar(destinatario, 'Sua senha foi alterada - CidadeAtiva', corpo);
}

module.exports = {
  enviarVerificacaoEmail,
  enviarResetSenha,
  enviarConfirmacaoSenhaAlterada,
};
