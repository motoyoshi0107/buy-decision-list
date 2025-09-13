"use client";
import { useState, useEffect } from "react";

type Row = {
  id: string;
  url: string;
  name: string;
  date: string;
  price: number | null;
  enabled: boolean;
};

export default function Home() {
  const [inputUrl, setInputUrl] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);

  // ローカルストレージからデータを読み込み
  useEffect(() => {
    const saved = localStorage.getItem("url_extractor_data");
    if (saved) {
      setRows(JSON.parse(saved));
    }
  }, []);

  // データが変更されたときにローカルストレージに保存
  useEffect(() => {
    localStorage.setItem("url_extractor_data", JSON.stringify(rows));
  }, [rows]);

  // 合計金額を計算
  const total = rows
    .filter(row => row.enabled && row.price)
    .reduce((sum, row) => sum + (row.price || 0), 0);

  // URLを追加する関数
  async function handleAddUrl() {
    if (!inputUrl.trim()) return;

    setLoading(true);
    try {
      // APIから情報を抽出
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: inputUrl }),
      });

      const data = await response.json();
      
      const newRow: Row = {
        id: crypto.randomUUID(),
        url: inputUrl,
        name: data.name || "",
        date: data.date || "",
        price: data.price || null,
        enabled: false,
      };

      setRows(prev => [...prev, newRow]);
      setInputUrl("");
    } catch (error) {
      // エラーの場合は空の行を追加
      const newRow: Row = {
        id: crypto.randomUUID(),
        url: inputUrl,
        name: "",
        date: "",
        price: null,
        enabled: false,
      };
      setRows(prev => [...prev, newRow]);
      setInputUrl("");
    } finally {
      setLoading(false);
    }
  }

  // 行の値を更新
  function updateRow(id: string, field: keyof Row, value: any) {
    setRows(prev => 
      prev.map(row => 
        row.id === id ? { ...row, [field]: value } : row
      )
    );
  }

  // 行を削除
  function deleteRow(id: string) {
    setRows(prev => prev.filter(row => row.id !== id));
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">
          URL抽出サービス
        </h1>

        {/* URL入力セクション */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <div className="flex gap-4">
            <input
              type="url"
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              placeholder="URLを入力してください"
              className="flex-1 border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              onKeyPress={(e) => e.key === "Enter" && handleAddUrl()}
            />
            <button
              onClick={handleAddUrl}
              disabled={loading || !inputUrl.trim()}
              className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "抽出中..." : "追加"}
            </button>
          </div>
        </div>

        {/* テーブル */}
        <div className="bg-white rounded-lg shadow overflow-hidden mb-8">
          <table className="min-w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  有効
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  商品名・イベント名
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  開催日
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  金額
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  URL
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={row.enabled}
                      onChange={(e) => updateRow(row.id, "enabled", e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => updateRow(row.id, "name", e.target.value)}
                      className="w-full border-none focus:outline-none"
                      placeholder="商品名・イベント名"
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="text"
                      value={row.date}
                      onChange={(e) => updateRow(row.id, "date", e.target.value)}
                      className="w-full border-none focus:outline-none"
                      placeholder="開催日"
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="number"
                      value={row.price || ""}
                      onChange={(e) => updateRow(row.id, "price", e.target.value ? Number(e.target.value) : null)}
                      className="w-full border-none focus:outline-none"
                      placeholder="金額"
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <a
                      href={row.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800 truncate max-w-xs block"
                    >
                      {row.url}
                    </a>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <button
                      onClick={() => deleteRow(row.id)}
                      className="text-red-600 hover:text-red-800"
                    >
                      削除
                    </button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-4 text-center text-gray-500">
                    URLを追加してください
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* 合計金額 */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-right">
            <div className="text-lg font-semibold">
              合計金額: {total.toLocaleString()}円
            </div>
            <div className="text-sm text-gray-500">
              ({rows.filter(r => r.enabled).length}件の有効な項目)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}