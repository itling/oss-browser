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

Use **Duplicate profile** to reuse the same key with another alias or preset path. Leave the secret blank to reuse it when the provider and key ID are unchanged. Profiles remain independent even if their credentials and paths match. Existing profiles continue to work. A preset path changes the initial location only. Permissions are still determined by the storage service.

Select a saved key to switch without signing out. The check mark shows the active key. Use the pencil to edit the provider, endpoint, region, credentials, path and alias. Leave the secret blank to keep it when the provider and key ID are unchanged. The trash button removes a local profile after confirmation. Removing the active profile signs you out. Cloud credentials and stored objects are unaffected. Pause active transfers or wait for them to finish before switching.

Run `npm run test:ak` for offline tests using simulated credentials and transfer jobs.

## OSS region detection

With the default Alibaba Cloud public endpoint, enter your credentials and an OSS path such as `oss://example-bucket/images/`. The client calls `GetBucketLocation` over HTTPS and selects the region. Changing the bucket triggers detection. Changing only the folder preserves the selected region. Successful results are cached in memory for one hour.

Saved and manually selected regions are preserved. Choose **Detect again** to refresh or select the region yourself if the account lacks `oss:GetBucketLocation`. Custom endpoints, CNAME, PrivateLink and S3 profiles do not trigger this lookup.

## S3 connections in this fork

Choose **AWS S3**, **MinIO**, **RustFS**, or **Other S3 compatible** in the sign-in form or the account menu. AWS uses regional endpoints. For self-hosted servers enter the S3 API origin (for example `http://127.0.0.1:9000`), select the signing region, and keep path-style addressing enabled unless the server uses bucket subdomains. Prefer HTTPS. A session token is optional. Set `s3://bucket/prefix/` to open an authorized prefix without listing all buckets.

The S3 view supports paginated browsing, filtering loaded names, multi-file uploads with resumable multipart transfers, individual downloads and deletes, and presigned download links. Pause an active multipart transfer or wait for it to finish before switching. The existing OSS view retains its original transfer queue and RAM features.

Files over 8 MiB use multipart uploads. Part size grows automatically for large files. Click **Pause** to interrupt an upload. After restarting, sign in with the same profile and choose **Resume** or **Resume all**. The client checks the remote parts before uploading missing data. Keep the source file unchanged and in its original location. **Cancel upload** aborts the unfinished upload on the server. Your account needs permission to list parts and abort uploads. Small uploads restart from the beginning.

Downloads over 8 MiB use up to three concurrent 8 MiB range requests. The server must support HEAD, ETags, conditional GET and byte ranges. Pause a download, then return to the same profile and choose **Resume** or **Resume all** after a restart or interruption. The client checks the object identity and verifies saved parts before reusing them. Keep the hidden `.s3-*.part` file in the destination directory. The client replaces the destination only after completion. **Cancel download** removes the temporary data and task while preserving the original destination. Smaller downloads restart from the beginning.

Run `npm run test:s3` to exercise the S3 client against a loopback test server without cloud credentials.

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
