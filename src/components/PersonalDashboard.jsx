import React, { useState, useEffect } from 'react';
import MedicalRecord from './MedicalRecord';
import { medicinesToText } from './MedicineInput';
import PulseGrid from './PulseGrid';
import AIAnalysis from './AIAnalysis';
import HealthChat from './HealthChat';
import { authFetch } from '../utils/api';
import PageHero from '../design/PageHero';

const PersonalDashboard = ({ token, user, onLogout }) => {
    const [records, setRecords] = useState([]);
    const [view, setView] = useState('list');

    const [myPatientId, setMyPatientId] = useState(null);
    const [trendReport, setTrendReport] = useState(null);

    const [medicalRecord, setMedicalRecord] = useState({
        complaint: '',
        medicines: [],
        totalDosage: '6付',
        note: ''
    });
    const [pulseGrid, setPulseGrid] = useState({});
    const [analysisResult, setAnalysisResult] = useState(null);
    
    // 新增状态：查看详情
    const [selectedRecord, setSelectedRecord] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);

    useEffect(() => {
        fetchMyRecords();
    }, [token]);

    const fetchMyRecords = async () => {
        try {
            // 优先使用用户的phone字段
            if (user.phone) {
                const res = await authFetch(`/api/patients/by-phone?phone=${user.phone}`);
                if (res.ok) {
                    const patients = await res.json();
                    if (patients.length > 0) {
                        const pid = patients[0].id;
                        setMyPatientId(pid);
                        fetchPatientRecords(pid);
                    }
                }
            } else {
                // 如果没有phone字段，使用用户名作为备选
                const res = await authFetch(`/api/patients/search?query=${user.real_name || user.username}`);
                if (res.ok) {
                    const patients = await res.json();
                    if (patients.length > 0) {
                        const pid = patients[0].id;
                        setMyPatientId(pid);
                        fetchPatientRecords(pid);
                    }
                }
            }
        } catch (e) {
            console.error("Failed to fetch records", e);
        }
    };

    const fetchPatientRecords = async (patientId) => {
        const res = await authFetch(`/api/patients/${patientId}/history`);
        if (res.ok) {
            const data = await res.json();
            setRecords(data);
        }
    };

    const handleSave = async () => {
        const mrForSave = {
            ...medicalRecord,
            prescription: medicinesToText(medicalRecord.medicines || []),
        };
        const payload = {
            patient_info: {
                name: user.real_name || user.username,
                gender: '未知',
                age: 0,
                phone: user.username
            },
            medical_record: mrForSave,
            pulse_grid: pulseGrid,
            mode: 'personal'
        };

        try {
            const response = await authFetch('/api/records/save', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                alert('记录保存成功！');
                setView('list');
                fetchMyRecords();
            } else {
                alert('保存失败');
            }
        } catch (e) {
            alert('Error: ' + e.message);
        }
    };

    const handleAnalyze = async () => {
        const mrForAnalysis = {
            ...medicalRecord,
            prescription: medicinesToText(medicalRecord.medicines || []),
        };
        const payload = {
            medical_record: mrForAnalysis,
            pulse_grid: pulseGrid,
            patient_info: {
                name: user.real_name || user.username,
                gender: '未知',
                age: 0,
            }
        };
        const response = await authFetch('/api/analyze/llm/report', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            const result = await response.json();
            setAnalysisResult({ analysis: result.report });
        }
    };

    const handleTrendAnalysis = async () => {
        if (!myPatientId) return;

        try {
            const response = await authFetch(`/api/analyze/llm/trend?patient_id=${myPatientId}`, {
                method: 'POST',
            });

            if (response.ok) {
                const result = await response.json();
                setTrendReport(result.report);
                alert("趋势分析完成！请在列表上方查看报告。");
            } else {
                alert("分析失败");
            }
        } catch (e) {
            alert("Analysis Error: " + e.message);
        }
    };

    // 新增函数：获取记录详情
    const fetchRecordDetail = async (recordId) => {
        try {
            const response = await authFetch(`/api/records/${recordId}`);
            if (response.ok) {
                const data = await response.json();
                console.log('Record detail data:', data);
                setSelectedRecord(data);
                setShowDetailModal(true);
            } else {
                alert('获取记录详情失败');
            }
        } catch (e) {
            console.error("Failed to fetch record detail", e);
            alert('获取记录详情失败');
        }
    };

    // 新增函数：处理查看详情点击
    const handleViewDetail = (recordId) => {
        fetchRecordDetail(recordId);
    };

    return (
        <div className="personal-page">
            <header className="personal-header">
                <PageHero
                    className="personal-page-hero"
                    badge="个人面板"
                    title="我的健康档案"
                    description={`欢迎回来，${user.real_name || user.username}。在这里持续记录和回看自己的健康变化。`}
                />
                <div className="personal-header-actions">
                    <button onClick={() => setView('new')} className="btn-primary">
                        + 新增记录
                    </button>
                    <button onClick={onLogout} className="btn-secondary">
                        退出
                    </button>
                </div>
            </header>

            {view === 'list' && (
                <div>
                    <div className="personal-list-header">
                        <h3>历史记录</h3>
                        {records.length > 1 && (
                            <button onClick={handleTrendAnalysis} className="btn-secondary">
                                🤖 生成健康趋势报告
                            </button>
                        )}
                    </div>

                    {trendReport && (
                        <div className="trend-card">
                            <h4>AI 健康趋势分析</h4>
                            <div className="trend-body">
                                {trendReport}
                            </div>
                            <button 
                                onClick={() => setTrendReport(null)} 
                                className="btn-small"
                                style={{ position: 'absolute', top: '16px', right: '16px', background: '#f2f2f7', color: '#666' }}
                            >
                                关闭
                            </button>
                        </div>
                    )}

                    {records.length === 0 ? (
                        <div className="personal-empty">
                            <div className="personal-empty-icon">档</div>
                            <p>暂无记录，点击右上角“新增记录”开始跟踪您的健康。</p>
                        </div>
                    ) : (
                        <div className="personal-record-list">
                            {records.map(r => (
                                <div key={r.id} className="record-card personal-record-card">
                                    <div>
                                        <div className="personal-record-date">{r.visit_date}</div>
                                        <div className="personal-record-complaint">{r.complaint || '无'}</div>
                                    </div>
                                    <button className="btn-small primary" onClick={() => handleViewDetail(r.id)}>查看详情</button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {view === 'new' && (
                <div>
                    <button onClick={() => setView('list')} className="btn-secondary" style={{ marginBottom: '24px' }}>
                        ← 返回列表
                    </button>

                    <div className="personal-editor-grid">
                        <div className="personal-editor-column">
                            <MedicalRecord data={medicalRecord} onChange={setMedicalRecord} />
                            <button onClick={handleSave} className="btn-primary">保存记录</button>
                            <AIAnalysis data={analysisResult} onAnalyze={handleAnalyze} />
                        </div>
                        <div className="personal-editor-column">
                            <PulseGrid data={pulseGrid} onChange={setPulseGrid} token={token} />
                        </div>
                    </div>
                </div>
            )}

            <HealthChat patientId={myPatientId} token={token} />

            {/* 新增：详情模态窗口 */}
            {showDetailModal && selectedRecord && (
                <div className="modal-overlay">
                    <div className="modal-content" style={{ maxWidth: '600px', width: '90%', maxHeight: '80vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', paddingBottom: '10px', borderBottom: '1px solid #e8e8e8' }}>
                            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>病历详情</h3>
                            <button 
                                onClick={() => setShowDetailModal(false)}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    fontSize: '24px',
                                    cursor: 'pointer',
                                    color: '#999'
                                }}
                            >
                                ×
                            </button>
                        </div>
                        <div style={{ marginBottom: '20px' }}>
                            <div style={{ marginBottom: '20px' }}>
                                <h4 style={{ marginBottom: '10px', fontSize: '16px', fontWeight: 600, color: '#333' }}>患者信息</h4>
                                {selectedRecord.patient_info && (
                                    <div style={{ backgroundColor: '#f5f5f5', padding: '15px', borderRadius: '4px' }}>
                                        <p style={{ margin: '8px 0', lineHeight: '1.5' }}><strong>姓名：</strong>{selectedRecord.patient_info.name || '未知'}</p>
                                        <p style={{ margin: '8px 0', lineHeight: '1.5' }}><strong>性别：</strong>{selectedRecord.patient_info.gender || '未知'}</p>
                                        <p style={{ margin: '8px 0', lineHeight: '1.5' }}><strong>年龄：</strong>{selectedRecord.patient_info.age || '未知'}</p>
                                        <p style={{ margin: '8px 0', lineHeight: '1.5' }}><strong>电话：</strong>{selectedRecord.patient_info.phone || '未知'}</p>
                                    </div>
                                )}
                            </div>
                            <div style={{ marginBottom: '20px' }}>
                                <h4 style={{ marginBottom: '10px', fontSize: '16px', fontWeight: 600, color: '#333' }}>病历信息</h4>
                                {selectedRecord.medical_record && (
                                    <div style={{ backgroundColor: '#f5f5f5', padding: '15px', borderRadius: '4px' }}>
                                        <p style={{ margin: '8px 0', lineHeight: '1.5' }}><strong>主诉：</strong>{selectedRecord.medical_record.complaint || '无'}</p>
                                        <p style={{ margin: '8px 0', lineHeight: '1.5' }}><strong>处方：</strong>{selectedRecord.medical_record.prescription || '无'}</p>
                                        <p style={{ margin: '8px 0', lineHeight: '1.5' }}><strong>备注：</strong>{selectedRecord.medical_record.note || '无'}</p>
                                    </div>
                                )}
                            </div>
                            <div style={{ marginBottom: '20px' }}>
                                <h4 style={{ marginBottom: '10px', fontSize: '16px', fontWeight: 600, color: '#333' }}>AI 分析</h4>
                                <div style={{ backgroundColor: '#f5f5f5', padding: '15px', borderRadius: '4px' }}>
                                    <p style={{ margin: '8px 0', lineHeight: '1.5' }}>{selectedRecord.ai_analysis && selectedRecord.ai_analysis.analysis ? selectedRecord.ai_analysis.analysis : '暂无AI分析数据'}</p>
                                    <p style={{ margin: '8px 0', lineHeight: '1.5', fontSize: '12px', color: '#999' }}>AI分析数据结构: {JSON.stringify(selectedRecord.ai_analysis)}</p>
                                </div>
                            </div>
                        </div>
                        <div style={{ textAlign: 'right', paddingTop: '10px', borderTop: '1px solid #e8e8e8' }}>
                            <button className="btn-secondary" onClick={() => setShowDetailModal(false)}>关闭</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PersonalDashboard;
