-- Ravel Forensic Audit Seed Data
USE ravel_db_2;

-- Employees
INSERT IGNORE INTO entity (
    entity_id, entity_type, name, risk_score, department, role_title, category,
    gst_number, phone, bank_account, amount, approver_id, vendor_id, invoice_date
) VALUES
('EMP-001', 'EMPLOYEE', 'B. Patel', 92, 'Procurement', 'Senior Buyer', 'Under Investigation', NULL, '+91 98765 43210', 'ACC-998811', NULL, NULL, NULL, NULL),
('EMP-002', 'EMPLOYEE', 'A. Sharma', 58, 'Finance', 'Approving Manager', 'Active Audit', NULL, '+91 98123 45678', 'ACC-443322', NULL, NULL, NULL, NULL);

-- Vendors
INSERT IGNORE INTO entity (
    entity_id, entity_type, name, risk_score, department, role_title, category,
    gst_number, phone, bank_account, amount, approver_id, vendor_id, invoice_date
) VALUES
('VEN-001', 'VENDOR', 'Apex Logistics Ltd', 65, NULL, NULL, 'Flagged Shell Vendor', '07AAAAA0000A1Z5', '+91 98765 43210', NULL, NULL, NULL, NULL, NULL),
('VEN-002', 'VENDOR', 'Nexus Offshore Co', 60, NULL, NULL, 'Suspect Intermediary', '07BBBBA9999B2Z9', NULL, NULL, NULL, NULL, NULL, NULL),
('VEN-003', 'VENDOR', 'Global Trade Sub-Contract', 18, NULL, NULL, 'Verified Partner', '09BBBBB1111B2Y6', NULL, NULL, NULL, NULL, NULL, NULL),
('VEN-004', 'VENDOR', 'Prime Logistics', 50, NULL, NULL, 'Logistics Partner', '07AAAAA0000A1Z5', '+91 98123 45678', NULL, NULL, NULL, NULL, NULL);

-- Bank Account & Financial Transactions
INSERT IGNORE INTO entity (
    entity_id, entity_type, name, risk_score, department, role_title, category,
    gst_number, phone, bank_account, amount, approver_id, vendor_id, invoice_date
) VALUES
('ACC-001', 'ACCOUNT', 'ACC-998811 (Patel Personal)', 90, NULL, NULL, 'Frozen', NULL, NULL, 'ACC-998811', NULL, NULL, NULL, NULL),
('TXN-001', 'TXN', 'Txn #TXN-8809 (Wire)', 89, NULL, NULL, 'Apex Logistics Ltd', NULL, NULL, NULL, 850000, NULL, NULL, '2026-01-18'),
('TXN-002', 'TXN', 'Txn #TXN-9122 (Kickback)', 98, NULL, NULL, 'Nexus Offshore Co', NULL, NULL, NULL, 200000, NULL, NULL, '2026-01-20');

-- Invoices (validated by trg_invoice_check trigger: approver_id must be EMPLOYEE, vendor_id must be VENDOR)
INSERT IGNORE INTO entity (
    entity_id, entity_type, name, risk_score, department, role_title, category,
    gst_number, phone, bank_account, amount, approver_id, vendor_id, invoice_date
) VALUES
('INV-001', 'INVOICE', 'Invoice #INV-2026-001', 78, NULL, NULL, 'Paid', '07AAAAA0000A1Z5', NULL, NULL, 850000, 'EMP-002', 'VEN-001', '2026-01-15'),
('INV-002', 'INVOICE', 'Invoice #INV-902 (Global)', 12, NULL, NULL, 'Verified', '09BBBBB1111B2Y6', NULL, NULL, 120000, 'EMP-002', 'VEN-003', '2026-02-05');

-- Relationships (Approved chain, Circular payments, and AI/Rule Suggested links)
INSERT IGNORE INTO relationship (link_id, source_id, target_id, label, status, amount) VALUES
('LNK-001', 'EMP-001', 'EMP-002', 'REPORTS_TO', 'APPROVED', NULL),
('LNK-002', 'EMP-002', 'VEN-001', 'APPROVED_BY', 'APPROVED', NULL),
('LNK-003', 'VEN-001', 'INV-001', 'PAYABLE_TO', 'APPROVED', 850000),
('LNK-004', 'INV-001', 'TXN-001', 'SETTLED_VIA', 'APPROVED', 850000),
('LNK-005', 'TXN-001', 'VEN-002', 'PAYMENT', 'APPROVED', 850000),
('LNK-006', 'VEN-002', 'TXN-002', 'PAYMENT', 'APPROVED', 200000),
('LNK-007', 'TXN-002', 'ACC-001', 'DEPOSITED_TO', 'APPROVED', 200000),
('LNK-008', 'ACC-001', 'EMP-001', 'OWNED_BY', 'APPROVED', NULL),
('LNK-009', 'EMP-001', 'VEN-003', 'SUBCONTRACT', 'APPROVED', NULL),
('LNK-010', 'VEN-003', 'INV-002', 'PAYABLE_TO', 'APPROVED', 120000),
('LNK-011', 'VEN-001', 'VEN-002', 'PAYMENT', 'APPROVED', 25000),
('LNK-012', 'VEN-002', 'VEN-004', 'PAYMENT', 'APPROVED', 15000),
('LNK-013', 'VEN-004', 'VEN-001', 'PAYMENT', 'APPROVED', 30000),
('LNK-014', 'VEN-001', 'EMP-001', 'SHARED_PHONE', 'SUGGESTED', NULL),
('LNK-015', 'VEN-004', 'VEN-001', 'SHARED_GST', 'SUGGESTED', NULL);

-- Audit Cases
INSERT IGNORE INTO audit_case (case_id, title, fraud_type, status, max_auditors) VALUES
('CASE-01', 'Procurement Fraud & Kickback Scheme Q3 2026', 'Procurement Fraud', 'OPEN', 3),
('CASE-02', 'Duplicate GST Invoice Verification - Global Trade', 'Conflict of Interest', 'UNDER_REVIEW', 2),
('CASE-03', 'Conflict of Interest Audit - IT Equipment Hardware', 'Conflict of Interest', 'CLOSED', 2);

-- Case-Entity Membership (enforcing 1 active case per entity)
INSERT IGNORE INTO case_entity (case_id, entity_id) VALUES
('CASE-01', 'EMP-001'),
('CASE-01', 'VEN-001'),
('CASE-01', 'VEN-002'),
('CASE-01', 'INV-001'),
('CASE-02', 'VEN-003'),
('CASE-02', 'INV-002'),
('CASE-03', 'EMP-002');

-- Initial Audit Logs
INSERT INTO audit_log (action, target_id)
SELECT 'SEEDED_INITIAL_DATASET', 'ravel_db_2'
WHERE NOT EXISTS (SELECT 1 FROM audit_log LIMIT 1);
