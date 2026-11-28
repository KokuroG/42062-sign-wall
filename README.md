# 牛子豪 · 婚礼签绘墙

签绘墙支持文字或手绘投稿。每个 QQ 账号对应一条签名，在任何设备上用同一个 QQ 登录后，都可以在「我的签名」查看和修改。新投稿和修改后的内容都会重新审核，通过后对已登录的访客可见。

![签绘墙预览](docs/preview.png)

## 在本机运行

需要 Python 3.10 或更新版本。在项目目录的 PowerShell 运行：

```powershell
python -m pip install -r requirements.txt
$env:SIGNWALL_LOCAL_DEMO = "1"
python app.py
```

浏览器打开 [http://127.0.0.1:8765](http://127.0.0.1:8765)。本地模式提供两个测试访客和一个测试管理员，可以验证投稿、审核、登出和找回签名。测试身份只在本机可用，默认使用 `data/demo/`。从环回地址发出的请求不会匹配到城市。

服务启动时用 [schema.sql](schema.sql) 初始化 SQLite。主要文件：

| 文件 | 内容 |
|---|---|
| `data/demo/signwall.sqlite3` 或 `data/live/signwall.sqlite3` | 访客投稿、城市名称、画作引用和审核记录 |
| 同目录下的 `drawings/` | 服务端校验并重新编码的手绘 PNG |
| 同目录下的 `ownership.key` | 生成本站专用账号识别码的密钥 |

可用 `SIGNWALL_DATA_DIR` 指定其他位置。备份时先停止服务，再备份整个数据目录。数据库与归属密钥必须配套保留，否则同一个 QQ 无法重新关联已有签名。

## 配置真实 QQ 登录和 IP 城市查询

1. 在 [QQ 互联](https://connect.qq.com/) 注册网站应用并设置回调域名。为该域名配置 HTTPS，将请求转发到本机的 `127.0.0.1:8765`，保留原始 Host。注册的回调为 `https://你的域名/auth/qq/callback`。
2. 从 [MaxMind](https://dev.maxmind.com/geoip/geolite2-free-geolocation-data/) 获取 GeoLite2 City 的 MMDB 并放在本机。应用查询本地数据库，访客 IP 无需发送给地理查询服务。没有配置 MMDB、地址无法定位到城市时，城市字段留空。
3. 在启动服务的 PowerShell 设置环境变量：

```powershell
Remove-Item Env:SIGNWALL_LOCAL_DEMO -ErrorAction SilentlyContinue
$env:QQ_APP_ID = "替换为 QQ 互联 App ID"
$env:QQ_APP_KEY = "替换为 QQ 互联 App Key"
$env:QQ_REDIRECT_URI = "https://你的域名/auth/qq/callback"
$env:GEOIP_DB = "C:\path\GeoLite2-City.mmdb"
$env:TRUSTED_PROXY_IP = "127.0.0.1"
$env:SIGNWALL_ADMIN_PASSWORD = "替换为独立的强管理密码"
python app.py
```

仅当反向代理会**覆盖**客户端发送的 `X-Real-IP`，并且后端只对该代理开放时，才配置 `TRUSTED_PROXY_IP`。该值应是后端实际看到的代理地址。关闭反代、隧道及托管层的 IP 和请求 URL 日志，QQ 回调 URL 中也含有临时授权码。应用自身的访问日志已关闭。QQ 登录后，从「管理员入口」输入独立的管理密码即可审核。

QQ 登录在服务器端完成。站点不保存 QQ 账号、密码、昵称、头像、授权令牌或原始 OpenID，只保存由 OpenID 和本地密钥生成的本站专用账号识别码。每次保存签名时更新城市，无法识别时留空。画作与祝福采用相同的访问权限。服务器重启后需重新登录，签名仍保存在 SQLite 中。

签绘墙保留 Canvas 散排、卡片、搜索和精选筛选，打印页可以生成名字横幅和签绘墙长图。管理员可以通过、拒绝、批量通过、隐藏、恢复、删除及导出审核数据。JSON 导出包含画作引用，完整备份应包含本地 PNG 文件。

## 登录页插画

登录页的插画是 `static/login-bg.jpg`，作者为 bilibili 用户 **@合欢没有树**（bilibili ID 385536363）。图片保持原样，右下角保留作者水印。
