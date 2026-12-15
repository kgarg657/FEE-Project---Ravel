import React, { useState, useMemo, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import EntityRegistryHeader from '../components/entityregistry/EntityRegistryHeader';
import UnifiedEntityList from '../components/entityregistry/UnifiedEntityList';
import RegistrySidebar from '../components/entityregistry/RegistrySidebar';
import RegisterEntityModal from '../components/entityregistry/RegisterEntityModal';
import Modal from '../components/Modal';
import Button from '../components/Button';
import theme from '../theme';

// Redux & MySQL Actions
import { addNode, addEdge, setGraphData } from '../store/graphSlice';
import { fetchGraphData, saveNode, saveEdge } from '../services/graphService';

// ---- Flagging rules (tune these) ----
const MAX_VENDOR_CONNECTIONS = 4; // vendor with this many connections or more is flagged
const VERY_HIGH_RISK_SCORE = 80;  // riskScore at or above this is flagged

const getType = (n) => n?.data?.type || n?.type || 'Entity';
const getLabel = (n) => n?.data?.label || n?.label || `Entity #${n?.id}`;
const normalizeKey = (v) => String(v ?? '').replace(/[\s-]/g, '').toUpperCase();
const isBlankKey = (k) => !k || k === 'N/A' || k === 'NA';

// Returns Map<nodeId, string[]> of human-readable flag reasons.
function computeFlags(nodes, edges) {
  const reasons = new Map();
  const add = (id, text) => {
    const key = String(id);
    if (!reasons.has(key)) reasons.set(key, []);
    if (!reasons.get(key).includes(text)) reasons.get(key).push(text);
  };

  const byId = new Map(nodes.map((n) => [String(n.id), n]));

  // Rule 1 & 2: shared bank account / duplicate vendor GSTIN
  const bankGroups = new Map();
  const gstGroups = new Map();
  nodes.forEach((n) => {
    const bank = normalizeKey(n.data?.bankAccount || n.data?.bank || n.data?.metadata?.bank);
    if (!isBlankKey(bank)) {
      if (!bankGroups.has(bank)) bankGroups.set(bank, []);
      bankGroups.get(bank).push(n);
    }
    if (getType(n) === 'Vendor') {
      const gst = normalizeKey(n.data?.gst || n.gst);
      if (!isBlankKey(gst)) {
        if (!gstGroups.has(gst)) gstGroups.set(gst, []);
        gstGroups.get(gst).push(n);
      }
    }
  });

  bankGroups.forEach((group) => {
    if (group.length < 2) return;
    group.forEach((n) => {
      const others = group.filter((o) => o !== n).map(getLabel).join(', ');
      add(n.id, `Shares bank account with: ${others}`);
    });
  });

  gstGroups.forEach((group) => {
    if (group.length < 2) return;
    group.forEach((n) => {
      const others = group.filter((o) => o !== n).map(getLabel).join(', ');
      add(n.id, `Same GSTIN as: ${others}`);
    });
  });

  // Rule 3 & 4: connection count (vendors) and unapproved links
  const neighbors = new Map();
  edges.forEach((e) => {
    const s = String(e.source);
    const t = String(e.target);
    if (!byId.has(s) || !byId.has(t)) return;
    if (!neighbors.has(s)) neighbors.set(s, new Set());
    if (!neighbors.has(t)) neighbors.set(t, new Set());
    neighbors.get(s).add(t);
    neighbors.get(t).add(s);

    if (e.data?.isSuggested || e.is_suggested) {
      add(s, `Unapproved link to ${getLabel(byId.get(t))}`);
      add(t, `Unapproved link to ${getLabel(byId.get(s))}`);
    }
  });

  nodes.forEach((n) => {
    const count = neighbors.get(String(n.id))?.size || 0;
    if (getType(n) === 'Vendor' && count >= MAX_VENDOR_CONNECTIONS) {
      add(n.id, `Vendor has ${count} connections (limit ${MAX_VENDOR_CONNECTIONS - 1})`);
    }

    // Rule 5: very high stored risk score
    const score = Number(n.data?.riskScore ?? n.risk_score ?? 0);
    if (score >= VERY_HIGH_RISK_SCORE) add(n.id, `Very high risk score (${score})`);

    // Rule 6: manually flagged
    if (n.data?.verificationStatus === 'Flagged') add(n.id, 'Manually flagged at registration');
  });

  return reasons;
}

export default function EntityRegistry({
  nodes: parentNodes,
  edges: parentEdges,
  onNavigateToGraph,
}) {
  const dispatch = useDispatch();

  // 1. Fallback to Redux store if parent props are empty
  const reduxNodes = useSelector((state) => state.graph.nodes);
  const reduxEdges = useSelector((state) => state.graph.edges);

  const nodes = parentNodes && parentNodes.length > 0 ? parentNodes : reduxNodes || [];
  const edges = parentEdges && parentEdges.length > 0 ? parentEdges : reduxEdges || [];

  useEffect(() => {
    let mounted = true;
    async function syncEntitiesFromMySql() {
      try {
        const result = await fetchGraphData();
        const { nodes: dbNodes, edges: dbEdges, isFallback } = result || {};
        if (mounted && !isFallback && Array.isArray(dbNodes) && dbNodes.length > 0) {
          dispatch(setGraphData({ nodes: dbNodes, edges: dbEdges || [] }));
        }
      } catch (err) {
        console.warn('Could not sync entities from MySQL:', err?.message);
      }
    }
    syncEntitiesFromMySql();
    return () => {
      mounted = false;
    };
  }, [dispatch]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedRisk, setSelectedRisk] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reviewEntity, setReviewEntity] = useState(null);

  // 2. Map nodes & edges into Entity Registry table view format
   // 2. Flags (single source of truth for table + sidebar)
  const flagMap = useMemo(() => computeFlags(nodes, edges), [nodes, edges]);

  const registryEntities = useMemo(() => {
    return nodes.map((node) => {
      const nodeType = getType(node);

      const connectedEdges = edges.filter(
        (e) => String(e.source) === String(node.id) || String(e.target) === String(node.id)
      );

      const connectedNodes = connectedEdges
        .map((e) => {
          const otherId = String(e.source) === String(node.id) ? e.target : e.source;
          return nodes.find((n) => String(n.id) === String(otherId));
        })
        .filter(Boolean);

      const linkedInvoices = [
        ...new Set(
          connectedNodes.filter((n) => getType(n) === 'Invoice').map((n) => getLabel(n))
        ),
      ];

      const connectedVendor = connectedNodes.find((n) => getType(n) === 'Vendor');

      const flagReasons = flagMap.get(String(node.id)) || [];
      let status = 'Verified';
      if (flagReasons.length > 0) status = 'Flagged';
      else if (node.data?.verificationStatus === 'Suggested') status = 'Suggested';

      let associatedVendor = '-';
      if (nodeType === 'Vendor') associatedVendor = getLabel(node);
      else if (connectedVendor) associatedVendor = getLabel(connectedVendor);
      else if (node.data?.sender) associatedVendor = node.data.sender;

      return {
        id: String(node.id),
        type: nodeType,
        name: getLabel(node),
                keyIdentifiers: `GST: ${node.data?.gst || node.gst || 'N/A'}\nDept: ${
          node.data?.dept || node.role || 'N/A'
        }\nBank: ${node.data?.bankAccount || 'N/A'}\nAmt: ${
          node.data?.amount ? `$${node.data.amount}` : 'N/A'
        }`,
        status,
        flagReasons,
        linkedInvoices,
        associatedVendor,
        lastModified: node.data?.date || '-',
      };
    });
  }, [nodes, edges, flagMap]);

  // Flagged list for the sidebar (most reasons first)
  const flaggedEntities = useMemo(
    () =>
      registryEntities
        .filter((e) => e.status === 'Flagged')
        .sort((a, b) => b.flagReasons.length - a.flagReasons.length)
        .map((e) => ({ id: e.id, type: e.type, name: e.name, reasons: e.flagReasons })),
    [registryEntities]
  );

  // 3. Filter entities by search term, type, and risk status
  const filteredEntities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return registryEntities.filter((item) => {
      const matchesSearch =
        !q ||
        String(item.name).toLowerCase().includes(q) ||
        String(item.id).toLowerCase().includes(q);
      const matchesType =
        !selectedType || String(item.type).toLowerCase() === selectedType.toLowerCase();
      const matchesRisk =
        !selectedRisk || item.status.toLowerCase() === selectedRisk.toLowerCase();

      return matchesSearch && matchesType && matchesRisk;
    });
  }, [registryEntities, searchQuery, selectedType, selectedRisk]);

  // 4. Handle registering new entity from table modal
  const handleRegisterNewEntity = async (newEntityData) => {
        const newNodeId = String(newEntityData.id || `node-${Date.now()}`);

    if (nodes.some((n) => String(n.id).toLowerCase() === newNodeId.toLowerCase())) {
      alert(`An entity with ID "${newNodeId}" already exists. Use a different ID.`);
      return;
    }
    const randomPosition = {
      x: Math.floor(Math.random() * 400) + 100,
      y: Math.floor(Math.random() * 300) + 100,
    };

    const meta = newEntityData.metadata || {};
    const chosenStatus = newEntityData.status || 'Verified';
    const isFlagged = chosenStatus === 'Flagged';

    const newNode = {
      id: newNodeId,
      type: 'entityNode',
      position: randomPosition,
      data: {
        label: newEntityData.label || newEntityData.name,
        type: newEntityData.type || 'Vendor',
        gst: newEntityData.gst || meta.gst || '',
        dept: newEntityData.dept || meta.dept || '',
        bankAccount: meta.bank || '',
        date: meta.date || '',
        amount: newEntityData.amount || meta.amount || null,
        riskScore: newEntityData.riskScore || 20,
        riskLevel: newEntityData.riskLevel || 'Low',
        status: chosenStatus,
        verificationStatus: chosenStatus,
        metadata: meta,
      },
    };

    // Persist to MySQL DB first (enforces trg_invoice_check trigger on INVOICE)
    try {
      await saveNode(newNode);
    } catch (err) {
      alert(err?.message || 'Database rejected entity registration.');
      return;
    }

    // Dispatch to Redux
    dispatch(addNode(newNode));

    // Handle target edges if created simultaneously
    if (newEntityData.targetIds && newEntityData.targetIds.length > 0) {
      for (const targetId of newEntityData.targetIds) {
        const newEdge = {
          id: `edge-${Date.now()}-${targetId}`,
          source: newNodeId,
          target: targetId,
          type: 'edgeBadge',
          data: { isSuggested: true, label: 'Suggested' },
        };
        dispatch(addEdge(newEdge));
        try {
          await saveEdge({
            id: newEdge.id,
            source: newEdge.source,
            target: newEdge.target,
            label: 'Suggested',
            is_suggested: true,
          });
        } catch (err) {
          console.warn('Could not persist edge:', err?.message);
        }
      }
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        boxSizing: 'border-box',
        fontFamily: theme.fonts.sans,
        width: '100%',
        minWidth: 0,
      }}
    >
      <EntityRegistryHeader />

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
        <div style={{ flex: '1 1 640px', minWidth: 0 }}>
          <UnifiedEntityList
            entities={filteredEntities}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedType={selectedType}
            onTypeChange={setSelectedType}
            selectedRisk={selectedRisk}
            onRiskChange={setSelectedRisk}
            onOpenModal={() => setIsModalOpen(true)}
            onNavigateToGraph={onNavigateToGraph}
            onReviewEntity={(entity) => setReviewEntity(entity)}
          />
        </div>

        {/* Dynamic statistics calculated directly from live nodes and edges */}
        <div style={{ flex: '1 1 280px', maxWidth: '340px', minWidth: 0 }}>
          <RegistrySidebar nodes={nodes} edges={edges} flaggedEntities={flaggedEntities} />
        </div>
      </div>

      <RegisterEntityModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleRegisterNewEntity}
      />

      {/* Interactive Review Modal */}
      {reviewEntity && (
        <Modal
          isOpen={!!reviewEntity}
          title={`Audit Review: Entity #${reviewEntity.id}`}
          onClose={() => setReviewEntity(null)}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              fontSize: '12px',
              color: theme.colors.textPrimary,
              textAlign: 'left',
            }}
          >
            <p style={{ margin: 0 }}>
              <strong>Entity Name:</strong> {reviewEntity.name}
            </p>
            <p style={{ margin: 0 }}>
              <strong>Entity Type:</strong> {reviewEntity.type}
            </p>
            <p style={{ margin: 0 }}>
              <strong>Identifiers:</strong>
            </p>
            <pre
              style={{
                backgroundColor: theme.colors.bg,
                padding: '8px',
                borderRadius: '4px',
                fontSize: '11px',
                margin: 0,
                whiteSpace: 'pre-wrap',
                overflowX: 'auto',
              }}
            >
              {reviewEntity.keyIdentifiers}
            </pre>
            <p style={{ margin: 0 }}>
              <strong>Verification Status:</strong> {reviewEntity.status}
            </p>
              {reviewEntity.flagReasons?.length > 0 && (
              <div>
                <strong>Why flagged:</strong>
                <ul style={{ margin: '4px 0 0 0', paddingLeft: '18px', color: theme.colors.critical }}>
                  {reviewEntity.flagReasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                flexWrap: 'wrap',
                gap: '8px',
                marginTop: '12px',
              }}
            >
              <Button
                variant="primary"
                onClick={() => {
                  if (onNavigateToGraph) onNavigateToGraph('/canvas', [reviewEntity.id]);
                  setReviewEntity(null);
                }}
              >
                View on Graph Canvas
              </Button>
              <Button variant="secondary" onClick={() => setReviewEntity(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}