import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useStateContext } from '../context/StateContext';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  Mail,
  Search,
  RefreshCw,
  Trash2,
  Loader2,
  X,
  Download,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight
} from 'lucide-react';

export default function Subscribers() {
  const { adminUser, addAuditLog: onAddAuditLog } = useStateContext();
  const baseUrl = import.meta.env.VITE_API_BASE_URL || 'https://mobappssolutiondevelopment.com/kleverProp/api';

  const [subscribers, setSubscribers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const searchTimeoutRef = useRef(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    pages: 1
  });

  // Delete Modal
  const [subscriberToDelete, setSubscriberToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const getInitials = (emailOrName) => {
    const clean = (emailOrName || '').trim();
    if (!clean) return 'SB';
    if (clean.includes('@')) return clean.slice(0, 2).toUpperCase();
    const parts = clean.split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const fetchSubscribers = useCallback(async (targetPage = currentPage, targetLimit = limit, search = searchTerm) => {
    if (!adminUser?.token) return;
    try {
      setLoading(true);
      const params = {
        page: targetPage,
        limit: targetLimit
      };
      if (search && search.trim()) {
        params.search = search.trim();
      }

      const res = await axios.get(`${baseUrl}/admin/subscribers/get-all`, {
        headers: {
          Authorization: `Bearer ${adminUser.token}`
        },
        params
      });

      const rawList =
        (Array.isArray(res.data?.data?.subscribers) ? res.data.data.subscribers : null) ||
        (Array.isArray(res.data?.subscribers) ? res.data.subscribers : null) ||
        (Array.isArray(res.data?.data) ? res.data.data : null) ||
        (Array.isArray(res.data) ? res.data : []);

      const rawPagination = res.data?.data?.pagination || res.data?.pagination || res.data?.meta || {};
      const resolvedTotal = Number(
        rawPagination.total ??
        rawPagination.totalCount ??
        res.data?.total ??
        res.data?.count ??
        rawList.length
      );
      const resolvedLimit = Number(targetLimit || rawPagination.limit || res.data?.limit) || 10;
      const resolvedPages =
        Number(
          rawPagination.pages ??
          rawPagination.totalPages ??
          res.data?.pages ??
          res.data?.totalPages
        ) || Math.max(1, Math.ceil(resolvedTotal / resolvedLimit));
      const resolvedPage = Math.min(
        Math.max(1, Number(targetPage || rawPagination.page || rawPagination.currentPage || res.data?.page) || 1),
        resolvedPages
      );

      const displayList =
        rawList.length > resolvedLimit
          ? rawList.slice((resolvedPage - 1) * resolvedLimit, resolvedPage * resolvedLimit)
          : rawList;

      setSubscribers(displayList);
      setPagination({
        total: resolvedTotal,
        page: resolvedPage,
        limit: resolvedLimit,
        pages: resolvedPages
      });
      if (resolvedPage !== currentPage) {
        setCurrentPage(resolvedPage);
      }
    } catch (err) {
      console.error('Failed to fetch subscribers:', err);
      toast.error(err.response?.data?.message || 'Failed to load subscribers');
      setSubscribers([]);
      setPagination({ total: 0, page: 1, limit: targetLimit, pages: 1 });
    } finally {
      setLoading(false);
    }
  }, [adminUser?.token, baseUrl, currentPage, limit, searchTerm]);

  useEffect(() => {
    fetchSubscribers(currentPage, limit, searchTerm);
  }, [adminUser?.token, currentPage, limit]);

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      setCurrentPage(1);
      fetchSubscribers(1, limit, value);
    }, 350);
  };

  const handlePageChange = (newPage) => {
    const maxPages = pagination.pages || Math.ceil((pagination.total || 0) / limit) || 1;
    if (newPage < 1 || newPage > maxPages || newPage === currentPage) return;
    setCurrentPage(newPage);
  };

  const handleLimitChange = (e) => {
    const newLimit = parseInt(e.target.value, 10) || 10;
    setLimit(newLimit);
    setCurrentPage(1);
  };

  // Delete Subscriber: DELETE /admin/subscribers/:id
  const handleConfirmDelete = async () => {
    if (!subscriberToDelete) return;
    const id = subscriberToDelete._id || subscriberToDelete.id;
    if (!id || !adminUser?.token) return;

    try {
      setDeleteLoading(true);
      const res = await axios.delete(`${baseUrl}/admin/subscribers/${id}`, {
        headers: {
          Authorization: `Bearer ${adminUser.token}`
        }
      });

      toast.success(res.data?.message || 'Subscriber deleted successfully');
      setSubscribers(prev => prev.filter(item => (item._id || item.id) !== id));
      setPagination(prev => ({
        ...prev,
        total: Math.max(0, (prev.total || 1) - 1)
      }));

      if (typeof onAddAuditLog === 'function') {
        onAddAuditLog('Subscribers', `Deleted subscriber ${subscriberToDelete.email || id}`);
      }

      setSubscriberToDelete(null);

      if (subscribers.length <= 1 && currentPage > 1) {
        setCurrentPage(prev => prev - 1);
      }
    } catch (err) {
      console.error('Failed to delete subscriber:', err);
      toast.error(err.response?.data?.message || 'Failed to delete subscriber');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (subscribers.length === 0) {
      toast.error('No subscribers available to export');
      return;
    }
    const csvRows = [
      ['Email', 'Name', 'Status', 'Subscribed Date'],
      ...subscribers.map(s => [
        `"${(s.email || '').replace(/"/g, '""')}"`,
        `"${(s.name || '').replace(/"/g, '""')}"`,
        `"${s.isActive === false ? 'Inactive' : (s.status || 'Subscribed')}"`,
        `"${s.createdAt || s.subscribedAt ? new Date(s.createdAt || s.subscribedAt).toISOString() : ''}"`
      ])
    ];
    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(r => r.join(',')).join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `subscribers_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Subscribers exported successfully');
  };

  const filteredSubscribers = subscribers.filter((item) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const email = (item.email || '').toLowerCase();
    const name = (item.name || item.fullName || '').toLowerCase();
    return email.includes(q) || name.includes(q);
  });

  const totalPages = pagination.pages || Math.ceil((pagination.total || 0) / limit) || 1;
  const fromIndex = pagination.total === 0 ? 0 : (currentPage - 1) * limit + 1;
  const toIndex = Math.min(currentPage * limit, pagination.total);

  const getPageNumbers = () => {
    const pages = [];
    const maxButtons = 5;
    let start = Math.max(1, currentPage - 2);
    let end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) {
      start = Math.max(1, end - maxButtons + 1);
    }
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  };

  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Page Header */}
      <div className="flex-between" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
            Subscribers
          </h1>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            View and manage newsletter and website email subscribers.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            className="btn btn-secondary"
            onClick={() => fetchSubscribers(currentPage, limit, searchTerm)}
            disabled={loading}
            style={{ gap: '0.5rem' }}
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            className="btn btn-secondary"
            onClick={handleExportCsv}
            style={{ gap: '0.5rem' }}
          >
            <Download size={15} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="glass-panel" style={{ padding: '1rem 1.25rem' }}>
        <div style={{ position: 'relative', maxWidth: '460px' }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            className="form-control"
            style={{ paddingLeft: '2.5rem' }}
            placeholder="Search subscribers by email or name..."
            value={searchTerm}
            onChange={handleSearchChange}
          />
        </div>
      </div>

      {/* Subscribers Table */}
      <div className="glass-panel" style={{ overflow: 'hidden' }}>
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Subscriber</th>
                <th>Status</th>
                <th>Subscribed Date</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="4" style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-muted)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem' }}>
                      <Loader2 className="animate-spin" size={20} color="var(--primary)" />
                      <span>Loading subscribers...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredSubscribers.length > 0 ? (
                filteredSubscribers.map((item) => {
                  const id = item._id || item.id;
                  const email = item.email || '—';
                  const name = item.name || item.fullName || '';
                  const isActive = item.isActive !== false;
                  const created = item.createdAt || item.subscribedAt || item.date;

                  return (
                    <tr key={id}>
                      <td>
                        <div className="flex-align-center" style={{ gap: '0.75rem' }}>
                          <div
                            style={{
                              width: '38px',
                              height: '38px',
                              borderRadius: '50%',
                              background: 'rgba(250, 179, 25, 0.14)',
                              border: '2px solid var(--primary)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: '0.8rem',
                              color: '#b47404',
                              flexShrink: 0
                            }}
                          >
                            {getInitials(name || email)}
                          </div>
                          <div>
                            <p style={{ fontWeight: 600, margin: 0, color: 'var(--text-primary)' }}>{email}</p>
                            {name && (
                              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0 }}>{name}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${isActive ? 'badge-success' : 'badge-secondary'}`} style={{ textTransform: 'capitalize' }}>
                          {item.status || (isActive ? 'Subscribed' : 'Unsubscribed')}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', whiteSpace: 'nowrap' }}>
                        {created
                          ? new Date(created).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                          : '—'}
                      </td>
                      <td>
                        <div className="flex-align-center" style={{ gap: '0.5rem', justifyContent: 'flex-end' }}>
                          <button
                            className="btn btn-ghost btn-sm btn-icon text-danger"
                            onClick={() => setSubscriberToDelete(item)}
                            title="Delete Subscriber"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="4" style={{ textAlign: 'center', padding: '3.5rem 1rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                      <Mail size={34} style={{ color: 'var(--text-muted)', opacity: 0.45 }} />
                      <p style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)', margin: 0 }}>
                        No subscribers found
                      </p>
                      <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
                        {searchTerm ? 'Try adjusting your search query.' : 'Website newsletter subscribers will appear here.'}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Toolbar */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '1rem 1.25rem',
          borderTop: '1px solid var(--border-color)',
          background: '#faf8f5',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
              Showing <strong style={{ color: 'var(--text-primary)' }}>{fromIndex}</strong> to <strong style={{ color: 'var(--text-primary)' }}>{toIndex}</strong> of <strong style={{ color: 'var(--text-primary)' }}>{pagination.total}</strong> subscribers
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>Rows per page:</span>
              <select
                className="form-control form-select"
                style={{ width: '70px', padding: '0.25rem 0.5rem', fontSize: '0.8125rem', height: '32px' }}
                value={limit}
                onChange={handleLimitChange}
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <button
              className="btn btn-secondary btn-sm btn-icon"
              onClick={() => handlePageChange(1)}
              disabled={currentPage <= 1 || loading || pagination.total === 0}
              title="First Page"
              style={{ width: '32px', height: '32px', padding: 0 }}
            >
              <ChevronsLeft size={15} />
            </button>
            <button
              className="btn btn-secondary btn-sm btn-icon"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage <= 1 || loading || pagination.total === 0}
              title="Previous Page"
              style={{ width: '32px', height: '32px', padding: 0 }}
            >
              <ChevronLeft size={15} />
            </button>

            {getPageNumbers().map((pageNum) => (
              <button
                key={pageNum}
                className={`btn btn-sm ${pageNum === currentPage ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => handlePageChange(pageNum)}
                disabled={loading || pagination.total === 0}
                style={{
                  minWidth: '32px',
                  height: '32px',
                  padding: '0 0.5rem',
                  fontWeight: pageNum === currentPage ? 700 : 500
                }}
              >
                {pageNum}
              </button>
            ))}

            <button
              className="btn btn-secondary btn-sm btn-icon"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage >= totalPages || loading || pagination.total === 0}
              title="Next Page"
              style={{ width: '32px', height: '32px', padding: 0 }}
            >
              <ChevronRight size={15} />
            </button>
            <button
              className="btn btn-secondary btn-sm btn-icon"
              onClick={() => handlePageChange(totalPages)}
              disabled={currentPage >= totalPages || loading || pagination.total === 0}
              title="Last Page"
              style={{ width: '32px', height: '32px', padding: 0 }}
            >
              <ChevronsRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {subscriberToDelete && createPortal(
        <div className="modal-overlay" onClick={() => !deleteLoading && setSubscriberToDelete(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px', width: '100%' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--danger)' }}>
                <AlertTriangle size={18} />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Delete Subscriber</h3>
              </div>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => !deleteLoading && setSubscriberToDelete(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: '1.25rem' }}>
              <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Are you sure you want to remove{' '}
                <strong style={{ color: 'var(--text-primary)' }}>
                  {subscriberToDelete.email || subscriberToDelete.name || 'this subscriber'}
                </strong>{' '}
                from the subscribers list? This action cannot be undone.
              </p>
            </div>
            <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', padding: '0.85rem 1.25rem', borderTop: '1px solid var(--border-color)' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setSubscriberToDelete(null)} disabled={deleteLoading}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={handleConfirmDelete} disabled={deleteLoading}>
                {deleteLoading ? 'Deleting...' : 'Delete Subscriber'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
