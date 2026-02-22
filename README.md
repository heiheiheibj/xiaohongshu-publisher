# 小红书自动发布工具

自动化小红书创作者平台的图文发布流程。

## 安装

```bash
cd C:\Users\Administrator\.config\opencode\skills\xiaohongshu-publisher
npm install
```

## 前置要求

1. **安装Chrome浏览器**
2. **首次使用需要手动登录小红书**

## 使用方法

### 方法1: 作为模块使用

```javascript
const { XiaohongshuPublisher } = require('./publish.js');

const publisher = new XiaohongshuPublisher();

await publisher.publish({
    title: '文章标题',
    content: '文章内容...',
    images: ['D:/photo1.jpg', 'D:/photo2.jpg'],
    mode: 'publish'  // 或 'save' 保存草稿
});

await publisher.close();
```

### 方法2: 直接运行

编辑 `publish.js` 文件底部的示例配置，然后运行：

```bash
node publish.js
```

### 方法3: 通过OpenCode使用

```
使用 xiaohongshu-publisher 技能发布小红书内容：
- 标题: 我的文章
- 内容: 这是正文...
- 图片: D:/images/photo.jpg
- 模式: save (保存草稿)
```

## 参数说明

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| title | string | 是 | 文章标题 (最多20字) |
| content | string | 是 | 文章正文 |
| images | string[] | 否 | 图片路径数组 |
| mode | string | 是 | `publish` 发布 / `save` 暂存 |

## 工作流程

1. 连接Chrome (9222端口)
2. 检测登录状态 (未登录则等待)
3. 点击"新的创作"
4. 输入标题和内容
5. 上传图片
6. 点击"一键排版"
7. 等待15秒
8. 点击"下一步"
9. 等待5秒
10. 发布或保存草稿

## 故障排除

| 问题 | 解决方案 |
|------|----------|
| Chrome连接失败 | 确保9222端口未被占用 |
| 登录超时 | 手动登录后重试 |
| 元素未找到 | 检查网络连接，等待页面加载 |
| 上传失败 | 检查图片路径和格式 |

## 注意事项

- 首次使用需要手动登录一次
- `C:\chrome_debug` 目录保存登录状态，请勿删除
- 建议使用 `save` 模式测试，确认无误后再用 `publish`
