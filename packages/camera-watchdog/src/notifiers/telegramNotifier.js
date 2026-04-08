'use strict';

const https = require('node:https');

class TelegramNotifier {
  constructor(options = {}) {
    this.sent = [];
    this.botToken = options.botToken || process.env.TELEGRAM_BOT_TOKEN || '';
    this.chatId = options.chatId || process.env.TELEGRAM_CHAT_ID || '';
  }

  send(message) {
    this.sent.push({ ...message });
    if (this.botToken && this.chatId) {
      this.sendToTelegramApi(message);
    }
    return { success: true };
  }

  sendToTelegramApi(message) {
    const payload = JSON.stringify({
      chat_id: this.chatId,
      text: `${message.title}\n${message.text}`,
      disable_web_page_preview: true
    });

    const req = https.request(
      {
        hostname: 'api.telegram.org',
        path: `/bot${this.botToken}/sendMessage`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload)
        },
        timeout: 3500
      },
      (res) => {
        res.resume();
      }
    );

    req.on('error', () => {});
    req.write(payload);
    req.end();
  }
}

module.exports = { TelegramNotifier };
