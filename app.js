/* ---------------------------------- */
/* Project: Apple-Style Download Site
/* Component: app.js (V1.0)
/* ---------------------------------- */

// DOM 元素引用
const fileContainer = document.getElementById('file-container');
const breadcrumbsContainer = document.getElementById('breadcrumbs');
const searchInput = document.getElementById('search-input');
const loadingIndicator = document.getElementById('loading');
const errorIndicator = document.getElementById('error');
const noResultsIndicator = document.getElementById('no-results');
const refreshButton = document.getElementById('refresh-button');

// 全局状态
let fullFileTree = null;
let currentPath = [];
let currentSearchQuery = '';

/**
 * 启动应用
 */
async function initApp() {
    // 1. 异步触发一次常规的 (非强制) 缓存检查
    fetch('scan.php').catch(error => console.error('Background scan trigger failed:', error));

    // 2. 立即获取 "当前" 的 file_list.json 来渲染页面
    try {
        const response = await fetch(`file_list.json?v=${Date.now()}`, {
            cache: 'no-cache'
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        fullFileTree = await response.json();

        loadingIndicator.style.display = 'none';
        renderCurrentView(); // 渲染根目录

    } catch (err) {
        console.error('Failed to load file list:', err);
        loadingIndicator.style.display = 'none';
        errorIndicator.style.display = 'block';
    }
}

/**
 * 处理强制刷新
 */
async function handleForceRefresh() {
    refreshButton.disabled = true;
    refreshButton.classList.add('is-refreshing'); // 开始旋转
    searchInput.value = '';
    currentSearchQuery = '';

    try {
        // 1. 调用 scan.php 并强制刷新
        const response = await fetch(`scan.php?force=true&t=${Date.now()}`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        // 2. 直接使用返回的新 JSON
        const newTree = await response.json();

        // 3. 更新全局数据并重新渲染
        fullFileTree = newTree;
        currentPath = []; // 刷新后回到根目录
        renderCurrentView(); // 使用新数据重新渲染

        // 4. (可选) 给用户一个视觉反馈
        refreshButton.innerText = '✅';
        setTimeout(() => {
            refreshButton.innerText = '🔄';
        }, 1500);

    } catch (err) {
        console.error('Failed to force refresh:', err);
        refreshButton.innerText = '❌';
        alert('刷新失败！请检查控制台获取详情，或确认 scan.php 可运行。');
        setTimeout(() => {
            refreshButton.innerText = '🔄';
        }, 2000);
    } finally {
        // 5. 恢复按钮
        refreshButton.disabled = false;
        refreshButton.classList.remove('is-refreshing'); // 停止旋转
    }
}

/**
 * 根据当前路径 (currentPath) 和搜索词 (currentSearchQuery) 渲染视图
 */
function renderCurrentView() {
    fileContainer.innerHTML = ''; // 清空列表
    noResultsIndicator.style.display = 'none';

    let itemsToShow = [];

    if (currentSearchQuery) {
        itemsToShow = searchFiles(fullFileTree, currentSearchQuery);
        renderBreadcrumbs(true);
    } else {
        itemsToShow = getCurrentFolderFiles();
        renderBreadcrumbs(false);
    }

    if (itemsToShow.length === 0) {
        if (currentSearchQuery) {
            noResultsIndicator.style.display = 'block';
        }
    } else {
        itemsToShow.forEach(item => {
            fileContainer.appendChild(createFileItemElement(item));
        });
    }
}

/**
 * 获取当前路径下的文件/文件夹对象
 */
function getCurrentFolderFiles() {
    let currentLevel = fullFileTree;
    // 确保 fullFileTree 已加载
    if (!currentLevel) {
        console.error("File tree is not loaded yet.");
        return [];
    }
    for (const folderName of currentPath) {
        const nextLevel = currentLevel.files.find(item => item.type === 'folder' && item.name === folderName);
        if (nextLevel) {
            currentLevel = nextLevel;
        } else {
            console.error('Invalid path:', currentPath);
            currentPath = [];
            return fullFileTree.files;
        }
    }
    return currentLevel.files;
}

/**
 * 递归搜索文件
 */
function searchFiles(folderNode, query) {
    let results = [];
    const lowerQuery = query.toLowerCase();

    // 确保 folderNode.files 存在
    if (!folderNode || !folderNode.files) {
        return [];
    }

    for (const item of folderNode.files) {
        const lowerName = item.name.toLowerCase();

        if (item.type === 'folder') {
            if (lowerName.includes(lowerQuery)) {
                results.push(item);
            }
            results = results.concat(searchFiles(item, query));
        } else {
            if (lowerName.includes(lowerQuery)) {
                results.push(item);
            }
        }
    }
    return results;
}


/**
 * 创建单个文件/文件夹的 DOM 元素
 */
function createFileItemElement(item) {
    const itemEl = document.createElement('div');
    itemEl.className = `file-item ${item.type === 'folder' ? 'is-folder' : 'is-file'}`;

    if (item.type === 'folder') {
        itemEl.innerHTML = `
            <span class="file-icon">📁</span>
            <span class="file-name">${item.name}</span>
            <span class="file-size"></span>
            <span class="download-button" style="visibility: hidden;"></span>
        `;
        itemEl.addEventListener('click', () => navigateToFolder(item.name));
    } else {
        itemEl.innerHTML = `
            <span class="file-icon">${getFileIcon(item.name)}</span>
            <span class="file-name">${item.name}</span>
            <span class="file-size">${item.size}</span>
            <a href="${item.path}" class="download-button" download>
                <span>⬇️</span> 下载
            </a>
        `;
    }
    return itemEl;
}

/**
 * 🧩 极限版：根据文件扩展名返回 Emoji 图标
 * 覆盖常见文档、音频视频、图片、压缩包、脚本、配置、字体、数据库、设计稿、备份等类型
 */
function getFileIcon(filename) {
    const ext = filename.split('.').pop().toLowerCase();

    switch (ext) {
        // 📦 压缩包与镜像
        case 'zip': case 'rar': case '7z': case 'tar': case 'gz': case 'bz2':
        case 'xz': case 'iso': case 'img': return '📦';

        // 💾 系统 / 可执行 / 安装包
        case 'exe': case 'msi': case 'bat': case 'cmd': return '⚙️';
        case 'dmg': case 'pkg': case 'deb': case 'rpm': return '💿';
        case 'apk': case 'ipa': return '📱';
        case 'bin': case 'dat': return '💾';
        case 'dll': case 'sys': return '🧩';

        // 📄 文档类
        case 'pdf': return '📕';
        case 'doc': case 'docx': case 'rtf': case 'odt': return '📄';
        case 'xls': case 'xlsx': case 'csv': case 'ods': return '📊';
        case 'ppt': case 'pptx': case 'odp': return '📽️';
        case 'txt': case 'md': case 'log': case 'nfo': return '📝';

        // 🌐 网页/网络文件
        case 'html': case 'htm': case 'xhtml': return '🌐';
        case 'css': return '🎨';
        case 'js': case 'mjs': return '📜';
        case 'json': case 'yaml': case 'yml': case 'xml': case 'toml': case 'ini': return '⚙️';
        case 'php': return '🐘';
        case 'py': return '🐍';
        case 'rb': return '💎';
        case 'java': return '☕';
        case 'c': case 'cpp': case 'h': case 'hpp': case 'cs': return '💻';
        case 'sh': case 'bash': case 'zsh': return '🧮';
        case 'sql': case 'db': case 'sqlite': return '🗄️';

        // 🎵 音频
        case 'mp3': case 'wav': case 'flac': case 'aac': case 'ogg': case 'm4a': case 'wma': return '🎵';

        // 🎞️ 视频
        case 'mp4': case 'mkv': case 'mov': case 'avi': case 'wmv': case 'flv': case 'webm': case '3gp': return '🎬';

        // 🖼️ 图片与图像
        case 'jpg': case 'jpeg': case 'png': case 'gif': case 'bmp': case 'svg':
        case 'webp': case 'tiff': case 'ico': case 'heic': return '🖼️';

        // 🎨 设计稿与素材
        case 'psd': case 'ai': case 'xd': case 'fig': case 'sketch': return '🎨';
        case 'ttf': case 'otf': case 'woff': case 'woff2': return '🔤';
        case 'blend': case 'fbx': case 'obj': case 'stl': return '🧱';

        // ☁️ 云 / 备份 / 镜像
        case 'bak': case 'backup': case 'tmp': case 'old': return '🕰️';
        case 'cloud': case 'sync': case 'gdrive': return '☁️';

        // 🤖 AI / 数据模型
        case 'pt': case 'pth': case 'ckpt': case 'onnx': case 'h5': case 'pb': return '🤖';
        case 'ipynb': return '📓';

        // 🧾 财务与表格
        case 'invoice': case 'bill': case 'xlsm': return '🧾';

        // 📚 压缩文档合集
        case 'cbz': case 'cbr': case 'epub': case 'mobi': case 'azw3': return '📚';

        // 🗃️ 其他归档类
        case 'torrent': return '🧲';
        case 'url': case 'webloc': return '🔗';
        case 'crdownload': case 'part': return '⌛';
        case 'sig': case 'pem': case 'crt': case 'key': return '🔐';

        // 🪣 系统文件夹或未知
        case 'folder': return '📁';
        default: return '📎';
    }
}


/**
 * 渲染面包屑导航
 */
function renderBreadcrumbs(isSearch) {
    breadcrumbsContainer.innerHTML = '';

    const rootLink = document.createElement('a');
    rootLink.href = '#';
    rootLink.innerText = '所有文件';
    rootLink.addEventListener('click', (e) => {
        e.preventDefault();
        currentPath = [];
        currentSearchQuery = '';
        searchInput.value = '';
        renderCurrentView();
    });
    breadcrumbsContainer.appendChild(rootLink);

    if (isSearch) {
        const separator = document.createElement('span');
        separator.innerText = '›';
        breadcrumbsContainer.appendChild(separator);

        const searchCrumb = document.createElement('strong');
        searchCrumb.innerText = `搜索: "${currentSearchQuery}"`;
        breadcrumbsContainer.appendChild(searchCrumb);

    } else {
        let pathAccumulator = [];
        currentPath.forEach((folderName) => {
            pathAccumulator.push(folderName);
            const currentPathSnapshot = [...pathAccumulator];

            const separator = document.createElement('span');
            separator.innerText = '›';
            breadcrumbsContainer.appendChild(separator);

            const folderLink = document.createElement('a');
            folderLink.href = '#';
            folderLink.innerText = folderName;
            folderLink.addEventListener('click', (e) => {
                e.preventDefault();
                currentPath = currentPathSnapshot;
                renderCurrentView();
            });
            breadcrumbsContainer.appendChild(folderLink);
        });
    }
}

/**
 * 导航到子文件夹
 */
function navigateToFolder(folderName) {
    currentPath.push(folderName);
    renderCurrentView();
}

// ----------------------------------
// 事件监听器
// ----------------------------------

searchInput.addEventListener('input', (e) => {
    currentSearchQuery = e.target.value;
    if (!currentSearchQuery) {
        currentPath = [];
    }
    renderCurrentView();
});

refreshButton.addEventListener('click', handleForceRefresh);


// 启动应用
initApp();