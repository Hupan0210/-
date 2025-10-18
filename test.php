<?php
// 设为纯文本，防止 HTML 干扰
header('Content-Type: text/plain; charset=utf-8');

echo "--- 服务器环境诊断脚本 ---\n";
echo "--- 检查 'scan.php' 的运行条件 ---\n\n";

$errorCount = 0;

// --- 1. 检查 PHP 版本 ---
if (version_compare(phpversion(), '7.0.0', '>=')) {
    echo "[OK] PHP 版本: " . phpversion() . " (满足要求)\n";
} else {
    echo "[WARN] PHP 版本: " . phpversion() . " (过低, 推荐 7.0+)\n";
    $errorCount++;
}

// --- 2. 检查 JSON 模块 ---
if (function_exists('json_encode')) {
    echo "[OK] JSON 模块已加载。\n";
} else {
    echo "[FAIL] 关键错误: JSON 模块未加载！ 'scan.php' 无法工作。\n";
    $errorCount++;
}

// --- 3. 检查 'downloads' 目录 (读取权限) ---
$download_dir = './downloads';
if (file_exists($download_dir) && is_dir($download_dir)) {
    if (is_readable($download_dir)) {
        echo "[OK] 'downloads' 目录存在且可读取。\n";
        
        // 尝试扫描
        if (($files = @scandir($download_dir)) !== false) {
             echo "[OK] 成功扫描 'downloads' 目录 (发现 " . (count($files) - 2) . " 个项目)。\n";
        } else {
            echo "[WARN] 'downloads' 目录可读, 但 'scandir' 失败 (可能是 open_basedir 限制)。\n";
            $errorCount++;
        }
    } else {
        echo "[FAIL] 关键错误: 'downloads' 目录无法读取！ (scan.php 无法扫描文件)\n";
        echo "       -> 请在 DirectAdmin 中检查 'downloads' 文件夹的权限 (应为 755)。\n";
        $errorCount++;
    }
} else {
    echo "[FAIL] 关键错误: 'downloads' 目录不存在！\n";
    echo "       -> 请确保您在根目录创建了 'downloads' 文件夹。\n";
    $errorCount++;
}

// --- 4. 检查当前目录 (写入权限) ---
$current_dir = '.'; // '.' 代表当前目录 (即 public_html)
if (is_writable($current_dir)) {
    echo "[OK] 当前目录 ('.') 可写入 (scan.php 可以创建 file_list.json)。\n";
    
    // 尝试实际写入
    $test_file = 'temp_permission_test.tmp';
    if (@file_put_contents($test_file, 'test data') !== false) {
        echo "[OK] 成功写入并删除临时文件。\n";
        @unlink($test_file);
    } else {
        echo "[WARN] 'is_writable' 为 true, 但 'file_put_contents' 失败 (可能是 safe_mode 或其他限制)。\n";
        $errorCount++;
    }
} else {
    echo "[FAIL] 关键错误: 当前目录 ('.') 无法写入！\n";
    echo "       -> 'scan.php' 无法创建 'file_list.json' 缓存文件。\n";
    echo "       -> 请在 DirectAdmin 中将您的根目录 (例如 public_html) 权限设为 755。\n";
    $errorCount++;
}

// --- 总结 ---
echo "\n--- 诊断完毕 --- \n";
if ($errorCount == 0) {
    echo "✅ 恭喜！您的服务器环境似乎已准备就绪。 500 错误可能由 '.htaccess' 或资源限制引起。\n";
} else {
    echo "❌ 发现 ${errorCount} 个关键问题。请根据上面的 [FAIL] 提示进行修复。\n";
}
?>