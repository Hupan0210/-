<?php
// ---------------------------------------------------------------------
// Project: Apple-Style Download Site
// Component: scan.php (V1.1 - Added Force Refresh)
// Philosophy: Cache-first scanning
// ---------------------------------------------------------------------

// --- 配置区 ---

// 1. 缓存文件路径 (必须可写)
$cacheFile = 'file_list.json';

// 2. 缓存过期时间 (秒)
// 600 = 10 分钟。在此期间，脚本被访问也不会重新扫描。
$cacheTimeInSeconds = 600; 

// 3. 要扫描的目标目录
$scanDirectory = './downloads';

// 4. (可选) 要排除的文件或文件夹名 (例如系统文件)
$exclude = ['.', '..', '.DS_Store', 'Thumbs.db', 'index.html', '.htaccess'];

// ---------------------------------------------------------------------

// --- 1. 缓存检查 (TTL) ---

// 【新增】检查是否为 "强制刷新" 请求 (来自 index.html 的按钮)
$is_force_refresh = (isset($_GET['force']) && $_GET['force'] === 'true');

// 【修改】如果 "不是" 强制刷新，并且缓存有效，则退出
if (!$is_force_refresh && file_exists($cacheFile) && (time() - filemtime($cacheFile)) < $cacheTimeInSeconds) {
    // 缓存命中 (Cache Hit)
    // 脚本立即退出。Apache 会提供现有的 file_list.json。
    header('Content-Type: application/javascript');
    echo '// Cache hit, scan skipped.';
    exit;
}

// ---------------------------------------------------------------------
// --- 2. 缓存未命中 (Cache Miss) 或过期 ---
// (如果 $is_force_refresh 为 true, 代码将直接从这里开始执行)
// ...

/**
 * 辅助函数：格式化文件大小
 * @param int $bytes 文件大小 (字节)
 * @return string 格式化后的字符串 (例如 "1.2 MB")
 */
function formatBytes($bytes) {
    if ($bytes <= 0) return '0 B';
    $units = ['B', 'KB', 'MB', 'GB', 'TB'];
    $i = floor(log($bytes, 1024));
    return round($bytes / pow(1024, $i), 2) . ' ' . $units[$i];
}

/**
 * 核心函数：递归扫描目录
 * @param string $dir 当前扫描的目录路径
 * @return array 文件和文件夹的结构化数组
 */
function scanDirectory($dir) {
    global $scanDirectory, $exclude;
    
    $result = [];
    
    if (!is_readable($dir)) {
        return [];
    }

    $items = scandir($dir);
    if ($items === false) {
        return [];
    }

    foreach ($items as $item) {
        if (in_array($item, $exclude)) {
            continue;
        }

        $path = $dir . DIRECTORY_SEPARATOR . $item;
        $relativePath = ltrim(str_replace(DIRECTORY_SEPARATOR, '/', $path), './');

        if (is_dir($path)) {
            $result[] = [
                'name' => $item,
                'type' => 'folder',
                'path' => $relativePath,
                'files' => scanDirectory($path)
            ];
        } else {
            $result[] = [
                'name' => $item,
                'type' => 'file',
                'path' => $relativePath,
                'size' => formatBytes(filesize($path))
            ];
        }
    }
    
    usort($result, function($a, $b) {
        if ($a['type'] == 'folder' && $b['type'] == 'file') {
            return -1;
        }
        if ($a['type'] == 'file' && $b['type'] == 'folder') {
            return 1;
        }
        return strcmp($a['name'], $b['name']);
    });

    return $result;
}

// ---------------------------------------------------------------------
// --- 3. 执行扫描并写入缓存 ---

set_time_limit(300); // 5 分钟

$fileTree = scanDirectory($scanDirectory);

$output = [
    'name' => 'Downloads',
    'type' => 'folder',
    'path' => 'downloads',
    'files' => $fileTree
];

file_put_contents($cacheFile, json_encode($output, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));

// ---------------------------------------------------------------------
// --- 4. 告知前端 (本次请求) ---
// 无论是常规扫描还是强制刷新，
// 既然已经生成了新的 JSON，就直接将其返回给发起请求的 JS。
// (V1.0 的 fetch('scan.php') 会忽略这个返回)
// (V1.1 的 强制刷新按钮 会 "使用" 这个返回)

header('Content-Type: application/json; charset=utf-8');
echo json_encode($output, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

?>