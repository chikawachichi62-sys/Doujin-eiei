import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'เกิดข้อผิดพลาดที่ไม่คาดคิด',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let displayMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          displayMsg = `ไม่สามารถเชื่อมต่อฐานข้อมูลได้ (${parsed.operationType || 'operation'}): ${parsed.error}`;
        }
      } catch {
        // Plain text error
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] p-6">
          <div className="max-w-lg w-full bg-white border border-stone-200 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-stone-900">พบข้อผิดพลาดในระบบ</h2>
            <p className="text-sm text-stone-600 leading-relaxed break-words">{displayMsg}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 text-sm font-medium text-white bg-[#C83E4D] hover:bg-[#B03240] rounded-lg transition-colors"
            >
              ลองใหม่อีกครั้ง
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
