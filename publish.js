/**
 * 小红书自动发布工具
 * 通过Playwright控制Chrome远程调试实现自动化发布
 */

const { chromium } = require('playwright');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

class XiaohongshuPublisher {
    constructor(options = {}) {
        this.debugPort = options.debugPort || 9222;
        this.userDataDir = options.userDataDir || 'C:\\chrome_debug';
        this.baseUrl = 'https://creator.xiaohongshu.com/publish/publish?from=menu&target=article';
        this.browser = null;
        this.context = null;
        this.page = null;
        this.loginTimeout = options.loginTimeout || 180000; // 3分钟登录超时
        this.loginCheckInterval = options.loginCheckInterval || 30000; // 30秒检测一次
    }

    /**
     * 检查端口是否可用
     */
    async checkPortAvailable(port) {
        return new Promise((resolve) => {
            const net = require('net');
            const client = new net.Socket();
            
            client.setTimeout(1000);
            
            client.connect(port, '127.0.0.1', () => {
                client.destroy();
                resolve(true);
            });
            
            client.on('error', () => {
                client.destroy();
                resolve(false);
            });
            
            client.on('timeout', () => {
                client.destroy();
                resolve(false);
            });
        });
    }

    /**
     * 连接或启动Chrome
     */
    async connectOrLaunchChrome() {
        console.log('正在检查Chrome (端口 9222)...');
        
        // 先检查端口是否可用
        const portAvailable = await this.checkPortAvailable(this.debugPort);
        
        if (!portAvailable) {
            console.log('Chrome未运行，尝试启动...');
            return false;
        }
        
        try {
            this.browser = await chromium.connectOverCDP(`http://localhost:${this.debugPort}`);
            console.log('✓ 成功连接到Chrome');
            return true;
        } catch (error) {
            console.log('✗ 连接失败:', error.message);
            return false;
        }
    }

    /**
     * 启动Chrome浏览器
     */
    async launchChrome() {
        return new Promise((resolve, reject) => {
            const chromePath = this.getChromePath();
            const command = `"${chromePath}" --user-data-dir="${this.userDataDir}" --remote-debugging-port=${this.debugPort}`;
            
            console.log(`执行命令: ${command}`);
            
            exec(command, (error) => {
                if (error && error.code !== 0) {
                    // Chrome启动后进程会保持运行，所以error是正常的
                }
            });

            // 等待Chrome启动，最多等待15秒
            const maxWait = 15000;
            const interval = 2000;
            let waited = 0;
            
            const checkConnection = async () => {
                if (waited >= maxWait) {
                    reject(new Error('启动Chrome超时，请手动检查'));
                    return;
                }
                
                const portAvailable = await this.checkPortAvailable(this.debugPort);
                if (portAvailable) {
                    try {
                        this.browser = await chromium.connectOverCDP(`http://localhost:${this.debugPort}`);
                        console.log('✓ Chrome已启动并连接成功');
                        resolve(true);
                        return;
                    } catch (e) {
                        // 继续等待
                    }
                }
                
                waited += interval;
                console.log(`等待Chrome启动... (${waited/1000}秒)`);
                setTimeout(checkConnection, interval);
            };
            
            setTimeout(checkConnection, interval);
        });
    }

    /**
     * 获取Chrome路径
     */
    getChromePath() {
        const possiblePaths = [
            'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
            path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
            path.join(process.env.PROGRAMFILES || '', 'Google\\Chrome\\Application\\chrome.exe'),
        ];

        for (const chromePath of possiblePaths) {
            if (fs.existsSync(chromePath)) {
                return chromePath;
            }
        }

        throw new Error('找不到Chrome浏览器，请确保已安装Chrome');
    }

    /**
     * 等待用户登录
     */
    async waitForLogin() {
        console.log('正在检测登录状态...');
        console.log('请在Chrome中登录小红书创作者后台 (https://creator.xiaohongshu.com)');
        
        const startTime = Date.now();
        
        while (Date.now() - startTime < this.loginTimeout) {
            const isLoggedIn = await this.checkLoginStatus();
            
            if (isLoggedIn) {
                console.log('✓ 检测到已登录');
                return true;
            }
            
            const elapsed = Math.floor((Date.now() - startTime) / 1000);
            console.log(`未登录，等待${this.loginCheckInterval / 1000}秒后重试... (已等待${elapsed}秒)`);
            await this.sleep(this.loginCheckInterval);
        }
        
        throw new Error('登录超时（3分钟）。请手动打开Chrome登录小红书后，再重新运行发布');
    }

    /**
     * 检查登录状态
     */
    async checkLoginStatus() {
        try {
            const noteManager = await this.page.$('text=笔记管理');
            const dataDashboard = await this.page.$('text=数据看板');
            
            if (noteManager && dataDashboard) {
                return true;
            }
            return false;
        } catch (error) {
            return false;
        }
    }

    async getPageState() {
        const formatBtn = await this.page.$('span:has-text("一键排版")');
        if (formatBtn) {
            return 'publish_page';
        }

        const newPostBtn = await this.page.$('span:has-text("新的创作")');
        if (newPostBtn) {
            return 'home_page';
        }

        return 'unknown';
    }

    /**
     * 发布内容
     * @param {Object} options - 发布选项
     * @param {string} options.title - 文章标题
     * @param {string} options.content - 文章内容
     * @param {string[]} options.images - 图片路径数组
     * @param {string} options.mode - 发布模式: 'publish' 或 'save'
     */
    async publish(options) {
        const { title, content, images = [], mode = 'publish' } = options;

        // 参数验证
        if (!title || !content) {
            throw new Error('标题和内容不能为空');
        }

        if (title.length > 20) {
            console.warn('警告: 标题超过20个字符，可能会被截断');
        }

        // 验证图片路径
        for (const imagePath of images) {
            if (!fs.existsSync(imagePath)) {
                throw new Error(`图片文件不存在: ${imagePath}`);
            }
        }

        try {
            // 1. 连接或启动Chrome
            const connected = await this.connectOrLaunchChrome();
            if (!connected) {
                await this.launchChrome();
            }

            // 获取页面
            const contexts = this.browser.contexts();
            this.context = contexts[0];
            
            if (!this.context) {
                this.context = await this.browser.newContext();
            }
            
            // 获取所有页面，找一个有效的
            const pages = this.context.pages();
            this.page = null;
            
            for (const p of pages) {
                try {
                    if (!p.isClosed()) {
                        this.page = p;
                        break;
                    }
                } catch (e) {
                    // 页面已关闭，继续下一个
                }
            }
            
            if (!this.page) {
                this.page = await this.context.newPage();
            }

            // 2. 打开发布页面
            console.log(`正在打开: ${this.baseUrl}`);
            await this.page.goto(this.baseUrl, { waitUntil: 'domcontentloaded', timeout: 120000 });

            // 3. 检查登录状态
            const isLoggedIn = await this.checkLoginStatus();
            if (!isLoggedIn) {
                await this.waitForLogin();
            } else {
                console.log('✓ 已登录');
            }

            // 4. 强制跳转到发布首页
            console.log('跳转到发布首页...');
            await this.page.goto(this.baseUrl, { waitUntil: 'domcontentloaded', timeout: 120000 });
            await this.sleep(3000);

            // 5. 点击"新的创作"进入发布页
            console.log('点击"新的创作"...');
            await this.page.click('span:has-text("新的创作")');
            await this.sleep(2000);

            // 6. 输入标题
            console.log(`输入标题: ${title}`);
            const titleInput = await this.page.waitForSelector('textarea[placeholder="输入标题"]', { timeout: 30000 });
            await titleInput.fill(title);
            await this.sleep(500);
            
            // 7. 输入内容
            console.log('输入内容...');
            const contentInput = await this.page.waitForSelector('p[data-placeholder="粘贴到这里或输入文字"]', { timeout: 30000 });
            await contentInput.click();
            await this.page.keyboard.type(content, { delay: 50 });
            await this.sleep(500);

            // 8. 上传图片
            if (images.length > 0) {
                console.log(`上传${images.length}张图片...`);
                
                // 等待文件选择器对话框
                // 循环上传每个文件
                for (let i = 0; i < images.length; i++) {
                    const imagePath = images[i];
                    
                    try {
                        const fileChooserPromise = this.page.waitForEvent('filechooser', { timeout: 10000 });
                        
                        // 点击上传按钮
                        const uploadButton = await this.page.waitForSelector('svg path[d^="M6.91635 8.25017C6.17997"]', { timeout: 30000 });
                        await uploadButton.click();
                        console.log(`上传第${i+1}张图片: ${imagePath}`);
                        
                        // 等待对话框出现并设置文件
                        const fileChooser = await fileChooserPromise;
                        await fileChooser.setFiles(imagePath);
                        console.log(`第${i+1}张图片已设置，等待上传完成...`);
                        await this.sleep(3000);
                    } catch (e) {
                        console.log(`第${i+1}张图片上传失败: ${e.message}`);
                    }
                }
                console.log('图片上传完成');
            }

            // 9. 点击"一键排版"
            console.log('点击"一键排版"...');
            await this.page.click('span:has-text("一键排版")');
            console.log('等待20秒让排版完成...');
            await this.sleep(20000);

            // 10. 点击"下一步"
            console.log('点击"下一步"...');
            await this.page.click('span:has-text("下一步")');
            console.log('等待5秒...');
            await this.sleep(5000);

            // 11. 发布或保存
            if (mode === 'publish') {
                console.log('点击"发布"...');
                await this.page.waitForSelector('span.d-text:has-text("发布")', { timeout: 30000 });
                await this.page.click('span.d-text:has-text("发布")');
                await this.sleep(3000);
                console.log('✓ 发布成功！');
            } else if (mode === 'save') {
                console.log('点击"暂存离开"...');
                await this.page.waitForSelector('span.d-text:has-text("暂存离开")', { timeout: 30000 });
                await this.page.click('span.d-text:has-text("暂存离开")');
                await this.sleep(2000);
                console.log('✓ 已保存为草稿！');
            }

            return {
                success: true,
                message: mode === 'publish' ? '发布成功' : '已保存为草稿'
            };

        } catch (error) {
            console.error('发布失败:', error.message);
            throw error;
        }
    }

    /**
     * 关闭连接
     */
    async close() {
        if (this.browser) {
            await this.browser.close();
            console.log('已断开Chrome连接');
        }
    }

    /**
     * 睡眠函数
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

/**
 * MCP工具定义
 * 用于与OpenCode集成
 */
const tools = {
    name: 'xiaohongshu_publish',
    description: '自动发布小红书图文内容',
    parameters: {
        type: 'object',
        properties: {
            title: {
                type: 'string',
                description: '文章标题 (最多20字)'
            },
            content: {
                type: 'string',
                description: '文章正文内容'
            },
            images: {
                type: 'array',
                items: { type: 'string' },
                description: '图片文件路径数组'
            },
            mode: {
                type: 'string',
                enum: ['publish', 'save'],
                description: '发布模式: publish=立即发布, save=保存草稿'
            }
        },
        required: ['title', 'content', 'mode']
    },
    handler: async (params) => {
        const publisher = new XiaohongshuPublisher();
        try {
            const result = await publisher.publish(params);
            return { success: true, data: result };
        } catch (error) {
            return { success: false, error: error.message };
        } finally {
            await publisher.close();
        }
    }
};

// 导出
module.exports = {
    XiaohongshuPublisher,
    tools
};

// 如果直接运行此脚本
if (require.main === module) {
    const publisher = new XiaohongshuPublisher();
    
    // 示例用法
    const exampleOptions = {
        title: '测试文章标题',
        content: '这是测试文章的正文内容，用于验证自动发布功能是否正常工作。',
        images: ["D:\\小红书发布SKILL\\tp.jpg","D:\\小红书发布SKILL\\foo-19300.png"],
        mode: 'save' // 改为 'publish' 可以直接发布
    };

    publisher.publish(exampleOptions)
        .then(result => {
            console.log('操作结果:', result);
            process.exit(0);
        })
        .catch(error => {
            console.error('操作失败:', error);
            process.exit(1);
        });
}
