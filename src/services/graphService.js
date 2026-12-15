// src/services/graphService.js
import { apiRequest } from './apiClient';
import { initialNodes, initialEdges } from '../data/mockData';

const POSITIONS_STORAGE_KEY = 'ravel_node_positions';
const REASONING_STORAGE_KEY = 'ravel_ai_reasoning';

const DEFAULT_SEED_POSITIONS = {
  'EMP-001': { x: 100, y: 150 },
  'EMP-002': { x: 320, y: 80 },
  'VEN-001': { x: 550, y: 80 },
  'VEN-002': { x: 580, y: 320 },
  'VEN-003': { x: 100, y: 440 },
  'VEN-004': { x: 760, y: 420 },
  'INV-001': { x: 760, y: 80 },
  'INV-002': { x: 300, y: 520 },
  'TXN-001': { x: 780, y: 260 },
  'TXN-002': { x: 580, y: 460 },
};

function readStorageMap(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeStorageMap(key, map) {
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function cacheEdgeReasoning(linkId, reasoning) {
  if (!linkId || !reasoning) return;
  const map = readStorageMap(REASONING_STORAGE_KEY);
  map[String(linkId)] = reasoning;
  writeStorageMap(REASONING_STORAGE_KEY, map);
}

function getCachedReasoning(linkId) {
  const map = readStorageMap(REASONING_STORAGE_KEY);
  return map[String(linkId)] || '';
}

function formatEntityTypeForUi(dbType) {
  const upper = String(dbType || 'Entity').toUpperCase();
  if (upper === 'EMPLOYEE') return 'Employee';
  if (upper === 'VENDOR') return 'Vendor';
  if (upper === 'INVOICE') return 'Invoice';
  if (upper === 'TXN' || upper === 'TRANSACTION') return 'Txn';
  return 'Entity';
}

export function deriveRiskLevel(score) {
  const num = Number(score || 0);
  if (num >= 70) return 'Critical';
  if (num >= 40) return 'High';
  return 'Low';
}

function mapEntityRowToNode(row, index, savedPositions) {
  const id = String(row.entity_id);
  const fallbackPos = DEFAULT_SEED_POSITIONS[id] || {
    x: 120 + (index % 4) * 210,
    y: 100 + Math.floor(index / 4) * 160,
  };
  const position = savedPositions[id] || fallbackPos;

  const uiType = formatEntityTypeForUi(row.entity_type);
  const riskScore = Number(row.risk_score ?? 0);
  const riskLevel = deriveRiskLevel(riskScore);
  const formattedDate = row.invoice_date
    ? String(row.invoice_date).slice(0, 10)
    : '';

  return {
    id,
    type: 'entityNode',
    position,
    data: {
      label: row.name,
      type: uiType,
      dept: row.department || row.role_title || '',
      role: row.role_title || row.department || '',
      gst: row.gst_number || '',
      phone: row.phone || '',
      bankAccount: row.bank_account || '',
      riskScore,
      riskLevel,
      amount: row.amount != null ? String(row.amount) : '',
      date: formattedDate,
      approverId: row.approver_id || '',
      vendorId: row.vendor_id || '',
      status: row.category || 'Active',
      sender: uiType === 'Txn' ? row.category || '' : '',
    },
    label: row.name,
    entityType: uiType,
    role: row.role_title || row.department || '',
    gst: row.gst_number || '',
    risk_score: riskScore,
    amount: row.amount != null ? String(row.amount) : '',
    date: formattedDate,
    invoice_date: formattedDate || null,
  };
}

function mapRelationshipRowToEdge(row) {
  const isSuggested = String(row.status).toUpperCase() === 'SUGGESTED';
  const linkId = String(row.link_id);
  const cachedReasoning = getCachedReasoning(linkId);
  const relationLabel = row.label || (isSuggested ? 'Suggested' : 'Approved');

  return {
    id: linkId,
    source: String(row.source_id),
    target: String(row.target_id),
    type: 'edgeBadge',
    data: {
      label: isSuggested ? 'Suggested' : 'Approved',
      relation: relationLabel,
      isSuggested,
      amount: row.amount,
      reasoning:
        cachedReasoning ||
        (isSuggested
          ? `${relationLabel.replace(/_/g, ' ')}: ${row.source_name || row.source_id} linked with ${row.target_name || row.target_id}`
          : undefined),
    },
    label: isSuggested ? 'Suggested' : 'Approved',
    is_suggested: isSuggested,
  };
}

export async function fetchGraphData() {
  try {
    const [entitiesRes, relsRes] = await Promise.all([
      apiRequest('/entities'),
      apiRequest('/relationships'),
    ]);

    const savedPositions = readStorageMap(POSITIONS_STORAGE_KEY);
    const nodes = (entitiesRes.entities || []).map((row, idx) =>
      mapEntityRowToNode(row, idx, savedPositions)
    );
    const edges = (relsRes.relationships || []).map(mapRelationshipRowToEdge);

    return {
      nodes,
      edges,
      counts: entitiesRes.counts || [],
      relationshipSummary: relsRes.summary || [],
      isFallback: false,
    };
  } catch (err) {
    console.warn('MySQL API unavailable, falling back to local initial graph data:', err.message);
    return { nodes: initialNodes, edges: initialEdges, isFallback: true };
  }
}

export async function saveNode(node) {
  const nodeData = node.data || {};
  if (node.position) {
    updateNodePositionInDb(node.id, node.position);
  }

  const payload = {
    entity_id: String(node.id),
    entity_type: nodeData.type || node.entityType || node.type || 'Vendor',
    name: nodeData.label || node.label || `Entity #${node.id}`,
    risk_score: Number(nodeData.riskScore ?? node.risk_score ?? 0),
    department: nodeData.dept || nodeData.metadata?.dept || null,
    role_title: nodeData.role || nodeData.dept || null,
    category: nodeData.status || nodeData.sender || null,
    gst_number: nodeData.gst || node.gst || nodeData.metadata?.gst || null,
    phone: nodeData.phone || nodeData.metadata?.phone || null,
    bank_account: nodeData.bankAccount || nodeData.metadata?.bank || null,
    amount: nodeData.amount ?? node.amount ?? nodeData.metadata?.amount ?? null,
    approver_id: nodeData.approverId || node.approver_id || null,
    vendor_id: nodeData.vendorId || node.vendor_id || null,
    invoice_date:
      node.invoice_date || node.date || nodeData.date || nodeData.metadata?.date || null,
  };

  const res = await apiRequest('/entities', {
    method: 'POST',
    body: payload,
  });

  const savedPositions = readStorageMap(POSITIONS_STORAGE_KEY);
  return mapEntityRowToNode(res.entity, 0, savedPositions);
}

export async function saveEdge(edge) {
  const isSuggested = Boolean(edge.data?.isSuggested ?? edge.is_suggested ?? false);
  const relationLabel =
    edge.data?.relation || edge.data?.label || edge.label || (isSuggested ? 'SUGGESTED' : 'APPROVED');

  if (edge.data?.reasoning) {
    cacheEdgeReasoning(edge.id, edge.data.reasoning);
  }

  return apiRequest('/relationships', {
    method: 'POST',
    body: {
      link_id: String(edge.id),
      source_id: String(edge.source),
      target_id: String(edge.target),
      label: String(relationLabel).slice(0, 50),
      status: isSuggested ? 'SUGGESTED' : 'APPROVED',
      amount: edge.data?.amount || null,
    },
  });
}

export async function saveSuggestedEdges(discoveredEdges = []) {
  if (!discoveredEdges || discoveredEdges.length === 0) return [];

  const payload = discoveredEdges.map((e) => ({
    link_id: String(e.id),
    source_id: String(e.source),
    target_id: String(e.target),
    label: e.data?.relation || 'AI_SUGGESTED',
    reasoning: e.data?.reasoning || '',
  }));

  const res = await apiRequest('/relationships/bulk-suggest', {
    method: 'POST',
    body: { suggestions: payload },
  });

  const created = res.created || [];
  return created.map((row) => {
    if (row.reasoning) {
      cacheEdgeReasoning(row.link_id, row.reasoning);
    }
    return mapRelationshipRowToEdge(row);
  });
}

export async function approveEdgeInDb(linkId) {
  return apiRequest(`/relationships/${encodeURIComponent(linkId)}/approve`, {
    method: 'PATCH',
  });
}

export async function rejectEdgeInDb(linkId) {
  return apiRequest(`/relationships/${encodeURIComponent(linkId)}/reject`, {
    method: 'PATCH',
  });
}

export async function deleteNodeFromDb(nodeId) {
  try {
    await apiRequest(`/entities/${encodeURIComponent(nodeId)}`, { method: 'DELETE' });
  } catch (err) {
    console.warn('Delete node error:', err.message);
  }
}

export async function deleteEdgeFromDb(edgeId) {
  try {
    await apiRequest(`/relationships/${encodeURIComponent(edgeId)}`, { method: 'DELETE' });
  } catch (err) {
    console.warn('Delete edge error:', err.message);
  }
}

export async function updateNodePositionInDb(nodeId, position) {
  if (!nodeId || !position) return;
  const map = readStorageMap(POSITIONS_STORAGE_KEY);
  map[String(nodeId)] = position;
  writeStorageMap(POSITIONS_STORAGE_KEY, map);
}

