import React, { useEffect, useState } from 'react';
import Card from '../Card';
import theme from '../../theme';
import { getAuditLogs } from '../../services/mysqlService';

export default function RegistrySidebar({ nodes = [], edges = [], flaggedEntities = [] }) {
  const [dbLogs, setDbLogs] = useState([]);

  useEffect(() => {
    let mounted = true;
    getAuditLogs(6)
      .then((logs) => {
        if (mounted && Array.isArray(logs) && logs.length > 0) {
          setDbLogs(logs);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [nodes.length]);

  const totalEntities = nodes.length;
  const flaggedCount = flaggedEntities.length;
  const suggestedLinksCount = edges.filter((e) => e.data?.isSuggested || e.is_suggested).length;

  const activityLogs =
    dbLogs.length > 0
      ? dbLogs.map((l) => ({
          id: `log-${l.log_id}`,
          text: `${l.action} (${new Date(l.created_at).toLocaleTimeString()})`,
        }))
      : (nodes || []).slice(-4).map((n) => ({
          id: `log-${n.id}`,
          text: `${n.data?.type || 'Entity'} ${n.data?.label || n.id} updated recently`,
        }));

  const cardTitle = {
    margin: '0 0 12px 0',
    fontSize: '0.95rem',
    color: theme.colors.textPrimary,
    fontFamily: theme.fonts.sans,
    fontWeight: 700,
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%', minWidth: 0 }}>
      {/* 1. Registry Statistics */}
      <Card style={{ padding: '16px', textAlign: 'left' }}>
        <h3 style={cardTitle}>Registry Statistics</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.82rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: theme.colors.textSecondary }}>Total Entities:</span>
            <strong style={{ color: theme.colors.textPrimary }}>{totalEntities}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: theme.colors.textSecondary }}>Flagged Entities:</span>
            <strong style={{ color: flaggedCount > 0 ? theme.colors.critical : theme.colors.success }}>
              {flaggedCount}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: theme.colors.textSecondary }}>Suggested Links:</span>
            <strong style={{ color: theme.colors.textPrimary }}>{suggestedLinksCount}</strong>
          </div>
        </div>
      </Card>

      {/* 2. Flagged Entities Feed */}
      <Card style={{ padding: '16px', textAlign: 'left' }}>
        <h3 style={{ ...cardTitle, margin: '0 0 2px 0' }}>Flagged Entities Feed</h3>
        <p style={{ margin: '0 0 12px 0', fontSize: '0.75rem', color: theme.colors.textMuted }}>
          Entities that matched an audit rule
        </p>

        {flaggedEntities.length === 0 ? (
          <div style={{ fontSize: '0.78rem', color: theme.colors.success }}>
            No entities are currently flagged.
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              maxHeight: '420px',
              overflowY: 'auto',
            }}
          >
            {flaggedEntities.slice(0, 8).map((item) => (
              <div
                key={`feed-${item.id}`}
                style={{
                  backgroundColor: theme.colors.bg,
                  border: `1px solid ${theme.colors.border}`,
                  borderRadius: '6px',
                  padding: '10px',
                  fontSize: '0.78rem',
                  color: theme.colors.textPrimary,
                  lineHeight: 1.35,
                  wordBreak: 'break-word',
                }}
              >
                <strong>
                  {item.type} {item.name}
                </strong>
                <ul style={{ margin: '6px 0 0 0', paddingLeft: '16px', color: theme.colors.critical }}>
                  {item.reasons.slice(0, 2).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
                {item.reasons.length > 2 && (
                  <div style={{ marginTop: '4px', color: theme.colors.textMuted, fontSize: '0.72rem' }}>
                    +{item.reasons.length - 2} more reason{item.reasons.length - 2 > 1 ? 's' : ''}
                  </div>
                )}
              </div>
            ))}
            {flaggedEntities.length > 8 && (
              <div style={{ fontSize: '0.72rem', color: theme.colors.textMuted }}>
                +{flaggedEntities.length - 8} more flagged. Filter the table by "Flagged" to see all.
              </div>
            )}
          </div>
        )}
      </Card>

      {/* 3. Registration Activity Log */}
      <Card style={{ padding: '16px', textAlign: 'left' }}>
        <h3 style={cardTitle}>Registration Activity Log</h3>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            maxHeight: '180px',
            overflowY: 'auto',
          }}
        >
          {activityLogs.map((log) => (
            <div
              key={log.id}
              style={{
                fontSize: '0.76rem',
                color: theme.colors.textMuted,
                borderBottom: `1px dashed ${theme.colors.border}`,
                paddingBottom: '6px',
                lineHeight: 1.3,
              }}
            >
              {log.text}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}