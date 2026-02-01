/**
 * Cyber Cat - Server-Authoritative Backend
 * Node.js + Express + Firebase Admin SDK
 */

const express = require('express');
const path = require('path');
const admin = require('firebase-admin');

// ============================================
// Firebase Admin 初始化
// ============================================
let serviceAccount;
try {
  serviceAccount = require('./service-account.json');
} catch (e) {
  console.warn('⚠️  service-account.json not found.');
  serviceAccount = null;
}

const firebaseConfig = {
  databaseURL: "https://online-cat-d69bc-default-rtdb.firebaseio.com"
};

if (serviceAccount) {
  firebaseConfig.credential = admin.credential.cert(serviceAccount);
}

admin.initializeApp(firebaseConfig);
const db = admin.database();

// ============================================
// Express 静态服务
// ============================================
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`🐱 Cyber Cat Server running at http://localhost:${PORT}`);
  console.log(`📺 Viewer: http://localhost:${PORT}/index.html`);
  console.log(`🔧 Admin:  http://localhost:${PORT}/admin.html`);
});

// ============================================
// 速度配置 (关键参数!)
// ============================================
const CONFIG = {
  // 猫咪每秒移动多少百分比 (调小 = 走得慢)
  walkSpeed: 6,  // 6% per second
  
  // 动作之间的间隔（等上一个动作完成后再等这么久）
  pauseBetweenActions: 1500,  // 1.5秒
  
  // 边缘触摸
  edgeThreshold: 5,
  edgeTouchDuration: 4000,
  edgeTouchCooldown: 30000,
};

// ============================================
// 游戏状态
// ============================================
let currentThemeId = null;
let themeData = null;

let cat = {
  x: 50,
  y: 88,
  trackIndex: 0,
  lastEdgeTouch: 0,
};

// 当前正在执行的命令（用于确保完成后再发下一个）
let currentCommandEndTime = 0;

const DEFAULT_TRACKS = [
  { y: 88, scale: 1.0 }
];

// ============================================
// 监听主题变化
// ============================================
db.ref('currentTheme').on('value', async (snapshot) => {
  const newThemeId = snapshot.val();
  if (newThemeId && newThemeId !== currentThemeId) {
    currentThemeId = newThemeId;
    console.log(`🎨 Theme: ${currentThemeId}`);
    
    const snap = await db.ref(`themes/${currentThemeId}`).once('value');
    themeData = snap.val();
    
    // 重置猫咪
    const tracks = (themeData && themeData.tracks) || DEFAULT_TRACKS;
    cat.x = 50;
    cat.y = tracks[0].y;
    cat.trackIndex = 0;
    currentCommandEndTime = 0;
  }
});

// ============================================
// 工具函数
// ============================================
function random(min, max) {
  return Math.random() * (max - min) + min;
}

function getTracks() {
  return (themeData && themeData.tracks) || DEFAULT_TRACKS;
}

function getCurrentTrack() {
  const tracks = getTracks();
  return tracks[cat.trackIndex] || tracks[0];
}

// ============================================
// 游戏主循环
// ============================================
async function gameLoop() {
  const now = Date.now();
  
  // 没有主题，等待
  if (!currentThemeId) {
    setTimeout(gameLoop, 1000);
    return;
  }
  
  // 上一个命令还没结束，等待
  if (now < currentCommandEndTime) {
    const waitTime = currentCommandEndTime - now + 100;
    setTimeout(gameLoop, waitTime);
    return;
  }
  
  // 等待间隔
  await sleep(CONFIG.pauseBetweenActions);
  
  // 决定下一个动作
  try {
    await decideNextAction();
  } catch (err) {
    console.error('❌ Error:', err);
  }
  
  // 继续循环
  setTimeout(gameLoop, 100);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================
// 决定下一个动作
// ============================================
async function decideNextAction() {
  const now = Date.now();
  
  // 1. 如果在边缘，可能触发摸头
  if (cat.x <= CONFIG.edgeThreshold || cat.x >= (100 - CONFIG.edgeThreshold)) {
    if (now - cat.lastEdgeTouch > CONFIG.edgeTouchCooldown) {
      if (Math.random() < 0.7) {
        await doEdgeTouch(now);
        return;
      }
    }
  }
  
  // 2. 随机选择动作
  const roll = Math.random();
  
  if (roll < 0.65) {
    // 65% 走动
    await doWalk(now);
  } else if (roll < 0.85) {
    // 20% 站立
    await doStand(now);
  } else {
    // 15% 走向边缘（如果冷却好了）
    if (now - cat.lastEdgeTouch > CONFIG.edgeTouchCooldown) {
      await doWalkToEdge(now);
    } else {
      await doWalk(now);
    }
  }
}

// ============================================
// 动作：走动
// ============================================
async function doWalk(startTime) {
  const track = getCurrentTrack();
  
  // 随机目标（避开边缘）
  let targetX = random(15, 85);
  
  // 计算时间：距离 / 速度
  const distance = Math.abs(targetX - cat.x);
  const duration = Math.max(2000, (distance / CONFIG.walkSpeed) * 1000);
  
  const command = {
    type: 'walk',
    startX: cat.x,
    startY: track.y,
    targetX: targetX,
    targetY: track.y,
    startTime: startTime,
    duration: duration,
    scale: track.scale || 1,
  };
  
  console.log(`🚶 Walk: ${cat.x.toFixed(0)}% → ${targetX.toFixed(0)}% (${(duration/1000).toFixed(1)}s)`);
  
  // 更新状态
  cat.x = targetX;
  currentCommandEndTime = startTime + duration;
  
  await db.ref('catCommand').set(command);
}

// ============================================
// 动作：走向边缘
// ============================================
async function doWalkToEdge(startTime) {
  const track = getCurrentTrack();
  
  // 随机选择左或右
  const targetX = Math.random() < 0.5 ? 2 : 98;
  
  const distance = Math.abs(targetX - cat.x);
  const duration = Math.max(3000, (distance / CONFIG.walkSpeed) * 1000);
  
  const command = {
    type: 'walk',
    startX: cat.x,
    startY: track.y,
    targetX: targetX,
    targetY: track.y,
    startTime: startTime,
    duration: duration,
    scale: track.scale || 1,
  };
  
  console.log(`🚶 Walk to edge: ${cat.x.toFixed(0)}% → ${targetX}% (${(duration/1000).toFixed(1)}s)`);
  
  cat.x = targetX;
  currentCommandEndTime = startTime + duration;
  
  await db.ref('catCommand').set(command);
}

// ============================================
// 动作：边缘摸头
// ============================================
async function doEdgeTouch(startTime) {
  const track = getCurrentTrack();
  const side = cat.x < 50 ? 'left' : 'right';
  
  const command = {
    type: 'edge_touch',
    startX: cat.x,
    startY: track.y,
    targetX: cat.x,
    targetY: track.y,
    startTime: startTime,
    duration: CONFIG.edgeTouchDuration,
    scale: track.scale || 1,
    edgeSide: side,
  };
  
  console.log(`🖐️ Edge touch: ${side} (${(CONFIG.edgeTouchDuration/1000).toFixed(1)}s)`);
  
  cat.lastEdgeTouch = startTime;
  currentCommandEndTime = startTime + CONFIG.edgeTouchDuration;
  
  await db.ref('catCommand').set(command);
}

// ============================================
// 动作：站立
// ============================================
async function doStand(startTime) {
  const track = getCurrentTrack();
  const duration = random(2000, 4000);
  
  const command = {
    type: 'stand',
    startX: cat.x,
    startY: track.y,
    targetX: cat.x,
    targetY: track.y,
    startTime: startTime,
    duration: duration,
    scale: track.scale || 1,
  };
  
  console.log(`🧍 Stand: ${(duration/1000).toFixed(1)}s`);
  
  currentCommandEndTime = startTime + duration;
  
  await db.ref('catCommand').set(command);
}

// ============================================
// 启动
// ============================================
console.log('🚀 Starting Cyber Cat Server...');

// 定期同步服务器时间到 Firebase（让前端知道延迟）
setInterval(() => {
  db.ref('serverTime').set(Date.now());
}, 1000);

setTimeout(() => {
  console.log('🎮 Game loop started!');
  gameLoop();
}, 2000);

process.on('SIGINT', () => {
  console.log('\n👋 Shutting down...');
  process.exit(0);
});
