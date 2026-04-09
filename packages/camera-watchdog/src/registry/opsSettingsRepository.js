'use strict';

const fs = require('node:fs');
const path = require('node:path');

function defaultSettings() {
  return {
    telegram: {
      botToken: '',
      chatId: '',
      updatedAt: null
    }
  };
}

class OpsSettingsRepository {
  constructor(options = {}) {
    this.filePath = options.filePath || path.resolve(process.cwd(), '.aios/ops-settings.json');
    this.ensureFile();
  }

  ensureFile() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, JSON.stringify(defaultSettings(), null, 2), 'utf8');
    }
  }

  read() {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : defaultSettings();
    } catch {
      return defaultSettings();
    }
  }

  write(settings) {
    const safe = settings && typeof settings === 'object' ? settings : defaultSettings();
    fs.writeFileSync(this.filePath, JSON.stringify(safe, null, 2), 'utf8');
  }

  getTelegram() {
    const settings = this.read();
    const telegram = settings.telegram && typeof settings.telegram === 'object' ? settings.telegram : {};
    return {
      botToken: String(telegram.botToken || ''),
      chatId: String(telegram.chatId || ''),
      updatedAt: telegram.updatedAt || null
    };
  }

  setTelegram(nextTelegram = {}) {
    const current = this.read();
    const telegram = {
      botToken: String(nextTelegram.botToken || ''),
      chatId: String(nextTelegram.chatId || ''),
      updatedAt: nextTelegram.updatedAt || new Date().toISOString()
    };
    const merged = {
      ...current,
      telegram
    };
    this.write(merged);
    return telegram;
  }
}

module.exports = { OpsSettingsRepository };
