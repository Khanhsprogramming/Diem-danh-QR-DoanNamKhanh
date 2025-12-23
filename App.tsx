
import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, LogIn, CheckCircle, AlertCircle, Clock, Users, RefreshCw } from 'lucide-react';

// CẤU HÌNH TẠI ĐÂY
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwnxsa5EyYbHciJdNgtst5EySFf5vAH3kbOtUuOWY9joprVO-dLSp3ureHhT3e2Z1ly/exec";
const LATE_THRESHOLD = "07:30"; // Định dạng HH:mm

export default function App() {
  const [isScanning, setIsScanning] = useState(false);
  const [status, setStatus] = useState<{ type: 'idle' | 'loading' | 'success' | 'error' | 'late', message: string, name?: string }>({ type: 'idle', message: 'Sẵn sàng quét' });
  const [logs, setLogs] = useState<any[]>([]);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [hasCamera, setHasCamera] = useState(false);

  // Phát tiếng bíp
  const playBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.5, audioCtx.currentTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + 0.3);
    } catch (e) {
      console.error("Audio error", e);
    }
  };

  const startScanner = async () => {
    try {
      const html5QrCode = new Html5Qrcode("reader");
      scannerRef.current = html5QrCode;
      
      const config = { fps: 10, qrbox: { width: 250, height: 250 } };
      
      // Fix: Added missing 4th argument (error callback) to start() to satisfy function signature
      await html5QrCode.start(
        { facingMode: "environment" },
        config,
        (decodedText) => handleScan(decodedText),
        (errorMessage) => {
          // Scan error callback is mandatory; we ignore individual scan frame errors to keep console clean
        }
      );
      
      setIsScanning(true);
      setHasCamera(true);
      setStatus({ type: 'idle', message: 'Đang quét... Hãy đưa mã QR vào khung hình' });
    } catch (err) {
      console.error("Camera error:", err);
      setStatus({ type: 'error', message: 'Không thể truy cập Camera. Hãy đảm bảo bạn đã cấp quyền.' });
    }
  };

  const handleScan = async (decodedText: string) => {
    // Ngăn chặn quét trùng lặp khi đang xử lý
    if (status.type === 'loading') return;

    const parts = decodedText.split('|');
    if (parts.length < 3) {
      setStatus({ type: 'error', message: 'Mã QR không hợp lệ (Định dạng: Mã|Tên|Lớp)' });
      return;
    }

    const [id, name, className] = parts;
    setStatus({ type: 'loading', message: `Đang xử lý: ${name}...`, name });

    try {
      const response = await fetch(`${SCRIPT_URL}?action=scan&studentId=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}&className=${encodeURIComponent(className)}`);
      const result = await response.json();

      if (result.success) {
        playBeep();
        const isLate = result.data.status === "Late";
        setStatus({ 
          type: isLate ? 'late' : 'success', 
          message: result.message, 
          name 
        });
        setLogs(prev => [result.data, ...prev].slice(0, 50));
      } else {
        setStatus({ type: 'error', message: result.message, name });
      }
    } catch (error) {
      setStatus({ type: 'error', message: 'Lỗi kết nối máy chủ Google Sheets', name });
    }

    // Tự động reset trạng thái sau 4 giây để quét người tiếp theo
    setTimeout(() => {
      setStatus(s => s.type === 'loading' ? s : { type: 'idle', message: 'Đang quét... Hãy đưa mã QR vào khung hình' });
    }, 4000);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center py-8 px-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
        {/* Header */}
        <div className="bg-indigo-600 p-6 text-white text-center relative">
          <div className="absolute top-4 right-4 bg-white/20 p-2 rounded-full animate-pulse">
            <div className="w-2 h-2 bg-green-400 rounded-full"></div>
          </div>
          <h1 className="text-2xl font-bold flex items-center justify-center gap-2">
            <LogIn className="w-6 h-6" /> Điểm Danh Pro
          </h1>
          <p className="text-indigo-100 text-sm mt-1">Ghi nhận thông tin tức thì lên Google Sheet</p>
        </div>

        <div className="p-6">
          {/* Scanner Area */}
          <div className="relative aspect-square bg-slate-900 rounded-2xl overflow-hidden shadow-inner group">
            <div id="reader" className="w-full h-full"></div>
            
            {!isScanning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800/90 text-white p-6 text-center">
                <div className="w-16 h-16 bg-indigo-500 rounded-full flex items-center justify-center mb-4 shadow-lg animate-bounce">
                  <Camera className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold mb-2">Yêu cầu quyền Camera</h3>
                <p className="text-sm text-slate-300 mb-6">Nhấn nút bên dưới để bắt đầu quét mã QR</p>
                <button 
                  onClick={startScanner}
                  className="bg-indigo-500 hover:bg-indigo-600 px-8 py-3 rounded-xl font-bold transition-all transform active:scale-95 shadow-lg"
                >
                  Bắt đầu quét
                </button>
              </div>
            )}

            {/* Scanning Overlay */}
            {isScanning && status.type === 'idle' && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 border-2 border-indigo-400/50 rounded-2xl"></div>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-[2px] bg-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.8)] animate-[scan_2s_ease-in-out_infinite]"></div>
              </div>
            )}
          </div>

          {/* Status Message */}
          <div className={`mt-6 p-4 rounded-2xl border transition-all duration-300 flex items-start gap-4 ${
            status.type === 'success' ? 'bg-emerald-50 border-emerald-100 text-emerald-800' :
            status.type === 'late' ? 'bg-amber-50 border-amber-100 text-amber-800' :
            status.type === 'error' ? 'bg-rose-50 border-rose-100 text-rose-800' :
            status.type === 'loading' ? 'bg-blue-50 border-blue-100 text-blue-800' :
            'bg-slate-50 border-slate-100 text-slate-600'
          }`}>
            <div className={`mt-1 p-2 rounded-full ${
              status.type === 'success' ? 'bg-emerald-500 text-white' :
              status.type === 'late' ? 'bg-amber-500 text-white' :
              status.type === 'error' ? 'bg-rose-500 text-white' :
              status.type === 'loading' ? 'bg-blue-500 text-white animate-spin' :
              'bg-slate-300 text-white'
            }`}>
              {status.type === 'loading' ? <RefreshCw className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
            </div>
            <div>
              {status.name && <p className="font-bold text-lg leading-none mb-1">{status.name}</p>}
              <p className="text-sm font-medium">{status.message}</p>
            </div>
          </div>
        </div>
      </div>

      {/* History List */}
      <div className="max-w-md w-full mt-8 bg-white rounded-2xl shadow-lg border border-slate-100 p-5">
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-500" /> Lịch sử điểm danh
          </h2>
          <span className="bg-indigo-50 text-indigo-600 text-xs font-bold px-3 py-1 rounded-full border border-indigo-100">
            {logs.length} học sinh
          </span>
        </div>
        
        <div className="space-y-3 max-h-80 overflow-y-auto pr-2 custom-scrollbar">
          {logs.length === 0 ? (
            <div className="py-10 text-center text-slate-400 italic text-sm">
              <Clock className="w-8 h-8 mx-auto mb-2 opacity-20" />
              Chưa có dữ liệu hôm nay
            </div>
          ) : (
            logs.map((log, idx) => (
              <div key={idx} className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100 hover:bg-slate-100 transition-colors">
                <div>
                  <p className="font-bold text-slate-800 text-sm">{log.name}</p>
                  <p className="text-[10px] text-slate-500 uppercase tracking-tight font-medium">{log.studentId} • {log.className}</p>
                </div>
                <div className="text-right">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    log.status === 'Late' ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                  }`}>
                    {log.status === 'Late' ? 'ĐI MUỘN' : 'ĐÚNG GIỜ'}
                  </span>
                  <p className="text-[10px] text-slate-400 mt-1">{log.timestamp}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes scan {
          0%, 100% { top: 20%; }
          50% { top: 80%; }
        }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
      `}} />
    </div>
  );
}
