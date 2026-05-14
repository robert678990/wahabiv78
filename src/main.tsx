import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: any }
> {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, info: any) {
    console.error('App Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div dir="rtl" style={{
          padding: '40px', textAlign: 'center', fontFamily: 'Arial',
          background: '#fff8f8', minHeight: '100vh', display: 'flex',
          flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
        }}>
          <div style={{ fontSize: '60px', marginBottom: '20px' }}>⚠️</div>
          <h2 style={{ color: '#dc2626', fontSize: '24px', marginBottom: '10px' }}>
            حدث خطأ في البرنامج
          </h2>
          <p style={{ color: '#666', marginBottom: '20px' }}>
            {this.state.error?.message || 'خطأ غير معروف'}
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              background: '#4f46e5', color: 'white', border: 'none',
              padding: '12px 30px', borderRadius: '10px', cursor: 'pointer',
              fontSize: '16px', fontWeight: 'bold'
            }}
          >
            إعادة تحميل الصفحة
          </button>
          <details style={{ marginTop: '20px', textAlign: 'left', maxWidth: '600px' }}>
            <summary style={{ cursor: 'pointer', color: '#888' }}>تفاصيل الخطأ</summary>
            <pre style={{ fontSize: '12px', color: '#dc2626', marginTop: '10px', whiteSpace: 'pre-wrap' }}>
              {this.state.error?.stack}
            </pre>
          </details>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
