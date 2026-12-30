# Quick start

Ossbrowser is a graphical management tool developed by Alibaba Cloud. It provides features similar to those of Windows Explorer. Using ossbrowser, you can view, upload, download, and manage items with ease.

## [README of Chinese](README-CN.md)

## Platform

Windows 7 above, Linux and Mac. We do not recommend using WindowsXP and WindowServer

## Procedure

1.  Download and install ossbrowser.

    | Supported platform | Download link                                                                                                     |
    | :----------------- |:------------------------------------------------------------------------------------------------------------------|
    | Window x32         | [Window x32](https://oss-attachment.oss-cn-zhangjiakou.aliyuncs.com/ossbrowser/1.19.0/oss-browser-win32-ia32.zip) |
    | Window x64         | [Window x64](https://oss-attachment.oss-cn-zhangjiakou.aliyuncs.com/ossbrowser/1.19.0/oss-browser-win32-x64.zip)  |
    | MAC                | [MAC](https://oss-attachment.oss-cn-zhangjiakou.aliyuncs.com/ossbrowser/1.19.0/oss-browser-darwin-x64.zip)        |
    | Linux x32          | [Linux x32](https://oss-attachment.oss-cn-zhangjiakou.aliyuncs.com/ossbrowser/1.19.0/oss-browser-linux-ia32.zip)  |
    | Linux x64          | [Linux x64](https://oss-attachment.oss-cn-zhangjiakou.aliyuncs.com/ossbrowser/1.19.0/oss-browser-linux-x64.zip)   |

2.  Launch ossbrowser.
3.  Log in to ossbrowser.
4.  Manage buckets. You can do the following:

- create a bucket
- delete a bucket
- modify the ACL for a bucket
- manage the fragments in a bucket.

5.  Manage items. You can do the following:

- upload \(resumable\)
- download \(resumable\)
- delete
- copy
- move
- rename
- search for
- preview an object
- modify the ACL or set an HTTP header of an item.

## Switching AccessKeys in this fork

Build this branch to use the account menu in the upper right. The upstream 1.19.0 downloads above predate this feature.

Select **Remember current AccessKey** if you want to return to an unsaved key later. Select **Add AccessKey** to enter another key, give it an alias, and choose **Save and switch**. Only save keys on a trusted computer.

Select a saved key to switch without signing out. The check mark shows the active key. Use the pencil to rename a key. Existing descriptions appear as aliases. Pause active transfers or wait for them to finish before switching.

Run `npm run test:ak` for offline tests using simulated credentials and transfer jobs.

## Debugging

If you encounter any problems during using ossbrowser, you can switch to the debugging mode and observe the console panel. To switch to the debugging mode, click the icon in the upper left corner (see Figure 1 below) ten times. Note that in post-1.8.0 versions you can also open debug mode in settings page ((see Figure 2 below).

![left-icon](preview/left-icon.png "Figure 1")
Figure 1

![setting-page](preview/setting-debug.png "Figure 2")
Figure 2

## Qr code

1. OssBrowser answering questions
   <img src="preview/oss-browser.png" height="400" title="oss-browser" width="300">
2. Group number:21985509

## Links

[ossbrowser](https://www.alibabacloud.com/help/doc-detail/61872.htm)

## LICENSE

[Apache License 2.0](LICENSE)
