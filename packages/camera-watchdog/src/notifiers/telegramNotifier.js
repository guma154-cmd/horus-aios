'use strict';

const https = require('node:https');

class TelegramNotifier {
  constructor(options = {}) {
    this.sent = [];
    this.httpClient = options.httpClient || https;
    this.configure({
      botToken: options.botToken || process.env.TELEGRAM_BOT_TOKEN || '',
      chatId: options.chatId || process.env.TELEGRAM_CHAT_ID || ''
    });
  }

  configure(config = {}) {
    this.botToken = String(config.botToken || '').trim();
    this.chatId = String(config.chatId || '').trim();
  }

  isConfigured(config = null) {
    const effective = this.resolveConfig(config);
    return Boolean(effective.botToken && effective.chatId);
  }

  resolveConfig(config = null) {
    return {
      botToken: String(config?.botToken || this.botToken || '').trim(),
      chatId: String(config?.chatId || this.chatId || '').trim()
    };
  }

  send(message) {
    this.sent.push({ ...message });
    if (this.isConfigured()) {
      this.sendToTelegramApi(message).catch(() => {});
    }
    return { success: this.isConfigured(), queued: this.isConfigured(), error: this.isConfigured() ? null : 'telegram_not_configured' };
  }

  async sendAndWait(message, config = null) {
    this.sent.push({ ...message });
    if (!this.isConfigured(config)) {
      return {
        success: false,
        error: 'telegram_not_configured',
        message: 'Configure bot token e chat ID antes de testar o Telegram.'
      };
    }

    return this.sendToTelegramApi(message, config);
  }

  sendToTelegramApi(message, config = null) {
    const effective = this.resolveConfig(config);
    const payload = JSON.stringify({
      chat_id: effective.chatId,
      text: `${message.title}\n${message.text}`,
      disable_web_page_preview: true
    });

    return new Promise((resolve) => {
      const req = this.httpClient.request(
        {
          hostname: 'api.telegram.org',
          path: `/bot${effective.botToken}/sendMessage`,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload)
          },
          timeout: 5000
        },
        (res) => {
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => {
            body += chunk;
          });
          res.on('end', () => {
            const parsed = safeParseJson(body);
            if ((res.statusCode || 500) >= 400 || parsed?.ok === false) {
              resolve({
                success: false,
                error: parsed?.description || `telegram_http_${res.statusCode || 500}`,
                statusCode: res.statusCode || 500
              });
              return;
            }

            resolve({
              success: true,
              statusCode: res.statusCode || 200,
              result: parsed?.result || null
            });
          });
          res.on('error', (error) => {
            resolve({
              success: false,
              error: error?.message || 'telegram_response_error'
            });
          });
        }
      );

      req.on('timeout', () => {
        req.destroy(new Error('telegram_request_timeout'));
      });
      req.on('error', (error) => {
        resolve({
          success: false,
          error: error?.message || 'telegram_request_failed'
        });
      });
      req.write(payload);
      req.end();
    });
  }
}

function safeParseJson(value) {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

module.exports = { TelegramNotifier };
