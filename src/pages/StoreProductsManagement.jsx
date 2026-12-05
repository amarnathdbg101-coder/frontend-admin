import React, { useState, useEffect } from 'react';
import {
  Search,
  Trash2,
  Edit3,
  Power,
  RefreshCw,
  X,
  ShoppingBag,
} from 'lucide-react';
import { adminApi } from '../api/admin.api';

export const StoreProductsManagement = ({
  shopFilter = null,
  onClearShopFilter,
  onRefreshStats,
}) => {
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchProducts();
  }, [statusFilter, shopFilter?.id]);

  const fetchProducts = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await adminApi.getAllStoreProducts({
        q: searchQuery.trim(),
        shop_id: shopFilter?.id || '',
        status: statusFilter,
        limit: 50,
      });
      setProducts(data.products || []);
      setTotal(data.total || 0);
      setSelectedIds([]);
    } catch (err) {
      console.error('Failed to load store products:', err);
      setErrorMsg(err?.message || 'Failed to load store products');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchProducts();
  };

  const handleToggleStatus = async (p) => {
    await adminApi.toggleStoreProductStatus(p.id, !p.is_active);
    await fetchProducts();
    if (onRefreshStats) onRefreshStats();
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Permanently delete "${p.name}" from "${p.shop_name}"? This cannot be undone.`)) {
      return;
    }
    await adminApi.hardDeleteProduct(p.id);
    await fetchProducts();
    if (onRefreshStats) onRefreshStats();
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Permanently delete ${selectedIds.length} selected product(s)? This cannot be undone.`)) {
      return;
    }
    await adminApi.batchHardDeleteProducts(selectedIds);
    await fetchProducts();
    if (onRefreshStats) onRefreshStats();
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === products.length && products.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(products.map((p) => p.id));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await adminApi.updateStoreProduct(editing.id, {
        name: editing.name,
        category: editing.category,
        price: Number(editing.price) || 0,
        cost_price: Number(editing.cost_price) || 0,
        is_active: Boolean(editing.is_active),
      });
      setEditing(null);
      await fetchProducts();
      if (onRefreshStats) onRefreshStats();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="content-card">
        <div className="card-header-bar">
          <div className="filter-tabs">
            {['all', 'active', 'inactive'].map((st) => (
              <button
                key={st}
                className={`filter-btn ${statusFilter === st ? 'active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === 'all' ? `All Products (${total})` : st === 'active' ? 'Active' : 'Inactive'}
              </button>
            ))}

            {shopFilter && (
              <button
                className="btn btn-outline btn-sm"
                onClick={onClearShopFilter}
                title="Clear Shop Filter"
              >
                Shop: {shopFilter.name} <X size={13} />
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {selectedIds.length > 0 && (
              <button className="btn btn-danger btn-sm" onClick={handleBulkDelete}>
                <Trash2 size={14} /> Delete Selected ({selectedIds.length})
              </button>
            )}
            <form onSubmit={handleSearch} className="search-input-wrap">
              <Search size={16} className="search-icon" />
              <input
                type="text"
                placeholder="Search product, SKU, or shop..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </form>
            <button className="btn btn-outline btn-sm" onClick={fetchProducts} title="Refresh">
              <RefreshCw size={14} className={loading ? 'spin' : ''} />
            </button>
          </div>
        </div>

        {errorMsg ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#f87171' }}>
            <p style={{ fontWeight: 600 }}>{errorMsg}</p>
            <p style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: '6px' }}>
              Ensure latest GoBackend is running on localhost:8080 or deployed to production.
            </p>
          </div>
        ) : loading && products.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center', color: '#94a3b8' }}>
            Loading store products...
          </div>
        ) : products.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center', color: '#94a3b8' }}>
            <ShoppingBag size={36} style={{ marginBottom: '8px', opacity: 0.5 }} />
            <p>No store products found.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="admin-table">
              <thead>
                <tr>
                  <th style={{ width: '36px' }}>
                    <input
                      type="checkbox"
                      checked={products.length > 0 && selectedIds.length === products.length}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th>Product</th>
                  <th>Shop</th>
                  <th>Category</th>
                  <th>Price / Cost</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Admin Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={() => toggleSelectOne(p.id)}
                      />
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#f8fafc' }}>{p.name}</div>
                      {p.sku && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>SKU: {p.sku}</div>}
                    </td>
                    <td>{p.shop_name}</td>
                    <td>{p.category || '—'}</td>
                    <td>
                      ₹{Number(p.price || 0).toFixed(0)}
                      <span style={{ color: '#64748b', fontSize: '0.78rem' }}> / ₹{Number(p.cost_price || 0).toFixed(0)}</span>
                    </td>
                    <td>{p.stock ?? 0}</td>
                    <td>
                      <span className={`status-badge ${p.is_active ? 'active' : 'suspended'}`}>
                        {p.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => handleToggleStatus(p)}
                          title={p.is_active ? 'Deactivate' : 'Activate'}
                        >
                          <Power size={14} /> {p.is_active ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => setEditing({ ...p })}
                          title="Edit Product"
                        >
                          <Edit3 size={14} /> Edit
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(p)}
                          title="Permanently Delete Product"
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <h3>Edit Product (Admin Write)</h3>
              <button className="icon-btn" onClick={() => setEditing(null)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveEdit} style={{ display: 'grid', gap: '12px', padding: '16px 0 0' }}>
              <label>
                <span>Product Name</span>
                <input
                  type="text"
                  required
                  value={editing.name || ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </label>
              <label>
                <span>Category</span>
                <input
                  type="text"
                  value={editing.category || ''}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <label>
                  <span>Selling Price (₹)</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editing.price ?? 0}
                    onChange={(e) => setEditing({ ...editing, price: e.target.value })}
                  />
                </label>
                <label>
                  <span>Cost Price (₹)</span>
                  <input
                    type="number"
                    step="0.01"
                    value={editing.cost_price ?? 0}
                    onChange={(e) => setEditing({ ...editing, cost_price: e.target.value })}
                  />
                </label>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={Boolean(editing.is_active)}
                  onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })}
                />
                <span>Product Active</span>
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
