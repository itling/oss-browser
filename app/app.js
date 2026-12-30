angular
    .module('web', [
      'ui.router',
      'ui.bootstrap',
      'ui.codemirror',
      'pascalprecht.translate',
      'ngSanitize',
      'templates',
      'ui.bootstrap.contextMenu'
    ])
    .config([
      '$stateProvider',
      '$urlRouterProvider',
      '$translateProvider',
      function($stateProvider, $urlRouterProvider, $translateProvider) {
        moment.locale('zh-CN');

        $stateProvider
            .state('files', {
              url: '/',
              templateProvider: ['AuthInfo', '$templateCache', function(auth, cache) {
                return cache.get(auth.isS3(auth.get()) ? 'main/s3/files.html' : 'main/files/files.html');
              }],
              controllerProvider: ['AuthInfo', function(auth) {
                return auth.isS3(auth.get()) ? 's3FilesCtrl' : 'filesCtrl';
              }]
            })
            .state('login', {
              url: '/login',
              templateUrl: 'main/auth/login.html',
              controller: 'loginCtrl',
              resolve: { addingKey: () => false }
            });

        $urlRouterProvider.otherwise('/');

        // i18n
        for (var k in Global.i18n) {
          $translateProvider.translations(k, Global.i18n[k].content);
        }

        $translateProvider.preferredLanguage('zh-CN');

        $translateProvider.useSanitizeValueStrategy('escapeParameters');
      }
    ])
    .run([
      '$rootScope',
      '$translate',
      'Toast',
      '$state',
      'AuthInfo',
      function($rootScope, $translate, Toast, $state, AuthInfo) {
        // A fresh profile should reach sign-in without an OSS request.
        $rootScope.$on('$stateChangeStart', function(event, target) {
          if (target.name !== 'files') { return; }
          const session = AuthInfo.get();
          if (!session.id || !session.secret) {
            event.preventDefault();
            $state.go('login');
          }
        });

        $rootScope.openURL = function(url) {
          openExternal(url);
        };

        // //i18n
        var langMap = {};
        var langList = [];

        angular.forEach(Global.i18n, function(v, k) {
          langMap[k] = v;
          langList.push({
            lang: k,
            label: v.label
          });
        });
        var lang = localStorage.getItem('lang') || langList[0].lang;

        $rootScope.langSettings = {
          langList: langList,
          lang: lang,
          changeLanguage: function(key) {
            console.log('changeLanguage:', key);
            key = langMap[key] ? key : langList[0].lang;
            $translate.use(key);
            localStorage.setItem('lang', key);
            $rootScope.langSettings.lang = key;
            Toast.success($translate.instant('setup.success')); // '已经设置成功'
          }
        };
        $translate.use(lang);

        console.log('ready');
      }
    ]);
