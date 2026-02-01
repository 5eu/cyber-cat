# Cyber Cat - 多人在线同步系统

一个基于服务端权威架构的多人在线猫咪同步系统。

## 🎯 核心特性

- **服务端权威**: 所有逻辑由 Node.js 后端计算，前端仅负责渲染
- **多端绝对同步**: 基于时间戳插值，确保所有屏幕上猫咪位置一致
- **16:9 影院模式**: 强制保持宽高比，手机竖屏时提示旋转

## 📁 项目结构

```
cyber-cat/
├── package.json          # 依赖配置
├── server.js             # 后端核心 (Express + Firebase Admin)
├── service-account.json  # Firebase 服务账号 (需自行配置)
└── public/               # 前端静态文件
    ├── index.html        # 查看器 (16:9 适配 + 时间同步)
    ├── admin.html        # 管理面板
    └── assets/           # 资源目录
        ├── cat/          # 猫咪动画 (stand.gif, walk.gif, touch.gif)
        ├── backgrounds/  # 背景图片
        └── objects/      # 物体图片
```

## 🚀 快速开始

### 1. 安装依赖

```bash
cd cyber-cat
npm install
```

### 2. 配置 Firebase

1. 前往 [Firebase Console](https://console.firebase.google.com/)
2. 打开项目设置 → 服务账号
3. 生成新的私钥，下载 JSON 文件
4. 将文件重命名为 `service-account.json` 放入项目根目录

### 3. 添加猫咪素材

在 `public/assets/cat/` 目录下放入以下 GIF 文件：

- `stand.gif` - 站立动画
- `walk.gif` - 行走动画
- `touch.gif` - 互动动画

**注意**: 所有素材默认头朝右，系统会根据移动方向自动镜像翻转。

### 4. 启动服务器

```bash
npm start
```

服务器启动后访问：

- 查看器: http://localhost:3000/index.html
- 管理面板: http://localhost:3000/admin.html

## 🎮 使用说明

### 管理面板 (admin.html)

1. **创建主题**: 点击"新建主题"，输入名称和背景图片路径
2. **添加物体**: 选择主题后，点击"添加物体"，然后在预览区点击放置
3. **拖拽物体**: 直接拖动预览区的物体调整位置
4. **激活主题**: 点击"激活当前主题"让猫咪开始活动

### 图片路径支持

- 本地路径: `/assets/backgrounds/street.png`
- 网络 URL: `https://example.com/image.png`

## 🔧 技术细节

### 时间同步机制

```javascript
// 服务端发送指令
{
  type: 'walk',
  startX: 50,
  startY: 80,
  targetX: 75,
  targetY: 85,
  startTime: Date.now(),  // 服务器时间戳
  duration: 3000          // 毫秒
}

// 客户端插值计算
const elapsed = Date.now() - command.startTime;
const progress = elapsed / command.duration;
const currentX = startX + (targetX - startX) * progress;
```

### 猫咪移动规则

- 猫咪在 Y 轴 70%-90% 区间活动（模拟地面）
- 接近物体时有概率触发互动
- 互动时使用物体的 `actionImg` 或猫咪的 `touch.gif`

## 📝 Firebase 数据结构

```json
{
  "currentTheme": "theme_id",
  "catCommand": {
    "type": "walk|stand|interact",
    "startX": 50,
    "startY": 80,
    "targetX": 75,
    "targetY": 85,
    "startTime": 1234567890000,
    "duration": 3000,
    "objId": null
  },
  "themes": {
    "theme_id": {
      "name": "街道",
      "background": "/assets/backgrounds/street.png",
      "objects": {
        "obj_id": {
          "name": "垃圾桶",
          "image": "/assets/objects/bin.png",
          "actionImg": "/assets/objects/bin-open.gif",
          "duration": 3,
          "x": 30,
          "y": 85
        }
      }
    }
  }
}
```

## 🔒 Firebase 安全规则

建议在生产环境使用以下规则：

```json
{
  "rules": {
    "currentTheme": {
      ".read": true,
      ".write": "auth != null"
    },
    "catCommand": {
      ".read": true,
      ".write": false
    },
    "themes": {
      ".read": true,
      ".write": "auth != null"
    }
  }
}
```

## 📱 移动端适配

- 自动检测设备方向
- 竖屏时显示旋转提示
- 横屏时显示 16:9 画面（带黑边）

## License

MIT
