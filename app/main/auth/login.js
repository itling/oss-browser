angular.module('web').controller('loginCtrl', [
  '$scope',
  '$rootScope',
  '$translate',
  'Auth',
  'AuthInfo',
  '$timeout',
  '$location',
  'Const',
  'Dialog',
  'Toast',
  'addingKey',
  function(
      $scope,
      _$rootScope,
      $translate,
      Auth,
      AuthInfo,
      $timeout,
      $location,
      Const,
      Dialog,
      Toast,
      addingKey
  ) {
    var DEF_EP_TPL = 'http://{region}.aliyuncs.com';

    var KEY_REMEMBER = Const.KEY_REMEMBER;
    var SHOW_HIS = Const.SHOW_HIS;
    var SHOW_REQUEST_PAY = Const.SHOW_REQUEST_PAY;
    var SHOW_SECURE = Const.SHOW_SECURE;
    const KEEP_ME_LOGGED_IN = Const.KEEP_ME_LOGGED_IN;
    var KEY_AUTHTOKEN = 'key-authtoken';
    var regions = angular.copy(Const.regions);

    var T = $translate.instant;

    angular.extend($scope, {
      addingKey: addingKey,
      gtab: addingKey ? 1 : parseInt(localStorage.getItem('gtag') || 1),
      flags: {
        remember: 'NO',
        showHis: 'NO',
        requestpaystatus: 'NO',
        secure: 'YES',
        keepLoggedIn: 'YES'
      },
      item: {
        provider: 'oss',
        eptpl: DEF_EP_TPL,
        eptplType: 'default',
        osspath_isdir: false
      },

      providerName: AuthInfo.providerName,
      isS3: AuthInfo.isS3,
      changeProvider: function(provider) {
        // Never carry an existing secret over to a different service.
        $scope.item = provider === 'oss'
          ? { provider, eptpl: DEF_EP_TPL, eptplType: 'default' }
          : { provider, region: 'us-east-1', pathStyle: provider !== 'aws' };
      },
      hideTopNav: 1,
      reg_osspath: /^oss:\/\//,
      regions: regions,
      onSubmit: onSubmit,
      showCleanHistories: showCleanHistories,
      useHis: useHis,
      showRemoveHis: showRemoveHis,

      open: open,

      onSubmit2: onSubmit2,
      authTokenChange: authTokenChange,

      eptplChange: eptplChange
    });

    $scope.$watch('gtab', function(v) {
      if (!addingKey) { localStorage.setItem('gtag', v); }
    });

    function eptplChange(t) {
      if (t == 'default') {
        $scope.item.eptpl = DEF_EP_TPL;
        $scope.item.cname = false;
      } else if (t == 'customize') {
        $scope.item.cname = false;
        $scope.item.eptpl = '';
      } else if (t == 'cname') {
        $scope.item.cname = true;
        $scope.item.eptplcname = '';
      } else if (t === "privateLink") {
        $scope.item.privateLink = "";
        $scope.item.eptpl = "";
        $scope.item.cname = false;
      }
    }

    function open(a) {
      openExternal(a);
    }

    var tid;

    function authTokenChange() {
      $timeout.cancel(tid);
      tid = $timeout(function() {
        var authToken = $scope.item.authToken || '';

        localStorage.setItem(KEY_AUTHTOKEN, authToken);

        if (!authToken) {
          $scope.authTokenInfo = null;

          return;
        }

        try {
          var str = Buffer.from(authToken, 'base64').toString();
          var info = JSON.parse(str);

          if (
            info.id &&
            info.secret &&
            info.stoken &&
            info.privilege &&
            info.expiration &&
            info.osspath
          ) {
            // 过期
            try {
              var d = new Date(info.expiration).getTime();

              info.isExpired = d <= new Date().getTime();
            } catch (e) {
              //
            }

            $scope.authTokenInfo = info;

            $scope.authTokenInfo.expirationStr = moment(
                new Date(info.expiration)
            ).format('YYYY-MM-DD HH:mm:ss');
          } else if (info.id && info.secret && !info.id.startsWith('STS.')) {
            // 子用户ak
            $scope.authTokenInfo = info;
          } else if (
            new Date(info.expiration).getTime() < new Date().getTime()
          ) {
            $scope.authTokenInfo = null;
          }
        } catch (e) {
          $scope.authTokenInfo = null;
        }
      }, 600);
    }

    init();

    function init() {
      if (addingKey) {
        // A blank form must not load or modify the existing login preferences.
        $scope.$on('modal.closing', function(event) {
          if ($scope.flags.submitting) { event.preventDefault(); }
        });
        return;
      }

      $scope.flags.remember = localStorage.getItem(KEY_REMEMBER) || 'NO';
      $scope.flags.showHis = localStorage.getItem(SHOW_HIS) || 'NO';
      $scope.flags.keepLoggedIn =
        localStorage.getItem(KEEP_ME_LOGGED_IN) || 'YES';
      // requestPay状态
      $scope.flags.requestpaystatus =
        localStorage.getItem(SHOW_REQUEST_PAY) || 'NO';

      // 是否使用https
      $scope.flags.secure = localStorage.getItem(SHOW_SECURE) || 'YES';

      const rememberInfo = AuthInfo.getRemember();

      if (rememberInfo.id) { useHis(rememberInfo); }

      // 临时token
      $scope.item.authToken = localStorage.getItem(KEY_AUTHTOKEN) || '';
      authTokenChange();

      listHistories();

      $scope.$watch('flags.remember', function(v) {
        if (v == 'NO') {
          AuthInfo.unremember();
          localStorage.setItem(KEY_REMEMBER, 'NO');
        }
      });

      $scope.$watch('flags.showHis', function(v) {
        localStorage.setItem(SHOW_HIS, v);
      });

      $scope.$watch('flags.requestpaystatus', function(v) {
        localStorage.setItem(SHOW_REQUEST_PAY, v);
      });

      $scope.$watch('flags.secure', function(v) {
        localStorage.setItem(SHOW_SECURE, v);
      });

      $scope.$watch('flags.keepLoggedIn', function(v) {
        localStorage.setItem(KEEP_ME_LOGGED_IN, v);
      });
    }

    function useHis(h) {
      $scope.item = angular.copy(h);
      $scope.item.provider = h.provider || 'oss';
      if (AuthInfo.isS3(h)) { return; }
      $scope.item.eptplType = Auth.endpointType(h);
      $scope.flags.secure = h.secure || (/^http:/.test(h.eptpl) ? 'NO' : 'YES');
      $scope.flags.requestpaystatus = h.requestpaystatus || 'NO';
    }

    function showRemoveHis(h) {
      var title = T('auth.removeAK.title'); // 删除AK
      var message = T('auth.removeAK.message', { id: h.id }); // 'ID：'+h.id+', 确定删除?'

      Dialog.confirm(
          title,
          message,
          function(b) {
            if (b) {
              AuthInfo.removeFromHistories(AuthInfo.identity(h));
              listHistories();
            }
          },
          1
      );
    }

    function listHistories() {
      $scope.his = AuthInfo.listHistories();
    }

    function showCleanHistories() {
      var title = T('auth.clearAKHistories.title'); // 清空AK历史
      var message = T('auth.clearAKHistories.message'); // 确定?
      var successMessage = T('auth.clearAKHistories.successMessage'); // 已清空AK历史

      Dialog.confirm(
          title,
          message,
          function(b) {
            if (b) {
              AuthInfo.cleanHistories();
              listHistories();
              Toast.success(successMessage);
            }
          },
          1
      );
    }

    function onSubmit(form1) {
      if (!form1.$valid || $scope.flags.submitting) { return; }

      const data = angular.copy($scope.item);
      const remember = $scope.flags.remember === 'YES';

      if (AuthInfo.isS3(data)) {
        data.endpoint = (data.endpoint || '').trim().replace(/\/+$/, '');
        data.s3path = (data.s3path || '').trim();
        if (data.s3path && !data.s3path.endsWith('/')) { data.s3path += '/'; }
      } else {
        data.osspath = data.osspath || '';
        if (data.osspath && !data.osspath.endsWith('/')) { data.osspath += '/'; }
        data.requestpaystatus = $scope.flags.requestpaystatus;
        data.secure = $scope.flags.secure;
        if (data.eptplType === 'default') {
          data.eptpl = DEF_EP_TPL.replace(/^http/, data.secure === 'YES' ? 'https' : 'http');
        }
      }
      if (data.secret) { data.secret = data.secret.trim(); }
      delete data.osspath_isdir;
      delete data.authToken;
      delete data.securityToken;

      $scope.flags.submitting = true;
      if (!addingKey) { Toast.info(T('logining'), 1000); }
      const request = addingKey ? Auth.switchAccessKey(data, true) : Auth.login(data, remember);

      request.then(function() {
        $scope.flags.submitting = false;
        if (addingKey) {
          $scope.$close();
          Toast.success(T('auth.switched'), 1200);
        } else {
          Toast.success(T('login.successfully'), 1000);
          $location.url('/');
        }
      }, function(err) {
        $scope.flags.submitting = false;
        const message = AuthInfo.isS3(data) ? err.code || err.message : err.code + ': ' + err.message;
        Toast.error(addingKey ? Auth.switchError(err) : message);
      });

      return false;
    }

    // token login
    function onSubmit2(form2) {
      if (!form2.$valid) { return; }

      if (!$scope.authTokenInfo) {
        return;
      }

      var data = angular.copy($scope.authTokenInfo);

      Toast.info(T('logining'), 1000); // '正在登录...'

      Auth.login(data).then(
          function() {
            Toast.success(T('login.successfully'), 1000); // '登录成功，正在跳转...'
            $location.url('/');
          },
          function(err) {
            Toast.error(err.code + ':' + err.message);
          }
      );

      return false;
    }
  }
]);
