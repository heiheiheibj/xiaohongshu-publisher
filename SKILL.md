---
name: xiaohongshu-publisher
description: Use when automating Xiaohongshu (小红书) content publishing, including title/content input, image upload, auto-formatting, and publishing/saving drafts through Chrome automation.
---

# 小红书自动发布 SKILL

## 概述

自动化小红书创作者平台的图文发布流程。通过Playwright控制Chrome远程调试端口，实现登录检测、内容填写、图片上传和一键发布。

**核心原则**: 稳定优先，等待元素就绪后再操作，失败时提供明确错误信息。

## 何时使用

- 需要批量发布小红书图文内容
- 需要自动化小红书创作流程
- 需要定时发布小红书内容
- 需要保存草稿供后续手工发布

## 快速参考

| 操作 | 选择器 | 说明 |
|------|--------|------|
| 新建创作 | `span:has-text("新的创作")` | 进入发布页面 |
| 标题输入 | `textarea[placeholder="输入标题"]` | 文章标题 |
| 内容输入 | `p[data-placeholder="粘贴到这里或输入文字"]` | 正文内容 |
| 上传图片 | `svg path[d^="M6.91635 8.25017C6.17997"]` | 图片按钮 |
| 一键排版 | `span:has-text("一键排版")` | 自动排版 |
| 下一步 | `span:has-text("下一步")` | 进入发布确认 |
| 发布 | `span:has-text("发布")` | 正式发布 |
| 暂存离开 | `span:has-text("暂存离开")` | 保存草稿 |

## 技术要求

- **Chrome远程调试端口**: 9222
- **用户数据目录**: `C:\chrome_debug`
- **Playwright**: 通过CDP连接
- **目标URL**: `https://creator.xiaohongshu.com/publish/publish?from=menu&target=article`

## 完整工作流程

```dot
digraph xiaohongshu_publish {
    rankdir=TB;
    node [shape=box];
    
    start [label="启动", shape=ellipse];
    connect [label="连接Chrome (9222端口)"];
    launch_chrome [label="启动Chrome\n--remote-debugging-port=9222"];
    open_page [label="打开创作者页面"];
    check_login [label="检测登录状态", shape=diamond];
    wait_login [label="等待登录 (30秒循环)"];
    click_new [label="点击\"新的创作\""];
    fill_title [label="输入标题"];
    fill_content [label="输入正文"];
    upload_images [label="上传图片"];
    click_format [label="点击\"一键排版\""];
    wait_15s [label="等待15秒"];
    click_next [label="点击\"下一步\""];
    wait_5s [label="等待5秒"];
    choose_action [label="选择操作", shape=diamond];
    publish [label="点击\"发布\""];
    save_draft [label="点击\"暂存离开\""];
    end [label="完成", shape=ellipse];
    
    start -> connect;
    connect -> open_page [label="成功"];
    connect -> launch_chrome [label="失败"];
    launch_chrome -> open_page;
    open_page -> check_login;
    check_login -> click_new [label="已登录"];
    check_login -> wait_login [label="未登录"];
    wait_login -> check_login [label="继续检测"];
    click_new -> fill_title;
    fill_title -> fill_content;
    fill_content -> upload_images;
    upload_images -> click_format;
    click_format -> wait_15s;
    wait_15s -> click_next;
    click_next -> wait_5s;
    wait_5s -> choose_action;
    choose_action -> publish [label="立即发布"];
    choose_action -> save_draft [label="保存草稿"];
    publish -> end;
    save_draft -> end;
}
```

## 实现

完整的自动化脚本在 `publish.js` 文件中。

### 基本使用

```javascript
const { XiaohongshuPublisher } = require('./publish.js');

// 发布内容
const publisher = new XiaohongshuPublisher();
await publisher.publish({
    title: '我的文章标题',
    content: '这是文章正文内容...',
    images: ['D:/images/photo1.jpg', 'D:/images/photo2.jpg'],
    mode: 'publish' // 或 'save' 保存草稿
});
```

### 参数说明

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| title | string | 是 | 文章标题 (最多20字) |
| content | string | 是 | 文章正文 |
| images | string[] | 否 | 图片路径数组 |
| mode | string | 是 | `publish` 发布 / `save` 暂存 |

### 启动Chrome命令

```bash
chrome.exe --user-data-dir="C:\chrome_debug" --remote-debugging-port=9222
```

## 常见错误

| 错误 | 原因 | 解决方案 |
|------|------|----------|
| 连接Chrome失败 | Chrome未启动或端口被占用 | 检查9222端口，重启Chrome |
| 登录超时 | 30秒内未完成登录 | 手动登录或延长等待时间 |
| 元素未找到 | 页面结构变化或加载慢 | 增加等待时间，检查选择器 |
| 上传失败 | 文件路径错误或格式不支持 | 检查图片路径和格式 (JPG/PNG) |
| 排版超时 | 网络慢或内容过长 | 等待更长时间 |

## 注意事项

1. **首次使用**: 需要手动登录一次，之后会保持登录状态
2. **用户数据**: `C:\chrome_debug` 目录保存登录状态，不要删除
3. **图片限制**: 小红书支持JPG/PNG，单张不超过20MB
4. **标题长度**: 最多20个字符
5. **内容长度**: 建议1000字以内
6. **等待时间**: 
   - 排版后等待15秒
   - 下一步后等待5秒
   - 可根据网络情况调整

## 相关文件

- `publish.js` - 完整的Playwright自动化脚本
