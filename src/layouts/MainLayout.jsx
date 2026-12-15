import React from 'react';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import theme from '../theme';

function MainLayout({ children, currentPath, onNavigate, onLogout }) {
  return (
    <div
      style={{
        display: 'flex',
        height: '100vh',
        width: '100vw',
        backgroundColor: theme.colors.bg,
        overflow: 'hidden',
      }}
    >
      <Sidebar currentPath={currentPath} onNavigate={onNavigate} />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0, 
          height: '100vh',
        }}
      >
        <Navbar onLogout={onLogout} />

                <main
          style={{
            flex: 1,
            minWidth: 0,
            padding: '24px 32px',
            overflowY: 'auto',
            overflowX: 'hidden',
            boxSizing: 'border-box',
          }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export default MainLayout;