-- Ravel Forensic Audit & Fraud Detection System
-- MySQL 8.0 Schema (5 DBMS Report Tables + 1 Authentication Table)

CREATE DATABASE IF NOT EXISTS ravel_db_2;
USE ravel_db_2;

-- 1. Authentication Table (Signup / Login verification)
CREATE TABLE IF NOT EXISTS auditor_account (
    auditor_id        VARCHAR(32)  PRIMARY KEY,
    full_name         VARCHAR(150) NOT NULL,
    email             VARCHAR(150) NOT NULL UNIQUE,
    password_hash     VARCHAR(255) NOT NULL,
    role              VARCHAR(50)  NOT NULL DEFAULT 'Auditor',
    organization_name VARCHAR(150) NOT NULL,
    industry          VARCHAR(80)  NOT NULL,
    created_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_auditor_role CHECK (role IN ('Auditor', 'Senior Auditor', 'Admin'))
);

-- 2. Central Entity Registry Table (Report Table 1)
-- gst_number, phone, bank_account are deliberately NOT UNIQUE for shared-identifier detection
CREATE TABLE IF NOT EXISTS entity (
    entity_id    VARCHAR(32)  PRIMARY KEY,
    entity_type  VARCHAR(20)  NOT NULL,
    name         VARCHAR(150) NOT NULL,
    risk_score   INT          NOT NULL DEFAULT 0,
    department   VARCHAR(100) NULL,
    role_title   VARCHAR(100) NULL,
    category     VARCHAR(100) NULL,
    gst_number   VARCHAR(20)  NULL,
    phone        VARCHAR(20)  NULL,
    bank_account VARCHAR(50)  NULL,
    amount       DOUBLE       NULL,
    approver_id  VARCHAR(32)  NULL,
    vendor_id    VARCHAR(32)  NULL,
    invoice_date VARCHAR(32)  NULL,
    CONSTRAINT chk_entity_type CHECK (entity_type IN ('EMPLOYEE', 'VENDOR', 'INVOICE', 'TXN', 'ACCOUNT')),
    CONSTRAINT chk_entity_name CHECK (CHAR_LENGTH(TRIM(name)) > 0),
    CONSTRAINT chk_risk_score  CHECK (risk_score BETWEEN 0 AND 100),
    CONSTRAINT chk_entity_amt  CHECK (amount IS NULL OR amount > 0)
);

-- 3. Graph Relationship Table (Report Table 2)
CREATE TABLE IF NOT EXISTS relationship (
    link_id    VARCHAR(32) PRIMARY KEY,
    source_id  VARCHAR(32) NOT NULL,
    target_id  VARCHAR(32) NOT NULL,
    label      VARCHAR(50) NOT NULL,
    status     VARCHAR(20) NOT NULL DEFAULT 'SUGGESTED',
    amount     DOUBLE      NULL,
    CONSTRAINT fk_rel_source  FOREIGN KEY (source_id) REFERENCES entity(entity_id) ON DELETE CASCADE,
    CONSTRAINT fk_rel_target  FOREIGN KEY (target_id) REFERENCES entity(entity_id) ON DELETE CASCADE,
    CONSTRAINT chk_rel_diff   CHECK (source_id <> target_id),
    CONSTRAINT chk_rel_status CHECK (status IN ('SUGGESTED', 'APPROVED', 'REJECTED')),
    CONSTRAINT chk_rel_amt    CHECK (amount IS NULL OR amount > 0)
);

-- 4. Audit Case Table (Report Table 3)
CREATE TABLE IF NOT EXISTS audit_case (
    case_id      VARCHAR(32)  PRIMARY KEY,
    title        VARCHAR(150) NOT NULL,
    fraud_type   VARCHAR(50)  NOT NULL,
    status       VARCHAR(20)  NOT NULL DEFAULT 'OPEN',
    max_auditors INT          NOT NULL DEFAULT 2,
    CONSTRAINT chk_case_status  CHECK (status IN ('OPEN', 'UNDER_REVIEW', 'CLOSED')),
    CONSTRAINT chk_max_auditors CHECK (max_auditors > 0)
);

-- 5. Case-Entity Junction Table (Report Table 4)
CREATE TABLE IF NOT EXISTS case_entity (
    case_id   VARCHAR(32) NOT NULL,
    entity_id VARCHAR(32) NOT NULL,
    PRIMARY KEY (case_id, entity_id),
    CONSTRAINT fk_ce_case   FOREIGN KEY (case_id)   REFERENCES audit_case(case_id) ON DELETE CASCADE,
    CONSTRAINT fk_ce_entity FOREIGN KEY (entity_id) REFERENCES entity(entity_id)     ON DELETE CASCADE
);

-- 6. Audit Log Table (Report Table 5)
CREATE TABLE IF NOT EXISTS audit_log (
    log_id     BIGINT       AUTO_INCREMENT PRIMARY KEY,
    action     VARCHAR(100) NOT NULL,
    target_id  VARCHAR(64)  NOT NULL,
    created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Use Case 8: Invoice Validation Trigger
DROP TRIGGER IF EXISTS trg_invoice_check;
DELIMITER $$
CREATE TRIGGER trg_invoice_check
BEFORE INSERT ON entity
FOR EACH ROW
BEGIN
    IF NEW.entity_type = 'INVOICE' THEN
        IF NOT EXISTS (
            SELECT 1 FROM entity
            WHERE entity_id = NEW.approver_id AND entity_type = 'EMPLOYEE'
        ) THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Invalid approver: must be an employee';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM entity
            WHERE entity_id = NEW.vendor_id AND entity_type = 'VENDOR'
        ) THEN
            SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Invalid vendor: must be a vendor';
        END IF;
    END IF;
END$$
DELIMITER ;

-- Use Case 9: Vendor Risk Report Stored Procedure
DROP PROCEDURE IF EXISTS sp_vendor_risk_report;
DELIMITER $$
CREATE PROCEDURE sp_vendor_risk_report(IN p_high INT, OUT p_flagged INT)
BEGIN
    DECLARE v_done INT DEFAULT 0;
    DECLARE v_id VARCHAR(32);
    DECLARE v_name VARCHAR(150);
    DECLARE v_score INT;
    DECLARE v_level VARCHAR(10);

    DECLARE cur CURSOR FOR
        SELECT entity_id, name, risk_score FROM entity WHERE entity_type = 'VENDOR';
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = 1;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
        SELECT 'Report could not be generated' AS message;

    DROP TEMPORARY TABLE IF EXISTS vendor_report;
    CREATE TEMPORARY TABLE vendor_report (
        vendor_id   VARCHAR(32),
        vendor_name VARCHAR(150),
        risk_score  INT,
        risk_level  VARCHAR(10)
    );

    SET p_flagged = 0;
    OPEN cur;
    read_loop: LOOP
        FETCH cur INTO v_id, v_name, v_score;
        IF v_done = 1 THEN
            LEAVE read_loop;
        END IF;

        IF v_score >= p_high THEN
            SET v_level = 'HIGH', p_flagged = p_flagged + 1;
        ELSEIF v_score >= 40 THEN
            SET v_level = 'MEDIUM';
        ELSE
            SET v_level = 'LOW';
        END IF;

        INSERT INTO vendor_report VALUES (v_id, v_name, v_score, v_level);
    END LOOP;
    CLOSE cur;

    SELECT * FROM vendor_report ORDER BY risk_score DESC;
END$$
DELIMITER ;
