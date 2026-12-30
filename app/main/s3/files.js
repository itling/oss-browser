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
    $scope.upload = upload;
    $scope.download = download;
    $scope.remove = item => confirm('delete', item.name, () => client.remove($scope.bucket, item.key));
    $scope.copyLink = function(item) {
      electron.clipboard.writeText(client.link($scope.bucket, item.key, $scope.options.expiry));
      Toast.success(T('s3.copied'));
    };

    function error(err) {
      if (!$scope.$$destroyed) {
        $scope.error = T('s3.failed') + ' (' + (err.code || err.message) + ')';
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
          scope.file = file;
        }]
      }).result.then(() => execute(file, fn, true));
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
        $rootScope.s3Busy = false;
      });
    }

    function upload() {
      dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'] }, files => {
        if (!files || !files.length || $scope.$$destroyed) { return; }
        $scope.$evalAsync(function() {
          confirm('upload', files.map(f => path.basename(f)).join(', '), function() {
            return files.reduce((promise, file) => promise.then(function() {
              const name = path.basename(file);
              $scope.progressFile = name;
              $scope.percent = 0;
              return client.upload($scope.bucket, $scope.prefix + name, file, progress);
            }), $q.resolve());
          });
        });
      });
    }

    function download(item) {
      dialog.showSaveDialog({ defaultPath: path.basename(item.name) }, file => {
        if (!file || $scope.$$destroyed) { return; }
        $scope.$evalAsync(function() {
          execute(item.name, () => client.download($scope.bucket, item.key, file, progress));
        });
      });
    }

    $scope.home();
  }
]);
