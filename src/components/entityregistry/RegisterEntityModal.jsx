import React, { useState } from 'react';
import { User, Building2, FileText, DollarSign, PlusCircle } from 'lucide-react';
import Modal from '../Modal';
import Button from '../Button';
import theme from '../../theme';

const labelStyle = {
  display: 'block',
  fontSize: '12px',
  color: theme.colors.textSecondary,
  marginBottom: '4px',
};

const inputStyle = {
  width: '100%',
  backgroundColor: theme.colors.bg,
  color: theme.colors.textPrimary,
  border: `1px solid ${theme.colors.border}`,
  borderRadius: '6px',
  padding: '8px 10px',
  fontSize: '12px',
  boxSizing: 'border-box',
};

const ID_PREFIX = { Employee: 'EMP', Vendor: 'VEN', Invoice: 'INV', Txn: 'TXN' };

export default function RegisterEntityModal({ isOpen, onClose, onSubmit }) {
  const [type, setType] = useState('Employee');
  const [label, setLabel] = useState('');
  const [status, setStatus] = useState('Verified');

  // Dynamic fields
  const [dept, setDept] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [gst, setGst] = useState('');
  const [bank, setBank] = useState('');
  const [amount, setAmount] = useState('');
  const [invoiceDate, setInvoiceDate] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!label.trim()) return;

    // Employees use the ID typed in the form. Other types get a readable generated ID.
    const cleanEmployeeId = employeeId.trim().toUpperCase().replace(/\s+/g, '');
    const generatedId = `${ID_PREFIX[type]}-${String(Date.now()).slice(-6)}`;
    const entityId = (type === 'Employee' && cleanEmployeeId ? cleanEmployeeId : generatedId).slice(0, 32);

    const newEntity = {
      id: entityId,
      label: label.trim(),
      type,
      status,
      metadata: {
        ...(type === 'Employee' && { dept: dept.trim(), bank: bank.trim() }),
        ...(type === 'Vendor' && { gst: gst.trim(), bank: bank.trim() }),
        ...(type === 'Invoice' && { amount, date: invoiceDate, gst: gst.trim() }),
        ...(type === 'Txn' && { amount, date: invoiceDate }),
      },
    };

    if (onSubmit) onSubmit(newEntity);

    // Reset Form
    setLabel('');
    setDept('');
    setEmployeeId('');
    setGst('');
    setBank('');
    setAmount('');
    setInvoiceDate('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} title="Register New Master Entity" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px', textAlign: 'left' }}>

        {/* Entity Type Selector Tabs */}
        <div>
          <label style={{ ...labelStyle, marginBottom: '6px', fontWeight: 600 }}>Select Entity Type</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
            {[
              { id: 'Employee', icon: User },
              { id: 'Vendor', icon: Building2 },
              { id: 'Invoice', icon: FileText },
              { id: 'Txn', icon: DollarSign },
            ].map((item) => {
              const IconComp = item.icon;
              const isSelected = type === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setType(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: `1px solid ${isSelected ? theme.colors.accent : theme.colors.border}`,
                    backgroundColor: isSelected ? `${theme.colors.accent}20` : theme.colors.bg,
                    color: isSelected ? theme.colors.accent : theme.colors.textSecondary,
                  }}
                >
                  <IconComp size={14} /> {item.id}
                </button>
              );
            })}
          </div>
        </div>

        {/* Common Field: Name / Label */}
        <div>
          <label style={labelStyle}>
            {type === 'Employee' ? 'Employee Full Name' : type === 'Vendor' ? 'Vendor / Company Name' : 'Invoice Reference Code'}
          </label>
          <input
            type="text"
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={type === 'Employee' ? 'e.g. A. Sharma' : type === 'Vendor' ? 'e.g. Acme Corp' : 'e.g. #INV-909'}
            style={inputStyle}
          />
        </div>

        {/* DYNAMIC FIELDS PER TYPE */}
        {type === 'Employee' && (
          <>
            <div style={{ display: 'flex', gap: '12px' }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Department</label>
                <input
                  type="text"
                  value={dept}
                  onChange={(e) => setDept(e.target.value)}
                  placeholder="e.g. Finance"
                  style={inputStyle}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Employee ID</label>
                <input
                  type="text"
                  required
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="e.g. EMP-9982"
                  style={inputStyle}
                />
              </div>
            </div>
            <div>
              <label style={labelStyle}>Bank Account Ref</label>
              <input
                type="text"
                value={bank}
                onChange={(e) => setBank(e.target.value)}
                placeholder="AC-9908123"
                style={inputStyle}
              />
            </div>
          </>
        )}

        {type === 'Vendor' && (
          <div style={{ display: 'flex', gap: '12px' }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>GSTIN Identifier</label>
              <input
                type="text"
                value={gst}
                onChange={(e) => setGst(e.target.value)}
                placeholder="07AAAAA0000A1Z5"
                style={inputStyle}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Bank Account Ref</label>
              <input
                type="text"
                value={bank}
                onChange={(e) => setBank(e.target.value)}
                placeholder="AC-9908123"
                style={inputStyle}
              />
            </div>
          </div>
        )}

        {(type === 'Invoice' || type === 'Txn') && (
          <div style={{ display: 'flex', gap: '12px' }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Amount ($)</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="50000"
                style={inputStyle}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Transaction Date</label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                style={{ ...inputStyle, colorScheme: 'dark' }}
              />
            </div>
          </div>
        )}

        {/* Verification Status */}
        <div>
          <label style={labelStyle}>Initial Verification Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} style={inputStyle}>
            <option value="Verified">Verified</option>
            <option value="Suggested">Suggested</option>
            <option value="Flagged">Flagged</option>
          </select>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
          <Button variant="secondary" onClick={onClose} type="button">
            Cancel
          </Button>
          <Button variant="primary" type="submit" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <PlusCircle size={14} /> Save Entity
          </Button>
        </div>
      </form>
    </Modal>
  );
}