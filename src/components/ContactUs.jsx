import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useStateContext } from '../context/StateContext';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  Mail,
  Phone,
  Search,
  RefreshCw,
  Eye,
  Trash2,
  Loader2,
  X,
  MessageSquare,
  Calendar,
  User,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight
} from 'lucide-react';

export default function ContactUs() {
  const { adminUser, addAuditLog: onAddAuditLog } = useStateContext();
  const baseUrl = import.meta.env.VITE_API_BASE_URL || 'https://mobappssolutiondevelopment.com/kleverProp/api';

  const [enquiries, setEnquiries] = useState([]);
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

  // View Modal
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [enquiryDetails, setEnquiryDetails] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Delete Modal
  const [enquiryToDelete, setEnquiryToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const getInitials = (name) => {
    const clean = (name || '').trim();
    if (!clean) return 'CU';
    const parts = clean.split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const fetchEnquiries = useCallback(async (targetPage = currentPage, targetLimit = limit, search = searchTerm) => {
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

      const res = await axios.get(`${baseUrl}/admin/user-enquiries/get-all`, {
        headers: {
          Authorization: `Bearer ${adminUser.token}`
        },
        params
      });

      const rawList =
        (Array.isArray(res.data?.data?.enquiries) ? res.data.data.enquiries : null) ||
        (Array.isArray(res.data?.data?.userEnquiries) ? res.data.data.userEnquiries : null) ||
        (Array.isArray(res.data?.enquiries) ? res.data.enquiries : null) ||
        (Array.isArray(res.data?.userEnquiries) ? res.data.userEnquiries : null) ||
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

      setEnquiries(displayList);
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
      console.error('Failed to fetch user enquiries:', err);
      toast.error(err.response?.data?.message || 'Failed to load Contact Us enquiries');
      setEnquiries([]);
      setPagination({ total: 0, page: 1, limit: targetLimit, pages: 1 });
    } finally {
      setLoading(false);
    }
  }, [adminUser?.token, baseUrl, currentPage, limit, searchTerm]);

  useEffect(() => {
    fetchEnquiries(currentPage, limit, searchTerm);
  }, [adminUser?.token, currentPage, limit]);

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      setCurrentPage(1);
      fetchEnquiries(1, limit, value);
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

  // View Single Enquiry: GET /admin/user-enquiries/:id
  const handleViewEnquiry = async (item) => {
    setSelectedEnquiry(item);
    setEnquiryDetails(item);
    const id = item._id || item.id;
    if (!id || !adminUser?.token) return;

    try {
      setDetailLoading(true);
      const res = await axios.get(`${baseUrl}/admin/user-enquiries/${id}`, {
        headers: {
          Authorization: `Bearer ${adminUser.token}`
        }
      });
      const detail = res.data?.data?.enquiry || res.data?.data?.userEnquiry || res.data?.enquiry || res.data?.data || res.data;
      if (detail && typeof detail === 'object' && !Array.isArray(detail)) {
        setEnquiryDetails(detail);
      }
    } catch (err) {
      console.warn('Could not fetch single enquiry details, using list item:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  // Delete Enquiry: DELETE /admin/user-enquiries/:id
  const handleConfirmDelete = async () => {
    if (!enquiryToDelete) return;
    const id = enquiryToDelete._id || enquiryToDelete.id;
    if (!id || !adminUser?.token) return;

    try {
      setDeleteLoading(true);
      const res = await axios.delete(`${baseUrl}/admin/user-enquiries/${id}`, {
        headers: {
          Authorization: `Bearer ${adminUser.token}`
        }
      });

      toast.success(res.data?.message || 'Enquiry deleted successfully');
      setEnquiries(prev => prev.filter(item => (item._id || item.id) !== id));
      setPagination(prev => ({
        ...prev,
        total: Math.max(0, (prev.total || 1) - 1)
      }));

      if (selectedEnquiry && (selectedEnquiry._id || selectedEnquiry.id) === id) {
        setSelectedEnquiry(null);
        setEnquiryDetails(null);
      }

      if (typeof onAddAuditLog === 'function') {
        onAddAuditLog('CMS', `Deleted Contact Us enquiry from ${enquiryToDelete.name || enquiryToDelete.email || id}`);
      }

      setEnquiryToDelete(null);

      if (enquiries.length <= 1 && currentPage > 1) {
        setCurrentPage(prev => prev - 1);
      }
    } catch (err) {
      console.error('Failed to delete enquiry:', err);
      toast.error(err.response?.data?.message || 'Failed to delete enquiry');
    } finally {
      setDeleteLoading(false);
    }
  };

  const filteredEnquiries = enquiries.filter((item) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const name = (item.name || item.fullName || item.user?.name || '').toLowerCase();
    const email = (item.email || item.userEmail || item.user?.email || '').toLowerCase();
    const phone = (item.number || item.phoneNumber || '').toLowerCase();
    const subject = (item.subject || item.topic || item.title || '').toLowerCase();
    const message = (item.message || item.description || item.enquiry || '').toLowerCase();
    return name.includes(q) || email.includes(q) || phone.includes(q) || subject.includes(q) || message.includes(q);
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

  const detailObj = enquiryDetails || selectedEnquiry || {};

  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Page Header */}
      <div className="flex-between" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
            Contact Us Enquiries
          </h1>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            View and manage Contact Us messages submitted from the website.
          </p>
        </div>

        <button
          className="btn btn-secondary"
          onClick={() => fetchEnquiries(currentPage, limit, searchTerm)}
          disabled={loading}
          style={{ gap: '0.5rem' }}
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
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
            placeholder="Search by name, email, phone, subject, or message..."
            value={searchTerm}
            onChange={handleSearchChange}
          />
        </div>
      </div>

      {/* Enquiries Table */}
      <div className="glass-panel" style={{ overflow: 'hidden' }}>
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Visitor / Contact</th>
                <th>Phone</th>
                <th>Subject</th>
                <th>Message</th>
                <th>Received</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-muted)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem' }}>
                      <Loader2 className="animate-spin" size={20} color="var(--primary)" />
                      <span>Loading Contact Us enquiries...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredEnquiries.length > 0 ? (
                filteredEnquiries.map((item) => {
                  const id = item._id || item.id;
                  const name = item.name || item.fullName || item.user?.name || 'Anonymous';
                  const email = item.email || item.userEmail || item.user?.email || '';
                  const phone = item.number || item.phoneNumber || '';
                  const subject = item.subject || item.topic || item.title || '-';
                  const message = item.message || item.description || item.enquiry || item.comment || '';
                  const created = item.createdAt || item.date;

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
                            {getInitials(name)}
                          </div>
                          <div>
                            <p style={{ fontWeight: 600, margin: 0, color: 'var(--text-primary)' }}>{name}</p>
                            {email && (
                              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0 }}>{email}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
                        {phone || <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Not provided</span>}
                      </td>
                      <td>
                        <span style={{ fontWeight: 600, fontSize: '0.825rem', color: 'var(--text-primary)' }}>
                          {subject}
                        </span>
                      </td>
                      <td style={{ maxWidth: '280px' }}>
                        <p
                          style={{
                            margin: 0,
                            fontSize: '0.8125rem',
                            color: 'var(--text-secondary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                          title={message}
                        >
                          {message || '—'}
                        </p>
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                        {created
                          ? new Date(created).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                          : '—'}
                      </td>
                      <td>
                        <div className="flex-align-center" style={{ gap: '0.5rem', justifyContent: 'flex-end' }}>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleViewEnquiry(item)}
                            title="View Enquiry Details"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                          >
                            <Eye size={13} /> View
                          </button>
                          <button
                            className="btn btn-ghost btn-sm btn-icon text-danger"
                            onClick={() => setEnquiryToDelete(item)}
                            title="Delete Enquiry"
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
                  <td colSpan="6" style={{ textAlign: 'center', padding: '3.5rem 1rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                      <Mail size={34} style={{ color: 'var(--text-muted)', opacity: 0.45 }} />
                      <p style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)', margin: 0 }}>
                        No Contact Us enquiries found
                      </p>
                      <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
                        {searchTerm ? 'Try adjusting your search query.' : 'Website enquiries will appear here once submitted.'}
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
              Showing <strong style={{ color: 'var(--text-primary)' }}>{fromIndex}</strong> to <strong style={{ color: 'var(--text-primary)' }}>{toIndex}</strong> of <strong style={{ color: 'var(--text-primary)' }}>{pagination.total}</strong> enquiries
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

      {/* View Enquiry Details Modal */}
      {selectedEnquiry && createPortal(
        <div className="modal-overlay" onClick={() => setSelectedEnquiry(null)}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '600px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            <div className="modal-header" style={{ background: '#faf8f5', borderBottom: '1px solid var(--border-color)', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  background: 'rgba(250, 179, 25, 0.15)',
                  color: '#b47404',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <MessageSquare size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Enquiry Details</h3>
                  <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {detailObj.subject || detailObj.topic || detailObj.title || 'Contact Us Submission'}
                  </p>
                </div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setSelectedEnquiry(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.25rem' }}>
              {detailLoading ? (
                <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem', color: 'var(--primary)' }} />
                  <p style={{ margin: 0, fontSize: '0.85rem' }}>Loading enquiry details...</p>
                </div>
              ) : (
                <>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                    gap: '0.85rem',
                    background: '#faf8f5',
                    padding: '1rem',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)'
                  }}>
                    <div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.2rem' }}>
                        <User size={12} /> Name
                      </span>
                      <strong style={{ fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                        {detailObj.name || detailObj.fullName || detailObj.user?.name || 'Anonymous'}
                      </strong>
                    </div>

                    <div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.2rem' }}>
                        <Mail size={12} /> Email
                      </span>
                      {(detailObj.email || detailObj.userEmail || detailObj.user?.email) ? (
                        <a
                          href={`mailto:${detailObj.email || detailObj.userEmail || detailObj.user?.email}`}
                          style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)', wordBreak: 'break-all' }}
                        >
                          {detailObj.email || detailObj.userEmail || detailObj.user?.email}
                        </a>
                      ) : (
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Not provided</span>
                      )}
                    </div>

                    <div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.2rem' }}>
                        <Phone size={12} /> Phone
                      </span>

                      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.2rem' }}>
                        {detailObj.number || detailObj.phoneNumber}
                      </span>
                    </div>

                    <div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.2rem' }}>
                        <Calendar size={12} /> Submitted At
                      </span>
                      <span style={{ fontSize: '0.825rem', color: 'var(--text-primary)' }}>
                        {(detailObj.createdAt || detailObj.date)
                          ? new Date(detailObj.createdAt || detailObj.date).toLocaleString()
                          : 'N/A'}
                      </span>
                    </div>
                  </div>

                  {(detailObj.subject || detailObj.topic || detailObj.title) && (
                    <div>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Subject
                      </span>
                      <p style={{ margin: '0.25rem 0 0', fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {detailObj.subject || detailObj.topic || detailObj.title}
                      </p>
                    </div>
                  )}

                  <div>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Message
                    </span>
                    <div style={{
                      marginTop: '0.35rem',
                      padding: '0.9rem 1rem',
                      background: '#ffffff',
                      border: '1px solid var(--border-color)',
                      borderRadius: '10px',
                      fontSize: '0.875rem',
                      color: 'var(--text-primary)',
                      lineHeight: 1.55,
                      whiteSpace: 'pre-wrap'
                    }}>
                      {detailObj.message || detailObj.description || detailObj.enquiry || detailObj.comment || 'No message body provided.'}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', padding: '0.9rem 1.25rem', borderTop: '1px solid var(--border-color)' }}>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setEnquiryToDelete(detailObj)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Trash2 size={14} /> Delete
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedEnquiry(null)}>
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Delete Confirmation Modal */}
      {enquiryToDelete && createPortal(
        <div className="modal-overlay" onClick={() => !deleteLoading && setEnquiryToDelete(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px', width: '100%' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--danger)' }}>
                <AlertTriangle size={18} />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Delete Enquiry</h3>
              </div>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => !deleteLoading && setEnquiryToDelete(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: '1.25rem' }}>
              <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Are you sure you want to permanently delete the enquiry from{' '}
                <strong style={{ color: 'var(--text-primary)' }}>
                  {enquiryToDelete.name || enquiryToDelete.email || 'this user'}
                </strong>? This action cannot be undone.
              </p>
            </div>
            <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', padding: '0.85rem 1.25rem', borderTop: '1px solid var(--border-color)' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setEnquiryToDelete(null)} disabled={deleteLoading}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={handleConfirmDelete} disabled={deleteLoading}>
                {deleteLoading ? 'Deleting...' : 'Delete Enquiry'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
