import { apiRequest } from './apiClient';

// ==========================================
// 1. AUTHENTICATION (auditor_account table)
// ==========================================

export async function loginUser({ identifier, password }) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: { identifier, password },
  });
}

export async function signUpUser({
  email,
  password,
  fullName,
  role,
  auditorId,
  organizationName,
  industry,
}) {
  return apiRequest('/auth/signup', {
    method: 'POST',
    body: {
      email,
      password,
      fullName,
      role,
      auditorId,
      organizationName,
      industry,
    },
  });
}

export async function updateAuditorProfile({ auditorId, fullName, email }) {
  return apiRequest('/auth/profile', {
    method: 'PATCH',
    body: { auditorId, fullName, email },
  });
}

export async function changeAuditorPassword({ auditorId, currentPassword, newPassword }) {
  return apiRequest('/auth/password', {
    method: 'PATCH',
    body: { auditorId, currentPassword, newPassword },
  });
}

export async function getAuthSummary() {
  try {
    return await apiRequest('/auth/summary');
  } catch {
    return { totalAccounts: 1 };
  }
}

// ==========================================
// 2. AUDIT CASES (audit_case & case_entity)
// ==========================================

export async function getCases() {
  try {
    const res = await apiRequest('/cases');
    return res.cases || [];
  } catch (err) {
    console.warn('Error fetching cases from MySQL:', err.message);
    return [];
  }
}

export async function createCase(newCase) {
  const res = await apiRequest('/cases', {
    method: 'POST',
    body: newCase,
  });
  return res.auditCase;
}

export async function addEntityToCase(caseId, entityId) {
  return apiRequest(`/cases/${encodeURIComponent(caseId)}/entities`, {
    method: 'POST',
    body: { entityId },
  });
}

export async function updateCaseStatus(caseId, status) {
  return apiRequest(`/cases/${encodeURIComponent(caseId)}/status`, {
    method: 'PATCH',
    body: { status },
  });
}

// ==========================================
// 3. AUDIT LOGS & ANALYTICS (UC2, UC4, UC7, UC9)
// ==========================================

export async function getAuditLogs(limit = 25) {
  try {
    const res = await apiRequest(`/audit-logs?limit=${limit}`);
    return res.logs || [];
  } catch (err) {
    console.warn('Error fetching audit logs:', err.message);
    return [];
  }
}

export async function getSharedIdentifiers() {
  try {
    return await apiRequest('/analytics/shared-identifiers');
  } catch {
    return { sharedPhones: [], sharedGstGroups: [], sharedGstPairs: [], sharedBankPairs: [] };
  }
}

export async function getRiskRanking() {
  try {
    const res = await apiRequest('/analytics/risk-ranking');
    return res.topEntities || [];
  } catch {
    return [];
  }
}

export async function getVendorRiskReport(threshold = 60) {
  try {
    return await apiRequest(`/analytics/vendor-risk-report?threshold=${threshold}`);
  } catch {
    return { threshold, highRiskVendors: 0, report: [] };
  }
}

export async function getInvoiceTraceability() {
  try {
    const res = await apiRequest('/entities/invoices/traceability');
    return res.invoices || [];
  } catch {
    return [];
  }
}

// ==========================================
// 4. USER UI SETTINGS (localStorage — no extra MySQL table)
// ==========================================

const SETTINGS_PREFIX = 'ravel_settings_';

export async function getUserSettings(userId) {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(`${SETTINGS_PREFIX}${userId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function updateUserSettings(userId, ruleSensitivity, themePrefs) {
  if (!userId) return null;
  const payload = {
    user_id: userId,
    rule_sensitivity: ruleSensitivity,
    theme_prefs: themePrefs,
  };
  try {
    localStorage.setItem(`${SETTINGS_PREFIX}${userId}`, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
  return payload;
}
