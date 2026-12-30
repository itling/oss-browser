'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Store progress separately from credentials. Write then rename so an
// interrupted save leaves the previous checkpoint readable.
module.exports = class TransferQueue {
  constructor(client, directory, profile, kind) {
    this.client = client;
    this.active = null;
    const id = crypto.createHash('sha256').update(profile).digest('hex');
    this.filename = path.join(directory, 's3-' + kind + '-' + id + '.json');
    this.jobs = [];
    if (fs.existsSync(this.filename)) {
      this.jobs = JSON.parse(fs.readFileSync(this.filename, 'utf8'));
      if (!Array.isArray(this.jobs)) throw new Error('InvalidCheckpoint');
    }
  }

  save() {
    const dir = path.dirname(this.filename);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, 0o700);
    const tmp = this.filename + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.jobs), { mode: 0o600 });
    fs.renameSync(tmp, this.filename);
  }

  forget(job) {
    const idx = this.jobs.indexOf(job);
    if (idx === -1) throw new Error('UnknownTransfer');
    this.jobs.splice(idx, 1);
    this.save();
  }
};
