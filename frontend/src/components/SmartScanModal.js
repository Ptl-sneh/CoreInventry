import React, { useState, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import api from '../api/axios';
import { Camera, RefreshCw, CheckCircle, Upload } from 'lucide-react';

export default function SmartScanModal({ onConfirm, onClose, mode = 'identify' }) {
  const webcamRef = useRef(null);
  const [captured, setCaptured] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [useFile, setUseFile] = useState(false);

  const capture = useCallback(() => {
    const img = webcamRef.current?.getScreenshot();
    if (img) { setCaptured(img); analyze(img); }
  }, [webcamRef]);

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => { setCaptured(ev.target.result); analyze(ev.target.result); };
    reader.readAsDataURL(file);
  };

  const analyze = async (imageData) => {
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const { data } = await api.post('/ai/smartscan/', { image: imageData, mode });
      setResult(data);
    } catch {
      setError('Failed to analyze image. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const retry = () => { setCaptured(null); setResult(null); setError(''); };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-box">
        <div className="modal-header">
          <div className="modal-title">
            <Camera size={18} style={{ marginRight: 8, verticalAlign: 'middle' }} />
            SmartScan — {mode === 'identify' ? 'Product Identification' : 'Stock Count'}
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, color: '#64748B' }}
          >✕</button>
        </div>

        <div className="modal-body">
          {!captured ? (
            <div>
              {!useFile ? (
                <>
                  <div style={{ borderRadius: 12, overflow: 'hidden', background: '#000', aspectRatio: '4/3', marginBottom: 16 }}>
                    <Webcam
                      ref={webcamRef}
                      screenshotFormat="image/jpeg"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      videoConstraints={{ facingMode: 'environment' }}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                    <button className="ci-btn ci-btn-primary" onClick={capture}>
                      <Camera size={16} /> Capture
                    </button>
                    <button className="ci-btn ci-btn-secondary" onClick={() => setUseFile(true)}>
                      <Upload size={16} /> Upload Image
                    </button>
                  </div>
                </>
              ) : (
                <div style={{ textAlign: 'center', padding: '40px 20px', border: '2px dashed #E2E8F0', borderRadius: 12 }}>
                  <Upload size={40} style={{ color: '#94A3B8', marginBottom: 12 }} />
                  <div style={{ marginBottom: 12, color: '#64748B' }}>Upload a product image or invoice photo</div>
                  <input type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} id="scan-file" />
                  <label htmlFor="scan-file" className="ci-btn ci-btn-primary" style={{ cursor: 'pointer' }}>
                    Choose Image
                  </label>
                  <button className="ci-btn ci-btn-secondary" onClick={() => setUseFile(false)} style={{ marginLeft: 8 }}>
                    Use Camera
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div>
              <img src={captured} alt="captured" style={{ width: '100%', borderRadius: 10, marginBottom: 16 }} />

              {loading && (
                <div className="ci-loading">
                  <div className="ci-spinner" />
                  <span>Analyzing with AI...</span>
                </div>
              )}

              {error && <div className="ci-alert ci-alert-danger">{error}</div>}

              {result && (
                <div style={{ background: '#F0FDF4', border: '1px solid #A7F3D0', borderRadius: 10, padding: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                    <CheckCircle size={18} color="#059669" />
                    <span style={{ fontWeight: 700, color: '#059669' }}>AI Analysis Complete</span>
                    {result.confidence && (
                      <span style={{ marginLeft: 'auto', fontSize: 12, color: '#64748B' }}>
                        {Math.round(result.confidence * 100)}% confidence
                      </span>
                    )}
                  </div>
                  {mode === 'identify' ? (
                    <div style={{ display: 'grid', gap: 8 }}>
                      {[
                        ['Product Name', result.product_name],
                        ['Suggested SKU', result.suggested_sku],
                        ['Category', result.category],
                        ['Unit of Measure', result.uom],
                        ['Notes', result.notes],
                      ].filter(([, v]) => v).map(([label, val]) => (
                        <div key={label} style={{ display: 'flex', gap: 8 }}>
                          <span style={{ fontSize: 12, color: '#64748B', minWidth: 120, fontWeight: 600 }}>{label}</span>
                          <span style={{ fontSize: 13, color: '#0F172A' }}>{val}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div>
                      <div style={{ fontSize: 24, fontWeight: 700, color: '#0F172A' }}>Count: {result.count}</div>
                      <div style={{ fontSize: 13, color: '#64748B', marginTop: 4 }}>{result.notes}</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          {captured && (
            <button className="ci-btn ci-btn-secondary" onClick={retry}>
              <RefreshCw size={14} /> Try Again
            </button>
          )}
          {result && (
            <button className="ci-btn ci-btn-success" onClick={() => { onConfirm(result); onClose(); }}>
              <CheckCircle size={14} /> Use This Result
            </button>
          )}
          <button className="ci-btn ci-btn-secondary" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
