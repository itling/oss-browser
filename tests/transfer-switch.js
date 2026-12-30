'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const EventEmitter = require('events');

function load(file, services) {
  let factory;
  vm.runInNewContext(fs.readFileSync(require.resolve('../app/components/services/' + file), 'utf8'), {
    angular: {
      module: () => ({ factory(name, deps) { factory = deps; } }),
      forEach: (items, fn) => items.forEach(fn),
      copy: value => JSON.parse(JSON.stringify(value))
    },
    process, console,
    require: name => services[name]
  });
  return factory.pop()(...factory.map(name => services[name]));
}

function frame() {
  return {
    lists: {}, currentInfo: {}, calcTotalProg() {},
    $on(name, callback) { this[name] = callback; }
  };
}

async function test(kind) {
  const uploading = kind === 'upload';
  const key = kind + 'JobList';
  const filename = (uploading ? 'up' : 'down') + 'prog_';
  const files = new Map();
  const timers = new Set();
  const timeout = fn => { timers.add(fn); return fn; };
  timeout.cancel = fn => timers.delete(fn);
  let id = 'first';
  let resume;
  class Store {
    createUploadJob(data) { return Object.assign(new EventEmitter(), data); }
    createDownloadJob(data) { return this.createUploadJob(data); }
  }
  const services = {
    $timeout: timeout,
    AuthInfo: { get: () => ({ id }), storageKey: item => item.id },
    settingsSvs: {
      maxUploadJobCount: { get: () => 1 },
      maxDownloadJobCount: { get: () => 1 }
    },
    safeApply() {},
    './node/ossstore': Store,
    path, os: { homedir: () => '/test' },
    fs: {
      existsSync: () => true,
      readFileSync: file => files.get(path.basename(file)),
      writeFileSync: (file, data) => files.set(path.basename(file), data),
      statSync: file => ({ isDirectory: () => file === '/dir' }),
      readdir: (file, fn) => { resume = () => fn(null, ['child']); }
    },
    ossSvs2: {
      getOssEndpoint: () => 'endpoint',
      createFolder: () => Promise.resolve(),
      listFiles: () => Promise.resolve({ data: [{ path: 'dir/child' }] }),
      loadObjectSymlinkMeta: () => new Promise(resolve => {
        resume = () => resolve({ targetName: 'real' });
      })
    }
  };
  services.DelayDone = load('delay-done.js', services);
  const manager = load('oss-' + kind + '-manager.js', services);
  assert.strictEqual(manager.isBusy(), false);
  const first = frame();
  manager.init(first);
  const job = { status: 'stopped', from: { bucket: 'old' }, to: { bucket: 'old' } };
  first.lists[key].push(job);
  for (const status of ['waiting', 'running', 'retrying', 'verifying', 'finished', 'failed', 'stopped']) {
    job.status = status;
    assert.strictEqual(manager.isBusy(), !['finished', 'failed', 'stopped'].includes(status), status);
  }
  manager.saveProg();
  // The AK changes before the old controller is destroyed and before the debounce timeout.
  id = 'second';
  first.$destroy();
  const second = frame();
  manager.init(second);
  const previousFile = filename + 'first.json';
  assert.deepStrictEqual(JSON.parse(files.get(previousFile)), [job]);
  assert.strictEqual(second.lists[key].length, 0);

  // Late folder and symlink lookups must not enqueue jobs under a different AK.
  if (uploading) {
    manager.createUploadJobs(['/dir'], { bucket: 'second' });
  } else {
    manager.createDownloadJobs([{ path: 'link', type: 'Symlink' }], '/dir');
  }
  assert.strictEqual(manager.isBusy(), true);
  manager.stopCreatingJobs();
  assert.strictEqual(manager.isBusy(), false);
  id = 'first';
  second.$destroy();
  const restored = frame();
  manager.init(restored);
  resume();
  await Promise.resolve();
  for (const run of timers) { timers.delete(run); run(); }
  assert.strictEqual(restored.lists[key].length, 1);
  assert.strictEqual(restored.lists[key][0].status, 'stopped');
  assert.deepStrictEqual(JSON.parse(files.get(previousFile)), [job]);

  // UI Router may initialize the next controller before tearing down the previous one.
  const previousJob = restored.lists[key][0];
  previousJob.status = 'failed';
  previousJob.emit('statuschange', 'failed');
  id = 'second';
  const next = frame();
  manager.init(next);
  restored.$destroy();
  previousJob.emit('statuschange', 'retrying', 5);
  previousJob.emit('complete');
  assert.strictEqual(next.retryTimes, 0);
  assert.strictEqual(JSON.parse(files.get(previousFile))[0].status, 'failed');
  assert.strictEqual(next.lists[key].length, 0);
  assert.strictEqual(timers.size, 0);

  if (uploading) {
    manager.createUploadJobs(['/dir'], { bucket: 'next' });
    resume();
  } else {
    services.fs.mkdir = (file, fn) => fn(null);
    manager.createDownloadJobs([{ path: 'dir/', isFolder: true, bucket: 'next' }], '/dir');
  }
  await new Promise(resolve => setImmediate(resolve));
  for (const run of timers) { timers.delete(run); run(); }
  assert.strictEqual(next.lists[key].length, 1);
  next.lists[key][0].status = 'finished';
  assert.strictEqual(manager.isBusy(), false);
}

Promise.all([test('upload'), test('download')]).then(() => {
  console.log('Transfer session isolation passed');
}).catch(err => {
  console.error(err);
  process.exitCode = 1;
});
