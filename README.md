# UPTCG

UNION ARENA 卡表、牌组与收藏管理。适配桌面与手机。

- **官方卡表**：按作品与产品浏览官方卡牌，支持搜索与筛选。
- **发售预定**：已公布但尚未发售的补充包与起始牌组，按发售日排列。资料取自官方网站，发售后自动移除。
- **牌组**：新建、编辑、搜索，查看能量曲线，导出 PNG。AP 卡不计入牌组，在牌组页的「我的 AP」中单独管理。
- **收集**：记录每张卡的拥有数量。「我的 AP」使用同一份记录。
- **价格**：对比遊々亭与 PAO 的售价和库存，显示遊々亭的收购价，以及牌组和收集的售价合计。
- **规则**：构筑规则与现行禁限卡表。
- **设定**：卡表自动更新、ntfy 通知、资料备份与恢复。

## 运行

```bash
docker run -d --name uptcg -p 3002:3000 -v uptcg-data:/data ghcr.io/jibril2333/uptcg-app:latest
```

浏览器打开 `http://localhost:3002`。首次启动会先从官方网站下载全部卡牌资料，完成前页面不可访问，进度见 `docker logs -f uptcg`。中断后重启容器会继续下载。

也可以使用仓库中的 `compose.yaml`：

```bash
docker compose up -d
```

> 应用不含登录功能，任何能访问的人都可以修改资料。对外开放前请在前面加一层登录保护，例如 Cloudflare Access。

### 数据

全部数据保存在 `/data`：

| 路径 | 内容 |
|---|---|
| `uptcg.sqlite` | 牌组、收集与置顶系列 |
| `card-data/` | 官方卡牌资料、自动更新设置与 ntfy 设置 |
| `card-assets/` | 供页面读取的卡牌资料副本 |

数据目录须为本地磁盘，SQLite 不能放在 SMB 或 NFS 上。

镜像与数据目录都不含卡图。官方网站禁止其他网站直接引用图片，因此卡图由服务器转取后交给浏览器缓存，服务器不保存。列表中的小图在转取时于内存中缩小。官方网站无法访问时，未缓存的卡图无法显示。

### 价格

价格来自[遊々亭](https://yuyu-tei.jp/top/ua)与 [PAO](https://pao-onlineshop.com/view/category/unionarena)，两家都没有公开接口。打开某个作品时，服务器读取两家店中该作品的商品页，按卡号和稀有度对应到卡牌；每页每天最多读取一次，每家店逐页进行，结果只保存在内存中。

列表与合计采用两家中较低的售价，有货的优先；卡牌详情并列显示两家。两家都没有的版本显示「-」，不计入合计。PAO 的「プレイ用」与瑕疵品不计入；该店不标注所属产品，再录版无法与首次收录的版本区分，因此显示「-」。

遊々亭禁止未经许可的转载，价格仅供个人查看。对外开放前请先加登录保护。

### 自动更新卡表

在设定页开启后，按所选频率在日本时间的指定时刻检查官方网站，只抓取新增或有变更的产品。服务在该时刻未运行时，下次启动后补查。

## 开发

需要 Node.js 22.13 或更高版本。

```bash
npm install
npm run dev
npm run lint
npm test
```

同步卡牌资料到本地：

```bash
npm run sync:cards                      # 仅 UA54BT
npm run sync:cards -- --series=570154   # 指定产品，逗号分隔
npm run sync:all                        # 全部产品，可断点续传
npm run sync:update                     # 仅新增或有变更的产品
```

新增作品封面后，运行 `node scripts/build-cover-thumbnails.mjs` 生成缩略图。

- [Linear → Codex → Pull Request](docs/linear-codex-setup.md)

## 发布

推送到 `main` 即发布。`.github/workflows/image.yml` 在 GitHub 的 runner 上构建 amd64 与 arm64 镜像，推送到 GHCR，再通知 NAS 上的 Watchtower 拉取，最后确认 `/api/health` 返回的版本与本次提交一致。只修改 Markdown 文件不会触发发布。
