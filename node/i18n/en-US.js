module.exports = {
  "s3.downloadQueue": "Downloads",
  "s3.downloadPaused": "Download paused. Completed parts have been saved.",
  "s3.cancelDownload": "Cancel download",
  "s3.confirmCancelDownload": "Remove this download and its temporary data? Existing destination files will be kept.",
  "s3.remoteChanged": "The remote object changed. Cancel this task and download again.",
  "s3.destinationChanged": "The destination changed. Cancel the task and choose another file.",
  "s3.downloadExists": "This destination is in use. Choose another filename.",
  "s3.invalidRange": "The server did not return a valid range or ETag. Download stopped.",
  "s3.queue": "Uploads",
  "s3.parts": "Parts",
  "s3.pause": "Pause",
  "s3.paused": "Upload paused. Resume when ready.",
  "s3.resume": "Resume",
  "s3.resumeAll": "Resume all",
  "s3.discard": "Cancel upload",
  "s3.confirmDiscard": "Remove the task and abort its unfinished parts? Existing objects will be kept.",
  "s3.completing": "Completing…",
  "s3.exists": "Resume or cancel the existing upload for this object first.",
  "s3.changed": "The source file changed. Cancel this task and upload again.",
  "s3.expired": "The upload no longer exists. Check the object before cancelling and uploading again.",
  "s3.provider": "Storage provider",
  "s3.oss": "Alibaba Cloud OSS",
  "s3.other": "Other S3 compatible",
  "s3.pathStyle": "Use path-style URLs",
  "s3.http": "HTTP is unencrypted. Use only on a trusted local network.",
  "s3.path": "S3 path",
  "s3.pathHint": "Optional. Set a bucket or prefix if you cannot list all buckets.",
  "s3.busy": "Wait for the file operation to finish before switching or signing out.",
  "s3.done": "Done",
  "s3.copied": "Presigned download link copied",
  "s3.failed": "S3 request failed",
  "s3.expiry": "Link validity",
  "s3.filter": "Filter loaded names",
  "s3.modified": "Modified",
  "s3.created": "Created",
  "s3.copy": "Copy link",
  "s3.empty": "No matching items",
  "s3.more": "Load more",
  "s3.overwrite": "Upload these files? Existing objects with the same names will be overwritten.",
  "s3.confirmDelete": "Delete this object?",
  "app.name": "OSS Browser",
  language: "Language",
  name: "Name",
  type: "Type",
  customize: "Customize",
  "public.cloud": "Public Cloud",
  privateLink: "private link",

  "region.oss-cn-hangzhou": "East China 1(Hangzhou)",
  "region.oss-cn-shanghai": "East China 2(Shanghai)",
  "region.oss-cn-nanjing": "East China 5(Nanjing Local Region)",
  "region.oss-cn-fuzhou": "East China 6(Local area of Fuzhou)",
  "region.oss-cn-qingdao": "North China 1(Qingdao)",
  "region.oss-cn-beijing": "North China 2(Beijing)",
  "region.oss-cn-zhangjiakou": "North China 3(Zhangjiakou)",
  "region.oss-cn-huhehaote": "North China 5(Huhehaote)",
  "region.oss-cn-wulanchabu": "North China 6(Ulanchap)",
  "region.oss-cn-shenzhen": "South China 1(Shenzhen)",
  "region.oss-cn-heyuan": "South China 2(Heyuan)",
  "region.oss-cn-chengdu": "Southwest China 1(Chengdu)",
  "region.oss-cn-hongkong": "China (Hong Kong)",
  "region.oss-cn-guangzhou": "South China 3(Guangzhou)",

  "region.oss-ap-southeast-1": "Asia Pacific Southeast 1(Singapore)",
  "region.oss-ap-southeast-2": "Asia Pacific Southeast 2(Sydney)",
  "region.oss-ap-southeast-3": "Asia Pacific Southeast 3(Kuala Lumpur)",
  "region.oss-ap-southeast-5": "Asia Pacific Southeast 5(Jakarta)",
  "region.oss-ap-northeast-1": "Japan (Tokyo)",
  "region.oss-ap-northeast-2": "South Korea (Seoul)",
  "region.oss-ap-south-1": "Asia Pacific South 1(Mumbai)",
  "region.oss-ap-southeast-6": "Philippines (Manila)",
  "region.oss-ap-southeast-7": "Thailand (Bangkok)",

  "region.oss-us-west-1": "Western US 1(Silicon Valley)",
  "region.oss-us-east-1": "Eastern US 1(Virginia)",
  "region.oss-eu-central-1": "Germany (Frankfurt)",
  "region.oss-me-east-1": "United Arab Emirates (Dubai)",
  "region.oss-eu-west-1": "England (LonDon)",

  optional: "Optional",
  default: "Default",
  "auth.akLogin": "AK Login",
  "auth.tokenLogin": "Token Login",
  "auth.presetOssPath": "Preset OSS Path",
  "auth.presetOssPath.placeholder": "Optional, format: oss://bucket/key/",
  "auth.id.placeholder": "AccessKeyId",
  "auth.secret.placeholder": "AccessKeySecret",
  "auth.stoken.placeholder": "STS Token",
  "auth.eptpl": "Endpoint Template",
  "auth.eptpl.placeholder": "Default: http://{region}.aliyuncs.com",

  "auth.eptpl.popup.msg1":
    "For Public Cloud, you can directly use the default settings",
  "auth.eptpl.popup.msg2":
    "For Private Cloud, Please enter a custom Endpoint, such as:",

  "auth.presetOssPath.popup.msg1":
    'The current AK that has all Bucket rights does not need to set the "Preset OSS Path"',
  "auth.presetOssPath.popup.msg2":
    'The current AK only has the permissions of a Bucket or a certain path under a Bucket, you need to set the "Preset OSS Path"',

  "auth.remember.popup.msg1":
    'Check "Remember" to save the AK. When you login again, click AK History to select the key to log in. You do not need to enter AK manually. Please do not check it on a temporary computer!',

  region: "Region",
  requestPay: "request payer",
  "requestpay.popup.msg":
    "If your authorized bucket opens the request payer mode and you are not the owner of the bucket, you should check the 'Request Payer Mode'. The amount of traffic, requests, etc. that you generate when you visit the bucket will be paid by you. For details, please refer to the help documentation.",
  "auth.chooseRegion": "Select a region",
  "auth.regionWaiting": "Enter credentials to detect the region.",
  "auth.regionLoading": "Detecting region. You can also select it manually.",
  "auth.regionDetected": "Region detected. You can change it manually.",
  "auth.regionManual": "Could not detect the region. Select it manually.",
  "auth.regionRetry": "Detect again",
  "auth.region.placeholder": "Optional",
  "auth.description": "Alias",
  "auth.description.placeholder": "Optional, up to 30 characters",
  "auth.switch": "Switch AccessKey",
  "auth.current": "Current",
  "auth.editKey": "Edit AccessKey",
  "auth.deleteKey": "Delete AccessKey",
  "auth.deleteLocal": "Remove this account from this computer only. The cloud key and stored data will remain unchanged.",
  "auth.deleteCurrent": "This is the current account. Removing it will sign you out.",
  "auth.updated": "Account settings saved",
  "auth.deleted": "Account removed from this computer",
  "auth.copyProfile": "Duplicate profile",
  "auth.copyHint": "Change the alias or preset path. Saving creates a separate profile and keeps the original.",
  "auth.editFailed": "Could not save. Check your credentials and connection settings.",
  "auth.keepSecret": "Leave blank to keep the current secret",
  "auth.add": "Add AccessKey",
  "auth.rememberCurrent": "Remember current AccessKey",
  "auth.saveHint": "This key will be saved on this computer. Only use a trusted device.",
  "auth.saveAndSwitch": "Save and switch",
  "auth.saveFailed": "Could not save AccessKey information on this computer.",
  "auth.switching": "Switching AccessKey…",
  "auth.switched": "AccessKey switched",
  "auth.switchFailed": "Could not switch. Check the key and connection settings.",
  "auth.transfersActive": "Pause uploads and downloads or wait for them to finish before switching.",
  "auth.remember": "Remember",
  "auth.login": "Login",
  "auth.akHistories": "AK Histories",
  "auth.secure": "HTTPS encryption",
  "auth.keepLoggedIn": "Keep me logged in",

  "auth.authToken": "Auth-Token",
  "auth.authToken.tooltip": "View document",
  "auth.authToken.placeholder": "Please enter the authorization token",
  "auth.authToken.error.invalid": "Please enter a valid authorization token",
  "auth.authToken.error.expired": "The authorization token has expired",
  "auth.authToken.info.validUntil": "Valid until {{expiration}}",
  "auth.authToken.info.leftTime": "Left Time",

  "auth.clearHistories": "Clear Histories",

  actions: "Actions",
  use: "Use",
  delete: "Remove",
  ok: "OK",
  cancel: "Cancel",
  close: "Close",

  "auth.removeAK.title": "Remove AK",
  "auth.removeAK.message": "Remove AK：<code>{{id}}</code>, Are you sure?",

  "auth.clearAKHistories.title": "Clear AK Histories",
  "auth.clearAKHistories.message": "Are you sure?",
  "auth.clearAKHistories.successMessage": "All AK Histories has been clear",

  "storageClassesType.standard": "Standard",
  "storageClassesType.ia": "IA",
  "storageClassesType.archive": "Archive",

  "aclType.default": "Inherit From Bucket",
  "aclType.public-read-write": "Public Read and Write",
  "aclType.public-read": "Public Read",
  "aclType.private": "Private",

  files: "Files",
  settings: "Settings",
  about: "About",
  bookmarks: "Bookmarks",
  logout: "Logout",
  "logout.message": "Are you sure you want to logout?",
  "main.upgration": "Release Notes",
  tempCert: "Temp Cert",
  "setup.success": "Set up successfully",
  forbidden:
    "You cannot move the selected objects to the current path or across region",
  "settings.log": "Log Settings",
  "settings.console": "Debug panel",
  "settings.console.msg": "Open debug",
  "settings.file": "Local log",
  "settings.file.msg": "Log in local storage",
  "settings.file.info": "local info file log ",
  "settings.file.info.msg": "put info log file in local ?",
  "settings.connectTimeout": "overtime(ms)",
  "settings.uploadPartSize": "uploadpart size(M)",
  "settings.downloadConcurrecyPartSize": "download concurrency part number",
  "settings.uploadAndDownloadRetryTimes": "retry times",
  "settings.other": "Other Settings",
  "settings.other.list.object.max.number": "Maximum number of objects listed in a single instance",

  // address bar
  backward: "Backward",
  forward: "Forward",
  goUp: "Go up",
  refresh: "Refresh",
  home: "Home",
  saveAsHome: "Set Home Page",
  saveToFav: "Save To Bookmarks",
  "saveAsHome.success": "Set home page success",

  "bookmark.remove.success": "Remove Bookmark success",
  "bookmark.add.error1": "Add Bookmark failed: Exceeds the maximum limit",
  "bookmark.add.success": "Add Bookmark success",

  // bucket
  "bucket.add": "Create Bucket",
  "bucket.multipart": "MultiPart",
  acl: "ACL",
  privilege: "Privilege",
  simplePolicy: "Simple Policy",
  more: "More",
  "bucket.name": "Bucket Name",
  creationTime: "Creation Time",
  "bucket.add.name.invalid": "The Bucket name is invalid!",
  "acl.warn-not-private.public-read":
    "If your bucket ACL is <code>public read</code> anyone can access your bucket without prior authentication. We recommend that you set the Bucket ACL to Private. Exercise caution when setting bucket ACLs.",
  "acl.warn-not-private.public-read-write":
    "If your bucket ACL is <code>public read/write</code> anyone can access your bucket without prior authentication. We recommend that you set the Bucket ACL to Private. Exercise caution when setting bucket ACLs.",

  "multipart.management": "Multipart",
  "multipart.description":
    "Manage events and fragments that are generated during the multipipart (upload) process.",
  "multipart.description.tooltip":
    "That is, the Multipart Upload that has been initialized but not the Complete or Abort's Multipart Upload event",

  "select.all": "Select All",
  "delete.selected": "Delete selected",
  "delete.all": "Delete All",

  initiatedTime: "Initiated Time",

  loading: "Loading...",
  nodata: "No data",

  "delete.multiparts.title": "Delete multiparts",
  "delete.multiparts.message":
    "Are you sure you want to delete {{num}} multiparts？",
  "delete.multiparts.on": "Deleting...",
  "delete.multiparts.success": "Deleted multiparts successfully",

  "bucketACL.update": "Update Bucket ACL",
  "bucketACL.update.success": "Update successfully",

  "bucket.add.success": "Created successfully",

  "bucket.delete.title": "Delete Bucket",
  "bucket.delete.message":
    "Bucket Name:<code>{{name}}</code>, Region:<code>{{region}}</code>, Are you sure you want to delete this bucket?",
  "bucket.delete.success": "Deleted Bucket Successfully",

  "simplePolicy.title": "Simplify policy authorization",
  "simplePolicy.lb1.1": "Resources",
  "simplePolicy.lb1.2": "Privileges",
  "privilege.readonly": "ReadOnly",
  "privilege.readwrite": "ReadWrite",
  "privilege.all": "Master",
  "simplePolicy.lb3.1": "View Policy",
  "simplePolicy.lb3.2": "Collapse",
  "simplePolicy.lb4": "Create policy, named",

  readonly: "Read-Only",
  readwrite: "Read-Write",

  "simplePolicy.lb5": "And authorized to",
  subusers: "Sub User",
  usergroups: "User Group",
  roles: "Role",

  chooseone: "Choose one",

  "simplePolicy.ok": "OK",
  "simplePolicy.noauth.message1": "You are not authorized to get user list",
  "simplePolicy.noauth.message2":
    "You are not authorized to get use group list",
  "simplePolicy.noauth.message3": "You are not authorized to get role list",
  "simplePolicy.success": "Apply policy successfully",

  // settings
  "settings.maxUploadNum": "Upload tasks concurrent number",
  "settings.maxDownloadNum": "Download tasks concurrent number",
  "settings.WhetherShowThumbnail": "Whether to show the image thumbnail",
  "settings.WhetherShowThumbnail.msg":
    "Displaying thumbnails in the list of files will consume a certain amount of traffic",
  "settings.success": "Saved successfully",
  "settings.autoUpgrade": "Auto update",
  "settings.autoUpgrade.msg": "Download update package automatically",

  // bookmark
  "bookmarks.title": "Bookmarks",
  time: "Time",
  "bookmarks.delete.success": "Deleted bookmark successfully",

  "opensource.address": "Open source",
  foundNewVersion: "Found new version",
  clickToDownload: "Click to download",
  currentIsLastest: "This is the lastest version!",

  // files
  upload: "Upload",
  "folder.create": "Directory",
  "folder.create.success": "Directory created successfully",
  "folder.name": "Name",

  download: "Download",
  copy: "Copy",
  move: "Move",
  paste: "Paste",
  rename: "Rename",
  getAddress: "Address",
  genAuthToken: "Authorization Token",

  "rename.to": "Rename To",
  "whetherCover.title": "Whether cover",
  "whetherCover.message1": "Has the folder of the same name, is it covered?",
  "whetherCover.message2": "Has the file of the same name already covered?",
  "rename.success": "Rename successfully",
  "rename.on": "Renaming...",
  "folder.in": "Folder",
  file: "File",
  folder: "Folder",

  "copy.on": "Copying...",
  "move.on": "Moving...",

  "use.cancelled": "Cancelled by user",

  "copy.error1": "Some files can not be copied",
  "move.error1": "Some files can not be moved",
  "copy.success": "Copied successfully",
  "move.success": "Moved successfully",

  stop: "Stop",

  "paste.resources": "Paste to current directory",

  "copy.cancel": "Cancel Copy",
  "move.cancel": "Cancel Move",

  "search.files.placeholder": "Filter by name prefix",
  "search.files.num_msg":
    "The number of currently loaded directories and objects is {{num}}, not the total number of objects in the current bucket.",

  "genAuthToken.title": "Generate Authorization Token",
  "genAuthToken.message1.1": "Authorize to Bucket",
  "genAuthToken.message1.2": "Authorize to Folder",
  "genAuthToken.message2": "Privilege",

  "effective.duration": "Effective duration",
  "unit.second": "s",

  "genAuthToken.message3.1": "You also need to specify a role",
  "genAuthToken.message3.2":
    "This role requires at least {{privilege}} permission to access this {{type}}",

  "genAuthToken.message4": "Authorization Token",
  "genAuthToken.message5":
    "Log in to the OSS browser using the generated authorization code above, You can get {{privilege}} permission to access this {{type}} [{{object}}], Valid until {{expiration}}.",
  "genAuthToken.message6.1": "Generate",
  "genAuthToken.message6.2": "Re-Generate",

  "deleteModal.title": "Delete These Files",
  "deleteModal.message1": "The following directory or file will be deleted",
  "delete.on": "Deleting...",
  "delete.success": "Deleted successfully",
  "deleteModal.message2": "Has been cancelled",
  "deleteModal.message3": "Some directories or files can not be deleted",

  "paste.message1":
    '<span class="text-info">{{action}}</span> <span class="text-info">{{name}}...</span> to this directory (The same file or directory will be covered)？',

  "acl.update.title": "Update ACL",
  "acl.update.success": "ACL Updated successfully",
  "aclType.private.message":
    "Private: All access to object needs to be authenticated",
  "aclType.public-read.message":
    "Public read: need to write for the operation of the object authentication; object can be anonymous read",
  "aclType.public-read-write.message":
    "Public read and write: Everyone can read and write objects",

  "getAddress.title": "Get Address",
  address: "Address",
  "getAddress.message": "Please enter the validity period of the link",
  generate: "Generate",
  "qrcode.download": "Sweep code to download",
  not_use_own_domain: "Not use other domains",
  custom_domain: "Other Domains",

  "restore.checker.message1":
    "Archive need to be restored in order to preview or download.",
  "restore.immediately": "Restore immediately",
  "restore.checker.message2":
    "The archive has been restored, the expiration time",
  "restore.onprogress": "Archive file is recovering, please be patient ...",
  "restore.on": "Sending...",
  "restore.success": "Restore request has been send successfully",
  "restore.days": "Days",
  "restore.message2": "The expiration time",
  "restore.title": "Restore",
  "restore.msg": "Select the files that need to be restored",
  restore: "Restore",

  preview: "Preview",
  "cannot.preview": "Can not preview",
  "cannot.preview.this.file": "Can not preview this file.",
  "tryto.open.as.textfile": "Try to open as a text file",
  "preview.in.web.browser": "Preview in web browser",

  save: "Save",
  size: "Size",
  filesize: "File size",
  "codepreview.notsupport":
    "This file can not be opening directly, please download to the local and then open.",
  "download.file": "Download File",

  lastModifyTime: "Last Modified",
  "loading.more": "Loading more...",

  "download.addtolist.on": "Being added to the download queue",
  "download.addtolist.success": "All added",

  "upload.addtolist.on": "Being added to the upload queue",
  "upload.addtolist.success": "All added",

  "transframe.search.placeholder": "Filter by name or status",
  "ram.search.placeholder": "Search by name or modified time",

  "start.all": "Start All",
  "pause.all": "Stop All",
  "clear.finished": "Clear Finished",
  "clear.all": "Clear All",

  "clear.all.title": "Clear All",
  "clear.all.download.message":
    "Are you sure you want to clear all download tasks?",
  "clear.all.upload.message":
    "Are you sure you want to clear all upload tasks?",

  "pause.on": "Stopping...",
  "pause.success": "Stopped successfully",
  "remove.from.list.title": "Remove",
  "remove.from.list.message": "Are you sure you want to remove this task?",

  "status.running.uploading": "Uploading",
  "status.running.downloading": "Downloading",
  "status.running": "Running",
  "status.stopped": "Stopped",
  "status.failed": "Failed",
  "status.finished": "Finished",
  "status.waiting": "Waiting",
  "status.retrying": "Retrying",
  "status.retrytimes": "Times",
  "status.verifying": "Verifying",

  users: "Sub Users",
  "users.title": "Sub Users",
  "user.id": "UserId",
  displayName: "Dislpay Name",
  comments: "Comments",
  update: "Update",
  username: "User Name",
  details: "Details",
  add: "Add",
  mobilePhone: "Mobile Phone",
  ak: "AccessKey",
  aks: "AccessKeys",
  email: "Email",

  "user.delete.title": "Delete User",
  "user.delete.message": "Are you sure you want to delete this user: {{name}}?",
  "user.delete.on": "Deleting...",
  "user.delete.success": "Delete user successfully",

  status: "Status",
  accessKeySecret: "AccessKeySecret",
  createTime: "Create Time",

  "ak.status.update.title.Active": "Disable AccessKey",
  "ak.status.update.title.Inactive": "Enable AccessKey",
  "ak.status.update.message.Active":
    "Are you sure you want to <code>Disable</code> this AccessKey？",
  "ak.status.update.message.Inactive":
    'Are you sure you want to <code class="text-success">Enable</code> this AccessKey？',
  "ak.delete.title": "Delete AccessKey",
  "ak.delete.message":
    "Are you sure you want to <code>Delete</code> this AccessKey",

  "user.update.message.tip":
    "Please make sure you have got AliyunRAMFullAccess permissions",
  "user.list.message.tip":
    "Here we only provide the necessary user management functions, for further enhancements, please go to the RAM Console to operate:",

  "status.Active": "Active",
  "status.Inactive": "Inactive",
  enable: "Enable",
  disable: "Disable",
  show: "Show",
  "can.not.get.accessKeySecret": "Can not get AccessKeySecret",

  "settings.subtitle.updown": "Transfer Settings",
  "settings.subtitle.sys": "System Settings",
  "settings.subtitle.email": "Email Sending Settings",
  "settings.mailSmtp.addr": "SMTP Address",
  "settings.mailSmtp.ssl": "Use SSL",
  "settings.mailSmtp.from": "Email(From)",

  user: "UserName",
  pass: "Password",
  test: "Test",

  "mail.test.title": "Test mail",
  "mail.test.message":
    'It will send the test message to: <span class="text-primary">{{from}}</span>',
  "mail.test.success": "Sending successfully",
  "mail.send.on": "Sending...",

  "new.user": "[ Create One ]",
  "new.user.name": "New User Name",
  "new.user.random.gen": "Generate",
  "new.user.email.send": "Email (to)",
  "new.user.email.noset": "You need to set up mail sending configuration first",
  "new.user.email.noset.open": "Open Settings Dialog",

  "click.copy": "Copy",

  "http.headers": "Http Headers",
  key: "Key",
  value: "Value",
  userMetaData: "User-defined Metadata",

  "setting.on": "Setting..",
  "setting.success": "Setting successfully",

  "send.to": "Mail to",
  "send.email": "Mail it",
  "send.now": "Send",
  "file.download.address": "file download address",
  "file.download.warning":
    "If you have enabled the Referer whitelist for OSS Buckets and the Referer field cannot be left empty, you will not be able to access this URL directly through a browser.",

  "file.op.set_symlink": "Set Soft Link",
  "file.attr.symlink_src": "Source File (full path)",
  "file.attr.symlink_file": "Soft Link File or Folder",
  "file.message.symlink_help{target}!lines":
    "Soft Link File\nSource File Address: {{target}}\nYou can access the content of the source file through this file link.",
  "file.message.symlink_rule{min,max}!html!lines":
    "Soft link file or folder naming rules:\nIf the file is in the current folder, specify filename. To specify a file in a different folder, use the aaa/bbb/filename format.\n1. The name cannot contain emojis.\n2. The path is separated with forward slashes (/). The name cannot start or end with forward slashes (/). The name cannot contain consecutive forward slashes (/).\n3. The subfolder name cannot contain consecutive periods (.).\n4. The name must be {{min}} to {{max}} characters in length.",
  "file.md.name.error.emoji":
    "The folder name can contain only UTF-8 characters. The name cannot contain emojis.",
  "file.md.name.error.2dots":
    "The subfolder name cannot contain consecutive periods (.)",
  "file.md.name.error.continuous slash":
    "The name cannot contain consecutive forward slashes (/).",
  "file.message.validation_end_slash!html":
    "The name cannot start with a forward slash (/) or consecutive backslashes (\\).",

  "copy.successfully": "It has been copied to the clipboard",
  "click.download": "click to download",

  saving: "Saving",
  "save.successfully": "Saved",
  "content.isnot.modified": "The content is not modified",

  logining: "Logging in ...",
  "login.successfully": "Login successful, jumping ...",
  "login.endpoint.error": "Please make sure Endpoint is correct",

  "upgrade.start": "Upgrade",
  "upgrade.downloading": "Start download...",
  "upgrade.download.field":
    "Automatic update failed, please manually download the installation package.",
  "upgrade.download.success": "Download successfully, install and restart",

  "Insufficient disk space": "Insufficient disk space",

  "grant.email.title": "OSS Browser Authorization",
  "grant.email.body.title":
    "OSS Browser currently supports 2 ways to login, you can choose any one:",

  "goto.create.role": "Go to create a role",
  "restore.days.tips.7": "Validity range 1-7 days",
};
