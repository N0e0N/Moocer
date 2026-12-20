# MOOCER 上传说明

## 建议上传顺序

1. 上传 `01-moocer-code.zip`，让平台解析代码。
2. 上传 `02-project-data-thumbnails.zip`，解压到代码根目录。
3. 依次上传 `03-audio-pages-01-10.zip` 到 `06-audio-pages-31-40.zip`，全部解压到代码根目录。
4. 将 `large-files/source.pdf` 作为普通文件上传，放到 `assets/source.pdf`。
5. 将 `large-files/videos/` 内的 8 个 MP4 作为普通文件上传，按下方映射放置。
6. 确认入口文件为 `index.html`，使用静态网站方式发布，不要运行 Next.js 或 Node 服务。

## 视频放置路径

- `batch-01-pages-01-06.mp4` → `assets/exports/v-1790121479522/batch-01-pages-01-06.mp4`
- `batch-02-pages-07-12.mp4` → `assets/exports/v-1790121479522/batch-02-pages-07-12.mp4`
- `batch-03-pages-13-18.mp4` → `assets/exports/v-1790121479522/batch-03-pages-13-18.mp4`
- `batch-04-pages-19-24.mp4` → `assets/exports/v-1790121479522/batch-04-pages-19-24.mp4`
- `batch-05-pages-25-30.mp4` → `assets/exports/v-1790121479522/batch-05-pages-25-30.mp4`
- `batch-06-pages-31-36.mp4` → `assets/exports/v-1790121479522/batch-06-pages-31-36.mp4`
- `batch-07-pages-37-40.mp4` → `assets/exports/v-1790121479522/batch-07-pages-37-40.mp4`
- `v1-batch-01-pages-01-02.mp4` → `assets/exports/v-1790103804634/batch-01-pages-01-02.mp4`

## 可直接发给 REDcowork 的说明

> 请将 01–06 号 ZIP 依次解压并合并到同一个项目根目录。这是纯静态 HTML/CSS/JavaScript 网站，入口是 index.html，不使用 Next.js。然后按 UPLOAD-GUIDE.md 中的路径放置 PDF 和 8 个 MP4，保留相对路径，最后以静态站点发布。
