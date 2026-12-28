import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const { user, authReady, isAdmin } = useAuth();
  const location = useLocation();

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-24">
        <div className="space-y-4 animate-pulse">
          <div className="h-8 w-56 bg-[#EFE6E3] rounded" />
          <div className="h-4 w-80 bg-[#F5EEEC] rounded" />
          <div className="h-64 w-full bg-[#FBF4F3] rounded-xl border border-[#E8DCD9] mt-8" />
        </div>
      </div>
    );
  }

  if (!user) {
    const redirectTarget = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirectTarget}`} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
