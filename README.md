# MOOCER 静态版代码

此包只包含网页代码，不包含课程数据和媒体文件。

## 文件

- `index.html`：入口页
- `styles.css`：页面样式
- `app.js`：课程展示和交互逻辑

## 与项目文件合并

将本包和 `moocer-static-project-files.zip` 解压到同一目录，最终结构应为：

```text
index.html
styles.css
app.js
data/project.json
assets/...
```

全部资源使用相对路径，不需要 Next.js、Node 服务或环境变量。
