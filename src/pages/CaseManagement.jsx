// // src/pages/CaseManagement.jsx
// import React, { useState, useEffect } from 'react';
// import { useSelector, useDispatch } from 'react-redux';
// import { Plus } from 'lucide-react';
// import theme from '../theme';

// import Card from '../components/Card';
// import Button from '../components/Button';
// import Input from '../components/Input';
// import Select from '../components/Select';
// import Modal from '../components/Modal';
// import Table from '../components/Table';
// import Drawer from '../components/Drawer';

// import { addCase } from '../store/casesSlice';
// import {
//     getCases,
//     createCase,
//     addEntityToCase,
//     getAuditLogs,
// } from '../services/mysqlService';
// import { fetchGraphData } from '../services/graphService';
// import { setGraphData } from '../store/graphSlice';

// function CaseManagement({ onNavigate }) {
//     const dispatch = useDispatch();

//     // DYNAMIC USER SESSION FROM REDUX WITH LOCALSTORAGE FALLBACK
//     const currentUser = useSelector((state) => state.auth?.currentUser);
//     const user = currentUser || (() => {
//         try {
//             const raw = localStorage.getItem('ravel_user');
//             return raw ? JSON.parse(raw) : null;
//         } catch {
//             return null;
//         }
//     })();
//     const displayName = user?.fullName || user?.name || 'Auditor';
//     const displayRole = user?.role || 'Senior Auditor';

//     const [cases, setCases] = useState([]);
//     const [loading, setLoading] = useState(true);
//     const [auditLogs, setAuditLogs] = useState([]);
//     const [entityToLink, setEntityToLink] = useState('');
//     const [linkError, setLinkError] = useState('');

//     const graphNodes = useSelector((state) => state.graph?.nodes || []);

//     const [typeFilter, setTypeFilter] = useState('');
//     const [riskFilter, setRiskFilter] = useState('');
//     const [statusFilter, setStatusFilter] = useState('');
//     const [dateRangeFilter, setDateRangeFilter] = useState('');
//     const [timelineChecked, setTimelineChecked] = useState(true);

//     const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
//     const [selectedCase, setSelectedCase] = useState(null);
//     const [isDrawerOpen, setIsDrawerOpen] = useState(false);

//     const [newCaseData, setNewCaseData] = useState({ name: '', type: 'Procurement Fraud', entity: '', riskLevel: 'High', status: 'Open' });

//     const formatDbCases = (dbCases) => {
//         const formatStatus = (st) => {
//             if (st === 'UNDER_REVIEW') return 'Under Review';
//             if (st === 'CLOSED') return 'Closed';
//             return 'Open';
//         };
//         return (dbCases || []).map((item, index) => {
//             const linked = item.linkedEntities || [];
//             const maxRisk = linked.reduce((max, e) => Math.max(max, Number(e.risk_score || 0)), 0);
//             const derivedRisk = maxRisk >= 70 ? 'High' : maxRisk >= 40 ? 'Medium' : 'Low';
//             const entitiesText = linked.length > 0
//                 ? linked.map((e) => `${e.entity_type}: ${e.name}`).join('\n')
//                 : 'No entities linked yet';
//             const identifiersText = linked.length > 0
//                 ? linked
//                     .map((e) => e.gst_number ? `GST: ${e.gst_number}` : e.phone ? `Phone: ${e.phone}` : e.bank_account ? `Bank: ${e.bank_account}` : null)
//                     .filter(Boolean)
//                     .join('\n') || 'GST: ---'
//                 : 'GST: ---';

//             return {
//                 id: item.case_id || `#CA00${index + 1}`,
//                 type: item.fraud_type || 'Procurement Fraud',
//                 name: item.title || 'Unnamed Case',
//                 entities: entitiesText,
//                 identifiers: identifiersText,
//                 verifiedStatus: linked.length > 0 ? 'Verified' : 'Suggested',
//                 riskLevel: item.severity || derivedRisk,
//                 status: formatStatus(item.status),
//                 lastModified: 'Synced',
//             };
//         });
//     };

//     // Fetch cases and audit logs from MySQL on component mount
//     useEffect(() => {
//         async function loadMysqlCases() {
//             setLoading(true);
//             const [dbCases, logs] = await Promise.all([getCases(), getAuditLogs(6)]);
//             if (dbCases && dbCases.length > 0) {
//                 setCases(formatDbCases(dbCases));
//             } else {
//                 setCases([]);
//             }
//             setAuditLogs(logs || []);
//             if (graphNodes.length === 0) {
//                 const { nodes: dbNodes, edges: dbEdges, isFallback } = await fetchGraphData();
//                 if (!isFallback && dbNodes.length > 0) {
//                     dispatch(setGraphData({ nodes: dbNodes, edges: dbEdges }));
//                 }
//             }
//             setLoading(false);
//         }
//         loadMysqlCases();
//     }, [dispatch, graphNodes.length]);

//     // Filter logic
//     const filteredCases = cases.filter(item => {
//         if (typeFilter && item.type !== typeFilter) return false;
//         if (riskFilter && item.riskLevel !== riskFilter) return false;
//         if (statusFilter && item.status !== statusFilter) return false;
//         return true;
//     });

//     const columns = [
//         { header: 'Case ID', accessor: 'id', type: 'link' },
//         { header: 'Type', accessor: 'type' },
//         { header: 'Name / Reference', accessor: 'name' },
//         { header: 'Core Entities', accessor: 'entities' },
//         { header: 'Key Identifiers', accessor: 'identifiers' },
//         { header: 'Verified Status', accessor: 'verifiedStatus', type: 'badge' },
//         { header: 'Last Modified', accessor: 'lastModified' },
//         {
//             header: 'Action',
//             accessor: 'action',
//             render: (row) => (
//                 <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
//                     <button
//                         onClick={() => {
//                             if (onNavigate) {
//                                 onNavigate('/canvas');
//                             } else {
//                                 setSelectedCase(row);
//                                 setIsDrawerOpen(true);
//                             }
//                         }}
//                         style={{ backgroundColor: theme.colors.surfaceHover, border: `1px solid ${theme.colors.border}`, color: theme.colors.textPrimary, padding: '2px 8px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' }}
//                     >
//                         View Graph
//                     </button>
//                     <button
//                         onClick={() => { setSelectedCase(row); setIsDrawerOpen(true); }}
//                         style={{ backgroundColor: theme.colors.surfaceHover, border: `1px solid ${theme.colors.border}`, color: theme.colors.textPrimary, padding: '2px 8px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' }}
//                     >
//                         Add Entity
//                     </button>
//                 </div>
//             )
//         }
//     ];

//     return (
//         <div style={{ padding: '24px 32px', backgroundColor: theme.colors.bg, minHeight: '100vh', fontFamily: theme.fonts?.sans || 'sans-serif' }}>

//             {/* Dynamic Header */}
//             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
//                 <div>
//                     <h1 style={{ color: theme.colors.textPrimary, fontSize: '28px', fontWeight: 600, margin: 0 }}>
//                         Case Management & Investigation Workspace
//                     </h1>
//                     <span style={{ color: theme.colors.textSecondary, fontSize: '15px' }}>
//                         Logged in: {displayName} ({displayRole}) &nbsp;&nbsp;|&nbsp;&nbsp; Timeline &nbsp;<input type="checkbox" checked={timelineChecked} onChange={(e) => setTimelineChecked(e.target.checked)} style={{ verticalAlign: 'middle', cursor: 'pointer' }} />
//                     </span>
//                 </div>
//             </div>

//             {/* Main Grid Layout */}
//             <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: '24px', alignItems: 'start' }}>

//                 {/* Left Column */}
//                 <div>
//                     <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
//                         <h3 style={{ color: theme.colors.textPrimary, fontSize: '16px', fontWeight: 600, margin: 0 }}>
//                             Unified Case Master List
//                         </h3>
//                         <Button variant="primary" onClick={() => setIsCreateModalOpen(true)}>
//                             <Plus size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} /> Create New Case
//                         </Button>
//                     </div>

//                     {/* Filter Bar */}
//                     <Card padding="12px" style={{ marginBottom: '16px' }}>
//                         <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
//                             <Select
//                                 label="Case Type"
//                                 placeholder="All Types"
//                                 value={typeFilter}
//                                 onChange={(e) => setTypeFilter(e.target.value)}
//                                 options={[
//                                     { label: 'All Types', value: '' },
//                                     { label: 'Procurement Fraud', value: 'Procurement Fraud' },
//                                     { label: 'Conflict of Interest', value: 'Conflict of Interest' },
//                                     { label: 'Insider Trading', value: 'Insider Trading' }
//                                 ]}
//                             />
//                             <Select
//                                 label="Risk Level"
//                                 placeholder="All Risks"
//                                 value={riskFilter}
//                                 onChange={(e) => setRiskFilter(e.target.value)}
//                                 options={[
//                                     { label: 'All Risks', value: '' },
//                                     { label: 'High', value: 'High' },
//                                     { label: 'Medium', value: 'Medium' },
//                                     { label: 'Low', value: 'Low' }
//                                 ]}
//                             />
//                             <Select
//                                 label="Status"
//                                 placeholder="All Statuses"
//                                 value={statusFilter}
//                                 onChange={(e) => setStatusFilter(e.target.value)}
//                                 options={[
//                                     { label: 'All Statuses', value: '' },
//                                     { label: 'Open', value: 'Open' },
//                                     { label: 'Under Review', value: 'Under Review' },
//                                     { label: 'Closed', value: 'Closed' }
//                                 ]}
//                             />
//                             <Select
//                                 label="Date Range"
//                                 placeholder="All Time"
//                                 value={dateRangeFilter}
//                                 onChange={(e) => setDateRangeFilter(e.target.value)}
//                                 options={[
//                                     { label: 'All Time', value: '' },
//                                     { label: 'Last 30 days', value: '30days' },
//                                     { label: 'Last 6 months', value: '6months' }
//                                 ]}
//                             />
//                         </div>
//                     </Card>

//                     {/* Table Component */}
//                     <Card padding="0">
//                         <Table
//                             columns={columns}
//                             data={filteredCases}
//                             emptyText={loading ? "Loading cases from MySQL..." : "No cases recorded."}
//                         />
//                     </Card>
//                 </div>

//                 {/* Right Column */}
//                 <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
//                     <Card padding="16px">
//                         <h4 style={{ color: theme.colors.textPrimary, fontSize: '14px', margin: '0 0 12px 0', borderBottom: `1px solid ${theme.colors.border}`, paddingBottom: '8px' }}>
//                             Case Management Statistics
//                         </h4>
//                         <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', color: theme.colors.textSecondary }}>
//                             <div style={{ display: 'flex', justifyContent: 'space-between' }}>
//                                 <span>Total Cases:</span>
//                                 <strong style={{ color: theme.colors.textPrimary }}>{cases.length}</strong>
//                             </div>
//                             <div style={{ display: 'flex', justifyContent: 'space-between' }}>
//                                 <span>Open Cases:</span>
//                                 <strong style={{ color: '#ef4444' }}>{cases.filter(c => c.status === 'Open').length} (Critical)</strong>
//                             </div>
//                         </div>
//                     </Card>

//                     <Card padding="16px">
//                         <h4 style={{ color: theme.colors.textPrimary, fontSize: '13px', margin: '0 0 10px 0' }}>
//                             Case Activity Log
//                         </h4>
//                         <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '11px', color: theme.colors.textPrimary }}>
//                             <div>Auditor session active: {displayName}</div>
//                             {auditLogs.length > 0 ? (
//                                 auditLogs.slice(0, 4).map((log) => (
//                                     <div key={log.log_id} style={{ borderTop: `1px solid ${theme.colors.border}`, paddingTop: '6px' }}>
//                                         {log.action}
//                                     </div>
//                                 ))
//                             ) : (
//                                 <div style={{ borderTop: `1px solid ${theme.colors.border}`, paddingTop: '6px' }}>Ready for new case initialization</div>
//                             )}
//                         </div>
//                     </Card>
//                 </div>
//             </div>

//             {/* Modal for Creating New Case */}
//             <Modal
//                 isOpen={isCreateModalOpen}
//                 onClose={() => setIsCreateModalOpen(false)}
//                 title="Create New Investigation Case"
//             >
//                 <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
//                     <Input
//                         label="Case Name / Reference"
//                         required
//                         placeholder="e.g., Vendor Verification Audit"
//                         value={newCaseData.name}
//                         onChange={(e) => setNewCaseData({ ...newCaseData, name: e.target.value })}
//                     />
//                     <Select
//                         label="Case Type"
//                         value={newCaseData.type}
//                         onChange={(e) => setNewCaseData({ ...newCaseData, type: e.target.value })}
//                         options={[
//                             { label: 'Procurement Fraud', value: 'Procurement Fraud' },
//                             { label: 'Conflict of Interest', value: 'Conflict of Interest' },
//                             { label: 'Insider Trading', value: 'Insider Trading' }
//                         ]}
//                     />
//                     <Select
//                         label="Risk Level"
//                         value={newCaseData.riskLevel}
//                         onChange={(e) => setNewCaseData({ ...newCaseData, riskLevel: e.target.value })}
//                         options={[
//                             { label: 'High', value: 'High' },
//                             { label: 'Medium', value: 'Medium' },
//                             { label: 'Low', value: 'Low' }
//                         ]}
//                     />
//                     <Select
//                         label="Initial Status"
//                         value={newCaseData.status}
//                         onChange={(e) => setNewCaseData({ ...newCaseData, status: e.target.value })}
//                         options={[
//                             { label: 'Open', value: 'Open' },
//                             { label: 'Under Review', value: 'Under Review' },
//                             { label: 'Closed', value: 'Closed' }
//                         ]}
//                     />
//                     <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
//                         <Button variant="secondary" onClick={() => setIsCreateModalOpen(false)}>Cancel</Button>
//                         <Button variant="primary" onClick={async () => {
//                             if (!newCaseData.name) return;

//                             const caseId = `CASE-${Date.now().toString().slice(-4)}`;
//                             const newDbRecord = {
//                                 case_id: caseId,
//                                 title: newCaseData.name,
//                                 fraud_type: newCaseData.type,
//                                 status: newCaseData.status,
//                                 max_auditors: 2,
//                             };

//                             try {
//                                 const saved = await createCase(newDbRecord);
//                                 if (saved) {
//                                     const refreshed = await getCases();
//                                     setCases(formatDbCases(refreshed));
//                                     dispatch(addCase(saved));
//                                     const logs = await getAuditLogs(6);
//                                     setAuditLogs(logs);
//                                 }
//                             } catch (err) {
//                                 alert(err.message || 'Failed to save case in MySQL.');
//                             }

//                             setIsCreateModalOpen(false);
//                             setNewCaseData({ name: '', type: 'Procurement Fraud', entity: '', riskLevel: 'High', status: 'Open' });
//                         }}>Save Case</Button>
//                     </div>
//                 </div>
//             </Modal>

//             {/* Drawer */}
//             <Drawer
//                 isOpen={isDrawerOpen}
//                 onClose={() => setIsDrawerOpen(false)}
//                 title={selectedCase ? `Case Inspector: ${selectedCase.id}` : 'Case Workspace'}
//                 width="440px"
//             >
//                 {selectedCase && (
//                     <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
//                         <div>
//                             <span style={{ fontSize: '11px', color: theme.colors.textMuted, textTransform: 'uppercase' }}>{selectedCase.type}</span>
//                             <h3 style={{ color: theme.colors.textPrimary, margin: '2px 0', fontSize: '16px' }}>{selectedCase.name}</h3>
//                         </div>
//                         <div style={{ backgroundColor: theme.colors.surfaceHover, padding: '12px', borderRadius: '6px' }}>
//                             <span style={{ fontSize: '12px', color: theme.colors.textMuted, display: 'block', marginBottom: '4px' }}>Core Entities Connected:</span>
//                             <pre style={{ margin: 0, fontSize: '12px', fontFamily: 'inherit', color: theme.colors.textPrimary, whiteSpace: 'pre-wrap' }}>{selectedCase.entities}</pre>
//                         </div>
//                         <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: `1px solid ${theme.colors.border}`, paddingTop: '12px' }}>
//                             <span style={{ fontSize: '12px', fontWeight: 600, color: theme.colors.textPrimary }}>Assign Entity to Case (Max 1 Active Case per Entity)</span>
//                             <select
//                                 value={entityToLink}
//                                 onChange={(e) => { setEntityToLink(e.target.value); setLinkError(''); }}
//                                 style={{ backgroundColor: theme.colors.bg, color: theme.colors.textPrimary, border: `1px solid ${theme.colors.border}`, borderRadius: '6px', padding: '8px', fontSize: '12px' }}
//                             >
//                                 <option value="">Select entity...</option>
//                                 {graphNodes.map((n) => (
//                                     <option key={n.id} value={n.id}>
//                                         {n.data?.type || n.entityType}: {n.data?.label || n.label} ({n.id})
//                                     </option>
//                                 ))}
//                             </select>
//                             {linkError && (
//                                 <span style={{ fontSize: '11px', color: '#f87171' }}>{linkError}</span>
//                             )}
//                             <Button
//                                 variant="primary"
//                                 onClick={async () => {
//                                     if (!entityToLink) return;
//                                     setLinkError('');
//                                     try {
//                                         await addEntityToCase(selectedCase.id, entityToLink);
//                                         const refreshed = await getCases();
//                                         const formatted = formatDbCases(refreshed);
//                                         setCases(formatted);
//                                         const updated = formatted.find((c) => c.id === selectedCase.id);
//                                         if (updated) setSelectedCase(updated);
//                                         const logs = await getAuditLogs(6);
//                                         setAuditLogs(logs);
//                                         setEntityToLink('');
//                                     } catch (err) {
//                                         setLinkError(err.message || 'Could not assign entity to case.');
//                                     }
//                                 }}
//                             >
//                                 Link Entity to Case
//                             </Button>
//                         </div>
//                     </div>
//                 )}
//             </Drawer>
//         </div>
//     );
// }

// export default CaseManagement;




// // //after fixing:


// src/pages/CaseManagement.jsx
// src/pages/CaseManagement.jsx
// import React, { useState, useEffect } from 'react';
// import { useSelector, useDispatch } from 'react-redux';
// import { Plus } from 'lucide-react';
// import theme from '../theme';

// import Card from '../components/Card';
// import Button from '../components/Button';
// import Input from '../components/Input';
// import Select from '../components/Select';
// import Modal from '../components/Modal';
// import Table from '../components/Table';
// import Drawer from '../components/Drawer';

// import { addCase } from '../store/casesSlice';
// import {
//     getCases,
//     createCase,
//     addEntityToCase,
//     getAuditLogs,
// } from '../services/mysqlService';
// import { fetchGraphData } from '../services/graphService';
// import { setGraphData } from '../store/graphSlice';

// function CaseManagement({ onNavigate }) {
//     const dispatch = useDispatch();

//     // DYNAMIC USER SESSION FROM REDUX WITH LOCALSTORAGE FALLBACK
//     const currentUser = useSelector((state) => state.auth?.currentUser);
//     const user = currentUser || (() => {
//         try {
//             const raw = localStorage.getItem('ravel_user');
//             return raw ? JSON.parse(raw) : null;
//         } catch {
//             return null;
//         }
//     })();
//     const displayName = user?.fullName || user?.name || 'Auditor';
//     const displayRole = user?.role || 'Senior Auditor';

//     const [cases, setCases] = useState([]);
//     const [loading, setLoading] = useState(true);
//     const [auditLogs, setAuditLogs] = useState([]);
//     const [entityToLink, setEntityToLink] = useState('');
//     const [linkError, setLinkError] = useState('');

//     const graphNodes = useSelector((state) => state.graph?.nodes || []);

//     const [typeFilter, setTypeFilter] = useState('');
//     const [riskFilter, setRiskFilter] = useState('');
//     const [statusFilter, setStatusFilter] = useState('');
//     const [dateRangeFilter, setDateRangeFilter] = useState('');
//     const [timelineChecked, setTimelineChecked] = useState(true);

//     const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
//     const [selectedCase, setSelectedCase] = useState(null);
//     const [isDrawerOpen, setIsDrawerOpen] = useState(false);

//     const [newCaseData, setNewCaseData] = useState({
//         name: '',
//         type: 'Procurement Fraud',
//         entity: '',
//         riskLevel: 'High',
//         status: 'Open',
//     });

//     const formatDbCases = (dbCases) => {
//         const formatStatus = (st) => {
//             if (st === 'UNDER_REVIEW') return 'Under Review';
//             if (st === 'CLOSED') return 'Closed';
//             return 'Open';
//         };
//         return (dbCases || []).map((item, index) => {
//             const linked = item.linkedEntities || [];
//             const maxRisk = linked.reduce((max, e) => Math.max(max, Number(e.risk_score || 0)), 0);
//             const derivedRisk = maxRisk >= 70 ? 'High' : maxRisk >= 40 ? 'Medium' : 'Low';
//             const entitiesText = linked.length > 0
//                 ? linked.map((e) => `${e.entity_type}: ${e.name}`).join('\n')
//                 : 'No entities linked yet';
//             const identifiersText = linked.length > 0
//                 ? linked
//                     .map((e) =>
//                         e.gst_number
//                             ? `GST: ${e.gst_number}`
//                             : e.phone
//                                 ? `Phone: ${e.phone}`
//                                 : e.bank_account
//                                     ? `Bank: ${e.bank_account}`
//                                     : null
//                     )
//                     .filter(Boolean)
//                     .join('\n') || 'GST: ---'
//                 : 'GST: ---';

//             return {
//                 id: item.case_id || `#CA00${index + 1}`,
//                 type: item.fraud_type || 'Procurement Fraud',
//                 name: item.title || 'Unnamed Case',
//                 entities: entitiesText,
//                 identifiers: identifiersText,
//                 verifiedStatus: linked.length > 0 ? 'Verified' : 'Suggested',
//                 riskLevel: item.severity || derivedRisk,
//                 status: formatStatus(item.status),
//                 lastModified: 'Synced',
//             };
//         });
//     };

//     // Fetch cases and audit logs from MySQL on component mount
//     useEffect(() => {
//         async function loadMysqlCases() {
//             setLoading(true);
//             const [dbCases, logs] = await Promise.all([getCases(), getAuditLogs(6)]);
//             if (dbCases && dbCases.length > 0) {
//                 setCases(formatDbCases(dbCases));
//             } else {
//                 setCases([]);
//             }
//             setAuditLogs(logs || []);
//             if (graphNodes.length === 0) {
//                 const { nodes: dbNodes, edges: dbEdges, isFallback } = await fetchGraphData();
//                 if (!isFallback && dbNodes.length > 0) {
//                     dispatch(setGraphData({ nodes: dbNodes, edges: dbEdges }));
//                 }
//             }
//             setLoading(false);
//         }
//         loadMysqlCases();
//     }, [dispatch, graphNodes.length]);

//     // Filter logic
//     const filteredCases = cases.filter((item) => {
//         if (typeFilter && item.type !== typeFilter) return false;
//         if (riskFilter && item.riskLevel !== riskFilter) return false;
//         if (statusFilter && item.status !== statusFilter) return false;
//         return true;
//     });

//     const compactTextStyle = {
//         fontSize: '11.5px',
//         lineHeight: 1.35,
//         whiteSpace: 'pre-line',
//         maxWidth: '175px',
//         overflowWrap: 'anywhere',
//         color: theme.colors.textSecondary,
//     };

//     const miniBtnStyle = {
//         backgroundColor: theme.colors.surfaceHover,
//         border: `1px solid ${theme.colors.border}`,
//         color: theme.colors.textPrimary,
//         padding: '4px 8px',
//         borderRadius: '4px',
//         fontSize: '11px',
//         cursor: 'pointer',
//         whiteSpace: 'nowrap',
//     };

//     const columns = [
//         { header: 'Case ID', accessor: 'id', type: 'link' },
//         { header: 'Type', accessor: 'type' },
//         {
//             header: 'Name / Ref',
//             accessor: 'name',
//             render: (cellValue) => (
//                 <div style={{ maxWidth: '170px', whiteSpace: 'normal', lineHeight: 1.35, fontSize: '12px' }}>
//                     {cellValue || '-'}
//                 </div>
//             ),
//         },
//         {
//             header: 'Core Entities',
//             accessor: 'entities',
//             render: (cellValue) => <div style={compactTextStyle}>{cellValue || '-'}</div>,
//         },
//         {
//             header: 'Key Identifiers',
//             accessor: 'identifiers',
//             render: (cellValue) => <div style={compactTextStyle}>{cellValue || '-'}</div>,
//         },
//         { header: 'Status', accessor: 'verifiedStatus', type: 'badge' },
//         { header: 'Modified', accessor: 'lastModified' },
//         {
//             header: 'Action',
//             accessor: 'action',
//             render: (_cellValue, row) => (
//                 <div style={{ display: 'flex', gap: '6px', alignItems: 'center', whiteSpace: 'nowrap' }}>
//                     <button
//                         type="button"
//                         onClick={() => {
//                             if (onNavigate) {
//                                 onNavigate('/canvas');
//                             } else {
//                                 setSelectedCase(row);
//                                 setIsDrawerOpen(true);
//                             }
//                         }}
//                         style={miniBtnStyle}
//                     >
//                         View Graph
//                     </button>
//                     <button
//                         type="button"
//                         onClick={() => { setSelectedCase(row); setIsDrawerOpen(true); }}
//                         style={miniBtnStyle}
//                     >
//                         Add Entity
//                     </button>
//                 </div>
//             ),
//         },
//     ];

//     return (
//         <div
//             className="case-management-compact"
//             style={{
//                 display: 'flex',
//                 flexDirection: 'column',
//                 gap: '14px',
//                 padding: '16px 20px',
//                 backgroundColor: theme.colors.bg,
//                 width: '100%',
//                 maxWidth: '100%',
//                 boxSizing: 'border-box',
//                 overflowX: 'hidden',
//                 fontFamily: theme.fonts?.sans || 'sans-serif',
//             }}
//         >
//             {/* Tightens Table.jsx padding & removes horizontal scroll so all columns fit in one view */}
//             <style>{`
//                 .case-management-compact > div > div > div > div {
//                     overflow-x: visible !important;
//                 }
//                 .case-management-compact table {
//                     table-layout: auto;
//                     width: 100%;
//                 }
//                 .case-management-compact th,
//                 .case-management-compact td {
//                     padding: 9px 10px !important;
//                     font-size: 12px !important;
//                 }
//             `}</style>

//             {/* Dynamic Header */}
//             <div
//                 style={{
//                     display: 'flex',
//                     justifyContent: 'space-between',
//                     alignItems: 'center',
//                     flexWrap: 'wrap',
//                     gap: '8px',
//                     minWidth: 0,
//                 }}
//             >
//                 <div style={{ minWidth: 0 }}>
//                     <h1 style={{ color: theme.colors.textPrimary, fontSize: '24px', fontWeight: 600, margin: 0 }}>
//                         Case Management & Investigation Workspace
//                     </h1>
//                     <span style={{ color: theme.colors.textSecondary, fontSize: '13px' }}>
//                         Logged in: {displayName} ({displayRole}) &nbsp;&nbsp;|&nbsp;&nbsp; Timeline &nbsp;
//                         <input
//                             type="checkbox"
//                             checked={timelineChecked}
//                             onChange={(e) => setTimelineChecked(e.target.checked)}
//                             style={{ verticalAlign: 'middle', cursor: 'pointer' }}
//                         />
//                     </span>
//                 </div>
//             </div>

//             {/* Main Content + Right Sidebar */}
//             <div
//                 style={{
//                     display: 'flex',
//                     flexWrap: 'wrap',
//                     gap: '16px',
//                     alignItems: 'flex-start',
//                     width: '100%',
//                     minWidth: 0,
//                 }}
//             >
//                 {/* Left Column */}
//                 <div style={{ flex: '1 1 760px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
//                     <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
//                         <h3 style={{ color: theme.colors.textPrimary, fontSize: '16px', fontWeight: 600, margin: 0 }}>
//                             Unified Case Master List
//                         </h3>
//                         <Button variant="primary" onClick={() => setIsCreateModalOpen(true)}>
//                             <Plus size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} /> Create New Case
//                         </Button>
//                     </div>

//                     {/* Filter Bar */}
//                     <Card padding="10px" style={{ width: '100%', boxSizing: 'border-box' }}>
//                         <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px', minWidth: 0 }}>
//                             <Select
//                                 label="Case Type"
//                                 placeholder="All Types"
//                                 value={typeFilter}
//                                 onChange={(e) => setTypeFilter(e.target.value)}
//                                 options={[
//                                     { label: 'All Types', value: '' },
//                                     { label: 'Procurement Fraud', value: 'Procurement Fraud' },
//                                     { label: 'Conflict of Interest', value: 'Conflict of Interest' },
//                                     { label: 'Insider Trading', value: 'Insider Trading' },
//                                 ]}
//                             />
//                             <Select
//                                 label="Risk Level"
//                                 placeholder="All Risks"
//                                 value={riskFilter}
//                                 onChange={(e) => setRiskFilter(e.target.value)}
//                                 options={[
//                                     { label: 'All Risks', value: '' },
//                                     { label: 'High', value: 'High' },
//                                     { label: 'Medium', value: 'Medium' },
//                                     { label: 'Low', value: 'Low' },
//                                 ]}
//                             />
//                             <Select
//                                 label="Status"
//                                 placeholder="All Statuses"
//                                 value={statusFilter}
//                                 onChange={(e) => setStatusFilter(e.target.value)}
//                                 options={[
//                                     { label: 'All Statuses', value: '' },
//                                     { label: 'Open', value: 'Open' },
//                                     { label: 'Under Review', value: 'Under Review' },
//                                     { label: 'Closed', value: 'Closed' },
//                                 ]}
//                             />
//                             <Select
//                                 label="Date Range"
//                                 placeholder="All Time"
//                                 value={dateRangeFilter}
//                                 onChange={(e) => setDateRangeFilter(e.target.value)}
//                                 options={[
//                                     { label: 'All Time', value: '' },
//                                     { label: 'Last 30 days', value: '30days' },
//                                     { label: 'Last 6 months', value: '6months' },
//                                 ]}
//                             />
//                         </div>
//                     </Card>

//                     {/* Table Component */}
//                     <Table
//                         columns={columns}
//                         data={filteredCases}
//                         emptyText={loading ? 'Loading cases from MySQL...' : 'No cases recorded.'}
//                     />
//                 </div>

//                 {/* Right Column */}
//                 <div style={{ flex: '0 0 250px', maxWidth: '260px', minWidth: '220px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
//                     <Card padding="12px" style={{ boxSizing: 'border-box' }}>
//                         <h4
//                             style={{
//                                 color: theme.colors.textPrimary,
//                                 fontSize: '13px',
//                                 margin: '0 0 8px 0',
//                                 borderBottom: `1px solid ${theme.colors.border}`,
//                                 paddingBottom: '6px',
//                             }}
//                         >
//                             Case Management Statistics
//                         </h4>
//                         <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: theme.colors.textSecondary }}>
//                             <div style={{ display: 'flex', justifyContent: 'space-between' }}>
//                                 <span>Total Cases:</span>
//                                 <strong style={{ color: theme.colors.textPrimary }}>{cases.length}</strong>
//                             </div>
//                             <div style={{ display: 'flex', justifyContent: 'space-between' }}>
//                                 <span>Open Cases:</span>
//                                 <strong style={{ color: '#ef4444' }}>{cases.filter((c) => c.status === 'Open').length} (Critical)</strong>
//                             </div>
//                         </div>
//                     </Card>

//                     <Card padding="12px" style={{ boxSizing: 'border-box' }}>
//                         <h4 style={{ color: theme.colors.textPrimary, fontSize: '13px', margin: '0 0 8px 0' }}>
//                             Case Activity Log
//                         </h4>
//                         <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '11px', color: theme.colors.textPrimary }}>
//                             <div>Auditor session active: {displayName}</div>
//                             {auditLogs.length > 0 ? (
//                                 auditLogs.slice(0, 4).map((log) => (
//                                     <div key={log.log_id} style={{ borderTop: `1px solid ${theme.colors.border}`, paddingTop: '5px' }}>
//                                         {log.action}
//                                     </div>
//                                 ))
//                             ) : (
//                                 <div style={{ borderTop: `1px solid ${theme.colors.border}`, paddingTop: '5px' }}>Ready for new case initialization</div>
//                             )}
//                         </div>
//                     </Card>
//                 </div>
//             </div>

//             {/* Modal for Creating New Case */}
//             <Modal
//                 isOpen={isCreateModalOpen}
//                 onClose={() => setIsCreateModalOpen(false)}
//                 title="Create New Investigation Case"
//             >
//                 <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
//                     <Input
//                         label="Case Name / Reference"
//                         required
//                         placeholder="e.g., Vendor Verification Audit"
//                         value={newCaseData.name}
//                         onChange={(e) => setNewCaseData({ ...newCaseData, name: e.target.value })}
//                     />
//                     <Select
//                         label="Case Type"
//                         value={newCaseData.type}
//                         onChange={(e) => setNewCaseData({ ...newCaseData, type: e.target.value })}
//                         options={[
//                             { label: 'Procurement Fraud', value: 'Procurement Fraud' },
//                             { label: 'Conflict of Interest', value: 'Conflict of Interest' },
//                             { label: 'Insider Trading', value: 'Insider Trading' },
//                         ]}
//                     />
//                     <Select
//                         label="Risk Level"
//                         value={newCaseData.riskLevel}
//                         onChange={(e) => setNewCaseData({ ...newCaseData, riskLevel: e.target.value })}
//                         options={[
//                             { label: 'High', value: 'High' },
//                             { label: 'Medium', value: 'Medium' },
//                             { label: 'Low', value: 'Low' },
//                         ]}
//                     />
//                     <Select
//                         label="Initial Status"
//                         value={newCaseData.status}
//                         onChange={(e) => setNewCaseData({ ...newCaseData, status: e.target.value })}
//                         options={[
//                             { label: 'Open', value: 'Open' },
//                             { label: 'Under Review', value: 'Under Review' },
//                             { label: 'Closed', value: 'Closed' },
//                         ]}
//                     />
//                     <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
//                         <Button variant="secondary" onClick={() => setIsCreateModalOpen(false)}>Cancel</Button>
//                         <Button
//                             variant="primary"
//                             onClick={async () => {
//                                 if (!newCaseData.name) return;

//                                 const caseId = `CASE-${Date.now().toString().slice(-4)}`;
//                                 const newDbRecord = {
//                                     case_id: caseId,
//                                     title: newCaseData.name,
//                                     fraud_type: newCaseData.type,
//                                     status: newCaseData.status,
//                                     max_auditors: 2,
//                                 };

//                                 try {
//                                     const saved = await createCase(newDbRecord);
//                                     if (saved) {
//                                         const refreshed = await getCases();
//                                         setCases(formatDbCases(refreshed));
//                                         dispatch(addCase(saved));
//                                         const logs = await getAuditLogs(6);
//                                         setAuditLogs(logs);
//                                     }
//                                 } catch (err) {
//                                     alert(err.message || 'Failed to save case in MySQL.');
//                                 }

//                                 setIsCreateModalOpen(false);
//                                 setNewCaseData({ name: '', type: 'Procurement Fraud', entity: '', riskLevel: 'High', status: 'Open' });
//                             }}
//                         >
//                             Save Case
//                         </Button>
//                     </div>
//                 </div>
//             </Modal>

//             {/* Drawer */}
//             <Drawer
//                 isOpen={isDrawerOpen}
//                 onClose={() => setIsDrawerOpen(false)}
//                 title={selectedCase ? `Case Inspector: ${selectedCase.id}` : 'Case Workspace'}
//                 width="440px"
//             >
//                 {selectedCase && (
//                     <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
//                         <div>
//                             <span style={{ fontSize: '11px', color: theme.colors.textMuted, textTransform: 'uppercase' }}>{selectedCase.type}</span>
//                             <h3 style={{ color: theme.colors.textPrimary, margin: '2px 0', fontSize: '16px' }}>{selectedCase.name}</h3>
//                         </div>
//                         <div style={{ backgroundColor: theme.colors.surfaceHover, padding: '12px', borderRadius: '6px' }}>
//                             <span style={{ fontSize: '12px', color: theme.colors.textMuted, display: 'block', marginBottom: '4px' }}>Core Entities Connected:</span>
//                             <pre style={{ margin: 0, fontSize: '12px', fontFamily: 'inherit', color: theme.colors.textPrimary, whiteSpace: 'pre-wrap' }}>{selectedCase.entities}</pre>
//                         </div>
//                         <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: `1px solid ${theme.colors.border}`, paddingTop: '12px' }}>
//                             <span style={{ fontSize: '12px', fontWeight: 600, color: theme.colors.textPrimary }}>Assign Entity to Case (Max 1 Active Case per Entity)</span>
//                             <select
//                                 value={entityToLink}
//                                 onChange={(e) => { setEntityToLink(e.target.value); setLinkError(''); }}
//                                 style={{ backgroundColor: theme.colors.bg, color: theme.colors.textPrimary, border: `1px solid ${theme.colors.border}`, borderRadius: '6px', padding: '8px', fontSize: '12px' }}
//                             >
//                                 <option value="">Select entity...</option>
//                                 {graphNodes.map((n) => (
//                                     <option key={n.id} value={n.id}>
//                                         {n.data?.type || n.entityType}: {n.data?.label || n.label} ({n.id})
//                                     </option>
//                                 ))}
//                             </select>
//                             {linkError && (
//                                 <span style={{ fontSize: '11px', color: '#f87171' }}>{linkError}</span>
//                             )}
//                             <Button
//                                 variant="primary"
//                                 onClick={async () => {
//                                     if (!entityToLink) return;
//                                     setLinkError('');
//                                     try {
//                                         await addEntityToCase(selectedCase.id, entityToLink);
//                                         const refreshed = await getCases();
//                                         const formatted = formatDbCases(refreshed);
//                                         setCases(formatted);
//                                         const updated = formatted.find((c) => c.id === selectedCase.id);
//                                         if (updated) setSelectedCase(updated);
//                                         const logs = await getAuditLogs(6);
//                                         setAuditLogs(logs);
//                                         setEntityToLink('');
//                                     } catch (err) {
//                                         setLinkError(err.message || 'Could not assign entity to case.');
//                                     }
//                                 }}
//                             >
//                                 Link Entity to Case
//                             </Button>
//                         </div>
//                     </div>
//                 )}
//             </Drawer>
//         </div>
//     );
// }

// export default CaseManagement;






// src/pages/CaseManagement.jsx
import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Plus } from 'lucide-react';
import theme from '../theme';

import Card from '../components/Card';
import Button from '../components/Button';
import Input from '../components/Input';
import Select from '../components/Select';
import Modal from '../components/Modal';
import Table from '../components/Table';
import Drawer from '../components/Drawer';

import { addCase } from '../store/casesSlice';
import {
    getCases,
    createCase,
    addEntityToCase,
    getAuditLogs,
} from '../services/mysqlService';
import { fetchGraphData } from '../services/graphService';
import { setGraphData } from '../store/graphSlice';

function CaseManagement({ onNavigate }) {
    const dispatch = useDispatch();

    // DYNAMIC USER SESSION FROM REDUX WITH LOCALSTORAGE FALLBACK
    const currentUser = useSelector((state) => state.auth?.currentUser);
    const user = currentUser || (() => {
        try {
            const raw = localStorage.getItem('ravel_user');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    })();
    const displayName = user?.fullName || user?.name || 'Auditor';
    const displayRole = user?.role || 'Senior Auditor';

    const [cases, setCases] = useState([]);
    const [loading, setLoading] = useState(true);
    const [auditLogs, setAuditLogs] = useState([]);
    const [entityToLink, setEntityToLink] = useState('');
    const [linkError, setLinkError] = useState('');

    const graphNodes = useSelector((state) => state.graph?.nodes || []);

    const [typeFilter, setTypeFilter] = useState('');
    const [riskFilter, setRiskFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [dateRangeFilter, setDateRangeFilter] = useState('');
    const [timelineChecked, setTimelineChecked] = useState(true);

    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [selectedCase, setSelectedCase] = useState(null);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);

    const [newCaseData, setNewCaseData] = useState({
        name: '',
        type: 'Procurement Fraud',
        entity: '',
        riskLevel: 'High',
        status: 'Open',
    });

    const formatDbCases = (dbCases) => {
        const formatStatus = (st) => {
            if (st === 'UNDER_REVIEW') return 'Under Review';
            if (st === 'CLOSED') return 'Closed';
            return 'Open';
        };
        return (dbCases || []).map((item, index) => {
            const linked = item.linkedEntities || [];
            const maxRisk = linked.reduce((max, e) => Math.max(max, Number(e.risk_score || 0)), 0);
            const derivedRisk = maxRisk >= 70 ? 'High' : maxRisk >= 40 ? 'Medium' : 'Low';
            const entitiesText = linked.length > 0
                ? linked.map((e) => `${e.entity_type}: ${e.name}`).join('\n')
                : 'No entities linked yet';
            const identifiersText = linked.length > 0
                ? linked
                    .map((e) =>
                        e.gst_number
                            ? `GST: ${e.gst_number}`
                            : e.phone
                                ? `Phone: ${e.phone}`
                                : e.bank_account
                                    ? `Bank: ${e.bank_account}`
                                    : null
                    )
                    .filter(Boolean)
                    .join('\n') || 'GST: ---'
                : 'GST: ---';

            return {
                id: item.case_id || `#CA00${index + 1}`,
                type: item.fraud_type || 'Procurement Fraud',
                name: item.title || 'Unnamed Case',
                entities: entitiesText,
                identifiers: identifiersText,
                verifiedStatus: linked.length > 0 ? 'Verified' : 'Suggested',
                riskLevel: item.severity || derivedRisk,
                status: formatStatus(item.status),
                lastModified: 'Synced',
            };
        });
    };

    // Fetch cases and audit logs from MySQL on component mount
    useEffect(() => {
        async function loadMysqlCases() {
            setLoading(true);
            const [dbCases, logs] = await Promise.all([getCases(), getAuditLogs(6)]);
            if (dbCases && dbCases.length > 0) {
                setCases(formatDbCases(dbCases));
            } else {
                setCases([]);
            }
            setAuditLogs(logs || []);
            if (graphNodes.length === 0) {
                const { nodes: dbNodes, edges: dbEdges, isFallback } = await fetchGraphData();
                if (!isFallback && dbNodes.length > 0) {
                    dispatch(setGraphData({ nodes: dbNodes, edges: dbEdges }));
                }
            }
            setLoading(false);
        }
        loadMysqlCases();
    }, [dispatch, graphNodes.length]);

    // Filter logic
    const filteredCases = cases.filter((item) => {
        if (typeFilter && item.type !== typeFilter) return false;
        if (riskFilter && item.riskLevel !== riskFilter) return false;
        if (statusFilter && item.status !== statusFilter) return false;
        return true;
    });

    const compactTextStyle = {
        fontSize: '11.5px',
        lineHeight: 1.35,
        whiteSpace: 'pre-line',
        maxWidth: '175px',
        overflowWrap: 'anywhere',
        color: theme.colors.textSecondary,
    };

    const miniBtnStyle = {
        backgroundColor: theme.colors.surfaceHover,
        border: `1px solid ${theme.colors.border}`,
        color: theme.colors.textPrimary,
        padding: '4px 8px',
        borderRadius: '4px',
        fontSize: '11px',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
    };

    const columns = [
        { header: 'Case ID', accessor: 'id', type: 'link' },
        { header: 'Type', accessor: 'type' },
        {
            header: 'Name / Ref',
            accessor: 'name',
            render: (cellValue) => (
                <div style={{ maxWidth: '170px', whiteSpace: 'normal', lineHeight: 1.35, fontSize: '12px' }}>
                    {cellValue || '-'}
                </div>
            ),
        },
        {
            header: 'Core Entities',
            accessor: 'entities',
            render: (cellValue) => <div style={compactTextStyle}>{cellValue || '-'}</div>,
        },
        {
            header: 'Key Identifiers',
            accessor: 'identifiers',
            render: (cellValue) => <div style={compactTextStyle}>{cellValue || '-'}</div>,
        },
        { header: 'Status', accessor: 'verifiedStatus', type: 'badge' },
        { header: 'Modified', accessor: 'lastModified' },
        {
            header: 'Action',
            accessor: 'action',
            render: (_cellValue, row) => (
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', whiteSpace: 'nowrap' }}>
                    <button
                        type="button"
                        onClick={() => {
                            if (onNavigate) {
                                onNavigate('/canvas');
                            } else {
                                setSelectedCase(row);
                                setIsDrawerOpen(true);
                            }
                        }}
                        style={miniBtnStyle}
                    >
                        View Graph
                    </button>
                    <button
                        type="button"
                        onClick={() => { setSelectedCase(row); setIsDrawerOpen(true); }}
                        style={miniBtnStyle}
                    >
                        Add Entity
                    </button>
                </div>
            ),
        },
    ];

    const verifiedCount = cases.filter((c) => c.verifiedStatus === 'Verified').length;
    const underReviewCount = cases.filter((c) => c.status === 'Under Review').length;
    const closedCount = cases.filter((c) => c.status === 'Closed').length;

    return (
        <div
            className="case-management-compact"
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                padding: '16px 20px 14px 20px',
                backgroundColor: theme.colors.bg,
                height: 'auto',
                width: '100%',
                maxWidth: '100%',
                boxSizing: 'border-box',
                overflowX: 'hidden',
                fontFamily: theme.fonts?.sans || 'sans-serif',
            }}
        >
            <style>{`
                .case-management-compact > div > div > div > div {
                    overflow-x: visible !important;
                }
                .case-management-compact table {
                    table-layout: auto;
                    width: 100%;
                }
                .case-management-compact th,
                .case-management-compact td {
                    padding: 9px 10px !important;
                    font-size: 12px !important;
                }
            `}</style>

            {/* Dynamic Header */}
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px',
                    minWidth: 0,
                }}
            >
                <div style={{ minWidth: 0 }}>
                    <h1 style={{ color: theme.colors.textPrimary, fontSize: '24px', fontWeight: 600, margin: 0 }}>
                        Case Management & Investigation Workspace
                    </h1>
                    <span style={{ color: theme.colors.textSecondary, fontSize: '13px' }}>
                        Logged in: {displayName} ({displayRole}) &nbsp;&nbsp;|&nbsp;&nbsp; Timeline &nbsp;
                        <input
                            type="checkbox"
                            checked={timelineChecked}
                            onChange={(e) => setTimelineChecked(e.target.checked)}
                            style={{ verticalAlign: 'middle', cursor: 'pointer' }}
                        />
                    </span>
                </div>
            </div>

            {/* Main Content + Right Sidebar */}
            <div
                style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '16px',
                    alignItems: 'flex-start',
                    width: '100%',
                    minWidth: 0,
                }}
            >
                {/* Left Column */}
                <div style={{ flex: '1 1 760px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                        <h3 style={{ color: theme.colors.textPrimary, fontSize: '16px', fontWeight: 600, margin: 0 }}>
                            Unified Case Master List
                        </h3>
                        <Button variant="primary" onClick={() => setIsCreateModalOpen(true)}>
                            <Plus size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} /> Create New Case
                        </Button>
                    </div>

                    {/* Filter Bar */}
                    <Card padding="10px" style={{ width: '100%', boxSizing: 'border-box' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px', minWidth: 0 }}>
                            <Select
                                label="Case Type"
                                placeholder="All Types"
                                value={typeFilter}
                                onChange={(e) => setTypeFilter(e.target.value)}
                                options={[
                                    { label: 'All Types', value: '' },
                                    { label: 'Procurement Fraud', value: 'Procurement Fraud' },
                                    { label: 'Conflict of Interest', value: 'Conflict of Interest' },
                                    { label: 'Insider Trading', value: 'Insider Trading' },
                                ]}
                            />
                            <Select
                                label="Risk Level"
                                placeholder="All Risks"
                                value={riskFilter}
                                onChange={(e) => setRiskFilter(e.target.value)}
                                options={[
                                    { label: 'All Risks', value: '' },
                                    { label: 'High', value: 'High' },
                                    { label: 'Medium', value: 'Medium' },
                                    { label: 'Low', value: 'Low' },
                                ]}
                            />
                            <Select
                                label="Status"
                                placeholder="All Statuses"
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                options={[
                                    { label: 'All Statuses', value: '' },
                                    { label: 'Open', value: 'Open' },
                                    { label: 'Under Review', value: 'Under Review' },
                                    { label: 'Closed', value: 'Closed' },
                                ]}
                            />
                            <Select
                                label="Date Range"
                                placeholder="All Time"
                                value={dateRangeFilter}
                                onChange={(e) => setDateRangeFilter(e.target.value)}
                                options={[
                                    { label: 'All Time', value: '' },
                                    { label: 'Last 30 days', value: '30days' },
                                    { label: 'Last 6 months', value: '6months' },
                                ]}
                            />
                        </div>
                    </Card>

                    {/* Table Component */}
                    <Table
                        columns={columns}
                        data={filteredCases}
                        emptyText={loading ? 'Loading cases from MySQL...' : 'No cases recorded.'}
                    />

                    {/* Compact Bottom Status Strip to keep page balanced without empty void */}
                    <Card padding="10px 14px" style={{ width: '100%', boxSizing: 'border-box' }}>
                        <div
                            style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '12px',
                                fontSize: '12px',
                                color: theme.colors.textSecondary,
                            }}
                        >
                            <span>
                                Showing <strong style={{ color: theme.colors.textPrimary }}>{filteredCases.length}</strong> of{' '}
                                <strong style={{ color: theme.colors.textPrimary }}>{cases.length}</strong> audit cases
                            </span>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
                                <span>Verified: <strong style={{ color: theme.colors.textPrimary }}>{verifiedCount}</strong></span>
                                <span>Under Review: <strong style={{ color: theme.colors.textPrimary }}>{underReviewCount}</strong></span>
                                <span>Closed: <strong style={{ color: theme.colors.textPrimary }}>{closedCount}</strong></span>
                            </div>
                        </div>
                    </Card>
                </div>

                {/* Right Column */}
                <div style={{ flex: '0 0 250px', maxWidth: '260px', minWidth: '220px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <Card padding="12px" style={{ boxSizing: 'border-box' }}>
                        <h4
                            style={{
                                color: theme.colors.textPrimary,
                                fontSize: '13px',
                                margin: '0 0 8px 0',
                                borderBottom: `1px solid ${theme.colors.border}`,
                                paddingBottom: '6px',
                            }}
                        >
                            Case Management Statistics
                        </h4>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: theme.colors.textSecondary }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>Total Cases:</span>
                                <strong style={{ color: theme.colors.textPrimary }}>{cases.length}</strong>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>Open Cases:</span>
                                <strong style={{ color: '#ef4444' }}>{cases.filter((c) => c.status === 'Open').length} (Critical)</strong>
                            </div>
                        </div>
                    </Card>

                    <Card padding="12px" style={{ boxSizing: 'border-box' }}>
                        <h4 style={{ color: theme.colors.textPrimary, fontSize: '13px', margin: '0 0 8px 0' }}>
                            Case Activity Log
                        </h4>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '11px', color: theme.colors.textPrimary }}>
                            <div>Auditor session active: {displayName}</div>
                            {auditLogs.length > 0 ? (
                                auditLogs.slice(0, 4).map((log) => (
                                    <div key={log.log_id} style={{ borderTop: `1px solid ${theme.colors.border}`, paddingTop: '5px' }}>
                                        {log.action}
                                    </div>
                                ))
                            ) : (
                                <div style={{ borderTop: `1px solid ${theme.colors.border}`, paddingTop: '5px' }}>Ready for new case initialization</div>
                            )}
                        </div>
                    </Card>
                </div>
            </div>

            {/* Modal for Creating New Case */}
            <Modal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                title="Create New Investigation Case"
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <Input
                        label="Case Name / Reference"
                        required
                        placeholder="e.g., Vendor Verification Audit"
                        value={newCaseData.name}
                        onChange={(e) => setNewCaseData({ ...newCaseData, name: e.target.value })}
                    />
                    <Select
                        label="Case Type"
                        value={newCaseData.type}
                        onChange={(e) => setNewCaseData({ ...newCaseData, type: e.target.value })}
                        options={[
                            { label: 'Procurement Fraud', value: 'Procurement Fraud' },
                            { label: 'Conflict of Interest', value: 'Conflict of Interest' },
                            { label: 'Insider Trading', value: 'Insider Trading' },
                        ]}
                    />
                    <Select
                        label="Risk Level"
                        value={newCaseData.riskLevel}
                        onChange={(e) => setNewCaseData({ ...newCaseData, riskLevel: e.target.value })}
                        options={[
                            { label: 'High', value: 'High' },
                            { label: 'Medium', value: 'Medium' },
                            { label: 'Low', value: 'Low' },
                        ]}
                    />
                    <Select
                        label="Initial Status"
                        value={newCaseData.status}
                        onChange={(e) => setNewCaseData({ ...newCaseData, status: e.target.value })}
                        options={[
                            { label: 'Open', value: 'Open' },
                            { label: 'Under Review', value: 'Under Review' },
                            { label: 'Closed', value: 'Closed' },
                        ]}
                    />
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                        <Button variant="secondary" onClick={() => setIsCreateModalOpen(false)}>Cancel</Button>
                        <Button
                            variant="primary"
                            onClick={async () => {
                                if (!newCaseData.name) return;

                                const caseId = `CASE-${Date.now().toString().slice(-4)}`;
                                const newDbRecord = {
                                    case_id: caseId,
                                    title: newCaseData.name,
                                    fraud_type: newCaseData.type,
                                    status: newCaseData.status,
                                    max_auditors: 2,
                                };

                                try {
                                    const saved = await createCase(newDbRecord);
                                    if (saved) {
                                        const refreshed = await getCases();
                                        setCases(formatDbCases(refreshed));
                                        dispatch(addCase(saved));
                                        const logs = await getAuditLogs(6);
                                        setAuditLogs(logs);
                                    }
                                } catch (err) {
                                    alert(err.message || 'Failed to save case in MySQL.');
                                }

                                setIsCreateModalOpen(false);
                                setNewCaseData({ name: '', type: 'Procurement Fraud', entity: '', riskLevel: 'High', status: 'Open' });
                            }}
                        >
                            Save Case
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Drawer */}
            <Drawer
                isOpen={isDrawerOpen}
                onClose={() => setIsDrawerOpen(false)}
                title={selectedCase ? `Case Inspector: ${selectedCase.id}` : 'Case Workspace'}
                width="440px"
            >
                {selectedCase && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div>
                            <span style={{ fontSize: '11px', color: theme.colors.textMuted, textTransform: 'uppercase' }}>{selectedCase.type}</span>
                            <h3 style={{ color: theme.colors.textPrimary, margin: '2px 0', fontSize: '16px' }}>{selectedCase.name}</h3>
                        </div>
                        <div style={{ backgroundColor: theme.colors.surfaceHover, padding: '12px', borderRadius: '6px' }}>
                            <span style={{ fontSize: '12px', color: theme.colors.textMuted, display: 'block', marginBottom: '4px' }}>Core Entities Connected:</span>
                            <pre style={{ margin: 0, fontSize: '12px', fontFamily: 'inherit', color: theme.colors.textPrimary, whiteSpace: 'pre-wrap' }}>{selectedCase.entities}</pre>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: `1px solid ${theme.colors.border}`, paddingTop: '12px' }}>
                            <span style={{ fontSize: '12px', fontWeight: 600, color: theme.colors.textPrimary }}>Assign Entity to Case (Max 1 Active Case per Entity)</span>
                            <select
                                value={entityToLink}
                                onChange={(e) => { setEntityToLink(e.target.value); setLinkError(''); }}
                                style={{ backgroundColor: theme.colors.bg, color: theme.colors.textPrimary, border: `1px solid ${theme.colors.border}`, borderRadius: '6px', padding: '8px', fontSize: '12px' }}
                            >
                                <option value="">Select entity...</option>
                                {graphNodes.map((n) => (
                                    <option key={n.id} value={n.id}>
                                        {n.data?.type || n.entityType}: {n.data?.label || n.label} ({n.id})
                                    </option>
                                ))}
                            </select>
                            {linkError && (
                                <span style={{ fontSize: '11px', color: '#f87171' }}>{linkError}</span>
                            )}
                            <Button
                                variant="primary"
                                onClick={async () => {
                                    if (!entityToLink) return;
                                    setLinkError('');
                                    try {
                                        await addEntityToCase(selectedCase.id, entityToLink);
                                        const refreshed = await getCases();
                                        const formatted = formatDbCases(refreshed);
                                        setCases(formatted);
                                        const updated = formatted.find((c) => c.id === selectedCase.id);
                                        if (updated) setSelectedCase(updated);
                                        const logs = await getAuditLogs(6);
                                        setAuditLogs(logs);
                                        setEntityToLink('');
                                    } catch (err) {
                                        setLinkError(err.message || 'Could not assign entity to case.');
                                    }
                                }}
                            >
                                Link Entity to Case
                            </Button>
                        </div>
                    </div>
                )}
            </Drawer>
        </div>
    );
}

export default CaseManagement;