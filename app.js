var tabs = JSON.parse(localStorage.getItem('url_extractor_tabs') || '[{"id":"general","name":"カテゴリー1","active":true}]');
var activeTab = tabs.find(function(tab) { return tab.active; }) || tabs[0];
var rows = JSON.parse(localStorage.getItem('url_extractor_data') || '[]');

// ドラッグ&ドロップ用の変数
var draggedRowId = null;
var dragOverRowId = null;

// タブドラッグ&ドロップ用の変数
var draggedTabId = null;

// テーマ管理
var currentTheme = localStorage.getItem('theme') || 'light';

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function formatDateForInput(dateStr) {
    if (!dateStr) return '';
    
    // 日本語形式（2024/12/25など）をYYYY-MM-DD形式に変換
    if (dateStr.match(/^\d{4}\/\d{1,2}\/\d{1,2}$/)) {
        var parts = dateStr.split('/');
        return parts[0] + '-' + parts[1].padStart(2, '0') + '-' + parts[2].padStart(2, '0');
    }
    
    // 既にYYYY-MM-DD形式の場合はそのまま
    if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
        return dateStr;
    }
    
    return '';
}

function formatDateForDisplay(dateStr) {
    if (!dateStr) return '';
    
    // YYYY-MM-DD形式を日本語形式（YYYY/M/D）に変換
    if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
        var parts = dateStr.split('-');
        return parts[0] + '/' + parseInt(parts[1]) + '/' + parseInt(parts[2]);
    }
    
    return dateStr;
}

function addTab() {
    var input = document.getElementById('newTabInput');
    var name = input.value.trim();
    if (!name) return;
    
    var newTab = {
        id: generateId(),
        name: name,
        active: false
    };
    
    tabs.push(newTab);
    localStorage.setItem('url_extractor_tabs', JSON.stringify(tabs));
    input.value = '';
    renderTabs();
}

function switchTab(tabId) {
    tabs = tabs.map(function(tab) {
        return {
            id: tab.id,
            name: tab.name,
            active: tab.id === tabId
        };
    });
    activeTab = tabs.find(function(tab) { return tab.id === tabId; });
    localStorage.setItem('url_extractor_tabs', JSON.stringify(tabs));
    renderTabs();
    renderTable();
}

function deleteTab(tabId) {
    if (tabs.length <= 1) {
        alert('最低1つのタブは必要です');
        return;
    }
    
    // 削除確認
    var tab = tabs.find(function(tab) { return tab.id === tabId; });
    var tabName = tab ? tab.name : 'タブ';
    if (!confirm('「' + tabName + '」タブとそのデータを削除しますか？')) {
        return;
    }
    
    tabs = tabs.filter(function(tab) { return tab.id !== tabId; });
    
    // 削除されたタブがアクティブだった場合、最初のタブをアクティブにする
    if (activeTab.id === tabId) {
        tabs[0].active = true;
        activeTab = tabs[0];
    }
    
    // そのタブのデータも削除
    rows = rows.filter(function(row) { return row.category !== tabId; });
    
    localStorage.setItem('url_extractor_tabs', JSON.stringify(tabs));
    localStorage.setItem('url_extractor_data', JSON.stringify(rows));
    renderTabs();
    renderTable();
}

function editTabName(tabId) {
    var tab = tabs.find(function(t) { return t.id === tabId; });
    var newName = prompt('新しいタブ名を入力してください:', tab.name);
    if (newName && newName.trim()) {
        tabs = tabs.map(function(t) {
            if (t.id === tabId) {
                return {
                    id: t.id,
                    name: newName.trim(),
                    active: t.active
                };
            }
            return t;
        });
        if (activeTab.id === tabId) {
            activeTab.name = newName.trim();
        }
        localStorage.setItem('url_extractor_tabs', JSON.stringify(tabs));
        renderTabs();
    }
}

function renderTabs() {
    var container = document.getElementById('tabContainer');
    container.innerHTML = tabs.map(function(tab, index) { 
        return '<div class="flex items-center" draggable="true" ondragstart="handleTabDragStart(event, \'' + tab.id + '\')" ondragend="handleTabDragEnd(event)" ondragover="handleTabDragOver(event, \'' + tab.id + '\')" ondrop="handleTabDrop(event, \'' + tab.id + '\')">' +
        '<div class="drag-handle text-gray-400 hover:text-gray-600 text-xs cursor-grab mr-1">⋮</div>' +
        '<button onclick="switchTab(\'' + tab.id + '\')" class="px-4 py-2 text-sm font-medium rounded-t-lg ' + 
        (tab.active ? 'bg-blue-600 text-white' : 'tab-inactive') + '">' +
        tab.name +
        '</button>' +
        '<button onclick="editTabName(\'' + tab.id + '\')" class="ml-1 text-blue-500 hover:text-blue-700 text-xs" title="タブ名を編集">✎</button>' +
        '<button onclick="deleteTab(\'' + tab.id + '\')" class="ml-1 text-red-500 hover:text-red-700 text-xs" title="タブを削除">✕</button>' +
        '</div>';
    }).join('');
}

function addUrl() {
    var urlInput = document.getElementById('urlInput');
    var url = urlInput.value.trim();
    
    if (!url) return;
    
    // ローディング表示
    var addButton = document.getElementById('addButton');
    var originalText = addButton.textContent;
    addButton.textContent = '抽出中...';
    addButton.disabled = true;
    
    // XMLHttpRequestを使用
    var xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/extract', true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    
    xhr.onreadystatechange = function() {
        if (xhr.readyState === 4) {
            addButton.textContent = originalText;
            addButton.disabled = false;
            
            var newRow;
            if (xhr.status === 200) {
                try {
                    var data = JSON.parse(xhr.responseText);
                    newRow = {
                        id: generateId(),
                        url: url,
                        name: data.name || 'タイトル不明',
                        date: data.date || formatDateForDisplay(new Date().toISOString().split('T')[0]),
                        price: data.price || 0,
                        enabled: true,
                        category: activeTab.id
                    };
                } catch (e) {
                    console.error('JSON解析エラー:', e);
                    newRow = {
                        id: generateId(),
                        url: url,
                        name: 'エラー: 抽出失敗',
                        date: formatDateForDisplay(new Date().toISOString().split('T')[0]),
                        price: 0,
                        enabled: true,
                        category: activeTab.id
                    };
                }
            } else {
                console.error('API呼び出しエラー:', xhr.status);
                newRow = {
                    id: generateId(),
                    url: url,
                    name: 'エラー: 抽出失敗',
                    date: formatDateForDisplay(new Date().toISOString().split('T')[0]),
                    price: 0,
                    enabled: true,
                    category: activeTab.id
                };
            }
            
            rows.push(newRow);
            localStorage.setItem('url_extractor_data', JSON.stringify(rows));
            urlInput.value = '';
            renderTable();
        }
    };
    
    xhr.send(JSON.stringify({ url: url }));
}

function toggleEnabled(id) {
    rows = rows.map(function(row) {
        if (row.id === id) {
            var newRow = {};
            for (var key in row) {
                newRow[key] = row[key];
            }
            newRow.enabled = !row.enabled;
            return newRow;
        }
        return row;
    });
    localStorage.setItem('url_extractor_data', JSON.stringify(rows));
    renderTable();
}

function updateField(id, field, value) {
    rows = rows.map(function(row) {
        if (row.id === id) {
            var newRow = {};
            for (var key in row) {
                newRow[key] = row[key];
            }
            if (field === 'price') {
                // カンマを除去してから数値に変換
                var numericValue = value.replace(/,/g, '');
                newRow[field] = parseInt(numericValue) || 0;
            } else {
                newRow[field] = value;
            }
            return newRow;
        }
        return row;
    });
    localStorage.setItem('url_extractor_data', JSON.stringify(rows));
    renderTable();
}

function updateDateField(id, dateValue) {
    var displayDate = formatDateForDisplay(dateValue);
    rows = rows.map(function(row) {
        if (row.id === id) {
            var newRow = {};
            for (var key in row) {
                newRow[key] = row[key];
            }
            newRow.date = displayDate;
            return newRow;
        }
        return row;
    });
    localStorage.setItem('url_extractor_data', JSON.stringify(rows));
    renderTable();
}

function deleteRow(id) {
    rows = rows.filter(function(row) { return row.id !== id; });
    localStorage.setItem('url_extractor_data', JSON.stringify(rows));
    renderTable();
}

function moveRowUp(id) {
    var filteredRows = rows.filter(function(row) { return row.category === activeTab.id; });
    var currentIndex = filteredRows.findIndex(function(row) { return row.id === id; });
    
    if (currentIndex <= 0) return; // 既に最上位または見つからない
    
    // 全体のrowsから該当する行のインデックスを見つける
    var globalCurrentIndex = rows.findIndex(function(row) { return row.id === id; });
    var globalPrevIndex = rows.findIndex(function(row) { return row.id === filteredRows[currentIndex - 1].id; });
    
    // 位置を交換
    var temp = rows[globalCurrentIndex];
    rows[globalCurrentIndex] = rows[globalPrevIndex];
    rows[globalPrevIndex] = temp;
    
    localStorage.setItem('url_extractor_data', JSON.stringify(rows));
    renderTable();
}

function moveRowDown(id) {
    var filteredRows = rows.filter(function(row) { return row.category === activeTab.id; });
    var currentIndex = filteredRows.findIndex(function(row) { return row.id === id; });
    
    if (currentIndex < 0 || currentIndex >= filteredRows.length - 1) return; // 既に最下位または見つからない
    
    // 全体のrowsから該当する行のインデックスを見つける
    var globalCurrentIndex = rows.findIndex(function(row) { return row.id === id; });
    var globalNextIndex = rows.findIndex(function(row) { return row.id === filteredRows[currentIndex + 1].id; });
    
    // 位置を交換
    var temp = rows[globalCurrentIndex];
    rows[globalCurrentIndex] = rows[globalNextIndex];
    rows[globalNextIndex] = temp;
    
    localStorage.setItem('url_extractor_data', JSON.stringify(rows));
    renderTable();
}

// ドラッグ&ドロップ機能
function handleDragStart(e, rowId) {
    draggedRowId = rowId;
    e.target.closest('tr').classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', e.target.closest('tr').outerHTML);
}

function handleDragEnd(e) {
    e.target.closest('tr').classList.remove('dragging');
    draggedRowId = null;
    
    // すべてのドロップインジケーターを削除
    var allRows = document.querySelectorAll('#tableBody tr');
    for (var i = 0; i < allRows.length; i++) {
        allRows[i].classList.remove('drop-indicator');
    }
}

function handleDragOver(e, rowId) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    
    if (draggedRowId === rowId) return;
    
    // ドロップインジケーターを表示
    var allRows = document.querySelectorAll('#tableBody tr');
    for (var i = 0; i < allRows.length; i++) {
        allRows[i].classList.remove('drop-indicator');
    }
    e.target.closest('tr').classList.add('drop-indicator');
}

function handleDrop(e, targetRowId) {
    e.preventDefault();
    
    if (!draggedRowId || draggedRowId === targetRowId) return;
    
    var filteredRows = rows.filter(function(row) { return row.category === activeTab.id; });
    var draggedIndex = filteredRows.findIndex(function(row) { return row.id === draggedRowId; });
    var targetIndex = filteredRows.findIndex(function(row) { return row.id === targetRowId; });
    
    if (draggedIndex === -1 || targetIndex === -1) return;
    
    // 全体のrowsから該当する行のインデックスを見つける
    var globalDraggedIndex = rows.findIndex(function(row) { return row.id === draggedRowId; });
    var globalTargetIndex = rows.findIndex(function(row) { return row.id === targetRowId; });
    
    // 行を移動
    var draggedRow = rows[globalDraggedIndex];
    rows.splice(globalDraggedIndex, 1);
    
    // 新しいターゲットインデックスを計算
    var newGlobalTargetIndex = rows.findIndex(function(row) { return row.id === targetRowId; });
    if (globalDraggedIndex < globalTargetIndex) {
        rows.splice(newGlobalTargetIndex + 1, 0, draggedRow);
    } else {
        rows.splice(newGlobalTargetIndex, 0, draggedRow);
    }
    
    localStorage.setItem('url_extractor_data', JSON.stringify(rows));
    renderTable();
    
    // ドロップインジケーターを削除
    e.target.closest('tr').classList.remove('drop-indicator');
}

function resetCurrentTab() {
    if (!confirm('現在のタブ「' + activeTab.name + '」の全てのデータを削除しますか？この操作は元に戻せません。')) {
        return;
    }
    
    // 現在のタブのデータのみ削除
    rows = rows.filter(function(row) { return row.category !== activeTab.id; });
    localStorage.setItem('url_extractor_data', JSON.stringify(rows));
    renderTable();
}

function renderTable() {
    var tbody = document.getElementById('tableBody');
    var totalElement = document.getElementById('totalAmount');
    var countElement = document.getElementById('enabledCount');
    
    // 現在のタブに属するデータをフィルタリング
    var filteredRows = rows.filter(function(row) { return row.category === activeTab.id; });
    
    if (filteredRows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="px-6 py-4 text-center text-gray-500">URLを追加してください</td></tr>';
    } else {
        tbody.innerHTML = filteredRows.map(function(row, index) { 
            return '<tr ondragover="handleDragOver(event, \'' + row.id + '\')" ondrop="handleDrop(event, \'' + row.id + '\')">' +
            '<td class="px-6 py-4 text-center col-order">' +
                '<div class="flex items-center justify-center gap-2">' +
                    '<span class="order-number text-sm">' + (index + 1) + '</span>' +
                    '<div class="drag-handle text-gray-400 hover:text-gray-600 text-lg cursor-grab" draggable="true" ondragstart="handleDragStart(event, \'' + row.id + '\')" ondragend="handleDragEnd(event)">⋮⋮</div>' +
                '</div>' +
            '</td>' +
            '<td class="px-6 py-4 col-name"><input type="text" value="' + (row.name || '') + '" onchange="updateField(\'' + row.id + '\',\'name\',this.value)" class="w-full border-none focus:outline-none"></td>' +
            '<td class="px-6 py-4 col-date"><input type="date" value="' + (formatDateForInput(row.date) || '') + '" onchange="updateDateField(\'' + row.id + '\',this.value)" class="w-full border-none focus:outline-none"></td>' +
            '<td class="px-6 py-4 col-price"><input type="text" value="' + ((row.price || 0).toLocaleString()) + '" onchange="updateField(\'' + row.id + '\',\'price\',this.value)" class="w-full border-none focus:outline-none"></td>' +
            '<td class="px-6 py-4 col-url"><a href="' + row.url + '" target="_blank" class="text-blue-600 hover:text-blue-800 text-xl">🔗</a></td>' +
            '<td class="px-6 py-4 col-delete"><button onclick="deleteRow(\'' + row.id + '\')" class="text-red-600 hover:text-red-800 text-sm">🗑️</button></td>' +
            '<td class="px-6 py-4 col-enabled"><input type="checkbox" ' + (row.enabled ? 'checked' : '') + ' onchange="toggleEnabled(\'' + row.id + '\')" class="h-4 w-4 text-blue-600"></td>' +
            '</tr>';
        }).join('');
    }
    
    // 合計は表示中のタブのデータのみ計算
    var enabledRows = filteredRows.filter(function(row) { return row.enabled && row.price; });
    var total = enabledRows.reduce(function(sum, row) { return sum + (row.price || 0); }, 0);
    
    totalElement.textContent = total.toLocaleString();
    countElement.textContent = enabledRows.length;
}

// CSV出力機能
function exportCSV() {
    var filteredRows = rows.filter(function(row) { return row.category === activeTab.id; });
    if (filteredRows.length === 0) {
        alert('出力するデータがありません');
        return;
    }
    
    var csvContent = '\uFEFF'; // BOM（UTF-8）
    csvContent += '商品名・イベント名,日程,金額,URL,有効\n';
    
    filteredRows.forEach(function(row) {
        var line = [
            '"' + (row.name || '').replace(/"/g, '""') + '"',
            '"' + (row.date || '').replace(/"/g, '""') + '"',
            row.price || 0,
            '"' + (row.url || '').replace(/"/g, '""') + '"',
            row.enabled ? '有効' : '無効'
        ].join(',');
        csvContent += line + '\n';
    });
    
    var blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = activeTab.name + '_データ_' + new Date().toISOString().split('T')[0] + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// CSVインポート機能
function importCSV(event) {
    var file = event.target.files[0];
    if (!file) return;
    
    var reader = new FileReader();
    reader.onload = function(e) {
        try {
            var csv = e.target.result;
            var lines = csv.split('\n');
            var importedRows = [];
            
            // ヘッダー行をスキップ
            for (var i = 1; i < lines.length; i++) {
                var line = lines[i].trim();
                if (!line) continue;
                
                var columns = parseCSVLine(line);
                if (columns.length >= 4) {
                    var newRow = {
                        id: generateId(),
                        name: columns[0] || '',
                        date: columns[1] || '',
                        price: parseInt(columns[2]) || 0,
                        url: columns[3] || '',
                        enabled: columns[4] === '有効',
                        category: activeTab.id
                    };
                    importedRows.push(newRow);
                }
            }
            
            if (importedRows.length > 0) {
                rows = rows.concat(importedRows);
                localStorage.setItem('url_extractor_data', JSON.stringify(rows));
                renderTable();
                alert(importedRows.length + '件のデータをインポートしました');
            } else {
                alert('インポートできるデータが見つかりませんでした');
            }
        } catch (error) {
            alert('CSVファイルの読み込みに失敗しました: ' + error.message);
        }
        
        // ファイル入力をリセット
        event.target.value = '';
    };
    reader.readAsText(file, 'UTF-8');
}

// CSV行解析関数
function parseCSVLine(line) {
    var result = [];
    var current = '';
    var inQuotes = false;
    
    for (var i = 0; i < line.length; i++) {
        var char = line[i];
        if (char === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current);
    return result;
}

// ローカルファイル保存機能
function saveToFile() {
    var data = {
        tabs: tabs,
        rows: rows,
        exportDate: new Date().toISOString()
    };
    
    var jsonContent = JSON.stringify(data, null, 2);
    var blob = new Blob([jsonContent], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'url_extractor_backup_' + new Date().toISOString().split('T')[0] + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ローカルファイル読込機能
function loadFromFile(event) {
    var file = event.target.files[0];
    if (!file) return;
    
    if (!confirm('現在のデータが上書きされます。続行しますか？')) {
        event.target.value = '';
        return;
    }
    
    var reader = new FileReader();
    reader.onload = function(e) {
        try {
            var data = JSON.parse(e.target.result);
            
            if (data.tabs && data.rows) {
                tabs = data.tabs;
                rows = data.rows;
                activeTab = tabs.find(function(tab) { return tab.active; }) || tabs[0];
                
                localStorage.setItem('url_extractor_tabs', JSON.stringify(tabs));
                localStorage.setItem('url_extractor_data', JSON.stringify(rows));
                
                renderTabs();
                renderTable();
                
                alert('データを正常に読み込みました');
            } else {
                alert('無効なファイル形式です');
            }
        } catch (error) {
            alert('ファイルの読み込みに失敗しました: ' + error.message);
        }
        
        // ファイル入力をリセット
        event.target.value = '';
    };
    reader.readAsText(file, 'UTF-8');
}

// Enterキーでタブ追加
document.getElementById('newTabInput').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        addTab();
    }
});

// 初期表示
renderTabs();
renderTable();

document.getElementById('urlInput').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        addUrl();
    }
});

// テーマ切り替え機能
function toggleTheme() {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    applyTheme();
    localStorage.setItem('theme', currentTheme);
}

function applyTheme() {
    var body = document.body;
    var sunIcon = document.getElementById('sunIcon');
    var moonIcon = document.getElementById('moonIcon');
    
    if (currentTheme === 'dark') {
        body.classList.add('dark');
        sunIcon.style.display = 'block';  // ダークモード時に太陽表示
        moonIcon.style.display = 'none';
    } else {
        body.classList.remove('dark');
        sunIcon.style.display = 'none';
        moonIcon.style.display = 'block';  // ライトモード時に月表示
    }
}

// 初期テーマを適用
applyTheme();

// 全タブ一括操作機能
function exportAllTabs() {
    if (rows.length === 0) {
        alert('出力するデータがありません');
        return;
    }
    
    var csvContent = '\uFEFF'; // BOM（UTF-8）
    csvContent += 'タブ名,商品名・イベント名,日程,金額,URL,有効\n';
    
    rows.forEach(function(row) {
        var tabName = tabs.find(function(tab) { return tab.id === row.category; });
        var line = [
            '"' + (tabName ? tabName.name : 'Unknown').replace(/"/g, '""') + '"',
            '"' + (row.name || '').replace(/"/g, '""') + '"',
            '"' + (row.date || '').replace(/"/g, '""') + '"',
            row.price || 0,
            '"' + (row.url || '').replace(/"/g, '""') + '"',
            row.enabled ? '有効' : '無効'
        ].join(',');
        csvContent += line + '\n';
    });
    
    var blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '全タブデータ_' + new Date().toISOString().split('T')[0] + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function importAllTabs(event) {
    var file = event.target.files[0];
    if (!file) return;
    
    if (!confirm('全タブデータを上書きします。既存のデータは削除されます。続行しますか？')) {
        event.target.value = '';
        return;
    }
    
    var reader = new FileReader();
    reader.onload = function(e) {
        try {
            var csv = e.target.result;
            var lines = csv.split('\n');
            var importedRows = [];
            var importedTabs = [];
            
            // ヘッダー行をスキップ
            for (var i = 1; i < lines.length; i++) {
                var line = lines[i].trim();
                if (!line) continue;
                
                var columns = parseCSVLine(line);
                if (columns.length >= 6) {
                    var tabName = columns[0] || '';
                    var existingTab = importedTabs.find(function(tab) { return tab.name === tabName; });
                    var tabId;
                    
                    if (existingTab) {
                        tabId = existingTab.id;
                    } else {
                        tabId = generateId();
                        importedTabs.push({
                            id: tabId,
                            name: tabName || 'インポートタブ',
                            active: importedTabs.length === 0
                        });
                    }
                    
                    var newRow = {
                        id: generateId(),
                        name: columns[1] || '',
                        date: columns[2] || '',
                        price: parseInt(columns[3]) || 0,
                        url: columns[4] || '',
                        enabled: columns[5] === '有効',
                        category: tabId
                    };
                    importedRows.push(newRow);
                }
            }
            
            if (importedRows.length > 0) {
                tabs = importedTabs;
                rows = importedRows;
                activeTab = tabs[0];
                
                localStorage.setItem('url_extractor_tabs', JSON.stringify(tabs));
                localStorage.setItem('url_extractor_data', JSON.stringify(rows));
                
                renderTabs();
                renderTable();
                alert(importedRows.length + '件のデータを' + importedTabs.length + 'つのタブにインポートしました');
            } else {
                alert('インポートできるデータが見つかりませんでした');
            }
        } catch (error) {
            alert('CSVファイルの読み込みに失敗しました: ' + error.message);
        }
        
        // ファイル入力をリセット
        event.target.value = '';
    };
    reader.readAsText(file, 'UTF-8');
}

function resetAllTabs() {
    if (!confirm('全てのタブとデータを削除しますか？この操作は元に戻せません。')) {
        return;
    }
    
    // 初期状態に戻す
    tabs = [{"id":"general","name":"カテゴリー1","active":true}];
    rows = [];
    activeTab = tabs[0];
    
    localStorage.setItem('url_extractor_tabs', JSON.stringify(tabs));
    localStorage.setItem('url_extractor_data', JSON.stringify(rows));
    
    renderTabs();
    renderTable();
    
    alert('全タブがリセットされました');
}

// タブドラッグ&ドロップ機能
function handleTabDragStart(e, tabId) {
    draggedTabId = tabId;
    e.dataTransfer.effectAllowed = 'move';
    e.target.closest('div').style.opacity = '0.5';
}

function handleTabDragEnd(e) {
    e.target.closest('div').style.opacity = '1';
    draggedTabId = null;
}

function handleTabDragOver(e, tabId) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    
    if (draggedTabId === tabId) return;
    
    var targetElement = e.target.closest('div');
    targetElement.style.borderLeft = '3px solid #3B82F6';
}

function handleTabDrop(e, targetTabId) {
    e.preventDefault();
    
    // ボーダーを削除
    var allTabs = document.querySelectorAll('#tabContainer > div');
    for (var i = 0; i < allTabs.length; i++) {
        allTabs[i].style.borderLeft = '';
    }
    
    if (!draggedTabId || draggedTabId === targetTabId) return;
    
    var draggedIndex = tabs.findIndex(function(tab) { return tab.id === draggedTabId; });
    var targetIndex = tabs.findIndex(function(tab) { return tab.id === targetTabId; });
    
    if (draggedIndex === -1 || targetIndex === -1) return;
    
    // タブの順序を入れ替え
    var draggedTab = tabs[draggedIndex];
    tabs.splice(draggedIndex, 1);
    tabs.splice(targetIndex, 0, draggedTab);
    
    localStorage.setItem('url_extractor_tabs', JSON.stringify(tabs));
    renderTabs();
}

// シェア機能
function shareOnX() {
    var url = encodeURIComponent(window.location.href);
    var text = encodeURIComponent('「かう？リスト」- URL から商品情報を抽出して予算管理ができる便利なツールです！');
    var shareUrl = 'https://twitter.com/intent/tweet?url=' + url + '&text=' + text + '&via=motoyoshi0107';
    window.open(shareUrl, '_blank', 'width=550,height=420');
    return false;
}

function shareOnLine() {
    var url = encodeURIComponent(window.location.href);
    var shareUrl = 'https://social-plugins.line.me/lineit/share?url=' + url;
    window.open(shareUrl, '_blank', 'width=500,height=500');
    return false;
}

// ヘルプ機能
var helpTimeout;

function showHelp() {
    clearTimeout(helpTimeout);
    var tooltip = document.getElementById('helpTooltip');
    tooltip.classList.add('show');
}

function hideHelp() {
    helpTimeout = setTimeout(function() {
        var tooltip = document.getElementById('helpTooltip');
        tooltip.classList.remove('show');
    }, 300);
}

function toggleHelp() {
    var tooltip = document.getElementById('helpTooltip');
    if (tooltip.classList.contains('show')) {
        tooltip.classList.remove('show');
    } else {
        tooltip.classList.add('show');
        // スマホの場合は3秒後に自動で閉じる
        if (window.innerWidth <= 768) {
            setTimeout(function() {
                tooltip.classList.remove('show');
            }, 8000);
        }
    }
}