/* global openDevTools, showdown */
angular.module('web').controller('topCtrl', [
  '$scope',
  '$rootScope',
  '$uibModal',
  '$location',
  '$translate',
  '$timeout',
  'Dialog',
  'Auth',
  'AuthInfo',
  'settingsSvs',
  'autoUpgradeSvs',
  'Toast',
  function(
      $scope,
      $rootScope,
      $modal,
      $location,
      $translate,
      $timeout,
      Dialog,
      Auth,
      AuthInfo,
      settingsSvs,
      autoUpgradeSvs,
      Toast
  ) {
    var fs = require('fs');
    var path = require('path');
    var T = $translate.instant;

    angular.extend($scope, {
      logout: logout,
      switchKey: switchKey,
      addKey: addKey,
      editAlias: editAlias,
      rememberCurrent: rememberCurrent,
      showFavList: showFavList,
      showAbout: showAbout,
      showReleaseNote: showReleaseNote,
      click10: click10
    });

    var ctime = 0;
    var tid;

    function click10() {
      ctime++;

      if (ctime > 10) {
        console.log('---open dev tool---');
        openDevTools();
      }

      $timeout.cancel(tid);
      tid = $timeout(function() {
        ctime = 0;
      }, 600);
    }

    $rootScope.app = {};
    angular.extend($rootScope.app, Global.app);

    refreshKeys();

    function refreshKeys() {
      const current = AuthInfo.get();
      const history = current.id ? AuthInfo.listHistories() : [];

      function summary(key) {
        const id = key.id || '';
        const masked = '••••' + (id.length > 4 ? id.slice(-4) : '');

        return { id, desc: key.desc || '', masked, label: key.desc || masked };
      }

      $scope.authInfo = summary(current);
      if (current.expiration) {
        $scope.authInfo.expiration = current.expiration;
        $scope.authInfo.expirationStr = moment(new Date(current.expiration)).format('YYYY-MM-DD HH:mm:ss');
      }
      $scope.keys = [$scope.authInfo].concat(history.filter(key => key.id !== current.id).map(summary));
      $scope.canRemember = current.id && !current.expiration && !history.some(key => key.id === current.id);
    }

    function rememberCurrent() {
      try {
        AuthInfo.addToHistories(AuthInfo.get());
      } catch (err) {
        Toast.error(T('auth.saveFailed'));
        return;
      }
      refreshKeys();
      Toast.success(T('setup.success'));
    }

    function switchKey(key) {
      if ($scope.switching || key.id === $scope.authInfo.id) { return; }

      const target = AuthInfo.listHistories().find(item => item.id === key.id);

      if (!target) { refreshKeys(); return; }
      $scope.switching = true;
      Auth.switchAccessKey(target).then(function() {
        Toast.success(T('auth.switched'), 1200);
      }, function(err) {
        Toast.error(Auth.switchError(err));
      }).finally(function() {
        $scope.switching = false;
      });
    }

    function addKey() {
      $modal.open({
        templateUrl: 'main/auth/login.html',
        controller: 'loginCtrl',
        backdrop: 'static',
        resolve: { addingKey: () => true }
      });
    }

    function editAlias(key) {
      $modal.open({
        templateUrl: 'main/modals/ak-alias.html',
        controller: ['$scope', function(scope) {
          scope.alias = key.desc;
          scope.masked = key.masked;
        }]
      }).result.then(function(alias) {
        try {
          AuthInfo.setAlias(key.id, alias || '');
        } catch (err) {
          Toast.error(T('auth.saveFailed'));
        }
        refreshKeys();
        if ($rootScope.currentAuthInfo && $rootScope.currentAuthInfo.id === key.id) {
          $rootScope.currentAuthInfo.desc = $scope.authInfo.desc;
        }
      });
    }

    $scope.$watch('upgradeInfo.isLastVersion', function(v) {
      if (v === false) {
        if (settingsSvs.autoUpgrade.get() == 1) { autoUpgradeSvs.start(); } else { $scope.showAbout(); }

        if (!$scope.upgradeInfo.files) {
          $scope.showAbout();
        }
      }
    });
    $scope.$watch('upgradeInfo.upgradeJob.status', function(s) {
      if (s == 'failed' || s == 'finished') {
        $scope.showAbout();
      }
    });

    $rootScope.showSettings = function(fn) {
      $modal.open({
        templateUrl: 'main/modals/settings.html',
        controller: 'settingsCtrl',
        resolve: {
          callback: function() {
            return fn;
          }
        }
      });
    };

    function logout() {
      if ($scope.switching) { return; }
      var title = T('logout');
      var message = T('logout.message');

      Dialog.confirm(
          title,
          message,
          function(b) {
            if (b) {
              Auth.logout().then(function() {
                $location.url('/login');
              });
            }
          },
          1
      );
    }

    function showReleaseNote() {
      var converter = new showdown.Converter();

      var url =
        autoUpgradeSvs.compareVersion(Global.app.version, '1.5.1') <= 0
          ? path.join(__dirname, 'release-notes', Global.app.version + '.md')
          : path.join(
              __dirname,
              'release-notes',
              Global.app.version + '.' + $scope.langSettings.lang + '.md'
          );

      fs.readFile(url, function(err, text) {
        if (err) {
          console.error(err);

          return;
        }

        text += '';
        var html = converter.makeHtml(text);
        var message = T('main.upgration'); // '主要更新'

        Dialog.alert(message, html, function() {}, { size: 'lg' });
      });
    }

    function showFavList() {
      $modal.open({
        templateUrl: 'main/modals/fav-list.html',
        controller: 'favListCtrl',
        size: 'lg'
      });
    }

    function showAbout() {
      $modal.open({
        templateUrl: 'main/modals/about.html',
        controller: 'aboutCtrl',
        size: 'md',
        resolve: {
          pscope: function() {
            return $scope;
          }
        }
      });
    }
  }
]);
