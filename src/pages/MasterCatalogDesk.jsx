import React, { useState, useEffect } from 'react';
import { 
  Package, 
  Search, 
  RotateCcw, 
  Trash2, 
  ShieldCheck, 
  Filter, 
  RefreshCw, 
  AlertCircle, 
  CheckCircle2, 
  ExternalLink,
  Archive,
  Barcode,
  Layers,
  X
} from 'lucide-react';
import { adminApi } from '../api/admin.api';
import { MasterProductModal } from '../components/MasterProductModal';

export const MasterCatalogDesk = ({ onRefreshStats }) => {
  const [activeTab, setActiveTab] = useState('catalog'); // 'catalog' | 'barcode_requests' | 'soft_deleted'

  // Barcode Approvals Queue State
  const [barcodeItems, setBarcodeItems] = useState([]);
  const [barcodeTotal, setBarcodeTotal] = useState(0);
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeStatusFilter, setBarcodeStatusFilter] = useState('pending');
  const [barcodeSearch, setBarcodeSearch] = useState('');
  const [editApproveTarget, setEditApproveTarget] = useState(null);
  const [editApproveForm, setEditApproveForm] = useState(null);
  const [approvingId, setApprovingId] = useState(null);
  const [barcodeFeedback, setBarcodeFeedback] = useState(null);
  
  // Master Catalog State
  const [products, setProducts] = useState([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [verifiedFilter, setVerifiedFilter] = useState('');
  const [page, setPage] = useState(0);
  const limit = 30;

  // Catalog Stats
  const [stats, setStats] = useState(null);

  // Soft-Deleted State
  const [softDeleted, setSoftDeleted] = useState([]);
  const [softDeletedTotal, setSoftDeletedTotal] = useState(0);
  const [softLoading, setSoftLoading] = useState(false);
  const [softSearch, setSoftSearch] = useState('');

  // Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // Confirmation Modals
  const [hardDeleteTarget, setHardDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Bulk Selection State
  const [selectedMasterIds, setSelectedMasterIds] = useState([]);
  const [selectedSoftIds, setSelectedSoftIds] = useState([]);

  // Fetch Master Catalog Stats
  const fetchStats = async () => {
    try {
      const data = await adminApi.getMasterCatalogStats();
      setStats(data);
    } catch (err) {
      console.error('Failed to load catalog stats:', err);
    }
  };

  // Fetch Master Products
  const fetchMasterProducts = async () => {
    try {
      setLoading(true);
      const params = {
        limit,
        offset: page * limit,
      };
      if (search.trim()) params.search = search.trim();
      if (selectedCategory) params.category = selectedCategory;
      if (selectedBrand) params.brand = selectedBrand;
      if (verifiedFilter !== '') params.is_verified = verifiedFilter;

      const res = await adminApi.getMasterProducts(params);
      setProducts(res.products || []);
      setTotalProducts(res.total || 0);
    } catch (err) {
      console.error('Failed to load master products:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Soft-Deleted Products
  const fetchSoftDeleted = async () => {
    try {
      setSoftLoading(true);
      const params = {
        limit: 50,
        offset: 0,
      };
      if (softSearch.trim()) params.search = softSearch.trim();

      const res = await adminApi.getSoftDeletedProducts(params);
      setSoftDeleted(res.products || []);
      setSoftDeletedTotal(res.total || 0);
    } catch (err) {
      console.error('Failed to load soft-deleted products:', err);
    } finally {
      setSoftLoading(false);
    }
  };

  const fetchBarcodeRequests = async () => {
    try {
      setBarcodeLoading(true);
      const res = await adminApi.getBarcodeSubmissions({
        status: barcodeStatusFilter,
        q: barcodeSearch.trim(),
        limit: 50,
      });
      setBarcodeItems(res.items || []);
      setBarcodeTotal(res.total || 0);
    } catch (err) {
      console.error('Failed to load barcode submissions:', err);
    } finally {
      setBarcodeLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchBarcodeRequests();
  }, []);

  useEffect(() => {
    if (activeTab === 'catalog') {
      fetchMasterProducts();
    } else if (activeTab === 'barcode_requests') {
      fetchBarcodeRequests();
    } else {
      fetchSoftDeleted();
    }
  }, [activeTab, page, search, selectedCategory, selectedBrand, verifiedFilter, barcodeStatusFilter]);

  const handleQuickApproveBarcode = async (item) => {
    setApprovingId(item.product_id);
    setBarcodeFeedback(null);
    try {
      await adminApi.approveBarcodeProduct(item.product_id, {});
      setBarcodeFeedback({ type: 'success', text: `Approved "${item.name}" (${item.barcode}) for global barcode fast-add.` });
      await fetchBarcodeRequests();
      fetchStats();
      if (onRefreshStats) onRefreshStats();
    } catch (err) {
      setBarcodeFeedback({ type: 'error', text: 'Failed to approve barcode: ' + err.message });
    } finally {
      setApprovingId(null);
    }
  };

  const openEditApproveModal = (item) => {
    setEditApproveTarget(item);
    setEditApproveForm({
      name: item.name || '',
      brand: item.brand || '',
      category: item.category || '',
      description: item.description || '',
      unit: item.unit || 'piece',
      hsn_code: item.hsn_code || '',
      gst_rate: item.gst_rate ?? 0,
      attributesJson: JSON.stringify(item.attributes || {}, null, 2),
      images: Array.isArray(item.images) ? item.images : [],
    });
  };

  const handleConfirmEditApprove = async (e) => {
    e.preventDefault();
    if (!editApproveTarget || !editApproveForm) return;
    let parsedAttrs = {};
    try {
      parsedAttrs = editApproveForm.attributesJson.trim() ? JSON.parse(editApproveForm.attributesJson) : {};
    } catch {
      alert('Custom attributes must be valid JSON.');
      return;
    }
    setApprovingId(editApproveTarget.product_id);
    try {
      await adminApi.approveBarcodeProduct(editApproveTarget.product_id, {
        name: editApproveForm.name,
        brand: editApproveForm.brand,
        category: editApproveForm.category,
        description: editApproveForm.description,
        unit: editApproveForm.unit,
        hsn_code: editApproveForm.hsn_code,
        gst_rate: Number(editApproveForm.gst_rate) || 0,
        images: editApproveForm.images,
        attributes: parsedAttrs,
      });
      setEditApproveTarget(null);
      setEditApproveForm(null);
      setBarcodeFeedback({ type: 'success', text: `Approved "${editApproveForm.name}" (${editApproveTarget.barcode}) for global barcode fast-add.` });
      await fetchBarcodeRequests();
      fetchStats();
      if (onRefreshStats) onRefreshStats();
    } catch (err) {
      setBarcodeFeedback({ type: 'error', text: 'Failed to approve: ' + err.message });
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectBarcode = async (item) => {
    if (!window.confirm(`Reject barcode "${item.barcode}" (${item.name})? Other shops will NOT be able to auto-fill from this barcode.`)) {
      return;
    }
    setApprovingId(item.product_id);
    try {
      await adminApi.rejectBarcodeProduct(item.product_id);
      await fetchBarcodeRequests();
    } catch (err) {
      alert('Failed to reject: ' + err.message);
    } finally {
      setApprovingId(null);
    }
  };

  const handleToggleMasterBarcode = async (p) => {
    const next = !(p.is_barcode_approved ?? true);
    try {
      await adminApi.toggleMasterBarcodeApproval(p.id, next);
      fetchMasterProducts();
    } catch (err) {
      alert('Failed to toggle barcode approval: ' + err.message);
    }
  };

  // Handle Save (Edit existing master product)
  const handleSaveProduct = async (payload, existingId) => {
    if (existingId) {
      await adminApi.updateMasterProduct(existingId, payload);
      fetchMasterProducts();
      fetchStats();
      if (onRefreshStats) onRefreshStats();
    }
  };

  // Handle Delete from Master Catalog
  const handleDeleteMasterProduct = async (id, name) => {
    if (!window.confirm(`Are you sure you want to remove "${name}" from the master catalog?`)) {
      return;
    }
    try {
      await adminApi.deleteMasterProduct(id);
      setSelectedMasterIds((prev) => prev.filter((x) => x !== id));
      fetchMasterProducts();
      fetchStats();
    } catch (err) {
      alert('Failed to delete: ' + err.message);
    }
  };

  // Handle Batch Delete Selected Master Products
  const handleBatchDeleteMaster = async () => {
    if (selectedMasterIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedMasterIds.length} selected product(s) from the master catalog? They can be added again later.`)) {
      return;
    }
    try {
      await adminApi.batchDeleteMasterProducts(selectedMasterIds);
      setSelectedMasterIds([]);
      fetchMasterProducts();
      fetchStats();
    } catch (err) {
      alert('Failed to batch delete: ' + err.message);
    }
  };

  // Handle Delete All Master Products
  const handleDeleteAllMaster = async () => {
    if (totalProducts === 0) return;
    if (!window.confirm(`Delete ALL ${totalProducts} product(s) from the master catalog? They can be added again later.`)) {
      return;
    }
    try {
      await adminApi.deleteAllMasterProducts();
      setSelectedMasterIds([]);
      setPage(0);
      fetchMasterProducts();
      fetchStats();
    } catch (err) {
      alert('Failed to delete all: ' + err.message);
    }
  };

  // Handle Batch Hard-Delete Selected Soft-Deleted Products
  const handleBatchHardDelete = async () => {
    if (selectedSoftIds.length === 0) return;
    if (!window.confirm(`Permanently delete ${selectedSoftIds.length} selected product(s)? Merchants can add them again later.`)) {
      return;
    }
    try {
      await adminApi.batchHardDeleteProducts(selectedSoftIds);
      setSelectedSoftIds([]);
      fetchSoftDeleted();
      fetchStats();
    } catch (err) {
      alert('Failed to batch hard-delete: ' + err.message);
    }
  };

  // Handle Hard-Delete All Soft-Deleted Products
  const handleHardDeleteAllSoft = async () => {
    if (softDeletedTotal === 0 && softDeleted.length === 0) return;
    if (!window.confirm(`Permanently delete ALL ${softDeletedTotal || softDeleted.length} soft-deleted product(s)? Merchants can add them again later.`)) {
      return;
    }
    try {
      await adminApi.hardDeleteAllSoftDeletedProducts();
      setSelectedSoftIds([]);
      fetchSoftDeleted();
      fetchStats();
    } catch (err) {
      alert('Failed to delete all: ' + err.message);
    }
  };

  // Handle Restore Soft-Deleted Product
  const handleRestoreProduct = async (id, name, shopName) => {
    if (!window.confirm(`Restore "${name}" back into ${shopName}'s active inventory?`)) {
      return;
    }
    try {
      await adminApi.restoreProduct(id);
      fetchSoftDeleted();
      fetchStats();
      alert(`✓ Product restored to ${shopName} successfully!`);
    } catch (err) {
      alert('Failed to restore: ' + err.message);
    }
  };

  // Handle Permanent Hard-Delete
  const handleConfirmHardDelete = async () => {
    if (!hardDeleteTarget) return;
    setIsDeleting(true);
    try {
      await adminApi.hardDeleteProduct(hardDeleteTarget.id);
      setHardDeleteTarget(null);
      fetchSoftDeleted();
      fetchStats();
      alert('✓ Product permanently erased from database.');
    } catch (err) {
      alert('Failed to hard-delete: ' + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div>
      {/* Top Telemetry & KPI Cards */}
      <div className="metrics-grid" style={{ marginBottom: '24px' }}>
        <div className="metric-card primary" onClick={() => setActiveTab('catalog')} style={{ cursor: 'pointer' }}>
          <div className="metric-top">
            <span className="metric-title">Master Catalog Items</span>
            <div className="metric-icon-wrap">
              <Package size={20} />
            </div>
          </div>
          <div className="metric-value">{stats?.total_products || 0}</div>
          <div className="metric-subtitle">
            {stats?.verified_products || 0} Verified & Tamper-Proof
          </div>
        </div>

        <div className="metric-card success">
          <div className="metric-top">
            <span className="metric-title">Active Brands</span>
            <div className="metric-icon-wrap" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>
              <Layers size={20} />
            </div>
          </div>
          <div className="metric-value">{stats?.total_brands || 0}</div>
          <div className="metric-subtitle">Across {stats?.total_categories || 0} Core Categories</div>
        </div>

        <div className="metric-card warning" onClick={() => setActiveTab('soft_deleted')} style={{ cursor: 'pointer' }}>
          <div className="metric-top">
            <span className="metric-title">Soft-Deleted Vault</span>
            <div className="metric-icon-wrap">
              <Archive size={20} />
            </div>
          </div>
          <div className="metric-value">{stats?.soft_deleted_products || 0}</div>
          <div className="metric-subtitle">Preserved Merchant Sales & Bills</div>
        </div>

        <div className="metric-card neutral">
          <div className="metric-top">
            <span className="metric-title">Universal Scan Hits</span>
            <div className="metric-icon-wrap" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>
              <Barcode size={20} />
            </div>
          </div>
          <div className="metric-value">{stats?.total_scans || 0}</div>
          <div className="metric-subtitle">1-Tap Merchant Ingestion Lookups</div>
        </div>
      </div>

      {/* Main Tab Switcher */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid #1a2847',
        marginBottom: '20px',
        paddingBottom: '12px'
      }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            className={`btn btn-sm ${activeTab === 'catalog' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setActiveTab('catalog'); setPage(0); }}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Package size={15} />
            <span>Master Catalog & SKU Database ({totalProducts})</span>
          </button>

          <button
            className={`btn btn-sm ${activeTab === 'barcode_requests' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setActiveTab('barcode_requests'); fetchBarcodeRequests(); }}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Barcode size={15} />
            <span>Barcode Approvals ({barcodeTotal})</span>
          </button>

          <button
            className={`btn btn-sm ${activeTab === 'soft_deleted' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setActiveTab('soft_deleted'); fetchSoftDeleted(); }}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Archive size={15} />
            <span>Soft-Deleted Products Vault ({stats?.soft_deleted_products || 0})</span>
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {activeTab === 'catalog' && selectedMasterIds.length > 0 && (
            <button
              className="btn btn-danger btn-sm"
              onClick={handleBatchDeleteMaster}
              style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
            >
              <Trash2 size={14} />
              <span>Delete Selected ({selectedMasterIds.length})</span>
            </button>
          )}
          {activeTab === 'catalog' && totalProducts > 0 && (
            <button
              className="btn btn-danger btn-sm"
              onClick={handleDeleteAllMaster}
              style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
            >
              <Trash2 size={14} />
              <span>Delete All ({totalProducts})</span>
            </button>
          )}
          {activeTab === 'soft_deleted' && selectedSoftIds.length > 0 && (
            <button
              className="btn btn-danger btn-sm"
              onClick={handleBatchHardDelete}
              style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
            >
              <Trash2 size={14} />
              <span>Delete Selected ({selectedSoftIds.length})</span>
            </button>
          )}
          {activeTab === 'soft_deleted' && (softDeletedTotal > 0 || softDeleted.length > 0) && (
            <button
              className="btn btn-danger btn-sm"
              onClick={handleHardDeleteAllSoft}
              style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
            >
              <Trash2 size={14} />
              <span>Delete All ({softDeletedTotal || softDeleted.length})</span>
            </button>
          )}
          <button
            className="btn btn-outline btn-sm"
            onClick={activeTab === 'catalog' ? fetchMasterProducts : fetchSoftDeleted}
            title="Refresh Table"
          >
            <RefreshCw size={14} className={loading || softLoading ? 'spin' : ''} />
            <span style={{ marginLeft: '4px' }}>Refresh</span>
          </button>
        </div>
      </div>

      {/* TAB 1: MASTER CATALOG */}
      {activeTab === 'catalog' && (
        <div>
          {/* Filter Bar */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '18px',
            background: '#0d1527',
            padding: '12px 16px',
            borderRadius: '12px',
            border: '1px solid #1a2847'
          }}>
            <div style={{ flex: '1 1 260px', position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '11px', color: '#64748b' }} />
              <input
                type="text"
                className="form-input"
                placeholder="Search by Barcode, Title, Brand, HSN..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                style={{ paddingLeft: '36px' }}
              />
            </div>

            <div style={{ width: '180px' }}>
              <select
                className="form-select"
                value={selectedCategory}
                onChange={(e) => { setSelectedCategory(e.target.value); setPage(0); }}
              >
                <option value="">All Categories</option>
                <option value="Groceries">Groceries & Staples</option>
                <option value="Dairy & Bakery">Dairy & Bakery</option>
                <option value="Beverages & Tea">Beverages & Tea</option>
                <option value="Snacks & Confectionery">Snacks & Confectionery</option>
                <option value="Household & Laundry">Household & Laundry</option>
                <option value="Personal Care & Hygiene">Personal Care & Hygiene</option>
                <option value="Spices & Masala">Spices & Masala</option>
              </select>
            </div>

            <div style={{ width: '160px' }}>
              <select
                className="form-select"
                value={verifiedFilter}
                onChange={(e) => { setVerifiedFilter(e.target.value); setPage(0); }}
              >
                <option value="">Verification: All</option>
                <option value="true">Verified Only</option>
                <option value="false">Unverified</option>
              </select>
            </div>
          </div>

          {/* Catalog Data Table */}
          <div className="table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th style={{ width: '36px' }}>
                    <input
                      type="checkbox"
                      checked={products.length > 0 && products.every((p) => selectedMasterIds.includes(p.id))}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedMasterIds(products.map((p) => p.id));
                        } else {
                          setSelectedMasterIds([]);
                        }
                      }}
                      title="Select all on page"
                    />
                  </th>
                  <th style={{ width: '60px' }}>Image</th>
                  <th>Product Title & Pack</th>
                  <th>Barcode / SKU</th>
                  <th>Brand</th>
                  <th>Category</th>
                  <th>MRP</th>
                  <th>Suggested</th>
                  <th>Tax & HSN</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="10" style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                      <RefreshCw size={24} className="spin" style={{ margin: '0 auto 8px' }} />
                      <div>Loading universal master catalog...</div>
                    </td>
                  </tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan="10" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      <Package size={36} style={{ margin: '0 auto 10px', color: '#334155' }} />
                      <div style={{ fontWeight: 600, color: '#94a3b8' }}>No Master Products Found</div>
                      <div style={{ fontSize: '0.8rem', marginTop: '4px' }}>
                        Products added by merchant accounts in the app will automatically synchronize here in the master catalog.
                      </div>
                    </td>
                  </tr>
                ) : (
                  products.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedMasterIds.includes(p.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedMasterIds((prev) => [...prev, p.id]);
                            } else {
                              setSelectedMasterIds((prev) => prev.filter((id) => id !== p.id));
                            }
                          }}
                        />
                      </td>
                      <td>
                        <div style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '8px',
                          background: '#090f1d',
                          border: '1px solid #1a2847',
                          overflow: 'hidden',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}>
                          {p.image_url ? (
                            <img
                              src={p.image_url}
                              alt={p.name}
                              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                              onError={(e) => { e.target.style.display = 'none'; }}
                            />
                          ) : (
                            <Package size={18} style={{ color: '#475569' }} />
                          )}
                        </div>
                      </td>

                      <td>
                        <div style={{ fontWeight: 600, color: '#f8fafc', fontSize: '0.88rem' }}>
                          {p.name}
                        </div>
                        {p.unit && (
                          <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                            Pack: {p.unit}
                          </span>
                        )}
                      </td>

                      <td>
                        <span style={{
                          fontFamily: 'monospace',
                          background: '#0a1020',
                          padding: '3px 7px',
                          borderRadius: '4px',
                          border: '1px solid #1a2847',
                          color: '#38bdf8',
                          fontSize: '0.82rem'
                        }}>
                          {p.barcode}
                        </span>
                      </td>

                      <td>
                        <span style={{ fontWeight: 500, color: '#cbd5e1' }}>
                          {p.brand || '—'}
                        </span>
                      </td>

                      <td>
                        <span className="sidebar-badge" style={{ background: '#1e293b', color: '#cbd5e1' }}>
                          {p.category}
                        </span>
                      </td>

                      <td style={{ fontWeight: 600, color: '#f8fafc' }}>
                        {p.mrp > 0 ? `₹${p.mrp.toFixed(0)}` : '—'}
                      </td>

                      <td style={{ color: '#34d399', fontWeight: 600 }}>
                        {p.selling_price > 0 ? `₹${p.selling_price.toFixed(0)}` : '—'}
                      </td>

                      <td>
                        <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                          GST: <strong style={{ color: '#cbd5e1' }}>{p.gst_rate}%</strong>
                        </div>
                        {p.hsn_code && (
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                            HSN: {p.hsn_code}
                          </div>
                        )}
                      </td>

                      <td>
                        {p.is_verified ? (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            background: 'rgba(16, 185, 129, 0.15)',
                            color: '#34d399',
                            padding: '3px 8px',
                            borderRadius: '9999px',
                            fontSize: '0.72rem',
                            fontWeight: 600
                          }}>
                            <ShieldCheck size={12} />
                            Verified
                          </span>
                        ) : (
                          <span style={{
                            background: '#1e293b',
                            color: '#94a3b8',
                            padding: '3px 8px',
                            borderRadius: '9999px',
                            fontSize: '0.72rem'
                          }}>
                            Standard
                          </span>
                        )}
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            className={`btn btn-sm ${(p.is_barcode_approved ?? true) ? 'btn-outline' : 'btn-primary'}`}
                            style={{ padding: '5px 9px', fontSize: '0.75rem' }}
                            onClick={() => handleToggleMasterBarcode(p)}
                            title={(p.is_barcode_approved ?? true) ? 'Disable Barcode Fast-Add' : 'Enable Barcode Fast-Add'}
                          >
                            {(p.is_barcode_approved ?? true) ? 'Disable Scan' : 'Enable Scan'}
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ padding: '5px 9px', fontSize: '0.78rem' }}
                            onClick={() => { setEditingProduct(p); setProductModalOpen(true); }}
                            title="Edit Master Product"
                          >
                            Edit
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            style={{ padding: '5px 9px', fontSize: '0.78rem' }}
                            onClick={() => handleDeleteMasterProduct(p.id, p.name)}
                            title="Remove from Master Catalog"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalProducts > limit && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: '16px',
              padding: '12px 16px',
              background: '#0d1527',
              borderRadius: '8px',
              border: '1px solid #1a2847'
            }}>
              <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                Showing <strong>{page * limit + 1}</strong> to <strong>{Math.min((page + 1) * limit, totalProducts)}</strong> of <strong>{totalProducts}</strong> products
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="btn btn-outline btn-sm"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Previous
                </button>
                <button
                  className="btn btn-outline btn-sm"
                  disabled={(page + 1) * limit >= totalProducts}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 1.5: BARCODE FAST-ADD APPROVAL QUEUE (Strict Admin Gate) */}
      {activeTab === 'barcode_requests' && (
        <div>
          {barcodeFeedback && (
            <div style={{
              marginBottom: '14px',
              padding: '10px 14px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: barcodeFeedback.type === 'error' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
              border: barcodeFeedback.type === 'error' ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(16, 185, 129, 0.3)',
              color: barcodeFeedback.type === 'error' ? '#fca5a5' : '#6ee7b7',
              fontSize: '0.84rem',
            }}>
              <span>{barcodeFeedback.text}</span>
              <button
                type="button"
                onClick={() => setBarcodeFeedback(null)}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}
              >
                <X size={15} />
              </button>
            </div>
          )}
          <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
            {['pending', 'approved', 'rejected', 'all'].map((st) => (
              <button
                key={st}
                className={`btn btn-sm ${barcodeStatusFilter === st ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setBarcodeStatusFilter(st)}
                style={{ textTransform: 'capitalize' }}
              >
                {st}
              </button>
            ))}
            <form
              onSubmit={(e) => { e.preventDefault(); fetchBarcodeRequests(); }}
              style={{ display: 'flex', gap: '8px', marginLeft: 'auto' }}
            >
              <input
                type="text"
                className="form-control"
                placeholder="Search barcode, product, or shop..."
                value={barcodeSearch}
                onChange={(e) => setBarcodeSearch(e.target.value)}
                style={{ minWidth: '240px' }}
              />
              <button type="submit" className="btn btn-outline btn-sm">
                <Search size={14} />
              </button>
            </form>
          </div>

          <div className="data-table-container">
            {barcodeLoading ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>Loading barcode submissions...</div>
            ) : barcodeItems.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>No barcode submissions in "{barcodeStatusFilter}" queue.</div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product &amp; Images</th>
                    <th>Barcode</th>
                    <th>Shop / Contributor</th>
                    <th>Attributes</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Admin Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {barcodeItems.map((item) => (
                    <tr key={item.product_id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          {item.images && item.images.length > 0 ? (
                            <img
                              src={item.images[0]}
                              alt={item.name}
                              style={{ width: '40px', height: '40px', borderRadius: '6px', objectFit: 'cover', border: '1px solid #1e293b' }}
                            />
                          ) : (
                            <div style={{ width: '40px', height: '40px', borderRadius: '6px', background: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <Package size={16} color="#64748b" />
                            </div>
                          )}
                          <div>
                            <div style={{ fontWeight: 600, color: '#f8fafc' }}>{item.name}</div>
                            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                              {item.brand || 'No brand'} • {item.category} • {item.unit}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <code style={{ background: '#1e293b', padding: '3px 7px', borderRadius: '4px', fontSize: '0.8rem', color: '#93c5fd' }}>
                          {item.barcode}
                        </code>
                      </td>
                      <td style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>{item.shop_name}</td>
                      <td style={{ fontSize: '0.75rem', color: '#94a3b8', maxWidth: '200px' }}>
                        {item.attributes && Object.keys(item.attributes).length > 0
                          ? Object.entries(item.attributes).slice(0, 4).map(([k, v]) => `${k}: ${v}`).join(' • ')
                          : 'None'}
                      </td>
                      <td>
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          background: item.barcode_approval_status === 'approved'
                            ? 'rgba(16, 185, 129, 0.15)'
                            : item.barcode_approval_status === 'rejected'
                            ? 'rgba(239, 68, 68, 0.15)'
                            : 'rgba(245, 158, 11, 0.15)',
                          color: item.barcode_approval_status === 'approved'
                            ? '#34d399'
                            : item.barcode_approval_status === 'rejected'
                            ? '#f87171'
                            : '#fbbf24',
                        }}>
                          {item.barcode_approval_status === 'none' ? 'pending' : item.barcode_approval_status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            className="btn btn-primary btn-sm"
                            disabled={approvingId === item.product_id}
                            onClick={() => handleQuickApproveBarcode(item)}
                            style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                          >
                            Approve
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            disabled={approvingId === item.product_id}
                            onClick={() => openEditApproveModal(item)}
                            style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                          >
                            Edit &amp; Approve
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            disabled={approvingId === item.product_id}
                            onClick={() => handleRejectBarcode(item)}
                            style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Edit Before Approve Modal */}
      {editApproveTarget && editApproveForm && (
        <div className="modal-overlay" onClick={() => setEditApproveTarget(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px' }}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>Edit &amp; Approve Barcode ({editApproveTarget.barcode})</h3>
                <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: '#94a3b8' }}>
                  Prices remain strictly blank for other shop owners.
                </p>
              </div>
              <button className="btn-logout" onClick={() => setEditApproveTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmEditApprove}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Product Name</label>
                  <input
                    className="form-control"
                    required
                    value={editApproveForm.name}
                    onChange={(e) => setEditApproveForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Brand</label>
                    <input
                      className="form-control"
                      value={editApproveForm.brand}
                      onChange={(e) => setEditApproveForm((f) => ({ ...f, brand: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Category</label>
                    <input
                      className="form-control"
                      value={editApproveForm.category}
                      onChange={(e) => setEditApproveForm((f) => ({ ...f, category: e.target.value }))}
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Unit</label>
                    <input
                      className="form-control"
                      value={editApproveForm.unit}
                      onChange={(e) => setEditApproveForm((f) => ({ ...f, unit: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#94a3b8' }}>HSN Code</label>
                    <input
                      className="form-control"
                      value={editApproveForm.hsn_code}
                      onChange={(e) => setEditApproveForm((f) => ({ ...f, hsn_code: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#94a3b8' }}>GST %</label>
                    <input
                      type="number"
                      step="0.01"
                      className="form-control"
                      value={editApproveForm.gst_rate}
                      onChange={(e) => setEditApproveForm((f) => ({ ...f, gst_rate: e.target.value }))}
                    />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Description</label>
                  <textarea
                    rows={2}
                    className="form-control"
                    value={editApproveForm.description}
                    onChange={(e) => setEditApproveForm((f) => ({ ...f, description: e.target.value }))}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Custom Attributes (JSON)</label>
                  <textarea
                    rows={4}
                    className="form-control"
                    style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}
                    value={editApproveForm.attributesJson}
                    onChange={(e) => setEditApproveForm((f) => ({ ...f, attributesJson: e.target.value }))}
                  />
                </div>
                {Array.isArray(editApproveForm.images) && editApproveForm.images.length > 0 && (
                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#94a3b8', display: 'block', marginBottom: '6px' }}>
                      Product Images ({editApproveForm.images.length})
                    </label>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {editApproveForm.images.map((imgUrl, idx) => (
                        <div key={idx} style={{ position: 'relative', width: '56px', height: '56px' }}>
                          <img
                            src={imgUrl}
                            alt={`Product ${idx + 1}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '6px', border: '1px solid #1e293b' }}
                          />
                          <button
                            type="button"
                            onClick={() => setEditApproveForm((f) => ({
                              ...f,
                              images: f.images.filter((_, i) => i !== idx),
                            }))}
                            title="Remove image"
                            style={{
                              position: 'absolute',
                              top: '-5px',
                              right: '-5px',
                              width: '18px',
                              height: '18px',
                              borderRadius: '50%',
                              border: 'none',
                              background: '#dc2626',
                              color: '#fff',
                              fontSize: '11px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setEditApproveTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={approvingId === editApproveTarget.product_id}>
                  {approvingId === editApproveTarget.product_id ? 'Approving...' : 'Save & Approve Barcode'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: SOFT-DELETED VAULT (Audit & Recovery) */}
      {activeTab === 'soft_deleted' && (
        <div>
          <div style={{
            background: 'rgba(245, 158, 11, 0.08)',
            border: '1px solid rgba(245, 158, 11, 0.25)',
            borderRadius: '12px',
            padding: '14px 18px',
            marginBottom: '18px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            color: '#fbbf24',
            fontSize: '0.86rem'
          }}>
            <Archive size={20} style={{ flexShrink: 0 }} />
            <div>
              <strong>Accidental Data Loss Shield Active:</strong> Products deleted by merchants are archived with <code>deleted_at</code> timestamps. Past sales receipts, POS orders, and Khata ledgers remain 100% intact. As Super Admin, you can restore items or permanently hard-delete them.
            </div>
          </div>

          {/* Search Bar */}
          <div style={{ marginBottom: '16px', position: 'relative', maxWidth: '420px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '11px', color: '#64748b' }} />
            <input
              type="text"
              className="form-input"
              placeholder="Search by Product Name, Shop Name, or SKU..."
              value={softSearch}
              onChange={(e) => setSoftSearch(e.target.value)}
              style={{ paddingLeft: '36px' }}
            />
          </div>

          {/* Soft-Deleted Data Table */}
          <div className="table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th style={{ width: '36px' }}>
                    <input
                      type="checkbox"
                      checked={softDeleted.length > 0 && softDeleted.every((item) => selectedSoftIds.includes(item.id))}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedSoftIds(softDeleted.map((item) => item.id));
                        } else {
                          setSelectedSoftIds([]);
                        }
                      }}
                      title="Select all on page"
                    />
                  </th>
                  <th>Store / Merchant</th>
                  <th>Product Name</th>
                  <th>Barcode / SKU</th>
                  <th>Selling Price</th>
                  <th>Cost Price</th>
                  <th>Stock at Deletion</th>
                  <th>Deleted At</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {softLoading ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                      <RefreshCw size={24} className="spin" style={{ margin: '0 auto 8px' }} />
                      <div>Querying soft-deleted inventory archive...</div>
                    </td>
                  </tr>
                ) : softDeleted.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      <CheckCircle2 size={36} style={{ margin: '0 auto 10px', color: '#10b981' }} />
                      <div style={{ fontWeight: 600, color: '#94a3b8' }}>No Soft-Deleted Products Found</div>
                      <div style={{ fontSize: '0.8rem', marginTop: '4px' }}>
                        All merchant product catalogs are active and clean.
                      </div>
                    </td>
                  </tr>
                ) : (
                  softDeleted.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedSoftIds.includes(item.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedSoftIds((prev) => [...prev, item.id]);
                            } else {
                              setSelectedSoftIds((prev) => prev.filter((id) => id !== item.id));
                            }
                          }}
                        />
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#f8fafc' }}>
                          {item.shop_name}
                        </div>
                      </td>

                      <td>
                        <span style={{ fontWeight: 600, color: '#cbd5e1' }}>
                          {item.name}
                        </span>
                      </td>

                      <td>
                        <span style={{
                          fontFamily: 'monospace',
                          background: '#0a1020',
                          padding: '3px 7px',
                          borderRadius: '4px',
                          border: '1px solid #1a2847',
                          color: '#38bdf8',
                          fontSize: '0.8rem'
                        }}>
                          {item.sku || '—'}
                        </span>
                      </td>

                      <td style={{ fontWeight: 600, color: '#f8fafc' }}>
                        ₹{item.price}
                      </td>

                      <td style={{ color: '#94a3b8' }}>
                        {item.cost_price > 0 ? `₹${item.cost_price}` : '—'}
                      </td>

                      <td>
                        <span className="sidebar-badge" style={{ background: '#334155', color: '#cbd5e1' }}>
                          {item.stock} units
                        </span>
                      </td>

                      <td style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                        {new Date(item.deleted_at).toLocaleString()}
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '8px' }}>
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ padding: '5px 10px', color: '#34d399', borderColor: 'rgba(16, 185, 129, 0.3)' }}
                            onClick={() => handleRestoreProduct(item.id, item.name, item.shop_name)}
                            title="Restore Product to Merchant Store"
                          >
                            <RotateCcw size={13} style={{ marginRight: '4px' }} />
                            <span>Restore</span>
                          </button>

                          <button
                            className="btn btn-danger btn-sm"
                            style={{ padding: '5px 10px' }}
                            onClick={() => setHardDeleteTarget(item)}
                            title="Permanent Hard-Delete (Admin Only)"
                          >
                            <Trash2 size={13} style={{ marginRight: '4px' }} />
                            <span>Hard Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Product Edit Modal */}
      <MasterProductModal
        isOpen={productModalOpen}
        product={editingProduct}
        onClose={() => setProductModalOpen(false)}
        onSave={handleSaveProduct}
      />

      {/* Permanent Hard-Delete Confirmation Modal */}
      {hardDeleteTarget && (
        <div className="modal-overlay" onClick={() => setHardDeleteTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header" style={{ borderColor: 'rgba(239, 68, 68, 0.3)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="brand-icon" style={{ background: '#ef4444' }}>
                  <Trash2 size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.1rem', color: '#f87171' }}>Permanent Hard-Delete</h3>
                  <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Admin Irreversible Action</p>
                </div>
              </div>
              <button className="btn-logout" onClick={() => setHardDeleteTarget(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div style={{
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '8px',
                padding: '12px 14px',
                marginBottom: '16px',
                fontSize: '0.84rem',
                color: '#fca5a5'
              }}>
                <strong>Danger:</strong> This will permanently delete <strong>{hardDeleteTarget.name}</strong> from store <strong>{hardDeleteTarget.shop_name}</strong> and remove its inventory record. This cannot be undone.
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setHardDeleteTarget(null)}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmHardDelete}
                disabled={isDeleting}
              >
                {isDeleting ? 'Deleting Permanently...' : 'Confirm Hard-Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
