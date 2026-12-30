# OSS Browser

OSS Browser 提供类似 windows 资源管理器功能。用户可以很方便的浏览文件，上传下载文件，支持断点续传等。

本工具使用开源框架 Angular 1.x + [Electron](http://electron.atom.io/)制作。

> Electron 框架可以让你使用 JavaScript，HTML 和 CSS 构建跨平台的桌面应用程序。它是基于 node.js 和 Chromium 开源项目。Electron 可以打包出跨平台的程序，运行在 Mac，Windows 和 Linux 上。

## 1. 支持平台

Windows7 above, Linux and Mac,不建议使用 windows XP 平台和 windows Server 平台

## 2. 客户端下载：

最新版本`1.19.0`，下载地址如下，解压即可使用。

> [<h4>Window x32 版下载</h4>](https://oss-attachment.oss-cn-zhangjiakou.aliyuncs.com/ossbrowser/1.19.0/oss-browser-win32-ia32.zip)

> [<h4>Window x64 版下载</h4>](https://oss-attachment.oss-cn-zhangjiakou.aliyuncs.com/ossbrowser/1.19.0/oss-browser-win32-x64.zip)

> [<h4>Mac zip 版下载</h4>](https://oss-attachment.oss-cn-zhangjiakou.aliyuncs.com/ossbrowser/1.19.0/oss-browser-darwin-x64.zip)

> [<h4>Ubuntu x64 版</h4>](https://oss-attachment.oss-cn-zhangjiakou.aliyuncs.com/ossbrowser/1.19.0/oss-browser-linux-x64.zip)

> [<h4>Ubuntu x32 版</h4>](https://oss-attachment.oss-cn-zhangjiakou.aliyuncs.com/ossbrowser/1.19.0/oss-browser-linux-ia32.zip)

其他版本暂不提供，可以自行 build。

> [所有版本下载](all-releases.md)

## 3. 功能介绍:

```
功能Map
  |-- 登录：支持AK登录和授权码登录。
  |-- Bucket管理，新建bucket，删除bucket，bucket权限修改，碎片管理。
       |-- 文件管理：目录（包括bucket）和文件的增删改查， 复制, 文件预览等。
             |-- 文件传输任务管理： 上传下载，断点续传。
  |-- 地址栏功能（支持oss://协议URL，浏览历史前进后退，保存书签）
  |-- 授权功能： 简化RAM Policy授权。
  |-- 生成授权码： STS临时授权。
```

### (1) [AK 登录](docs/aklogin.md)

![AK登录](preview/login.png)

- 子用户登录可以指定预设 OSS 路径，配合子用户授权使用。

#### 切换 AccessKey 与设置别名

本分支增加了右上角账号菜单。使用本分支源码构建的客户端即可体验，以上官方 1.19.0 安装包不含此功能。

![右上角 AccessKey 菜单示例](preview/access-key-switch.png)

1. 点击右上角的账号名。如需稍后切回未保存的账号，先点「记住当前 AccessKey」。
2. 点击「添加 AccessKey」，填写密钥和别名，按需设置 Endpoint 和预设 OSS 路径，再点「保存并切换」。仅在可信设备上保存密钥。
3. 直接点击菜单中的账号即可切换，无需退出。绿色对勾标记当前账号，点击铅笔可编辑存储类型、地址、区域、密钥、令牌、预设路径及别名。存储类型和 ID 不变时，密钥留空会保留原值。修改其他账号不会切换当前登录。
4. 点击垃圾桶并确认，可从本机移除该账号。删除当前账号会返回登录页。此操作不会吊销云端密钥或删除存储数据。

如有上传或下载任务，请先暂停或等待完成。新密钥验证失败时，当前账号、目录和已选文件保持不变。

#### 预设 OSS 路径自动识别区域

在「阿里云 OSS」的「默认（公共云）」模式下，填写凭据和预设路径，例如 `oss://example-bucket/images/`。客户端会通过 HTTPS 调用 `GetBucketLocation` 并选中区域。登录、添加、复制和编辑配置都支持此功能。RAM 用户查询目标桶需要 [oss:GetBucketLocation 权限](https://help.aliyun.com/zh/oss/developer-reference/query-the-regions-of-buckets)。

- 更换 Bucket 时重新识别，仅更改目录时保留原区域。查询成功后，客户端在内存中缓存该桶的区域一小时。
- 打开已有配置时保留原区域。可以手动修改，或点击「重新识别」。若凭据权限不足或网络不可用，请手动选择。
- 自定义 Endpoint、CNAME、私网连接和 S3 配置不会触发公共云查询。

#### 一把 AccessKey 保存多份配置

点击账号右侧的「复制配置」，填写新别名，根据需要修改预设路径，再点「保存并切换」。存储类型和 AccessKey ID 不变时，Secret 留空即可沿用原值。也可以用「添加 AccessKey」手动输入同一把密钥。即使路径相同，也能分别保存和切换。

例如，同一把密钥可分别保存为「生产图片」和「生产日志」，对应 `oss://example-bucket/images/` 和 `oss://example-bucket/logs/`。预设路径只决定打开的位置，实际权限仍由服务端控制。改名、编辑或删除一份配置不会改动其他配置。旧版保存的账号可直接使用。

#### AWS S3、MinIO 和 RustFS

在「AK登录」或「添加 AccessKey」中选择存储类型。每个账号可设置别名。下拉菜单同时显示服务名、别名和密钥 ID 末四位。旧版无存储类型的账号沿用 OSS。

| 存储类型 | 连接设置 |
| --- | --- |
| 阿里云 OSS | 继续使用原有的 OSS 登录和文件管理功能 |
| AWS S3 | 填写 Region、Access Key ID 和 Secret Access Key。使用临时凭据时还要填写 Session Token。客户端根据区域选择 AWS 地址 |
| MinIO、RustFS | 填写 S3 API 地址，例如 `http://127.0.0.1:9000`。请使用 API 端口，管理控制台地址无法用于文件操作。区域默认 `us-east-1`，按服务端配置调整 |
| 其他 S3 兼容存储 | 提供完整的 HTTP 或 HTTPS 服务地址，不附加桶名、路径或查询参数。默认使用路径式访问，配置了桶子域名的服务可取消勾选 |

优先使用 HTTPS。预设路径留空时列出存储桶。如果只能访问特定桶或目录，填写 `s3://my-bucket/photos/` 直接进入该目录。使用同一密钥的不同服务、地址、区域或预设路径可分别保存。

S3 界面支持分页浏览、按名称筛选已加载的条目、选择多个文件上传、单文件下载、确认删除及复制预签名链接。链接可选 15 分钟、1 小时或 24 小时，临时凭据到期后链接也会失效。阿里云的 RAM、ACL 和传输队列仍在 OSS 界面使用。

#### S3 分片上传与续传

- AWS S3、MinIO、RustFS 和其他兼容存储共用上传队列。超过 8 MiB 的文件自动分片，初始分片大小为 8 MiB，大文件自动调整。较小的文件直接上传，失败后可重新上传。
- 上传时点击「暂停」，当前未完成的分片会在继续时重新上传。重新打开应用并登录原账号后，点击「继续」或「全部继续」。客户端先核对服务端分片列表，再补传缺失的部分。
- 进度按账号和连接配置保存在本机，包括源文件路径、文件信息、目标对象、上传 ID 和分片 ETag。任务记录不保存密钥。请保留原文件的位置和内容，完成后任务会从队列移除。
- 「取消上传」会向服务端请求清理未合并的分片。若源文件变化或服务端已清理上传记录，请先检查目标对象，再取消原任务并按需重新上传。
- 续传需要服务端允许列举分片，取消需要中止分片上传的权限。

#### S3 分片下载与续传

- AWS S3、MinIO、RustFS 和其他 S3 兼容服务共用下载队列。超过 8 MiB 的对象按 8 MiB 分片，最多同时下载 3 片。较小的对象一次下载，中断后重新下载。
- 点击「暂停」后可切换账号或关闭应用。回到原连接后，在「下载任务」中点击「继续」或「全部继续」。中途断网也会保留已完成的分片。续传时客户端检查远端 ETag 和对象长度，并在本机校验每个已完成分片的内容。
- 未完成的数据存放在目标目录的隐藏文件 `.s3-*.part` 中。下载完成前请勿移动或修改临时文件和目标文件。完成后才会替换目标文件。点击「取消下载」只清理任务和临时数据，不删除远端对象或原有的目标文件。
- 服务端需支持 HEAD、带 Range 和 If-Match 的 GET 请求，并返回有效的 ETag 和 Content-Range。如果远端对象或本地目标文件已变化，客户端会停止续传。取消旧任务后可以重新下载。

开发验证可运行 `npm run test:ak` 和 `npm run test:s3`。后者在本机回环地址上启动临时模拟服务，无需云账号。

### (2) Bucket 列表

![Bucket列表](preview/bucket-list.png)

### (3) 文件列表 (支持拖拽上传)

![文件列表](preview/file-list.png)

### (4) [授权给子用户 & 子用户登录](docs/aklogin.md)

![授权给子用户](preview/subuser-grant.png)

![子用户登录](preview/login-subak1.png)

### (5) [临时授权 & 授权码登录](docs/authToken.md)

![临时授权](preview/genToken2.png)

![临时授权2](preview/genToken3.png)

![授权码登录](preview/token-login.png)

### (6) 归档 bucket 支持

![新建归档bucket](preview/create-archive-bucket.png)

![restore](preview/need-restore.png)

- 归档 bucket 下所有文件均为 Archive 存储类型, 需要解冻才能访问。

### (7) 支持自定义域名（cname 方式）访问（1.9.0 版本开始支持）

![cname模式](preview/cname.png)

- cname 模式需要用户在 oss 控制台上进行域名和 bucket 的绑定，使用 cname 模式 ossbrowser 上所有 object 的操作都会走自定义域名方式

### (7) 支持请求付费者模式访问（1.9.0 版本开始支持）

![requestPay](preview/requestpay.png)

## 4. 开发环境搭建

> 如果你要在此基础上开发，请按照以下步骤进行。

### (1) 安装 node.js 最新版本

官网: https://nodejs.org/

### (2) 安装 cnpm

官网: https://cnpmjs.org/

cnpm 是 npm（node 包管理工具）的中国镜像，可以提高下载依赖包的效率。

### (3) 如果使用 windows 系统，需要安装下列软件：

- 需要安装 gitbash:

请自行下载安装。

- 需要安装 windows-build-tools:

```
cnpm i -g windows-build-tools
```

- 还需要下载 make.exe，放到 `C:\windows\` 目录下

[make.exe(64 位版本)](https://github.com/aliyun/oss-browser/raw/develop/tools/make-x64.zip)

[make.exe(32 位版本)](https://github.com/aliyun/oss-browser/raw/develop/tools/make-x32.zip)

### (4) 下载代码

```
git clone git@github.com:aliyun/oss-browser.git
```

安装依赖:

```
make i
```

### (5) 运行

```
make run  # 开发模式运行, command+option+i 可用打开调试界面, win或linux按 F12.
```

开发模式下，会自动监听源码,如有修改,会自动 build 前端代码到 dist 目录。

### (6) 打包

```
make build  # build前端代码到dist目录
```

```
make win64  # 打包win64程序， 可选: mac, linux64,linux32,win32,win64,all.
```

## 5. 代码结构

```
oss-browser/
 |-- app/                 # 前端代码, 采用angular1.x + bootstrap3.x
 |-- custom/              # 自定义图标，名称等。请看custom/Readme.md
 |-- node/                # 前端调用的 node 模块
     |-- crc64/           # crc校验模块，用来校验文件完整性
     |-- ossstore/        # 上传下载job类
     |-- i18n/            # 国际化
 |-- vendor/              # 前端 aliyun-sdk 依赖
 |-- node_modules         # node端依赖的模块
 |-- dist                 # 前端临时build出的代码
 |-- build                # electron build 出的应用
 |-- gulpfile.js          # 项目管理文件
 |-- package.json         # 项目描述文件
 |-- main.js              # 程序入口
```

## 6. 自定义 build

请看这里: [自定义 build](custom/)

## 7. 关于贡献

- 如有建议或发现 bug，请直接开 issue 或者提 PR，PR 必须 merge 请求到 dev 分支,我们会统一把 dev 分支合并到 master 并发布，感谢广大开发者参与。

## 8. 注意事项

- OSS Browser 使用过程中，如果遇到问题可打开调试面板进行问题初步排查，可通过单击 OSS Browser 工具左上角图标连续 10 次弹出调试面板,针对每个操作 OSS Browser 埋的都有关键操作信息，同时控制台会实时同步错误信息,如果用户无法理解错误日志信息。请 issue 截图反馈@luozhang002 进行排查
- OSS Browser 工具使用过程中尽量不要开本地代理或者 VPN 相关
- 开发者如果是通过本地编译 github 仓库生产的 oss browser 工具，想要进行主进程和渲染进程相关代码的调试可以参考文档[debug](debug.md)

## 9. 开源 LICENSE

[Apache License 2.0](LICENSE)
