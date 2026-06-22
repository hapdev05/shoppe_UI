"use client";

import { useState, useEffect } from "react";

export default function Home() {
  const [linksText, setLinksText] = useState("");
  const [subIdsText, setSubIdsText] = useState("");
  const [isServerOnline, setIsServerOnline] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Đang kiểm tra kết nối tới Extension máy chủ...");
  const [isConverting, setIsConverting] = useState(false);
  const [results, setResults] = useState([]);

  // URL HTTP API Endpoint (Đọc từ Cloudflare Tunnel hoặc localhost)
  const HTTP_SERVER_URL = process.env.NEXT_PUBLIC_HTTP_SERVER_URL || "http://localhost:8080";

  useEffect(() => {
    // Thay vì dùng WebSocket, Client Web UI (bao gồm điện thoại) sẽ dùng HTTP GET để kiểm tra trạng thái Extension online
    async function checkStatus() {
      try {
        const response = await fetch(`${HTTP_SERVER_URL}/status`);
        if (response.ok) {
          const data = await response.json();
          if (data.online) {
            setIsServerOnline(true);
            setStatusMessage("Máy chủ đang sẵn sàng nhận yêu cầu");
          } else {
            setIsServerOnline(false);
            setStatusMessage("Extension máy chủ hiện đang offline (chưa kết nối socket)");
          }
        } else {
          setIsServerOnline(false);
          setStatusMessage("Không kết nối được tới proxy server");
        }
      } catch (err) {
        setIsServerOnline(false);
        setStatusMessage("Không kết nối được tới proxy server");
      }
    }

    checkStatus();
    // Poll trạng thái mỗi 5 giây
    const interval = setInterval(checkStatus, 5000);

    return () => clearInterval(interval);
  }, [HTTP_SERVER_URL]);

  const handleConvert = async () => {
    if (!linksText.trim()) {
      alert("Vui lòng nhập ít nhất một link sản phẩm Shopee");
      return;
    }

    const links = linksText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const subIds = subIdsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setIsConverting(true);
    setResults([]);

    try {
      const response = await fetch(`${HTTP_SERVER_URL}/convert`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ links, subIds }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || `Lỗi HTTP ${response.status}`);
      }

      const res = await response.json();
      if (res.success && res.mapping) {
        const tempResults = Object.entries(res.mapping).map(([original, info]) => ({
          original,
          shortLink: info.shortLink,
          error: info.error,
          failCode: info.failCode,
        }));
        setResults(tempResults);
      } else {
        alert("Chuyển đổi thất bại: " + (res.error || "Không có kết quả"));
      }
    } catch (err) {
      alert("Có lỗi xảy ra: " + err.message);
    } finally {
      setIsConverting(false);
    }
  };

  const handleCopy = (link, index) => {
    navigator.clipboard.writeText(link);
    setResults((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, copied: true } : item))
    );
    setTimeout(() => {
      setResults((prev) =>
        prev.map((item, idx) => (idx === index ? { ...item, copied: false } : item))
      );
    }, 2000);
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 bg-slate-950 text-slate-100">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
        <h1 className="text-3xl font-extrabold text-center bg-gradient-to-r from-orange-500 to-yellow-500 bg-clip-text text-transparent mb-2">
          Shopee Affiliate Tool
        </h1>
        {/* Trạng thái kết nối */}
        <div className="flex items-center justify-center gap-3 bg-slate-950/60 border border-slate-800 rounded-xl p-3 mb-6">
          <div
            className={`w-3 h-3 rounded-full transition-all duration-300 ${
              isServerOnline ? "bg-green-500 shadow-[0_0_8px_#22c55e]" : "bg-red-500"
            }`}
          />
          <span className="text-xs font-medium text-slate-300">{statusMessage}</span>
        </div>

        {/* Form nhập liệu */}
        <div className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Nhập Link sản phẩm Shopee (Mỗi link một dòng):
            </label>
            <textarea
              className="w-full h-32 bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 text-slate-100 placeholder-slate-600 transition"
              placeholder="https://shopee.vn/product-link..."
              value={linksText}
              onChange={(e) => setLinksText(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              SubID (Tùy chọn, phân tách bằng dấu phẩy):
            </label>
            <input
              type="text"
              className="w-full bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 text-slate-100 placeholder-slate-600 transition"
              placeholder="sub1, sub2, sub3"
              value={subIdsText}
              onChange={(e) => setSubIdsText(e.target.value)}
            />
          </div>

          <button
            onClick={handleConvert}
            disabled={!isServerOnline || isConverting}
            className="w-full py-4 bg-orange-600 hover:bg-orange-500 disabled:bg-slate-800 text-white font-semibold rounded-xl transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed shadow-lg shadow-orange-600/10"
          >
            {isConverting ? "Đang xử lý..." : "Chuyển Đổi Link"}
          </button>
        </div>

        {/* Kết quả */}
        {results.length > 0 && (
          <div className="mt-8 pt-8 border-t border-slate-800 space-y-4">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
              Kết quả Link Affiliate:
            </h2>
            <div className="space-y-4">
              {results.map((item, index) => (
                <div key={index} className="p-4 bg-slate-950/50 border border-slate-800/80 rounded-xl space-y-2">
                  <p className="text-xs text-slate-500 truncate">
                    Gốc: {item.original}
                  </p>
                  {item.error ? (
                    <p className="text-xs font-semibold text-red-500">
                      Lỗi (Fail code: {item.failCode})
                    </p>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        readOnly
                        value={item.shortLink}
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-300"
                      />
                      <button
                        onClick={() => handleCopy(item.shortLink, index)}
                        className="px-4 py-2 text-xs font-bold border border-orange-500/30 text-orange-500 rounded-lg hover:bg-orange-500 hover:text-white transition whitespace-nowrap"
                      >
                        {item.copied ? "Đã chép!" : "Sao chép"}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
