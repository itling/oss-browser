angular.module('web').controller('s3FilesCtrl', [
  '$scope', '$rootScope', '$q', '$translate', '$uibModal', 'AuthInfo', 'Toast',
  function($scope, $rootScope, $q, $translate, $modal, AuthInfo, Toast) {
    const S3 = require('./node/s3');
    const electron = require('electron');
    const path = require('path');
    const dialog = electron.remote.dialog;
    const account = AuthInfo.get();
    const client = new S3(account);
    const T = $translate.instant;
    $rootScope.currentAuthInfo = account;
    $scope.showTab = 1;
    $scope.provider = AuthInfo.providerName(account);
    $scope.endpoint = account.endpoint || account.region;
    $scope.items = [];
    $scope.bucket = client.bucket;
    $scope.prefix = client.prefix;
    $scope.options = { expiry: '3600' };
    $scope.home = () => load(client.bucket, client.prefix);
    $scope.refresh = () => load($scope.bucket, $scope.prefix);
    $scope.more = () => load($scope.bucket, $scope.prefix, $scope.next);
    $scope.enter = item => load(item.bucket || $scope.bucket, item.key || '');
    $scope.up = function() {
      const parent = $scope.prefix.slice(0, -1);
      load($scope.prefix ? $scope.bucket : '', parent.slice(0, parent.lastIndexOf('/') + 1));
    };
    const uploads = client.uploads(Global.config_path);
    const downloads = client.downloads(Global.config_path);
    $scope.queues = [downloads, uploads];
    $scope.partCount = job => Math.ceil(job.size / job.partSize);
    $scope.finishedParts = job => Object.keys(job.parts).length;
    $scope.resume = (queue, job) => execute(job.key, () => runJobs(queue, [job]), !queue.isDownload);
    $scope.resumeAll = queue => execute('', () => runJobs(queue, queue.jobs.slice()), !queue.isDownload);
    $scope.discard = (queue, job) => confirm(queue.isDownload ? 's3.cancelDownload' : 's3.discard',
        queue.isDownload ? job.file : 's3://' + job.bucket + '/' + job.key, () => queue.discard(job));
    $scope.upload = upload;
    $scope.download = download;
    $scope.remove = item => confirm('delete', item.name, () => client.remove($scope.bucket, item.key));
    $scope.copyLink = function(item) {
      electron.clipboard.writeText(client.link($scope.bucket, item.key, $scope.options.expiry));
      Toast.success(T('s3.copied'));
    };

    function error(err) {
      if (!$scope.$$destroyed) {
        if (err.code === 'Paused') {
          Toast.info(T(downloads.jobs.includes($scope.activeJob) ? 's3.downloadPaused' : 's3.paused'));
          return;
        }
        const messages = {
          DownloadExists: 's3.downloadExists',
          RemoteChanged: 's3.remoteChanged',
          DestinationChanged: 's3.destinationChanged',
          InvalidRange: 's3.invalidRange',
          MissingETag: 's3.invalidRange',
          UploadExists: 's3.exists',
          SourceChanged: 's3.changed',
          NoSuchUpload: 's3.expired'
        };
        $scope.error = messages[err.code] ? T(messages[err.code]) : T('s3.failed') + ' (' + (err.code || err.message) + ')';
      }
    }

    function load(bucket, prefix, token) {
      if ($scope.loading || $scope.$$destroyed) { return; }
      $scope.loading = true;
      $scope.error = '';
      return $q.when(client.list(bucket, prefix, token)).then(function(page) {
        if ($scope.$$destroyed) { return; }
        $scope.bucket = bucket;
        $scope.prefix = prefix;
        $scope.atHome = bucket === client.bucket && prefix === client.prefix;
        $scope.items = token ? $scope.items.concat(page.items) : page.items;
        if (!token) { $scope.search = ''; }
        $scope.next = page.next;
      }, error).finally(function() { $scope.loading = false; });
    }

    function confirm(action, file, fn) {
      $modal.open({
        templateUrl: 'main/s3/confirm.html',
        controller: ['$scope', function(scope) {
          scope.action = action;
          scope.message = {
            upload: 's3.overwrite',
            delete: 's3.confirmDelete',
            's3.discard': 's3.confirmDiscard',
            's3.cancelDownload': 's3.confirmCancelDownload'
          }[action];
          scope.file = file;
        }]
      }).result.then(() => execute(file, fn, action !== 's3.cancelDownload'));
    }

    let lastUpdate = 0;
    function progress(done, total) {
      const now = Date.now();
      if (now - lastUpdate < 200 && done !== total) { return; }
      lastUpdate = now;
      $scope.$evalAsync(function() {
        $scope.percent = total ? Math.floor(done * 100 / total) : 0;
      });
    }

    function execute(file, fn, reload) {
      if ($scope.$$destroyed || $rootScope.s3Busy) { return; }
      $rootScope.s3Busy = true;
      $scope.progressFile = file;
      $scope.percent = 0;
      $scope.error = '';
      $q.resolve().then(fn).then(function() {
        Toast.success(T('s3.done'));
        if (reload) { return $scope.refresh(); }
      }, error).finally(function() {
        $scope.activeJob = null;
        $rootScope.s3Busy = false;
      });
    }

    function runJobs(queue, jobs) {
      return jobs.reduce((promise, job) => promise.then(function() {
        $scope.activeJob = job;
        $scope.progressFile = job.key;
        $scope.percent = job.size ? Math.floor(job.done * 100 / job.size) : 0;
        lastUpdate = 0;
        return queue.run(job, progress);
      }), $q.resolve());
    }

    function upload() {
      dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'] }, files => {
        if (!files || !files.length || $scope.$$destroyed) { return; }
        $scope.$evalAsync(function() {
          confirm('upload', files.map(f => path.basename(f)).join(', '), function() {
            return runJobs(uploads, uploads.add($scope.bucket, $scope.prefix, files));
          });
        });
      });
    }

    function download(item) {
      dialog.showSaveDialog({ defaultPath: path.basename(item.name) }, file => {
        if (!file || $scope.$$destroyed) { return; }
        $scope.$evalAsync(function() {
          execute(item.name, () => downloads.download($scope.bucket, item.key, file, progress, job => {
            $scope.$evalAsync(function() {
              $scope.activeJob = job;
              $scope.percent = Math.floor(job.done * 100 / job.size);
            });
          }));
        });
      });
    }

    $scope.home();
  }
]);
